import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {beginIntegrationObservation,observedJsonRequest,type IntegrationObservation} from './plugins/integration-observation';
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
  const reports:unknown[][]=[];
  let fail=false,unconfirmed=true;
  const db={query:async(sql:string,params?:unknown[])=>{
    if(sql.startsWith('INSERT INTO integration_transport_observations')){batches.push(JSON.parse(String(params?.[0])));if(fail)throw Error('storage unavailable');}
    if(sql.startsWith('INSERT INTO integration_observation_losses')){
      reports.push(params!);
      if(unconfirmed){unconfirmed=false;throw Error('unconfirmed response');}
    }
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
  assert.deepEqual(reports[0],reports[1]);
  assert.deepEqual(reports[1].slice(2),[1,1,0,0]);
  assert.deepEqual(reports[2].slice(2),[0,0,0,128]);
});


test('JSON receipt measures consumed application bytes and withholds authorization sizes',async()=>{
  const receipts:IntegrationObservation[]=[];
  const observer=(event:IntegrationObservation)=>receipts.push(event);
  const consume=async(response:Response,json:()=>Promise<unknown>)=>response.ok?json():null;
  const url='https://fixture.invalid/?secret=fixture-secret',data={text:'ação'};
  const fetcher=async()=>Response.json(data);
  assert.deepEqual(await observedJsonRequest(observer,'google_calendar',url,{method:'POST',body:'ação'},consume,{fetcher}),data);
  assert.deepEqual(await observedJsonRequest(observer,'google_authorization',url,{method:'POST',body:'fixture-secret'},consume,{fetcher,sensitive:true}),data);
  await assert.rejects(()=>observedJsonRequest(observer,'microsoft_graph',url,{},consume,{fetcher:async()=>new Response('bad json')}),SyntaxError);
  assert.deepEqual(receipts.map(({requestBytes,responseBytes,failed})=>[requestBytes,responseBytes,failed]),[
    [Buffer.byteLength('ação'),Buffer.byteLength(JSON.stringify(data)),false],[null,null,false],[0,8,true],
  ]);
  assert.doesNotMatch(JSON.stringify(receipts),/fixture-secret|ação/);
});
