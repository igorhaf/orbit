import assert from 'node:assert/strict';
import test from 'node:test';
import type {Db} from './db';
import {architectureSnapshot,mergeProductSnapshots,mergeWorkspaceNativeSnapshot} from './architecture-observability';
import {captureRuntimeResources,normalizeRuntimeResources,normalizeModelCostReceipt} from './product-observability-contract';
import {IntegrationObservationCollector} from './integration-observation-collector';
import {observedJsonRequest,type IntegrationObservation} from './plugins/integration-observation';
import {randomUUID} from 'node:crypto';

const event={id:'forge:1',component:'orchestrator',phase:'queued',status:'queued',card_id:null,run_id:null,project_id:null,card_revision:1,agent:null,model:null,effort:null,observed_at:'2026-12-17T10:00:00.000Z',duration_ms:null,attempt:null,exit_code:null,step_id:null,product:'forge'};
const metric={product:'forge',component:'orchestrator',bucket:'2026-12-17T10:00:00.000Z',events:123,failures:2,knownDurations:20,averageDurationMs:50};

test('transport evidence uses the actual SQL collector, idempotency, retention and OAM filters',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE integration_transport_observations (LIKE public.integration_transport_observations INCLUDING ALL) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE integration_observation_losses (LIKE public.integration_observation_losses INCLUDING ALL) ON COMMIT DROP');
    const db={query:async(sql:string,params?:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const collector=new IntegrationObservationCollector(db);
    const base={component:'trello',method:'GET' as const,attempt:1,observedAt:new Date(Date.now()-10000).toISOString(),durationMs:20,statusCode:200,requestBytes:0,responseBytes:80,failed:false};
    let measured:IntegrationObservation|undefined;
    const body=JSON.stringify('x'.repeat(78));
    await observedJsonRequest(event=>{measured=event;},'trello','https://fixture.invalid',{},async(_response,json)=>json(),{fetcher:async()=>new Response(body)});
    assert.ok(measured);assert.equal(measured.responseBytes,80);
    const first={...measured,observedAt:base.observedAt};
    collector.record(first);collector.record(first);
    collector.record({...base,id:randomUUID(),attempt:2,statusCode:429,responseBytes:null,failed:true});
    collector.record({...base,id:randomUUID(),observedAt:new Date(Date.now()-31*86400000).toISOString()});
    collector.record({...base,id:randomUUID(),component:'invalid'});
    await client.query("INSERT INTO integration_observation_losses VALUES($1,now()-interval '31 days',1,0,0,0)",[randomUUID()]);
    await collector.flush();
    await client.query("UPDATE integration_observation_losses SET observed_at=now()-interval '1 second'");
    const loss=await architectureSnapshot(db,null,null,{product:'forge',component:'integration_collector',hours:24});
    assert.equal(loss.events.length,1);
    assert.equal(loss.metrics[0].operationCounters!.collectorInvalidReceipts.sum,1);
    assert.equal((await client.query('SELECT count(*)::int AS count FROM integration_transport_observations')).rows[0].count,2);
    const snapshot=await architectureSnapshot(db,null,null,{product:'forge',component:'trello',subsystem:'integrations',operationMode:'deterministic',hours:24});
    assert.equal(snapshot.status,'available');assert.equal(snapshot.events.length,2);
    assert.equal(snapshot.metrics.reduce((sum,row)=>sum+row.failures,0),1);
    const counters=snapshot.metrics[0].operationCounters!;
    assert.equal(counters.providerHttpRequests.sum,2);assert.equal(counters.providerRetryAttempts.sum,1);
    assert.equal(counters.providerResponseBodyBytes.sum,80);assert.equal(counters.providerResponseBodyBytes.known,1);
    assert.equal(counters.providerHttp4xx.sum,1);
    assert.equal(counters.providerDecodeCpuMicros.sum,measured.responseDecodeCpuMicros);
    assert.equal(counters.providerDecodeCpuMicros.known,measured.responseDecodeCpuMicros===null?0:1);
    const restricted=await architectureSnapshot(db,null,null,{product:'forge',component:'trello',hours:24,cardScope:[randomUUID()]});
    assert.equal(restricted.events.length,0);assert.equal(restricted.metrics.length,0);
    const assisted=await architectureSnapshot(db,null,null,{product:'forge',component:'trello',hours:24,operationMode:'assisted'});
    assert.equal(assisted.events.length,0);
    const rumo=await architectureSnapshot(db,null,null,{product:'rumo',component:'olx_official',hours:24});
    const {providerDecodeCpuMicros,...legacyCounters}=counters;
    const remote={schema:'orbit-observability-source/1',product:'rumo',events:[],metrics:[{...snapshot.metrics[0],product:'rumo',component:'olx_official',operationCounters:legacyCounters,resourceCounters:{providerDecodeCpuMicros}}]};
    assert.deepEqual(mergeProductSnapshots(rumo,{rumo:remote}).metrics[0].operationCounters,counters);
    assert.equal(mergeProductSnapshots(rumo,{rumo:{...remote,metrics:[{...remote.metrics[0],operationCounters:{...counters,arbitrary:{sum:1,known:1}}}]}}).status,'unavailable');
  }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});

test('runtime resource samples are bounded, process-wide, and unavailable for filtered scopes',async()=>{
  const sample=captureRuntimeResources({});assert.ok(sample);assert.ok(sample.rssBytes>0);
  assert.equal('gpuUtilizationPercent' in sample,false);
  assert.equal(normalizeRuntimeResources({...sample,gpuUtilizationPercent:0}),null);
  assert.deepEqual(normalizeRuntimeResources(sample),sample);
  assert.equal(normalizeRuntimeResources({...sample,secret:'private'}),null);
  assert.equal(normalizeRuntimeResources({...sample,cpuUserMicros:-1}),null);
  assert.equal(captureRuntimeResources({cardScope:[]}),null);
  assert.equal(captureRuntimeResources({component:'budget'}),null);
  const db={query:async()=>[{events:[],metrics:[]}]} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24});
  const runtimeHistory={sampleMinutes:5,retentionDays:30,buckets:[],databaseCache:{source:'pg_stat_database',observedAt:sample.observedAt,blocksRead:1,blocksHit:9,statsReset:null}};
  const source={schema:'orbit-observability-source/1',product:'workspace',events:[],metrics:[],runtimeResource:sample,runtimeHistory};
  const merged=mergeProductSnapshots(local,{workspace:source});
  assert.ok(merged.runtimeResources.forge?.rssBytes);
  assert.deepEqual(merged.runtimeResources.workspace,sample);
  assert.equal(merged.runtimeResources.rumo,null);
  assert.deepEqual(merged.runtimeHistory.workspace,runtimeHistory);
  assert.equal(merged.runtimeHistory.rumo,null);
  assert.equal(mergeProductSnapshots(local,{workspace:{...source,runtimeHistory:{...runtimeHistory,private:'secret'}}}).runtimeHistory.workspace,null);
  const filtered=await architectureSnapshot(db,null,null,{hours:24,component:'budget'});
  assert.deepEqual(mergeProductSnapshots(filtered,{workspace:source}).runtimeResources,{});
  assert.deepEqual(mergeProductSnapshots(filtered,{workspace:source}).runtimeHistory,{});
  const product=await architectureSnapshot(db,null,null,{hours:24,product:'workspace'});
  assert.deepEqual(mergeProductSnapshots(product,{workspace:{...source,runtimeResource:{...sample,extra:true}}}).runtimeResources,{workspace:null});
});

test('recibos do roteador preservam estimativa conhecida e desconhecida sem atribuir moeda',()=>{
  const base={eventId:'workspace_model_routing:00000000-0000-4000-8000-000000000001',product:'workspace',cardId:'00000000-0000-4000-8000-000000000002',runId:'00000000-0000-4000-8000-000000000001',model:'modelo',observedAt:'2026-12-17T10:00:00.000Z'};
  assert.deepEqual(normalizeModelCostReceipt({...base,estimatedCost:0.025},'workspace'),{...base,estimatedCost:0.025,unit:null,kind:'model_router_estimate'});
  assert.deepEqual(normalizeModelCostReceipt({...base,estimatedCost:null},'workspace'),{...base,estimatedCost:null,unit:null,kind:'model_router_estimate'});
  assert.equal(normalizeModelCostReceipt({...base,estimatedCost:'0.025'},'workspace'),null);
});

test('fusão preserva amostra local, aplica limite e elimina campos desconhecidos da fonte remota',async()=>{
  const db={query:async()=>[{events:[event],metrics:[metric]}]} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24,product:'workspace'});
  const remote={schema:'orbit-observability-source/1',product:'workspace',events:[{...event,id:'workspace_native:2',product:'workspace',observed_at:'2026-12-17T11:00:00.000Z',prompt:'segredo que não pode ser encaminhado'}]};
  const result=mergeWorkspaceNativeSnapshot(local,remote);
  assert.equal(result.status,'available');
  assert.deepEqual(result.events.map(item=>item.product),['workspace','forge']);
  assert.equal('prompt' in result.events[0]!,false);
  assert.deepEqual(result.counts,{orchestrator:2});
  assert.deepEqual(result.metrics,[metric]);
});

test('falha ou resposta adulterada da fonte remota produz amostra parcial explícita',async()=>{
  const db={query:async()=>[{events:[event],metrics:[metric]}]} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24,product:'workspace'});
  for(const remote of [null,{schema:'orbit-observability-source/1',product:'workspace',events:[{...event,id:'workspace_native:2',product:'forge'}]}]){
    const result=mergeWorkspaceNativeSnapshot(local,remote);
    assert.equal(result.status,'partial');
    assert.deepEqual(result.events.map(item=>item.id),['forge:1']);
    assert.equal(result.sourceStatus.workspaceNative,'unavailable');
  }
});

test('fusão das três fontes de produto preserva origem e indica indisponibilidade individual',async()=>{
  const db={query:async()=>[{events:[event],metrics:[metric]}]} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24});
  const source=(product:'workspace'|'rumo'|'gastro-oceanica')=>({schema:'orbit-observability-source/1',product,events:[{...event,id:`${product}_native:2`,product,observed_at:'2026-12-17T11:00:00.000Z',prompt:'não encaminhar'},{...event,id:`${product}_native:2`,product,observed_at:'2026-12-17T11:00:00.000Z'}]});
  const full=mergeProductSnapshots(local,{workspace:source('workspace'),rumo:source('rumo'),'gastro-oceanica':source('gastro-oceanica')});
  assert.equal(full.status,'available');
  assert.equal(full.events.length,4);
  assert.deepEqual(new Set(full.events.map(item=>item.product)),new Set(['forge','workspace','rumo','gastro-oceanica']));
  assert.equal(full.events.some(item=>'prompt' in item),false);
  const partial=mergeProductSnapshots(local,{workspace:source('workspace'),rumo:null,'gastro-oceanica':source('gastro-oceanica')});
  assert.equal(partial.status,'partial');
  assert.equal(partial.sourceStatus.rumoNative,'unavailable');
  assert.equal(partial.events.length,3);
});

