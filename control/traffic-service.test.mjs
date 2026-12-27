import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline/promises';

// Signals go only to this disposable child. No installed service is involved.
test('native signals preserve the in-flight switch and close only after it settles',{timeout:8000},async t=>{
  const service=new URL('./traffic-service.mjs',import.meta.url);
  const child=spawn(process.execPath,['--input-type=module','-e',`
    import {superviseTraffic} from '${service.href}';
    const deferred=Promise.withResolvers();
    let busy=false;
    const router={
      exited:new Promise(()=>{}),
      status:()=>({busy,remaining:0}),
      switchTo:async()=>{
        busy=true;
        console.log('switching');
        await deferred.promise;
        busy=false;
        return {status:'switched'};
      },
      close:async()=>console.log(busy?'interrupted':'closed')
    };
    process.stdin.once('data',()=>deferred.resolve());
    await superviseTraffic(router,()=>({operation:'test'}),process,event=>console.log(event.event));
  `],{env:{},stdio:['pipe','pipe','inherit']});
  const exited=once(child,'exit');
  t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');});
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const expect=async value=>assert.equal((await lines.next()).value,value);
  await expect('listening');
  child.kill('SIGHUP');
  await expect('switching');
  child.kill('SIGUSR2');
  await expect('status');
  child.kill('SIGTERM');
  child.kill('SIGHUP');
  await expect('busy');
  child.stdin.end('finish');
  await expect('switched');
  await expect('closed');
  assert.deepEqual(await exited,[0,null]);
});
