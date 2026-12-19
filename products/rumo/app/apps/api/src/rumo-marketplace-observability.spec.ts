import assert from 'node:assert/strict';
import test from 'node:test';
import type {Db} from './db';
import {rumoNativeSnapshot} from './rumo-marketplace-observability';
import {IntegrationObservationCollector} from './integration-observation-collector';
import {randomUUID} from 'node:crypto';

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

test('Rumo source supplies scoped provider counters from the native integration receipts',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE integration_transport_observations (LIKE public.integration_transport_observations INCLUDING ALL) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE integration_observation_losses (LIKE public.integration_observation_losses INCLUDING ALL) ON COMMIT DROP');
    const db={query:async(sql:string,params?:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const collector=new IntegrationObservationCollector(db);
    const base={method:'GET' as const,attempt:1,observedAt:new Date(Date.now()-10000).toISOString(),durationMs:10,statusCode:200,requestBytes:0,responseBytes:50,failed:false};
    for(const component of ['trello','olx_official','rumo_finance'])collector.record({...base,id:randomUUID(),component});
    for(const result of ['published','intervention'] as const)collector.record({...base,id:randomUUID(),component:'olx_browser',method:'BROWSER',statusCode:null,requestBytes:null,responseBytes:null,failed:result!=='published',operationResult:result});
    await collector.flush();
    const browser=await rumoNativeSnapshot(db,{component:'olx_browser',subsystem:'integrations',hours:24});
    assert.deepEqual(browser.events.map(event=>event.status).sort(),['intervention','published']);
    assert.equal(browser.metrics[0].failures,1);
    assert.equal(browser.metrics[0].operationCounters?.browserPublished.sum,1);
    assert.equal(browser.metrics[0].operationCounters?.browserIntervention.sum,1);
    assert.equal('providerHttpRequests' in browser.metrics[0].operationCounters!,false);
    const result=await rumoNativeSnapshot(db,{component:'olx_official',subsystem:'integrations',operationMode:'deterministic',hours:24});
    assert.equal(result.events.length,1);assert.equal(result.events[0].component,'olx_official');
    assert.equal(result.metrics[0].operationCounters?.providerResponseBodyBytes.sum,50);
    const restricted=await rumoNativeSnapshot(db,{component:'olx_official',hours:24,cardScope:[randomUUID()]});
    assert.equal(restricted.events.length,0);assert.equal(restricted.metrics.length,0);
  }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});
