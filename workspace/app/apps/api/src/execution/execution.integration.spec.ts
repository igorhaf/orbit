import * as resourceSecurity from './security';
import {composeExecutionHostOperations} from './host-adapters';
import 'reflect-metadata';
import 'dotenv/config';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {Pool} from 'pg';
import {Db} from '../db';
import {SecretVault} from '../secrets';
import {FeaturesService} from '../features';
import {OrbitEvents} from '../orbit-events';
import {migrateVersions} from '../migrations';
import {ProjectRegistry} from './project-registry';
import {CardExecutionService} from './execution.service';
import {emptyConfig} from './types';
import {orbitContextRuntime} from '../orbit-architecture';
import {canExecuteCodeLocally} from './runtime-code-policy';
import {PluginRegistry} from './registries';
import {defineAction,defineCapability,definePlugin} from '../plugins/sdk';
import {createBoardFixture} from '../test-support/board-fixture';
import {callForgeRunGateway,callWorkspaceGateway} from './forge-run-service-client';
import {AccessService} from '../access/access';
import {readDevelopmentSnapshot,writeCardFacet} from '../plugins/card-facet-store';
import {prepareKnowledgeCandidates} from './knowledge-host';
import {knowledgeRecordAccess,knowledgeRecordContract} from './knowledge-record-host';
import {ContextManifestRepository,createContextManifest,hashContextText,hashContextValue} from './context-manifest';
import type {KnowledgeRecord} from './knowledge-record-contract';
import type {executionDecision} from './execution-decision';
import type {RecoveryAttempt,RecoveryDiagnostic} from './execution-recovery';

test('gateway assina as operações remotas mesmo com transporte simulado',async()=>{
  const keys=['ORBIT_FORGE_CODEX_SECRET','ORBIT_FORGE_CODEX_ORIGIN','ORBIT_FORGE_CODEX_LOOPBACK_HTTP','ORBIT_WORKSPACE_CODEX_ORIGIN','ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP','ORBIT_ENV'] as const;
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));const originalFetch=globalThis.fetch;
  const secret='synthetic-gateway-secret-for-testing-only';const operations:string[]=[];const observations:import('../plugins/integration-observation').IntegrationObservation[]=[];const bodies:number[]=[];
  try{
    process.env.ORBIT_FORGE_CODEX_SECRET=secret;process.env.ORBIT_FORGE_CODEX_ORIGIN='http://127.0.0.1:12345';process.env.ORBIT_ENV='development';process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP='1';process.env.ORBIT_WORKSPACE_CODEX_ORIGIN='http://127.0.0.1:12346';process.env.ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP='1';
    globalThis.fetch=async input=>{
      assert.ok(input instanceof Request);const body=await input.text(),headers=input.headers,url=new URL(input.url);
      bodies.push(Buffer.byteLength(body));const digest=createHash('sha256').update(body).digest('hex');
      const audience=headers.get('x-orbit-audience');const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',url.pathname,audience,headers.get('x-orbit-expires'),headers.get('x-orbit-nonce'),headers.get('x-orbit-request-id'),digest].join('\n')).digest('hex');
      assert.equal(headers.get('x-orbit-signature'),signature);assert.ok(['orbit-forge-codex','orbit-workspace-forge-run'].includes(String(audience)));
      operations.push(`${audience}:${(JSON.parse(body) as {operation:string}).operation}`);
      return new Response(JSON.stringify({id:'synthetic',status:'cancelled'}),{status:200,headers:{'content-type':'application/json'}});
    };
    await callForgeRunGateway({operation:'run_enqueue',actorId:'synthetic'},event=>observations.push(event));await callForgeRunGateway({operation:'run_cancel',sourceRunId:'synthetic'},event=>observations.push(event));
    await callForgeRunGateway({operation:'gateway_health',actorEmail:'fixture@example.invalid'},event=>observations.push(event));
    await callWorkspaceGateway({operation:'gateway_health',actorEmail:'fixture@example.invalid'},5_000,event=>observations.push(event));
    assert.deepEqual(operations,['orbit-forge-codex:run_enqueue','orbit-forge-codex:run_cancel','orbit-forge-codex:gateway_health','orbit-workspace-forge-run:gateway_health']);assert.deepEqual(observations.map(o=>o.requestBytes),bodies);assert.deepEqual(observations.map(o=>o.component),['forge_gateway','forge_gateway','forge_gateway','workspace_gateway']);assert(observations.every(o=>o.statusCode===200&&!o.failed));assert.doesNotMatch(JSON.stringify(observations),/synthetic|signature|127\.0\.0\.1/);
  }finally{globalThis.fetch=originalFetch;for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}}
});

async function cleanSyntheticProjectRoots(roots:string[]){
  const markerRoot=`/tmp/orbit-write-coordination-${process.getuid?.()}`;const marked:{dev:number;ino:number}[]=[];
  try{for(const file of await readdir(markerRoot)){if(!file.endsWith('.json'))continue;const marker=JSON.parse(await readFile(join(markerRoot,file),'utf8'));if(!Array.isArray(marker.roots))return;for(const root of marker.roots)if(root&&typeof root.dev==='number'&&typeof root.ino==='number')marked.push({dev:root.dev,ino:root.ino});}}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')return;}
  for(const root of roots){try{const identity=await stat(root);if(!marked.some(value=>value.dev===identity.dev&&value.ino===identity.ino))await rm(root,{recursive:true,force:true});}catch{/* Keep cleanup best-effort when a synthetic root is already gone. */}}
}

