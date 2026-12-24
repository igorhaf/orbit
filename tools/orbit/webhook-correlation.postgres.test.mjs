import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {randomUUID,randomInt} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,realpathSync,rmSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../..',import.meta.url));
const app=resolve(root,'forge/app'),req=createRequire(join(app,'package.json'));
process.env.TSX_TSCONFIG_PATH=join(app,'apps/api/tsconfig.json');
req('tsx/cjs/api').register();
const {Pool}=req('pg');
const {PostgresWebhookStore}=req(join(app,'apps/api/src/infrastructure/webhook-store.ts'));
const {IntegrationObservationCollector}=req(join(app,'apps/api/src/integration-observation-collector.ts'));
const {beginIntegrationObservation}=req(join(app,'apps/api/src/plugins/integration-observation.ts'));

test('isolated PostgreSQL correlates webhook claims and rejects stale callbacks and duplicate receipts', {timeout:60000}, async()=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-webhook-correlation-'));
  const data=join(dir,'db'),socket=join(dir,'socket'),port=randomInt(20000,60000);
  mkdirSync(socket);
  const bin=process.env.ORBIT_TEST_PG16_BIN||execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
  const pg=(name,args)=>execFileSync(join(bin,name),args,{cwd:dir,env:{PATH:'/usr/bin:/bin',HOME:dir,LC_ALL:'C',TZ:'UTC'},encoding:'utf8',timeout:30000,stdio:'pipe'});
  let pool,started=false;
  try{
    pg('initdb',['-D',data,'-U','fixture','-A','trust','--encoding=UTF8','--locale=C','--no-instructions','--no-sync']);
    pg('pg_ctl',['-D',data,'-l',join(dir,'server.log'),'-w','-t','20','-o',`-k ${socket} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700 -c fsync=off`,'start']);
    started=true;
    pool=new Pool({host:socket,port,user:'fixture',database:'postgres',max:2,connectionTimeoutMillis:3000});
    const db={query:async(sql,args=[])=> (await pool.query(sql,args)).rows,one:async(sql,args=[])=> (await pool.query(sql,args)).rows[0]??null};
    const server=await db.one("SELECT current_setting('data_directory') AS dir,inet_server_addr() AS inet");
    assert.equal(realpathSync(server.dir),realpathSync(data));assert.equal(server.inet,null);
    await db.query('CREATE TABLE workspaces(id uuid PRIMARY KEY); CREATE TABLE users(id uuid PRIMARY KEY)');
    for(const migration of ['146_orbit_webhooks.sql','147_plugin_webhook_events.sql','214_webhook_event_version.sql'])await db.query(readFileSync(join(app,'apps/api/sql/migrations',migration),'utf8'));
    const dirSql=join(root,'packages/orbit-observability/sql/migrations');
    const transportMigrations=readdirSync(dirSql).filter(name=>/^(331|332|333|338|339|340|341|342)_/.test(name)).sort();
    for(const migration of transportMigrations)await db.query(readFileSync(join(dirSql,migration),'utf8'));
    const legacy=randomUUID();
    await db.query("INSERT INTO integration_transport_observations(id,component,method,attempt,observed_at,duration_ms,failed) VALUES($1,'webhooks','POST',1,now(),1,false)",[legacy]);
    await db.query(readFileSync(join(dirSql,'343_webhook_operation_correlation.sql'),'utf8'));
    assert.equal((await db.one('SELECT operation_id FROM integration_transport_observations WHERE id=$1',[legacy])).operation_id,null);
    // A 343 database still accepts transport events during the rolling upgrade.
    const {integrationTransportEventsSql}=req(join(app,'apps/api/src/product-observability-contract.ts'));
    const events=(product='forge')=>db.query(
      ('SELECT * FROM ('+integrationTransportEventsSql(product)+') AS receipts(id,component,phase,status,card_id,run_id)').replaceAll('$6','$1'),[1]);
    const gateway=new IntegrationObservationCollector(db);
    const a=randomUUID(),b=randomUUID();
    const receipt=(runId,component='forge_gateway')=>({id:randomUUID(),component,method:'POST',attempt:1,runId,observedAt:new Date().toISOString(),durationMs:1,statusCode:200,requestBytes:1,responseBytes:1,failed:false});
    gateway.record(receipt(a));
    await gateway.flush();
    assert.equal((await events())[0].run_id,null);
    await gateway.onModuleDestroy();
    await db.query(readFileSync(join(dirSql,'344_gateway_run_correlation.sql'),'utf8'));
    const workspace=randomUUID(),sub=randomUUID(),event=randomUUID(),delivery=randomUUID();
    await db.query('INSERT INTO workspaces VALUES($1)',[workspace]);
    await db.query("INSERT INTO webhook_subscriptions(id,workspace_id,endpoint,event_types,secret_ciphertext) VALUES($1,$2,'https://fixture.invalid',ARRAY['record.created'],'synthetic')",[sub,workspace]);
    await db.query("INSERT INTO webhook_events(id,workspace_id,record_id,plugin_id,kind,state,revision,event_type) VALUES($1,$2,$3,'fixture','item','ready',1,'record.created')",[event,workspace,randomUUID()]);
    await db.query('INSERT INTO webhook_deliveries(id,subscription_id,event_id) VALUES($1,$2,$3)',[delivery,sub,event]);
    const store=new PostgresWebhookStore(db),collector=new IntegrationObservationCollector(db);
    const [first]=await store.claim();assert.equal(first.id,delivery);assert.equal(first.attempt_count,1);
    const finishFirst=beginIntegrationObservation(collector.record,'webhooks','POST',2,first.attempt_count,first.id);
    await db.query("UPDATE webhook_deliveries SET updated_at=now()-interval '2 minutes' WHERE id=$1",[delivery]);
    const [second]=await store.claim();assert.equal(second.id,delivery);assert.equal(second.attempt_count,2);
    const finishSecond=beginIntegrationObservation(collector.record,'webhooks','POST',2,second.attempt_count,second.id);
    await store.delivered(first.id,first.attempt_count);
    assert.equal((await db.one('SELECT status FROM webhook_deliveries WHERE id=$1',[delivery])).status,'sending');
    finishSecond(202,0,false);await store.delivered(second.id,second.attempt_count);
    finishFirst(null,null,true);await store.failed(first.id,first.attempt_count,'pending',15,'TIMEOUT');
    assert.equal((await db.one('SELECT status FROM webhook_deliveries WHERE id=$1',[delivery])).status,'delivered');
    beginIntegrationObservation(collector.record,'webhooks','POST',2,second.attempt_count,second.id)(202,0,false);
    await collector.flush();
    const rows=await db.query('SELECT attempt,failed FROM integration_transport_observations WHERE operation_id=$1 ORDER BY attempt',[delivery]);
    assert.deepEqual(rows,[{attempt:1,failed:true},{attempt:2,failed:false}]);
    assert.equal((await db.one('SELECT count(*)::int AS count FROM integration_transport_observations')).count,4);
    const {callForgeRunGateway,callWorkspaceGateway}=req(join(app,'apps/api/src/execution/forge-run-service-client.ts'));
    const {WorkspaceRunRepository}=req(join(app,'apps/api/src/execution/workspace-run-repository.ts'));
    const worker=new WorkspaceRunRepository({pool,one:db.one});
    const actor=randomUUID(),project=randomUUID();
    await db.query(`CREATE TABLE workspace_codex_runs(source_run_id uuid PRIMARY KEY,actor_id uuid,forge_project_id uuid,
      status text,stage text,worker_id text,cancel_requested boolean DEFAULT false,created_at timestamptz DEFAULT now(),
      heartbeat_at timestamptz,started_at timestamptz,finished_at timestamptz,output jsonb,error text)`);
    await db.query('CREATE TABLE workspace_codex_run_logs(source_run_id uuid,stage text,message text)');
    const claim=async id=>{
      await db.query("INSERT INTO workspace_codex_runs(source_run_id,actor_id,forge_project_id,status) VALUES($1,$2,$3,'queued')",[id,actor,project]);
      return worker.claim();
    };
    const original=globalThis.fetch,keys=['ORBIT_FORGE_CODEX_SECRET','ORBIT_FORGE_CODEX_ORIGIN','ORBIT_WORKSPACE_CODEX_ORIGIN'];
    const saved=keys.map(key=>process.env[key]);
    const receipts=[],ids=[];
    try{
      process.env.ORBIT_FORGE_CODEX_SECRET=randomUUID();
      process.env.ORBIT_FORGE_CODEX_ORIGIN=process.env.ORBIT_WORKSPACE_CODEX_ORIGIN='https://fixture.invalid';
      let release;
      const pending=new Promise(resolve=>{release=resolve});
      globalThis.fetch=async request=>{
        ids.push(request.headers.get('x-orbit-request-id'));
        const {operation}=await request.json();
        if(operation==='run_enqueue')await pending;
        return new Response('{}',{status:operation==='record_delivery'?409:200});
      };
      const record=event=>receipts.push(event);
      const firstRun=await claim(a),secondRun=await claim(b);
      const queued=callForgeRunGateway({operation:'run_enqueue',run:{sourceRunId:a}},record,a);
      await assert.rejects(callWorkspaceGateway({operation:'record_delivery',sourceRunId:secondRun.source_run_id},8000,record,secondRun.source_run_id),error=>error.status===409);
      await worker.finish(b,'failed');
      await worker.cancel(actor,a,project);
      await callForgeRunGateway({operation:'run_cancel',sourceRunId:firstRun.source_run_id},record,a);
      await worker.finish(a,'success');
      release();
      await queued;
      await worker.finish(a,'failed');
      assert.deepEqual(await db.query("SELECT source_run_id,status FROM workspace_codex_runs ORDER BY status"),[
        {source_run_id:a,status:'cancelled'},{source_run_id:b,status:'failed'}]);
      assert.deepEqual(receipts.map(item=>item.id),[ids[1],ids[2],ids[0]]);
      assert.deepEqual(receipts.map(item=>item.runId),[b,a,a]);
      assert.doesNotMatch(JSON.stringify(receipts),/fixture.invalid|sourceRunId|signature/);
      await callForgeRunGateway({operation:'run_read',sourceRunId:b},record);
      assert.equal(receipts.pop().runId,undefined);
      globalThis.fetch=async()=>{throw new Error('synthetic offline')};
      await assert.rejects(callForgeRunGateway({operation:'run_read'},record,b),error=>error.status===503);
      assert.equal(receipts[3].failed,true);
      assert.equal(receipts[3].statusCode,null);
    }finally{
      globalThis.fetch=original;
      keys.forEach((key,i)=>{if(saved[i]===undefined)delete process.env[key];else process.env[key]=saved[i]});
    }
    const [callback,cancel,enqueue,offline]=receipts;
    for(const item of [callback,cancel,enqueue,enqueue,offline,receipt(a,'webhooks'),receipt('invalid')])collector.record(item);
    await collector.flush();
    collector.record(callback);
    await collector.flush();
    const projected=await events();
    assert.equal(projected.length,9);
    assert.equal(projected.filter(row=>row.component==='integration_collector').length,1);
    assert.equal(projected.filter(row=>row.run_id===a).length,2);
    assert.equal(projected.filter(row=>row.run_id===b).length,2);
    assert.ok(projected.filter(row=>row.run_id===b).every(row=>row.status==='failed'));
    for(const product of ['forge','workspace']){
      const linked=(await events(product)).filter(row=>row.run_id);
      assert.deepEqual(linked.map(row=>row.id).sort(),receipts.map(event=>product+'_integration_transport:'+event.id).sort());
    }
    assert.equal(projected.filter(row=>row.run_id===null).length,5);
    await collector.onModuleDestroy();
  }finally{
    await pool?.end();
    if(started)pg('pg_ctl',['-D',data,'-m','fast','-w','stop']);
    rmSync(dir,{recursive:true,force:true});
  }
});