test('métricas persistidas remotas são normalizadas e permanecem separadas da amostra',async()=>{
  const db={query:async()=>[{events:[event],metrics:[metric]}]} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24,product:'rumo'});
  const sourceMetric={...metric,product:'rumo',events:250,prompt:'segredo não pode atravessar a fronteira'};
  const remote={schema:'orbit-observability-source/1',product:'rumo',events:[],metrics:[sourceMetric]};
  const result=mergeProductSnapshots(local,{rumo:remote});
  assert.equal(result.events.length,0);
  assert.equal(result.metrics[0]?.events,250);
  assert.equal('prompt' in result.metrics[0]!,false);
  assert.equal(result.metricSourceStatus.rumoNative,'available');
  const bad=mergeProductSnapshots(local,{rumo:{...remote,metrics:[{...sourceMetric,failures:251}]}});
  assert.equal(bad.status,'unavailable');
});

test('filtro de produto externo consulta apenas a fonte solicitada',async()=>{
  const db={query:async()=>{throw new Error('Forge DB não deve ser consultado')}} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24,product:'rumo'});
  const remote={schema:'orbit-observability-source/1',product:'rumo',events:[{...event,id:'rumo_native:1',product:'rumo'}]};
  const result=mergeProductSnapshots(local,{rumo:remote});
  assert.equal(result.status,'available');
  assert.equal(result.sourceStatus.forge,undefined);
  assert.equal(result.events[0]?.product,'rumo');
});

test('OAM aceita transições OLX do Rumo como componente marketplace sem conteúdo externo',async()=>{
  const db={query:async()=>{throw new Error('Forge DB não deve ser consultado')}} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24,product:'rumo',component:'marketplace'});
  const remote={schema:'orbit-observability-source/1',product:'rumo',events:[{...event,id:'rumo_marketplace:42',product:'rumo',component:'marketplace',phase:'olx_publish',status:'completed',prompt:'privado'}],metrics:[{...metric,product:'rumo',component:'marketplace',events:1,failures:0,knownDurations:0,averageDurationMs:null}]};
  const merged=mergeProductSnapshots(local,{rumo:remote});
  assert.equal(merged.status,'available');
  assert.equal(merged.events[0]?.component,'marketplace');
  assert.equal(merged.metrics[0]?.events,1);
  assert.equal('prompt' in merged.events[0]!,false);
});


test('OAM aceita dependências, sucessões e os eventos contextuais das fontes assinadas',async()=>{
  const db={query:async()=>[{events:[],metrics:[]}]} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24,product:'workspace'});
  const components=['card_dependencies','card_succession','context-compiler','lexical','graph','knowledge_record_host','gate','discovery_journal','discovery_review'];
  const events=components.map((component,index)=>({...event,product:'workspace',id:`workspace_${index}`,component,privatePayload:'não deve atravessar'}));
  const metrics=components.map(component=>({...metric,product:'workspace',component}));
  const result=mergeWorkspaceNativeSnapshot(local,{schema:'orbit-observability-source/1',product:'workspace',events,metrics});
  assert.equal(result.status,'available');
  assert.equal(result.metricSourceStatus.workspaceNative,'available');
  assert.deepEqual(result.events.map(item=>item.component).sort(),[...components].sort());
  assert.ok(result.events.every(item=>!('privatePayload' in item)));
  assert.equal(result.metrics.length,components.length);
});


test('OAM executa as uniões de metadados em PostgreSQL real com transação somente leitura',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});
  const client=await pool.connect();
  try{
    await client.query('BEGIN READ ONLY');
    await client.query("SET LOCAL statement_timeout='5s'");
    const db={query:async(sql:string,params:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const snapshot=await architectureSnapshot(db,null,null,{hours:24,product:'forge'});
    assert.equal(snapshot.status,'available');
    for(const component of ['context-compiler','lexical','graph','knowledge_record_host','tools','independent_validation','gate','discovery_journal','discovery_review']){
      const filtered=await architectureSnapshot(db,null,null,{hours:24,component,product:'forge'});
      assert.equal(filtered.status,'available',component);
    }
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});

test('OAM projects persisted Integration Gate decisions and counts blocked decisions without exposing evidence payloads',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE delivery_audit(id bigint,run_id uuid,event text,details jsonb,created_at timestamptz,actor_id uuid) ON COMMIT DROP');
    const card='e6a2e155-29a9-4016-a2dc-15df16c497c4',project='b2050cca-9403-47dd-a48a-1666896df26b';
    await client.query("INSERT INTO delivery_audit(id,run_id,event,details,created_at) VALUES (1,NULL,'integration.gate',$1,now()),(2,NULL,'integration.commit',$2,now())",[
      {operation:'commit',status:'blocked',cardId:card,projectId:project,reasons:['fixture-private-reason']},
      {operation:'commit',status:'approved',cardId:card,projectId:project,tree:'fixture-private-tree'},
    ]);
    const db={query:async(sql:string,params:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const snapshot=await architectureSnapshot(db,card,null,{hours:24,product:'forge',component:'gate',subsystem:'reconciliation',cardScope:[card],operationMode:'unknown'});
    assert.equal(snapshot.status,'available');
    assert.equal(snapshot.events.length,2);
    assert.deepEqual(snapshot.events.map(event=>event.status).sort(),['approved','blocked']);
    assert.equal(snapshot.metrics.reduce((sum,row)=>sum+row.failures,0),1);
    assert.equal(JSON.stringify(snapshot).includes('fixture-private'),false);
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});

test('OAM projects discovery proposals and review decisions without their statements or reasons',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg');
  const {randomUUID}=await import('node:crypto');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE discovery_journal_captures(id uuid,card_id uuid,run_id uuid,project_id uuid,card_revision bigint) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE discovery_journal_entries(id uuid,capture_id uuid,category text,review_state text,recorded_at timestamptz,proposal jsonb) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE discovery_review_decisions(discovery_id uuid,review_revision bigint,action text,state text,persisted_at timestamptz,decision jsonb) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE discovery_review_publications(discovery_id uuid,review_revision bigint,recorded_at timestamptz,record jsonb) ON COMMIT DROP');
    const [capture,card,run,project,discovery]=Array.from({length:5},()=>randomUUID());
    await client.query('INSERT INTO discovery_journal_captures VALUES($1,$2,$3,$4,1)',[capture,card,run,project]);
    await client.query("INSERT INTO discovery_journal_entries VALUES($1,$2,'technical_observation','proposed',now(),$3)",[discovery,capture,{statement:'fixture-private-statement'}]);
    await client.query("INSERT INTO discovery_review_decisions VALUES($1,1,'start_review','in_review',now(),$2),($1,2,'reject','rejected',now(),$2)",[discovery,{reason:'fixture-private-reason'}]);
    await client.query('INSERT INTO discovery_review_publications VALUES($1,3,now(),$2)',[discovery,{statement:'fixture-private-publication'}]);
    const db={query:async(sql:string,params:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const journal=await architectureSnapshot(db,card,run,{hours:24,product:'forge',component:'discovery_journal'});
    assert.equal(journal.status,'available');assert.equal(journal.events.length,1);assert.equal(journal.events[0]?.phase,'technical_observation');assert.equal(journal.events[0]?.status,'proposed');
    const review=await architectureSnapshot(db,card,run,{hours:24,product:'forge',component:'discovery_review'});
    assert.equal(review.status,'available');assert.equal(review.events.length,3);assert.ok(review.events.some(event=>event.phase==='publication_recorded'));assert.equal(review.metrics.reduce((sum,row)=>sum+row.failures,0),1);
    assert.doesNotMatch(JSON.stringify({journal,review}),/fixture-private/);
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});

test('budget aggregates cross the signed source as numeric metadata and preserve unknown measurements',async()=>{
  const db={query:async()=>[{events:[],metrics:[]}]} as unknown as Db;
  const local=await architectureSnapshot(db,null,null,{hours:24,product:'rumo'});
  const budget={attempts:2,planned:2,measured:1,partial:0,unknown:1,notUsed:0,blocked:0,estimatedInput:200,estimatedOutput:50,observedInput:70,observedOutput:10,observedCachedInput:40};
  const row={...metric,product:'rumo',component:'budget',events:3,failures:0,knownDurations:0,averageDurationMs:null};
  const source={schema:'orbit-observability-source/1',product:'rumo',events:[],metrics:[{...row,budget:{...budget,secret:'private'}}]};
  const merged=mergeProductSnapshots(local,{rumo:source});
  assert.deepEqual(merged.metrics[0]?.budget,budget);
  const invalid=mergeProductSnapshots(local,{rumo:{...source,metrics:[{...row,budget:{...budget,unknown:0}}]}});
  assert.equal(invalid.status,'unavailable');
});

test('OAM restringe os eventos ao quadro e classifica a rota persistida da execução',{skip:!process.env.DATABASE_URL},async()=>{
  const {observabilityScopeSql,parseProductObservabilityRequest}=await import('./product-observability-contract');
  const {Pool}=await import('pg');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});
  const client=await pool.connect();
  const card='e6a2e155-29a9-4016-a2dc-15df16c497c4',other='b2050cca-9403-47dd-a48a-1666896df26b';
  const ids=Array.from({length:5},(_,i)=>`10000000-0000-4000-8000-00000000000${i}`);
  const integrations=[{plugin:'filesystem',action:'read'}];
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE card_runs(id uuid,executor text,input jsonb) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE card_ai_runs(id uuid,model text) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE workspace_codex_runs(source_run_id uuid,input jsonb) ON COMMIT DROP');
    await client.query('INSERT INTO card_runs VALUES ($1,\'plugin\',$2),($3,\'codex\',NULL)',[ids[0],{config:{action:'execute',integrations},execution_decision:{model:{status:'not_applicable'}}},ids[1]]);
    await client.query('INSERT INTO card_ai_runs VALUES ($1,\'test-model\')',[ids[2]]);
    await client.query('INSERT INTO workspace_codex_runs VALUES ($1,$2)',[ids[3],{executor:'plugin',action:'execute',integrations}]);
    const select=async(scope:string[]|null,mode:string|null,source:'forge'|'workspace'='forge')=>{
      const result=await client.query(`SELECT run_id FROM unnest($3::uuid[],$4::uuid[]) observed(card_id,run_id) WHERE TRUE ${observabilityScopeSql(source,1,2)} ORDER BY run_id`,[scope,mode,[card,card,other,card,card],ids]);
      return result.rows.map(row=>row.run_id);
    };
    assert.deepEqual(await select([card],'deterministic'),[ids[0],ids[3]]);
    assert.deepEqual(await select([card],'assisted'),[ids[1]]);
    assert.deepEqual(await select(null,'assisted'),[ids[1],ids[2]]);
    assert.deepEqual(await select([card],'unknown'),[ids[4]]);
    assert.deepEqual(await select([] ,null),[]);
    assert.deepEqual(await select([other],null),[ids[2]]);
    assert.deepEqual(await select([card],'deterministic','workspace'),[ids[0]]);
    const assistance=await client.query(`SELECT id FROM (SELECT $3::uuid AS card_id,NULL::uuid AS run_id,'budget'::text AS component,'forge'::text AS product,'forge_assistance_budget:fixture'::text AS id) observed WHERE TRUE ${observabilityScopeSql('forge',1,2,undefined,true)}`,[null,'assisted',card]);
    assert.deepEqual(assistance.rows,[{id:'forge_assistance_budget:fixture'}]);
    const payload={operation:'observability_read',actorEmail:'test@example.invalid',hours:24,operationMode:'deterministic',cardScope:[card,card]};
    assert.deepEqual(parseProductObservabilityRequest(payload)?.filters.cardScope,[card]);
    assert.equal(parseProductObservabilityRequest({...payload,operationMode:'invalid'}),null);
    assert.equal(parseProductObservabilityRequest({...payload,subsystem:'invalid'}),null);
    assert.equal(parseProductObservabilityRequest({...payload,subsystem:'knowledge'})?.filters.subsystem,'knowledge');
    assert.equal(parseProductObservabilityRequest({...payload,cardScope:['invalid']}),null);
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});

test('OAM aggregates interactive planning receipts while a pending measurement remains running',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg'),{randomUUID}=await import('node:crypto');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE ai_activity_events(id uuid,card_id uuid,project_id uuid,status text,updated_at timestamptz,budget_receipt jsonb,content text) ON COMMIT DROP');
    const plan={schemaVersion:1,inputEstimate:200,outputReserve:30,limits:{input:null,output:30,total:null,attempts:null},stage:'interactive-planning'};
    const receipt={schemaVersion:1,stage:'interactive-planning',inputEstimate:200,outputReserve:30};
    const rows=[
      ['running',{...receipt,state:'planned',usage:{status:'unknown',budgetStatus:'unverified',observed:null,plan}}],
      ['error',{...receipt,state:'rejected_before_dispatch',usage:null}],
      ['success',{...receipt,state:'finished',usage:{status:'observed',budgetStatus:'within_limit',observed:{input:40,cachedInput:10,output:20,total:60},plan}}],
    ];
    for(const [status,budget] of rows)await client.query('INSERT INTO ai_activity_events VALUES($1,NULL,NULL,$2,now(),$3,$4)',[randomUUID(),status,budget,'private fixture']);
    const db={query:async(sql:string,params:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const snapshot=await architectureSnapshot(db,null,null,{hours:24,product:'forge',component:'budget',operationMode:'assisted'});
    const events=snapshot.events.filter(event=>event.phase==='interactive-planning');assert.equal(events.length,3);assert.deepEqual(events.map(event=>event.status).sort(),['blocked','running','success']);
    const budget=snapshot.metrics.find(metric=>metric.component==='budget')?.budget;assert.ok(budget);
    assert.equal(budget.blocked,1);assert.equal(budget.unknown,1);assert.equal(budget.notUsed,1);assert.equal(budget.measured,1);assert.equal(budget.observedCachedInput,10);assert.equal(budget.observedInput,40);assert.equal(budget.observedOutput,20);
    assert.doesNotMatch(JSON.stringify(snapshot),/private fixture/);
  }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});

