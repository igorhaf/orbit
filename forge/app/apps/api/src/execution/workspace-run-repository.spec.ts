import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import type {Db} from '../db';
import {resolveForgeRunActor,verifiedRunActorEmail} from './forge-run-service-client';
import {WorkspaceRunRepository,validateWorkspaceRunInput,workspaceRunDigest,sealRunOutput,verifiedRunOutput,type WorkspaceRunInput} from './workspace-run-repository';

test('evidência é selada após sanitização e alteração ou ausência de hash falha fechada',()=>{
  const sealed=sealRunOutput({summary:'ok',outputs:[],fileScopeEvidence:{version:1,status:'available',files:[{path:'src/a',content:'exemplo'}]}});
  assert.match(String(sealed.fileScopeEvidenceHash),/^[a-f0-9]{64}$/);
  assert.deepEqual(verifiedRunOutput(JSON.parse(JSON.stringify(sealed))),sealed);
  const corrupted={...sealed,fileScopeEvidence:{version:1,status:'available',files:[{path:'src/b'}]}};
  assert.deepEqual((verifiedRunOutput(corrupted) as Record<string,unknown>).fileScopeEvidence,{version:1,status:'unavailable',reason:'integrity_unverified'});
  assert.deepEqual((verifiedRunOutput({fileScopeEvidence:{version:1}}) as Record<string,unknown>).fileScopeEvidence,{version:1,status:'unavailable',reason:'integrity_unverified'});
});

const base:Omit<WorkspaceRunInput,'dispatchDigest'>={
  sourceRuntime:'prod',sourceRunId:'10000000-0000-4000-8000-000000000001',sourceCardId:'10000000-0000-4000-8000-000000000002',
  sourceProjectId:'10000000-0000-4000-8000-000000000003',actorId:'10000000-0000-4000-8000-000000000004',cardRevision:7,developmentFacetRevision:2,developmentFacetHash:'e'.repeat(64),
  contextManifestId:'10000000-0000-4000-8000-000000000005',contextManifestHash:'a'.repeat(64),promptHash:'b'.repeat(64),
  title:'Atualizar o cartão',prompt:'Implemente a demanda com o contexto validado.',workingDirectory:'apps/api',action:'implement-feature',
  permissions:['filesystem.read','filesystem.write','process.execute'],writeScope:['apps/api/src/example.ts'],
};
function snapshot(overrides:Partial<WorkspaceRunInput>={}):WorkspaceRunInput{
  const value={...base,...overrides,dispatchDigest:''} as WorkspaceRunInput;
  value.promptHash=createHash('sha256').update(value.prompt).digest('hex');
  value.dispatchDigest=workspaceRunDigest(value);return value;
}

test('aceita somente snapshot com fingerprint íntegro',()=>{
  const input=snapshot();assert.equal(validateWorkspaceRunInput(input).dispatchDigest,input.dispatchDigest);
  assert.throws(()=>validateWorkspaceRunInput({...input,prompt:'prompt alterado'}),/Fingerprint/);
  assert.throws(()=>validateWorkspaceRunInput({...input,developmentFacetRevision:3}),/Fingerprint/);
  assert.throws(()=>validateWorkspaceRunInput({...input,developmentFacetHash:'f'.repeat(64)}),/Fingerprint/);
  assert.equal(validateWorkspaceRunInput(snapshot({agent:'workspace-orchestrator'})).agent,'workspace-orchestrator');
  assert.throws(()=>validateWorkspaceRunInput({...snapshot({agent:'workspace-orchestrator'}),agent:'outro-agente'}),/Fingerprint/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({agent:'INVALID AGENT'})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({developmentFacetRevision:undefined})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({writeScope:[]})),/contrato/);
});

test('alvo do repositório é explícito, DEV e protegido pelo fingerprint da execução',()=>{
  const repositoryTarget={componentId:'workspace' as const,projectEnvironmentId:'orbit',checkoutPath:'products/workspace',stage:'dev' as const,branch:'workspace-dev'};
  const input=snapshot({repositoryTarget});
  assert.deepEqual(validateWorkspaceRunInput(input).repositoryTarget,repositoryTarget);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({repositoryTarget:{...repositoryTarget,checkoutPath:'../../forge/app'}})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({repositoryTarget:{...repositoryTarget,checkoutPath:'products/forge'}})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({repositoryTarget:{...repositoryTarget,stage:'hom' as 'dev'}})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({repositoryTarget:{...repositoryTarget,projectEnvironmentId:'orbit-dev'}})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput({...input,repositoryTarget:{...repositoryTarget,branch:'workspace-hom'}}),/Fingerprint/);
});

