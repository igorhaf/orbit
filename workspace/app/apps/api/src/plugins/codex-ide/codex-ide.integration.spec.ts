import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {test} from 'node:test';
import {Pool} from 'pg';
import {CodexIdeService,applyFacetBackfillBatch} from './codex-ide.controller';
import {migrateVersions} from '../../migrations';
import {integrationAdminUrl} from '../../integration-test-db';
import {writeCardFacetInTransaction} from '../card-facet-store';
import {createCardFacetProposal} from '../card-facet-proposals';

test('autorun migrations are rerunnable and retain their constraints',async()=>{
  if(!process.env.DATABASE_URL)throw new Error('Configure DATABASE_URL para a integração PostgreSQL.');
  const schema=`codex_autorun_${randomUUID().replaceAll('-','')}`;
  const admin=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`});
  try{
    await admin.query(`CREATE SCHEMA ${schema}`);
    await pool.query('CREATE TABLE users(id uuid PRIMARY KEY); CREATE TABLE cards(id uuid PRIMARY KEY); CREATE TABLE card_runs(id uuid PRIMARY KEY)');
    const first=await readFile(resolve(__dirname,'../../../sql/migrations/237_codex_autorun_queue.sql'),'utf8');
    const second=await readFile(resolve(__dirname,'../../../sql/migrations/238_codex_autorun_dispatch.sql'),'utf8');
    await pool.query(first);await pool.query(second);await pool.query(first);await pool.query(second);
    const columns=await pool.query<{column_name:string}>('SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2',[schema,'codex_autorun_queue']);
    for(const name of ['user_id','card_id','card_revision','status','run_id','error_stage','error','updated_at'])assert.ok(columns.rows.some(column=>column.column_name===name),name);
    const user=randomUUID(),card=randomUUID();
    await pool.query('INSERT INTO users VALUES($1)',[user]);
    await pool.query('INSERT INTO cards VALUES($1)',[card]);
    await pool.query('INSERT INTO codex_autorun_queue(user_id,card_id,card_revision) VALUES($1,$2,1)',[user,card]);
    await assert.rejects(()=>pool.query('INSERT INTO codex_autorun_queue(user_id,card_id,card_revision) VALUES($1,$2,1)',[user,card]),{code:'23505'});
    await assert.rejects(()=>pool.query('INSERT INTO codex_autorun_queue(user_id,card_id,card_revision,status) VALUES($1,$2,2,$3)',[user,card,'invalid']),{code:'23514'});
  }finally{
    await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
});

test('autorun worker persists a revision conflict without dispatching',async()=>{
  if(!process.env.DATABASE_URL)throw new Error('Configure DATABASE_URL para a integração PostgreSQL.');
  const schema=`codex_autorun_${randomUUID().replaceAll('-','')}`;
  const admin=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`});
  try{
    await admin.query(`CREATE SCHEMA ${schema}`);
    await pool.query(`CREATE TABLE users(id uuid PRIMARY KEY);
      CREATE TABLE boards(id uuid PRIMARY KEY,title text,closed_at timestamptz,project_environment_id uuid);
      CREATE TABLE lists(id uuid PRIMARY KEY,board_id uuid,position integer,archived_at timestamptz);
      CREATE TABLE cards(id uuid PRIMARY KEY,list_id uuid,position integer,card_revision integer,archived_at timestamptz,kind text);
      CREATE TABLE card_runs(id uuid PRIMARY KEY,card_id uuid,user_id uuid,card_revision integer,request_key text,status text,stage text,error text);
      CREATE TABLE structured_view_parents(card_id uuid,parent_card_id uuid);
      CREATE TABLE codex_autorun_preferences(user_id uuid PRIMARY KEY,enabled boolean);
      CREATE TABLE card_plugin_layouts(card_id uuid,card_type_id text);
      CREATE TABLE vault_items(card_id uuid)`);
    await pool.query(await readFile(resolve(__dirname,'../../../sql/migrations/237_codex_autorun_queue.sql'),'utf8'));
    await pool.query(await readFile(resolve(__dirname,'../../../sql/migrations/238_codex_autorun_dispatch.sql'),'utf8'));
    const user=randomUUID(),board=randomUUID(),list=randomUUID(),card=randomUUID();
    await pool.query('INSERT INTO users VALUES($1)',[user]);
    await pool.query("INSERT INTO boards VALUES($1,'Board',NULL,$2)",[board,randomUUID()]);
    await pool.query('INSERT INTO lists VALUES($1,$2,1,NULL)',[list,board]);
    await pool.query("INSERT INTO cards VALUES($1,$2,1,2,NULL,'normal')",[card,list]);
    await pool.query('INSERT INTO codex_autorun_preferences VALUES($1,true)',[user]);
    await pool.query("INSERT INTO card_plugin_layouts VALUES($1,'software-development')",[card]);
    await pool.query('INSERT INTO codex_autorun_queue(user_id,card_id,card_revision) VALUES($1,$2,1)',[user,card]);
    const db={pool,query:async(sql:string,args?:unknown[])=>(await pool.query(sql,args)).rows,one:async(sql:string,args?:unknown[])=>(await pool.query(sql,args)).rows[0]||null};
    let dispatches=0;
    const worker=()=>new CodexIdeService(db as never,{} as never,{} as never,{} as never,{enqueue:async()=>{dispatches++;}} as never);
    await Promise.all([worker().processAutorun(),worker().processAutorun()]);
    const result=await pool.query('SELECT status,error_stage,error,run_id FROM codex_autorun_queue');
    assert.equal(dispatches,0);
    assert.equal(result.rows[0].status,'failed');
    assert.equal(result.rows[0].error_stage,'validation');
    assert.match(result.rows[0].error,/revisão não são mais elegíveis/);
    assert.equal(result.rows[0].run_id,null);

    await pool.query('UPDATE cards SET card_revision=1 WHERE id=$1',[card]);
    await pool.query("UPDATE codex_autorun_queue SET status='queued',error=NULL,error_stage=NULL WHERE card_id=$1",[card]);
    const runId=randomUUID();
    let release!:()=>void;
    let entered!:()=>void;
    const dispatched=new Promise<void>(resolve=>{entered=resolve;});
    const blocked=new Promise<void>(resolve=>{release=resolve;});
    const access={account:async()=>{},require:async()=>{}};
    const executions={enqueue:async(cardId:string,userId:string,options:{request_key:string;expected_card_revision:number})=>{
      dispatches++;
      assert.equal(options.expected_card_revision,1);
      await pool.query("INSERT INTO card_runs VALUES($1,$2,$3,$4,$5,'running','dispatch',NULL)",[runId,cardId,userId,options.expected_card_revision,options.request_key]);
      entered();await blocked;
      return {id:runId};
    },runDetail:async()=>{}};
    const active=()=>new CodexIdeService(db as never,access as never,{isEnabled:()=>true} as never,{} as never,executions as never);
    const first=active().processAutorun();
    await dispatched;
    try{await active().processAutorun();assert.equal(dispatches,1);}finally{release();}
    await first;
    let queued=(await pool.query('SELECT status,run_id FROM codex_autorun_queue')).rows[0];
    assert.equal(queued.status,'running');assert.equal(queued.run_id,runId);
    // Simulate a crash after the run was created but before the queue checkpoint.
    await pool.query("UPDATE codex_autorun_queue SET run_id=NULL,status='queued'");
    await pool.query("UPDATE card_runs SET status='failed',stage='remote',error='Forge indisponível' WHERE id=$1",[runId]);
    await active().processAutorun();
    queued=(await pool.query('SELECT status,run_id,error_stage,error FROM codex_autorun_queue')).rows[0];
    assert.equal(dispatches,1);assert.equal(queued.run_id,runId);
    assert.equal(queued.status,'failed');assert.equal(queued.error_stage,'remote');assert.equal(queued.error,'Forge indisponível');
    await active().processAutorun();
    assert.equal(dispatches,1);
  }finally{
    await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
});