test('federated connection receipts preserve unknown sizes, strip payloads and reject foreign/duplicate buckets',async()=>{
  const local=await architectureSnapshot({} as Db,null,null,{hours:24,product:'rumo'});
  const connection={product:'rumo',edge:'bridge>mcp',bucket:'2026-12-17T10:00:00.000Z',operations:2,knownBytes:1,bytes:54,knownItems:2,items:2};
  const source={schema:'orbit-observability-source/1',product:'rumo',events:[],metrics:[],connections:[{...connection,body:'private'}]};
  assert.deepEqual(mergeProductSnapshots(local,{rumo:source}).connections,[connection]);
  assert.equal(mergeProductSnapshots(local,{rumo:{...source,connections:undefined}}).connectionSourceStatus.rumoNative,'unavailable');
  for(const bad of [{...connection,product:'forge'},{...connection,edge:'unregistered>edge'},{...connection,knownBytes:3},{...connection,knownBytes:0,bytes:0}]){
    assert.equal(mergeProductSnapshots(local,{rumo:{...source,connections:[bad]}}).status,'unavailable');
  }
  assert.equal(mergeProductSnapshots(local,{rumo:{...source,connections:[connection,connection]}}).status,'unavailable');
});

test('connection I/O aggregates precise receipts under the same Card and run filters',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg');const {randomUUID}=await import('node:crypto');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE context_run_manifests ON COMMIT DROP AS SELECT * FROM public.context_run_manifests WHERE false');
    await client.query('CREATE TEMP TABLE context_manifest_verifications ON COMMIT DROP AS SELECT * FROM public.context_manifest_verifications WHERE false');
    await client.query('CREATE TEMP TABLE context_bridge_events ON COMMIT DROP AS SELECT * FROM public.context_bridge_events WHERE false');
    const [card,foreign,run,project,m1,m2,m3]=Array.from({length:7},()=>randomUUID());const hash='a'.repeat(64);
    const manifest=(metrics:Record<string,unknown>,retrieval:Record<string,unknown>)=>({configuration:{contextCompilation:{status:'ready',compiledHash:hash,metrics},knowledgeRetrieval:{algorithm:'orbit-bm25/1',...retrieval}},privateBody:'fixture-private-prompt'});
    await client.query("INSERT INTO context_run_manifests(id,queue,run_id,card_id,project_id,card_revision,created_at,manifest) VALUES($1,'card_runs',$4,$5,$7,1,now(),$8),($2,'card_runs',$4,$5,$7,1,now(),$9),($3,'card_runs',$4,$6,$7,1,now(),$8)",[m1,m2,m3,run,card,foreign,project,manifest({estimator:'utf8-bytes-upper-bound/1',originalEligibleEstimatedTokens:12,originalSourceCount:2},{status:'matched',selected:[{id:'a'},{id:'b'}],compilationDecisions:[{blockId:'a',originalEstimatedTokens:3},{blockId:'b',originalEstimatedTokens:4}]}),manifest({},{status:'no_match',selected:[]})]);
    const receipt={boundary:'codex_cli_stdin',estimator:'utf8-bytes-upper-bound/1',compiledHash:hash,envelopeHash:'b'.repeat(64),compiledEstimatedTokens:5,envelopeEstimatedTokens:8};
    await client.query("INSERT INTO context_manifest_verifications(id,manifest_id,phase,status,observed_at,observation) VALUES($1,$3,'delivered','compatible',now(),$4),($2,$3,'delivered','compatible',now(),$5)",[randomUUID(),randomUUID(),m1,{delivery:receipt},{delivery:{...receipt,compiledHash:'c'.repeat(64)}}]);
    for(const [phase,size] of [['bridge_created',0],['response_prepared',42],['response_emitted',42],['denied',0]] as const){
      await client.query("INSERT INTO context_bridge_events(id,queue,run_id,card_id,project_id,card_revision,phase,returned_bytes,response_hash,observed_at) VALUES($1,'card_runs',$2,$3,$4,1,$5,$6,$7,now())",[randomUUID(),run,card,project,phase,size,size?hash:null]);
    }
    const db={query:async(sql:string,params:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const snapshot=await architectureSnapshot(db,card,run,{hours:24,product:'forge',cardScope:[card]});assert.equal(snapshot.status,'available');
    const byEdge=Object.fromEntries(snapshot.connections.map(row=>[row.edge,row]));
    assert.deepEqual([byEdge['ce>cc'].operations,byEdge['ce>cc'].knownBytes,byEdge['ce>cc'].bytes],[2,1,12]);
    assert.deepEqual([byEdge['cc>manifest'].operations,byEdge['cc>manifest'].bytes],[2,null]);
    assert.deepEqual([byEdge['cc>orchestrator'].operations,byEdge['cc>orchestrator'].bytes],[1,5]);
    assert.equal(byEdge['orchestrator>codex'].bytes,8);
    assert.deepEqual([byEdge['bridge>mcp'].operations,byEdge['bridge>mcp'].bytes],[1,42]);
    assert.deepEqual([byEdge['lexical>ce'].operations,byEdge['lexical>ce'].knownBytes,byEdge['lexical>ce'].bytes,byEdge['lexical>ce'].items],[2,2,7,2]);
    assert.doesNotMatch(JSON.stringify(snapshot),/fixture-private/);
    const bridge=await architectureSnapshot(db,card,run,{hours:24,product:'forge',component:'context-bridge',cardScope:[card]});
    assert.deepEqual(bridge.connections.map(row=>row.edge).sort(),['bridge>mcp','manifest>bridge']);
    const denied=await architectureSnapshot(db,card,run,{hours:24,product:'forge',cardScope:[foreign]});assert.deepEqual(denied.connections,[]);
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});

test('OAM projects the recovery parent, specialist attempt and intervention without diagnostic content',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg'),{randomUUID}=await import('node:crypto');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000}),client=await pool.connect();
  try{
    await client.query('BEGIN');await client.query('CREATE TEMP TABLE card_runs ON COMMIT DROP AS SELECT * FROM public.card_runs WHERE false');
    const [card,foreign,project,parent,child]=Array.from({length:5},()=>randomUUID());
    await client.query(`INSERT INTO card_runs(id,card_id,project_id,card_revision,agent,executor,action,status,stage,input,metadata,created_at,finished_at) VALUES
      ($1,$3,$4,1,'principal','codex','review-code','failed','verification',$5,$6,now(),now()),
      ($2,$3,$4,1,'specialist','codex','review-code','failed','verification',$7,$8,now(),now())`,[parent,child,card,project,{selected_model:'fixture-model',privateBody:'fixture-private-recovery'},{recovery:{status:'queued',strategy:'specialist_recovery',childRunId:child,attempt:2}},{execution_recovery:{schemaVersion:1,strategy:'specialist_recovery',parentRunId:parent,principalAgent:'principal',agent:'specialist'}},{recovery:{status:'intervention',reason:'private-fixture-reason'}}]);
    const db={query:async(sql:string,params:unknown[])=>(await client.query(sql,params)).rows} as unknown as Db;
    const filters={hours:24,product:'forge' as const,component:'recovery',subsystem:'execution' as const,cardScope:[card],operationMode:'assisted' as const};
    const snapshot=await architectureSnapshot(db,card,null,filters);assert.equal(snapshot.status,'available');assert.equal(snapshot.events.length,3);
    assert.ok(snapshot.events.some(row=>row.run_id===parent&&row.phase==='specialist_recovery'&&row.status==='recorded'));
    assert.ok(snapshot.events.some(row=>row.run_id===child&&row.phase==='intervention'&&row.status==='blocked'));
    assert.doesNotMatch(JSON.stringify(snapshot),/fixture-private-recovery|private-fixture-reason/);
    assert.equal((await architectureSnapshot(db,card,parent,filters)).events.length,1);
    assert.equal((await architectureSnapshot(db,card,null,{...filters,cardScope:[foreign]})).events.length,0);
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});

