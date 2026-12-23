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

test('browser resource meter keeps measured and unknown traffic separate and excludes process identities',async()=>{
 const {BrowserResourceMeter}=await import('./browser-resource-meter');
 const {isBrowserResourceObservation}=await import('./domain/browser-resource-observation');
 const meter=new BrowserResourceMeter();
 meter.requestStarted();meter.requestStarted();meter.requestStarted();meter.requestStarted();
 meter.requestFinished(async()=>({requestBodySize:17,responseBodySize:31}));
 meter.requestFinished(async()=>{throw Error('request size unavailable')});
 meter.requestFailed();
 meter.observeProcesses([{id:11,cpuMicros:20,rssKiB:120},{id:12,cpuMicros:30,rssKiB:130}]);
 meter.observeProcesses([{id:11,cpuMicros:40,rssKiB:150},{id:13,cpuMicros:5,rssKiB:null}]);
 await new Promise<void>(resolve=>setImmediate(resolve));
 const result=meter.finish();
 assert.deepEqual(result,{browserRequestsStarted:4,browserRequestsFinished:2,browserRequestsFailed:1,browserRequestsSized:1,browserRequestBodyBytes:17,browserResponseBodyBytes:31,browserCpuSamples:2,browserObservedCpuMicros:75,browserRssSamples:1,browserSampledPeakRssKiB:250});
 assert.ok(isBrowserResourceObservation(result));
 meter.requestStarted();meter.observeProcesses([{id:14,cpuMicros:200,rssKiB:400}]);
 assert.deepEqual(meter.finish(),result);
 assert.equal(isBrowserResourceObservation({...result,browserRequestsSized:3}),false);
 assert.equal(isBrowserResourceObservation({...result,secret:'forbidden'}),false);
 const empty=new BrowserResourceMeter().finish();assert.equal(empty.browserRequestBodyBytes,null);assert.equal(empty.browserObservedCpuMicros,null);
});

test('browser receipts persist bounded aggregates and preserve both legacy and additive remote counters',async()=>{
 const {mergeRemoteBrowserResourceCounters}=await import('./product-observability-contract');
 const {BrowserResourceMeter}=await import('./browser-resource-meter');
 const meter=new BrowserResourceMeter();meter.requestStarted();meter.requestFinished(async()=>({requestBodySize:0,responseBodySize:42}));meter.observeProcesses([{id:100,cpuMicros:50,rssKiB:123}]);
 await new Promise<void>(resolve=>setImmediate(resolve));const resources=meter.finish();
 const rows:IntegrationObservation[]=[];
 const collector=new IntegrationObservationCollector({query:async(sql:string,params?:unknown[])=>{if(sql.startsWith('INSERT INTO integration_transport_observations'))rows.push(...JSON.parse(String(params?.[0])));return [];}});
 const event:IntegrationObservation={id:randomUUID(),component:'olx_browser',method:'BROWSER',attempt:1,observedAt:new Date().toISOString(),durationMs:5,statusCode:null,requestBytes:null,responseBytes:null,failed:false,operationResult:'published',browserResources:resources};
 collector.record(event);collector.record({...event,id:randomUUID(),browserResources:{...resources,browserRequestsFinished:2}});
 collector.record({...event,id:randomUUID(),component:'trello',method:'GET',operationResult:undefined});
 await collector.flush();assert.equal(rows.length,1);assert.deepEqual(rows[0].browserResources,resources);assert.equal(collector.stats().dropped,2);
 const metric=(sum:number|null,known=1)=>({sum,known,latest:sum,latestAt:'2026-12-20T00:00:00Z'});
 const base={browserPublished:metric(1),browserIntervention:metric(0),browserFailed:metric(0),browserInconclusive:metric(0)};
 assert.ok(normalizeIntegrationCounters(base,1,'olx_browser'));
 const remote=Object.fromEntries(Object.entries(resources).map(([key,value])=>[key,{...metric(value,value===null?0:1),...(key==='browserSampledPeakRssKiB'?{max:value}:{})}]));
 const combined=mergeRemoteBrowserResourceCounters(base,remote,1,'olx_browser');
 assert.equal(normalizeIntegrationCounters(combined,1,'olx_browser')?.browserSampledPeakRssKiB.max,123);
 assert.equal(mergeRemoteBrowserResourceCounters(combined,remote,1,'olx_browser'),null);
 assert.equal(mergeRemoteBrowserResourceCounters(base,remote,1,'trello'),null);
 assert.equal(normalizeIntegrationCounters({...combined as object,browserRequestsSized:metric(2)},1,'olx_browser'),null);
});

