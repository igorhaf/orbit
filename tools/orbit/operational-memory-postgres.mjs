import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {retrieveOperationalMemory,newOperationalMemorySelection} from '../../forge/app/apps/api/src/execution/operational-memory.ts';
import {createContextManifest,hashContextText} from '../../forge/app/apps/api/src/execution/context-manifest.ts';
import {operationalMemoryEventsSql} from '../../forge/app/apps/api/src/product-observability-contract.ts';
const root=fileURLToPath(new URL('../../',import.meta.url));
const req=createRequire(join(root,'forge/app/package.json')),{Pool}=req('pg');
const pgBin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
const path=await mkdtemp(join(tmpdir(),'orbit-memory-')),data=join(path,'db'),port=55449;
const run=(name,args)=>execFileSync(join(pgBin,name),args,{stdio:'pipe',timeout:30000});
let started=false,pool;
try{
 run('initdb',['-D',data,'-A','trust','--no-locale','-E','UTF8']);
 run('pg_ctl',['-D',data,'-l',join(path,'log'),'-o',`-k ${path} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start']);started=true;
 pool=new Pool({host:path,port,database:'postgres',max:1});
 const db={query:async(sql,params)=> (await pool.query(sql,params)).rows};
 await pool.query(`CREATE TABLE cards(id uuid PRIMARY KEY,list_id uuid,archived_at timestamptz); CREATE TABLE lists(id uuid PRIMARY KEY,board_id uuid,archived_at timestamptz); CREATE TABLE boards(id uuid PRIMARY KEY,workspace_id uuid,closed_at timestamptz); CREATE TABLE authorized_board_members(board_id uuid,user_id uuid); CREATE TABLE vault_items(card_id uuid); CREATE TABLE card_runs(id uuid,card_id uuid,user_id uuid,project_id uuid,status text,finished_at timestamptz,card_revision int,input jsonb,agent text); CREATE TABLE card_ai_runs(id uuid,card_id uuid,user_id uuid,project_id uuid,status text,finished_at timestamptz,card_revision int,model text);`);
 await pool.query(await readFile(join(root,'packages/orbit-core/sql/migrations/160_context_manifests.sql'),'utf8'));
 const scope={runtimeId:'dev',projectId:randomUUID(),workspaceId:randomUUID(),actorId:randomUUID(),queue:'card_runs',runId:'pending',cardId:randomUUID(),cardRevision:3,executor:'codex',executionType:'card_execution'},board=randomUUID(),list=randomUUID();
 await pool.query('INSERT INTO boards VALUES($1,$2,NULL)',[board,scope.workspaceId]);await pool.query('INSERT INTO lists VALUES($1,$2,NULL)',[list,board]);await pool.query('INSERT INTO cards VALUES($1,$2,NULL)',[scope.cardId,list]);await pool.query('INSERT INTO authorized_board_members VALUES($1,$2)',[board,scope.actorId]);
 const hash=hashContextText('fixture');
 async function add(queue,overrides={},status='success',finishedAt='2026-12-01T12:00:00Z',configuration={}){
  const identity={...scope,queue,runId:randomUUID(),cardRevision:2,...overrides};
  const manifest=createContextManifest({identity,sources:[],configuration,git:null,checkout:null,assemblyPolicy:'fixture',material:{contextHash:hash,promptHash:hash}}),id=randomUUID();
  if(queue==='card_runs')await pool.query('INSERT INTO card_runs VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[identity.runId,identity.cardId,identity.actorId,identity.projectId,status,finishedAt,identity.cardRevision,{selected_model:'fixture-model'},'fixture-agent']);
  else await pool.query('INSERT INTO card_ai_runs VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[identity.runId,identity.cardId,identity.actorId,identity.projectId,status,finishedAt,identity.cardRevision,'fixture-model']);
  await pool.query('INSERT INTO context_run_manifests(id,queue,run_id,turn,card_id,card_revision,project_id,workspace_id,actor_id,runtime_id,fingerprint,integrity_hash,manifest) VALUES($1,$2,$3,0,$4,$5,$6,$7,$8,$9,$10,$11,$12)',[id,queue,identity.runId,identity.cardId,identity.cardRevision,identity.projectId,identity.workspaceId,identity.actorId,identity.runtimeId,manifest.fingerprint,manifest.integrityHash,manifest]);return identity.runId;
 }
 const a=await add('card_runs'),b=await add('card_ai_runs',{},'error');
 await add('card_runs',{actorId:randomUUID()});await add('card_runs',{projectId:randomUUID()});await add('card_runs',{runtimeId:'prod'});await add('card_runs',{workspaceId:randomUUID()});await add('card_runs',{cardRevision:3});await add('card_ai_runs',{},'waiting_answer');await add('card_runs',{},'success','2099-01-01T00:00:00Z');
 const selection=newOperationalMemorySelection(),memory=await retrieveOperationalMemory(db,scope,selection);
 assert.deepEqual(new Set(memory.sources.map(x=>x.provenance.runId)),new Set([a,b]));assert.equal(memory.metadata.selectedCount,2);
 await add('card_runs',{cardRevision:3},'success','2026-12-01T12:00:00Z',{operationalMemory:memory.metadata,contextCompilation:{status:'ready',sourceUsage:memory.sources.map(source=>({sourceId:source.id,state:'included'}))}});
 const events=await db.query(`WITH unused AS(SELECT $1::text,$2::text,$3::text,$4::text,$5::text) SELECT * FROM (${operationalMemoryEventsSql('forge')}) e`,[null,null,null,null,null,24]);
 assert.equal(events.length,1);assert.ok(Object.values(events[0]).includes('history_included'));
 await pool.query('DELETE FROM authorized_board_members');assert.equal((await retrieveOperationalMemory(db,scope,selection)).metadata.selectedCount,0);
 console.log(JSON.stringify({engine:(await db.query('SHOW server_version'))[0].server_version,isolated:true,fixtureRuns:10,authorizedHistorySelected:2,excludedForeignOrIneligible:7,verifiedMembershipRevocation:true,observedEvent:'history_included',noExternalCalls:true,ok:true}));
}finally{if(pool)await pool.end();if(started)run('pg_ctl',['-D',data,'-w','stop','-m','fast']);await rm(path,{recursive:true,force:true});}
