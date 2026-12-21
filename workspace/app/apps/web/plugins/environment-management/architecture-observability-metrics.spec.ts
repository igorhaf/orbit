import assert from 'node:assert/strict';
import test from 'node:test';
import {architectureCounterLabels,architectureOperationWindow,budgetWindow,indexHashReuse,componentSample,componentWindow,reconciliationWindow} from './architecture-observability-metrics';

test('component metrics count only observed events and known nonnegative durations', () => {
  const result = componentSample([
    {component:'orchestrator',status:'observed',duration_ms:null},
    {component:'orchestrator',status:'failed',duration_ms:100},
    {component:'orchestrator',status:'success',duration_ms:300},
    {component:'prompt_engine',status:'error',duration_ms:null},
    {component:'prompt_engine',status:'cancelled',duration_ms:-1},
    {component:'delivery',status:'rejected',duration_ms:40},
  ]);
  assert.deepEqual(result, [
    {component:'orchestrator',events:3,failures:1,knownDurations:2,averageDurationMs:200},
    {component:'prompt_engine',events:2,failures:1,knownDurations:0,averageDurationMs:null},
    {component:'delivery',events:1,failures:1,knownDurations:1,averageDurationMs:40},
  ]);
});

test('window metrics aggregate persisted buckets by product without using the 100-event sample', () => {
  const rows=componentWindow([
    {product:'rumo',component:'orchestrator',bucket:'2026-12-17T10:00:00.000Z',events:150,failures:3,knownDurations:10,averageDurationMs:100},
    {product:'rumo',component:'orchestrator',bucket:'2026-12-17T11:00:00.000Z',events:50,failures:1,knownDurations:10,averageDurationMs:300},
    {product:'forge',component:'orchestrator',bucket:'2026-12-17T10:00:00.000Z',events:20,failures:0,knownDurations:0,averageDurationMs:null},
  ]);
  assert.deepEqual(rows[0],{product:'rumo',component:'orchestrator',events:200,failures:4,knownDurations:20,averageDurationMs:200,series:[{bucket:'2026-12-17T10:00:00.000Z',events:150},{bucket:'2026-12-17T11:00:00.000Z',events:50}]});
  assert.equal(rows[1]?.averageDurationMs,null);
});


test('budget totals preserve unknown measurements and product scope',()=>{
  const metric={product:'rumo',component:'budget',bucket:'2026-12-18T10:00:00.000Z',events:1,failures:0,knownDurations:0,averageDurationMs:null};
  const unknown={attempts:1,planned:1,measured:0,partial:0,unknown:1,notUsed:0,blocked:0,estimatedInput:100,estimatedOutput:50,observedInput:null,observedOutput:null,observedCachedInput:null};
  const known={...unknown,measured:1,unknown:0,observedInput:70,observedOutput:10,observedCachedInput:40};
  const rows=budgetWindow([{...metric,budget:known},{...metric,budget:unknown},{...metric,product:'forge',budget:unknown}]);
  assert.equal(rows[0]?.observedInput,null);assert.equal(rows[1]?.estimatedInput,200);assert.equal(rows[1]?.observedInput,70);assert.equal(rows[1]?.unknown,1);assert.equal(rows[1]?.measured,1);
});


test('DSR metrics sum actual persisted buckets and preserve missing counts',()=>{
 const metric={product:'forge',component:'dsr',bucket:'2026-12-18T10:00:00.000Z',events:1,failures:0,knownDurations:1,averageDurationMs:20};
 const success={reconciliations:1,converged:1,knownInitial:1,knownRemaining:1,divergencesBefore:3,divergencesAfter:0,plannedBatches:1,verifiedBatches:1,blockedBatches:0,handoffs:0,dispatchedRuns:0};
 const unknown={reconciliations:1,converged:0,knownInitial:0,knownRemaining:0,divergencesBefore:null,divergencesAfter:null,plannedBatches:null,verifiedBatches:null,blockedBatches:null,handoffs:null,dispatchedRuns:null};
 assert.deepEqual(reconciliationWindow([{...metric,reconciliation:success},{...metric,bucket:'2026-12-18T11:00:00.000Z',reconciliation:unknown}]),{...success,reconciliations:2});
 assert.equal(reconciliationWindow([{...metric,reconciliation:unknown}])?.divergencesAfter,null);
 assert.equal(reconciliationWindow([metric]),null);
});

test('architecture operation counters preserve unavailable values and isolate products',()=>{
 const metric={product:'forge',component:'psr',bucket:'2026-12-18T10:00:00.000Z',events:1,failures:0,knownDurations:1,averageDurationMs:10};
 const rows=architectureOperationWindow([{...metric,operationCounters:{projections:{sum:100,known:1},activePlugins:{sum:null,known:0}}},{...metric,operationCounters:{projections:{sum:200,known:1},activePlugins:{sum:null,known:0}}},{...metric,product:'workspace',component:'da',operationCounters:{filesObserved:{sum:2,known:1}}}]);
 const psr=rows.find(r=>r.component==='psr')!;assert.deepEqual(psr.values.projections,{sum:300,known:2});assert.deepEqual(psr.values.activePlugins,{sum:null,known:0});assert.equal(rows.find(r=>r.component==='da')?.values.filesObserved.sum,2);
});