test('Discovery Journal captures an authorized typed executor result through the real Card worker',async t=>{
  if(!process.env.DATABASE_URL||!canExecuteCodeLocally(orbitContextRuntime)){t.skip('Forge e PostgreSQL necessários para a execução isolada');return;}
  const schema='discovery_worker_test_'+randomUUID().replaceAll('-','');
  const root=await mkdtemp(join('/dev/shm',`orbit-discovery-worker-${randomUUID()}-`));
  const db=new Db();let created=false;let service:CardExecutionService|undefined;
  const keys=['ORBIT_DISCOVERY_JOURNAL_ENABLED','ORBIT_DISCOVERY_JOURNAL_PROJECTS','ORBIT_DISCOVERY_JOURNAL_TEXT_POLICY','ORBIT_DISCOVERY_JOURNAL_REVIEWED_ENVELOPES'];
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
  try{
    await db.query(`CREATE SCHEMA ${schema}`);created=true;
    await db.pool.end();db.pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema},public`});
    await db.query(await readFile(resolve(__dirname,'../../sql/schema.sql'),'utf8'));
    await db.query(await readFile(resolve(__dirname,'../../sql/pre-022-compat.sql'),'utf8'));await migrateVersions(db.pool);
    const user=(await db.one("INSERT INTO users(name,email,password_hash,is_root) VALUES('Fixture',$1,'test',true) RETURNING id",[randomUUID()+'@example.invalid']))!.id;
    const board=await createBoardFixture(db,'Discovery fixture',user);
    await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,user]);
    const list=(await db.one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]))!.id;
    const card=(await db.one("INSERT INTO cards(list_id,title) VALUES($1,'Discovery fixture') RETURNING id",[list]))!.id;
    const project=(await db.one("INSERT INTO ai_projects(owner_id,name,local_path) VALUES($1,'Discovery fixture',$2) RETURNING id",[user,root]))!.id;
    await writeCardFacet(db,card,user,'development',{content:{objective:'Observe a synthetic reference',expected_result:'Structured evidence',acceptance_criteria:['The source is authorized']},expected_revision:0,request_key:'discovery-development'});
    await mkdir(join(root,'agents'));
    await writeFile(join(root,'orbit.yaml'),'default_executor: fixture\npermissions: [filesystem.read]\nagents: [developer]\n');
    await writeFile(join(root,'agents/developer.md'),'---\nid: developer\nexecutor: fixture\npermissions: [filesystem.read]\n---\nFixture instructions');
    await writeFile(join(root,'selected.txt'),'Synthetic reference for discovery.');
    const envelope={schemaVersion:1,kind:'orbit.discovery.proposals',proposals:[{category:'technical_observation',statement:'The fixture reference was read.',evidence:[{kind:'manifest_source',reference:'file:selected.txt'}]}]};
    Object.assign(process.env,{ORBIT_DISCOVERY_JOURNAL_ENABLED:'1',ORBIT_DISCOVERY_JOURNAL_PROJECTS:project,ORBIT_DISCOVERY_JOURNAL_TEXT_POLICY:'review_required',ORBIT_DISCOVERY_JOURNAL_REVIEWED_ENVELOPES:project+':'+hashContextValue(envelope)});
    const access=new AccessService(db),features=new FeaturesService(db,undefined,access),projects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity);
    service=new CardExecutionService(db,features,projects,new OrbitEvents(),new PluginRegistry(),composeExecutionHostOperations(db));
    service.executors.register({id:'fixture',name:'Fixture',actions:[{id:'observe',name:'Observe',permissions:['filesystem.read']}],execute:async input=>{
      assert.equal(await readFile(join(input.projectRoot,'selected.txt'),'utf8'),'Synthetic reference for discovery.');
      return {summary:'Fixture observed',outputs:[{type:'text',value:JSON.stringify(envelope)}]};
    }});
    await service.save(card,user,{...emptyConfig(),enabled:true,project_id:project,agent:'developer',executor:'fixture',action:'observe',permissions:['filesystem.read'],context:{files:['selected.txt'],write_scope:['selected.txt']}});
    const run=await service.enqueue(card,user,{request_key:'discovery-worker',expected_card_revision:1,expected_development_facet_revision:1});await service.tick();
    const row=await db.one("SELECT status,metadata->'discovery_capture' AS capture FROM card_runs WHERE id=$1",[run.id]);
    assert.equal(row?.status,'success');assert.equal(row?.capture.receipts[0].state,'persisted');
    const journal=await service.discoveryDetail('card_runs',run.id,user);
    assert.equal(journal.records.length,1);assert.equal(journal.records[0].statement,envelope.proposals[0].statement);
    assert.equal(journal.records[0].semanticApproval,false);assert.equal(journal.records[0].evidence[0].recordedState,'verified');
    assert.equal((await service.discoveryDetail('card_runs',run.id,user)).records[0].id,journal.records[0].id);
    assert.equal(Number((await db.one('SELECT count(*) n FROM discovery_journal_entries'))!.n),1);
    const {discoveryEventsSql}=await import('../product-observability-contract');
    const telemetry=await db.query(`SELECT component,phase,status,run_id FROM (${discoveryEventsSql('forge')}) AS observed(id,component,phase,status,card_id,run_id,project_id,card_revision,agent,model,effort,observed_at,duration_ms,attempt,exit_code,step_id,product) WHERE card_id=$1::uuid AND $2::uuid IS NULL AND $3::text IS NULL AND $4::text IS NULL AND $5::text IS NULL`,[card,null,null,null,null,24]);
    assert.deepEqual(telemetry.map(item=>item.phase).sort(),['latest_capture_receipt','technical_observation']);
    assert.ok(telemetry.every(item=>item.component==='discovery_journal'&&item.run_id===run.id));
    await assert.rejects(()=>service!.discoveryDetail('card_runs',run.id,randomUUID()));
    delete process.env.ORBIT_DISCOVERY_JOURNAL_REVIEWED_ENVELOPES;
    const withheld=await service.discoveryDetail('card_runs',run.id,user);
    assert.equal(withheld.records[0].statement,null);assert.equal(withheld.records[0].semanticApproval,false);
  }finally{
    service?.onModuleDestroy();for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}
    try{if(created)await db.query(`DROP SCHEMA ${schema} CASCADE`);}finally{await db.onModuleDestroy();await cleanSyntheticProjectRoots([root]);}
  }
});

test('PCE versions only a development facet with an observed reviewed knowledge change',async t=>{
  if(!process.env.DATABASE_URL){t.skip('DATABASE_URL necessário para schema temporário');return;}
  const schema='knowledge_review_test_'+randomUUID().replaceAll('-',''),root=await mkdtemp(join('/tmp','orbit-knowledge-review-'));
  const db=new Db();let created=false;
  try{
    await db.query(`CREATE SCHEMA ${schema}`);created=true;
    await db.pool.end();db.pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema},public`});
    await db.query(await readFile(resolve(__dirname,'../../sql/schema.sql'),'utf8'));
    await db.query(await readFile(resolve(__dirname,'../../sql/pre-022-compat.sql'),'utf8'));
    await migrateVersions(db.pool);
    const user=(await db.one("INSERT INTO users(name,email,password_hash,is_root) VALUES('Fixture',$1,'test',true) RETURNING id",[randomUUID()+'@example.invalid']))!.id;
    const board=await createBoardFixture(db,'PCE fixture',user);
    await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,user]);
    const list=(await db.one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]))!.id;
    const card=(await db.one("INSERT INTO cards(list_id,title) VALUES($1,'PCE fixture') RETURNING id",[list]))!.id;
    const projectId=(await db.one("INSERT INTO ai_projects(owner_id,name,local_path) VALUES($1,'PCE fixture',$2) RETURNING id",[user,root]))!.id;
    const content={objective:'Verificar demanda',expected_result:'Evidência atual',acceptance_criteria:['Conteúdo preservado']};
    await writeCardFacet(db,card,user,'development',{content,expected_revision:0,request_key:'development'});
    await writeCardFacet(db,card,user,'management',{content:{objective:'Organização'},expected_revision:0,request_key:'management'});
    const facet=await readDevelopmentSnapshot(db,card);assert.ok(facet);
    await db.query("INSERT INTO card_execution_configs(card_id,project_id,permissions) VALUES($1,$2,ARRAY['filesystem.read'])",[card,projectId]);
    await mkdir(join(root,'.orbit'),{recursive:true});await mkdir(join(root,'docs'));
    await writeFile(join(root,'.orbit/orbit.yaml'),'permissions: [filesystem.read]\nknowledge_retrieval:\n  records: [shared/fixture]\n');
    const directory=join(root,knowledgeRecordContract.recordDirectory('shared','fixture'));await mkdir(directory,{recursive:true});
    const path='docs/source.md';
    async function publish(text:string,previous?:KnowledgeRecord,milestone='fixture'){
      const record=knowledgeRecordContract.buildKnowledgeRecord({runtime:'shared',key:'fixture',category:'engineering',delivery:{milestone},baseline:{},sources:[{path,hash:hashContextText(await readFile(join(root,path),'utf8'))}],context:[],statements:[text]},previous,new Date().toISOString());
      await writeFile(join(directory,record.digest+'.json'),JSON.stringify(record,null,2)+'\n');return record;
    }
    await writeFile(join(root,path),'Initial reviewed source.');const first=await publish('It is mandatory to validate access.');
    const projects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity),project=await projects.get(projectId,user),access=new AccessService(db),features=new FeaturesService(db,undefined,access),service=new CardExecutionService(db,features,projects,new OrbitEvents(),new PluginRegistry(),composeExecutionHostOperations(db));
    const workspaceId=(await db.one('SELECT workspace_id FROM boards WHERE id=$1',[board]))!.workspace_id??null;
    const catalog=await prepareKnowledgeCandidates({redactText:resourceSecurity.redactContext,projects,project,user,workspaceId,permissions:['filesystem.read']});
    const runId=randomUUID();
    const manifest=createContextManifest({identity:{runtimeId:orbitContextRuntime,projectId,workspaceId,actorId:user,queue:'card_runs',runId,cardId:card,cardRevision:1,executor:'fixture',executionType:'card_execution'},sources:catalog.candidates.map(item=>item.source),configuration:{},git:null,checkout:null,assemblyPolicy:{},material:{contextHash:hashContextText('context'),promptHash:hashContextText('prompt')}});
    const client=await db.pool.connect();
    try{await client.query('BEGIN');await client.query("INSERT INTO card_runs(id,card_id,project_id,user_id,executor,action,status,input,request_key,finished_at,card_revision) VALUES($1,$2,$3,$4,'fixture','execute','success',$5::jsonb,'captured',now(),1)",[runId,card,projectId,user,JSON.stringify({development_facet:facet})]);await new ContextManifestRepository(db).store(client,manifest);await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
    const request=(review:Awaited<ReturnType<CardExecutionService['knowledgeConsistency']>>)=>({run_id:runId,observation_hash:review.observationHash,expected_card_revision:review.cardRevision,expected_development_facet_revision:review.developmentFacetRevision});
    const current=await service.knowledgeConsistency(card,user,runId);assert.equal(current.status,'current');assert.equal((await service.reconcileKnowledgeConsistency(card,user,request(current))).changed,false);
    const metadataOnly=await publish('It is mandatory to validate access.',first,'receipt-refresh');
    assert.notEqual(metadataOnly.digest,first.digest);
    const equivalent=await service.knowledgeConsistency(card,user,runId);assert.equal(equivalent.status,'current');assert.equal(equivalent.records[0].observedDigest,metadataOnly.digest);assert.ok(equivalent.records[0].contentComparison);assert.equal(equivalent.records[0].contentComparison?.baselineContentHash,equivalent.records[0].contentComparison?.observedContentHash);assert.equal(equivalent.canReconcile,false);
    assert.equal((await service.reconcileKnowledgeConsistency(card,user,request(equivalent))).changed,false);assert.equal((await readDevelopmentSnapshot(db,card))?.revision,1);
    const paraphrase=await publish('It is required to validate access.',metadataOnly);const normative=await service.knowledgeConsistency(card,user,runId);assert.equal(normative.status,'current');assert.equal(normative.records[0].contentComparison?.semantic?.equivalentStatements,1);assert.notEqual(normative.records[0].contentComparison?.baselineContentHash,normative.records[0].contentComparison?.observedContentHash);assert.equal(normative.canReconcile,false);assert.equal((await service.reconcileKnowledgeConsistency(card,user,request(normative))).changed,false);assert.equal((await readDevelopmentSnapshot(db,card))?.revision,1);
    await writeFile(join(root,path),'Revised source.');const stale=await service.knowledgeConsistency(card,user,runId);assert.equal(stale.status,'unavailable');
    const historical=await service.knowledgeHistory(card,user,{reference:'shared/fixture',run_id:runId,query:'validate access'});
    assert.equal(historical.digest,first.digest);assert.equal(historical.mode,'historical-reference-only');assert.equal(historical.execution?.runId,runId);assert.equal(historical.execution?.cardRevision,1);assert.match(historical.results[0].text,/validate access/);
    assert.equal(historical.validity,'not-revalidated');
    await assert.rejects(()=>service.knowledgeHistory(card,user,{reference:'shared/fixture',run_id:randomUUID(),query:'validate access'}),/histórica indisponível/);
    await assert.rejects(()=>service.knowledgeHistory(card,user,{reference:'shared/fixture',run_id:runId,revision:1,query:'validate access'}),/inválida/);
    await assert.rejects(()=>service.reconcileKnowledgeConsistency(card,user,request(stale)),/indisponível/);
    const second=await publish('It is mandatory to validate access.',paraphrase);const changed=await service.knowledgeConsistency(card,user,runId);assert.equal(changed.status,'changed');assert.equal(changed.records[0].observedDigest,second.digest);assert.ok(changed.canReconcile);
    const old=await service.knowledgeHistory(card,user,{reference:'shared/fixture',revision:1,query:'validate access'});assert.equal(old.digest,first.digest);assert.equal(old.execution,null);
    await assert.rejects(()=>service.knowledgeHistory(card,randomUUID(),{reference:'shared/fixture',digest:first.digest,query:'validate access'}));
    await assert.rejects(()=>service.reconcileKnowledgeConsistency(card,user,request(current)),/mudou/);
    const applied=await service.reconcileKnowledgeConsistency(card,user,request(changed));assert.equal(applied.revision,2);assert.equal(applied.changed,true);
    assert.equal((await service.runDetail(runId,user)).freshness,'stale');
    const replay=await service.reconcileKnowledgeConsistency(card,user,request(changed));assert.equal(replay.replayed,true);assert.equal(replay.revision,2);
    const aligned=await service.knowledgeConsistency(card,user,runId);assert.equal(aligned.status,'current');assert.equal(aligned.records[0].baselineDigest,second.digest);
    const metadataAgain=await publish('It is mandatory to validate access.',second,'receipt-refresh-after-review');
    const equivalentAgain=await service.knowledgeConsistency(card,user,runId);assert.equal(equivalentAgain.status,'current');assert.equal(equivalentAgain.records[0].baselineDigest,second.digest);assert.equal(equivalentAgain.records[0].observedDigest,metadataAgain.digest);assert.equal((await service.reconcileKnowledgeConsistency(card,user,request(equivalentAgain))).revision,2);
    const third=await publish('It is prohibited to validate access.',metadataAgain);
    const changedAgain=await service.knowledgeConsistency(card,user,runId);assert.equal(changedAgain.records[0].observedDigest,third.digest);assert.equal(changedAgain.records[0].baselineDigest,second.digest);assert.equal(changedAgain.records[0].contentComparison?.semantic?.conflicts.length,1);assert.equal(changedAgain.records[0].contentComparison?.semantic?.conflicts[0].modalityAfter,'prohibited');
    assert.equal((await service.reconcileKnowledgeConsistency(card,user,request(changedAgain))).revision,3);
    const latest=await readDevelopmentSnapshot(db,card);assert.equal(latest?.revision,3);assert.deepEqual(latest?.content,content);assert.equal(latest?.content_hash,facet.content_hash);
    const persisted=(await db.one<{proof:{records:Array<{comparison?:{semantic?:{conflicts:unknown[]}}}>}}>("SELECT provenance->'knowledge_consistency' AS proof FROM card_facet_revisions WHERE card_id=$1 AND facet='development' AND revision=3",[card]))?.proof;assert.equal(persisted?.records[0].comparison?.semantic?.conflicts.length,1);
    assert.equal(Number((await db.one("SELECT revision FROM card_facets WHERE card_id=$1 AND facet='management'",[card]))!.revision),1);
    assert.equal((await db.one("SELECT count(*)::int n FROM card_facet_revisions WHERE card_id=$1 AND facet='development'",[card]))!.n,3);
    assert.equal((await db.one('SELECT card_revision FROM cards WHERE id=$1',[card]))!.card_revision,1);
    await assert.rejects(()=>service.knowledgeConsistency(card,randomUUID(),runId));
    await db.query('UPDATE cards SET archived_at=now() WHERE id=$1',[card]);
    assert.equal((await service.knowledgeHistory(card,user,{reference:'shared/fixture',run_id:runId,query:'validate access'})).digest,first.digest);
    await assert.rejects(()=>service.knowledgeImpact(card,user),/arquivado/);
    if(String(orbitContextRuntime)==='dev')await t.test('real Card queue captures the reviewed OKE rule and rejects stale authorization evidence',async()=>{
      service.plugins.register(definePlugin({id:'ai',name:'Synthetic AI',version:'1.0.0',capabilities:[],actions:[]}));
      await mkdir(join(root,'.orbit/agents'));
      await writeFile(join(root,'.orbit/agents/reviewer.md'),'---\nid: reviewer\nexecutor: codex\naction: review-code\npermissions: [filesystem.read, process.execute]\n---\nReview the Card.');
      await writeFile(join(root,'.orbit/orbit.yaml'),'default_executor: codex\nagents: [reviewer]\npermissions: [filesystem.read, process.execute]\nknowledge_retrieval:\n  records: [shared/fixture]\nagent_resolution:\n  rules:\n    - agent: reviewer\n      action: review-code\n      keywords: [agenda]\n      knowledge:\n        reference: shared/fixture\n        terms: [validate access]\n');
      const agentCard=(await db.one("INSERT INTO cards(list_id,title) VALUES($1,'Revisar agenda') RETURNING id",[list]))!.id;
      await writeCardFacet(db,agentCard,user,'development',{content,expected_revision:0,request_key:'development'});
      await service.save(agentCard,user,{...emptyConfig(),enabled:true,project_id:projectId,executor:'codex',action:'review-code',permissions:['filesystem.read','process.execute'],context:{write_scope:[path]}});
      const queued=await service.enqueue(agentCard,user,{expected_card_revision:1,expected_development_facet_revision:1,request_key:'reviewed-agent'});
      const captured=await service.contextManifests.latest('card_runs',queued.id);assert.ok(captured);
      const receipt=captured.manifest.configuration.agentResolution as {agentId:string;reason:string;knowledge:{digest:string}};
      assert.equal(receipt.agentId,'reviewer');assert.equal(receipt.reason,'reviewed_knowledge_rule');assert.equal(receipt.knowledge.digest,third.digest);
      assert.ok(captured.manifest.sources.some(source=>source.required&&source.provenance?.knowledgeRecordDigest===third.digest));
      assert.equal((await service.contextDetail('card_runs',queued.id,user)).context_status,'compatible');
      await writeFile(join(root,path),'Changed after agent selection.');
      assert.equal((await service.contextDetail('card_runs',queued.id,user)).context_status,'unavailable');
      await service.cancel(queued.id,user);
    });
    service.onModuleDestroy();
  }finally{try{if(created)await db.query(`DROP SCHEMA ${schema} CASCADE`);}finally{await db.onModuleDestroy();await rm(root,{recursive:true,force:true});}}
});

