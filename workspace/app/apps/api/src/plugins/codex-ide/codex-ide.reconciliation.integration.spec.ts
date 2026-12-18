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
import {CodexIdeService,validateReconciliationChanges} from './codex-ide.controller';
import {writeCardFacet} from '../card-facet-store';

test('reconciliation reads current relational candidates, expands an omitted active Card and preserves archived and management-only Cards', {timeout:120_000},async()=>{
 if(!process.env.DATABASE_URL)throw new Error('Configure DATABASE_URL para a integração PostgreSQL.');
 const target=new URL(process.env.DATABASE_URL);target.hostname=process.env.ORBIT_TEST_DB_HOST||target.hostname;
 const adminUrl=integrationAdminUrl(target),schema='codex_reconcile_'+randomUUID().replaceAll('-','');
 const owner=randomUUID(),board=randomUUID(),list=randomUUID(),omittedActive=randomUUID(),archivedCard=randomUUID(),businessCard=randomUUID();
 const admin=new Pool({connectionString:adminUrl.toString()}),pool=new Pool({connectionString:target.toString(),options:`-c search_path=${schema}`});
 const db=new Db();await db.pool.end();db.pool=pool;
 const previousFetch=globalThis.fetch,previous={origin:process.env.ORBIT_FORGE_CODEX_ORIGIN,secret:process.env.ORBIT_FORGE_CODEX_SECRET,loopback:process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP};
 const operations:string[]=[];let plans=0,reviews=0,smallBoard=false;
 process.env.ORBIT_FORGE_CODEX_ORIGIN='https://forge.test';process.env.ORBIT_FORGE_CODEX_SECRET='01234567890123456789012345678901';delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 globalThis.fetch=async input=>{const payload=await (input as Request).json() as Record<string,unknown>;operations.push(String(payload.operation));let result:unknown;
  if(payload.operation==='reconcile_cards'){
   plans++;
   const cards=payload.cards as Array<{id:string;revision:number;developmentSnapshot:{revision:number;content_hash:string}}>;
   assert.ok(cards.every(card=>!('description' in card)&&card.developmentSnapshot));
   if(smallBoard)result={summary:'Sem alterações',changes:[]};
   else{
    const target=plans===1?cards[0]:cards.find(card=>card.id===omittedActive);
    assert.ok(target);
    result={summary:'Plano atualizado',changes:[{type:'update_development',cardId:target.id,expectedCardRevision:target.revision,expectedDevelopmentRevision:target.developmentSnapshot.revision,expectedDevelopmentHash:target.developmentSnapshot.content_hash,patch:{functional_guidance:'Demanda contextual atualizada'},reason:'Proposta técnica da fixture'}]};
   }
  }
  else if(payload.operation==='review_reconciliation'){
   const index=payload.candidateIndex as Array<{id:string}>;
   assert.ok(index.some(card=>card.id===omittedActive));
   assert.ok(!index.some(card=>card.id===archivedCard||card.id===businessCard));
   reviews++;result=reviews===1?{approved:false,missingCardIds:[omittedActive],reason:'O índice encontrou outro card relevante'}:{approved:true,missingCardIds:[],reason:'Cobertura confirmada'};
  }
  else throw new Error(`Operação inesperada: ${String(payload.operation)}`);
  return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}});
 };
 try{
  await admin.query(`CREATE SCHEMA ${schema} AUTHORIZATION "${decodeURIComponent(target.username).replaceAll('"','""')}"`);
  await pool.query(await readFile(resolve(__dirname,'../../../sql/schema.sql'),'utf8'));
  await pool.query(await readFile(resolve(__dirname,'../../../sql/pre-022-compat.sql'),'utf8'));
  await migrateVersions(pool);
  await pool.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4)',[owner,'Fixture','codex-'+owner+'@example.test','not-a-login']);
  await pool.query(`WITH environment AS (INSERT INTO project_environments(id,name) VALUES($4,'Gastro Oceânica') RETURNING id)
    INSERT INTO boards(id,title,owner_id,project_environment_id) SELECT $1,$2,$3,id FROM environment`,[board,'Reconciliation fixture',owner,'gastro-oceanica']);
  await pool.query('INSERT INTO lists(id,board_id,title,position) VALUES($1,$2,$3,0)',[list,board,'Backlog']);
  const seedDevelopment=(id:string,objective:string,description='')=>writeCardFacet(db,id,owner,'development',{content:{objective,expected_result:'Resultado verificado',acceptance_criteria:['Critério validado'],description},expected_revision:0,request_key:randomUUID()});
  const relevant=randomUUID(),related=randomUUID(),irrelevant=randomUUID();
  for(const [id,title,position] of [[relevant,'Agenda consultas',0],[related,'Vínculo estrutural',1],[irrelevant,'Faturamento',2]] as const){
   await pool.query("INSERT INTO cards(id,list_id,title,description,position,kind) VALUES($1,$2,$3,'', $4,'normal')",[id,list,title,position]);
   await pool.query("INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,'software-development')",[id]);
   await seedDevelopment(id,title);
  }
  await pool.query('INSERT INTO card_contexts(card_id,context_card_id) VALUES($1,$2)',[related,relevant]);
  const fakeAccess={require:async()=>undefined,boardPermission:async()=>true};
  const service=new CodexIdeService(db,fakeAccess as never,{isEnabled:()=>true} as never,{} as never);
  smallBoard=true;
  const small=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'Atualizar agenda'});
  assert.deepEqual(new Set(small.candidates.map(card=>card.id)),new Set([relevant,related]));
  assert.equal(small.candidates.some(card=>card.id===irrelevant),false);
  await pool.query("UPDATE cards SET description=$1 WHERE id=$2",['agenda '+ 'x'.repeat(5000),irrelevant]);
  // A descrição legada não pode integrar a seleção ou o contexto técnico.
  const threshold=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'agenda consultas'});
  assert.equal(threshold.candidates.some(card=>card.id===irrelevant),false);
  const explicitlyNamed=randomUUID(),keywordDistractor=randomUUID();
  await pool.query("INSERT INTO cards(id,list_id,title,description,position,kind) VALUES($1,$2,'Corrigir flag incompatível do Codex CLI','Falha ao iniciar o agente',3,'normal'),($3,$2,'Gateway autenticado Workspace → Forge',$4,4,'normal')",[explicitlyNamed,list,keywordDistractor,'valide estado cartão corrigir flag incompatível codex cli quadro workspace código verificações concluídos demanda mantida']);
  await pool.query("INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,'software-development'),($2,'software-development')",[explicitlyNamed,keywordDistractor]);
  await seedDevelopment(explicitlyNamed,'Corrigir flag incompatível do Codex CLI','Falha ao iniciar o agente');
  await seedDevelopment(keywordDistractor,'Gateway autenticado Workspace → Forge','valide estado cartão corrigir flag incompatível codex cli quadro workspace código verificações concluídos demanda mantida');
  const otherBoard=randomUUID(),otherList=randomUUID(),otherCard=randomUUID(),businessNamed=randomUUID();
  await pool.query(`WITH environment AS (INSERT INTO project_environments(id,name) VALUES('orbit','Workspace') RETURNING id)
    INSERT INTO boards(id,title,owner_id,project_environment_id) SELECT $1,'Outro',$2,id FROM environment`,[otherBoard,owner]);
  await pool.query("INSERT INTO lists(id,board_id,title,position) VALUES($1,$2,'Backlog',0)",[otherList,otherBoard]);
  await pool.query("INSERT INTO cards(id,list_id,title,description,position,kind) VALUES($1,$2,'Corrigir flag incompatível do Codex CLI','',0,'normal'),($3,$4,'Corrigir flag incompatível do Codex CLI','',5,'normal')",[otherCard,otherList,businessNamed,list]);
  await pool.query("INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,'software-development'),($2,'business-management')",[otherCard,businessNamed]);
  await seedDevelopment(otherCard,'Corrigir flag incompatível do Codex CLI');
  await writeCardFacet(db,businessNamed,owner,'management',{content:{objective:'Corrigir flag incompatível do Codex CLI'},expected_revision:0,request_key:randomUUID()});
  const exactTitle=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'Valide o estado do cartão "Corrigir flag incompatível do Codex CLI"; as verificações desse código foram concluídas, apenas mantenha o conteúdo existente.'});
  assert.equal(exactTitle.candidates[0]?.id,explicitlyNamed,'an explicitly quoted title must outrank a keyword-rich unrelated card');
  assert.equal(exactTitle.candidates.some(card=>card.id===keywordDistractor),true,'the fixture reproduces a lexical false positive, while the exact title remains first');
  assert.equal(exactTitle.candidates.some(card=>card.id===otherCard||card.id===businessNamed),false);
  const curlyTitle=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'Verifique “Corrigir flag incompatível do Codex CLI”'});
  assert.equal(curlyTitle.candidates[0]?.id,explicitlyNamed);
  await pool.query('UPDATE cards SET archived_at=now() WHERE id=ANY($1::uuid[])',[[explicitlyNamed,keywordDistractor]]);
  const longHistory=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'oceanografia',history:[{role:'assistant',summary:'Anterior',cards:[{id:irrelevant,title:'Faturamento',state:'kept'}]}]});
  assert.equal(longHistory.candidates[0].description,'');assert.equal(longHistory.candidates[0].descriptionTruncated,false);assert.equal(longHistory.truncated,false);
  assert.equal(longHistory.candidates[0].developmentSnapshot.content.objective,'Faturamento');
  assert.doesNotMatch(JSON.stringify(longHistory),/x{100}/);
  await assert.rejects(()=>service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'Atualizar oceanografia'}),/não encontrou cards relacionados/);
  const fromHistory=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'Atualizar oceanografia',history:[{role:'assistant',summary:'Demanda anterior',cards:[{id:irrelevant,title:'Faturamento',state:'kept'}]}]});
  assert.deepEqual(fromHistory.candidates.map(card=>card.id),[irrelevant]);
  await pool.query('UPDATE cards SET archived_at=now() WHERE id=ANY($1::uuid[])',[[relevant,related,irrelevant]]);
  smallBoard=false;plans=0;operations.length=0;
  const historyKey=randomUUID(),historyResult={summary:'Reconciliação fixture',cards:[{id:'card-fixture',state:'changed'}]};
  await pool.query(`INSERT INTO codex_reconciliation_runs(actor_id,environment_id,board_id,request_key,prompt_hash,prompt_text,execute_requested,status,result)
    VALUES($1,'gastro-oceanica',$2,$3,$4,'reconciliar a agenda',true,'completed',$5::jsonb)`,[owner,board,historyKey,'a'.repeat(64),JSON.stringify({...historyResult,reconciliationStatus:'completed',reconciliationId:'fixture-reconciliation'})]);
  const duplicate=await pool.query(`INSERT INTO codex_reconciliation_runs(actor_id,environment_id,board_id,request_key,prompt_hash,prompt_text,execute_requested,status,result)
    VALUES($1,'gastro-oceanica',$2,$3,$4,'reconciliar a agenda',true,'completed','{}'::jsonb) ON CONFLICT(actor_id,request_key) DO NOTHING RETURNING id`,[owner,board,historyKey,'a'.repeat(64)]);
  assert.equal(duplicate.rowCount,0,'the actor/request key pair must be idempotent');
  const saved=await pool.query('SELECT result,prompt_text,execute_requested FROM codex_reconciliation_runs WHERE actor_id=$1 AND request_key=$2',[owner,historyKey]);
  assert.deepEqual(saved.rows[0].result,{...historyResult,reconciliationStatus:'completed',reconciliationId:'fixture-reconciliation'});
  assert.equal(saved.rows[0].prompt_text,'reconciliar a agenda');assert.equal(saved.rows[0].execute_requested,true);
  const cardIds=[...Array.from({length:41},()=>randomUUID()),omittedActive,archivedCard,businessCard];
  for(let i=0;i<cardIds.length;i++)await pool.query(`INSERT INTO cards(id,list_id,title,description,position,kind,archived_at,created_at,updated_at) VALUES($1,$2,$3,$4,$5,'normal',$6,now()-($7::int * interval '1 second'),now()-($7::int * interval '1 second'))`,[cardIds[i],list,`Agenda demanda ${String(i).padStart(2,'0')}`,'Regra de consultas e agenda',i,cardIds[i]===archivedCard?new Date():null,i]);
  await pool.query(`INSERT INTO card_plugin_layouts(card_id,card_type_id) SELECT id,CASE WHEN id=$2 THEN 'business-management' ELSE 'software-development' END FROM cards WHERE id=ANY($1::uuid[])`,[cardIds,businessCard]);
  await pool.query("UPDATE cards SET title='Agenda consultas do negócio' WHERE id=$1",[businessCard]);
  for(const id of cardIds){
   if(id===businessCard)await writeCardFacet(db,id,owner,'management',{content:{objective:'Agenda consultas do negócio'},expected_revision:0,request_key:randomUUID()});
   else await seedDevelopment(id,'Agenda consultas','Regra atual da agenda');
  }
  await pool.query("UPDATE cards SET updated_at=now()-((position+1)::int * interval '1 second') WHERE id=ANY($1::uuid[])",[cardIds]);
  const result=await service.reconcileCards(owner,{environmentId:'gastro-oceanica',prompt:'reconciliar agenda consultas'});
  assert.deepEqual(operations,['reconcile_cards','review_reconciliation','reconcile_cards','review_reconciliation']);
  assert.equal(plans,2);assert.equal(reviews,2);assert.equal(result.context.reviewed,true);assert.equal(result.context.expanded,true);
  assert.equal(result.candidates.length,41);assert.equal(result.candidates.find(card=>card.id===omittedActive)?.archived,false);
  assert.equal(result.candidates.find(card=>card.id===omittedActive)?.developmentSnapshot.revision,1);
  assert.equal(result.candidates.some(card=>card.id===archivedCard||card.id===businessCard),false,'archived and management-only cards must not enter the development reconciliation context');
  assert.deepEqual([...validateReconciliationChanges(result.plan.changes as unknown[],new Map(result.candidates.map(card=>[card.id,card])))],[omittedActive]);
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
