import {stable} from '../tools/orbit/host-sources.mjs';
// Local rehearsal only. Separate disposable databases, synthetic identities,
// actual Forge queue/worker/coordinator, no real card, external gateway or AI.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {cardFixture} from './fixture-cards.mjs';
import {linkProjects} from './project-bindings.mjs';
import {publishBindings,predictiveOnly} from './dispatch-bindings.mjs';
import {readFileSync,realpathSync,mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {withSignedGateways} from './fixture-gateways.mjs';
import {withFixtureDatabases} from './fixture-postgres.mjs';
import {resolve,join} from 'node:path';
import {layout,repositoryMatrix,verifyInitialComposition} from './inventory.mjs';

const root=resolve(import.meta.dirname,'..');
const goals=process.argv[2]==='--goals';
const cards=goals||process.argv[2]==='--cards';
const signed=cards||process.argv[2]==='--signed';
const pinned=signed||process.argv[2]==='--pinned';
const forge=join(root,pinned?'products/dev/forge':stable.forge,'apps/api');
const workspace=join(root,pinned?'products/dev/workspace':stable.workspace,'apps/api');
const require=createRequire(join(forge,'package.json'));
const {repositoryTarget}=require(join(workspace,'dist/plugins/environment-management/runtime/product-repository-settings.js'));
const {forgeRunDispatchDigest}=require(join(workspace,'dist/execution/forge-run-contract.js'));
const {mapForgePlanningProject}=require(join(forge,'dist/plugins/codex-ide/project-map.js'));
const execution=name=>require(join(forge,'dist/execution',name+'.js'));
const {composeExecutionHostOperations}=execution('host-adapters');
const {verifiedRepositoryCheckout,repositoryDispatchHost}=execution('repository-checkout');
const {PluginRegistry}=execution('registries');
const {ProjectRegistry}=execution('project-registry');
const {knowledgeRecordAccess}=execution('knowledge-record-host');
const {CardExecutionService}=execution('execution.service');
const hash=text=>createHash('sha256').update(text).digest('hex');
const migration=(host,file)=>readFileSync(join(host,'sql/migrations',file+'.sql'),'utf8');
function assertClean(components){
  for(const c of components){
    const cwd=join(root,c.devCheckout);
    const status=execFileSync('/usr/bin/git',['-c','core.fsmonitor=false','status','--porcelain'],{
      cwd,timeout:5000,encoding:'utf8',env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0'}
    });
    assert.ok(!status,'Checkout DEV alterado em '+c.id);
    const config=join(cwd,'.orbit/orbit.yaml');
    assert.equal(realpathSync(config),config);
  }
}

// The real supervisor input must never be replaced with fixture identities.
function fixtureMount(base,composition,matrix){
  const mount=join(base,'orbit'),storage=join(base,'orbit-repositories');
  mkdirSync(mount);
  mkdirSync(storage,{mode:0o700});
  writeFileSync(join(mount,'orbit.composition.json'),JSON.stringify(composition));
  for(const c of composition.components){
    const repo=join(storage,c.id+'.git'),branch=c.branches.dev;
    const git=(...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null',...args],
      {cwd:mount,stdio:'pipe',timeout:30000,env:{PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_ALLOW_PROTOCOL:'file'}});
    git('init','--bare','-b',branch,repo);
    const commit=matrix.find(row=>row.component===c.id&&row.stage==='dev').commit;
    git('-C',repo,'fetch','--no-tags','--depth=1',resolve(root,'../orbit-repositories',c.id+'.git'),commit+':refs/heads/'+branch);
    git('-C',repo,'worktree','add',join(mount,c.devCheckout),branch);
  }
  return {mount,storage,plans:[],map:{}};
}

// Replace only the provider in this disposable rehearsal. The actual worker,
// project permissions, coordinator, execution policy and scope capture run.
function installGoalFixture(host,fixture){
  const compose=host.composeExecutors;
  host.composeExecutors=(...args)=>{
    const registry=compose(...args);
    const executor=registry.get('codex');
    executor.execute=async input=>{
      const plan=fixture.plans.find(item=>item.targetId===input.projectId);
      assert.ok(plan);
      assert.match(input.runId,/^[a-f0-9-]{36}$/);
      const checkout=join(fixture.storage,'goal-runs',input.runId,'checkout');
      assert.equal(input.action,'implement-feature');
      assert.equal(input.projectRoot,checkout);
      assert.equal(input.workingDirectory,checkout);
      assert.equal(realpathSync(checkout),checkout);
      const isolated=execution('isolated-execution-policy').currentIsolatedExecution();
      assert.equal(isolated?.baseCommit,plan.dev.commit);
      assert.equal(isolated?.root,checkout);
      await execution('workspace-coordinator').assertWorkspaceWriteCoverage(checkout);
      const file=plan.id==='core'?'core-version.json':
        (['forge','workspace'].includes(plan.id)?'':'app/')+'apps/api/src/runtime-identity.ts';
      assert.deepEqual(input.writeScope,[file]);
      const path=join(checkout,file);
      assert.equal(realpathSync(path),path);
      const original=readFileSync(path,'utf8');
      writeFileSync(path,original+(plan.id==='core'?'\n':'\n// isolated Goal fixture\n'));
      return {summary:'Proposta local',outputs:[]};
    };
    return registry;
  };
}

function checkGoal(fixture,c,input,path,file,detail){
  const dir=join(fixture.storage,'goal-runs',input.sourceRunId),checkout=join(dir,'checkout');
  const receipt=JSON.parse(readFileSync(join(dir,'goal.json')));
  const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.fsmonitor=false',...args],
    {cwd,encoding:'utf8',timeout:5000,stdio:'pipe',env:{PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_OPTIONAL_LOCKS:'0'}}).trim();
  assert.equal(receipt.dispatchDigest,input.dispatchDigest);
  assert.equal(receipt.commit,fixture.plans.find(item=>item.id===c.id).dev.commit);
  assert.equal(receipt.sourceCardId,input.sourceCardId);
  assert.equal(receipt.sourceProjectId,input.sourceProjectId);
  assert.equal(receipt.contextManifestId,input.contextManifestId);
  assert.equal(receipt.contextManifestHash,input.contextManifestHash);
  assert.equal(receipt.cardRevision,input.cardRevision);
  assert.equal(git(checkout,'branch','--show-current'),'goal/'+c.id+'/run-'+input.sourceRunId);
  assert.equal(git(checkout,'rev-parse','HEAD'),receipt.commit);
  assert.equal(git(checkout,'diff','--name-only'),file);
  assert.equal(git(path,'status','--porcelain'),'');
  assert.equal(git(path,'rev-parse','HEAD'),receipt.commit);
  assert.equal(git(path,'branch','--show-current'),c.branches.dev);
  assert.ok(JSON.stringify(detail.output.fileScopeEvidence).includes(file));
}

