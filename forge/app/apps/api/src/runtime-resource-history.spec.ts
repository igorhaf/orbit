import assert from 'node:assert/strict';
import {test} from 'node:test';
import {captureRuntimeResources,normalizeRuntimeResources,parseProcIo} from './product-observability-contract';
import {normalizeRuntimeResourceHistory,runtimeResourceHistory,RuntimeResourceSampler} from './runtime-resource-history';

const bucket={bucket:'2026-12-19T04:00:00Z',samples:2,averageRssBytes:1024,knownCpuIntervals:1,cpuMicros:150,knownIoIntervals:1,readBytes:4096,writeBytes:0};
const cache={source:'pg_stat_database',observedAt:'2026-12-19T04:05:00Z',blocksRead:1,blocksHit:9,statsReset:null};
const history={sampleMinutes:5,retentionDays:30,buckets:[bucket],databaseCache:cache};

test('Linux I/O metadata is exact, optional and excludes arbitrary fields',()=>{
  const io=parseProcIo('rchar: 40\nwchar: 50\nsyscr: 2\nread_bytes: 4096\nwrite_bytes: 0\n');
  assert.deepEqual(io,{source:'linux-proc-self-io',readBytes:4096,writeBytes:0,logicalReadBytes:40,logicalWriteBytes:50});
  assert.equal(parseProcIo('rchar: 1\nrchar: 2\nwchar: 1\nread_bytes: 0\nwrite_bytes: 0'),null);
  assert.equal(parseProcIo('read_bytes: 0'),null);
  const sample=captureRuntimeResources({});assert.ok(sample);
  assert.deepEqual(normalizeRuntimeResources(sample),sample);
  const legacy={...sample};delete legacy.io;assert.deepEqual(normalizeRuntimeResources(legacy),legacy);
  assert.equal(normalizeRuntimeResources({...sample,io:{...io,readBytes:-1}}),null);
  assert.equal(normalizeRuntimeResources({...sample,io:{...io,private:'sensitive'}}),null);
  assert.equal(captureRuntimeResources({cardId:'card'}),null);
});

test('resource windows distinguish zero from unknown and reject arbitrary data',()=>{
  assert.deepEqual(normalizeRuntimeResourceHistory(history),history);
  const unknown={...bucket,knownCpuIntervals:0,cpuMicros:null,knownIoIntervals:0,readBytes:null,writeBytes:null};
  assert.ok(normalizeRuntimeResourceHistory({...history,buckets:[unknown],databaseCache:null}));
  assert.equal(normalizeRuntimeResourceHistory({...history,buckets:[{...unknown,readBytes:0}]}),null);
  assert.equal(normalizeRuntimeResourceHistory({...history,buckets:[bucket,bucket]}),null);
  assert.equal(normalizeRuntimeResourceHistory({...history,databaseCache:{...cache,sql:'private'}}),null);
});

test('resource history cache coalesces requests and never queries filtered demands',async()=>{
  let queries=0;
  const db={query:async()=>{queries++;return [{buckets:[bucket],databaseCache:cache}];}} as unknown as Parameters<typeof runtimeResourceHistory>[0];
  const first=runtimeResourceHistory(db,{},24);
  await Promise.all(Array.from({length:100},()=>runtimeResourceHistory(db,{},24)));
  assert.deepEqual(await first,history);assert.equal(queries,1);
  assert.equal(await runtimeResourceHistory(db,{cardScope:[]},24),null);
  assert.equal(await runtimeResourceHistory(db,{},2),null);assert.equal(queries,1);
});

test('sampler suppresses duplicate writes before retention and stops cleanly',async()=>{
  const queries:string[]=[];
  const db={query:async(sql:string)=>{queries.push(sql);return [];}} as unknown as ConstructorParameters<typeof RuntimeResourceSampler>[0];
  const sampler=new RuntimeResourceSampler(db);
  await Promise.all(Array.from({length:100},()=>sampler.sample()));
  assert.equal(queries.length,2);assert.match(queries[0],/ON CONFLICT\(instance_id,bucket\) DO NOTHING/);assert.match(queries[1],/runtime_resource_samples WHERE observed_at<now\(\)-interval '30 days'/);
  assert.match(queries[1],/context_retrieval_observations WHERE observed_at<now\(\)-interval '30 days'/);
  assert.match(queries[1],/plugin_operation_observations WHERE observed_at<now\(\)-interval '30 days'/);
  assert.match(queries[1],/provider_process_observations WHERE observed_at<now\(\)-interval '30 days'/);
  assert.match(queries[1],/context_operation_observations WHERE observed_at<now\(\)-interval '30 days'/);
  await sampler.onModuleDestroy();await sampler.sample();assert.equal(queries.length,2);
});

test('telemetry contract keeps domain rules, SQL and process sampling on their original public exports',async()=>{
  const api=await import('./product-observability-contract');
  const domain=await import('./domain/observability');
  const queries=await import('./infrastructure/observability-queries');
  const processResources=await import('./infrastructure/process-resources');
  assert.equal(api.captureRuntimeResources,processResources.captureRuntimeResources);
  assert.equal(api.parseProductObservabilityRequest,domain.parseProductObservabilityRequest);
  assert.equal(api.observabilityScopeSql,queries.observabilityScopeSql);
  assert.equal('captureRuntimeResources' in domain,false);
  assert.equal('observabilityScopeSql' in domain,false);
  assert.equal(api.captureRuntimeResources({component:'da'}),null);
  assert.equal(api.captureRuntimeResources({cardScope:[]}),null);
});
