import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {loadComposition,githubRemote} from '../tools/orbit/composition-manifest.mjs';
import {prepareDestinations,bindRemote,localState,manifestText,verifyDestination,workspaceState} from './product-remotes.mjs';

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
  const existing=new Set(['rumo']);
  const created=[],checked=[];
  const ops={url:(_,url)=>url,exists:(_,id)=>existing.has(id),login:()=>owner,
    refs:repo=>checked.push(repo),create:(_,id)=>{created.push(id);existing.add(id)}};
  const prepare=patch=>prepareDestinations(plans,owner,'ssh',true,{...ops,...patch});
  assert.throws(()=>prepare({refs:()=>{throw Error('remote-history-conflict')}}),/remote-history-conflict/);
  assert.throws(()=>prepare({url:(repo,url)=>repo==='rumo'?'file:///other':url}),/unexpected-git-rewrite/);
  assert.throws(()=>prepare({login:()=>'other'}),/github-ssh-owner-mismatch/);
  assert.throws(()=>prepareDestinations(plans,owner,'ssh',false,ops),/missing-destination/);
  assert.deepEqual(created,[]);
  checked.length=0;
  prepare({});
  assert.equal(created.length,4);
  assert.deepEqual(checked,['rumo',...created]);
  prepare({login:()=>assert.fail('no new destinations')});
  assert.equal(created.length,4);
});
