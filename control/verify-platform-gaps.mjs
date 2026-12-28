import {withFixtureDatabases} from './fixture-postgres.mjs';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const api=resolve(import.meta.dirname,'../products/dev/workspace/apps/api'),lib=createRequire(api+'/dist/main.js');
const {syncNativePlugins,boardPluginPlans}=lib('./plugins/project-boards/native-plugins.js');
const {boardGaps,changeGap}=lib('./plugins/project-boards/platform-gap.js');
const {planGoal,saveGoal}=lib('./plugins/project-boards/goal-planner.js');
await withFixtureDatabases(async pool=>{
 const db={pool,query:async(...args)=>(await pool.query(...args)).rows};
 const q=async(...args)=>(await db.query(...args))[0];
 const client=await pool.connect();
 try{
 await client.query("SET orbit.identity_namespace='DEV'");
 await client.query("ALTER DATABASE workspace_fixture SET orbit.identity_namespace='DEV'");
 await client.query('BEGIN');
 for(const file of ['schema','pre-022-compat'])await client.query(readFileSync(api+'/sql/'+file+'.sql','utf8'));
 await lib('./migrations.js').applyVersionedMigrations(client,api+'/sql/migrations');
 const plugin=(id,extra={})=>({id,name:id,enabled:true,dependencies:[],version:'1.0.0',...extra});
 const imported=await syncNativePlugins(client,[plugin('cards'),plugin('labels'),plugin('notebooks',{enabled:false}),
   plugin('annotations',{parentPlugin:'notebooks'}),plugin('git')],'a'.repeat(40));
 assert.deepEqual(imported,{total:3,available:2});
 await client.query('COMMIT');
 }finally{client.release()}
 const actor=(await q("insert into users(name,email,password_hash) values ('QA','qa@example.test','fixture') returning id")).id;
 async function board(env){
 const {id}=await q("with env as (insert into project_environments(id,name) values($1::text,$1::text)) insert into boards(title,project_environment_id,owner_id) values($1::text,$1::text,$2) returning id",[env,actor]);
 const list=(await q("insert into lists(board_id,title) values ($1,'Plan') returning id",[id])).id;
 return {id,list};
 }
 const source=await board('orbit'),{id:card,card_revision}=await q("insert into cards(list_id,title) values ($1,'Produto') returning id,card_revision",[source.list]);
 const create=async(c,b,body)=>{
   const goal=planGoal(body,()=>{});
   const {rows:[item]}=await c.query('insert into cards(list_id,title,description) values($1,$2,$3) returning id',[goal.listId,goal.title,goal.outcome]);
   await saveGoal(c,goal,b,item.id,actor);
   return item.id;
 };
 const allowed=async()=>true;
 const change=(extra={},access=allowed,developer=true)=>changeGap(db,actor,card,source.id,{component:'core',feature:'Validação de dados',action:'request',expected_card_revision:Number(card_revision),...extra},access,create,developer);
 const gaps=async(access=allowed)=>(await boardGaps(db,source.id,access)).get(card)??[];
 await assert.rejects(change({expected_card_revision:999}),/revisão/);
 await assert.rejects(change({suggestion:'subplugin'}),/inválida/);
 await change({suggestion:'rule'},allowed,false);
 const [pending]=await gaps();
 assert.equal(pending.suggestion,'rule');
 assert.equal(pending.target,null);
 assert.equal(pending.decision,null);
 const decide={action:'decide',gapId:(await gaps())[0].id,decision:'plugin'};
 await assert.rejects(change(decide,allowed,false),/desenvolvimento de software/);
 await assert.rejects(change({...decide,decision:'subplugin'}),/regra de negócio/);
 await assert.rejects(change({...decide,bases:['cards']}),/inválida/);
 await change(decide);
 const dest=await board('orbit-dev');
 await change(decide,async id=>id===source.id);assert.equal((await gaps())[0].target,null);
 await change(decide);await change(decide);
 const [gap]=await gaps();assert.equal(gap.board,dest.id);assert.ok(gap.target);
 assert.equal(gap.decision,'plugin');
 assert.equal(gap.suggestion,'rule');
 assert.equal((await boardPluginPlans(db,dest.id)).get(gap.target).kind,'plugin');
 assert.equal((await gaps(async()=>false))[0].target,null);
 assert.equal((await q('select count(*) n from cards')).n,'2');
 const confirm={action:'confirm',gapId:gap.id,targetId:gap.target};
 await assert.rejects(change(confirm),/Conclua/);
 const run=id=>q("insert into card_runs(card_id,user_id,action,executor,input,request_key,status,card_revision) values($1,$2,'execute','codex','{}',gen_random_uuid(),'queued',1)",[id,actor]);
 for(const id of [card,gap.target]){
 await assert.rejects(run(id),{code:'P0352'});
 await q("insert into codex_autorun_queue(card_id,card_revision,user_id) values($1,1,$2)",[id,actor]);
 }
 assert.equal((await q('select count(*) n from codex_autorun_queue')).n,'0');
 await assert.rejects(q('update cards set completed=true where id=$1',[card]),{code:'P0352'});
 await q('update checklist_items set completed=true where card_id=$1',[gap.target]);
 assert.equal((await gaps())[0].completed,true);
 await change(confirm);assert.equal((await gaps()).length,0);
 const core=await board('core');
 await change({suggestion:'plugin'},allowed,false);
 const rule={action:'decide',gapId:(await gaps())[0].id,decision:'rule'};
 await change(rule);await change(rule);
 await assert.rejects(change({...rule,decision:'plugin'}),/Outro plano/);
 const [other]=await gaps();
 assert.equal(other.board,core.id);
 assert.equal(other.suggestion,'plugin');
 assert.equal((await boardPluginPlans(db,core.id)).get(other.target).kind,'rule');
 assert.equal((await q('select count(*) n from cards')).n,'3');
 assert.equal((await q('select count(*) n from workspace_subplugin_bases')).n,'0');
 await assert.rejects(q("insert into workspace_plugin_goals(card_id,kind,decided_by,origin_board,bases) values($1,'subplugin',$2,$3,ARRAY['cards'])",[card,actor,source.id]),{code:'23514'});
 const project=(await q("insert into ai_projects(owner_id,name,local_path) values($1,'demo','/tmp/repository-context/forge/'||repeat('a',40)) returning id",[actor])).id;
 await assert.rejects(q("insert into card_ai_runs(user_id,card_id,project_id,model,prompt,card_revision,status) values($1,$2,$3,'fixture','fixture',1,'queued')",[actor,other.target,project]),{code:'P0352'});
 await q('update checklist_items set completed=true where card_id=$1',[other.target]);
 const release={action:'confirm',gapId:other.id,targetId:other.target};
 await assert.rejects(change(release,allowed,false),/desenvolvimento de software/);
 await change(release);
 assert.equal((await gaps()).length,0);
 assert.ok((await q('select workspace_generation_denial($1,$2) as denial',[card,project])).denial);
 await run(card);
 console.log('OK optional suggestions, developer authorization, Core rules, Forge plugins, retired extensions, ACL, blocking and release');
});
