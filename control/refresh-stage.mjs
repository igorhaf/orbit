// Same-user Control maintenance command. No arbitrary DSNs, product paths or
// SQL are accepted. The production connection is always read-only.
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {forgeApi} from '../tools/orbit/host-sources.mjs';
import {runtimeEnvironment} from '../tools/orbit/plugin-state.mjs';
import {plans,stageBase,root,check,stageEnvironment} from './stage-layout.mjs';
import {pendingSet,verifyInitialComposition,repositoryMatrix} from './inventory.mjs';
import {verifyStage,checkStageIdentity} from './prepare-stages.mjs';
import {ensureStageCatalog,projectNames as projects} from './stage-catalog.mjs';
import {inspectEndpoint} from './native-traffic.mjs';
import {readSample,planSample,applySample,digest} from './stage-sample.mjs';

const require=createRequire(forgeApi),{Client}=require('pg');
const sourceNames=new Map([['workspace','orbit_native_prod'],['forge','orbit_native_dev']]);
export function selection(args){
  const [mode,slot,pin]=args;
  check(['--plan','--group','--prepare','--apply'].includes(mode)&&
    /^(workspace|forge)-(dev|hom)$/.test(slot)&&
    (mode!=='--prepare'||slot.startsWith('workspace-'))&&
    (mode==='--plan'?args.length===2:args.length===3&&/^[a-f0-9]{64}$/.test(pin)),'invalid-stage-refresh-command');
  return {mode,slot,pin};
}

export function sourceOptions(component,env){
  const url=new URL(env.DATABASE_URL),database=sourceNames.get(component);
  check(database&&(!env.ORBIT_STAGE||env.ORBIT_STAGE==='prod')&&['postgresql:','postgres:'].includes(url.protocol)&&
    ['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&url.pathname==='/'+database&&
    !url.search&&!url.hash&&url.username&&url.password,'invalid-production-source');
  return {host:url.hostname==='[::1]'?'::1':'127.0.0.1',port:Number(url.port||5432),database,
    user:decodeURIComponent(url.username),password:decodeURIComponent(url.password)};
}

const options={application_name:'orbit-control-stage-sample',connectionTimeoutMillis:3000,
  statement_timeout:8000,lock_timeout:1500,idle_in_transaction_session_timeout:30000,
  options:'-c default_transaction_read_only=on -c search_path=pg_catalog',ssl:false};
async function snapshot(plan,cluster){
  const runtime=JSON.parse(readFileSync(join(root,'orbit.workspace.json'))).runtimes.find(r=>r.id===plan.runtime);
  const source=sourceOptions(plan.component,runtimeEnvironment(root,runtime));
  const db=new Client({...options,...source});
  try{
    await db.connect();
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows:[identity]}=await db.query(`SELECT current_database() AS db,current_user AS role,
      inet_server_port() AS port,host(inet_server_addr()) AS addr,(SELECT oid FROM pg_database WHERE datname=current_database()) AS oid`);
    check(identity.db===source.database&&identity.role===source.user&&identity.port===source.port&&
      identity.addr===source.host&&identity.db!==plan.database,'production-identity-mismatch');
    const scope=digest([identity,plan.slot,cluster]);
    const sample=await readSample(db,plan.slot,scope,projects);
    await db.query('ROLLBACK');
    return {scope,sample};
  }finally{await db.end();}
}

// Only explicitly paired local Workspace profiles use the owner's existing
// login. Never write the production password into a second credentials file.
export function stageOwnerLogin(plan,env){
  const email=env.ORBIT_BOOTSTRAP_ROOT_EMAIL,password=env.ORBIT_BOOTSTRAP_ROOT_PASSWORD;
  if(password!=='workspace-owner://local')return {email,password};
  check(plan.component==='workspace'&&['dev','hom'].includes(plan.stage)&&plan.slot==='workspace-'+plan.stage,'invalid-owner-reference');
  const runtime=JSON.parse(readFileSync(join(root,'orbit.workspace.json'))).runtimes.find(r=>r.id==='prod');
  const source=runtimeEnvironment(root,runtime);
  check(source.ORBIT_BOOTSTRAP_ROOT_EMAIL===email&&source.ORBIT_BOOTSTRAP_ROOT_PASSWORD,'unexpected-workspace-owner');
  return {email,password:source.ORBIT_BOOTSTRAP_ROOT_PASSWORD};
}

