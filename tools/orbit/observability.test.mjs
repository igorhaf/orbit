import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import test from 'node:test';
import {signedRequest,summarize} from './observability.mjs';

test('verificador assina o contrato do gateway e rejeita origens inseguras',async()=>{
  const secret='fixture-secret-with-at-least-32-characters';
  const request=signedRequest('http://127.0.0.1:4001',secret,{operation:'observability_snapshot',actorEmail:'example@example.test',hours:24},true);
  const body=await request.text(),expires=request.headers.get('x-orbit-expires'),nonce=request.headers.get('x-orbit-nonce'),requestId=request.headers.get('x-orbit-request-id');
  const digest=createHash('sha256').update(body).digest('hex');
  const expected=createHmac('sha256',secret).update(['orbit-service-v1','POST','/internal/workspace/codex','orbit-forge-codex',expires,nonce,requestId,digest].join('\n')).digest('hex');
  assert.equal(request.headers.get('x-orbit-signature'),expected);
  assert.throws(()=>signedRequest('http://example.com',secret,{},true),/Origem privada/);
});

test('resumo informa cobertura parcial sem divulgar conteúdo dos eventos',()=>{
  const sourceStatus={forge:'available',workspaceNative:'available',rumoNative:'unavailable',gastroNative:'available'};
  const result=summarize({schema:'orbit-observability/1',status:'partial',sampleLimit:100,events:[{prompt:'private'}],metrics:[{events:12,secret:'private'}],sourceStatus,metricSourceStatus:sourceStatus},24);
  assert.equal(result.ok,false);
  assert.equal(result.metricEvents,12);
  assert.equal(JSON.stringify(result).includes('private'),false);
  const untrusted=summarize({schema:'orbit-observability/1',status:'partial',sampleLimit:100,events:[],metrics:[],sourceStatus:{forge:'private'},metricSourceStatus:{}},24);
  assert.equal(untrusted.sourceStatus.forge,'missing');
  assert.equal(JSON.stringify(untrusted).includes('private'),false);
  assert.throws(()=>summarize({schema:'orbit-observability/1',status:'available',sampleLimit:100,events:[],metrics:[{events:-1}]},24),/Resposta OAM inválida/);
});
