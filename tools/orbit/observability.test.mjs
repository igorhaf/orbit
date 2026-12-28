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
  const sourceStatus={forge:'available',workspaceNative:'available',fixtureNative:'unavailable',exampleBNative:'available'};
  const result=summarize({schema:'orbit-observability/1',status:'partial',sampleLimit:100,events:[{prompt:'private'}],metrics:[{events:12,secret:'private'}],sourceStatus,metricSourceStatus:sourceStatus},24);
  assert.equal(result.ok,false);
  assert.equal(result.metricEvents,12);
  assert.equal(JSON.stringify(result).includes('private'),false);
  const untrusted=summarize({schema:'orbit-observability/1',status:'partial',sampleLimit:100,events:[],metrics:[],sourceStatus:{forge:'private'},metricSourceStatus:{}},24);
  assert.equal(untrusted.sourceStatus.forge,'missing');
  assert.equal(JSON.stringify(untrusted).includes('private'),false);
  assert.throws(()=>summarize({schema:'orbit-observability/1',status:'available',sampleLimit:100,events:[],metrics:[{events:-1}]},24),/Resposta OAM inválida/);
});


test('verification checks instrumented relations against the Registry and reports observed sizes without payloads',()=>{
  const status={forge:'available',workspaceNative:'available',fixtureNative:'available',exampleBNative:'available'};
  const base={schema:'orbit-observability/1',status:'available',sampleLimit:100,events:[],metrics:[],sourceStatus:status,metricSourceStatus:status,connectionSourceStatus:status,connectionCoverage:['bridge>mcp']};
  const row={product:'workspace',edge:'bridge>mcp',bucket:'2026-12-17T10:00:00Z',operations:2,knownBytes:1,bytes:60,knownItems:2,items:2};
  const result=summarize({...base,connections:[{...row,private:'secret'}]},24,new Set(['bridge>mcp']));
  assert.equal(result.ok,true);assert.equal(result.instrumentedConnections,1);assert.equal(result.observedConnections,1);assert.equal(result.connections[0].bytes,60);assert.doesNotMatch(JSON.stringify(result),/secret/);
  assert.throws(()=>summarize({...base,connections:[row,row]},24,new Set(['bridge>mcp'])),/duplicada/);
  assert.throws(()=>summarize({...base,connections:[row]},24,new Set()),/Cobertura/);
  assert.equal(summarize({...base,connections:[],connectionSourceStatus:{...status,fixtureNative:'unavailable'}},24).ok,false);
});


test('resource verification reports real intervals and cache separately without payloads',()=>{
  const base={schema:'orbit-observability/1',status:'available',sampleLimit:100,events:[],metrics:[]};
  const sample={io:{source:'linux-proc-self-io',readBytes:20,writeBytes:0,logicalReadBytes:40,logicalWriteBytes:12}};
  const row={bucket:'2026-12-19T04:00:00Z',samples:2,averageRssBytes:1024,knownCpuIntervals:1,cpuMicros:0,knownIoIntervals:1,readBytes:20,writeBytes:0,private:'hidden'};
  const history={sampleMinutes:5,retentionDays:30,buckets:[row],databaseCache:{source:'pg_stat_database',observedAt:row.bucket,blocksRead:1,blocksHit:9,statsReset:null}};
  const products=['forge','workspace','fixture','example-b'];
  const result=summarize({...base,runtimeHistory:Object.fromEntries(products.map(p=>[p,history])),runtimeResources:Object.fromEntries(products.map(p=>[p,sample]))},24);
  assert.equal(result.resourceHistoryComplete,true);assert.equal(result.resourceObservations[0].writeBytes,0);assert.doesNotMatch(JSON.stringify(result),/hidden/);
  assert.equal(summarize(base,24).resourceHistoryComplete,false);
  assert.throws(()=>summarize({...base,runtimeHistory:{forge:{...history,buckets:[row,row]}}},24),/Amostra de recursos/);
});

test('verification preserves measured source latency and refusal without arbitrary error data',()=>{
  const base={schema:'orbit-observability/1',status:'partial',sampleLimit:100,events:[],metrics:[]};
  const result=summarize({...base,sourceReadObservations:{fixture:{elapsedMs:5021,status:'unavailable',secret:'private'},workspace:{elapsedMs:84,status:'received'},'example-b':{elapsedMs:25,status:'refused',serviceStatus:403},forge:{elapsedMs:-1,status:'received'},other:{elapsedMs:2,status:'received'}}},24);
  assert.deepEqual(result.sourceReadObservations,{workspace:{elapsedMs:84,status:'received'},fixture:{elapsedMs:5021,status:'unavailable'},'example-b':{elapsedMs:25,status:'refused',serviceStatus:403}});
  assert.doesNotMatch(JSON.stringify(result),/private/);
});
