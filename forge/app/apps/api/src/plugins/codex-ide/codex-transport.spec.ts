import assert from 'node:assert/strict';
import test from 'node:test';
import {codexAppServerArgs} from './transport';

test('Codex app-server uses supported subcommand options and remains read-only',()=>{
  const args=codexAppServerArgs();
  assert.equal(args[0],'app-server');
  assert.ok(args.includes('approval_policy="never"'));
  assert.ok(args.includes('sandbox_mode="read-only"'));
  assert.ok(args.includes('mcp_servers={}'));
  assert.deepEqual(args.slice(1,5),['--disable','multi_agent','--disable','multi_agent_v2']);
  assert.ok(!args.includes('--ignore-user-config'));
  assert.ok(!args.includes('code_mode_tool_search'));
});

test('timed-out RPC leaves shared process resource windows unattributable',async t=>{
  const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {CodexTransport}=await import('./transport');
  const dir=await mkdtemp(join(tmpdir(),'orbit-transport-fixture-'));
  const executable=join(dir,'fixture');
  await writeFile(executable,'#!/bin/sh\nexec cat >/dev/null\n',{mode:0o700});
  const transport=new CodexTransport(dir,()=>{},executable);
  try{
    t.mock.timers.enable({apis:['setTimeout']});
    transport.beginResourceWindow('a');
    const request=transport.call('turn/interrupt',{threadId:'a'});
    const rejected=assert.rejects(request,/não respondeu/);
    t.mock.timers.tick(30_000);
    await rejected;
    assert.equal(transport.endResourceWindow('a',true)?.resources.measurementStatus,'overlap');
    transport.beginResourceWindow('b');
    assert.equal(transport.endResourceWindow('b',true)?.resources.measurementStatus,'overlap');
    assert.equal(transport.endResourceWindow('b',true),undefined);
  }finally{transport.close();t.mock.timers.reset();await rm(dir,{recursive:true,force:true});}
});
