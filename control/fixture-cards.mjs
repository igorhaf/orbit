// Source side of the signed rehearsal. Only the disposable Workspace database
// and the published read-only context are visible to the card service.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

export async function cardFixture(workspace,pool,actor,email,repositoryTarget){
  const require=createRequire(join(workspace,'package.json'));
  const load=name=>require(join(workspace,'dist',name+'.js'));
  assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'workspace_fixture');
  const db={pool,one:async(...args)=>(await pool.query(...args)).rows[0]??null,
    query:async(...args)=>(await pool.query(...args)).rows};
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query("SET LOCAL orbit.identity_namespace='DEV'");
    for(const name of ['schema.sql','pre-022-compat.sql'])await client.query(readFileSync(join(workspace,'sql',name),'utf8'));
    await load('migrations').applyVersionedMigrations(client);
    await client.query("INSERT INTO users(id,name,email,password_hash,email_verified,is_root) VALUES($1,'Fixture',$2,'disabled',true,true)",[actor,email]);
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  const {CardExecutionService}=load('execution/execution.service');
  const {PluginRegistry}=load('execution/registries');
  const {ProjectRegistry}=load('execution/project-registry');
  const {emptyConfig}=load('execution/types');
  const {FeaturesService}=load('features');
  const {OrbitEvents}=load('orbit-events');
  const {writeCardFacet}=load('plugins/card-facet-store');
  const plugins=new PluginRegistry('prod');
  plugins.register({id:'ai',name:'Fixture AI',version:'1.0.0',capabilities:[],actions:[]});
  const host=load('execution/host-adapters').composeExecutionHostOperations(db);
  host.repositoryTarget=repositoryTarget;
  const projects=new ProjectRegistry(db,undefined,load('execution/knowledge-record-host').knowledgeRecordAccess,host.resourceSecurity);
  const service=new CardExecutionService(db,new FeaturesService(db),projects,new OrbitEvents(),plugins,host);
  return async({setAuthorizer},pending,worker,verifyGoal)=>{
    let calls=0,rejected;
    setAuthorizer(async request=>{
      try{
        const result=await service.authorizeForgeRun(request);
        calls++;
        return result;
      }catch(error){rejected=error;throw error}
    });
    const rows=[];
    for(const {c,sourceId,path,target} of pending){
      const file=c.id==='core'?'core-version.json':(['forge','workspace'].includes(c.id)?'':'app/')+'apps/api/src/runtime-identity.ts';
      const env=c.projectEnvironmentId;
      const client=await pool.connect();
      let board;
      try{
        await client.query('BEGIN');
        await client.query('INSERT INTO project_environments(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING',[env,c.id]);
        board=(await client.query('INSERT INTO boards(title,owner_id,project_environment_id,ai_default_project_id) VALUES($1,$2,$3,$4) RETURNING id',
          [c.id,actor,env,sourceId])).rows[0].id;
        await client.query('COMMIT');
      }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
      await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,actor]);
      const list=await db.one("INSERT INTO lists(board_id,title,position) VALUES($1,'Test',0) RETURNING id",[board]);
      const card=await db.one("INSERT INTO cards(list_id,title,description) VALUES($1,'Verificar identidade','Ensaio local') RETURNING id,card_revision",[list.id]);
      await writeCardFacet(db,card.id,actor,'development',{content:{objective:'Ler identidade',expected_result:'Hash verificado',
        acceptance_criteria:['Conferir o arquivo do componente']},expected_revision:0,request_key:'check-identity'});
      const common={...emptyConfig(),enabled:true,project_id:sourceId,context:{write_scope:[file]}};
      const agent=({core:'core-maintainer',workspace:'workspace-orchestrator',forge:'forge-reconciler'})[c.id]??c.id+'-developer';
      const config=verifyGoal?{...common,agent,executor:'codex',action:'implement-feature',
        permissions:['filesystem.read','filesystem.write','process.execute']}:
        {...common,executor:'plugin',action:'execute',permissions:['filesystem.read'],
          integrations:[{plugin:'filesystem',action:'read',config:{path:file}}]};
      const request={request_key:verifyGoal?'dev-goal':'dev-read',expected_card_revision:card.card_revision,expected_development_facet_revision:1};
      if(verifyGoal){
        await assert.rejects(service.save(card.id,actor,{...config,permissions:['filesystem.read','process.execute']}),
          error=>error.getStatus()===400&&/filesystem.write/.test(error.message));
        await service.save(card.id,actor,{...config,context:{write_scope:[]}});
        await assert.rejects(service.enqueue(card.id,actor,{...request,request_key:'empty-scope'}),
          error=>error.getStatus()===409&&/escopo/.test(error.message));
      }
      await service.save(card.id,actor,config);
      calls=0;
      const {id}=await service.enqueue(card.id,actor,request);
      assert.equal((await service.enqueue(card.id,actor,request)).id,id);
      assert.equal(calls,1);
      const run=await worker.workspaceRuns.claim();
      assert.equal(run.source_run_id,id);
      assert.equal(run.forge_project_id,target);
      assert.deepEqual(run.input.repositoryTarget,await repositoryTarget(pool,board));
      await worker.processWorkspaceRun(run);
      const detail=await service.runDetail(id,actor);
      assert.equal(detail.status,'success',detail.error);
      assert.equal(calls,verifyGoal?5:4);
      const fileHash=createHash('sha256').update(readFileSync(join(path,file))).digest('hex');
      if(verifyGoal){
        assert.equal(run.input.agent,agent);
        assert.deepEqual(run.input.writeScope,[file]);
        verifyGoal(c,run.input,path,file,detail);
      }else assert.equal(detail.outputs[1].value.reads[0].sha256,fileHash);
      const {local_path:context}=await db.one('SELECT local_path FROM ai_projects WHERE id=$1 AND owner_id=$2',[sourceId,actor]);
      assert.equal(createHash('sha256').update(readFileSync(join(context,file))).digest('hex'),fileHash);
      const authorizations=calls;
      // A new revision between enqueue and claim must stop the worker before
      // the executor can return even an otherwise authorized read.
      rejected=undefined;
      const stale=await service.enqueue(card.id,actor,{...request,request_key:'stale-facet'});
      await writeCardFacet(db,card.id,actor,'development',{content:{objective:'Revisar identidade',expected_result:'Reavaliar',
        acceptance_criteria:['Rever escopo']},expected_revision:1,request_key:'change-after-enqueue'});
      const queued=await worker.workspaceRuns.claim();
      assert.equal(queued.source_run_id,stale.id);
      await worker.processWorkspaceRun(queued);
      const denied=await service.runDetail(stale.id,actor);
      assert.equal(rejected?.getStatus(),409);
      assert.equal(denied.status,'failed');
      assert.equal(denied.outputs.length,0);
      assert.equal(calls,authorizations+1);
      rows.push({id:c.id,status:'verified',authorizations,file,fileHash,signedEnqueue:true,signedRead:true,workspaceCard:true,staleFacetRejected:true,
        ...(verifyGoal?{agent,isolatedWrite:true,devUnchanged:true,missingPermissionRejected:true,emptyScopeRejected:true}:{})});
    }
    return rows;
  };
}