test('OAM aggregates observed file reads and reuse of local tool analyses without result contents',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg'),{randomUUID}=await import('node:crypto');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000}),client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE card_runs ON COMMIT DROP AS SELECT * FROM public.card_runs WHERE false');
    await client.query('CREATE TEMP TABLE workspace_codex_runs ON COMMIT DROP AS SELECT * FROM public.workspace_codex_runs WHERE false');
    const [card,foreign,project,run,foreignRun]=Array.from({length:5},()=>randomUUID());
    const tool=(name:string,data:unknown,status='completed')=>({type:'local-tool',label:name,value:{schemaVersion:1,tool:name,status,durationMs:1,inputBytes:20,resultBytes:Buffer.byteLength(JSON.stringify(data)),exitCode:null,data}});
    const withResources=(item:ReturnType<typeof tool>,userCpuMs:number,peakRssKiB:number,extra={})=>({...item,value:{...item.value,exitCode:0,resources:{source:'linux-command-rusage',userCpuMs,systemCpuMs:10,peakRssKiB,filesystemInputs:2,filesystemOutputs:3,...extra}}});
    const outputs=[tool('inspect-file',{bytes:123,path:'fixture-private-path'}),tool('inspect-file',{bytes:'500'}),tool('inspect-file',{bytes:4},'failed'),
      withResources(tool('dependency-inventory',{scan:{files:10,parsed:3,reused:7}}),120,2000),withResources(tool('dependency-inventory',{scan:{files:8,parsed:6,reused:6}}),100,9999,{secret:'invalid-private-resource'}),
      withResources(tool('knowledge-review-plan',{observations:{sourceChecks:15,uniqueSourceObservations:4,reusedSourceObservations:11}}),40,3000),
      tool('validation-plan',{semanticReview:{reviewRequired:82,groups:70,avoidedReviews:12,relocationGroups:12,relocationReviewSites:24,entries:[{symbol:'fixture-private-relocation'}]}}),
      tool('validation-run',{semanticReview:{reviewRequired:4,groups:3,avoidedReviews:1,relocationGroups:1,relocationReviewSites:3}}),
      tool('validation-plan',{semanticReview:{reviewRequired:2,groups:2,avoidedReviews:0}})];
    await client.query(`INSERT INTO card_runs(id,card_id,project_id,card_revision,agent,executor,action,status,stage,input,output,metadata,created_at,finished_at) VALUES
      ($1,$3,$5,1,'fixture','plugin','execute','completed','completed','{}',$6,'{}',now(),now()),
      ($2,$4,$5,1,'fixture','plugin','execute','completed','completed','{}',$7,'{}',now(),now())`,[run,foreignRun,card,foreign,project,{outputs},{outputs:[tool('inspect-file',{bytes:999})]}]);
    const db={query:async(sql:string,params:unknown[])=>(await client.query(sql,params)).rows} as unknown as Db;
    const snapshot=await architectureSnapshot(db,card,run,{hours:24,product:'forge',component:'tools',cardScope:[card]});
    assert.equal(snapshot.status,'available');assert.equal(snapshot.events.length,9);
    const metrics=snapshot.metrics.find(row=>row.component==='tools')?.operationCounters;assert.ok(metrics);
    assert.deepEqual([metrics.toolFileBytesRead.sum,metrics.toolFileBytesRead.known],[123,1]);
    assert.deepEqual([metrics.toolSourceFiles.sum,metrics.toolSourcesParsed.sum,metrics.toolSourcesReused.sum,metrics.toolSourcesReused.known],[10,3,7,1]);
    assert.deepEqual([metrics.toolKnowledgeSourceChecks.sum,metrics.toolKnowledgeUniqueSources.sum,metrics.toolKnowledgeReusedSources.sum],[15,4,11]);
    assert.deepEqual([metrics.toolSemanticReviewRequired.sum,metrics.toolSemanticReviewGroups.sum,metrics.toolSemanticAvoidedReviews.sum],[88,75,13]);
    assert.deepEqual([metrics.toolRelocationGroups.sum,metrics.toolRelocationGroups.known,metrics.toolRelocationReviewSites.sum],[12,1,24]);
    assert.doesNotMatch(JSON.stringify(snapshot),/fixture-private-relocation/);
    assert.equal(metrics.toolsExecuted.sum,9);assert.equal(metrics.toolFailures.sum,1);
    assert.deepEqual([metrics.toolCpuUserMs.sum,metrics.toolCpuUserMs.known,metrics.toolCpuSystemMs.sum],[160,2,20]);
    assert.deepEqual([metrics.toolPeakRssKiB.sum,metrics.toolPeakRssKiB.max,metrics.toolPeakRssKiB.known],[null,3000,2]);
    assert.deepEqual([metrics.toolFilesystemInputs.sum,metrics.toolFilesystemOutputs.sum],[4,6]);assert.doesNotMatch(JSON.stringify(snapshot),/invalid-private-resource/);
    assert.doesNotMatch(JSON.stringify(snapshot),/fixture-private-path/);
    const denied=await architectureSnapshot(db,card,run,{hours:24,product:'forge',component:'tools',cardScope:[foreign]});
    assert.equal(denied.events.length,0);assert.equal(denied.metrics.length,0);
    if(process.platform==='linux'&&(await import('node:fs')).existsSync('/usr/bin/time')){
      const {mkdtemp,writeFile,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
      const {execFileSync}=await import('node:child_process'),{PluginRegistry,filesystemPlugin}=await import('./execution/registries'),{localToolsPlugin}=await import('./plugins/local-tools.plugin'),{verifyLocalToolReceipt}=await import('./execution/local-tool-contract');
      const root=await mkdtemp(join(tmpdir(),'orbit-tool-oam-fixture-'));
      try{
        execFileSync('/usr/bin/git',['init','-q'],{cwd:root});await writeFile(join(root,'fixture-private-file.txt'),'fixture');
        const registry=new PluginRegistry('dev');registry.register(filesystemPlugin());registry.register(localToolsPlugin);
        const actual=await registry.execute({plugin:'local-tools',action:'git-status',config:{}},{runId:foreignRun,cardId:foreign,userId:'fixture',projectId:project,title:'Fixture',prompt:'Inspect',workingDirectory:root,projectRoot:root,permissions:['filesystem.read','process.execute'],action:'execute',integrations:[],signal:new AbortController().signal});
        const receipt=verifyLocalToolReceipt(actual,'git-status');assert.ok(receipt.resources);
        await client.query('UPDATE card_runs SET output=$1 WHERE id=$2',[{outputs:[actual]},foreignRun]);
        const actualSnapshot=await architectureSnapshot(db,foreign,foreignRun,{hours:24,product:'forge',component:'tools',cardScope:[foreign]});
        const counters=actualSnapshot.metrics.find(row=>row.component==='tools')?.operationCounters;assert.ok(counters);
        assert.equal(counters.toolCpuUserMs.sum,receipt.resources.userCpuMs);assert.equal(counters.toolCpuSystemMs.sum,receipt.resources.systemCpuMs);assert.equal(counters.toolPeakRssKiB.max,receipt.resources.peakRssKiB);
        assert.equal(counters.toolFilesystemInputs.sum,receipt.resources.filesystemInputs);assert.equal(counters.toolFilesystemOutputs.sum,receipt.resources.filesystemOutputs);
        assert.equal(counters.toolPeakRssKiB.sum,null);assert.equal(counters.toolCpuUserMs.known,1);assert.doesNotMatch(JSON.stringify(actualSnapshot),/fixture-private-file/);
        assert.equal((await architectureSnapshot(db,foreign,foreignRun,{hours:24,product:'forge',component:'tools',cardScope:[card]})).events.length,0);
        process.stdout.write(`Measured command OAM fixture: ${JSON.stringify(receipt.resources)}\n`);
      }finally{await rm(root,{recursive:true,force:true});}
    }
  }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});

