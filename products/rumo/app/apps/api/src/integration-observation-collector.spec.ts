import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {beginIntegrationObservation,type IntegrationObservation} from './plugins/integration-observation';
import {IntegrationObservationCollector} from './integration-observation-collector';

test('transport receipts complete once, preserve concurrent attribution and never change outcomes',()=>{
  const observations:IntegrationObservation[]=[];
  const first=beginIntegrationObservation(event=>observations.push(event),'trello','POST',15);
  const second=beginIntegrationObservation(event=>observations.push(event),'olx_official','GET',0,2);
  second(429,100,true);first(200,60,false);first(500,0,true);
  assert.equal(observations.length,2);
  assert.notEqual(observations[0].id,observations[1].id);
  assert.deepEqual(observations.map(({component,attempt,requestBytes,responseBytes,failed})=>({component,attempt,requestBytes,responseBytes,failed})),[
    {component:'olx_official',attempt:2,requestBytes:0,responseBytes:100,failed:true},
    {component:'trello',attempt:1,requestBytes:15,responseBytes:60,failed:false},
  ]);
  assert.doesNotThrow(()=>beginIntegrationObservation(()=>{throw Error('sink failed');},'trello','GET',0)(200,0,false));
});

test('collector bounds pending receipts, strips extra fields, coalesces flush and survives a storage failure',async()=>{
  const batches:IntegrationObservation[][]=[];
  let fail=false;
  const db={query:async(sql:string,params?:unknown[])=>{
    if(sql.startsWith('INSERT')){batches.push(JSON.parse(String(params?.[0])));if(fail)throw Error('storage unavailable');}
    return [];
  }};
  const collector=new IntegrationObservationCollector(db);
  const event:IntegrationObservation={id:randomUUID(),component:'trello',method:'GET',attempt:1,observedAt:new Date().toISOString(),durationMs:5,statusCode:200,requestBytes:0,responseBytes:40,failed:false};
  for(let i=0;i<1025;i++)collector.record({...event,id:randomUUID(),secret:'private'} as IntegrationObservation);
  collector.record({...event,component:'untrusted'});
  assert.deepEqual(collector.stats(),{queued:1024,dropped:2});
  const flush=collector.flush();assert.equal(collector.flush(),flush);await flush;
  assert.equal(batches[0].length,128);assert.equal('secret' in batches[0][0],false);
  fail=true;await collector.flush();assert.equal(collector.stats().dropped,130);
  fail=false;await collector.onModuleDestroy();assert.deepEqual(collector.stats(),{queued:0,dropped:130});
});