test('o modelo selecionado compõe o fingerprint remoto e não aceita valores de opção',()=>{
  const input=snapshot({model:'gpt-6.2-codex'});
  assert.equal(validateWorkspaceRunInput(input).model,'gpt-6.2-codex');
  assert.throws(()=>validateWorkspaceRunInput({...input,model:'gpt-6.1-codex'}),/Fingerprint/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({model:'--dangerously-bypass-approvals-and-sandbox'})),/contrato/);
});

test('rejeita diretório absoluto e escopo de escrita reservado',()=>{
  assert.throws(()=>validateWorkspaceRunInput(snapshot({workingDirectory:'/tmp/workspace'})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({writeScope:['.env']})),/Escopo de escrita inválido/);
});

test('rejeita permissões não declaradas pelo contrato do executor',()=>{
  assert.throws(()=>validateWorkspaceRunInput(snapshot({permissions:['filesystem.read','process.execute','mail.send']})),/contrato/);
});

test('envio determinístico preserva o fingerprint e limita as capacidades a leituras locais',()=>{
  const input=snapshot({executor:'plugin',action:'execute',permissions:['filesystem.read'],integrations:[{plugin:'filesystem',action:'read',config:{path:'README.md'}}]});
  assert.deepEqual(validateWorkspaceRunInput(input),input);
  assert.throws(()=>validateWorkspaceRunInput({...input,integrations:[{plugin:'filesystem',action:'read',config:{path:'OTHER.md'}}]}),/Fingerprint/);
  for(const overrides of [
    {permissions:['filesystem.read','filesystem.write']},
    {executor:'codex' as const},
    {model:'some-model'},
    {integrations:[{plugin:'filesystem',action:'write',config:{path:'README.md'}}]},
    {integrations:[{plugin:'filesystem',action:'read',config:{path:'../README.md'}}]},
    {integrations:[{plugin:'filesystem',action:'read',config:{path:'/etc/passwd'}}]},
    {integrations:[{plugin:'filesystem',action:'read',connection_id:base.actorId,config:{path:'README.md'}}]},
  ])assert.throws(()=>validateWorkspaceRunInput(snapshot({...input,...overrides})),/Forge/);
});

test('permite ferramentas estruturadas remotas de leitura e rejeita execução de comandos ou permissões excedentes',()=>{
  const input=snapshot({executor:'plugin',action:'execute',permissions:['filesystem.read','process.execute'],integrations:[{plugin:'local-tools',action:'dependency-inventory',config:{path:'README.md'}}]});
  assert.deepEqual(validateWorkspaceRunInput(input),input);
  const preview=snapshot({...input,integrations:[{plugin:'local-tools',action:'dependency-inventory',config:{path:'src/legacy.ts',proposedLayer:'application'}}]});
  assert.deepEqual(validateWorkspaceRunInput(preview),preview);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({...input,integrations:[{plugin:'local-tools',action:'dependency-inventory',config:{path:'src/legacy.ts',proposedLayer:'arbitrary'}}]})));
  const model=snapshot({...input,integrations:[{plugin:'local-tools',action:'template-plan',config:{kind:'plugin',id:'modeled-task',model:'Data Doc/model.json'}}]});
  assert.deepEqual(validateWorkspaceRunInput(model),model);
  const coverage=snapshot({...input,integrations:[{plugin:'local-tools',action:'coverage-plan',config:{matrix:'Data Doc/matrix.json',classification:'Data Doc/strategy.json',scope:'main'}}]});
  assert.deepEqual(validateWorkspaceRunInput(coverage),coverage);
  const review=snapshot({...input,integrations:[{plugin:'local-tools',action:'knowledge-review-plan',config:{runtime:'all',limit:8}}]});
  assert.deepEqual(validateWorkspaceRunInput(review),review);
  const validation=snapshot({...input,integrations:[{plugin:'local-tools',action:'validation-plan',config:{path:['src/old.ts','src/new.ts']}}]});
  assert.deepEqual(validateWorkspaceRunInput(validation),validation);
  for(const overrides of [
    {integrations:[{plugin:'local-tools',action:'template-plan',config:{kind:'plugin',id:'modeled-task',model:'../model.json'}}]},
    {integrations:[{plugin:'local-tools',action:'template-plan',config:{kind:'product',id:'modeled-task',model:'model.json'}}]},
    {permissions:['filesystem.read']},
    {permissions:['filesystem.read','process.execute','filesystem.write']},
    {integrations:[{plugin:'local-tools',action:'validation-run',config:{path:'README.md'}}]},
    {integrations:[{plugin:'local-tools',action:'validation-plan',config:{path:['src/old.ts','../outside.ts']}}]},
    {integrations:[{plugin:'local-tools',action:'validation-plan',config:{path:['src/old.ts,other.ts']}}]},
    {integrations:[{plugin:'local-tools',action:'validation-plan',config:{path:Array.from({length:9},(_,i)=>`src/${i}.ts`)}}]},
    {integrations:[{plugin:'local-tools',action:'git-status',config:{args:['--help']}}]},
    {integrations:[{plugin:'local-tools',action:'coverage-plan',config:{matrix:'../a',classification:'b'}}]},
    {integrations:[{plugin:'local-tools',action:'coverage-plan',config:{matrix:'matrix.json',classification:'strategy.json',scope:'unknown'}}]},
    {integrations:[{plugin:'local-tools',action:'knowledge-review-plan',config:{runtime:'../private'}}]},
    {integrations:[{plugin:'local-tools',action:'knowledge-review-plan',config:{runtime:'all',limit:100}}]},
  ])assert.throws(()=>validateWorkspaceRunInput(snapshot({...input,...overrides})),/Forge/);
});