test('compaction telemetry retains estimates and method counts within the selected Card scope',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg'),{randomUUID}=await import('node:crypto');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000}),client=await pool.connect();
  try{
    await client.query('BEGIN');await client.query('CREATE TEMP TABLE context_run_manifests ON COMMIT DROP AS SELECT * FROM public.context_run_manifests WHERE false');
    const [card,foreign,project,run]=Array.from({length:4},()=>randomUUID());
    const metadata=(before:number,after:number,method:'semantic'|'lexical'|null)=>({configuration:{contextCompilation:{status:'ready',metrics:{estimator:'utf8-bytes-upper-bound/1',originalEligibleEstimatedTokens:before,compiledEstimatedTokens:after},...(method?{compactions:[{method}],decisions:[{state:'partial',reason:`${method}_documentary_compaction`,originalEstimatedTokens:100,deliveredEstimatedTokens:30}]}:{})},...(method==='semantic'?{contextCompaction:{semantic:{status:'matched'}}}:{})},privateBody:'fixture-private-compaction'});
    for(const [cardId,manifest] of [[card,metadata(955,181,'semantic')],[card,metadata(500,500,null)],[foreign,metadata(9999,1,'lexical')]] as const){
      await client.query("INSERT INTO context_run_manifests(id,queue,run_id,card_id,project_id,card_revision,created_at,manifest) VALUES($1,'card_runs',$2,$3,$4,1,now(),$5)",[randomUUID(),run,cardId,project,manifest]);
    }
    const db={query:async(sql:string,params:unknown[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const snapshot=await architectureSnapshot(db,card,run,{hours:24,product:'forge',component:'compactor',cardScope:[card]});
    assert.equal(snapshot.status,'available');assert.equal(snapshot.events.length,2);assert.deepEqual(snapshot.events.map(event=>event.phase).sort(),['no_compaction','semantic_compaction']);
    const metric=snapshot.metrics.find(row=>row.component==='compactor')!;const counters=metric.operationCounters!;
    assert.deepEqual([counters.compactionOriginalEstimatedBytes.sum,counters.compactionDeliveredEstimatedBytes.sum,counters.compactionSavedEstimatedBytes.sum],[1455,681,774]);
    assert.deepEqual([counters.compactionSemanticBlocks.sum,counters.compactionLexicalBlocks.sum,counters.compactionSemanticAttempts.sum],[1,0,1]);
    assert.deepEqual([counters.compactionExcerptOriginalEstimatedBytes.sum,counters.compactionExcerptDeliveredEstimatedBytes.sum,counters.compactionExcerptDeliveredEstimatedBytes.known],[100,30,1]);
    assert.doesNotMatch(JSON.stringify(snapshot),/fixture-private-compaction/);
    const remote={schema:'orbit-observability-source/1',product:'workspace',events:[],metrics:[{...metric,product:'workspace'}]};
    const local=await architectureSnapshot(db,card,run,{hours:24,product:'workspace',component:'compactor',cardScope:[card]});
    const merged=mergeProductSnapshots(local,{workspace:remote});assert.deepEqual(merged.metrics.find(row=>row.product==='workspace')?.operationCounters,counters);
    const denied=await architectureSnapshot(db,card,run,{hours:24,product:'forge',component:'compactor',cardScope:[foreign]});assert.equal(denied.events.length,0);
  }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});

test('retrieval observations aggregate measured cache work, preserve nulls, and filter local embedding models',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg'),{randomUUID}=await import('node:crypto');
  const {recordKnowledgeObservation}=await import('./execution/knowledge-observations');
  const {localEmbeddingModel}=await import('./plugins/ai/embeddings');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000}),client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE context_retrieval_observations (LIKE public.context_retrieval_observations INCLUDING DEFAULTS) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE context_run_manifests ON COMMIT DROP AS SELECT * FROM public.context_run_manifests WHERE false');
    const [card,foreign,project,run]=Array.from({length:4},()=>randomUUID());
    const db={query:async(sql:string,params:unknown[]=[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const scope:import('./execution/context-manifest').ContextManifestIdentity={cardId:card,runId:run,projectId:project,cardRevision:1,queue:'card_runs',workspaceId:null,actorId:randomUUID(),runtimeId:'dev',executor:'codex',executionType:'card_execution'};
    const lexical={durationMs:10,candidateCount:2,corpusBytes:40,chunkCacheHits:0,chunkCacheMisses:2,selectedChunks:1,semanticReplays:0};
    const {ProjectKnowledgeRetriever,defaultKnowledgeRetrievalPolicy}=await import('./execution/knowledge-retrieval');
    const {hashContextText}=await import('./execution/context-manifest');
    const text='calendário turmas de autorização';
    let measured:import('./execution/knowledge-retrieval').LexicalRetrievalObservation|undefined;
    const source:import('./execution/context-manifest').ContextSource={schemaVersion:1,id:'document:fixture',type:'document',origin:'project_document',resourceId:'fixture',ownerId:scope.actorId,scope:{runtimeId:scope.runtimeId,projectId:scope.projectId,workspaceId:scope.workspaceId,actorId:scope.actorId},version:'1',contentHash:hashContextText(text),availability:'available',required:false,selectionReason:'fixture',dependencies:[],trust:'documental'};
    await new ProjectKnowledgeRetriever().retrieve({identity:scope,query:{text:'calendário turmas',fields:['title'],cardId:card,cardRevision:1},candidates:[{source,text,authorizationPolicy:'fixture'}],policy:defaultKnowledgeRetrievalPolicy(),authorize:async()=>true,observe:value=>{measured=value;}});
    assert.ok(measured);
    await recordKnowledgeObservation(db,scope,{component:'lexical',purpose:'initial',measurement:measured});
    await recordKnowledgeObservation(db,scope,{component:'lexical',purpose:'dynamic',measurement:{...lexical,chunkCacheHits:2,chunkCacheMisses:0}});
    await recordKnowledgeObservation(db,{...scope,cardId:foreign},{component:'lexical',purpose:'initial',measurement:{...lexical,corpusBytes:999}});
    const semantic={model:localEmbeddingModel.id,durationMs:18,cacheHits:2,cacheMisses:0,requests:1,embeddedPassages:0,embeddedQueries:1,status:'recorded' as const};
    await recordKnowledgeObservation(db,scope,{component:'semantic',purpose:'initial',measurement:semantic});
    await recordKnowledgeObservation(db,scope,{component:'semantic',purpose:'compaction',measurement:{...semantic,cacheHits:null,cacheMisses:null,requests:0,embeddedQueries:0,status:'error'}});
    const snapshot=await architectureSnapshot(db,card,run,{component:'lexical',hours:24});
    assert.equal(snapshot.status,'available');assert.equal(snapshot.events.length,2);
    const counters=snapshot.metrics[0].operationCounters!;
    assert.equal(counters.lexicalCorpusBytes.sum,measured.corpusBytes+40);assert.equal(counters.lexicalCacheHits.sum,measured.chunkCacheHits+2);assert.equal(counters.lexicalCacheMisses.sum,measured.chunkCacheMisses);
    assert.equal(counters.lexicalThreadCpuMicros.sum,measured.threadCpuMicros);assert.equal(counters.lexicalThreadCpuMicros.known,measured.threadCpuMicros===null?0:1);
    assert.equal(snapshot.metrics[0].knownDurations,2);
    const vectors=await architectureSnapshot(db,card,run,{component:'semantic',model:localEmbeddingModel.id,hours:24});
    assert.equal(vectors.status,'available');assert.equal(vectors.events.length,2);
    assert.equal(vectors.metrics[0].operationCounters?.embeddingCacheHits.known,1);assert.equal(vectors.metrics[0].operationCounters?.embeddingCacheHits.sum,2);
    assert.equal(vectors.metrics[0].operationCounters?.embeddingRequests.sum,1);assert.equal(vectors.metrics[0].failures,1);
    const remote={schema:'orbit-observability-source/1',product:'workspace',events:vectors.events.map(event=>({...event,product:'workspace',id:event.id.replace('forge_','workspace_')})),metrics:vectors.metrics.map(metric=>({...metric,product:'workspace'}))};
    assert.deepEqual(mergeProductSnapshots(snapshot,{workspace:remote}).metrics.find(row=>row.product==='workspace')?.operationCounters,vectors.metrics[0].operationCounters);
    const historical={configuration:{knowledgeRetrieval:{semantic:{schemaVersion:1,model:localEmbeddingModel.id,status:'matched'}}}};
    await client.query('INSERT INTO context_run_manifests(id,queue,run_id,card_id,project_id,card_revision,manifest,created_at) VALUES($1,$2,$3,$4,$5,1,$6,now())',[randomUUID(),'card_runs',run,card,project,JSON.stringify(historical)]);
    const both=await architectureSnapshot(db,card,run,{component:'semantic',model:localEmbeddingModel.id,hours:24});
    assert.ok(both.events.some(event=>event.phase==='retrieval_matched'&&event.model===localEmbeddingModel.id));
    assert.equal(both.metrics[0].operationCounters?.embeddingCacheHits.sum,2);
  }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});

test('OAM totals CLI CPU and I/O, takes the peak RSS maximum and leaves legacy observations unmeasured', {skip:!process.env.DATABASE_URL}, async () => {
  const {Pool} = await import('pg');
  const {recordArchitectureObservation} = await import('./architecture-operations');
  const pool = new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000});
  const client = await pool.connect();
  try {
    await client.query('CREATE TEMP TABLE delivery_audit(id bigint GENERATED ALWAYS AS IDENTITY,run_id uuid,event text,details jsonb,created_at timestamptz DEFAULT now(),actor_id uuid)');
    const db = {
      query: async (sql:string,params?:unknown[]) => (await client.query(sql,params)).rows,
      pool: {connect: async () => ({query:client.query.bind(client),release(){}})},
    } as unknown as Db;
    const actorId = randomUUID();
    const access = {
      accountByEmail: async () => ({id:actorId}),
      require: async (id:string, permission:string) => {
        assert.equal(id,actorId);
        assert.equal(permission,'environments.manage');
      },
    } as unknown as Parameters<typeof recordArchitectureObservation>[1];
    const counters = {changedFiles:1,impactedFiles:1,affectedRuntimes:0,affectedPluginReferences:0,recommendedChecks:0,unknownFiles:0};
    for (const resources of [
      {},
      {cliCpuUserMicros:21,cliCpuSystemMicros:0},
      {cliCpuUserMicros:39,cliCpuSystemMicros:10,cliFilesystemInputs:0,cliFilesystemOutputs:16,cliPeakRssKiB:64000},
      {cliFilesystemInputs:12,cliFilesystemOutputs:16,cliPeakRssKiB:72000},
    ]) {
      const payload = {
        operation:'architecture_observation',actorEmail:'fixture@example.invalid',
        observation:{
          schemaVersion:1,eventId:randomUUID(),durationMs:10,component:'da',phase:'impact_analyzed',
          status:'recorded',runtimeId:null,referenceHash:'a'.repeat(64),counters:{...counters,...resources},
        },
      };
      assert.equal((await recordArchitectureObservation(db,access,payload)).replayed,false);
      assert.equal((await recordArchitectureObservation(db,access,payload)).replayed,true);
    }
    const snapshot = await architectureSnapshot(db,null,null,{hours:24,product:'forge',component:'da'});
    assert.equal(snapshot.status,'available');
    assert.equal(snapshot.events.filter(row=>row.id.startsWith('forge_architecture:')).length,4);
    const values = snapshot.metrics.filter(row=>row.component==='da').map(row=>row.operationCounters);
    const totals = (key:string) => values.reduce(([sum,known],row)=>[
      sum+(row?.[key]?.sum??0),known+(row?.[key]?.known??0)
    ],[0,0]);
    assert.deepEqual(totals('cliCpuUserMicros'),[60,2]);
    assert.deepEqual(totals('cliCpuSystemMicros'),[10,2]);
    assert.deepEqual(totals('cliFilesystemInputs'),[12,2]);
    assert.deepEqual(totals('cliFilesystemOutputs'),[32,2]);
    const peaks=values.flatMap(row=>row?.cliPeakRssKiB?[row.cliPeakRssKiB]:[]);
    assert.equal(Math.max(...peaks.map(row=>row.max??0)),72000);
    assert.ok(peaks.every(row=>row.sum===null));
    assert.equal(peaks.reduce((count,row)=>count+row.known,0),2);
    const validation={validationChecksPlanned:2,validationChecksExecuted:2,validationChecksPassed:2,validationChecksFailed:0,validationChecksCached:0,validationChecksBlocked:0,validationApprovals:1,validationFailures:0,validationImpediments:0};
    for(const [status,counts] of [['recorded',validation],['blocked',{...validation,validationChecksExecuted:0,validationChecksPassed:0,validationChecksBlocked:2,validationApprovals:0,validationImpediments:1}]] as const){
      await recordArchitectureObservation(db,access,{operation:'architecture_observation',actorEmail:'fixture@example.invalid',observation:{schemaVersion:1,eventId:randomUUID(),durationMs:8,component:'validation',phase:'core_validation_observed',status,runtimeId:null,referenceHash:'c'.repeat(64),counters:counts}});
    }
    const validated=await architectureSnapshot(db,null,null,{hours:24,product:'forge',component:'validation',operationMode:'deterministic'});
    assert.equal(validated.events.length,2);
    const validationSum=(name:string)=>validated.metrics.reduce((total,row)=>total+(row.operationCounters?.[name]?.sum??0),0);
    assert.equal(validationSum('validationApprovals'),1);
    assert.equal(validationSum('validationImpediments'),1);
    assert.equal(validationSum('validationChecksExecuted'),2);
    const index = {indexedDocuments:2,chunks:7,reusedDocuments:1,updatedDocuments:1,skippedDocuments:0};
    for (const counters of [
      index,
      {...index,hashedIndexChunks:3,reusedIndexChunkHashes:4},
      {...index,hashedIndexChunks:0,reusedIndexChunkHashes:7},
    ]) {
      await recordArchitectureObservation(db,access,{
        operation:'architecture_observation',actorEmail:'fixture@example.invalid',
        observation:{schemaVersion:1,eventId:randomUUID(),durationMs:5,component:'oke',phase:'index_updated',
          status:'recorded',runtimeId:null,referenceHash:'b'.repeat(64),counters},
      });
    }
    const oke = await architectureSnapshot(db,null,null,{hours:24,product:'forge',component:'oke'});
    assert.equal(oke.status,'available');
    const buckets=oke.metrics.filter(row=>row.component==='oke').map(row=>row.operationCounters);
    const sum=(name:string)=>buckets.reduce((total,row)=>total+(row?.[name]?.sum??0),0);
    const known=(name:string)=>buckets.reduce((total,row)=>total+(row?.[name]?.known??0),0);
    assert.equal(sum('chunks'),21);
    assert.equal(known('chunks'),3);
    assert.equal(sum('hashedIndexChunks'),3);
    assert.equal(sum('reusedIndexChunkHashes'),11);
    assert.equal(known('hashedIndexChunks'),2);
    assert.equal(known('reusedIndexChunkHashes'),2);
  } finally {
    client.release();
    await pool.end();
  }
});