test('PSR retains the latest observation instead of summing states or filling unknown values',()=>{
 const metric={product:'forge',component:'psr',bucket:'2026-12-18T10:00:00.000Z',events:1,failures:0,knownDurations:1,averageDurationMs:10};
 const later={...metric,operationCounters:{ownershipPending:{sum:0,known:1,latest:0,latestAt:'2026-12-18T10:03:00Z'}}};
 const earlier={...metric,operationCounters:{ownershipPending:{sum:51,known:1,latest:51,latestAt:'2026-12-18T10:01:00Z'}}};
 const value=architectureOperationWindow([later,earlier])[0].values.ownershipPending;assert.equal(value.latest,0);assert.equal(value.sum,51);assert.equal(value.known,2);
});

test('connection history conserves product boundaries and unknown bytes over all buckets',async()=>{
  const {connectionWindow,connectionRatePerHour}=await import('./architecture-observability-metrics');
  const first={product:'workspace',edge:'ce>cc',bucket:'2026-12-17T10:00:00Z',operations:2,knownBytes:1,bytes:90,knownItems:2,items:4};
  const second={...first,bucket:'2026-12-17T11:00:00Z',operations:1,knownBytes:0,bytes:null,knownItems:0,items:null};
  const rows=connectionWindow([second,{...second,product:'rumo'},first]);
  const workspace=rows.find(row=>row.product==='workspace')!;const rumo=rows.find(row=>row.product==='rumo')!;
  assert.equal(workspace.operations,3);assert.equal(workspace.knownBytes,1);assert.equal(workspace.bytes,90);assert.equal(workspace.items,4);
  assert.equal(workspace.series[0].bucket,first.bucket);assert.equal(rumo.bytes,null);assert.equal(rumo.knownBytes,0);
  assert.equal(connectionRatePerHour(workspace.operations,24),0.125);
  assert.equal(connectionRatePerHour(workspace.bytes,24),3.75);
  assert.equal(connectionRatePerHour(rumo.bytes,24),null);
  assert.equal(connectionRatePerHour(1,undefined),null);
});

test('CPU utilization requires continuous samples and preserves multi-core percentages',async()=>{
  const {runtimeCpuPercent}=await import('./architecture-observability-metrics');
  const first={observedAt:'2026-12-17T10:00:00Z',cpuUserMicros:1000000,cpuSystemMicros:500000,uptimeSeconds:60};
  const next={observedAt:'2026-12-17T10:00:10Z',cpuUserMicros:14000000,cpuSystemMicros:2500000,uptimeSeconds:70};
  assert.equal(runtimeCpuPercent(first,next),150);
  assert.equal(runtimeCpuPercent(first,{...next,uptimeSeconds:1}),null);
  assert.equal(runtimeCpuPercent(first,{...next,cpuUserMicros:2}),null);
  assert.equal(runtimeCpuPercent(undefined,next),null);
});

test('command memory peaks are maximized across windows while measured CPU is summed',()=>{
 const metric={product:'forge',component:'tools',bucket:'2026-12-19T00:00:00Z',events:1,failures:0,knownDurations:1,averageDurationMs:10};
 const values=architectureOperationWindow([
  {...metric,component:'tools',operationCounters:{toolPeakRssKiB:{sum:null,max:3000,known:1},toolCpuUserMs:{sum:120,known:1}}},
  {...metric,component:'tools',operationCounters:{toolPeakRssKiB:{sum:null,max:2000,known:1},toolCpuUserMs:{sum:40,known:1}}},
  {...metric,component:'tools',operationCounters:{toolPeakRssKiB:{sum:null,max:null,known:0}}}
 ])[0].values;
 assert.deepEqual(values.toolPeakRssKiB,{sum:null,known:2,max:3000});assert.deepEqual(values.toolCpuUserMs,{sum:160,known:2});
});

test('OKE hash reuse weights each chunk and excludes receipts without measurements', ()=>{
 const base={product:'forge',component:'oke',bucket:'2026-12-19T00:00:00Z',events:1,failures:0,knownDurations:1,averageDurationMs:10};
 const [group]=architectureOperationWindow([
  {...base,operationCounters:{chunks:{sum:1000,known:1}}},
  {...base,operationCounters:{chunks:{sum:9,known:1},hashedIndexChunks:{sum:3,known:1},reusedIndexChunkHashes:{sum:6,known:1}}},
  {...base,operationCounters:{chunks:{sum:3,known:1},hashedIndexChunks:{sum:0,known:1},reusedIndexChunkHashes:{sum:3,known:1}}},
 ]);
 assert.deepEqual(indexHashReuse(group.values),{percent:75,observations:2});
 assert.equal(indexHashReuse({chunks:{sum:1000,known:1}}),null);
 assert.equal(indexHashReuse({hashedIndexChunks:{sum:0,known:1},reusedIndexChunkHashes:{sum:0,known:1}}),null);
});

test('observabilidade identifica as métricas de reexportação do Diff Analyzer',()=>{
  for(const key of ['semanticModuleNamedReexportSites', 'semanticModuleReexportCycleSites', 'semanticModuleReexportLimitedSites', 'semanticModuleChangedOriginAliases', 'semanticModuleReexportTargetsRead'])assert.ok(architectureCounterLabels[key]?.length);
});