async function rehearse(source,pool,components,fixture,matrix,catalog){
  if(!cards){
    await source.query('CREATE TABLE project_environments(id text PRIMARY KEY);CREATE TABLE boards(id text PRIMARY KEY,project_environment_id text)');
    for(const c of components){
      await source.query('INSERT INTO project_environments VALUES ($1)',[c.projectEnvironmentId]);
      await source.query('INSERT INTO boards VALUES ($1,$2)',[c.id,c.projectEnvironmentId]);
    }
    const files=['348_workspace_product_repositories','349_workspace_repository_environment_binding'];
    if(pinned)files.splice(1,0,'348_workspace_repository_catalog');
    for(const file of files)await source.query(migration(workspace,file));
  }
  await pool.query(migration(forge,'228_workspace_codex_runs'));
  await pool.query('CREATE TABLE users(id uuid PRIMARY KEY,email text,email_verified boolean,disabled boolean);CREATE TABLE ai_projects(id uuid PRIMARY KEY,name text,owner_id uuid,local_path text)');
  const actor=randomUUID(),owner=randomUUID(),email='fixture@example.test';
  const exercise=cards&&await cardFixture(workspace,source,actor,email,repositoryTarget);
  const prepare=pinned||process.argv[2]==='--projects';
  let controller;
  if(prepare){
    const api=join(root,'products/dev/workspace/apps/api/dist');
    const {EnvironmentManagementController}=require(join(api,'api/environment-management.controller.js'));
    const {ProductRepositorySettingsService}=require(join(api,'plugins/environment-management/runtime/product-repository-settings.js'));
    process.env.ORBIT_REPOSITORY_CONTEXT_ROOT=join(root,'.orbit/local/workspace/repository-context');
    if(!cards)await source.query(`CREATE TABLE ai_projects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL,
      name text,local_path text,is_internal_orbit boolean,ai_default_model text,ai_default_effort text,
      created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),UNIQUE(owner_id,local_path))`);
    const adapter={pool:source,one:async(...args)=>(await source.query(...args)).rows[0],query:async(...args)=>(await source.query(...args)).rows};
    const access={require:async user=>assert.equal(user,actor),isRootForAuthorization:async user=>user===actor};
    controller=new EnvironmentManagementController(null,null,access,new ProductRepositorySettingsService(adapter));
  }
  await pool.query('INSERT INTO users VALUES ($1,$2,true,false)',[owner,email]);
  const db={pool,one:async(...args)=>(await pool.query(...args)).rows[0],query:async(...args)=>(await pool.query(...args)).rows};
  const mount=fixture?.mount??root;
  const host=composeExecutionHostOperations(db);
  if(goals)installGoalFixture(host,fixture);
  host.verifyRepository=(target,path)=>verifiedRepositoryCheckout(target,path,root);
  const projects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,host.resourceSecurity);
  const runtime=pinned?repositoryDispatchHost(host,db,{ORBIT_PRODUCT_REPOSITORY_DISPATCH:'enabled',ORBIT_REPOSITORY_ROOT:mount}):host;
  const worker=new CardExecutionService(db,{},projects,{},new PluginRegistry('dev'),runtime);
  const results=[],pending=[];
  for(const c of components){
    let sourceId=randomUUID();
    const targetId=randomUUID(),path=join(mount,c.devCheckout);
    const dev=matrix.find(row=>row.stage==='dev'&&row.component===c.id);
    if(prepare){
      const {commit}=dev;
      const register=()=>controller.prepareRepositoryProject({orbitActor:actor},c.id,{commit});
      const [first,replay]=await Promise.all([register(),register()]);
      assert.deepEqual(first,replay);
      assert.equal(first.branch,c.branches.dev);
      assert.equal(first.component,c.id);
      sourceId=first.projectId;
      const row=(await source.query('SELECT local_path FROM ai_projects WHERE id=$1 AND owner_id=$2',[sourceId,actor])).rows[0];
      assert.equal(row.local_path,join(process.env.ORBIT_REPOSITORY_CONTEXT_ROOT,c.id,commit));
      assert.notEqual(row.local_path,path);
    }
    await pool.query('INSERT INTO ai_projects VALUES ($1,$2,$3,$4)',[targetId,c.id,owner,path]);
    const mapping={ORBIT_FORGE_CODEX_PROJECT_MAP:JSON.stringify({[sourceId]:targetId})};
    const target=mapForgePlanningProject(sourceId,mapping);
    if(fixture){
      fixture.plans.push({id:c.id,dev,sourceId,targetId});
      fixture.map[sourceId]=targetId;
    }
    pending.push({c,path,sourceId,target});
  }
  if(cards){
    const path=join(fixture.storage,'fixture.env');
    writeFileSync(path,'',{mode:0o600,flag:'wx'});
    const map=linkProjects(fixture.storage,fixture.plans,{},path,'',()=>true);
    assert.deepEqual(map,fixture.map);
    assert.equal(readFileSync(path,'utf8').trim(),'ORBIT_FORGE_CODEX_PROJECT_MAP='+JSON.stringify(map));
    await pool.query(migration(forge,'227_workspace_dispatch'));
    const verifyGoal=goals?(c,input,path,file,detail)=>checkGoal(fixture,c,input,path,file,detail):undefined;
    return withSignedGateways({workspace,forge,source,db,actor,owner,projects,worker,map,cards,goals},
      gateway=>exercise(gateway,pending,worker,verifyGoal));
  }
  if(fixture){
    const current=fixture.plans.map(p=>({...p,targetId:randomUUID()}));
    const map=Object.fromEntries(current.map(p=>[p.sourceId,p.targetId]));
    publishBindings(fixture.storage,current,map,()=>true);
  }
  if(signed){
    await source.query(migration(workspace,'228_forge_run_authorization'));
    await pool.query(migration(forge,'227_workspace_dispatch'));
    return withSignedGateways({workspace,forge,source,db,actor,owner,projects,worker,map:fixture.map},execute);
  }
  return execute();

  async function execute(gateway){
    for(const {c,path,sourceId,target} of pending){
      const file=c.id==='core'?'core-version.json':
        (['forge','workspace'].includes(c.id)?'':'app/')+'apps/api/src/runtime-identity.ts';
      const prompt='Leitura da identidade do componente';
      const input={sourceRuntime:'prod',sourceProjectId:sourceId,sourceRunId:randomUUID(),sourceCardId:randomUUID(),actorId:actor,
        cardRevision:1,developmentFacetRevision:1,developmentFacetHash:hash(c.id),contextManifestId:randomUUID(),
        contextManifestHash:hash(sourceId),promptHash:hash(prompt),title:prompt,prompt,workingDirectory:'.',
        action:'execute',executor:'plugin',writeScope:[file],permissions:['filesystem.read'],repositoryTarget:await repositoryTarget(source,c.id),
        integrations:[{plugin:'filesystem',action:'read',config:{path:file}}]};
      input.dispatchDigest=forgeRunDispatchDigest(input);
      let authorizations=0;
      const auth=Object.fromEntries(['actorId','sourceRunId','sourceCardId','sourceProjectId','cardRevision','developmentFacetRevision',
        'developmentFacetHash','contextManifestId','contextManifestHash','promptHash','dispatchDigest'].map(key=>[key,input[key]]));
      auth.operation='authorize_run';
      const authorize=async request=>{
        assert.deepEqual(request,auth);
        assert.deepEqual(await repositoryTarget(source,c.id),input.repositoryTarget);
        authorizations++;
        return {authorized:true,actorEmail:email,dispatchDigest:input.dispatchDigest};
      };
      if(gateway)gateway.setAuthorizer(authorize);
      else host.authorizeWorkspaceRun=authorize;
      const envelope={actorId:actor,actorEmail:email,projectId:sourceId};
      await assert.rejects(runtime.verifyRepository(input.repositoryTarget,join(mount,c.homCheckout)));
      await assert.rejects(runtime.verifyRepository(input.repositoryTarget,join(mount,catalog.find(peer=>peer.id!==c.id).devCheckout)));
      if(gateway){
        if(c===components[0]){
          await assert.rejects(gateway.call({...envelope,operation:'run_enqueue',projectId:randomUUID(),run:input}),error=>error.getStatus()===403);
          assert.equal(authorizations,0);
        }
        await gateway.call({...envelope,operation:'run_enqueue',run:input});
        assert.equal(authorizations,1);
        authorizations=0;
      }else await worker.acceptWorkspaceRun(input,target);
      const run=await worker.workspaceRuns.claim();
      assert.equal(run.source_run_id,input.sourceRunId);
      if(fixture&&c===components[0]){
        await assert.rejects(runtime.authorizeWorkspaceRun(auth,input.sourceRunId),/Vínculo DEV/);
        const invalid=join(fixture.storage,'dispatch.json');
        rmSync(invalid);
        publishBindings(fixture.storage,fixture.plans,fixture.map,()=>true);
        assert.equal(authorizations,1);
        authorizations=0;
      }
      await worker.processWorkspaceRun(run);
      assert.equal(await worker.workspaceRunDetail(randomUUID(),input.sourceRunId,target),null);
      const detail=gateway?await gateway.call({...envelope,operation:'run_read',sourceRunId:input.sourceRunId}):
        await worker.workspaceRunDetail(actor,input.sourceRunId,target);
      if(detail.status!=='success'){
        results.push({id:c.id,status:detail.status,reason:detail.error?.slice(0,140)});
        continue;
      }
      assert.equal(authorizations,3);
      const fileHash=hash(readFileSync(join(path,file)));
      if(prepare){
        const {local_path:context}=(await source.query('SELECT local_path FROM ai_projects WHERE id=$1',[sourceId])).rows[0];
        assert.equal(hash(readFileSync(join(context,file))),fileHash);
      }
      assert.equal(detail.output.outputs[1].value.reads[0].sha256,fileHash);
      results.push({id:c.id,status:'verified',authorizations,file,fileHash,...(gateway?{signedEnqueue:true,signedRead:true}:{})});
    }
    if(prepare)assert.equal((await source.query('SELECT count(*) FROM ai_projects')).rows[0].count,String(components.length));
    return results;
  }
}

