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
const {IntegrationObservationCollector}=req(join(app,'apps/api/src/integration-observation-collector.ts'));
const {IntegrationLossJournal}=req(join(app,'apps/api/src/integration-loss-journal.ts'));

test('R17: bounded losses, fallback, ambiguous commits and recovery', {timeout:60000}, async()=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-p11-'));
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

    const migrations=join(root,'packages/orbit-observability/sql/migrations');
    for(const name of readdirSync(migrations).filter(n=>/^(331|332|333|338|339|340|341|342|343|344)_/.test(n)).sort()){
      await db.query(readFileSync(join(migrations,name),'utf8'));
    }
    const {integrationTransportEventsSql,integrationTransportWindowCtes,normalizeIntegrationCounters}=
      req(join(app,'apps/api/src/product-observability-contract.ts'));
    const readLosses=async()=>{
      const sql=`WITH filtered(id,component,phase,status,card_id,run_id,project_id,card_revision,agent,model,effort,observed_at,duration_ms,attempt,exit_code,step_id,product)
        AS (${integrationTransportEventsSql('forge')}), ${integrationTransportWindowCtes()}
        SELECT counters FROM integration_buckets WHERE component='integration_collector'`;
      return db.query(sql.replaceAll('$6','$1'),[24]);
    };
    assert.deepEqual(await readLosses(),[]);
    const marker='fixture-private-P11';
    const receipt=()=>({id:randomUUID(),component:'trello',method:'GET',attempt:1,
      observedAt:new Date().toISOString(),durationMs:1,statusCode:200,requestBytes:0,responseBytes:2,failed:false,secret:marker});
    const totals=()=>db.one(`SELECT count(*)::int reports, sum(overload_count)::int overload,
      sum(invalid_count)::int invalid, sum(unconfirmed_count)::int uncertain FROM integration_observation_losses`);
    const path=join(dir,'loss.sqlite');
    let diskDown=false,dbDown=false,loseAck=false;
    const journal=new IntegrationLossJournal(path);
    const append=journal.append.bind(journal);
    journal.append=report=>{
      if(diskDown)throw Error('synthetic write failure');
      append(report);
    };
    const storage={query:async(sql,args=[])=>{
      assert.ok(!JSON.stringify(args).includes(marker),'unexpected private content');
      if(dbDown)throw Error('synthetic database failure');
      const rows=await db.query(sql,args);
      if(loseAck && sql.startsWith('INSERT INTO integration_observation_losses')){
        loseAck=false;
        throw Error('synthetic response lost after commit');
      }
      return rows;
    }};
    const collector=new IntegrationObservationCollector(storage,journal);
    // A failed journal write still allows direct PostgreSQL confirmation.
    diskDown=true;
    collector.record({...receipt(),component:'invalid'});
    await collector.flush();
    assert.deepEqual(await totals(),{reports:1,overload:0,invalid:1,uncertain:0});
    // Both stores reject writes. Only the process can still account for these losses.
    dbDown=true;
    for(let i=0;i<2048;i++)collector.record(receipt());
    assert.deepEqual(collector.stats(),{queued:1024,dropped:1025});
    const active=collector.flush();
    assert.equal(collector.flush(),active);
    await active;
    assert.deepEqual(collector.stats(),{queued:896,dropped:1153});
    assert.equal((await totals()).reports,1);
    assert.equal(journal.pending(128).length,0);
    // Recover the journal first and checkpoint both the original and later counts.
    diskDown=false;
    await collector.flush();
    const pending=journal.pending(128);
    assert.equal(pending.reduce((n,r)=>n+r.overload,0),1024);
    assert.equal(pending.reduce((n,r)=>n+r.unconfirmed,0),256);
    for(const row of pending)assert.deepEqual(Object.keys(row).sort(),['id','invalid','observedAt','overload','shutdown','unconfirmed']);
    assert.ok(!JSON.stringify(pending).includes(marker));
    // Commit the reports but withhold the acknowledgement. Reopen the real SQLite outbox.
    dbDown=false;
    loseAck=true;
    await collector.flush();
    assert.deepEqual(await totals(),{reports:3,overload:1024,invalid:1,uncertain:256});
    assert.equal(journal.pending(128).length,2);
    journal.close();
    const reopened=new IntegrationLossJournal(path);
    const resumed=new IntegrationObservationCollector(storage,reopened);
    await resumed.flush();
    assert.deepEqual(await totals(),{reports:3,overload:1024,invalid:1,uncertain:256});
    assert.equal(reopened.pending(128).length,0);
    const buckets=await readLosses();
    const normalized=buckets.map(({counters})=>normalizeIntegrationCounters(counters,counters.collectorUnconfirmedWrites.known,'integration_collector'));
    assert.ok(normalized.every(Boolean));
    assert.equal(normalized.reduce((sum,row)=>sum+row.collectorUnconfirmedWrites.sum,0),256);
    assert.equal(normalized.reduce((sum,row)=>sum+row.collectorOverloadLosses.sum,0),1024);
    assert.equal(normalized.reduce((sum,row)=>sum+row.collectorInvalidReceipts.sum,0),1);
    await resumed.onModuleDestroy();
    await collector.onModuleDestroy();
    assert.deepEqual(collector.stats(),{queued:0,dropped:1281});
    assert.equal((await db.one('SELECT count(*)::int n FROM integration_transport_observations')).n,768);
    assert.deepEqual((await db.query('SELECT id FROM integration_observation_losses WHERE invalid_count=0 ORDER BY id')).map(r=>r.id),pending.map(r=>r.id).sort());
    // A crash before either store confirms leaves no durable counter. Missing is unknown.
    const isolated=new IntegrationLossJournal(join(dir,'gap.sqlite'));
    isolated.append=()=>{throw Error('synthetic disk failure')};
    const volatile=new IntegrationObservationCollector({query:async()=>{throw Error('synthetic outage')}},isolated);
    volatile.record(receipt());
    await volatile.onModuleDestroy();
    assert.equal(volatile.stats().dropped,1);
    const after=new IntegrationLossJournal(join(dir,'gap.sqlite'));
    const recovered=after.pending(128);
    assert.equal(recovered.length,0);
    const gapCount=recovered.length ? recovered.reduce((sum,row)=>sum+row.unconfirmed,0) : null;
    assert.equal(gapCount,null);
    after.close();
    assert.equal((await totals()).reports,3);
    // Failure of SQLite after PostgreSQL confirmation also leaves a replayable ID.
    const ackJournal=new IntegrationLossJournal(join(dir,'ack.sqlite'));
    const acknowledge=ackJournal.acknowledge.bind(ackJournal);
    ackJournal.acknowledge=()=>{throw Error('synthetic local acknowledgement failure')};
    const retry=new IntegrationObservationCollector(storage,ackJournal);
    retry.record({...receipt(),component:'invalid'});
    await retry.flush();
    assert.equal(ackJournal.pending(128).length,1);
    ackJournal.acknowledge=acknowledge;
    await retry.flush();
    assert.equal(ackJournal.pending(128).length,0);
    await retry.onModuleDestroy();
    assert.deepEqual(await totals(),{reports:4,overload:1024,invalid:2,uncertain:256});
    // A directory in place of the journal file is an actual local open error.
    const badPath=join(dir,'unwritable');
    mkdirSync(badPath);
    const fallback=new IntegrationObservationCollector(storage,new IntegrationLossJournal(badPath));
    fallback.record({...receipt(),component:'invalid'});
    await fallback.onModuleDestroy();
    assert.deepEqual(await totals(),{reports:5,overload:1024,invalid:3,uncertain:256});
    for(const file of readdirSync(dir).filter(name=>name.startsWith('loss.sqlite')||name.startsWith('ack.sqlite'))){
      assert.equal(readFileSync(join(dir,file)).includes(Buffer.from(marker)),false);
    }
    const coverage={durableReports:5,overload:1024,invalid:3,unconfirmed:256,afterRestartWithoutCheckpoint:gapCount??'unknown'};
    console.log(JSON.stringify(coverage));
  }finally{
    await pool?.end();
    if(started)pg('pg_ctl',['-D',data,'-m','fast','-w','stop']);
    rmSync(dir,{recursive:true,force:true});
  }
});
