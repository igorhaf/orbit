import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {forgeRunGatewayHandler} from './forge-run-gateway';

test('endpoint interno exige HMAC e consome nonce antes de autorizar',async()=>{
  const secret='test-service-secret-with-at-least-thirty-two-bytes';
  const consumed=new Set<string>();let authorized=0;
  const server=createServer(forgeRunGatewayHandler({secret,allowLoopbackHttp:true,consumeNonce:async nonce=>{if(consumed.has(nonce))return false;consumed.add(nonce);return true},dispatch:async payload=>{authorized++;return {authorized:true,dispatchDigest:payload.dispatchDigest}}}));
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const address=server.address();assert(address&&typeof address==='object');
    const nonce=randomUUID(),requestId=randomUUID(),expires=String(Date.now()+20_000),payload={operation:'authorize_run',dispatchDigest:'c'.repeat(64)},body=JSON.stringify(payload),path='/internal/forge/workspace-run';
    const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',path,'orbit-workspace-forge-run',expires,nonce,requestId,createHash('sha256').update(body).digest('hex')].join('\n')).digest('hex');
    const headers={'content-type':'application/json','x-orbit-audience':'orbit-workspace-forge-run','x-orbit-expires':expires,'x-orbit-nonce':nonce,'x-orbit-request-id':requestId,'x-orbit-signature':signature};
    const url=`http://127.0.0.1:${address.port}${path}`;
    const accepted=await fetch(url,{method:'POST',headers,body});assert.equal(accepted.status,200);assert.deepEqual(await accepted.json(),{authorized:true,dispatchDigest:payload.dispatchDigest});
    const replay=await fetch(url,{method:'POST',headers,body});assert.equal(replay.status,409);assert.equal(authorized,1);
    const forged=await fetch(url,{method:'POST',headers:{...headers,'x-orbit-signature':'0'.repeat(64)},body:JSON.stringify({...payload,dispatchDigest:'d'.repeat(64)})});assert.equal(forged.status,401);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});

test('gateway responde a rejeição da autorização sem encerrar o processo',async()=>{
  const secret='test-service-secret-with-at-least-thirty-two-bytes';
  const server=createServer(forgeRunGatewayHandler({secret,allowLoopbackHttp:true,consumeNonce:async()=>true,dispatch:async()=>{throw Object.assign(new Error('rejected'),{getStatus:()=>409})}}));
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const address=server.address();assert(address&&typeof address==='object');
    const nonce=randomUUID(),requestId=randomUUID(),expires=String(Date.now()+20_000),payload={operation:'authorize_run'},body=JSON.stringify(payload),path='/internal/forge/workspace-run';
    const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',path,'orbit-workspace-forge-run',expires,nonce,requestId,createHash('sha256').update(body).digest('hex')].join('\n')).digest('hex');
    const response=await fetch(`http://127.0.0.1:${address.port}${path}`,{method:'POST',body,headers:{'content-type':'application/json','x-orbit-audience':'orbit-workspace-forge-run','x-orbit-expires':expires,'x-orbit-nonce':nonce,'x-orbit-request-id':requestId,'x-orbit-signature':signature}});
    assert.equal(response.status,409);assert.equal(await response.text(),'');
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});

test('gateway configurável isola caminho e público do contrato padrão',async()=>{
  const secret='test-product-observability-secret-with-thirty-two-bytes';
  const path='/internal/forge/observability',audience='orbit-forge-observability';
  let dispatched=0;
  const server=createServer(forgeRunGatewayHandler({secret,path,audience,allowLoopbackHttp:true,consumeNonce:async()=>true,dispatch:async()=>{dispatched++;return {ok:true}}}));
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const address=server.address();assert(address&&typeof address==='object');
    const nonce=randomUUID(),requestId=randomUUID(),expires=String(Date.now()+20_000),body=JSON.stringify({operation:'observability_read'});
    const signature=(targetPath:string,targetAudience:string)=>createHmac('sha256',secret).update(['orbit-service-v1','POST',targetPath,targetAudience,expires,nonce,requestId,createHash('sha256').update(body).digest('hex')].join('\n')).digest('hex');
    const headers={'content-type':'application/json','x-orbit-audience':audience,'x-orbit-expires':expires,'x-orbit-nonce':nonce,'x-orbit-request-id':requestId,'x-orbit-signature':signature(path,audience)};
    const origin=`http://127.0.0.1:${address.port}`;
    assert.equal((await fetch(`${origin}/internal/forge/workspace-run`,{method:'POST',headers,body})).status,404);
    assert.equal((await fetch(`${origin}${path}`,{method:'POST',headers:{...headers,'x-orbit-audience':'orbit-workspace-forge-run'},body})).status,401);
    const accepted=await fetch(`${origin}${path}`,{method:'POST',headers,body});assert.equal(accepted.status,200);assert.deepEqual(await accepted.json(),{ok:true});assert.equal(dispatched,1);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