test('correlaciona contas verificadas sem trocar a identidade persistida de origem',async()=>{
  const source=base.actorId,target=base.sourceProjectId;
  const calls:{sql:string;args:unknown[]}[]=[];
  const db={one:async(sql:string,args:unknown[])=>{
    calls.push({sql,args});
    if(sql.startsWith('SELECT email'))return {email:'verified@example.test'};
    return args[0]==='verified@example.test'?{id:target}:null;
  }} as unknown as Db;
  assert.equal(await verifiedRunActorEmail(db,source),'verified@example.test');
  assert.equal(await resolveForgeRunActor(db,source,'verified@example.test'),target);
  assert.equal(await resolveForgeRunActor(db,source,undefined),source);
  await assert.rejects(resolveForgeRunActor(db,source,'other@example.test'),{status:403});
  await assert.rejects(resolveForgeRunActor(db,'bad-id','verified@example.test'),{status:403});
  assert.ok(calls.every(call=>call.sql.includes('email_verified=true')&&call.sql.includes('disabled=false')));
});

test('claim recupera interrompidos atomicamente e mantém elegibilidade da fila',async()=>{
  const queries:string[]=[];
  const client={query:async(sql:string)=>{queries.push(sql);return {rows:sql.includes("SET status='running'")?[{source_run_id:'queued'}]:[]}},release:()=>{}};
  const repository=new WorkspaceRunRepository({pool:{connect:async()=>client}} as unknown as Db);
  assert.equal((await repository.claim())?.source_run_id,'queued');
  await repository.claim();
  const recovery=queries.filter(sql=>sql.includes('WITH interrupted AS'));
  assert.equal(recovery.length,2);
  for(const sql of recovery){
    assert.match(sql,/status='running' AND \(heartbeat_at IS NULL OR heartbeat_at < now\(\)-interval '2 minutes'\)/);
    assert.match(sql,/SET status='failed',stage='failed'/);
    assert.match(sql,/INSERT INTO workspace_codex_run_logs/);
    assert.doesNotMatch(sql,/\b(?:output|input|context_manifest_id|worker_id)\s*=/);
    assert.doesNotMatch(sql,/DELETE|ownership.*(?:DELETE|UPDATE)/i);
  }
  assert.match(queries.find(sql=>sql.includes("SET status='running'"))!,/WHERE status='queued'/);
  assert.equal(queries.filter(sql=>sql==='COMMIT').length,2);
});


