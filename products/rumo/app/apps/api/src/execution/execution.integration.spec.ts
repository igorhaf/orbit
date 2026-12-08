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
import {callForgeRunGateway} from './forge-run-service-client';

test('gateway assina as operações remotas mesmo com transporte simulado',async()=>{
  const keys=['ORBIT_FORGE_CODEX_SECRET','ORBIT_FORGE_CODEX_ORIGIN','ORBIT_ENV','ORBIT_FORGE_CODEX_LOOPBACK_HTTP'] as const;
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));const originalFetch=globalThis.fetch;
  const secret='synthetic-gateway-secret-for-testing-only';const operations:string[]=[];
  try{
    process.env.ORBIT_FORGE_CODEX_SECRET=secret;process.env.ORBIT_FORGE_CODEX_ORIGIN='http://127.0.0.1:12345';process.env.ORBIT_ENV='development';process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP='1';
    globalThis.fetch=async input=>{
      assert.ok(input instanceof Request);const body=await input.text(),headers=input.headers,url=new URL(input.url);
      const digest=createHash('sha256').update(body).digest('hex');
      const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',url.pathname,headers.get('x-orbit-audience'),headers.get('x-orbit-expires'),headers.get('x-orbit-nonce'),headers.get('x-orbit-request-id'),digest].join('\n')).digest('hex');
      assert.equal(headers.get('x-orbit-signature'),signature);assert.equal(headers.get('x-orbit-audience'),'orbit-forge-codex');
      operations.push((JSON.parse(body) as {operation:string}).operation);
      return new Response(JSON.stringify({id:'synthetic',status:'cancelled'}),{status:200,headers:{'content-type':'application/json'}});
    };
    await callForgeRunGateway({operation:'run_enqueue',actorId:'synthetic'});await callForgeRunGateway({operation:'run_cancel',sourceRunId:'synthetic'});
    assert.deepEqual(operations,['run_enqueue','run_cancel']);
  }finally{globalThis.fetch=originalFetch;for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}}
});

async function cleanSyntheticProjectRoots(roots:string[]){
  const markerRoot=`/tmp/orbit-write-coordination-${process.getuid?.()}`;const marked:{dev:number;ino:number}[]=[];
  try{for(const file of await readdir(markerRoot)){if(!file.endsWith('.json'))continue;const marker=JSON.parse(await readFile(join(markerRoot,file),'utf8'));if(!Array.isArray(marker.roots))return;for(const root of marker.roots)if(root&&typeof root.dev==='number'&&typeof root.ino==='number')marked.push({dev:root.dev,ino:root.ino});}}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')return;}
  for(const root of roots){try{const identity=await stat(root);if(!marked.some(value=>value.dev===identity.dev&&value.ino===identity.ino))await rm(root,{recursive:true,force:true});}catch{/* Keep cleanup best-effort when a synthetic root is already gone. */}}
}