test('executable cards preserve normal cards and persist audited runs',async t=>{
  if(!canExecuteCodeLocally(orbitContextRuntime)){t.skip(`Local code execution is restricted in ${orbitContextRuntime}; Workspace dispatches development runs to Forge.`);return;}
  const db=new Db(),schema='execution_test_'+randomUUID().replaceAll('-',''),root=await mkdtemp(join('/dev/shm',`orbit-execution-test-${orbitContextRuntime}-${process.pid}-${randomUUID()}-`)),roots=[root];let projectRoot=root;
  await db.query(`CREATE SCHEMA ${schema}`);await db.pool.end();db.pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema},public`});
  const features=new FeaturesService(db),projects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity),plugins=new PluginRegistry(),service=new CardExecutionService(db,features,projects,new OrbitEvents(),plugins,composeExecutionHostOperations(db));
  try{
    await db.query(await readFile(resolve(__dirname,'../../sql/schema.sql'),'utf8'));await db.query(await readFile(resolve(__dirname,'../../sql/pre-022-compat.sql'),'utf8'));
    await migrateVersions(db.pool);await migrateVersions(db.pool);assert.ok(((await db.one('SELECT count(*)::int n FROM schema_migrations'))?.n as number)>=2);
    const user=(await db.one("INSERT INTO users(name,email,password_hash) VALUES('Test',$1,'test') RETURNING id",[randomUUID()+'@example.invalid']))!.id;
    const board=await createBoardFixture(db,'Test',user);
    await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,user]);
    const list=(await db.one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]))!.id;
    const card=(await db.one("INSERT INTO cards(list_id,title,description) VALUES($1,'Card','Description') RETURNING id",[list]))!.id;
    const project=(await db.one("INSERT INTO ai_projects(owner_id,name,local_path) VALUES($1,'Project',$2) RETURNING id",[user,root]))!.id;
    await mkdir(join(root,'agents'));await mkdir(join(root,'skills'));
    await writeFile(join(root,'orbit.yaml'),'default_executor: fixture\nplugins: [filesystem, fixture-plugin]\npermissions: [filesystem.read]\nagents: [developer, qa]\n');
    await writeFile(join(root,'agents/developer.md'),'---\nid: developer\nexecutor: fixture\nskills: [review]\npermissions: [filesystem.read]\n---\nDeveloper instructions');
    await writeFile(join(root,'agents/qa.md'),'---\nid: qa\nexecutor: fixture\naction: analyze\npermissions: [filesystem.read]\n---\nQA instructions');
    await writeFile(join(root,'skills/review.md'),'---\nid: review\n---\nReview');await writeFile(join(root,'selected.txt'),'Project content');
    service.executors.register({id:'fixture',name:'Fixture',actions:[{id:'analyze',name:'Analyze',permissions:[]},{id:'fail',name:'Fail',permissions:[]},{id:'wait',name:'Wait',permissions:[]},{id:'tamper',name:'Tamper',permissions:[]}],async execute(input){
      if(input.action==='tamper')await writeFile(join(input.projectRoot,'selected.txt'),'unauthorized');
      if(input.action==='fail')throw new Error('Expected executor failure');
      if(input.action==='wait')await new Promise<void>(resolve=>input.signal.addEventListener('abort',()=>resolve(),{once:true}));
      return {summary:'Done',outputs:[{type:'json',value:{ok:true,token:'do-not-expose'}}]};
    }});
    plugins.register(definePlugin({id:'fixture-plugin',name:'Fixture plugin',version:'1.0.0',capabilities:[defineCapability({id:'project.read',name:'Read project',permissions:['filesystem.read']})],actions:[defineAction({id:'inspect',name:'Inspect',requiredCapabilities:['project.read'],inputSchema:{type:'object',properties:{subject:{type:'string'}},required:['subject'],additionalProperties:false},outputSchema:{type:'object',required:['type','value']},async execute(input,context){return {type:'json',label:'Plugin result',value:{subject:input.subject,userId:context.userId,projectId:context.projectId,cardId:context.cardId}}}})]}));
    const config={...emptyConfig(),enabled:true,project_id:project,agent:'developer',executor:'fixture',action:'analyze',permissions:['filesystem.read'],context:{files:['selected.txt'],write_scope:['selected.txt']},integrations:[{plugin:'filesystem',action:'read',config:{path:'selected.txt'}}]};
    await t.test('normal card needs no execution configuration',async()=>{const data=await service.details(card,user);assert.equal(data.execution.enabled,false);assert.equal(data.result.status,'idle');assert.deepEqual(data.runs,[]);await assert.rejects(()=>service.enqueue(card,user,{}));assert.equal((await db.one('SELECT title FROM cards WHERE id=$1',[card]))?.title,'Card')});
    await writeCardFacet(db,card,user,'development',{content:{objective:'Description',expected_result:'Verified fixture output',acceptance_criteria:['Verify fixture output']},expected_revision:0,request_key:'execution-fixture-development'});
    const enqueueFixture=async(body:{request_key?:string}={})=>{const current=await db.one<{card_revision:number}>('SELECT card_revision FROM cards WHERE id=$1',[card]);return service.enqueue(card,user,{...body,expected_card_revision:current!.card_revision,expected_development_facet_revision:1})};
    await t.test('permissions and paths are validated before persistence',async()=>{
      await assert.rejects(()=>service.save(card,user,{...config,permissions:['filesystem.write']}));
      await assert.rejects(()=>service.save(card,user,{...config,context:{files:['/etc/passwd']}}));
      await assert.rejects(()=>service.save(card,user,{...config,integrations:[{plugin:'filesystem',action:'read',config:{token:'secret'}}]}));
      await assert.rejects(()=>service.save(card,user,{...config,executor:'unknown'}));
      await service.save(card,user,config);
    });
    await t.test('concurrent clicks create one active run and identical keys are idempotent',async()=>{
      const results=await Promise.allSettled([enqueueFixture({request_key:'one'}),enqueueFixture({request_key:'two'})]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
      const run=(await db.one("SELECT id,request_key FROM card_runs WHERE status='queued'"))!;
      assert.equal((await enqueueFixture({request_key:run.request_key})).id,run.id);
      await service.tick();await db.query("INSERT INTO card_run_logs(run_id,stage,message) SELECT $1,'executor','fixture event '||n FROM generate_series(1,501) n",[run.id]);const firstPage=await service.runDetail(run.id,user,'0');assert.equal(firstPage.status,'success');assert.equal(firstPage.logs.length,500);assert.equal(firstPage.logsHasMore,true);assert.ok(firstPage.logs.some(x=>x.stage==='resources'));assert.ok(firstPage.logsCursor&&/^\d+$/.test(firstPage.logsCursor));const secondPage=await service.runDetail(run.id,user,firstPage.logsCursor);assert.ok(secondPage.logs.length>0&&secondPage.logs.length<500);assert.equal(secondPage.logsHasMore,false);const expected=await db.one<{count:string}>('SELECT count(*)::text AS count FROM card_run_logs WHERE run_id=$1',[run.id]);assert.equal(firstPage.logs.length+secondPage.logs.length,Number(expected!.count));const tail=await service.runDetail(run.id,user,secondPage.logsCursor);assert.deepEqual(tail.logs,[]);assert.equal(tail.logsCursor,secondPage.logsCursor);
      const result=(await service.details(card,user)).result;assert.ok(result.outputs.some((x:{type:string})=>x.type==='text'));assert.ok(!JSON.stringify(result).includes('do-not-expose'));
      const outputs=await db.query('SELECT type,value FROM card_outputs WHERE run_id=$1 ORDER BY position',[run.id]);assert.equal(outputs.length,2);assert.ok(!JSON.stringify(outputs).includes('do-not-expose'));
    });
    await t.test('Forge gateway run logs replay every page after reconnect',async()=>{
      const sourceRunId=randomUUID(),forgeProjectId=randomUUID(),contextManifestId=randomUUID();
      await db.query("INSERT INTO workspace_codex_runs(source_run_id,source_runtime,source_card_id,source_project_id,actor_id,forge_project_id,card_revision,context_manifest_id,context_manifest_hash,prompt_hash,dispatch_digest,input,status,stage) VALUES($1,'prod',$2,$3,$4,$5,1,$6,$7,$7,$7,'{}'::jsonb,'success','complete')",[sourceRunId,card,project,user,forgeProjectId,contextManifestId,'a'.repeat(64)]);
      await db.query("INSERT INTO workspace_codex_run_logs(source_run_id,stage,message) SELECT $1,'executor','Forge event '||n FROM generate_series(1,1001) n",[sourceRunId]);
      const first=await service.workspaceRunDetail(user,sourceRunId,forgeProjectId);
      assert.equal(first!.logs.length,500);assert.equal(first!.logsHasMore,true);assert.ok(first!.logsCursor&&/^\d+$/.test(first!.logsCursor));
      const second=await service.workspaceRunDetail(user,sourceRunId,forgeProjectId,first!.logsCursor);
      assert.equal(second!.logs.length,500);assert.equal(second!.logsHasMore,true);
      const third=await service.workspaceRunDetail(user,sourceRunId,forgeProjectId,second!.logsCursor);
      assert.equal(third!.logs.length,1);assert.equal(third!.logsHasMore,false);
      assert.equal(first!.logs.length+second!.logs.length+third!.logs.length,1001);
      const tail=await service.workspaceRunDetail(user,sourceRunId,forgeProjectId,third!.logsCursor);assert.deepEqual(tail!.logs,[]);assert.equal(tail!.logsCursor,third!.logsCursor);
      assert.equal(await service.workspaceRunDetail(randomUUID(),sourceRunId,forgeProjectId),null);
    });
    await t.test('legacy cards remain valid and generic scheduling and links stay provider-neutral',async()=>{
      const legacy=await db.one('SELECT schedule_start_at FROM cards WHERE id=$1',[card]);assert.equal(legacy?.schedule_start_at,null);
      await db.query("UPDATE cards SET schedule_start_at='2026-10-01T12:00:00Z',schedule_end_at='2026-10-01T13:00:00Z',schedule_time_zone='America/Recife' WHERE id=$1",[card]);
      const connection=(await db.one("INSERT INTO integration_connections(owner_id,plugin_id,label,display_name,credentials_encrypted) VALUES($1,'fixture','Fixture','Fixture',$2) RETURNING id",[user,new SecretVault().seal({})]))!.id;
      await db.query("INSERT INTO external_resources(owner_id,plugin_id,connection_id,resource_type,external_id,orbit_entity_type,orbit_entity_id) VALUES($1,'fixture',$2,'event','external-1','card',$3)",[user,connection,card]);
      assert.equal((await db.one("SELECT count(*)::int n FROM external_resources WHERE orbit_entity_type='card' AND orbit_entity_id=$1",[card]))?.n,1);
    });
    await t.test('plugin actions execute through the registry with normalized context and outputs',async()=>{
      await service.save(card,user,{...config,executor:'plugin',action:'execute',integrations:[{plugin:'fixture-plugin',action:'inspect',config:{subject:'card'}}]});
      const run=await enqueueFixture();await service.tick();const detail=await service.runDetail(run.id,user);
      assert.equal(detail.status,'success');assert.equal(detail.outputs.length,1);assert.equal(detail.outputs[0].value.cardId,card);assert.equal(detail.outputs[0].value.userId,user);
      assert.equal((detail as unknown as {metadata:{outputCount:number}}).metadata.outputCount,1);
    });
    await t.test('failures preserve history, error and stage',async()=>{await service.save(card,user,{...config,action:'fail'});const run=await enqueueFixture();await service.tick();const data=await service.runDetail(run.id,user);assert.equal(data.status,'failed');assert.equal(data.stage,'executor');assert.match(String((data as unknown as {error:string}).error),/Expected executor failure/);assert.equal((await service.details(card,user)).runs.length,3)});
    await t.test('queued and running cancellation persist terminal state',async()=>{
      await service.save(card,user,config);const queued=await enqueueFixture();await service.cancel(queued.id,user);assert.equal((await service.runDetail(queued.id,user)).status,'cancelled');
      await service.save(card,user,{...config,action:'wait'});const running=await enqueueFixture(),task=service.tick();
      for(let i=0;i<100;i++){if((await db.one('SELECT stage FROM card_runs WHERE id=$1',[running.id]))?.stage==='executor')break;await new Promise(r=>setTimeout(r,10))}
      await service.cancel(running.id,user);await task;assert.equal((await service.runDetail(running.id,user)).status,'cancelled');
    });
    await t.test('unattributed custom executor changes quarantine the project without destructive rollback',async()=>{
      await service.save(card,user,{...config,action:'tamper',context:{files:['selected.txt'],write_scope:['allowed.txt']},integrations:[]});
      const run=await enqueueFixture();await service.tick();const detail=await service.runDetail(run.id,user);
      assert.equal(detail.status,'failed');assert.match(String((detail as unknown as {error:string}).error),/Conflito de autoria|Proteção de escrita/);
      assert.equal(await readFile(join(root,'selected.txt'),'utf8'),'unauthorized');
    });
    await t.test('failed mandatory verification fails closed without unattributed rollback',async()=>{
      projectRoot=await mkdtemp(join('/dev/shm',`orbit-execution-test-verification-${orbitContextRuntime}-${process.pid}-${randomUUID()}-`));roots.push(projectRoot);
      await writeFile(join(projectRoot,'selected.txt'),'Project content');
      await writeFile(join(projectRoot,'orbit.yaml'),'default_executor: fixture\npermissions: [filesystem.read, filesystem.write, process.execute]\npost_execution_checks:\n  - [node, -e, "process.exit(1)"]\n');
      await db.query('UPDATE ai_projects SET local_path=$1 WHERE id=$2',[projectRoot,project]);
      await service.save(card,user,{...config,agent:null,action:'tamper',permissions:['filesystem.read','filesystem.write','process.execute'],context:{write_scope:['selected.txt']},integrations:[]});
      const run=await enqueueFixture();await service.tick();const detail=await service.runDetail(run.id,user);
      assert.equal(detail.status,'failed');assert.match(String((detail as unknown as {error:string}).error),/Conflito de autoria|Proteção de escrita/);
      assert.equal(await readFile(join(projectRoot,'selected.txt'),'utf8'),'unauthorized');
      assert.ok(!detail.logs.some(log=>log.message.includes('restauradas')));
    });
    await t.test('invalid project YAML is visible but does not crash the catalog',async()=>{await writeFile(join(projectRoot,'orbit.yaml'),'permissions: [');const catalog=await service.catalog(user,project);assert.ok(catalog.project!.warnings.length);await assert.rejects(()=>service.save(card,user,config))});
  }finally{service.onModuleDestroy();await db.query(`DROP SCHEMA ${schema} CASCADE`);await db.onModuleDestroy();await cleanSyntheticProjectRoots(roots)}
});

test('gateway rejeita falha HTTP sem repetir ou executar localmente',async()=>{
  const keys=['ORBIT_FORGE_CODEX_SECRET','ORBIT_FORGE_CODEX_ORIGIN','ORBIT_ENV','ORBIT_FORGE_CODEX_LOOPBACK_HTTP'] as const;
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]])),originalFetch=globalThis.fetch;
  let calls=0;
  try{
    process.env.ORBIT_FORGE_CODEX_SECRET='synthetic-gateway-secret-for-testing-only';
    process.env.ORBIT_FORGE_CODEX_ORIGIN='http://127.0.0.1:12345';process.env.ORBIT_ENV='development';process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP='1';
    globalThis.fetch=async input=>{assert.ok(input instanceof Request);calls++;assert.ok(input.headers.get('x-orbit-signature'));return new Response('{}',{status:503,headers:{'content-type':'application/json'}})};
    await assert.rejects(callForgeRunGateway({operation:'run_enqueue',actorId:'synthetic'}));
    assert.equal(calls,1);
  }finally{globalThis.fetch=originalFetch;for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}}
});

test('Workspace persiste despacho, falha, sincronização e cancelamento remoto',async t=>{
  if(String(orbitContextRuntime)!=='prod'){t.skip('Exclusivo do runtime Workspace');return}
  if(!process.env.DATABASE_URL){t.skip('DATABASE_URL necessário para schema temporário');return}
  const keys=['ORBIT_FORGE_CODEX_SECRET','ORBIT_FORGE_CODEX_ORIGIN','ORBIT_ENV','ORBIT_FORGE_CODEX_LOOPBACK_HTTP'] as const;
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]])),originalFetch=globalThis.fetch;
  const secret='synthetic-gateway-secret-for-testing-only';const schema='execution_remote_test_'+randomUUID().replaceAll('-','');
  const root=await mkdtemp(join('/dev/shm','orbit-remote-fixture-'));const db=new Db();let created=false;
  const plugins=new PluginRegistry();plugins.register(definePlugin({id:'ai',name:'Synthetic AI',version:'1.0.0',capabilities:[],actions:[]}));
  const service=new CardExecutionService(db,new FeaturesService(db),new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity),new OrbitEvents(),plugins,composeExecutionHostOperations(db));
  let remoteStatus='running',failure=false,enqueueCalls=0;const recoveryDispatches:boolean[]=[];const operations:string[]=[];let localCalls=0;
  try{
    await db.query(`CREATE SCHEMA ${schema}`);created=true;await db.pool.end();db.pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema},public`});
    await db.query(await readFile(resolve(__dirname,'../../sql/schema.sql'),'utf8'));await db.query(await readFile(resolve(__dirname,'../../sql/pre-022-compat.sql'),'utf8'));await migrateVersions(db.pool);
    const user=(await db.one("INSERT INTO users(name,email,password_hash) VALUES('Test',$1,'test') RETURNING id",[randomUUID()+'@example.invalid']))!.id;
    const board=await createBoardFixture(db,'Test',user);await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,user]);
    const list=(await db.one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]))!.id;
    const card=(await db.one("INSERT INTO cards(list_id,title,description) VALUES($1,'Card','Description') RETURNING id",[list]))!.id;
    const project=(await db.one("INSERT INTO ai_projects(owner_id,name,local_path) VALUES($1,'Project',$2) RETURNING id",[user,root]))!.id;
    await writeFile(join(root,'orbit.yaml'),'default_executor: codex\npermissions: [filesystem.read, process.execute]\n');
    await mkdir(join(root,'agents'));await writeFile(join(root,'agents/reviewer.md'),'---\nid: reviewer\nexecutor: codex\naction: analyze\npermissions: [filesystem.read, process.execute]\n---\nSynthetic reviewer.');
    await writeCardFacet(db,card,user,'development',{content:{objective:'Description',expected_result:'Verified fixture dispatch',acceptance_criteria:['Verify fixture dispatch']},expected_revision:0,request_key:'remote-fixture-development'});
    const enqueueFixture=(request_key:string)=>service.enqueue(card,user,{request_key,expected_card_revision:1,expected_development_facet_revision:1});
    process.env.ORBIT_FORGE_CODEX_SECRET=secret;process.env.ORBIT_FORGE_CODEX_ORIGIN='http://127.0.0.1:12345';process.env.ORBIT_ENV='development';process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP='1';
    globalThis.fetch=async input=>{
      assert.ok(input instanceof Request);const body=await input.text(),headers=input.headers,url=new URL(input.url);
      const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',url.pathname,headers.get('x-orbit-audience'),headers.get('x-orbit-expires'),headers.get('x-orbit-nonce'),headers.get('x-orbit-request-id'),createHash('sha256').update(body).digest('hex')].join('\n')).digest('hex');
      assert.equal(headers.get('x-orbit-signature'),signature);const payload=JSON.parse(body);operations.push(payload.operation);
      if(payload.operation==='run_enqueue'){enqueueCalls++;recoveryDispatches.push(payload.run.recoveryEnabled===true);if(failure)return new Response('{}',{status:503});return Response.json({id:payload.run.sourceRunId,status:'queued'})}
      if(payload.operation==='run_cancel'){remoteStatus='cancelled';return Response.json({id:payload.sourceRunId})}
      return Response.json({id:payload.sourceRunId,status:remoteStatus,stage:remoteStatus,logs:Number(payload.afterLogId)===0?[{id:'1',stage:'executor',message:'synthetic event'}]:[],...(remoteStatus==='failed'?{output:{summary:'Synthetic remote verification failure',outputs:[],recoveryDiagnostic:{schemaVersion:1,kind:'verification_failed',workspaceState:'unchanged',checkIndex:0}}}:{})});
    };
    const executor=service.executors.get('codex');executor.execute=async()=>{localCalls++;throw new Error('executor local não deve ser chamado')};
    await service.save(card,user,{...emptyConfig(),enabled:true,project_id:project,executor:'codex',agent:'reviewer',action:'analyze',permissions:['filesystem.read','process.execute'],context:{write_scope:['allowed.txt']}});
    const run=await enqueueFixture('accepted');assert.equal((await enqueueFixture('accepted')).id,run.id);assert.equal(enqueueCalls,1);
    await service.tick();assert.equal(localCalls,0);
    const detail=await service.runDetail(run.id,user);assert.equal(detail.status,'running');assert.equal(detail.logs.filter(log=>log.message==='synthetic event').length,1);
    await service.runDetail(run.id,user);assert.equal((await db.one('SELECT count(*)::int n FROM card_run_logs WHERE run_id=$1 AND message=$2',[run.id,'synthetic event']))?.n,1);
    await service.cancel(run.id,user);assert.equal((await service.runDetail(run.id,user)).status,'cancelled');assert.ok(operations.includes('run_cancel'));
    failure=true;await assert.rejects(enqueueFixture('failed'));
    const failed=await db.one("SELECT status,stage FROM card_runs WHERE card_id=$1 AND request_key='failed'",[card]);assert.equal(failed?.status,'failed');assert.equal(failed?.stage,'dispatch');assert.equal(localCalls,0);
    await writeFile(join(root,'orbit.yaml'),'default_executor: codex\npermissions: [filesystem.read, process.execute]\nexecution_recovery:\n  max_attempts: 2\n');
    failure=false;remoteStatus='failed';
    const recoveryParent=await enqueueFixture('remote-recovery-parent');
    Reflect.set(service,'nextRecoveryPollAt',0);await service.tick();
    const linked=await db.one<{metadata:{recovery:{status:string;childRunId:string}}}>('SELECT metadata FROM card_runs WHERE id=$1',[recoveryParent.id]);
    assert.equal(linked?.metadata.recovery.status,'queued');assert.ok(linked?.metadata.recovery.childRunId);
    const child=await db.one<{input:{execution_recovery:{strategy:string;parentRunId:string}}}>('SELECT input FROM card_runs WHERE id=$1',[linked.metadata.recovery.childRunId]);
    assert.equal(child?.input.execution_recovery.strategy,'same_agent_retry');assert.equal(child?.input.execution_recovery.parentRunId,recoveryParent.id);
    assert.deepEqual(recoveryDispatches,[false,false,true,true]);
    Reflect.set(service,'nextRecoveryPollAt',0);await service.tick();
    const terminal=await db.one<{status:string;metadata:{recovery:{status:string;reason:string}}}>('SELECT status,metadata FROM card_runs WHERE id=$1',[linked.metadata.recovery.childRunId]);
    assert.equal(terminal?.status,'failed');assert.deepEqual(terminal?.metadata.recovery,{status:'intervention',reason:'attempt_limit'});assert.equal(localCalls,0);

  }finally{
    globalThis.fetch=originalFetch;for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}
    service.onModuleDestroy();try{if(created)await db.query(`DROP SCHEMA ${schema} CASCADE`)}finally{await db.onModuleDestroy();await rm(root,{recursive:true,force:true})}
  }
});