test('component evidence projects persisted revisions, context and audit receipts with isolated scope',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg');
  const {ContextManifestRepository,createContextManifest,hashContextText}=await import('./execution/context-manifest');
  const {validateArchitectureObservation}=await import('./architecture-operations');
  const {observeContextCatalog,observeContextResolution}=await import('./infrastructure/context-operation-observations');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000}),client=await pool.connect();
  try{
    await client.query('BEGIN');
    for(const table of ['card_revisions','card_facet_revisions','card_successions','context_run_manifests','context_manifest_verifications','context_bridge_events','delivery_audit'])await client.query(`CREATE TEMP TABLE ${table} ON COMMIT DROP AS SELECT * FROM public.${table} WHERE false`);
    await client.query('ALTER TABLE context_run_manifests ALTER COLUMN created_at SET DEFAULT now()');
    await client.query('CREATE TEMP TABLE context_operation_observations (LIKE public.context_operation_observations INCLUDING DEFAULTS INCLUDING CONSTRAINTS) ON COMMIT DROP');
    const [card,foreign,project,run,actor,bridge]=Array.from({length:6},()=>randomUUID());
    const db={query:async(sql:string,params:unknown[]=[]) => (await client.query(sql,params)).rows} as unknown as Db;
    const catalog={resources:[{secret:'fixture-private-catalog'}],references:[{}]};
    assert.equal(await observeContextCatalog(db,{projectId:project},()=>catalog),catalog);
    await assert.rejects(()=>observeContextCatalog(db,{projectId:project},()=>{throw new Error('fixture-private-catalog-error');}),/fixture-private-catalog-error/);
    const resolution={projectId:project,queue:'card_runs' as const,runId:run,cardId:card,cardRevision:2};
    assert.equal(await observeContextResolution(db,resolution,async()=>42),42);
    await assert.rejects(()=>observeContextResolution(db,resolution,async()=>{throw new Error('fixture-private-context-error');}),/fixture-private-context-error/);
    await observeContextResolution(db,{...resolution,runId:'pending',cardId:foreign},async()=>true);
    for(const [id,revision] of [[card,1],[card,2],[foreign,1]])await client.query('INSERT INTO card_revisions(card_id,revision,created_at) VALUES($1,$2,now())',[id,revision]);
    await client.query("INSERT INTO card_facet_revisions(card_id,facet,revision,created_at) VALUES($1,'development',2,now())",[card]);
    await client.query('INSERT INTO card_successions(predecessor_id,predecessor_revision,successor_id,successor_revision,created_at) VALUES($1,2,$2,1,now())',[card,foreign]);
    const identity:import('./execution/context-manifest').ContextManifestIdentity={queue:'card_runs',runId:run,cardId:card,cardRevision:2,projectId:project,workspaceId:null,actorId:actor,runtimeId:'dev',executor:'codex',executionType:'card_execution'};
    const scope={runtimeId:'dev',projectId:project,workspaceId:null,actorId:actor};
    const source:import('./execution/context-manifest').ContextSource={schemaVersion:1,id:`card:${card}`,type:'demand',origin:'card',resourceId:card,ownerId:actor,scope,version:'2',contentHash:hashContextText('fixture-private-body'),availability:'available',required:true,selectionReason:'fixture',dependencies:[],trust:'documental'};
    const manifest=createContextManifest({identity,sources:[source],configuration:{},git:null,checkout:null,assemblyPolicy:'fixture',material:{contextHash:hashContextText('fixture-private-body'),promptHash:hashContextText('fixture-private-body')}});
    const repository=new ContextManifestRepository(db),record=await repository.store(client,manifest);
    await repository.observe(record.id,{phase:'pre_execution',compatibility:{status:'changed',changes:[`source:card:${card}`],reasons:['fixture-private-reason']}});
    for(const [seq,request,capability,phase,status,delay] of [[1,'a','sources.read','request_received',null,3000],[2,'a','sources.read','response_emitted','ok',2000],[3,'b','knowledge.search','request_received',null,1500],[4,'b','knowledge.search','response_prepared','ok',1000]]){
      await client.query(`INSERT INTO context_bridge_events(id,event_sequence,bridge_id,queue,run_id,card_id,project_id,card_revision,phase,request_id,capability,status,observed_at) VALUES($1,$2,$3,'card_runs',$4,$5,$6,2,$7,$8,$9,$10,now()-($11::int*interval '1 millisecond'))`,[randomUUID(),seq,bridge,run,card,project,phase,request,capability,status,delay]);
    }
    const base={schemaVersion:1,durationMs:20,status:'recorded',runtimeId:null,referenceHash:'a'.repeat(64)};
    const receipts=[{component:'da',phase:'impact_analyzed',counters:{changedFiles:1,impactedFiles:3,affectedRuntimes:1,affectedPluginReferences:2,recommendedChecks:1,unknownFiles:0,pceDependencyEdges:2,pceKnowledgeConflicts:1}}, {component:'pce',phase:'dependency_cycles_observed',counters:{pceCycleAnalyses:1,pceDependencyEdges:5,pceSourceCycles:2,pceBoundaryViolations:0}}, {component:'psr',phase:'snapshot_observed',counters:{runtimes:1,projections:3,projectionDivergences:0,ownershipPending:0,ownershipReviewed:1,workingTreeChanges:0,liveCatalogs:1,activePlugins:2,observedSources:null,pluginAvailableCapabilities:4,pluginDependencyReferences:2,pluginBlocked:1,pluginVersionDivergences:0}}];
    for(const receipt of receipts){const valid=validateArchitectureObservation({...base,eventId:randomUUID(),...receipt});await client.query("INSERT INTO delivery_audit(event,details,created_at,actor_id) VALUES('architecture.observation',$1,now(),$2)",[valid,actor]);}
    const total=(snapshot:Awaited<ReturnType<typeof architectureSnapshot>>,counter:string)=>snapshot.metrics.reduce((sum,row)=>sum+(row.operationCounters?.[counter]?.sum??0),0);
    const filters={product:'forge' as const,hours:24,cardScope:[card]};
    const cvm=await architectureSnapshot(db,card,null,{...filters,component:'cvm'});assert.equal(cvm.status,'available');assert.equal(total(cvm,'cvmBaseRevisions'),2);assert.equal(total(cvm,'cvmBaseChanges'),1);assert.equal(total(cvm,'cvmFacetChanges'),1);assert.equal(total(cvm,'cvmSuccessionPredecessors'),1);assert.equal(total(cvm,'cvmDemandConflicts'),1);assert.equal(total(cvm,'cvmSuccessionSuccessors'),0);
    const pcr=await architectureSnapshot(db,card,run,{...filters,component:'pcr'});assert.equal(pcr.status,'available');assert.equal(total(pcr,'pcrCapturedReferences'),1);assert.equal(total(pcr,'pcrChangedReferences'),1);assert.equal(total(pcr,'pcrSourceQueries'),1);assert.equal(total(pcr,'pcrReferenceReads'),1);
    const globalPcr=await architectureSnapshot(db,null,null,{product:'forge',component:'pcr',hours:24});assert.equal(total(globalPcr,'pcrCatalogQueries'),2);assert.equal(total(globalPcr,'pcrCatalogFailures'),1);assert.equal(total(globalPcr,'pcrCatalogVisibleSources'),1);assert.equal(total(globalPcr,'pcrCatalogDeclaredReferences'),1);assert.equal(total(pcr,'pcrCatalogQueries'),0);
    const ce=await architectureSnapshot(db,card,run,{...filters,component:'ce'});assert.equal(ce.status,'available');assert.equal(total(ce,'ceResolvedContexts'),1);assert.equal(total(ce,'ceAdditionalRetrievals'),1);assert.equal(total(ce,'ceIncompatibleContexts'),1);assert.equal(total(ce,'ceResolutionAttempts'),2);assert.equal(total(ce,'ceResolutionFailures'),1);assert.equal(total(ce,'ceResolutionSuccesses'),1);assert.equal(ce.events.filter(event=>event.phase==='resolution_attempt'&&event.duration_ms!==null).length,2);assert.ok(ce.events.some(event=>event.phase==='additional_retrieval'&&event.duration_ms===500));
    const pce=await architectureSnapshot(db,null,null,{component:'pce',product:'forge',hours:24});assert.equal(pce.status,'available');assert.equal(total(pce,'pceImpactAnalyses'),1);assert.equal(total(pce,'pceAffectedFiles'),3);assert.equal(total(pce,'pceSourceCycles'),2);assert.equal(total(pce,'pceDependencyEdges'),7);
    const plugins=await architectureSnapshot(db,null,null,{component:'plugin_architecture',product:'forge',hours:24});assert.equal(plugins.status,'available');assert.equal(total(plugins,'pluginAvailableCapabilities'),4);assert.equal(total(plugins,'pluginBlocked'),1);
    const denied=await architectureSnapshot(db,card,run,{...filters,cardScope:[foreign],component:'pcr'});assert.equal(denied.events.length,0);assert.equal(denied.metrics.length,0);
    assert.doesNotMatch(JSON.stringify({cvm,pcr,globalPcr,ce,pce,plugins}),/fixture-private/);
    const extension={schema:'orbit-component-evidence/1',components:['pcr','ce','cvm'],events:pcr.events.map(row=>({...row,product:'workspace',id:row.id.replace('forge_','workspace_')})),metrics:pcr.metrics.map(row=>({...row,product:'workspace'}))};
    const remote={schema:'orbit-observability-source/1',product:'workspace',events:[],metrics:[],componentEvidence:extension};
    const local=await architectureSnapshot(db,card,run,{product:'workspace',component:'pcr',hours:24});
    const merged=mergeProductSnapshots(local,{workspace:remote});assert.equal(merged.componentEvidenceSourceStatus.workspaceNative,'available');assert.deepEqual(merged.metrics.find(row=>row.product==='workspace')?.operationCounters,pcr.metrics[0].operationCounters);
    const legacy=mergeProductSnapshots(local,{workspace:{schema:remote.schema,product:'workspace',events:[],metrics:[]}});assert.equal(legacy.componentEvidenceSourceStatus.workspaceNative,'unavailable');
    const invalid=mergeProductSnapshots(local,{workspace:{...remote,componentEvidence:{...extension,metrics:[{...extension.metrics[0],operationCounters:{arbitrary:{sum:1,known:1}}}]}}});assert.equal(invalid.componentEvidenceSourceStatus.workspaceNative,'unavailable');
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});