test('executable cards preserve normal cards and persist audited runs',async t=>{
  if(!canExecuteCodeLocally(orbitContextRuntime)){t.skip(`Local code execution is restricted in ${orbitContextRuntime}; Workspace dispatches development runs to Forge.`);return;}
  const db=new Db(),schema='execution_test_'+randomUUID().replaceAll('-',''),root=await mkdtemp(join('/dev/shm',`orbit-execution-test-${orbitContextRuntime}-${process.pid}-${randomUUID()}-`)),roots=[root];let projectRoot=root;
  await db.query(`CREATE SCHEMA ${schema}`);await db.pool.end();db.pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema},public`});
  const features=new FeaturesService(db),projects=new ProjectRegistry(db),plugins=new PluginRegistry(),service=new CardExecutionService(db,features,projects,new OrbitEvents(),plugins);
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
    service.onModuleInit();
    const config={...emptyConfig(),enabled:true,project_id:project,agent:'developer',executor:'fixture',action:'analyze',permissions:['filesystem.read'],context:{files:['selected.txt']},integrations:[{plugin:'filesystem',action:'read',config:{path:'selected.txt'}}]};
    await t.test('normal card needs no execution configuration',async()=>{const data=await service.details(card,user);assert.equal(data.execution.enabled,false);assert.equal(data.result.status,'idle');assert.deepEqual(data.runs,[]);await assert.rejects(()=>service.enqueue(card,user,{}));assert.equal((await db.one('SELECT title FROM cards WHERE id=$1',[card]))?.title,'Card')});
    await t.test('permissions and paths are validated before persistence',async()=>{
      await assert.rejects(()=>service.save(card,user,{...config,permissions:['filesystem.write']}));
      await assert.rejects(()=>service.save(card,user,{...config,context:{files:['/etc/passwd']}}));
      await assert.rejects(()=>service.save(card,user,{...config,integrations:[{plugin:'filesystem',action:'read',config:{token:'secret'}}]}));
      await assert.rejects(()=>service.save(card,user,{...config,executor:'unknown'}));
      await service.save(card,user,config);
    });
    await t.test('concurrent clicks create one active run and identical keys are idempotent',async()=>{
      const results=await Promise.allSettled([service.enqueue(card,user,{request_key:'one'}),service.enqueue(card,user,{request_key:'two'})]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
      const run=(await db.one("SELECT id,request_key FROM card_runs WHERE status='queued'"))!;
      assert.equal((await service.enqueue(card,user,{request_key:run.request_key})).id,run.id);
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
      const run=await service.enqueue(card,user,{});await service.tick();const detail=await service.runDetail(run.id,user);
      assert.equal(detail.status,'success');assert.equal(detail.outputs.length,1);assert.equal(detail.outputs[0].value.cardId,card);assert.equal(detail.outputs[0].value.userId,user);
      assert.equal((detail as unknown as {metadata:{outputCount:number}}).metadata.outputCount,1);
    });
    await t.test('failures preserve history, error and stage',async()=>{await service.save(card,user,{...config,action:'fail'});const run=await service.enqueue(card,user,{});await service.tick();const data=await service.runDetail(run.id,user);assert.equal(data.status,'failed');assert.equal(data.stage,'executor');assert.match(String((data as unknown as {error:string}).error),/Expected executor failure/);assert.equal((await service.details(card,user)).runs.length,3)});
    await t.test('queued and running cancellation persist terminal state',async()=>{
      await service.save(card,user,config);const queued=await service.enqueue(card,user,{});await service.cancel(queued.id,user);assert.equal((await service.runDetail(queued.id,user)).status,'cancelled');
      await service.save(card,user,{...config,action:'wait'});const running=await service.enqueue(card,user,{}),task=service.tick();
      for(let i=0;i<100;i++){if((await db.one('SELECT stage FROM card_runs WHERE id=$1',[running.id]))?.stage==='executor')break;await new Promise(r=>setTimeout(r,10))}
      await service.cancel(running.id,user);await task;assert.equal((await service.runDetail(running.id,user)).status,'cancelled');
    });
    await t.test('unattributed custom executor changes quarantine the project without destructive rollback',async()=>{
      await service.save(card,user,{...config,action:'tamper',context:{files:['selected.txt'],write_scope:[]},integrations:[]});
      const run=await service.enqueue(card,user,{});await service.tick();const detail=await service.runDetail(run.id,user);
      assert.equal(detail.status,'failed');assert.match(String((detail as unknown as {error:string}).error),/Conflito de autoria|Proteção de escrita/);
      assert.equal(await readFile(join(root,'selected.txt'),'utf8'),'unauthorized');
    });
    await t.test('failed mandatory verification fails closed without unattributed rollback',async()=>{
      projectRoot=await mkdtemp(join('/dev/shm',`orbit-execution-test-verification-${orbitContextRuntime}-${process.pid}-${randomUUID()}-`));roots.push(projectRoot);
      await writeFile(join(projectRoot,'selected.txt'),'Project content');
      await writeFile(join(projectRoot,'orbit.yaml'),'default_executor: fixture\npermissions: [filesystem.read, filesystem.write, process.execute]\npost_execution_checks:\n  - [node, -e, "process.exit(1)"]\n');
      await db.query('UPDATE ai_projects SET local_path=$1 WHERE id=$2',[projectRoot,project]);
      await service.save(card,user,{...config,agent:null,action:'tamper',permissions:['filesystem.read','filesystem.write','process.execute'],context:{write_scope:['selected.txt']},integrations:[]});
      const run=await service.enqueue(card,user,{});await service.tick();const detail=await service.runDetail(run.id,user);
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
  const service=new CardExecutionService(db,new FeaturesService(db),new ProjectRegistry(db),new OrbitEvents(),plugins);
  let remoteStatus='running',failure=false,enqueueCalls=0;const operations:string[]=[];let localCalls=0;
  try{
    await db.query(`CREATE SCHEMA ${schema}`);created=true;await db.pool.end();db.pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema},public`});
    await db.query(await readFile(resolve(__dirname,'../../sql/schema.sql'),'utf8'));await db.query(await readFile(resolve(__dirname,'../../sql/pre-022-compat.sql'),'utf8'));await migrateVersions(db.pool);
    const user=(await db.one("INSERT INTO users(name,email,password_hash) VALUES('Test',$1,'test') RETURNING id",[randomUUID()+'@example.invalid']))!.id;
    const board=await createBoardFixture(db,'Test',user);await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,user]);
    const list=(await db.one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]))!.id;
    const card=(await db.one("INSERT INTO cards(list_id,title,description) VALUES($1,'Card','Description') RETURNING id",[list]))!.id;
    const project=(await db.one("INSERT INTO ai_projects(owner_id,name,local_path) VALUES($1,'Project',$2) RETURNING id",[user,root]))!.id;
    await writeFile(join(root,'orbit.yaml'),'default_executor: codex\npermissions: [filesystem.read, process.execute]\n');
    process.env.ORBIT_FORGE_CODEX_SECRET=secret;process.env.ORBIT_FORGE_CODEX_ORIGIN='http://127.0.0.1:12345';process.env.ORBIT_ENV='development';process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP='1';
    globalThis.fetch=async input=>{
      assert.ok(input instanceof Request);const body=await input.text(),headers=input.headers,url=new URL(input.url);
      const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',url.pathname,headers.get('x-orbit-audience'),headers.get('x-orbit-expires'),headers.get('x-orbit-nonce'),headers.get('x-orbit-request-id'),createHash('sha256').update(body).digest('hex')].join('\n')).digest('hex');
      assert.equal(headers.get('x-orbit-signature'),signature);const payload=JSON.parse(body);operations.push(payload.operation);
      if(payload.operation==='run_enqueue'){enqueueCalls++;if(failure)return new Response('{}',{status:503});return Response.json({id:payload.run.sourceRunId,status:'queued'})}
      if(payload.operation==='run_cancel'){remoteStatus='cancelled';return Response.json({id:payload.sourceRunId})}
      return Response.json({id:payload.sourceRunId,status:remoteStatus,stage:remoteStatus,logs:Number(payload.afterLogId)===0?[{id:'1',stage:'executor',message:'synthetic event'}]:[]});
    };
    const executor=service.executors.get('codex');executor.execute=async()=>{localCalls++;throw new Error('executor local não deve ser chamado')};
    await service.save(card,user,{...emptyConfig(),enabled:true,project_id:project,executor:'codex',action:'analyze',permissions:['filesystem.read','process.execute']});
    const run=await service.enqueue(card,user,{request_key:'accepted'});assert.equal((await service.enqueue(card,user,{request_key:'accepted'})).id,run.id);assert.equal(enqueueCalls,1);
    await service.tick();assert.equal(localCalls,0);
    const detail=await service.runDetail(run.id,user);assert.equal(detail.status,'running');assert.equal(detail.logs.filter(log=>log.message==='synthetic event').length,1);
    await service.runDetail(run.id,user);assert.equal((await db.one('SELECT count(*)::int n FROM card_run_logs WHERE run_id=$1 AND message=$2',[run.id,'synthetic event']))?.n,1);
    await service.cancel(run.id,user);assert.equal((await service.runDetail(run.id,user)).status,'cancelled');assert.ok(operations.includes('run_cancel'));
    failure=true;await assert.rejects(service.enqueue(card,user,{request_key:'failed'}));
    const failed=await db.one("SELECT status,stage FROM card_runs WHERE card_id=$1 AND request_key='failed'",[card]);assert.equal(failed?.status,'failed');assert.equal(failed?.stage,'dispatch');assert.equal(localCalls,0);
  }finally{
    globalThis.fetch=originalFetch;for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key]}
    service.onModuleDestroy();try{if(created)await db.query(`DROP SCHEMA ${schema} CASCADE`)}finally{await db.onModuleDestroy();await rm(root,{recursive:true,force:true})}
  }
});
