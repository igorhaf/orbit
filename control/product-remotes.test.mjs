import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {loadComposition,githubRemote} from '../tools/orbit/composition-manifest.mjs';
import {sshArgs,prepareDestinations,bindRemote,localState,manifestText,verifyDestination,workspaceState,verifyBranchTips} from './product-remotes.mjs';

test('a published product requires exactly the expected branches at the local commits',t=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-tips-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('/usr/bin/git',args,{cwd:dir,encoding:'utf8',input:'',stdio:'pipe'}).trim();
  git('init','--bare');
  const c=loadComposition().components[0];
  const tree=git('mktree');
  const rows=Object.values(c.branches).map(branch=>{
    const sha=git('-c','user.name=Test','-c','user.email=test@example.invalid','commit-tree',tree,'-m',branch);
    git('update-ref','refs/heads/'+branch,sha);
    return sha+'\trefs/heads/'+branch;
  });
  verifyBranchTips(dir,c,rows.join('\n'));
  verifyBranchTips(dir,c,'',false);
  for(const data of ['',rows.slice(1).join('\n'),[...rows,rows[0]].join('\n'),
    rows.join('\n').replace(rows[0].slice(0,40),rows[1].slice(0,40))])
    assert.throws(()=>verifyBranchTips(dir,c,data),/remote-history-conflict/);
});

test('private, writable, exact GitHub repository and immutable initial snapshot',()=>{
  const owner='test-owner',id='core';
  const repo={owner:{login:owner},full_name:owner+'/'+id,private:true,visibility:'private',permissions:{push:true},
    ssh_url:githubRemote(owner,id),clone_url:githubRemote(owner,id,'https')};
  verifyDestination(repo,owner,id);
  for(const patch of [{private:false},{visibility:'public'},{archived:true},{fork:true},{permissions:{}},{owner:{login:'other'}},
    {ssh_url:githubRemote(owner,'forge')},{clone_url:githubRemote(owner,'workspace','https')}]){
    assert.throws(()=>verifyDestination({...repo,...patch},owner,id),/github-conflict/);
  }
  const original=readFileSync(join(import.meta.dirname,'../orbit.composition.json'),'utf8');
  const manifest=JSON.parse(original);
  for(const c of manifest.components)c.remote=null;
  const empty=JSON.stringify(manifest,null,2);
  manifest.components[0].remote=githubRemote(owner,'workspace');
  const partial=manifestText(empty,manifest);
  for(const c of manifest.components)c.remote=githubRemote(owner,c.id);
  const full=manifestText(partial,manifest);
  assert.equal(manifestText(full,manifest),full);
  assert.deepEqual(JSON.parse(full),manifest);
});

test('each bare origin is shared by its worktrees and a retry preserves every configured branch',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-remote-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const git=(cwd,...args)=>execFileSync('/usr/bin/git',args,{cwd,encoding:'utf8',stdio:'pipe'}).trim();
  const rows=[];
  let writes=0;
  const api={list:async()=>rows,update:async(id,value)=>{
    const row=rows.find(r=>r.component_id===id);
    assert.deepEqual([value.devBranch,value.homBranch,value.prodBranch],[row.dev_branch,row.hom_branch,row.prod_branch]);
    row.remote_url=value.remoteUrl;
    writes++;
  }};
  for(const c of loadComposition().components){
    c.remote=githubRemote('owner',c.id);
    const repo=join(dir,c.id+'.git'),checkout=join(dir,c.id);
    git(dir,'init','--bare','-b',c.branches.dev,repo);
    git(repo,'worktree','add','--orphan','-b',c.branches.dev,checkout);
    const row={component_id:c.id,project_environment_id:c.projectEnvironmentId,checkout_path:c.checkout,
      dev_branch:c.branches.dev,hom_branch:c.branches.hom,prod_branch:c.branches.prod,remote_url:null};
    rows.push(row);
    assert.equal(localState(repo,c),false);
    assert.throws(()=>workspaceState(c,[{...row,dev_branch:'other'}]),/workspace-conflict/);
    await bindRemote(repo,c,api);
    await bindRemote(repo,c,api);
    assert.equal(git(checkout,'remote','get-url','origin'),c.remote);
    assert.equal(git(checkout,'branch','--show-current'),c.branches.dev);
    assert.equal(git(repo,'for-each-ref'),'');
    git(repo,'remote','set-url','--push','origin','git@github.com:other/'+c.id+'.git');
    await assert.rejects(bindRemote(repo,c,api),/local-conflict/);
  }
  assert.equal(writes,5);
});

