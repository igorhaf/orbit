import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {inspectEndpoint,nativeProbe} from './native-traffic.mjs';

async function endpoint(t,handler,port=0,host='127.0.0.1'){
  const server=createServer(handler);
  server.listen(port,host);
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  return server;
}
const ok=(_req,res)=>{
  res.setHeader('Content-Type','application/json');
  res.end('{"status":"ok"}');
};

test('listener pinned before health rejects even a healthy replacement on the same port and PID',async t=>{
  const first=await endpoint(t,ok);
  const port=first.address().port;
  const identity=await inspectEndpoint({port,channel:'api'});
  const slot={listeners:{api:identity},api:port,commit:'a'.repeat(40),artifact:'b'.repeat(64)};
  const input={component:'workspace',slot,channel:'api',signal:AbortSignal.timeout(3000)};
  assert.equal((await nativeProbe(input)).healthy,true);
  await assert.rejects(nativeProbe({...input,slot:{...slot,listeners:null}}),/missing-listener/);
  await new Promise(done=>first.close(done));
  let requests=0;
  await endpoint(t,(req,res)=>{requests++;ok(req,res);},port);
  await assert.rejects(nativeProbe(input),/listener-changed/);
  assert.equal(requests,0);
  assert.notEqual(await inspectEndpoint({port,channel:'api'}),identity);
});

test('a replaced listener during a successful request fails the second identity check',async t=>{
  const server=await endpoint(t,async(req,res)=>{
    const port=server.address().port;
    server.close();
    await endpoint(t,ok,port);
    ok(req,res);
  });
  await assert.rejects(inspectEndpoint({channel:'api',port:server.address().port}),/listener-changed/);
});

test('rejects unexpected native directory before making requests and rejects invalid health responses',async t=>{
  let requests=0;
  const server=await endpoint(t,(req,res)=>{
    requests++;
    if(req.url==='/'){
      res.setHeader('Content-Type','text/html');
      res.end('<!doctype html><html id="__next_error__"></html>');
    }else{
      res.setHeader('Content-Type','application/json');
      res.end('{"status":"offline"}');
    }
  });
  const port=server.address().port;
  await assert.rejects(inspectEndpoint({channel:'api',port,expected:{cwd:'/invalid',unit:'a.service'}}),/wrong-native/);
  assert.equal(requests,0);
  for(const channel of ['web','api'])await assert.rejects(inspectEndpoint({channel,port}),/unhealthy-native-body/);
  assert.equal(requests,2);
});

test('does not follow redirects, accept a mismatched channel or read an unbounded response',async t=>{
  let calls=0;
  const server=await endpoint(t,(req,res)=>{
    calls++;
    if(calls===1)res.writeHead(302,{location:'/redirected'}).end();
    else if(calls===2)ok(req,res);
    else if(calls===3)res.writeHead(200,{'Content-Type':'application/json'}).end(' '.repeat(8192)+'{"status":"ok"}');
    else res.writeHead(200,{'Content-Type':'application/json'}).end('unexpected-private-text');
  });
  const port=server.address().port;
  for(const channel of ['api','web'])await assert.rejects(inspectEndpoint({channel,port}),/unhealthy-native-response/);
  await assert.rejects(inspectEndpoint({channel:'api',port}),/native-health-too-large/);
  await assert.rejects(inspectEndpoint({channel:'api',port}),{message:'unhealthy-native-body'});
  assert.equal(calls,4);
});
