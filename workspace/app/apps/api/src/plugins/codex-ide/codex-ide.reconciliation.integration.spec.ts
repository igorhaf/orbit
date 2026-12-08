import 'reflect-metadata';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Pool} from 'pg';
import {test} from 'node:test';
import {Db} from '../../db';
import {migrateVersions} from '../../migrations';
import {integrationAdminUrl} from '../../integration-test-db';
import {CodexIdeService} from './codex-ide.controller';

test('reconciliation reads current relational candidates, expands an omitted archived card and approves the rebuilt plan', {timeout:120_000},async()=>{
 if(!process.env.DATABASE_URL)throw new Error('Configure DATABASE_URL para a integração PostgreSQL.');
 const target=new URL(process.env.DATABASE_URL);target.hostname=process.env.ORBIT_TEST_DB_HOST||target.hostname;
 const adminUrl=integrationAdminUrl(target),schema='codex_reconcile_'+randomUUID().replaceAll('-','');
 const owner=randomUUID(),board=randomUUID(),list=randomUUID(),omittedArchived=randomUUID(),businessCard=randomUUID();
 const admin=new Pool({connectionString:adminUrl.toString()}),pool=new Pool({connectionString:target.toString(),options:`-c search_path=${schema}`});
 const db=new Db();await db.pool.end();db.pool=pool;
 const previousFetch=globalThis.fetch,previous={origin:process.env.ORBIT_FORGE_CODEX_ORIGIN,secret:process.env.ORBIT_FORGE_CODEX_SECRET,loopback:process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP};
 const operations:string[]=[];let plans=0,reviews=0;
 process.env.ORBIT_FORGE_CODEX_ORIGIN='https://forge.test';process.env.ORBIT_FORGE_CODEX_SECRET='01234567890123456789012345678901';delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 globalThis.fetch=async input=>{const payload=await (input as Request).json() as Record<string,unknown>;operations.push(String(payload.operation));let result:unknown;
  if(payload.operation==='reconcile_cards'){plans++;result={summary:'Plano atualizado',changes:plans===1?[{type:'create',title:'Demanda independente',description:'Demanda nova',reason:'Proposta inicial'}]:[{type:'update',cardId:omittedArchived,description:'Demanda contextual atualizada',reason:'Card arquivado recuperado pela revisão'}]}}
  else if(payload.operation==='review_reconciliation'){reviews++;result=reviews===1?{approved:false,missingCardIds:[omittedArchived],reason:'O índice encontrou outro card relevante'}:{approved:true,missingCardIds:[],reason:'Cobertura confirmada'}}
  else throw new Error(`Operação inesperada: ${String(payload.operation)}`);
  return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}});
 };
 try{
  await admin.query(`CREATE SCHEMA ${schema} AUTHORIZATION "${decodeURIComponent(target.username).replaceAll('"','""')}"`);
  await pool.query(await readFile(resolve(__dirname,'../../../sql/schema.sql'),'utf8'));
  await pool.query(await readFile(resolve(__dirname,'../../../sql/pre-022-compat.sql'),'utf8'));
  await migrateVersions(pool);
  await pool.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4)',[owner,'Fixture','codex-'+owner+'@example.test','not-a-login']);
  await pool.query('INSERT INTO boards(id,title,owner_id,project_environment_id) VALUES($1,$2,$3,$4)',[board,'Reconciliation fixture',owner,'gastro-oceanica']);
  await pool.query('INSERT INTO lists(id,board_id,title,position) VALUES($1,$2,$3,0)',[list,board,'Backlog']);
  const historyKey=randomUUID(),historyResult={summary:'Reconciliação fixture',cards:[{id:'card-fixture',state:'changed'}]};
  await pool.query(`INSERT INTO codex_reconciliation_runs(actor_id,environment_id,board_id,request_key,prompt_hash,prompt_text,execute_requested,status,result)
    VALUES($1,'gastro-oceanica',$2,$3,$4,'reconciliar a agenda',true,'completed',$5::jsonb)`,[owner,board,historyKey,'a'.repeat(64),JSON.stringify({...historyResult,reconciliationStatus:'completed',reconciliationId:'fixture-reconciliation'})]);
  const duplicate=await pool.query(`INSERT INTO codex_reconciliation_runs(actor_id,environment_id,board_id,request_key,prompt_hash,prompt_text,execute_requested,status,result)
    VALUES($1,'gastro-oceanica',$2,$3,$4,'reconciliar a agenda',true,'completed','{}'::jsonb) ON CONFLICT(actor_id,request_key) DO NOTHING RETURNING id`,[owner,board,historyKey,'a'.repeat(64)]);
  assert.equal(duplicate.rowCount,0,'the actor/request key pair must be idempotent');
  const saved=await pool.query('SELECT result,prompt_text,execute_requested FROM codex_reconciliation_runs WHERE actor_id=$1 AND request_key=$2',[owner,historyKey]);
  assert.deepEqual(saved.rows[0].result,{...historyResult,reconciliationStatus:'completed',reconciliationId:'fixture-reconciliation'});
  assert.equal(saved.rows[0].prompt_text,'reconciliar a agenda');assert.equal(saved.rows[0].execute_requested,true);
  const cardIds=[...Array.from({length:41},()=>randomUUID()),omittedArchived,businessCard];
  for(let i=0;i<cardIds.length;i++)await pool.query(`INSERT INTO cards(id,list_id,title,description,position,kind,archived_at,created_at,updated_at) VALUES($1,$2,$3,$4,$5,'normal',$6,now()-($7::int * interval '1 second'),now()-($7::int * interval '1 second'))`,[cardIds[i],list,`Agenda demanda ${String(i).padStart(2,'0')}`,'Regra de consultas e agenda',i,i===41?new Date():null,i]);
  await pool.query(`INSERT INTO card_plugin_layouts(card_id,card_type_id) SELECT id,CASE WHEN id=$2 THEN 'business-management' ELSE 'software-development' END FROM cards WHERE id=ANY($1::uuid[])`,[cardIds,businessCard]);
  await pool.query("UPDATE cards SET title='Agenda consultas do negócio' WHERE id=$1",[businessCard]);
  const fakeAccess={require:async()=>undefined,boardPermission:async()=>true};
  const service=new CodexIdeService(db,fakeAccess as never,{isEnabled:()=>true} as never,{} as never);
  const result=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'reconciliar agenda consultas'});
  assert.deepEqual(operations,['reconcile_cards','review_reconciliation','reconcile_cards','review_reconciliation']);
  assert.equal(plans,2);assert.equal(reviews,2);assert.equal(result.context.reviewed,true);assert.equal(result.context.expanded,true);
  assert.ok(result.candidates.length>40);assert.equal(result.candidates.find(card=>card.id===omittedArchived)?.archived,true);
  assert.equal(result.candidates.find(card=>card.id===omittedArchived)?.revision,1);
  assert.equal(result.candidates.some(card=>card.id===businessCard),false,'business cards must not enter development reconciliation context');
 }finally{
  globalThis.fetch=previousFetch;
  if(previous.origin===undefined)delete process.env.ORBIT_FORGE_CODEX_ORIGIN;else process.env.ORBIT_FORGE_CODEX_ORIGIN=previous.origin;
  if(previous.secret===undefined)delete process.env.ORBIT_FORGE_CODEX_SECRET;else process.env.ORBIT_FORGE_CODEX_SECRET=previous.secret;
  if(previous.loopback===undefined)delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;else process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP=previous.loopback;
  await db.pool.end().catch(()=>undefined);
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(()=>undefined);
  await admin.end();
 }
});
