// Exercise the compiled DEV API over loopback, including the real guards and
// login flow. No host credentials, persistent database or product worktree writes.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,readlinkSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as sleep} from 'node:timers/promises';
import {ensureStageCatalog} from './stage-catalog.mjs';
import {createSampleBoards} from './refresh-stage.mjs';
import {withFixtureDatabases} from './fixture-postgres.mjs';
import {layout,repositoryMatrix,verifyDispatchInputs} from './inventory.mjs';
import {exportContexts} from './context-export.mjs';
import {plans,stageEnvironment} from './stage-layout.mjs';
import {stageVersions} from './stage-versions.mjs';
import {promotionStatus,writeProjection} from './board-promotions.mjs';
import {checkRegistration,workspaceState} from './project-bindings.mjs';

const root=resolve(import.meta.dirname,'..');
const workspace=join(root,'products/dev/workspace'),api=join(workspace,'apps/api');
const require=createRequire(join(api,'package.json'));
const secret=()=>randomBytes(32).toString('hex');

async function initialize(pool,home){
  assert.equal((await pool.query('select current_database() as name')).rows[0].name,'workspace_fixture');
  const client=await pool.connect();
  const password=secret(),email='root@example.test',member='member@example.test';
  try{
    await client.query('BEGIN');
    await client.query("SET LOCAL orbit.identity_namespace='DEV'");
    for(const file of ['schema.sql','pre-022-compat.sql'])await client.query(readFileSync(join(api,'sql',file),'utf8'));
    const {applyVersionedMigrations}=require(join(home,'dist/migrations.js'));
    await applyVersionedMigrations(client,join(api,'sql/migrations'));
    const hash=await require('bcryptjs').hash(password,12);
    await client.query("INSERT INTO users(name,email,password_hash,email_verified,is_root) VALUES ('Root',$1,$3,true,true),('Member',$2,$3,true,false)",[email,member,hash]);
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  return {email,member,password};
}

// Only accept an ephemeral loopback listener owned by our child.
function listener(pid){
  const fds='/proc/'+pid+'/fd';
  const sockets=new Set(readdirSync(fds).map(fd=>{
    try{return readlinkSync(join(fds,fd))}catch(error){if(error.code!=='ENOENT')throw error}
  }));
  const rows=readFileSync('/proc/'+pid+'/net/tcp','utf8').trim().split('\n').slice(1)
    .map(line=>line.trim().split(/\s+/)).filter(row=>row[3]==='0A'&&sockets.has('socket:['+row[9]+']'));
  if(!rows.length)return;
  assert.equal(rows.length,1);
  assert.match(rows[0][1],/^0100007F:[\dA-F]{4}$/);
  return parseInt(rows[0][1].slice(-4),16);
}

async function serve(home,stage,pool,run){
  const {host,port,user,database}=pool.options;
  const modules=[join(api,'node_modules'),join(workspace,'node_modules')];
  const env={...stage,NODE_PATH:modules.join(':'),API_PORT:'0',JWT_SECRET:secret(),
    ORBIT_REPOSITORY_CONTEXT_ROOT:join(home,'context'),
    DATABASE_URL:'postgresql://'+user+'@localhost:'+port+'/'+database+'?host='+encodeURIComponent(host)};
  const child=spawn(process.execPath,['--permission',...[home,...modules,'/dev/null'].map(p=>'--allow-fs-read='+p),
    '--allow-fs-write='+join(home,'data'),'--disable-warning=ExperimentalWarning','dist/main.js'],
    {cwd:home,env,stdio:['ignore','ignore','pipe']});
  // Do not copy credentials, SQL parameters or application logs into evidence.
  child.stderr.resume();
  const done=new Promise(resolve=>{child.once('exit',resolve);child.once('error',resolve)});
  try{
    for(let i=0;i<200;i++){
      if(child.exitCode!==null||child.signalCode!==null||!child.pid)throw Error('workspace-api-exit '+String(child.exitCode??child.signalCode));
      const port=listener(child.pid);
      if(port)return await run(async(method,path,body,token,status)=>{
        assert.equal(listener(child.pid),port);
        const response=await fetch('http://127.0.0.1:'+port+path,{method,body:JSON.stringify(body),
          headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},
          signal:AbortSignal.timeout(8000),redirect:'error'});
        const result=await response.json();
        if(status==='status-only')return response.status;
        assert.equal(response.status,status,method+' '+path+' HTTP '+response.status);
        return result;
      });
      await sleep(100);
    }
    throw Error('workspace-api-timeout');
  }finally{
    child.kill('SIGTERM');
    const timer=setTimeout(()=>child.kill('SIGKILL'),5000);
    try{await done}finally{clearTimeout(timer)}
  }
}

