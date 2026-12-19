import assert from 'node:assert/strict';
import test from 'node:test';
import type {Db} from './db';
import {rumoNativeSnapshot} from './rumo-marketplace-observability';

test('Rumo agrega somente metadados do ledger OLX, respeita filtro e limita amostra',async()=>{
  const queries:string[]=[],parameters:unknown[][]=[];
  const event={id:'rumo_marketplace:1',component:'marketplace',phase:'olx_publish',status:'completed',card_id:null,run_id:null,project_id:null,card_revision:null,agent:null,model:null,effort:null,observed_at:'2026-12-17T12:00:00.000Z',duration_ms:null,attempt:null,exit_code:null,step_id:null,product:'rumo'};
  const metric={product:'rumo',component:'marketplace',bucket:'2026-12-17T12:00:00.000Z',events:4,failures:1,knownDurations:0,averageDurationMs:null};
  const db={query:async(sql:string,params:unknown[])=>{queries.push(sql);parameters.push(params);return queries.length===1?[{events:[],metrics:[]}]:[{events:[event],metrics:[metric]}]}} as unknown as Db;
  const result=await rumoNativeSnapshot(db,{component:'marketplace',hours:24});
  assert.equal(queries.length,2);
  assert.deepEqual(parameters[1],[null,null,24,null]);
  assert.match(queries[1]!,/FROM rumo_sale_operation_events/);
  assert.match(queries[1]!,/FROM rumo_olx_message_events/);
  assert.match(queries[1]!,/LEFT JOIN rumo_marketplace_card_links/);
  assert.doesNotMatch(queries[1]!,/message\.body|external_snapshot|access_token|description/);
  assert.deepEqual(result.events,[event]);
  assert.deepEqual(result.metrics,[metric]);
});


test('marketplace metadata extension preserves the global shared resource history',async()=>{
  const cache={source:'pg_stat_database',observedAt:'2026-12-19T04:05:00Z',blocksRead:1,blocksHit:9,statsReset:null};
  const db={query:async(sql:string)=>sql.includes('FROM runtime_resource_samples')?[{buckets:[],databaseCache:cache}]:sql.includes('to_regclass')?[{available:false,publication_available:false}]:[{events:[],metrics:[],connections:[],modelCostReceipts:[]}]} as unknown as Db;
  const result=await rumoNativeSnapshot(db,{hours:24});
  assert.deepEqual(result.runtimeHistory,{sampleMinutes:5,retentionDays:30,buckets:[],databaseCache:cache});
  assert.ok(result.runtimeResource);
});