test('authentication receipts keep body sizes unknown and separate session capture from validity checks',async()=>{
 const {BrowserResourceMeter}=await import('./browser-resource-meter');
 const meter=new BrowserResourceMeter();meter.requestStarted();meter.requestFinished();
 const resources=meter.finish();const rows:IntegrationObservation[]=[];
 const collector=new IntegrationObservationCollector({query:async(sql:string,params?:unknown[])=>{if(sql.startsWith('INSERT INTO integration_transport_observations'))rows.push(...JSON.parse(String(params?.[0])));return [];}});
 const session:IntegrationObservation={id:randomUUID(),component:'olx_session',method:'BROWSER',attempt:1,observedAt:new Date().toISOString(),durationMs:10,statusCode:null,requestBytes:null,responseBytes:null,failed:false,operationResult:'captured',browserResources:resources};
 const check:IntegrationObservation={id:randomUUID(),component:'olx_session_check',method:'GET',attempt:1,observedAt:new Date().toISOString(),durationMs:5,statusCode:302,requestBytes:null,responseBytes:null,failed:true,operationResult:'expired'};
 collector.record(session);collector.record(check);
 collector.record({...session,id:randomUUID(),browserResources:{...resources,browserRequestsSized:1,browserRequestBodyBytes:21,browserResponseBodyBytes:12}});
 collector.record({...check,id:randomUUID(),responseBytes:42});collector.record({...check,id:randomUUID(),operationResult:'valid'});
 await collector.flush();assert.equal(rows.length,2);assert.equal(collector.stats().dropped,3);assert.equal(rows[0].browserResources?.browserRequestsSized,0);assert.equal(rows[1].operationResult,'expired');
 const metric=(sum:number|null,known=1)=>({sum,known,latest:sum,latestAt:'2026-12-20T00:00:00Z'});
 const base={browserSessionCaptured:metric(1),browserSessionClosed:metric(0),browserSessionFailed:metric(0)};
 const resourceCounters=Object.fromEntries(Object.entries(resources).map(([key,value])=>[key,{...metric(value,value===null?0:1),...(key==='browserSampledPeakRssKiB'?{max:value}:{})}]));
 assert.ok(normalizeIntegrationCounters({...base,...resourceCounters},1,'olx_session'));
 assert.equal(normalizeIntegrationCounters({...base,...resourceCounters,browserRequestsSized:metric(1),browserRequestBodyBytes:metric(10),browserResponseBodyBytes:metric(20)},1,'olx_session'),null);
 const http={providerHttpRequests:metric(1),providerRetryAttempts:metric(0),providerRequestBodyBytes:metric(null,0),providerResponseBodyBytes:metric(null,0),providerDecodeCpuMicros:metric(null,0),providerHttp2xx:metric(0),providerHttp3xx:metric(1),providerHttp4xx:metric(0),providerHttp5xx:metric(0),providerNoResponse:metric(0),sessionCheckValid:metric(0),sessionCheckExpired:metric(1),sessionCheckUnknown:metric(0)};
 assert.ok(normalizeIntegrationCounters(http,1,'olx_session_check'));
 assert.equal(normalizeIntegrationCounters({...http,providerResponseBodyBytes:metric(123)},1,'olx_session_check'),null);
});

 test('completed streamed bodies can exceed one gigabyte without losing transport receipts',async()=>{
  const batches:IntegrationObservation[]=[];
  const collector=new IntegrationObservationCollector({query:async(sql:string,params?:unknown[])=>{if(sql.startsWith('INSERT INTO integration_transport_observations'))batches.push(...JSON.parse(String(params?.[0])));return [];}});
  await observedJsonRequest(collector.record,'google_drive','https://fixture.invalid',{},async(_response,_json,_text,record)=>{record(4_000_000_001);},{fetcher:async()=>new Response(null)});
  await collector.flush();
  assert.equal(batches.length,1);
  assert.equal(batches[0].responseBytes,4_000_000_001);
  assert.equal(batches[0].responseDecodeCpuMicros,null);
  assert.equal(collector.stats().dropped,0);
});

