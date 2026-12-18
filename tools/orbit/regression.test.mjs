import assert from 'node:assert/strict';
import test from 'node:test';
import {regressionPlan,reportedTestCounts,supplementalApiTests} from './regression.mjs';

const config={runtimes:[{id:'dev',app:'forge/app'},{id:'prod',app:'workspace/app'}]};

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

test('supplemental selection excludes canonical, declared, and separately executed fixtures',()=>{
  const runtime=config.runtimes[0],prefix=runtime.app+'/apps/api/';
  const files=['src/own.spec.ts','src/declared.spec.ts','src/shared.spec.ts','src/db.postgres.spec.ts','src/architecture-observability.spec.ts'].map(path=>prefix+path);
  const withCore={...config,sharedPackages:[{id:'@orbit/core-source',files:[{target:'apps/api/src/shared.spec.ts'}]}]};
  assert.deepEqual(supplementalApiTests(withCore,runtime,files,{test:'tsx --test src/declared.spec.ts'}),['src/own.spec.ts']);
  assert.deepEqual(regressionPlan(config,['--only','supplemental','--runtime','dev']).groups,['supplemental']);
});
