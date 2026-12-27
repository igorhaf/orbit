// Local rehearsal only. Separate disposable databases, synthetic identities,
// actual Forge queue/worker/coordinator, no real card, network gateway or AI.
import assert from 'node:assert/strict';
import {createHash,randomUUID,randomInt} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {layout,repositoryMatrix,verifyInitialComposition} from './inventory.mjs';

const root=resolve(import.meta.dirname,'..');
const forge=join(root,'forge/app/apps/api'),workspace=join(root,'workspace/app/apps/api');
const require=createRequire(join(forge,'package.json'));
const {Pool}=require('pg');
const {repositoryTarget}=require(join(workspace,'dist/plugins/environment-management/runtime/product-repository-settings.js'));
const {forgeRunDispatchDigest}=require(join(workspace,'dist/execution/forge-run-contract.js'));
const {mapForgePlanningProject}=require(join(forge,'dist/plugins/codex-ide/project-map.js'));
const execution=name=>require(join(forge,'dist/execution',name+'.js'));
const {composeExecutionHostOperations}=execution('host-adapters');
const {verifiedRepositoryCheckout}=execution('repository-checkout');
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

async function rehearse(source,pool,components){
  await source.query('CREATE TABLE project_environments(id text PRIMARY KEY);CREATE TABLE boards(id text PRIMARY KEY,project_environment_id text)');
  for(const c of components){
    await source.query('INSERT INTO project_environments VALUES ($1)',[c.projectEnvironmentId]);
    await source.query('INSERT INTO boards VALUES ($1,$2)',[c.id,c.projectEnvironmentId]);
  }
  for(const file of ['348_workspace_product_repositories','349_workspace_repository_environment_binding'])
    await source.query(migration(workspace,file));
  await pool.query(migration(forge,'228_workspace_codex_runs'));
  await pool.query('CREATE TABLE users(id uuid PRIMARY KEY,email text,email_verified boolean,disabled boolean);CREATE TABLE ai_projects(id uuid PRIMARY KEY,name text,owner_id uuid,local_path text)');
  const actor=randomUUID(),owner=randomUUID(),email='fixture@example.test';
  const prepare=process.argv[2]==='--projects';
  let controller;
  if(prepare){
    const api=join(root,'products/dev/workspace/apps/api/dist');
    const {EnvironmentManagementController}=require(join(api,'api/environment-management.controller.js'));
    const {ProductRepositorySettingsService}=require(join(api,'plugins/environment-management/runtime/product-repository-settings.js'));
    process.env.ORBIT_REPOSITORY_CONTEXT_ROOT=join(root,'workspace/data/repository-context');
    await source.query(`CREATE TABLE ai_projects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL,
      name text,local_path text,is_internal_orbit boolean,ai_default_model text,ai_default_effort text,
      created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),UNIQUE(owner_id,local_path))`);
    const adapter={pool:source,one:async(...args)=>(await source.query(...args)).rows[0],query:async(...args)=>(await source.query(...args)).rows};
    const access={require:async user=>assert.equal(user,actor),isRootForAuthorization:async user=>user===actor};
    controller=new EnvironmentManagementController(null,null,access,new ProductRepositorySettingsService(adapter));
  }
  await pool.query('INSERT INTO users VALUES ($1,$2,true,false)',[owner,email]);
  const db={pool,one:async(...args)=>(await pool.query(...args)).rows[0],query:async(...args)=>(await pool.query(...args)).rows};
  const host=composeExecutionHostOperations(db);
  host.verifyRepository=(target,path)=>verifiedRepositoryCheckout(target,path,root);
  const projects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,host.resourceSecurity);
  const worker=new CardExecutionService(db,{},projects,{},new PluginRegistry('dev'),host);
  const results=[];
  for(const c of components){
    let sourceId=randomUUID();
    const targetId=randomUUID(),path=join(root,c.devCheckout);
    if(prepare){
      const {commit}=repositoryMatrix(root).find(row=>row.stage==='dev'&&row.component===c.id);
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
    host.authorizeWorkspaceRun=async request=>{
      assert.equal(request.dispatchDigest,input.dispatchDigest);
      assert.equal(request.actorId,actor);
      assert.equal(request.sourceProjectId,sourceId);
      assert.deepEqual(await repositoryTarget(source,c.id),input.repositoryTarget);
      authorizations++;
      return {actorEmail:email};
    };
    await assert.rejects(host.verifyRepository(input.repositoryTarget,join(root,c.homCheckout)));
    await assert.rejects(host.verifyRepository(input.repositoryTarget,join(root,components.find(peer=>peer!==c).devCheckout)));
    await worker.acceptWorkspaceRun(input,target);
    const run=await worker.workspaceRuns.claim();
    assert.equal(run.source_run_id,input.sourceRunId);
    await worker.processWorkspaceRun(run);
    assert.equal(await worker.workspaceRunDetail(randomUUID(),input.sourceRunId,target),null);
    const detail=await worker.workspaceRunDetail(actor,input.sourceRunId,target);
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
    results.push({id:c.id,status:'verified',authorizations,file,fileHash});
  }
  if(prepare)assert.equal((await source.query('SELECT count(*) FROM ai_projects')).rows[0].count,String(components.length));
  return results;
}

async function verifyQueue(){
  verifyInitialComposition(root);
  const before=repositoryMatrix(root);
  const {composition}=layout(root);
  assertClean(composition.components);
  const bin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
  const home=mkdtempSync(join(tmpdir(),'orbit-queue-')),port=randomInt(20000,60000);
  const pg=(name,...args)=>execFileSync(join(bin,name),args,{cwd:home,env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout:30000,stdio:'pipe'});
  let started=false;
  const pools=[];
  try{
    pg('initdb','-D','db','--no-sync','-A','trust','-U','fixture','--locale=C','--encoding=UTF8');
    pg('pg_ctl','-D','db','-l','server.log','-w','-o',`-k ${home} -p ${port} -c listen_addresses='' -c shared_buffers=12MB -c unix_socket_permissions=0700`,'start');
    started=true;
    for(const database of ['workspace_fixture','forge_fixture']){
      pg('createdb','-h',home,'-p',String(port),'-U','fixture',database);
      pools.push(new Pool({host:home,port,user:'fixture',database,max:3,connectionTimeoutMillis:3000,statement_timeout:5000,ssl:false}));
    }
    const rows=await rehearse(...pools,composition.components);
    assert.deepEqual(repositoryMatrix(root),before);
    assertClean(composition.components);
    if(rows.every(row=>row.status==='verified'))assert.equal(new Set(rows.map(row=>row.fileHash)).size,composition.components.length);
    console.log(JSON.stringify(rows,null,2));
    if(rows.some(row=>row.status!=='verified'))process.exitCode=1;
  }finally{
    await Promise.all(pools.map(pool=>pool.end()));
    if(started)pg('pg_ctl','-D','db','-m','fast','-w','stop');
    rmSync(home,{recursive:true,force:true});
  }
}
if(process.argv[1]===import.meta.filename){
  if(process.argv.length>3||process.argv[2]&&process.argv[2]!=='--projects')throw Error('Use --projects or no argument');
  await verifyQueue();
}
