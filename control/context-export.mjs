import {workspaceApi} from '../tools/orbit/host-sources.mjs';
// Export only the committed, bounded project descriptors needed by Workspace.
// No Git checkout, database, working copy changes or environment files are copied.
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,lstatSync,readFileSync,realpathSync,writeFileSync,renameSync,mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {layout,repositoryMatrix,verifyInitialComposition} from './inventory.mjs';

const root=resolve(import.meta.dirname,'..');
const require=createRequire(workspaceApi);
const {parseYaml}=require('./dist/execution/project-registry.js');
const {redactContext,isReservedExecutionPath}=require('./dist/domain/execution-resource-policy.js');
const digest=value=>createHash('sha256').update(value).digest('hex');
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null',...args],{
  cwd,timeout:5000,stdio:'pipe',maxBuffer:1024*1024,env:{PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_NO_REPLACE_OBJECTS:'1'}
});
const descriptor=/^\.orbit\/(?:orbit\.yaml|(?:agents|skills|rules|knowledge|plugins)\/[a-z0-9-]+\.(?:md|ya?ml))$/;
const declaration=/^(?:README\.md|docs\/README\.md|package\.json|apps\/(?:api|web)\/package\.json|apps\/api\/src\/(?:execution|plugins)\/[a-z.-]+\.ts)$/;

export function contextFiles(repo,commit,id){
  if(!/^[0-9a-f]{40}$/.test(commit))throw Error('invalid-commit');
  const files=new Map();
  const entries=git(repo,'ls-tree','-r','-z',commit).toString().split('\0').filter(Boolean);
  const tracked=new Set(entries.filter(line=>/^100(?:644|755) blob /.test(line)).map(line=>line.slice(line.indexOf('\t')+1)));
  const identity=id==='core'?'core-version.json':(['workspace','forge'].includes(id)?'':'app/')+'apps/api/src/runtime-identity.ts';
  function add(path){
    if(files.has(path))return;
    if(!tracked.has(path)||isReservedExecutionPath(path)||!(path===identity||path==='AGENTS.md'||descriptor.test(path)||declaration.test(path)))
      throw Error('invalid-context-resource '+id+' '+path);
    const data=git(repo,'show',commit+':'+path);
    if(data.length>64000||files.size>=100||data.includes(0))throw Error('unavailable-context-resource '+id+' '+path);
    const bytes=Buffer.from(redactContext(data.toString(),process.env));
    if(bytes.length>64000||(!bytes.equals(data)&&(path===identity||path==='.orbit/orbit.yaml')))throw Error('invalid-project-metadata');
    files.set(path,{bytes,source:digest(data),redacted:!bytes.equals(data)});
  }
  add('.orbit/orbit.yaml');
  add(identity);
  if(tracked.has('AGENTS.md'))add('AGENTS.md');
  for(const path of tracked)if(descriptor.test(path))add(path);
  const config=parseYaml(files.get('.orbit/orbit.yaml').bytes.toString());
  for(const path of Object.values(config.project_context??{}).flat())add(path);
  return files;
}

function ensurePrivate(path){
  mkdirSync(path,{mode:0o700,recursive:true});
  const st=lstatSync(path);
  if(realpathSync(path)!==path||!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077))throw Error('unsafe-context-directory');
}

export function verifyPublished(base,plans,index=join(base,'current.json')){
  const check=(path,directory=false)=>{
    const info=lstatSync(path);
    if(realpathSync(path)!==path||info.uid!==process.getuid()||(info.mode&0o077)||
       (directory?!info.isDirectory():!info.isFile()||info.nlink!==1||info.size>64000||(info.mode&0o222)))
      throw Error('unsafe-published-context');
  };
  check(base,true);
  check(index);
  const original=readFileSync(index);
  const entries=JSON.parse(original);
  if(!Array.isArray(entries)||entries.length!==plans.length)throw Error('invalid-context-index');
  for(const {manifest,files} of plans){
    const parent=join(base,manifest.component),dir=join(parent,manifest.commit);
    check(parent,true);
    check(dir,true);
    const receipt=Buffer.from(JSON.stringify(manifest)+'\n');
    if(!entries.some(item=>item.id===manifest.component&&item.commit===manifest.commit&&item.receipt===digest(receipt)))
      throw Error('unpublished-context');
    const expected=new Map([['receipt.json',receipt],...[...files].map(([name,{bytes}])=>[name,bytes])]);
    const directories=new Set();
    for(const name of expected.keys()){
      for(let dir=dirname(name);dir!=='.';dir=dirname(dir))directories.add(dir);
    }
    function inspect(prefix){
      for(const part of readdirSync(join(dir,prefix))){
        const name=join(prefix,part),path=join(dir,name);
        if(directories.has(name)){check(path,true);inspect(name);continue;}
        if(!expected.has(name))throw Error('extra-context-resource');
        check(path);
        if(!expected.get(name).equals(readFileSync(path)))throw Error('changed-context-resource');
        expected.delete(name);
      }
    }
    inspect('');
    if(expected.size)throw Error('missing-context-resource');
  }
  if(!original.equals(readFileSync(index)))throw Error('published-context-changed');
}

