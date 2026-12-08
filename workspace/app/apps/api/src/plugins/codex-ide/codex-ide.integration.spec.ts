import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {test} from 'node:test';
import {Pool} from 'pg';
import {CodexIdeService} from './codex-ide.controller';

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
