import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadComposition} from './composition-manifest.mjs';

test('separate product histories, DEV and HOM worktrees preserve supervisor and reject occupied destinations',async t=>{
  const base=mkdtempSync(join(tmpdir(),'orbit-repositories-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const root=join(base,'orbit'),tools=join(root,'tools/orbit'),directory=join(base,'orbit-repository-split-stage-test');
  mkdirSync(tools,{recursive:true});
  for(const name of ['repository-extraction','repository-mount','composition-manifest'])
    copyFileSync(join(import.meta.dirname,name+'.mjs'),join(tools,name+'.mjs'));
  const manifest=loadComposition(resolveRoot());
  writeFileSync(join(root,'orbit.composition.json'),JSON.stringify(manifest));
  writeFileSync(join(root,'.gitignore'),'/products/dev/\n/products/hom/\n');
  const git=(cwd,...args)=>execFileSync('git',['-C',cwd,'-c','user.name=Orbit','-c','user.email=orbit@example.test','-c','commit.gpgSign=false',...args],{encoding:'utf8',stdio:'pipe'}).trim();
  git(root,'init','-b','main');
  for(const c of manifest.components){
    const source=join(root,c.sourceRoots[0]);
    mkdirSync(source,{recursive:true});
    writeFileSync(join(source,'index.txt'),c.id);
  }
  git(root,'add','.');
  git(root,'commit','-m','initial');
  const {extractRepositories}=await import(pathToFileURL(join(tools,'repository-extraction.mjs')));
  const {mountRepositories}=await import(pathToFileURL(join(tools,'repository-mount.mjs')));
  extractRepositories({directory,apply:true});
  assert.equal(mountRepositories({directory}).mode,'plan');
  const mounted=mountRepositories({directory,apply:true});
  assert.equal(mounted.components.length,5);
  assert.deepEqual(mountRepositories({directory,verify:true}),mounted);
  assert.throws(()=>mountRepositories({directory,apply:true}),/ocupado/);
  const dev=join(root,'products/dev/core');
  writeFileSync(join(dev,'index.txt'),'change');
  assert.throws(()=>mountRepositories({directory,verify:true}),/divergente/);
  assert.equal(git(root,'status','--porcelain'),'');
  assert.equal(git(dev,'branch','--show-current'),'core-dev');
  assert.equal(git(join(root,'products/hom/core'),'status','--porcelain'),'');
});

function resolveRoot(){return join(import.meta.dirname,'../..')}