test('a conflict on the last product or a different SSH account prevents creating any private repository',()=>{
  const owner='test-owner';
  const plans=loadComposition().components.map(c=>({c:{...c,remote:githubRemote(owner,c.id)},repo:c.id}));
  const existing=new Set(['fixture']);
  const created=[],checked=[];
  const ops={url:(_,url)=>url,exists:(_,id)=>existing.has(id),login:()=>owner,
    refs:repo=>checked.push(repo),create:(_,id)=>{created.push(id);existing.add(id)}};
  const prepare=patch=>prepareDestinations(plans,owner,'ssh',true,{...ops,...patch});
  assert.throws(()=>prepare({refs:()=>{throw Error('remote-history-conflict')}}),/remote-history-conflict/);
  assert.throws(()=>prepare({url:(repo,url)=>repo==='fixture'?'file:///other':url}),/unexpected-git-rewrite/);
  assert.throws(()=>prepare({login:()=>'other'}),/github-ssh-owner-mismatch/);
  assert.throws(()=>prepareDestinations(plans,owner,'ssh',false,ops),/missing-destination/);
  assert.deepEqual(created,[]);
  checked.length=0;
  prepare({});
  assert.equal(created.length,4);
  assert.deepEqual(checked,['fixture',...created]);
  prepare({login:()=>assert.fail('no new destinations')});
  assert.equal(created.length,4);
});

test('bare Git transports select only the configured non-interactive SSH identity',t=>{
  const repo=mkdtempSync(join(tmpdir(),'orbit-identity-'));
  t.after(()=>rmSync(repo,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('/usr/bin/git',args,{cwd:repo,stdio:'pipe'});
  git('init','--bare');
  const defaults=['-o','BatchMode=yes','-o','ConnectTimeout=8'];
  assert.deepEqual(sshArgs(repo),defaults);
  const profile='ssh -F /dev/null -i ~/.ssh/project_test -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=8';
  git('config','core.sshCommand',profile);
  assert.deepEqual(sshArgs(repo),['-F','/dev/null','-i',join(homedir(),'.ssh','project_test'),'-o','IdentitiesOnly=yes',...defaults]);
  for(const value of ['../file','a b','a/b','a;echo','a$(echo)','a\nb']){
    git('config','core.sshCommand',profile.replace('project_test',value));
    assert.throws(()=>sshArgs(repo),/unsupported-ssh-profile/);
  }
  git('config','core.sshCommand',profile.replace('.ssh','Xssh'));
  assert.throws(()=>sshArgs(repo),/unsupported-ssh-profile/);
  git('config','core.sshCommand',profile);
  git('config','--add','core.sshCommand',profile);
  assert.throws(()=>sshArgs(repo),/unsupported-ssh-profile/);
});

test('every missing destination is checked before creating the first private repository',()=>{
  const plans=['workspace','forge'].map(repo=>({repo,c:{id:repo,remote:githubRemote('owner',repo)}}));
  const checked=[];
  assert.throws(()=>prepareDestinations(plans,'owner','ssh',true,{
    url:(_,url)=>url,exists:()=>false,create:()=>assert.fail('must not create'),
    login:repo=>{checked.push(repo);return repo==='workspace'?'owner':'other'}
  }),/github-ssh-owner-mismatch/);
  assert.deepEqual(checked,['workspace','forge']);
});