test('facet backfill applies and rolls back atomically in PostgreSQL', {timeout:120_000},async()=>{
  if(!process.env.DATABASE_URL)throw new Error('Configure DATABASE_URL para a integração PostgreSQL.');
  const target=new URL(process.env.DATABASE_URL);
  if(!['localhost','127.0.0.1','::1','[::1]'].includes(target.hostname)||!['/orbit_native_dev','/orbit-dev'].includes(target.pathname))throw new Error('Use somente um banco local de teste orbit-dev para este teste.');
  const schema=`codex_facet_${randomUUID().replaceAll('-','')}`;
  const admin=new Pool({connectionString:integrationAdminUrl(target).toString()});
  const pool=new Pool({connectionString:target.toString(),options:`-c search_path=${schema}`});
  try{
    await admin.query(`CREATE SCHEMA ${schema} AUTHORIZATION "${decodeURIComponent(target.username).replaceAll('"','""')}"`);
    await pool.query(await readFile(resolve(__dirname,'../../../sql/schema.sql'),'utf8'));
    await pool.query(await readFile(resolve(__dirname,'../../../sql/pre-022-compat.sql'),'utf8'));
    await migrateVersions(pool);
    const actor=randomUUID(),board=randomUUID(),list=randomUUID();
    await pool.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4)',[actor,'Fixture',`${actor}@example.test`,'not-a-login']);
    await pool.query("INSERT INTO boards(id,title,owner_id,project_environment_id) VALUES($1,'Fixture',$2,'orbit')",[board,actor]);
    await pool.query("INSERT INTO lists(id,board_id,title,position,archived_at) VALUES($1,$2,'Fixture',0,now())",[list,board]);
    const emptyHash=createHash('sha256').update('{}').digest('hex');
    const fixture=async()=>{
      const card=randomUUID(),client=await pool.connect();
      try{
        await client.query('BEGIN');
        await client.query("INSERT INTO cards(id,list_id,title,description,position,kind,archived_at) VALUES($1,$2,'Fixture','',0,'normal',now())",[card,list]);
        await client.query("INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,'business-management')",[card]);
        await writeCardFacetInTransaction(client,card,actor,'management',{content:{objective:'Objetivo'},expected_revision:0,request_key:randomUUID()});
        const source=(await client.query("SELECT content_hash FROM card_facet_revisions WHERE card_id=$1 AND facet='management' AND revision=1",[card])).rows[0];
        const proposal=await createCardFacetProposal(client,card,actor,{sourceFacet:'management',destinationFacet:'development',sourceRevision:1,destinationRevision:0,sourceHash:source.content_hash,destinationHash:emptyHash,proposal:{functional_guidance:'Orientação',objective:'Objetivo',expected_result:'Resultado',acceptance_criteria:'Critério'},requestKey:randomUUID()});
        await client.query('COMMIT');return {card,proposal:proposal.id as string};
      }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
    };
    const access={isRoot:async(id:string)=>id===actor,boardPermission:async(id:string,user:string,permission:string)=>id===board&&user===actor&&permission==='boards.write'};
    const apply=(proposal:string)=>applyFacetBackfillBatch(actor,{environmentId:'orbit',boardId:board,proposalIds:[proposal]},{pool},access as never);
    const accepted=await fixture();
    assert.equal((await apply(accepted.proposal)).items[0].status,'accepted');
    assert.equal((await apply(accepted.proposal)).items[0].status,'accepted');
    const state=await pool.query(`SELECT (SELECT count(*)::int FROM card_facet_revisions WHERE card_id=$1 AND facet='development') AS revisions,(SELECT state FROM card_facet_proposals WHERE id=$2) AS state,(SELECT count(*)::int FROM card_facet_proposal_events WHERE proposal_id=$2 AND to_state='accepted') AS events,(SELECT archived_at IS NOT NULL FROM cards WHERE id=$1) AS card_archived,(SELECT archived_at IS NOT NULL FROM lists WHERE id=$3) AS list_archived`,[accepted.card,accepted.proposal,list]);
    assert.deepEqual(state.rows[0],{revisions:1,state:'accepted',events:1,card_archived:true,list_archived:true});
    const stale=await fixture(),client=await pool.connect();
    try{await client.query('BEGIN');await writeCardFacetInTransaction(client,stale.card,actor,'management',{content:{objective:'Alterado'},expected_revision:1,request_key:randomUUID()});await client.query('COMMIT')}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
    assert.equal((await apply(stale.proposal)).items[0].status,'obsolete');
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM card_facets WHERE card_id=$1 AND facet='development'",[stale.card])).rows[0].n,0);
    const failed=await fixture();
    await pool.query(`CREATE FUNCTION reject_acceptance() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.state='accepted' THEN RAISE EXCEPTION 'injected acceptance failure'; END IF; RETURN NEW; END $$`);
    await pool.query('CREATE TRIGGER reject_acceptance BEFORE UPDATE ON card_facet_proposals FOR EACH ROW EXECUTE FUNCTION reject_acceptance()');
    await assert.rejects(()=>apply(failed.proposal),/injected acceptance failure/);
    const rollback=await pool.query("SELECT (SELECT state FROM card_facet_proposals WHERE id=$1) AS state,(SELECT count(*)::int FROM card_facet_revisions WHERE card_id=$2 AND facet='development') AS revisions,(SELECT count(*)::int FROM card_facet_proposal_events WHERE proposal_id=$1) AS events",[failed.proposal,failed.card]);
    assert.deepEqual(rollback.rows[0],{state:'proposed',revisions:0,events:1});
  }finally{
    await pool.end();
    try{await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)}finally{await admin.end()}
  }
});
