import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import test from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {isolatedProcessEnvironment} from '../../execution/isolated-execution-policy';
import {authenticateForgeGateway,directLoopback,forgeGatewayAudience,forgeGatewayPath} from './forge-gateway';
import {forgeGatewayHandler} from './forge-gateway.controller';

const secret='fixture-only-secret-that-is-at-least-32-bytes';
const rawBody=Buffer.from(' { "text" : "ação", "operation": "read" }\n');
function sign(body:Buffer){
  const expires=String(Date.now()+20_000);
  const nonce=randomUUID(),requestId=randomUUID();
  const digest=createHash('sha256').update(body).digest('hex');
  const signature=createHmac('sha256',secret)
    .update(['orbit-service-v1','POST',forgeGatewayPath,forgeGatewayAudience,expires,nonce,requestId,digest].join('\n'))
    .digest('hex');
  return {secret,expires,nonce,requestId,signature,rawBody:body,path:forgeGatewayPath,method:'POST',audience:forgeGatewayAudience};
}
test('signature uses the original bytes and binds the service envelope',()=>{
  const signed=sign(rawBody);
  assert.equal(authenticateForgeGateway(signed),true);
  for(const changed of [
    {rawBody:Buffer.from(JSON.stringify(JSON.parse(rawBody.toString())))},
    {method:'GET'},{path:forgeGatewayPath+'/extra'},{audience:'another-service'},
    {nonce:randomUUID()},{requestId:randomUUID()},{secret:''},{now:Number(signed.expires)},
  ])assert.equal(authenticateForgeGateway({...signed,...changed}),false);
  assert.equal(directLoopback('127.0.0.1'),true);
  assert.equal(directLoopback('127.0.0.2'),false);
  assert.equal(directLoopback('192.0.2.1'),false);
});

test('private route verifies raw HTTP bytes before JSON, then rejects replay',async()=>{
  const seen=new Set<string>(),payloads:unknown[]=[];
  const service=createServer(forgeGatewayHandler({
    secret,allowLoopbackHttp:true,
    consumeNonce:async nonce=>{if(seen.has(nonce))return false;seen.add(nonce);return true;},
    dispatch:async payload=>{payloads.push(payload);return {ok:true};},
  })).listen(0,'127.0.0.1');
  try{
    await once(service,'listening');
    const addr=service.address();
    assert.ok(addr&&typeof addr==='object');
    const url=`http://127.0.0.1:${addr.port}${forgeGatewayPath}`;
    const send=async(body:Buffer,signed=sign(body),extra:Record<string,string>={})=>{
      const response=await fetch(url,{method:'POST',body:new Uint8Array(body),headers:{
        'content-type':'application/json','x-orbit-audience':signed.audience,'x-orbit-expires':signed.expires,
        'x-orbit-nonce':signed.nonce,'x-orbit-request-id':signed.requestId,'x-orbit-signature':signed.signature,...extra,
      }});
      await response.text();
      return response.status;
    };
    const signed=sign(rawBody);
    assert.equal(await send(Buffer.from('{"text":"ação","operation":"read"}'),signed),401);
    assert.equal(await send(rawBody,signed,{'x-orbit-profile-simulation':'observer'}),403);
    assert.equal(await send(rawBody,signed,{authorization:'Bearer synthetic-user-token'}),403);
    assert.equal(await send(rawBody,signed),200);
    assert.equal(await send(rawBody,signed),409);
    assert.equal(await send(Buffer.from('{invalid'),sign(rawBody)),401);
    assert.equal(await send(Buffer.from('{invalid')),400);
    assert.deepEqual(payloads,[{text:'ação',operation:'read'}]);
  }finally{await new Promise<void>((resolve,reject)=>service.close(error=>error?reject(error):resolve()));}
});

test('the child environment uses an explicit allowlist',()=>{
  const env=isolatedProcessEnvironment('/fixture/codex-home');
  assert.deepEqual(Object.keys(env).sort(),[
    'CODEX_HOME','GIT_CONFIG_GLOBAL','GIT_CONFIG_NOSYSTEM','GIT_NO_REPLACE_OBJECTS',
    'GIT_OPTIONAL_LOCKS','GIT_TERMINAL_PROMPT','HOME','LANG','LC_ALL','PATH',
  ]);
  assert.equal(env.CODEX_HOME,'/fixture/codex-home');
});
