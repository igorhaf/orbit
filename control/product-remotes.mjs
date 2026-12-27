// Provision empty private targets only. Never push, change branches, replace
// a remote, or supply credentials through a URL or command-line argument.
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,renameSync,unlinkSync,statSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {githubRemote,validateComposition} from '../tools/orbit/composition-manifest.mjs';
import {layout,repositoryMatrix,verifyInitialComposition} from './inventory.mjs';
import {workspaceRepositories} from './project-bindings.mjs';

const root=resolve(import.meta.dirname,'..');
const file=join(root,'orbit.composition.json');
const env={...process.env,GH_HOST:'github.com',GH_PROMPT_DISABLED:'1',GH_NO_UPDATE_NOTIFIER:'1',
  GIT_TERMINAL_PROMPT:'0',GIT_SSH_COMMAND:'ssh -o BatchMode=yes -o ConnectTimeout=8'};
function ensure(value,code){if(!value)throw Error(code);}
function run(cwd,cmd,args,environment=env){
  try{return execFileSync(cmd,args,{cwd,encoding:'utf8',env:environment,timeout:30000,stdio:'pipe'}).trim();}
  catch(error){throw Error(cmd+'-'+args[0]+'-failed'+(cmd==='gh'&&error.stderr?.includes('HTTP 404')?'-404':''));}
}
const git=(repo,...args)=>run(repo,'git',args);
const gh=(...args)=>run(root,'gh',args);

