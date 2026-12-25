import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {delimiter,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {execute,productNpm,regressionPlan,reportedTestCounts,reportedFailureNames,supplementalApiTests} from './regression.mjs';

test('product regression refuses an absent npm and shadowing shims before launching suites',t=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-npm-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  assert.throws(()=>productNpm(dir),/missing/);
  const bin=join(dir,'bin'),cli=join(bin,'npm-cli.js');
  mkdirSync(bin);
  writeFileSync(join(dir,'package.json'),JSON.stringify({name:'npm',bin:{npm:'bin/npm-cli.js'}}));
  writeFileSync(cli,'',{mode:0o700});
  symlinkSync(cli,join(bin,'npm'));
  assert.equal(productNpm(bin),join(bin,'npm'));
  writeFileSync(join(dir,'npm'),'#!/bin/sh\nexec pnpm "$@"\n',{mode:0o700});
  const app=join(dir,'forge','app'),local=join(dir,'node_modules','.bin');
  mkdirSync(local,{recursive:true});
  assert.equal(productNpm(bin,[app]),join(bin,'npm'));
  symlinkSync(join(dir,'npm'),join(local,'npm'));
  assert.throws(()=>productNpm(bin,[app]),/Unrecognized/);
  assert.throws(()=>productNpm('.'+delimiter+bin),/Unrecognized/);
  assert.throws(()=>productNpm(dir+delimiter+bin),/Unrecognized/);
});

const config={runtimes:[{id:'dev',app:'forge/app'},{id:'prod',app:'workspace/app'}]};

test('product regression records a blocked receipt before database setup on unsupported npm',async t=>{
  const root=mkdtempSync(join(tmpdir(),'orbit-preflight-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  execFileSync('git',['init','-q'],{cwd:root});
  const oldExecPath=process.execPath;
  // Isolate launcher discovery even on machines with npm next to node.
  writeFileSync(join(root,'npm'),'#!/bin/sh\nexit 1\n',{mode:0o700});
  try{
    process.execPath=join(root,'node');
    const receipt=await execute('regression',['--only','products','--run'],{root,config});
    assert.equal(receipt.ok,false);
    assert.equal(receipt.sourcesStable,true);
    assert.equal(receipt.steps.length,1);
    assert.equal(receipt.steps[0].status,'blocked');
    assert.match(receipt.steps[0].reason,/Unrecognized npm/);
    const app=join(root,'forge/app');
    mkdirSync(app,{recursive:true});
    let snapshot=receipt.sourceBefore;
    for(const lock of ['package-lock.json','pnpm-lock.yaml']){
      writeFileSync(join(app,lock),'changed');
      const next=await execute('regression',['--only','products','--run'],{root,config});
      assert.notEqual(next.sourceBefore,snapshot);
      snapshot=next.sourceBefore;
    }
  }finally{process.execPath=oldExecPath;}
});

test('regression scopes limit execution to the requested runtime and suite',()=>{
  assert.deepEqual(regressionPlan(config,['--only','products','--runtime','prod']),{
    groups:['products'],runtimes:[config.runtimes[1]],database:'ephemeral-postgresql-unix-socket',concurrency:1,
  });
  assert.deepEqual(regressionPlan(config,[]).groups,['tooling','core','products']);
  assert.deepEqual(regressionPlan(config,['--only','web','--runtime','prod']).groups,['web']);
  assert.throws(()=>regressionPlan(config,['--only','core','--runtime','prod']),/runtime/);
  assert.throws(()=>regressionPlan(config,['--runtime','missing']),/desconhecido/);
  assert.throws(()=>regressionPlan(config,['--only']),/inválido/);
  assert.throws(()=>regressionPlan(config,['--unexpected']),/inválido/);
});

test('regression collects distinct Node TAP and spec summaries',()=>{
  const output=['# tests 10','# pass 8','# fail 1','# cancelled 0','# skipped 1',
    'ℹ tests 2','ℹ pass 2','ℹ fail 0','ℹ cancelled 0','ℹ skipped 0'].join('\n');
  assert.deepEqual(reportedTestCounts(output),[
    {tests:10,pass:8,fail:1,cancelled:0,skipped:1},
    {tests:2,pass:2,fail:0,cancelled:0,skipped:0},
  ]);
});

test('regression exposes bounded failure identifiers without diagnostics or credentials',()=>{
  const output=['✖ generated plugin check (405.3ms)','  Error: transient database message','✖ failing tests:','✖ generated plugin check (405.3ms)','not ok 7 - invalid token=private-value owner@example.com'].join('\n');
  assert.deepEqual(reportedFailureNames(output),['generated plugin check','invalid [REDACTED] [REDACTED]']);
  assert.equal(reportedFailureNames(Array.from({length:30},(_,index)=>`✖ case ${index}`).join('\n')).length,20);
});

test('supplemental selection excludes canonical, declared, and separately executed fixtures',()=>{
  const runtime=config.runtimes[0],prefix=runtime.app+'/apps/api/';
  const files=['src/own.spec.ts','src/declared.spec.ts','src/shared.spec.ts','src/db.postgres.spec.ts','src/architecture-observability.spec.ts'].map(path=>prefix+path);
  const withCore={...config,sharedPackages:[{id:'@orbit/core-source',files:[{target:'apps/api/src/shared.spec.ts'}]}]};
  assert.deepEqual(supplementalApiTests(withCore,runtime,files,{test:'tsx --test src/declared.spec.ts'}),['src/own.spec.ts']);
  assert.deepEqual(regressionPlan(config,['--only','supplemental','--runtime','dev']).groups,['supplemental']);
});
