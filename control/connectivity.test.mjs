import test from 'node:test';
import assert from 'node:assert/strict';
import {changeFiles,connectivityReady,verifyLocalDelta} from './connectivity.mjs';

test('local scope requires all physical paths including the old name of a provider',()=>{
  const git=(repo,...args)=>{
    assert.deepEqual(args,['diff','--no-renames','--name-only','-z','prev','next','--']);
    return 'b.ts\0a.ts\0';
  };
  assert.deepEqual(changeFiles(git,'repo','prev','next'),['a.ts','b.ts']);
  const check=(read,files)=>verifyLocalDelta(read,'repo','prev','next',files);
  check(git,['b.ts','a.ts']);
  assert.throws(()=>check(git,['b.ts']),/scope-drift/);
  assert.throws(()=>check(git,['a.ts','a.ts']),/scope-drift/);
  assert.throws(()=>check(()=>'codex-provider.ts\0a.ts\0',['a.ts','codex-provider.ts']),/scope-drift/);
  assert.throws(()=>check(()=>'',['a.ts']),/scope-drift/);
  assert.equal(connectivityReady({acm:{healthy:true}},'required',['providers/a.ts'],false),false);
  assert.equal(connectivityReady({connectivity:'local-only'},'local-only',['web/a.ts'],false),true);
});