async function checkApi(request,account,pool,components,matrix){
  const path='/environment-management/repositories';
  await request('GET',path,undefined,null,401);
  const login=async email=>{
    const {user,token}=await request('POST','/auth/login',{email,password:account.password},null,201);
    assert.equal(user.is_root,email===account.email);
    assert.ok(token);
    return {token,id:user.id};
  };
  const admin=await login(account.email),member=await login(account.member);
  const versionsPath='/environment-management/versions';
  await request('GET',versionsPath,undefined,null,401);
  const {snapshot}=await request('GET',versionsPath,undefined,admin.token,200);
  assert.equal(snapshot.supervisor,matrix[0].commit);
  assert.equal(snapshot.products.length,components.length);
  for(const item of snapshot.products){
    assert.deepEqual(item.versions.map(row=>row.stage),['dev','hom','prod']);
    for(const row of item.versions){
      assert.equal(row.commit,matrix.find(r=>r.stage===row.stage&&r.component===item.id).commit);
      assert.deepEqual(row.waiting,row.stage==='dev'?[]:promotionStatus(matrix,item.id,row.stage).waiting);
      assert.equal(row.running,null);
    }
  }
  const list=async()=> (await request('GET',path,undefined,admin.token,200)).repositories;
  const initial=await list();
  assert.equal(initial.length,components.length);
  const results=[];
  for(const c of components){
    assert.equal(workspaceState(c,initial),false);
    const url=path+'/'+c.id;
    const settings={remoteUrl:c.remote,devBranch:c.branches.dev,homBranch:c.branches.hom,prodBranch:c.branches.prod};
    await request('PUT',url,settings,member.token,403);
    await request('PUT',url,{...settings,devBranch:c.branches.prod},admin.token,400);
    await request('PUT',url,{...settings,remoteUrl:'https://user:password@example.test/private.git'},admin.token,400);
    await request('PUT',url,settings,admin.token,200);
  }
  const registration=await checkRegistration(components,(route,body,method,statusOnly)=>
    request(method,route,body,admin.token,statusOnly?'status-only':200));
  assert.deepEqual(registration,{catalog:components.length,route:'invalid-input-rejected',status:400});
  assert.equal((await pool.query('SELECT count(*)::int AS count FROM ai_projects')).rows[0].count,0);
  for(const c of components){
    const row=matrix.find(r=>r.component===c.id&&r.stage==='dev');
    const project=path+'/'+c.id+'/project';
    const commit=row.commit;
    await request('POST',project,{commit},member.token,403);
    await request('POST',project,{commit:'0'.repeat(40)},admin.token,409);
    await request('POST',project,{commit,local_path:c.checkout},admin.token,400);
    const created=await request('POST',project,{commit},admin.token,201);
    assert.equal(created.component,c.id);
    assert.equal(created.commit,commit);
    assert.equal(created.branch,row.branch);
    assert.ok(created.projectId);
    const again=await request('POST',project,{commit},admin.token,201);
    assert.deepEqual(again,created);
    const result=await pool.query('SELECT owner_id,local_path,is_internal_orbit FROM ai_projects WHERE id=$1',[created.projectId]);
    assert.equal(result.rows[0].owner_id,admin.id);
    assert.equal(result.rows[0].local_path,join(account.home,'context',c.id,commit));
    assert.equal(result.rows[0].is_internal_orbit,['workspace','forge','core'].includes(c.id));
    const settingsRow=await pool.query('SELECT updated_by FROM workspace_product_repositories WHERE component_id=$1',[c.id]);
    assert.equal(settingsRow.rows[0].updated_by,admin.id);
    results.push({id:c.id,branch:row.branch,commit,remoteConfigured:Boolean(c.remote),registered:true,
      idempotent:true,staleRejected:true,memberDenied:true});
  }
  const after=await list();
  assert.equal(after.length,components.length);
  assert.ok(components.every(c=>workspaceState(c,after)===Boolean(c.remote)));
  assert.equal((await pool.query('SELECT count(*)::int AS count FROM ai_projects')).rows[0].count,components.length);
  // Test the same authenticated preparation used by Control on a blank stage.
  const group=(await pool.query("INSERT INTO workspaces(owner_id,name) VALUES($1,'Fixture') RETURNING id",[admin.id])).rows[0].id;
  const missing=components.map(c=>({project:c.projectEnvironmentId,title:'Base de teste · '+c.id}));
  await createSampleBoards(pool,{owner:admin.id,group,missing},
    (path,body,token)=>request('POST',path,body,token,201),{email:account.email,password:account.password});
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM boards WHERE workspace_id=$1',[group])).rows[0].n,missing.length);
  return results;
}