async function prepareDestination(plan,db,proposal){
  const {owner}=proposal;
  const stage=join(stageBase,plan.slot);
  const path=join(stage,'acesso-'+plan.stage+'.env');
  const info=lstatSync(path);
  check(info.isFile()&&info.nlink===1&&info.uid===process.getuid()&&!(info.mode&0o077)&&realpathSync(path)===path,'invalid-stage-login');
  const env=require('dotenv').parse(readFileSync(path));
  const {email,password}=stageOwnerLogin(plan,env);
  check(email&&password&&(await db.query('SELECT 1 FROM public.users WHERE id=$1 AND lower(email)=lower($2)',[owner,email])).rowCount===1,'wrong-stage-owner');
  const endpoint={port:plan.apiPort,channel:'api',expected:{cwd:join(root,plan.app,'apps/api'),unit:'orbita-'+plan.slot+'-api.service'}};
  const identity=await inspectEndpoint(endpoint);
  const pid=execFileSync('/usr/bin/systemctl',['--user','show',endpoint.expected.unit,'-p','MainPID','--value'],
    {encoding:'utf8',timeout:3000,stdio:'pipe'}).trim();
  check(/^[1-9][0-9]+$/.test(pid),'stage-api-unit-required');
  const processEnv=readFileSync('/proc/'+pid+'/environ','utf8').split('\0');
  check(processEnv.includes('ORBIT_STAGE='+plan.stage)&&
    processEnv.includes('DATABASE_URL='+stageEnvironment(plan,'api').DATABASE_URL),'stage-api-database-mismatch');
  const data=join(stage,'data');
  check(processEnv.includes('ORBIT_ROOT_DIR='+data)&&!processEnv.some(v=>v.startsWith('ORBIT_ENVIRONMENT_CATALOG=')),'wrong-stage-catalog');
  if(plan.component==='workspace')ensureStageCatalog(data,plan.stage,plans());
  async function post(route,body,token){
    await inspectEndpoint({...endpoint,identity});
    const response=await fetch('http://127.0.0.1:'+plan.apiPort+route,{method:'POST',redirect:'error',
      headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},
      body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
    check(response.ok,route==='/auth/login'?'stage-login-rejected':'stage-api-rejected');
    return response.json();
  }
  if(proposal.summary.action==='group')return createStageGroup(db,owner,post,{email,password});
  return createSampleBoards(db,proposal,post,{email,password});
}

export async function createStageGroup(db,owner,post,login){
  const {user,token}=await post('/auth/login',login);
  check(user?.is_root&&user.id===owner&&token,'wrong-stage-login');
  const groups=()=>db.query('SELECT id FROM public.workspaces WHERE owner_id=$1 LIMIT 2',[owner]);
  check((await groups()).rowCount===0,'sample-plan-changed');
  const created=await post('/workspaces',{name:'Grupo de teste'},token);
  const after=await groups();
  check(after.rowCount===1&&after.rows[0].id===created.id,'stage-group-unconfirmed');
}

export async function createSampleBoards(db,{owner,group,missing},post,login){
  const {user,token}=await post('/auth/login',login);
  check(user?.is_root&&user.id===owner&&token,'wrong-stage-login');
  for(const b of missing){
    const current=(await db.query('SELECT name FROM public.project_environments WHERE id=$1',[b.project])).rows[0];
    const board=await post('/boards',{workspace_id:group,title:b.title,project_environment_id:b.project,
      project_environment_name:current?.name??projects.get(b.project)},token);
    check((await db.query(`SELECT 1 FROM public.boards WHERE id=$1 AND owner_id=$2 AND workspace_id=$3
      AND project_environment_id=$4 AND title=$5`,[board.id,owner,group,b.project,b.title])).rowCount===1,'stage-board-missing');
  }
}

export async function refresh(args){
  const {slot,mode,pin}=selection(args);
  verifyInitialComposition();
  const matrix=repositoryMatrix(root),plan=plans(matrix).find(p=>p.slot===slot);
  const unchanged=()=>check(!pendingSet(root)&&isDeepStrictEqual(matrix,repositoryMatrix(root)),'stage-revision-changed');
  unchanged();
  const {record,online}=await verifyStage(plan);
  check(online,'stage-offline');
  const {scope,sample}=await snapshot(plan,record.cluster);
  const context={slot,scope,commit:plan.commit,supervisor:matrix[0].commit};
  const db=new Client({...options,connectionString:stageEnvironment(plan,'api').DATABASE_URL});
  try{
    await db.connect();
    const state=(await db.query(`SELECT current_database() AS db,current_user AS role,
      current_setting('port')::int AS port,current_setting('listen_addresses') AS network,
      inet_server_addr() IS NULL AS local,current_setting('orbit.identity_namespace') AS namespace,
      current_setting('transaction_read_only') AS readonly,pg_is_in_recovery() AS recovery,
      session_user=current_user AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AS restricted FROM pg_roles WHERE rolname=current_user`)).rows[0];
    checkStageIdentity(plan,state);
    check(realpathSync('/proc/'+db.processID+'/cwd')===join(stageBase,slot,'pgdata'),'wrong-stage-cluster');
    check((await db.query("SELECT pg_try_advisory_lock(hashtext('orbit_stage_sync')) AS held")).rows[0].held,'stage-sync-busy');
    await db.query(mode==='--apply'?'BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE':'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const proposal=await planSample(db,context,sample);
    const {summary}=proposal;
    unchanged();
    if(mode==='--plan'){
      const next=summary.action==='review'?'Revise as alterações locais antes de atualizar.':
        summary.action==='current'?'Nenhuma alteração para aplicar.':
        'node control/refresh-stage.mjs --'+summary.action+' '+slot+' '+summary.pin;
      return {...summary,next};
    }
    check(summary.pin===pin&&mode==='--'+summary.action,'sample-plan-changed');
    if(mode==='--prepare'||mode==='--group'){
      await db.query('ROLLBACK');
      await prepareDestination(plan,db,proposal);
      if(mode==='--group')return {slot,groupCreated:true,next:'node control/refresh-stage.mjs --plan '+slot};
      return {slot,prepared:proposal.missing.length,next:'node control/refresh-stage.mjs --plan '+slot};
    }
    await db.query('SET LOCAL search_path=pg_catalog,public');
    await applySample(db,proposal,pin);
    check((await planSample(db,context,sample)).summary.action==='current','sample-verification-failed');
    unchanged();
    await db.query('COMMIT');
    return {...summary,applied:true};
  }finally{await db.end();}
}
if(process.argv[1]===import.meta.filename)refresh(process.argv.slice(2)).then(result=>{
  console.log(JSON.stringify(result,null,2));
}).catch(error=>{
  // Never emit a database error, connection string, or API response body.
  console.error(/^[a-z]+(?:-[a-z]+)+$/.test(error.message)?error.message:'stage-refresh-failed');
  process.exitCode=1;
});