export function verifyDestination(info,owner,id){
  ensure(info.full_name===owner+'/'+id&&info.owner?.login===owner&&info.private===true&&info.visibility==='private'&&
    !info.archived&&!info.disabled&&!info.fork&&info.permissions?.push===true&&
    info.ssh_url===githubRemote(owner,id)&&info.clone_url===githubRemote(owner,id,'https'),'github-conflict-'+id);
}
function destination(owner,id){
  let info;
  try{info=JSON.parse(gh('api','repos/'+owner+'/'+id));}catch(error){
    if(error.message==='gh-api-failed-404')return false;
    throw error;
  }
  verifyDestination(info,owner,id);
  return true;
}
// Accept only the native non-interactive identity profile. Never pass an
// arbitrary core.sshCommand from a repository to the supervisor's shell.
export function sshArgs(repo){
  const result=spawnSync('git',['config','--local','--get-all','core.sshCommand'],
    {cwd:repo,encoding:'utf8',env,timeout:4000,stdio:'pipe'});
  const defaults=['-o','BatchMode=yes','-o','ConnectTimeout=8'];
  if(result.status===1&&!result.stdout&&!result.stderr)return defaults;
  const match=/^ssh -F \/dev\/null -i ~\/\.ssh\/([A-Za-z0-9_][A-Za-z0-9_.-]*) -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=8\n$/.exec(result.stdout);
  ensure(result.status===0&&match&&/^[a-zA-Z0-9/_-]+$/.test(homedir()),'unsupported-ssh-profile');
  return ['-F','/dev/null','-i',join(homedir(),'.ssh',match[1]),'-o','IdentitiesOnly=yes',...defaults];
}
function sshLogin(repo){
  const result=spawnSync('ssh',[...sshArgs(repo),'-T','git@github.com'],
    {cwd:root,encoding:'utf8',env,timeout:12000,stdio:'pipe'});
  return result.stderr?.match(/^Hi ([a-zA-Z0-9-]+)! You've successfully authenticated,/m)?.[1];
}
// Existing repositories can use an authorized collaborator's SSH key. A new
// private repository initially belongs to its creator alone.
export function prepareDestinations(plans,owner,protocol,prepare,ops){
  const missing=[];
  for(const {c,repo} of plans){
    ensure(ops.url(repo,c.remote)===c.remote,'unexpected-git-rewrite-'+c.id);
    if(ops.exists(owner,c.id))ops.refs(repo,c);
    else{
      ensure(prepare,'missing-destination-'+c.id);
      missing.push({c,repo});
    }
  }
  if(protocol==='ssh')for(const {repo} of missing)ensure(ops.login(repo)===owner,'github-ssh-owner-mismatch');
  for(const {c,repo} of missing){
    ops.create(owner,c.id);
    ensure(ops.exists(owner,c.id),'github-creation-unverified-'+c.id);
    ops.refs(repo,c);
  }
}
export function workspaceState(c,rows){
  const matching=rows.filter(row=>row.component_id===c.id);
  const row=matching[0];
  ensure(matching.length===1&&row.project_environment_id===c.projectEnvironmentId&&row.checkout_path===c.checkout&&
    row.dev_branch===c.branches.dev&&row.hom_branch===c.branches.hom&&row.prod_branch===c.branches.prod&&
    (row.remote_url===null||row.remote_url===c.remote),'workspace-conflict-'+c.id);
  return row.remote_url!==null;
}
export function localState(repo,c){
  const names=git(repo,'remote').split('\n').filter(Boolean);
  if(!names.length)return false;
  ensure(names.length===1&&names[0]==='origin'&&c.remote&&
    git(repo,'remote','get-url','--all','origin')===c.remote&&
    git(repo,'remote','get-url','--push','--all','origin')===c.remote,'local-conflict-'+c.id);
  return true;
}
function checkRefs(repo,c,requireBranches=false){
  const transport=c.remote.startsWith('git@github.com:')?
    {...env,GIT_SSH_COMMAND:['ssh',...sshArgs(repo)].join(' ')}:env;
  const refs=run(repo,'git',['ls-remote',requireBranches?'--heads':'--refs',c.remote],transport);
  verifyBranchTips(repo,c,refs,requireBranches);
}
export function verifyBranchTips(repo,c,refs,requireBranches=true){
  if(!refs&&!requireBranches)return;
  const branches=Object.values(c.branches);
  const lines=refs.split('\n');
  ensure(lines.length===branches.length&&branches.every(branch=>{
    const ref='refs/heads/'+branch;
    return lines.includes(git(repo,'rev-parse',ref)+'\t'+ref);
  }),'remote-history-conflict-'+c.id);
}
export function manifestText(original,composition){
  const prior=JSON.parse(original);
  const pending=composition.components.filter((_,index)=>prior.components[index].remote===null);
  let i=0;
  const text=original.replace(/"remote": null/g,()=>'"remote": '+JSON.stringify(pending[i++].remote));
  ensure(JSON.stringify(JSON.parse(text))===JSON.stringify(composition),'unexpected-manifest-shape');
  return text;
}
export async function bindRemote(repo,c,api){
  const current=workspaceState(c,await api.list());
  if(!localState(repo,c))git(repo,'remote','add','origin',c.remote);
  ensure(localState(repo,c),'origin-not-configured');
  if(!current){
    await api.update(c.id,{devBranch:c.branches.dev,homBranch:c.branches.hom,prodBranch:c.branches.prod,remoteUrl:c.remote});
  }
  ensure(workspaceState(c,await api.list()),'binding-not-persisted-'+c.id);
}

export async function configure(mode,owner,protocol='ssh'){
  const prepare=mode==='--prepare',apply=mode==='--apply',verify=mode==='--verify';
  ensure((prepare||apply||verify||mode==='--inspect')&&(!apply&&!prepare||owner),'invalid-operation');
  const {storage,composition}=layout(root);
  const original=readFileSync(file,'utf8');
  if(prepare||apply||verify){
    verifyInitialComposition(root);
    ensure(git(root,'status','--porcelain','--','orbit.composition.json')==='','commit-manifest-first');
    if(!verify)ensure(gh('api','user','--jq','.login')===owner,'different-github-owner');
  }
  const api=await workspaceRepositories(),rows=await api.list();
  const plans=composition.components.map(c=>{
    const repo=join(storage,c.id+'.git');
    localState(repo,c);
    workspaceState(c,rows);
    if(prepare||apply){
      const url=githubRemote(owner,c.id,protocol);
      ensure(c.remote===url||prepare&&!c.remote,'manifest-conflict-'+c.id);
      c.remote=url;
    }
    return {c,repo};
  });
  validateComposition(composition);
  if(verify){
    const before=JSON.stringify(repositoryMatrix(root));
    for(const {repo,c} of plans){
      ensure(localState(repo,c)&&workspaceState(c,rows),'missing-binding-'+c.id);
      ensure(git(repo,'ls-remote','--get-url',c.remote)===c.remote,'unexpected-git-rewrite-'+c.id);
      checkRefs(repo,c,true);
    }
    ensure(JSON.stringify(repositoryMatrix(root))===before,'branch-drift');
    ensure(readFileSync(file,'utf8')===original,'manifest-changed');
  }
  if(prepare||apply){
    prepareDestinations(plans,owner,protocol,prepare,{
      url:(repo,url)=>git(repo,'ls-remote','--get-url',url),
      exists:destination,refs:checkRefs,login:sshLogin,
      create:(name,id)=>gh('repo','create',name+'/'+id,'--private')
    });
    ensure(readFileSync(file,'utf8')===original,'manifest-changed');
  }
  if(prepare){
    const text=manifestText(original,composition);
    if(text!==original){
      const temp=file+'.'+randomUUID()+'.tmp';
      writeFileSync(temp,text,{flag:'wx',mode:statSync(file).mode&0o777,flush:true});
      try{
        ensure(readFileSync(file,'utf8')===original,'manifest-changed');
        renameSync(temp,file);
      }catch(error){unlinkSync(temp);throw error;}
    }
  }
  if(apply){
    for(const {c,repo} of plans){
      ensure(readFileSync(file,'utf8')===original,'manifest-changed');
      await bindRemote(repo,c,api);
    }
  }
  const after=apply?await api.list():rows;
  return plans.map(({c,repo})=>({component:c.id,manifest:Boolean(c.remote),origin:localState(repo,c),workspace:workspaceState(c,after),
    ...(verify?{branchesVerified:Object.keys(c.branches).length}:{})}));
}

if(process.argv[1]===import.meta.filename){
  if(process.argv.length>5)throw Error('Use --inspect, --verify or --prepare/--apply OWNER [ssh|https]');
  console.log(JSON.stringify(await configure(...process.argv.slice(2)),null,2));
}