async function verify(){
  const matrix=repositoryMatrix(),{composition}=layout(root);
  verifyDispatchInputs(root,matrix);
  exportContexts(false,true);
  const plan=plans(matrix).find(p=>p.slot==='workspace-dev');
  const base=mkdtempSync(join(tmpdir(),'orbit-workspace-http-'));
  try{
    const home=join(base,plan.slot),stage=stageEnvironment(plan,'api',base);
    for(const part of ['','data','home','tmp','backups'])mkdirSync(join(home,part),{mode:0o700});
    ensureStageCatalog(stage.ORBIT_ROOT_DIR,plan.stage,plans(matrix));
    const versions=stageVersions(root,layout(root).storage,composition,matrix);
    const boards=composition.components.map(c=>({environment:c.projectEnvironmentId,
      stages:['hom','prod'].map(to=>promotionStatus(matrix,c.id,to))}));
    writeProjection(stage.ORBIT_ROOT_DIR,JSON.stringify({checkedAt:new Date().toISOString(),boards,versions}));
    const contexts=join(root,'.orbit/local/workspace/repository-context');
    mkdirSync(join(home,'context'),{mode:0o700});
    for(const row of matrix.filter(r=>r.stage==='dev')){
      const dir=join(home,'context',row.component);
      mkdirSync(dir,{mode:0o700});
      cpSync(join(contexts,row.component,row.commit),join(dir,row.commit),{recursive:true});
    }
    cpSync(join(contexts,'current.json'),join(home,'context/current.json'));
    execFileSync(process.execPath,[join(workspace,'node_modules/typescript/bin/tsc'),'-p','tsconfig.json','--outDir',join(home,'dist')],
      {cwd:api,timeout:180000,env:{HOME:home,PATH:'/usr/bin:/bin'},stdio:'inherit'});
    cpSync(join(api,'core-version.json'),join(home,'core-version.json'));
    for(const asset of ['knowledge-lexical.js','knowledge-record-contract.js'])
      cpSync(join(api,'src/execution',asset),join(home,'dist/execution',asset));
    const results=await withFixtureDatabases(async pool=>{
      const account=await initialize(pool,home);
      return serve(home,stage,pool,async request=>{
        const report=JSON.parse(readFileSync(stage.ORBIT_COMPATIBILITY_REPORT));
        assert.deepEqual(report.core,JSON.parse(readFileSync(join(api,'core-version.json'))));
        assert.ok(report.plugins.length>0);
        writeFileSync(stage.ORBIT_PLATFORM_MAINTENANCE_FILE,'{}',{flag:'wx',mode:0o600});
        await request('POST','/auth/login',{},null,503);
        rmSync(stage.ORBIT_PLATFORM_MAINTENANCE_FILE);
        return checkApi(request,{...account,home},pool,composition.components,matrix);
      });
    });
    verifyDispatchInputs(root,matrix);
    assert.deepEqual(repositoryMatrix(),matrix);
    return {supervisor:matrix[0].commit,results,registrationChecked:true,sampleBoards:composition.components.length,isolatedReport:true,maintenanceVerified:true,activated:false};
  }finally{rmSync(base,{recursive:true,force:true})}
}
if(process.argv[1]===import.meta.filename){
  // cpSync creates nested directories using the process mask. The API
  // requires owner-only context trees, including every nested directory.
  process.umask(0o077);
  console.log(JSON.stringify(await verify(),null,2));
}