test('signed source read receipts preserve elapsed time and classify failures without private diagnostics',async()=>{
  const {observeProductSourceRead}=await import('./product-observability-client');
  const {HttpException}=await import('@nestjs/common');
  const payload={schema:'fixture'};
  const received=await observeProductSourceRead(async()=>payload);
  assert.equal(received.response,payload);assert.equal(received.observation.status,'received');assert.ok(received.observation.elapsedMs>=0);
  const refused=await observeProductSourceRead(async()=>{throw new HttpException('fixture-private',403)});
  assert.equal(refused.response,null);assert.equal(refused.observation.status,'refused');assert.equal(refused.observation.serviceStatus,403);
  const unavailable=await observeProductSourceRead(async()=>{throw new Error('fixture-private')});
  assert.equal(unavailable.response,null);assert.equal(unavailable.observation.status,'unavailable');assert.doesNotMatch(JSON.stringify([refused,unavailable]),/fixture-private/);
});

 test('OAM projects actual Card validation tool receipts and preserves unknown historical attempts',{skip:!process.env.DATABASE_URL},async()=>{
   const {Pool}=await import('pg'),{randomUUID}=await import('node:crypto'),{resolve}=await import('node:path');
   const {PluginRegistry,filesystemPlugin}=await import('./execution/registries'),{localToolsPlugin}=await import('./plugins/local-tools.plugin');
   const {verifyLocalToolReceipt,LocalToolExecutionError,localToolFailureOutput}=await import('./execution/local-tool-contract');
   const {isValidationSummary}=await import('./domain/validation-summary');
   const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000}),client=await pool.connect();
   try{
     await client.query('BEGIN');
     await client.query('CREATE TEMP TABLE card_runs ON COMMIT DROP AS SELECT * FROM public.card_runs WHERE false');
     await client.query('CREATE TEMP TABLE workspace_codex_runs ON COMMIT DROP AS SELECT * FROM public.workspace_codex_runs WHERE false');
     const [card,run,project,foreign]=Array.from({length:4},()=>randomUUID());
     const root=resolve(__dirname,'../../../../..');
     const registry=new PluginRegistry('dev');registry.register(filesystemPlugin());registry.register(localToolsPlugin);
     const input={runId:run,cardId:card,userId:'fixture',projectId:project,title:'Fixture',prompt:'Validate',workingDirectory:root,projectRoot:root,permissions:['filesystem.read','filesystem.write','process.execute'],writeScope:['.orbit/cache/checks'],action:'execute' as const,integrations:[],signal:new AbortController().signal};
     const actual=await registry.execute({plugin:'local-tools',action:'validation-run',config:{path:'scripts/verify-plugin-compatibility.mjs'}},input);
     const receipt=verifyLocalToolReceipt(actual,'validation-run');
     assert.ok(isValidationSummary(receipt.validation));assert.equal(receipt.validation.validationApprovals,1);
     assert.ok(receipt.validation.validationChecksCached+receipt.validation.validationChecksPassed>0);
     assert.throws(()=>verifyLocalToolReceipt({...actual,value:{...receipt,validation:{...receipt.validation,validationApprovals:2}}},'validation-run'),/Resumo de validação/);
     assert.throws(()=>verifyLocalToolReceipt({...actual,value:{...receipt,validation:{...receipt.validation,secret:'private'}}},'validation-run'),/Resumo de validação/);
     const metadata={...receipt.validation,validationChecksPlanned:2,validationChecksExecuted:1,validationChecksPassed:0,validationChecksFailed:1,validationChecksCached:0,validationChecksBlocked:1,validationApprovals:0,validationFailures:1,validationImpediments:0};
     const failure=localToolFailureOutput(new LocalToolExecutionError('fixture private',{...receipt,status:'failed',data:null,resultBytes:0,exitCode:1,validation:metadata}))!.outputs[0];
     const legacyData={ok:true,verificationStatus:'passed',checkCount:2,checks:[{id:'private-check',status:'passed'},{id:'private-cache',status:'cached'}]};
     const legacy={...actual,value:{...receipt,validation:undefined,data:legacyData,resultBytes:Buffer.byteLength(JSON.stringify(legacyData))}};
     const truncated={...legacy,value:{...legacy.value,data:{...legacyData,checkCount:55}}};
     const invalid={...actual,value:{...receipt,validation:{...receipt.validation,validationApprovals:2}}};
     const scalar={...actual,value:{...receipt,validation:'malformed-private'}};
     const unknown={...failure,value:{...failure.value,validation:undefined}};
     await client.query(`INSERT INTO card_runs(id,card_id,project_id,card_revision,agent,executor,action,status,stage,input,output,metadata,created_at,finished_at) VALUES ($1,$2,$3,4,'fixture','plugin','execute','success','completed','{}',$4,'{}',now(),now())`,[run,card,project,{outputs:[actual,failure,legacy,truncated,invalid,scalar,unknown]}]);
     const db={query:async(sql:string,params:unknown[])=>(await client.query(sql,params)).rows} as unknown as Db;
     const filters={hours:24,product:'forge' as const,component:'validation',operationMode:'deterministic' as const,cardScope:[card]};
     const snapshot=await architectureSnapshot(db,card,run,filters);
     assert.equal(snapshot.status,'available');assert.equal(snapshot.events.length,7);
     assert.ok(snapshot.events.every(event=>event.card_id===card&&event.run_id===run&&Number(event.card_revision)===4));
     const total=(name:string)=>snapshot.metrics.reduce((sum,row)=>sum+(row.operationCounters?.[name]?.sum??0),0);
     const known=(name:string)=>snapshot.metrics.reduce((sum,row)=>sum+(row.operationCounters?.[name]?.known??0),0);
     assert.equal(total('validationApprovals'),2);assert.equal(total('validationFailures'),1);
     assert.equal(total('validationChecksCached'),receipt.validation.validationChecksCached+1);
     assert.equal(total('validationChecksExecuted'),receipt.validation.validationChecksExecuted+2);
     assert.equal(total('validationUnknownAttempts'),4);assert.equal(known('validationChecksPlanned'),3);
     assert.doesNotMatch(JSON.stringify(snapshot),/private-check|private-cache|malformed-private/);
     assert.equal((await architectureSnapshot(db,card,run,{...filters,cardScope:[foreign]})).events.length,0);
     assert.equal((await architectureSnapshot(db,card,run,{...filters,component:'tools',operationMode:undefined})).events.length,7);
     process.stdout.write(`Observed Card validation fixture: ${JSON.stringify(receipt.validation)}\n`);
   }finally{await client.query('ROLLBACK');client.release();await pool.end();}
 });


test('plugin operation metadata persists through the registry and correlates native and remote runs',{skip:!process.env.DATABASE_URL},async()=>{
  const {Pool}=await import('pg'),{randomUUID}=await import('node:crypto');
  const {PluginRegistry}=await import('./execution/registries');
  const {createPluginOperationObserver}=await import('./infrastructure/plugin-operation-observations');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1}),client=await pool.connect();
  try{
    await client.query('BEGIN');
    for(const table of ['card_runs','workspace_codex_runs'])await client.query(`CREATE TEMP TABLE ${table} ON COMMIT DROP AS SELECT * FROM public.${table} WHERE false`);
    await client.query('CREATE TEMP TABLE plugin_operation_observations (LIKE public.plugin_operation_observations INCLUDING DEFAULTS) ON COMMIT DROP');
    const [card,run,project,foreign,remoteRun,remoteCard,remoteProject,actor]=Array.from({length:8},()=>randomUUID());
    await client.query(`INSERT INTO card_runs(id,card_id,project_id,card_revision,agent,executor,action,status,stage,input,metadata,created_at,finished_at) VALUES($1,$2,$3,4,'fixture','plugin','execute','success','completed','{}','{}',now(),now())`,[run,card,project]);
    await client.query(`INSERT INTO workspace_codex_runs(source_run_id,source_runtime,source_card_id,source_project_id,actor_id,forge_project_id,card_revision,input,status,stage,created_at) VALUES($1,'prod',$2,$3,$4,$5,7,'{}','success','result',now())`,[remoteRun,remoteCard,remoteProject,actor,project]);
    const db={query:async(sql:string,params:unknown[])=>(await client.query(sql,params)).rows} as unknown as Db;
    const registry=new PluginRegistry('dev',createPluginOperationObserver(db));
    registry.register({id:'fixture',name:'Fixture',version:'1.0.0',actions:[{id:'run',name:'Run',permissions:['fixture.run'],inputSchema:{type:'object'},async execute(config){if(config.fail)throw Error('fixture-private-error');return {type:'text',value:'fixture-private-output'}}}]});
    const input={runId:run,cardId:card,projectId:project,userId:actor,title:'fixture-private',prompt:'fixture-private',workingDirectory:'.',projectRoot:'.',permissions:['fixture.run'],action:'execute' as const,integrations:[],signal:new AbortController().signal};
    await registry.execute({plugin:'fixture',action:'run'},input);
    await assert.rejects(()=>registry.execute({plugin:'fixture',action:'run',config:{fail:true}},input),/fixture-private-error/);
    await assert.rejects(()=>registry.execute({plugin:'fixture',action:'run'},{...input,permissions:[]}),/Permissão/);
    await registry.execute({plugin:'fixture',action:'run'},{...input,runId:remoteRun,cardId:remoteCard});
    const filters={component:'plugin_operations',product:'forge' as const,hours:24,cardScope:[card]};
    const snapshot=await architectureSnapshot(db,card,run,filters);
    assert.equal(snapshot.status,'available');assert.equal(snapshot.events.length,3);
    const total=(key:string)=>snapshot.metrics.reduce((sum,row)=>sum+(row.operationCounters?.[key]?.sum??0),0);
    assert.equal(total('pluginOperationsAttempted'),3);assert.equal(total('pluginOperationsInvoked'),2);assert.equal(total('pluginOperationsSucceeded'),1);assert.equal(total('pluginOperationFailures'),1);assert.equal(total('pluginOperationBlocks'),1);
    assert.ok(snapshot.events.every(row=>row.card_id===card&&row.run_id===run&&Number(row.card_revision)===4&&row.phase==='fixture:run'));
    assert.doesNotMatch(JSON.stringify(snapshot),/fixture-private/);
    assert.equal((await architectureSnapshot(db,card,run,{...filters,cardScope:[foreign]})).events.length,0);
    const remote=await architectureSnapshot(db,remoteCard,remoteRun,{...filters,product:'workspace',cardScope:[remoteCard]});
    assert.equal(remote.status,'available');assert.equal(remote.events.length,1);assert.equal(remote.events[0].project_id,remoteProject);assert.equal(Number(remote.events[0].card_revision),7);assert.equal(remote.events[0].product,'workspace');
    const legacy={schema:'orbit-observability-source/1',product:'workspace',events:[],metrics:[],componentEvidence:{schema:'orbit-component-evidence/1',components:['pcr','ce','cvm'],events:[],metrics:[]}};
    assert.equal(mergeProductSnapshots(remote,{workspace:legacy}).componentEvidenceSourceStatus.workspaceNative,'unavailable');
    const upgraded={...legacy,componentEvidence:{...legacy.componentEvidence,components:['pcr','ce','cvm','plugin_operations'],events:[],metrics:[]}};
    assert.equal(mergeProductSnapshots(remote,{workspace:upgraded}).componentEvidenceSourceStatus.workspaceNative,'available');
    const {createProviderProcessObserver}=await import('./infrastructure/provider-process-observations');
    const observe=createProviderProcessObserver(db);
    const identity={source:'technical' as const,runId:remoteRun,cardId:remoteCard,projectId:remoteProject,cardRevision:7,model:'fixture-model',durationMs:50,status:'completed' as const};
    const resource={source:'linux-command-rusage' as const,userCpuMs:20,systemCpuMs:10,peakRssKiB:1000,filesystemInputs:0,filesystemOutputs:2};
    const observation={...identity,id:randomUUID(),resources:resource};
    await observe(observation);await observe(observation);
    await observe({...identity,id:randomUUID(),resources:{...resource,peakRssKiB:2000}});
    await observe({...identity,id:randomUUID(),resources:null,status:'interrupted'});
    const providerFilters={...filters,component:'provider_process',product:'workspace' as const,cardScope:[remoteCard],operationMode:'assisted' as const};
    const measured=await architectureSnapshot(db,remoteCard,remoteRun,providerFilters);
    assert.equal(measured.status,'available');assert.equal(measured.events.length,3);assert.ok(measured.events.every(row=>row.product==='workspace'&&row.project_id===remoteProject));
    const resources=measured.metrics[0]?.operationCounters;
    assert.equal(resources?.providerProcesses.sum,3);assert.equal(resources?.providerProcessResourcesKnown.sum,2);assert.equal(resources?.providerProcessCpuUserMs.sum,40);assert.equal(resources?.providerProcessPeakRssKiB.max,2000);
    assert.equal((await architectureSnapshot(db,remoteCard,remoteRun,{...providerFilters,cardScope:[foreign]})).events.length,0);
    const signedProvider={...legacy,componentEvidence:{...legacy.componentEvidence,components:['pcr','ce','cvm','plugin_operations','provider_process'],events:[],metrics:measured.metrics}};
    const mergedProvider=mergeProductSnapshots(measured,{workspace:signedProvider});
    assert.equal(mergedProvider.componentEvidenceSourceStatus.workspaceNative,'available');
    assert.ok(mergedProvider.metrics.some(row=>row.operationCounters?.providerProcessPeakRssKiB?.max===2000));
    assert.equal(mergeProductSnapshots(measured,{workspace:upgraded}).componentEvidenceSourceStatus.workspaceNative,'unavailable');
    const interactiveRun=randomUUID();
    const interactive={source:'interactive' as const,runId:interactiveRun,cardId:card,projectId:project,cardRevision:4,durationMs:100,status:'completed' as const};
    await observe({...interactive,id:randomUUID(),resources:{source:'linux-process-interval',measurementStatus:'observed',userCpuMs:30,systemCpuMs:10,rssBoundaryMaxKiB:1500,readKiB:4,writeKiB:null}});
    await observe({...interactive,id:randomUUID(),resources:{source:'linux-process-interval',measurementStatus:'observed',userCpuMs:20,systemCpuMs:5,rssBoundaryMaxKiB:2500,readKiB:6,writeKiB:2}});
    await observe({...interactive,id:randomUUID(),resources:{source:'linux-process-interval',measurementStatus:'overlap'}});
    const intervals=await architectureSnapshot(db,card,interactiveRun,{...filters,component:'provider_process',operationMode:'assisted'});
    assert.equal(intervals.status,'available');assert.equal(intervals.events.length,3);
    const counters=intervals.metrics[0]?.operationCounters;
    assert.equal(counters?.providerInteractiveTurns.sum,3);assert.equal(counters?.providerInteractiveResourcesKnown.sum,2);assert.equal(counters?.providerInteractiveOverlaps.sum,1);assert.equal(counters?.providerInteractiveCpuUserMs.sum,50);assert.equal(counters?.providerInteractiveRssBoundaryMaxKiB.max,2500);assert.equal(counters?.providerInteractiveWriteKiB.known,1);assert.equal(counters?.providerProcesses,undefined);


  }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});