export function exportContexts(write=false,verify=false){
  verifyInitialComposition(root);
  const {storage,composition}=layout(root);
  const before=repositoryMatrix(root);
  const base=join(root,'.orbit/local/workspace/repository-context');
  if(write){
    for(const part of ['.orbit','.orbit/local']){
      const path=join(root,part);
      if(!lstatSync(path,{throwIfNoEntry:false}))mkdirSync(path,{mode:0o700});
      if(realpathSync(path)!==path||!lstatSync(path).isDirectory())throw Error('unsafe-local-storage');
    }
    ensurePrivate(dirname(base));
  }
  if(realpathSync(dirname(base))!==dirname(base))throw Error('unsafe-workspace-data');
  const plans=composition.components.map(c=>{
    const {commit,tree,branch}=before.find(row=>row.component===c.id&&row.stage==='dev');
    const files=contextFiles(join(storage,c.id+'.git'),commit,c.id);
    const manifest={schema:1,component:c.id,environment:c.projectEnvironmentId,branch,commit,tree,
      files:[...files].map(([path,{bytes,source,redacted}])=>({path,sha256:digest(bytes),source,redacted}))};
    return {files,manifest};
  });
  if(write){
    ensurePrivate(base);
    for(const {manifest,files} of plans){
      const parent=join(base,manifest.component),target=join(parent,manifest.commit);
      ensurePrivate(parent);
      const temp=mkdtempSync(join(parent,'.staging-'));
      try{
        for(const [path,{bytes}] of files){
          mkdirSync(dirname(join(temp,path)),{recursive:true,mode:0o700});
          writeFileSync(join(temp,path),bytes,{flag:'wx',mode:0o400});
        }
        writeFileSync(join(temp,'receipt.json'),JSON.stringify(manifest)+'\n',{flag:'wx',mode:0o400});
        try{renameSync(temp,target);}catch(error){
          if(!['EEXIST','ENOTEMPTY'].includes(error.code))throw error;
          for(const path of [...files.keys(),'receipt.json']){
            const stored=join(target,path);
            if(realpathSync(stored)!==stored||!readFileSync(stored).equals(readFileSync(join(temp,path))))throw Error('existing-context-conflict');
          }
        }
      }finally{rmSync(temp,{recursive:true,force:true});}
    }
    if(JSON.stringify(before)!==JSON.stringify(repositoryMatrix(root)))throw Error('refs-changed-during-export');
    const index=plans.map(({manifest})=>({id:manifest.component,commit:manifest.commit,receipt:digest(JSON.stringify(manifest)+'\n')}));
    const temp=join(base,'.'+randomUUID()+'.tmp');
    writeFileSync(temp,JSON.stringify(index)+'\n',{mode:0o400,flag:'wx',flush:true});
    try{
      verifyPublished(base,plans,temp);
      if(JSON.stringify(before)!==JSON.stringify(repositoryMatrix(root)))throw Error('refs-changed-during-export');
      renameSync(temp,join(base,'current.json'));
    }finally{rmSync(temp,{force:true});}
  }
  if(verify||write)verifyPublished(base,plans);
  return plans.map(({manifest})=>({component:manifest.component,commit:manifest.commit,resources:manifest.files.length,written:write,verified:verify||write}));
}
if(process.argv[1]===import.meta.filename){
  if(process.argv.length>3||process.argv[2]&&!['--write','--verify'].includes(process.argv[2]))throw Error('Use --write, --verify or omit to preview');
  console.log(JSON.stringify(exportContexts(process.argv[2]==='--write',process.argv[2]==='--verify'),null,2));
}
