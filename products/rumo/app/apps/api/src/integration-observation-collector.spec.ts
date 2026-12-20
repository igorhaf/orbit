import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {beginIntegrationObservation,observedJsonRequest,type IntegrationObservation} from './plugins/integration-observation';
import {IntegrationObservationCollector} from './integration-observation-collector';
import {normalizeIntegrationCounters,normalizeRetrievalCounters,mergeRemoteResourceCounters} from './product-observability-contract';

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
  if(typeof process.threadCpuUsage==='function'){assert.ok(typeof receipts[0].responseDecodeCpuMicros==='number'&&receipts[0].responseDecodeCpuMicros>=0);assert.ok(typeof receipts[2].responseDecodeCpuMicros==='number');}
  assert.equal(receipts[1].responseDecodeCpuMicros,null);
  assert.doesNotMatch(JSON.stringify(receipts),/fixture-secret|ação/);
});

test('journal replays immutable reports after an unconfirmed write and restart, with no duplicate count',async()=>{
  const {mkdtemp,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {IntegrationLossJournal}=await import('./integration-loss-journal');
  const directory=await mkdtemp(join(tmpdir(),'orbit-observation-loss-'));
  const path=join(directory,'losses.sqlite');
  const firstJournal=new IntegrationLossJournal(path);
  const committed=new Map<string,{id:string;invalid:number;overload:number;unconfirmed:number}>();
  let available=false;
  const db={query:async(sql:string,params?:unknown[])=>{
    if(sql.startsWith('INSERT INTO integration_transport_observations'))throw Error('unconfirmed transport');
    if(sql.startsWith('INSERT INTO integration_observation_losses')){
      for(const report of JSON.parse(String(params?.[0])))committed.set(report.id,report);
      if(!available)throw Error('response lost after commit');
    }
    return [];
  }};
  const event:IntegrationObservation={id:randomUUID(),component:'trello',method:'GET',attempt:1,observedAt:new Date().toISOString(),durationMs:5,statusCode:200,requestBytes:0,responseBytes:40,failed:false};
  let restarted:IntegrationObservationCollector|undefined;
  try{
    const first=new IntegrationObservationCollector(db,firstJournal);
    first.record({...event,component:'invalid'});first.record(event);
    await first.flush();
    first.record({...event,component:'invalid'});
    await first.flush();
    const before=firstJournal.pending(128);
    assert.equal(before.length,3);
    assert.equal(before.reduce((sum,report)=>sum+report.invalid,0),2);
    assert.equal(before.reduce((sum,report)=>sum+report.unconfirmed,0),1);
    assert.equal(committed.size,3);
    firstJournal.close(); // Simulate process replacement with no PostgreSQL acknowledgement.
    available=true;
    const secondJournal=new IntegrationLossJournal(path);
    restarted=new IntegrationObservationCollector(db,secondJournal);
    await restarted.flush();
    assert.equal(secondJournal.pending(128).length,0);
    assert.deepEqual([...committed.keys()].sort(),before.map(report=>report.id).sort());
    await restarted.onModuleDestroy();restarted=undefined;
  }finally{firstJournal.close();if(restarted)await restarted.onModuleDestroy();await rm(directory,{recursive:true,force:true});}
});

test('periodic checkpoint persists new loss counts while an earlier database write is still pending',async()=>{
  const {mkdtemp,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {IntegrationLossJournal}=await import('./integration-loss-journal');
  const directory=await mkdtemp(join(tmpdir(),'orbit-observation-loss-active-'));
  const journal=new IntegrationLossJournal(join(directory,'losses.sqlite'));
  let release!:()=>void;
  const held=new Promise<void>(resolve=>{release=resolve;});
  const db={query:async(sql:string)=>{if(sql.startsWith('INSERT INTO integration_observation_losses'))await held;return [];}};
  const collector=new IntegrationObservationCollector(db,journal);
  const invalid:IntegrationObservation={id:randomUUID(),component:'invalid',method:'GET',attempt:1,observedAt:new Date().toISOString(),durationMs:5,statusCode:200,requestBytes:0,responseBytes:40,failed:false};
  try{
    collector.record(invalid);
    const active=collector.flush();
    collector.record(invalid);
    assert.equal(collector.flush(),active);
    assert.equal(journal.pending(128).length,2);
    release();await active;
    assert.equal(journal.pending(128).length,1);
    await collector.flush();assert.equal(journal.pending(128).length,0);
  }finally{release();await collector.onModuleDestroy();await rm(directory,{recursive:true,force:true});}
});


test('collector drains full batches promptly and leaves partial batches for the periodic flush',async()=>{
 const batches:number[]=[];
 const collector=new IntegrationObservationCollector({query:async(sql:string,params?:unknown[])=>{
  if(sql.startsWith('INSERT INTO integration_transport_observations'))batches.push(JSON.parse(String(params?.[0])).length);
  return [];
 }});
 const event:IntegrationObservation={id:randomUUID(),component:'trello',method:'GET',attempt:1,observedAt:new Date().toISOString(),durationMs:5,statusCode:200,requestBytes:0,responseBytes:40,failed:false,responseDecodeCpuMicros:18};
 try{
  collector.onModuleInit();
  for(let i=0;i<260;i++)collector.record({...event,id:randomUUID()});
  assert.deepEqual(batches,[]); // No database call in the producer.
  for(let i=0;i<20&&batches.length<2;i++)await new Promise<void>(resolve=>setImmediate(resolve));
  assert.deepEqual(batches,[128,128]);assert.equal(collector.stats().queued,4);
 }finally{await collector.onModuleDestroy();}
 assert.deepEqual(batches,[128,128,4]);assert.equal(collector.stats().dropped,0);
});

test('collector checkpoints coalesced losses before the periodic flush even during an active database call',async()=>{
 const {mkdtemp,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {IntegrationLossJournal}=await import('./integration-loss-journal');
 const directory=await mkdtemp(join(tmpdir(),'orbit-observation-loss-checkpoint-'));
 const journal=new IntegrationLossJournal(join(directory,'losses.sqlite'));
 let release!:()=>void;const held=new Promise<void>(resolve=>{release=resolve;});
 let writes=0;const collector=new IntegrationObservationCollector({query:async(sql:string)=>{if(sql.startsWith('INSERT INTO integration_transport_observations')){writes++;await held;}return [];}},journal);
 const event:IntegrationObservation={id:randomUUID(),component:'trello',method:'GET',attempt:1,observedAt:new Date().toISOString(),durationMs:5,statusCode:200,requestBytes:0,responseBytes:40,failed:false};
 try{
  collector.onModuleInit();collector.record(event);const active=collector.flush();
  for(let i=0;i<12;i++)collector.record({...event,component:'invalid'});
  assert.equal(writes,1);assert.equal(journal.pending(128).length,0);
  await new Promise(resolve=>setTimeout(resolve,350));
  assert.equal(journal.pending(128).reduce((sum,report)=>sum+report.invalid,0),12);
  release();await active;
 }finally{release();await collector.onModuleDestroy();await rm(directory,{recursive:true,force:true});}
});

test('resource observation accepts legacy counters and keeps unavailable CPU distinct from zero',()=>{
 const metric=(sum:number|null,known:number)=>({sum,known,latest:sum,latestAt:'2026-12-20T00:00:00Z'});
 const lexical=Object.fromEntries(['lexicalCandidates','lexicalCorpusBytes','lexicalCacheHits','lexicalCacheMisses','lexicalSelectedChunks','semanticSelectionReplays'].map(key=>[key,metric(1,1)]));
 assert.ok(normalizeRetrievalCounters(lexical,1,'lexical'));
 const withUnknown=normalizeRetrievalCounters({...lexical,lexicalThreadCpuMicros:metric(null,0)},1,'lexical');assert.equal(withUnknown?.lexicalThreadCpuMicros.known,0);assert.equal(withUnknown?.lexicalThreadCpuMicros.sum,null);
 assert.equal(normalizeRetrievalCounters({...lexical,lexicalThreadCpuMicros:metric(0,1)},1,'lexical')?.lexicalThreadCpuMicros.sum,0);
 const http=Object.fromEntries(['providerHttpRequests','providerRetryAttempts','providerRequestBodyBytes','providerResponseBodyBytes','providerHttp2xx','providerHttp3xx','providerHttp4xx','providerHttp5xx','providerNoResponse'].map(key=>[key,metric(1,1)]));
 assert.ok(normalizeIntegrationCounters(http,1,'trello'));
 assert.equal(normalizeIntegrationCounters({...http,providerDecodeCpuMicros:metric(18,1)},1,'trello')?.providerDecodeCpuMicros.sum,18);
 assert.equal(normalizeIntegrationCounters({...http,providerDecodeCpuMicros:metric(18,2)},1,'trello'),null);
 const remote=mergeRemoteResourceCounters(http,{providerDecodeCpuMicros:metric(18,1)},1,'trello');
 assert.equal(normalizeIntegrationCounters(remote,1,'trello')?.providerDecodeCpuMicros.sum,18);
 assert.equal(mergeRemoteResourceCounters(remote,{providerDecodeCpuMicros:metric(18,1)},1,'trello'),null);
 assert.equal(mergeRemoteResourceCounters(http,{providerDecodeCpuMicros:metric(18,1)},1,'olx_browser'),null);
});