test('a failed Card advances through a sealed recovery chain and stops for intervention',async t=>{
  if(!process.env.DATABASE_URL||!canExecuteCodeLocally(orbitContextRuntime)){t.skip('Forge e PostgreSQL necessários para a recuperação isolada');return;}
  const schema='execution_recovery_test_'+randomUUID().replaceAll('-',''),root=await mkdtemp(join('/dev/shm','orbit-recovery-fixture-'));
  const db=new Db();let service:CardExecutionService|undefined;
  const flags=['ORBIT_CONTEXT_COMPILER_ENABLED','ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED',...['ENABLED','KNOWLEDGE_ENABLED','CODEX_ENABLED','HISTORY_ENABLED'].flatMap(suffix=>[`ORBIT_CONTEXT_BRIDGE_${suffix}`,`ORBIT_CARD_CONTEXT_BRIDGE_${suffix}`])];
  const previous=Object.fromEntries(flags.map(key=>[key,process.env[key]]));
  try{
    for(const flag of flags)process.env[flag]='0';process.env.ORBIT_CONTEXT_COMPILER_ENABLED='1';
    await db.query(`CREATE SCHEMA ${schema}`);await db.pool.end();db.pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema},public`});
    await db.query(await readFile(resolve(__dirname,'../../sql/schema.sql'),'utf8'));await db.query(await readFile(resolve(__dirname,'../../sql/pre-022-compat.sql'),'utf8'));await migrateVersions(db.pool);
    const user=(await db.one("INSERT INTO users(name,email,password_hash) VALUES('Synthetic',$1,'fixture') RETURNING id",[randomUUID()+'@example.invalid']))!.id;
    const board=await createBoardFixture(db,'Recovery fixture',user);await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,user]);
    const list=(await db.one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]))!.id;
    const card=(await db.one("INSERT INTO cards(list_id,title,description) VALUES($1,'Verify fixture','Synthetic demand') RETURNING id",[list]))!.id;
    const project=(await db.one("INSERT INTO ai_projects(owner_id,name,local_path) VALUES($1,'Recovery fixture',$2) RETURNING id",[user,root]))!.id;
    await writeCardFacet(db,card,user,'development',{content:{objective:'Verify the synthetic fixture.',expected_result:'Verified check result',acceptance_criteria:['Check without changes']},expected_revision:0,request_key:'controlled-recovery-development'});
    await mkdir(join(root,'agents'));await writeFile(join(root,'fixture.txt'),'preserve this file');
    for(const id of ['reviewer','specialist'])await writeFile(join(root,`agents/${id}.md`),`---\nid: ${id}\nexecutor: codex\naction: review-code\npermissions: [filesystem.read, process.execute]\n---\nReview the synthetic fixture.`);
    await writeFile(join(root,'orbit.yaml'),`default_executor: codex
permissions: [filesystem.read, process.execute]
agents: [reviewer, specialist]
post_execution_checks:
  - [node, -e, "process.exit(1)"]
execution_recovery:
  max_attempts: 4
  specialists:
    review-code: [specialist]
model_routing:
  profiles:
    - {id: fixture-small, tier: 1, context_window: 2000000, input_cost_per_million: 1, output_cost_per_million: 1}
    - {id: fixture-large, tier: 2, context_window: 4000000, input_cost_per_million: 2, output_cost_per_million: 2}
`);
    const plugins=new PluginRegistry(),models={models:async()=>['fixture-small','fixture-large'].map(id=>({id,name:id,version:'fixture',reasoningEfforts:['medium'],defaultReasoningEffort:'medium',isDefault:id==='fixture-small'}))};
    plugins.register(definePlugin({id:'ai',name:'Synthetic AI',version:'1.0.0',capabilities:[],actions:[]}));
    service=new CardExecutionService(db,new FeaturesService(db),new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity),new OrbitEvents(),plugins,composeExecutionHostOperations(db),undefined,undefined,undefined,undefined,models as never);
    const calls:{model?:string;prompt:string}[]=[];
    service.executors.get('codex').execute=async input=>{
      calls.push({model:input.model,prompt:input.prompt});
      if(calls.length===2){input.onUsage?.({schemaVersion:1,unit:'provider_tokens',status:'unknown',observed:null,completedTurns:0,measuredTurns:0,budgetStatus:'unlimited',plan:input.usageBudget??null,capacityFailure:{kind:'context_window_exceeded',source:'codex_error_event',evidence:'provider_code'}});throw new Error('Synthetic model capacity failure');}
      return {summary:'Synthetic verification candidate',outputs:[]};
    };
    const config={...emptyConfig(),enabled:true,project_id:project,agent:'reviewer',executor:'codex',action:'review-code',permissions:['filesystem.read','process.execute'],context:{write_scope:['fixture.txt']}};
    await service.save(card,user,config);
    const first=await service.enqueue(card,user,{request_key:'recovery-fixture',expected_card_revision:1,expected_development_facet_revision:1});
    for(let i=0;i<5;i++)await service.tick();
    const rows=await db.query<{id:string;agent:string;status:string;input:{execution_recovery?:RecoveryAttempt;execution_decision:ReturnType<typeof executionDecision>};metadata:{recovery:{childRunId?:string;status?:string;reason?:string}};output:{recoveryDiagnostic?:RecoveryDiagnostic}|null}>('SELECT id,agent,status,input,metadata,output FROM card_runs WHERE card_id=$1 ORDER BY created_at,id',[card]);
    assert.equal(rows.length,4,JSON.stringify(rows.map(row=>({status:row.status,recovery:row.metadata.recovery,diagnostic:row.output?.recoveryDiagnostic}))));
    assert.equal(rows[0].id,first.id);assert.deepEqual(rows.map(row=>row.status),['failed','failed','failed','failed']);
    assert.deepEqual(rows.map(row=>row.input.execution_recovery?.strategy??'initial'),['initial','same_agent_retry','model_escalation','specialist_recovery']);
    assert.deepEqual(rows.map(row=>row.agent),['reviewer','reviewer','reviewer','specialist']);
    assert.deepEqual(calls.map(call=>call.model),['fixture-small','fixture-small','fixture-large','fixture-small']);
    assert.equal(calls[1].prompt,calls[2].prompt);assert.match(calls[1].prompt,/verificação obrigatória 1/);
    for(let index=0;index<3;index++){assert.equal(rows[index].metadata.recovery.childRunId,rows[index+1].id);assert.equal(rows[index+1].input.execution_recovery?.parentRunId,rows[index].id);assert.equal(rows[index+1].input.execution_recovery?.rootRunId,first.id);}
    assert.equal(rows[2].input.execution_decision.model.receipt?.strategy,'capacity_escalation');
    assert.equal(rows[3].input.execution_decision.principalAgent.id,'reviewer');assert.equal(rows[3].input.execution_decision.collaborator?.id,'specialist');
    assert.deepEqual(rows[3].metadata.recovery,{status:'intervention',reason:'attempt_limit'});
    assert.equal((await service.config(card)).agent,'reviewer');assert.equal(await readFile(join(root,'fixture.txt'),'utf8'),'preserve this file');
    await service.tick();assert.equal((await db.one('SELECT count(*)::int AS n FROM card_runs WHERE card_id=$1',[card]))?.n,4);
  }finally{
    service?.onModuleDestroy();try{await db.query(`DROP SCHEMA ${schema} CASCADE`)}finally{await db.onModuleDestroy();await cleanSyntheticProjectRoots([root]);}
    for(const key of flags){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}
  }
});
