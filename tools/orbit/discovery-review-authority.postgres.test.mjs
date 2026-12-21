import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {randomInt,randomUUID} from 'node:crypto';
import {mkdtempSync,mkdirSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../..',import.meta.url));
const require=createRequire(join(root,'forge/app/package.json'));
process.env.TSX_TSCONFIG_PATH=join(root,'forge/app/apps/api/tsconfig.json');
require('tsx/cjs/api').register();
const {Pool}=require('pg');
const core=resolve(root,'packages/orbit-core/src/execution'),host=resolve(root,'forge/app/apps/api/src/execution');
const {DiscoveryJournalRepository}=require(join(core,'discovery-journal-repository.ts'));
const {DiscoveryJournal,discoveryCapturePolicy}=require(join(core,'discovery-journal.ts'));
const {DiscoveryEditorialPolicyStore}=require(join(core,'discovery-editorial-policy-store.ts'));
const {DiscoveryReviewRuntime,DiscoveryReviewController}=require(join(host,'discovery-review-runtime.ts'));
const {AccessService,AccessGuard}=require(join(root,'forge/app/apps/api/src/access/access.ts'));
const {WorkspacesService}=require(join(root,'forge/app/apps/api/src/workspaces/workspaces.plugin.ts'));
const jwt=require('jsonwebtoken');
const {ProjectRegistry}=require(join(host,'project-registry.ts'));
const {knowledgeRecordAccess}=require(join(host,'knowledge-record-host.ts'));
const resourceSecurity=require(join(host,'security.ts'));
const {prepareKnowledgeCandidates,prepareProjectKnowledge,revalidateKnowledgeCandidates}=require(join(host,'knowledge-host.ts'));
const {knowledgeRuntime}=require(join(host,'knowledge-runtime.ts'));
const {defaultKnowledgeRetrievalPolicy}=require(join(host,'knowledge-retrieval.ts'));
const {defaultContextCompilerPolicy,compileContext}=require(join(host,'context-compiler.ts'));
const {hashContextValue,hashContextText,createContextManifest}=require(join(host,'context-manifest.ts'));
const {discoveryEventsSql,discoveryReviewAvailabilitySql}=require(join(root,'forge/app/apps/api/src/product-observability-contract.ts'));

test('Discovery Review activates versioned authority and explicitly publishes only currently eligible knowledge', {timeout:90000}, async t=>{
 const directory=mkdtempSync(join(tmpdir(),'orbit-review-authority-'));
 const data=join(directory,'db'),socket=join(directory,'socket'),projectRoot=join(directory,'project'),port=randomInt(20000,60000);
 mkdirSync(socket);mkdirSync(projectRoot);mkdirSync(join(projectRoot,'.orbit'));
 writeFileSync(join(projectRoot,'.orbit/orbit.yaml'),'permissions: [filesystem.read]\nknowledge_retrieval: {}\n');
 const bin=process.env.ORBIT_TEST_PG16_BIN||execFileSync('pg_config',['--bindir'],{encoding:'utf8',timeout:5000}).trim();
 const pg=(binary,args)=>execFileSync(join(bin,binary),args,{
  cwd:directory,env:{PATH:'/usr/bin:/bin',HOME:directory,LC_ALL:'C',TZ:'UTC'},encoding:'utf8',timeout:30000,stdio:'pipe'
 });
 let pool,started=false;
 try{
  pg('initdb',['-D',data,'-U','fixture','-A','trust','--encoding=UTF8','--locale=C','--no-instructions','--no-sync']);
  pg('pg_ctl',['-D',data,'-l',join(directory,'server.log'),'-w','-t','20','-o',"-k "+socket+" -p "+port+" -c listen_addresses='' -c fsync=off",'start']);
  started=true;
  pool=new Pool({host:socket,port,user:'fixture',database:'postgres',password:'test-unused',ssl:false,max:5,connectionTimeoutMillis:3000,options:'-c statement_timeout=5000'});
  const server=(await pool.query("SELECT current_setting('data_directory') AS dir,current_setting('server_version_num') AS version,inet_server_addr() AS inet")).rows[0];
  assert.equal(realpathSync(server.dir),realpathSync(data));assert.equal(server.inet,null);
  await pool.query(`CREATE TABLE context_run_manifests(id uuid primary key,runtime_id text,project_id uuid,workspace_id uuid,actor_id uuid,card_id uuid,card_revision bigint,queue text,run_id uuid,turn int,fingerprint text,manifest jsonb,created_at timestamptz DEFAULT now(),parent_id uuid);
   CREATE TABLE cards(id uuid primary key,card_revision bigint,list_id uuid,archived_at timestamptz);
   CREATE TABLE card_runs(id uuid primary key,user_id uuid,project_id uuid,card_id uuid,card_revision bigint,status text,worker_id text,cancel_requested boolean);
   CREATE TABLE card_ai_runs(LIKE card_runs INCLUDING ALL);
   CREATE TABLE ai_projects(id uuid primary key,owner_id uuid,name text,local_path text);
   CREATE TABLE users(id uuid PRIMARY KEY,name text,email text);
   CREATE TABLE workspaces(id uuid PRIMARY KEY,owner_id uuid,archived_at timestamptz);
   CREATE TABLE boards(id uuid PRIMARY KEY,owner_id uuid,workspace_id uuid,closed_at timestamptz,is_collection boolean DEFAULT false,is_inbox boolean DEFAULT false);
   CREATE TABLE board_members(board_id uuid,user_id uuid,role text);
   CREATE TABLE lists(id uuid PRIMARY KEY,board_id uuid,archived_at timestamptz);
   CREATE TABLE plugin_settings(plugin_id text,enabled boolean);
   CREATE TABLE vault_items(card_id uuid);
   CREATE TABLE record_card_links(board_id uuid,card_id uuid);
   CREATE FUNCTION orbit_context_evidence_immutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'immutable evidence' USING ERRCODE='23514';END;$$;`);
  for(const migration of ['209_discovery_journal.sql','210_discovery_review.sql','211_discovery_editorial_policies.sql','325_discovery_review_authority.sql']){
   await pool.query(readFileSync(join(root,'packages/orbit-core/sql/migrations',migration),'utf8'));
  }
  for(const migration of ['065_rbac_core.sql','068_rbac_privileges_groups.sql','069_workspace_resource_sharing.sql','070_rbac_editable_defaults.sql','096_access_audit_scopes.sql']){
   await pool.query(readFileSync(join(root,'forge/app/apps/api/sql/migrations',migration),'utf8'));
  }
  const reviewer=randomUUID(),admin=randomUUID(),proposer=randomUUID(),foreign=randomUUID(),group=randomUUID(),board=randomUUID(),list=randomUUID();
  const binding={runtimeId:'dev',projectId:randomUUID(),workspaceId:group,actorId:proposer,cardId:randomUUID(),cardRevision:1,queue:'card_runs',runId:randomUUID(),turn:0,manifestId:randomUUID(),contextFingerprint:'',workerId:'fixture'};
  const db={pool,one:async(sql,args)=>(await pool.query(sql,args)).rows[0]??null,query:async(sql,args)=>(await pool.query(sql,args)).rows};
  const originalText='A função determinística do fixture pode ser revisada.';
  writeFileSync(join(projectRoot,'fixture.md'),originalText);
  await pool.query('INSERT INTO ai_projects VALUES($1,$2,$3,$4)',[binding.projectId,proposer,'Fixture',projectRoot]);
  const sourceProjects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity);
  const sourceProject=await sourceProjects.get(binding.projectId,proposer);
  const {source}=await sourceProjects.fileSource(sourceProject,'fixture.md',proposer,{workspaceId:group});
  const capturedIdentity={...source.scope,queue:binding.queue,runId:binding.runId,cardId:binding.cardId,cardRevision:1,executor:'fixture',executionType:'card_execution'};
  const manifest=createContextManifest({identity:capturedIdentity,sources:[source],configuration:{discoveryJournal:discoveryCapturePolicy},git:null,checkout:null,assemblyPolicy:'fixture',material:{contextHash:hashContextText(originalText),promptHash:hashContextText(originalText)}});
  binding.contextFingerprint=manifest.fingerprint;
  await pool.query('INSERT INTO cards(id,card_revision,list_id) VALUES($1,1,$2)',[binding.cardId,list]);
  await pool.query("INSERT INTO card_runs VALUES($1,$2,$3,$4,1,'running',$5,false)",[binding.runId,proposer,binding.projectId,binding.cardId,binding.workerId]);
  await pool.query('INSERT INTO context_run_manifests(id,runtime_id,project_id,workspace_id,actor_id,card_id,card_revision,queue,run_id,turn,fingerprint,manifest) VALUES($1,$2,$3,$10,$4,$5,1,$6,$7,0,$8,$9)',[binding.manifestId,binding.runtimeId,binding.projectId,proposer,binding.cardId,binding.queue,binding.runId,binding.contextFingerprint,manifest,group]);
  for(const [id,name] of [[reviewer,'Reviewer'],[admin,'Policy admin'],[proposer,'Proposer'],[foreign,'Foreign']]){
   await pool.query('INSERT INTO users(id,name,email) VALUES($1,$2,$3)',[id,name,id+'@invalid.test']);
  }
  await pool.query('INSERT INTO workspaces(id,owner_id) VALUES($1,$2)',[group,proposer]);
  await pool.query('INSERT INTO boards(id,owner_id,workspace_id) VALUES($1,$2,$3)',[board,proposer,group]);
  await pool.query('INSERT INTO lists(id,board_id) VALUES($1,$2)',[list,board]);
  for(const actor of [reviewer,admin,proposer])await pool.query('INSERT INTO workspace_members(workspace_id,user_id) VALUES($1,$2)',[group,actor]);
  await pool.query("INSERT INTO workspace_resources(workspace_id,resource_type,resource_id) VALUES($1,'projects',$2)",[group,binding.projectId]);
  const reviewGroup=randomUUID(),policyGroup=randomUUID(),base=['boards.read','projects.read','execution.read','execution.write'];
  await pool.query('INSERT INTO access_groups(id,name,permissions) VALUES($1,$2,$3),($4,$5,$6)',[reviewGroup,'Reviewers',[...base,'discovery_review.current','discovery_review.history','discovery_review.start_review','discovery_review.approve','discovery_review.publish','discovery_review.withdraw_approval'],policyGroup,'Policy administrators',[...base,'discovery_review.policy_manage','discovery_review.assess']]);
  for(const actor of [reviewer,proposer,foreign])await pool.query('INSERT INTO access_group_members VALUES($1,$2)',[reviewGroup,actor]);
  for(const actor of [admin,foreign])await pool.query('INSERT INTO access_group_members VALUES($1,$2)',[policyGroup,actor]);
  const access=new AccessService(db);new WorkspacesService(db,access).onModuleInit();
  const runtime=new DiscoveryReviewRuntime(db,access),controller=new DiscoveryReviewController(runtime),guard=new AccessGuard(access,db);
  const priorSecret=process.env.JWT_SECRET;process.env.JWT_SECRET='isolated-fixture-editorial-authentication-key';
  t.after(()=>{if(priorSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=priorSecret;});
  const request=async(actor,as)=>{
   const req={path:'/execution/discovery-review/card_runs/'+randomUUID(),method:'GET',headers:{authorization:'Bearer '+jwt.sign({sub:actor,version:0},process.env.JWT_SECRET)},socket:{remoteAddress:'127.0.0.1'}};
   if(as)req.headers['x-orbit-act-as']=as;
   assert.equal(await guard.canActivate({switchToHttp:()=>({getRequest:()=>req})}),true);return req;
  };
  const reviewerReq=await request(reviewer),adminReq=await request(admin),proposerReq=await request(proposer),foreignReq=await request(foreign);
  const reviewerIdentity=runtime.identity(reviewerReq),adminIdentity=runtime.identity(adminReq),proposerIdentity=runtime.identity(proposerReq),foreignIdentity=runtime.identity(foreignReq);
  assert.equal(reviewerIdentity.sessionVersion,0);
  await assert.rejects(controller.history(reviewerReq,'card_runs',randomUUID()),error=>error.getStatus()===403&&error.getResponse().code==='review_forbidden');
  assert.throws(()=>runtime.identity({...reviewerReq,orbitUser:proposer}),{code:'review_forbidden'});
  assert.throws(()=>runtime.identity({...reviewerReq,orbitSessionVersion:undefined}),{code:'review_unauthenticated'});
  const envelope={schemaVersion:1,kind:'orbit.discovery.proposals',proposals:[{category:'technical_observation',statement:'A observação revisada fenixvermelho tem critérios rastreáveis.',evidence:[{kind:'manifest_source',reference:source.id},{kind:'manifest_source',reference:source.id,location:{startLine:1,endLine:1}},{kind:'manifest_source',reference:source.id,location:{startLine:1,endLine:1}}]}]};
  const proposal=envelope.proposals[0],artifactHash=hashContextValue(envelope);
  const flags=['ORBIT_DISCOVERY_JOURNAL_ENABLED','ORBIT_DISCOVERY_JOURNAL_TEXT_POLICY','ORBIT_DISCOVERY_JOURNAL_PROJECTS','ORBIT_DISCOVERY_JOURNAL_REVIEWED_ENVELOPES'];
  const previousFlags=Object.fromEntries(flags.map(key=>[key,process.env[key]]));
  t.after(()=>{for(const [key,value] of Object.entries(previousFlags)){if(value===undefined)delete process.env[key];else process.env[key]=value}});
  Object.assign(process.env,{ORBIT_DISCOVERY_JOURNAL_ENABLED:'1',ORBIT_DISCOVERY_JOURNAL_TEXT_POLICY:'review_required',ORBIT_DISCOVERY_JOURNAL_PROJECTS:binding.projectId,ORBIT_DISCOVERY_JOURNAL_REVIEWED_ENVELOPES:binding.projectId+':'+artifactHash});
  const record={id:binding.manifestId,queue:binding.queue,runId:binding.runId,turn:0,parentId:null,manifest,createdAt:new Date().toISOString()};
  const journal=new DiscoveryJournal(new DiscoveryJournalRepository(pool));
  const receipt=await journal.capture({record,workerId:binding.workerId,runtimeId:binding.runtimeId,signal:new AbortController().signal,authorize:async()=>{},observe:async candidate=>(await sourceProjects.revalidateSelection(sourceProject,proposer,[candidate],{workspaceId:group}))[0]}, {id:'output:0',value:envelope});
  assert.equal(receipt.state,'persisted');
  const [captured]=await new DiscoveryJournalRepository(pool).list({runtimeId:binding.runtimeId,projectId:binding.projectId,workspaceId:group,actorId:proposer,queue:binding.queue,runId:binding.runId,cardId:binding.cardId});
  assert.equal(captured.evidence.length,3);assert.ok(captured.evidence.every(reference=>reference.state==='verified'));
  const reviewSourceReads=[],revalidate=runtime.evidenceProjects.revalidateSelection.bind(runtime.evidenceProjects);
  runtime.evidenceProjects.revalidateSelection=async(project,user,sources,scope)=>{reviewSourceReads.push(sources.length);return revalidate(project,user,sources,scope)};
  const origin={discoveryId:captured.id,queue:binding.queue};
  const scope={...origin,runtimeId:binding.runtimeId,projectId:binding.projectId};
  await pool.query("UPDATE card_runs SET status='success' WHERE id=$1",[binding.runId]);
  const policies=new DiscoveryEditorialPolicyStore(pool);
  const policy={schemaVersion:1,minimumReviewRevision:1,requiredEvidenceCompatibility:['compatible'],allowIneligibleApproval:false};
  const validity={validFrom:new Date(Date.now()-60000).toISOString(),validUntil:new Date(Date.now()+3600000).toISOString()};
  const candidate={version:'1',policy,...validity};
  const ref=await controller.register(adminReq,origin.queue,origin.discoveryId,candidate);
  assert.equal(await policies.current(pool,scope),null);
  await assert.rejects(new DiscoveryEditorialPolicyStore(pool).approve(),{code:'review_policy_approval_authority_unavailable'});
  const event=(reference,action,reason)=>runtime.policyEvent(adminIdentity,origin,{reference,action,reason});
  await event(ref,'content_validated','Validated policy structure.');
  await assert.rejects(runtime.policyEvent(foreignIdentity,origin,{reference:ref,action:'approved',reason:'Unauthorized scope.'}),{code:'review_forbidden'});
  await event(ref,'approved','Approved editorial criteria.');
  assert.equal(await policies.current(pool,scope),null);
  const activated=await event(ref,'activated','Activated version.');
  assert.equal(activated.status,'active');assert.notEqual(activated.reference.hash,ref.hash);
  const competitor=await runtime.registerPolicy(adminIdentity,origin,{...candidate,version:'2'});
  await event(competitor,'content_validated','Validated candidate.');
  await event(competitor,'approved','Approved candidate.');
  await assert.rejects(event(competitor,'activated','Conflicting active version.'),{code:'review_policy_activation_conflict'});
  const assessed=await controller.assess(adminReq,origin.queue,origin.discoveryId);assert.equal(assessed.compatibility,'compatible');
  const application=runtime.application(reviewerIdentity),context=undefined;
  const command=(action,revision)=>({action,expectedReviewRevision:revision,idempotencyKey:randomUUID(),reason:'Fixture independent evidence review.',recordedAt:new Date().toISOString()});
  assert.equal(await application.publication(context,origin),null);
  await assert.rejects(application.publish(context,origin,{expectedReviewRevision:0}));
  await application.decide(context,origin,command('start_review',0));
  await assert.rejects(runtime.application(proposerIdentity).decide(undefined,origin,command('approve',1)),{code:'review_separation_required'});
  const approved=await application.decide(context,origin,command('approve',1));
  assert.equal(approved.snapshot.publicationEligibility,'eligible');
  assert.equal(await application.publication(context,origin),null);
  const publication=await controller.publish(reviewerReq,origin.queue,origin.discoveryId,{expectedReviewRevision:2});
  assert.equal(publication.record.statement,proposal.statement);
  assert.equal(publication.record.policyReference.hash,activated.reference.hash);
  assert.equal(publication.record.evidenceReference.hash,assessed.reference.hash);
  assert.deepEqual(await application.publish(context,origin,{expectedReviewRevision:2}),publication);
  await pool.query('ALTER TABLE card_runs ADD COLUMN metadata jsonb, ADD COLUMN finished_at timestamptz');
  await pool.query('ALTER TABLE card_ai_runs ADD COLUMN IF NOT EXISTS discovery_capture jsonb, ADD COLUMN IF NOT EXISTS finished_at timestamptz');
  const availability=(await pool.query(discoveryReviewAvailabilitySql)).rows[0];
  assert.deepEqual(availability,{available:true,publication_available:true});
  const telemetry=(await pool.query(
   `WITH args AS (SELECT $1::text,$2::text,$3::text,$4::text,$5::text)
    SELECT * FROM (${discoveryEventsSql('forge',true,true)}) AS event(id,component,phase,status,card_id,run_id,project_id,card_revision,agent,model,effort,observed_at,duration_ms,attempt,exit_code,step_id,product)`,
   [null,null,null,null,null,24]
  )).rows;
  assert.ok(telemetry.some(row=>row.phase==='publication_recorded'&&row.card_id===binding.cardId));
  assert.ok(!JSON.stringify(telemetry).includes(proposal.statement));

  await assert.rejects(runtime.application(foreignIdentity).publication(undefined,origin),{code:'review_forbidden'});
  await assert.rejects(pool.query('UPDATE discovery_review_publications SET content_hash=$1',['e'.repeat(64)]),{code:'23514'});

  const provider=runtime.knowledgeProvider();
  const projects=new ProjectRegistry(db,provider,knowledgeRecordAccess,resourceSecurity),project=await projects.get(binding.projectId,proposer);
  const options={redactText:resourceSecurity.redactContext,knowledgeRuntime,projects,project,user:proposer,workspaceId:group,permissions:['filesystem.read'],demand:{cardId:binding.cardId,cardRevision:1}};
  const catalog=await prepareKnowledgeCandidates(options);
  assert.equal(catalog.candidates.length,1);
  assert.equal(catalog.candidates[0].source.type,'approved_discovery');
  assert.equal(catalog.candidates[0].source.provenance.publicationHash,publication.contentHash);
  const identity={...catalog.candidates[0].source.scope,queue:'card_runs',runId:'fixture',cardId:binding.cardId,cardRevision:1,executor:'fixture',executionType:'card_execution'};
  const saved=process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED='1';
  t.after(()=>{if(saved===undefined)delete process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;else process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=saved;});
  const compiler=defaultContextCompilerPolicy();
  const result=await prepareProjectKnowledge({...options,scope:identity,compilerPolicy:compiler,policy:defaultKnowledgeRetrievalPolicy(),card:{id:binding.cardId,card_revision:1,title:'fenixvermelho',description:'Revisão de descoberta'}});
  assert.equal(result.result.selected.length,1);
  assert.equal(compileContext({identity,sources:result.sources,blocks:result.blocks,policy:compiler}).status,'ready');
  writeFileSync(join(projectRoot,'fixture.md'),'Alteração de fonte.');
  assert.equal(await application.publication(context,origin),null);
  await assert.rejects(()=>revalidateKnowledgeCandidates(options,catalog),/mudou/);
  writeFileSync(join(projectRoot,'fixture.md'),originalText);
  assert.ok(await application.publication(context,origin));
  await pool.query('UPDATE cards SET card_revision=2 WHERE id=$1',[binding.cardId]);
  assert.equal(await application.publication(context,origin),null);
  await assert.rejects(()=>revalidateKnowledgeCandidates(options,catalog),/mudou/);
  await pool.query('UPDATE cards SET card_revision=1 WHERE id=$1',[binding.cardId]);
  assert.ok(await application.publication(context,origin));
  await event(ref,'revoked','Withdraw policy authority.');
  assert.equal(await application.publication(context,origin),null);
  assert.deepEqual((await application.publicationHistory(context,origin))[0],publication);
  assert.deepEqual(await policies.historicalActive(pool,activated.reference,scope),activated);
  const next=await event(competitor,'activated','Activate next policy version.');
  assert.equal(next.status,'active');assert.equal(await application.publication(context,origin),null);
  const withdrawn=await application.decide(context,origin,command('withdraw_approval',2));
  assert.equal(withdrawn.snapshot.state,'approval_withdrawn');assert.equal(await application.publication(context,origin),null);
  assert.deepEqual((await application.publicationHistory(context,origin))[0],publication);
  assert.ok(reviewSourceReads.length>0&&reviewSourceReads.every(count=>count===1));
  t.diagnostic(JSON.stringify({evidenceReferences:3,uniqueSourcesPerObservation:1,postgresVersion:server.version,isolated:true,independentApproval:true,policyActivation:true,policyConflict:true,explicitPublication:true,idempotency:true,metadataTelemetry:true,authenticatedGuard:true,hostController:true,groupScope:true,history:true,lexicalRetrieval:true,compiler:true,staleEvidenceRejected:true,fileDriftRejected:true,revokedPolicyRejected:true,changedPolicyRejected:true,withdrawalRetainsHistory:true,scopeRejected:true}));
 }finally{
  try{if(pool)await pool.end();}
  finally{
   if(started)pg('pg_ctl',['-D',data,'-m','immediate','-w','-t','20','stop']);
   rmSync(directory,{recursive:true,force:true});
  }
 }
});