test('retention never replays an expired backlog beyond the prune limit or between sweeps',async()=>{
  const {mkdtemp,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {DatabaseSync}=await import('node:sqlite');
  const {IntegrationLossJournal}=await import('./integration-loss-journal');
  const directory=await mkdtemp(join(tmpdir(),'orbit-retention-'));
  const path=join(directory,'losses.sqlite');
  const journal=new IntegrationLossJournal(path);
  const received:string[]=[];
  const collector=new IntegrationObservationCollector({query:async(sql:string,params?:unknown[])=>{
    if(sql.startsWith('INSERT INTO integration_observation_losses')){
      for(const report of JSON.parse(String(params?.[0])))received.push(report.id);
    }
    return [];
  }},journal);
  try{
    const recent={id:randomUUID(),observedAt:new Date().toISOString(),overload:1,invalid:0,shutdown:0,unconfirmed:0};
    journal.append(recent);
    const seed=new DatabaseSync(path);
    try{
      seed.exec(`WITH RECURSIVE batch(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM batch WHERE n<10001)
        INSERT INTO losses SELECT printf('00000000-0000-4000-8000-%012d',n),'2000-01-01T00:00:00.000Z',1,0,0,0 FROM batch`);
    }finally{seed.close();}
    await collector.flush();
    assert.deepEqual(received,[recent.id]);
    assert.equal(journal.pending(2).length,1);
    collector.record({} as IntegrationObservation);
    await collector.flush();
    assert.equal(received.length,2);
    assert.notEqual(received[1],journal.pending(1)[0].id);
    journal.prune('2000-01-01T00:00:00.000Z');
    assert.equal(journal.pending(1).length,1);
    journal.prune('2000-01-01T00:00:00.001Z');
    assert.equal(journal.pending(1).length,0);
  }finally{
    await collector.onModuleDestroy();
    await rm(directory,{recursive:true,force:true});
  }
});

test('webhook delivery correlation survives buffering and preserves transport receipts before migration',async()=>{
  const operationId=randomUUID(),queries:string[]=[],payloads:IntegrationObservation[][]=[];
  const collector=new IntegrationObservationCollector({query:async(sql:string,args?:unknown[])=>{
    if(sql.startsWith('INSERT INTO integration_transport_observations')){
      queries.push(sql);payloads.push(JSON.parse(String(args?.[0])));
      if(sql.includes('attempt,operation_id,'))throw Object.assign(new Error('column operation_id does not exist'),{code:'42703'});
    }
    return [];
  }});
  const first=beginIntegrationObservation(collector.record,'webhooks','POST',2,1,operationId);
  const second=beginIntegrationObservation(collector.record,'webhooks','POST',2,2,operationId);
  second(202,0,false);first(null,null,true);first(202,0,false);
  beginIntegrationObservation(collector.record,'trello','GET',0,1,operationId)(200,0,false);
  await collector.flush();
  assert.equal(queries.length,2);assert.ok(queries[0].includes('attempt,operation_id,'));assert.ok(!queries[1].includes('attempt,operation_id,'));
  assert.deepEqual(payloads[0],payloads[1]);assert.deepEqual(payloads[1].map(event=>[event.operationId,event.attempt,event.failed]),[[operationId,2,false],[operationId,1,true]]);
  assert.equal(collector.stats().dropped,1);
  await collector.onModuleDestroy();
});