test('detail pagina eventos por cursor e preserva autorização',async()=>{
  const calls:unknown[][]=[];
  let logs=Array.from({length:500},(_,i)=>({id:String(i+11),stage:'running',message:'ok',created_at:''}));
  let authorized=true;
  const db={one:async(_sql:string,params:unknown[])=>{calls.push(params);return authorized?{source_run_id:'run',status:'running'}:null},query:async(_sql:string,params:unknown[])=>{calls.push(params);return logs}};
  const repository=new WorkspaceRunRepository(db as unknown as Db);
  const page=await repository.detail('actor','run','project','10');
  assert.equal(page?.logsCursor,'510');assert.equal(page?.logsHasMore,true);
  assert.deepEqual(calls, [['run','actor','project'],['run','10']]);
  logs=[];assert.equal((await repository.detail('actor','run','project','510'))?.logsCursor,'510');
  await assert.rejects(repository.detail('actor','run','project','-1'),/Cursor de eventos inválido/);
  authorized=false;assert.equal(await repository.detail('other','run','project','0'),null);
});

test('cancelamento remoto exige ator e projeto e solicita interrupção ao worker',async()=>{
  const calls:{sql:string;params:unknown[]}[]=[];
  const client={query:async(sql:string,params:unknown[]=[])=>{
    calls.push({sql,params});
    if(sql.startsWith('UPDATE workspace_codex_runs'))return {rows:params[1]===base.actorId&&params[2]==='forge-project'?[{source_run_id:base.sourceRunId,status:'running'}]:[]};
    return {rows:[]};
  },release:()=>{}};
  const repository=new WorkspaceRunRepository({pool:{connect:async()=>client},one:async()=>({cancel_requested:true})} as unknown as Db);
  assert.equal(await repository.cancel('other',base.sourceRunId,'forge-project'),null);
  assert.equal(await repository.cancel(base.actorId,base.sourceRunId,'other'),null);
  assert.equal((await repository.cancel(base.actorId,base.sourceRunId,'forge-project'))?.status,'running');
  const updates=calls.filter(call=>call.sql.startsWith('UPDATE workspace_codex_runs'));
  assert.equal(updates.length,3);
  for(const update of updates){assert.match(update.sql,/source_run_id=\$1 AND actor_id=\$2 AND forge_project_id=\$3/);assert.match(update.sql,/cancel_requested=true/)}
  const controller=new AbortController();await repository.heartbeat(base.sourceRunId,controller);assert.equal(controller.signal.aborted,true);
  assert.equal(calls.filter(call=>call.sql==='COMMIT').length,3);
});

test('cancelamento concorrente mantém autoridade e não reivindica trabalho local',async()=>{
  const calls:{sql:string;params:unknown[]}[]=[];
  const client={query:async(sql:string,params:unknown[]=[])=>{
    calls.push({sql,params});
    if(sql.startsWith('UPDATE workspace_codex_runs'))return {rows:params[1]===base.actorId&&params[2]==='forge-project'?[{source_run_id:base.sourceRunId,status:'running'}]:[]};
    return {rows:[]};
  },release:()=>{}};
  const repository=new WorkspaceRunRepository({pool:{connect:async()=>client}} as unknown as Db);
  const results=await Promise.all([
    repository.cancel(base.actorId,base.sourceRunId,'forge-project'),
    repository.cancel('another-actor',base.sourceRunId,'forge-project'),
    repository.cancel(base.actorId,base.sourceRunId,'another-project'),
  ]);
  assert.equal(results[0]?.status,'running');assert.equal(results[1],null);assert.equal(results[2],null);
  assert.equal(calls.filter(({sql})=>sql==='COMMIT').length,3);
  assert.ok(calls.every(({sql})=>!sql.includes('card_runs')&&!sql.includes("SET status='running'")));
  const update=calls.find(({sql})=>sql.startsWith('UPDATE workspace_codex_runs'))!.sql;
  assert.match(update,/status=CASE WHEN status='queued' THEN 'cancelled' ELSE status END/);
  assert.match(update,/source_run_id=\$1 AND actor_id=\$2 AND forge_project_id=\$3/);
});