async function verifyQueue(){
  verifyInitialComposition(root);
  const before=repositoryMatrix(root);
  const {composition}=layout(root);
  const writable=composition.components.filter(c=>!predictiveOnly(c.id));
  assertClean(composition.components);
  await withFixtureDatabases(async (source,forge)=>{
    const base=pinned?mkdtempSync(join(tmpdir(),'orbit-pinned-queue-')):null;
    let rows;
    try{
      const fixture=base?fixtureMount(base,composition,before):null;
      rows=await rehearse(source,forge,writable,fixture,before,composition.components);
    }finally{if(base)rmSync(base,{recursive:true,force:true});}
    assert.deepEqual(repositoryMatrix(root),before);
    assertClean(composition.components);
    if(rows.every(row=>row.status==='verified'))assert.equal(new Set(rows.map(row=>row.fileHash)).size,writable.length);
    console.log(JSON.stringify(rows,null,2));
    if(rows.some(row=>row.status!=='verified'))process.exitCode=1;
  });
}
if(process.argv[1]===import.meta.filename){
  if(process.argv.length>3||process.argv[2]&&!['--projects','--pinned','--signed','--cards','--goals'].includes(process.argv[2]))throw Error('Use --projects, --pinned, --signed, --cards, --goals or no argument');
  await verifyQueue();
}