test('Rumo browser resource counters traverse the actual federated metric normalizer',async()=>{
 const db={query:async()=>[{events:[],metrics:[]}]} as unknown as Db;
 const local=await architectureSnapshot(db,null,null,{hours:24,product:'rumo',component:'olx_browser'});
 const measured=(sum:number|null,known=1)=>({sum,known,latest:sum,latestAt:'2026-12-17T10:00:00.000Z'});
 const operationCounters={browserPublished:measured(1),browserIntervention:measured(0),browserFailed:measured(0),browserInconclusive:measured(0)};
 const browserResourceCounters={browserRequestsStarted:measured(3),browserRequestsFinished:measured(2),browserRequestsFailed:measured(1),browserRequestsSized:measured(2),browserRequestBodyBytes:measured(12),browserResponseBodyBytes:measured(47),browserCpuSamples:measured(2),browserObservedCpuMicros:measured(400000),browserRssSamples:measured(2),browserSampledPeakRssKiB:{...measured(346932),max:346932}};
 const sourceMetric={...metric,product:'rumo',component:'olx_browser',events:1,failures:0,knownDurations:1,operationCounters,browserResourceCounters};
 const remote={schema:'orbit-observability-source/1',product:'rumo',events:[],metrics:[sourceMetric]};
 const result=mergeProductSnapshots(local,{rumo:remote});assert.equal(result.metricSourceStatus.rumoNative,'available');
 assert.equal(result.metrics[0].operationCounters?.browserObservedCpuMicros.sum,400000);
 assert.equal(result.metrics[0].operationCounters?.browserSampledPeakRssKiB.max,346932);
 const bad=mergeProductSnapshots(local,{rumo:{...remote,metrics:[{...sourceMetric,browserResourceCounters:{...browserResourceCounters,browserRequestsSized:measured(3)}}]}});
 assert.equal(bad.status,'unavailable');
 const {browserResourceCounters:omitted,...legacy}=sourceMetric;
 assert.deepEqual(omitted,browserResourceCounters);
 assert.equal(mergeProductSnapshots(local,{rumo:{...remote,metrics:[legacy]}}).metrics[0].operationCounters?.browserPublished.sum,1);
});

test('Rumo authentication and session-check metadata stay separate in the federated OAM',async()=>{
 const db={query:async()=>[{events:[],metrics:[]}]} as unknown as Db;
 const local=await architectureSnapshot(db,null,null,{hours:24,product:'rumo'});
 const measured=(sum:number|null,known=1)=>({sum,known,latest:sum,latestAt:'2026-12-17T10:00:00.000Z'});
 const missing=measured(null,0);
 const auth={...metric,product:'rumo',component:'olx_session',events:1,failures:0,knownDurations:1,operationCounters:{browserSessionCaptured:measured(1),browserSessionClosed:measured(0),browserSessionFailed:measured(0)},browserResourceCounters:{browserRequestsStarted:measured(2),browserRequestsFinished:measured(2),browserRequestsFailed:measured(0),browserRequestsSized:measured(0),browserRequestBodyBytes:missing,browserResponseBodyBytes:missing,browserCpuSamples:measured(3),browserObservedCpuMicros:measured(240000),browserRssSamples:measured(3),browserSampledPeakRssKiB:{...measured(356832),max:356832}}};
 const check={...metric,product:'rumo',component:'olx_session_check',events:1,failures:1,knownDurations:1,operationCounters:{providerHttpRequests:measured(1),providerRetryAttempts:measured(0),providerRequestBodyBytes:missing,providerResponseBodyBytes:missing,providerHttp2xx:measured(0),providerHttp3xx:measured(1),providerHttp4xx:measured(0),providerHttp5xx:measured(0),providerNoResponse:measured(0),sessionCheckValid:measured(0),sessionCheckExpired:measured(1),sessionCheckUnknown:measured(0)},resourceCounters:{providerDecodeCpuMicros:missing}};
 const remote={schema:'orbit-observability-source/1',product:'rumo',events:[],metrics:[auth,check]};
 const result=mergeProductSnapshots(local,{rumo:remote});assert.equal(result.metricSourceStatus.rumoNative,'available');
 assert.equal(result.metrics.find(r=>r.component==='olx_session')?.operationCounters?.browserRequestBodyBytes.known,0);
 assert.equal(result.metrics.find(r=>r.component==='olx_session_check')?.operationCounters?.sessionCheckExpired.sum,1);
 const bad=mergeProductSnapshots(local,{rumo:{...remote,metrics:[auth,{...check,operationCounters:{...check.operationCounters,providerResponseBodyBytes:measured(80)}}]}});
 assert.equal(bad.status,'unavailable');
});

test('federated transport admits shared plugin and embedding receipts, while product-specific sources stay isolated',async()=>{
 const db={query:async()=>[{events:[],metrics:[]}]} as unknown as Db;
 const measured=(sum:number|null,known=1)=>({sum,known,latest:sum,latestAt:'2026-12-17T10:00:00.000Z'});
 const operationCounters={providerHttpRequests:measured(1),providerRetryAttempts:measured(0),providerRequestBodyBytes:measured(100),providerResponseBodyBytes:measured(200),providerHttp2xx:measured(1),providerHttp3xx:measured(0),providerHttp4xx:measured(0),providerHttp5xx:measured(0),providerNoResponse:measured(0)};
 const shared=['dropbox','github','gmail','outlook_mail','webhooks','google_drive','github_actions','gitlab_ci','bamboo','alexa_certificate','embedding_local','embedding_openai','forge_gateway','workspace_gateway','cloudflare_ready'];
 for(const product of ['workspace','rumo','gastro-oceanica'] as const){
  const local=await architectureSnapshot(db,null,null,{hours:24,product});
  const components=[...shared,...(product==='gastro-oceanica'?[]:['meta_whatsapp']),...(product==='rumo'?['usda_fooddata']:[])];
  const events=components.map((component,index)=>({id:`${product}_integration_transport:00000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,product,component,phase:'http_post',status:'recorded',observed_at:'2026-12-17T10:00:00.000Z',duration_ms:20}));
  const metrics=components.map(component=>({...metric,product,component,events:1,failures:0,knownDurations:1,averageDurationMs:20,operationCounters}));
  const remote={schema:'orbit-observability-source/1',product,events,metrics};
  const result=mergeProductSnapshots(local,{[product]:remote});
  assert.equal(result.status,'available');assert.deepEqual(result.metrics.map(row=>row.component).sort(),components.sort());
  const sourceKey=product==='workspace'?'workspaceNative':product==='rumo'?'rumoNative':'gastroNative';
  if(product!=='rumo')assert.equal(mergeProductSnapshots(local,{[product]:{...remote,metrics:[{...metrics[0],component:'usda_fooddata'}]}}).metricSourceStatus[sourceKey],'unavailable');
  if(product==='gastro-oceanica')assert.equal(mergeProductSnapshots(local,{[product]:{...remote,metrics:[{...metrics[0],component:'meta_whatsapp'}]}}).metricSourceStatus[sourceKey],'unavailable');
 }
});