test('cancelamento e conclusão concorrentes preservam autoridade e estados terminais no PostgreSQL',async t=>{
  if(!process.env.DATABASE_URL){t.skip('DATABASE_URL necessário para schema temporário');return}
  const {Pool}=await import('pg');const {randomUUID}=await import('node:crypto');
  const schema='remote_run_test_'+randomUUID().replaceAll('-','');
  const admin=new Pool({connectionString:process.env.DATABASE_URL});let pool:InstanceType<typeof Pool>|undefined;
  try{
    await admin.query(`CREATE SCHEMA ${schema}`);
    pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`});
    await pool.query(`CREATE TABLE workspace_codex_runs(source_run_id uuid PRIMARY KEY, actor_id uuid NOT NULL, forge_project_id uuid NOT NULL, source_card_id uuid NOT NULL, card_revision integer NOT NULL, status text NOT NULL, stage text NOT NULL, worker_id text, cancel_requested boolean NOT NULL DEFAULT false, heartbeat_at timestamptz, started_at timestamptz, finished_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), output jsonb, error text)`);
    await pool.query('CREATE TABLE workspace_codex_run_logs(source_run_id uuid,stage text,message text)');
    const db={pool,one:async(sql:string,params:unknown[])=>{const result=await pool!.query(sql,params);return result.rows[0]}} as unknown as Db;
    const repository=new WorkspaceRunRepository(db);const project=randomUUID(),otherProject=randomUUID();
    const insert=async(id:string,status:string,worker:string|null)=>pool!.query('INSERT INTO workspace_codex_runs(source_run_id,actor_id,forge_project_id,source_card_id,card_revision,status,stage,worker_id,heartbeat_at) VALUES($1,$2,$3,$4,$5,$6,$6,$7,now())',[id,base.actorId,project,base.sourceCardId,base.cardRevision,status,worker]);
    const running=randomUUID();await insert(running,'running',repository.workerId);
    assert.equal(await repository.cancel(randomUUID(),running,project),null);
    assert.equal(await repository.cancel(base.actorId,running,otherProject),null);
    await repository.cancel(base.actorId,running,project);
    await repository.finish(running,'success',{summary:'synthetic',outputs:[]});
    const row=(await pool.query('SELECT status,source_card_id,card_revision FROM workspace_codex_runs WHERE source_run_id=$1',[running])).rows[0];
    assert.equal(row.status,'cancelled');assert.equal(row.source_card_id,base.sourceCardId);assert.equal(row.card_revision,base.cardRevision);
    await repository.finish(running,'success');assert.equal((await pool.query('SELECT status FROM workspace_codex_runs WHERE source_run_id=$1',[running])).rows[0].status,'cancelled');
    const completed=randomUUID();await insert(completed,'running',repository.workerId);
    await repository.finish(completed,'success');
    await repository.cancel(base.actorId,completed,project);
    assert.equal((await pool.query('SELECT status FROM workspace_codex_runs WHERE source_run_id=$1',[completed])).rows[0].status,'success');
    const queued=randomUUID();await insert(queued,'queued',null);
    const [cancelled,claimed]=await Promise.all([repository.cancel(base.actorId,queued,project),repository.claim()]);
    assert.ok(cancelled);const final=(await pool.query('SELECT status,cancel_requested,worker_id FROM workspace_codex_runs WHERE source_run_id=$1',[queued])).rows[0];
    assert.equal(final.cancel_requested,true);
    if(claimed){assert.equal(claimed.source_run_id,queued);assert.equal(final.status,'running');await repository.finish(queued,'success');assert.equal((await pool.query('SELECT status FROM workspace_codex_runs WHERE source_run_id=$1',[queued])).rows[0].status,'cancelled')}
    else assert.equal(final.status,'cancelled');
    assert.equal(await repository.claim(),undefined);
    assert.equal((await pool.query("SELECT count(*)::int n FROM workspace_codex_runs WHERE status='running'")).rows[0].n,0);
  }finally{await pool?.end();try{await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)}finally{await admin.end()}}
});


test('remote compiled delivery and project check policy digests are bound to the dispatch',()=>{
  const input=snapshot({contextDeliveryHash:'d'.repeat(64),projectChecksHash:'e'.repeat(64)});
  assert.deepEqual(validateWorkspaceRunInput(input),input);
  assert.throws(()=>validateWorkspaceRunInput({...input,contextDeliveryHash:'f'.repeat(64)}),/Fingerprint/);
  assert.throws(()=>validateWorkspaceRunInput({...input,projectChecksHash:'f'.repeat(64)}),/Fingerprint/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({contextDeliveryHash:'invalid'})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({executor:'plugin',action:'execute',permissions:['filesystem.read'],integrations:[{plugin:'filesystem',action:'read',config:{path:'README.md'}}],contextDeliveryHash:'d'.repeat(64)})),/contrato/);
});
