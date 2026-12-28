import {createRequire} from 'node:module';
import {readFileSync,realpathSync,statSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {runtimeEnvironment,runtimeEnvironmentPath} from './plugin-state.mjs';
import {loadComposition} from './composition-manifest.mjs';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const digest=value=>createHash('sha256').update(value).digest('hex');
export function parsePlanningMap(raw){
  const map=JSON.parse(raw||'{}');
  if(!map||typeof map!=='object'||Array.isArray(map)||Object.entries(map).some(([key,value])=>!uuid.test(key)||typeof value!=='string'||!uuid.test(value)))throw new Error('Invalid explicit planning project map.');
  return map;
}

export function planningMapPlan(source,target,map,root,components=[]){
  const byTarget=new Map(target.map(row=>[row.id,row]));
  const bySource=new Map(source.map(row=>[row.id,row]));
  const changes=[],blocked=[],kept=[];
  const inside=path=>path===root||path?.startsWith(root+sep);
  for(const row of source){
    const mapped=byTarget.get(map[row.id]);
    const active=row.environments.length>0;
    if(!active){
      if(map[row.id]&&!mapped)changes.push({kind:'remove-stale-inactive',sourceId:row.id,name:row.name,oldTargetId:map[row.id]});
      else if(map[row.id])kept.push({sourceId:row.id,targetId:map[row.id],active:false});
      continue;
    }
    const identityMatches=mapped&&mapped.email===row.email;
    const contexts=resolve(root,'.orbit/local/workspace/repository-context');
    if(row.path===contexts||row.path?.startsWith(contexts+sep)){
      const [id,commit,...rest]=row.path.slice(contexts.length+1).split(sep);
      const c=components.find(component=>component.id===id);
      if(c&&identityMatches&&/^[a-f0-9]{40}$/.test(commit)&&!rest.length&&
        row.environments.every(environment=>environment===c.projectEnvironmentId)&&mapped.path===resolve(root,c.devCheckout)){
        kept.push({sourceId:row.id,targetId:mapped.id,active:true});
      }else blocked.push({sourceId:row.id,name:row.name,reason:'explicit-dev-binding-required'});
      continue;
    }
    if(identityMatches&&mapped.path&&row.path&&mapped.path===row.path){kept.push({sourceId:row.id,targetId:mapped.id,active:true});continue;}
    if(!row.path||!inside(row.path)){blocked.push({sourceId:row.id,name:row.name,reason:'active-project-outside-checkout-or-missing'});continue;}
    if(mapped){blocked.push({sourceId:row.id,name:row.name,reason:'existing-explicit-map-identity-or-path-conflict'});continue;}
    const candidates=target.filter(candidate=>candidate.email===row.email&&candidate.path===row.path);
    if(candidates.length>1){blocked.push({sourceId:row.id,name:row.name,reason:'ambiguous-exact-path'});continue;}
    const candidate=candidates[0];
    if(candidate){changes.push({kind:'link-existing',sourceId:row.id,targetId:candidate.id,name:row.name,path:row.path});continue;}
    if(!row.isRoot){blocked.push({sourceId:row.id,name:row.name,reason:'target-owner-authentication-required'});continue;}
    changes.push({kind:'create-and-link',sourceId:row.id,name:row.name,path:row.path,internal:row.internal});
  }
  for(const [sourceId,targetId] of Object.entries(map))if(!bySource.has(sourceId))changes.push({kind:'remove-stale-source',sourceId,oldTargetId:targetId});
  return {changes,blocked,kept,activeProjects:source.filter(row=>row.environments.length>0).length};
}

async function readProjects(root,runtime,workspace){
  const env=runtimeEnvironment(root,runtime),require=createRequire(resolve(root,runtime.app,'package.json')),{Pool}=require('pg');
  const pool=new Pool({connectionString:env.DATABASE_URL,connectionTimeoutMillis:5000,max:1});
  try{
    const client=await pool.connect();try{
      await client.query('BEGIN READ ONLY');await client.query("SET LOCAL statement_timeout='6s'");
      const identity=(await client.query("SELECT current_database() AS name,coalesce(inet_server_addr()::text,'local-socket') AS server,inet_server_port() AS port,current_schema() AS schema")).rows[0];
      if(identity.schema!=='public')throw new Error('Unexpected project database schema.');
      const {rows}=await client.query(`SELECT p.id,p.name,p.local_path,u.email,u.is_root,p.is_internal_orbit,${workspace?"ARRAY(SELECT DISTINCT b.project_environment_id FROM boards b JOIN project_environments pe ON pe.id=b.project_environment_id WHERE b.ai_default_project_id=p.id AND b.closed_at IS NULL AND NOT b.is_inbox AND NOT b.is_collection)":"ARRAY[]::text[]"} AS environments FROM ai_projects p JOIN users u ON p.owner_id=u.id ORDER BY p.id`);
      await client.query('COMMIT');
      return {identity:digest(JSON.stringify(identity)),projects:rows.map(row=>{let path=null;try{const canonical=realpathSync(row.local_path);if(statSync(canonical).isDirectory())path=canonical}catch{/* Removed or inaccessible path. */}return {id:row.id,name:row.name,path,email:row.email.trim().toLowerCase(),isRoot:row.is_root,internal:row.is_internal_orbit,environments:row.environments};})};
    }finally{client.release()}
  }finally{await pool.end()}
}

async function authenticatedCreator(root,runtime){
  const env=runtimeEnvironment(root,runtime);const origin=`http://127.0.0.1:${runtime.apiPort}`;
  const login=await fetch(`${origin}/auth/login`,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'content-type':'application/json'},body:JSON.stringify({email:env.ORBIT_BOOTSTRAP_ROOT_EMAIL,password:env.ORBIT_BOOTSTRAP_ROOT_PASSWORD})});
  if(!login.ok)throw new Error(`Forge authentication failed (HTTP ${login.status}).`);
  const {token,user}=await login.json();if(!token||!user?.is_root)throw new Error('Forge ROOT authentication required for project reconciliation.');
  return async change=>{
    const response=await fetch(`${origin}/ai/projects`,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'content-type':'application/json',authorization:`Bearer ${token}`},body:JSON.stringify({name:change.name,local_path:change.path,is_internal_orbit:change.internal===true})});
    if(!response.ok)throw new Error(`Forge project creation failed (HTTP ${response.status}).`);
    const project=await response.json();if(!uuid.test(project.id)||project.local_path!==change.path)throw new Error('Unexpected Forge project identity.');return project.id;
  };
}

export async function execute(_command,args,{root,config}){
  if(args.some(arg=>arg!=='--write'))throw new Error('Use planning-map [--write].');
  const forge=config.runtimes.find(row=>row.id==='dev'),workspace=config.runtimes.find(row=>row.id==='prod');
  if(!forge||!workspace)throw new Error('Forge and Workspace are required for local planning map reconciliation.');
  const envPath=runtimeEnvironmentPath(root,forge),original=readFileSync(envPath,'utf8');
  const dotenv=createRequire(resolve(root,forge.app,'package.json'))('dotenv');const map=parsePlanningMap(dotenv.parse(original).ORBIT_FORGE_CODEX_PROJECT_MAP);
  const [source,target]=await Promise.all([readProjects(root,workspace,true),readProjects(root,forge,false)]);
  if(source.identity===target.identity)throw new Error('Forge and Workspace database identities must be distinct.');
  const components=loadComposition(root).components;
  const plan=planningMapPlan(source.projects,target.projects,map,realpathSync(root),components);
  const result={operation:'planning-map',written:false,ok:plan.blocked.length===0,activeProjects:plan.activeProjects,changes:plan.changes,blocked:plan.blocked,kept:plan.kept,priorMapHash:digest(JSON.stringify(map)),sourceProjects:source.projects.length,targetProjects:target.projects.length};
  if(!args.includes('--write')||!plan.changes.length)return result;
  const next={...map};let creator;
  for(const change of plan.changes){
    if(change.kind==='create-and-link'){
      creator??=await authenticatedCreator(root,forge);const current=source.projects.find(row=>row.id===change.sourceId);
      if(current.email!==runtimeEnvironment(root,forge).ORBIT_BOOTSTRAP_ROOT_EMAIL?.trim().toLowerCase())throw new Error('Active source owner differs from Forge ROOT.');
      change.targetId=await creator(change);
    }
    if(change.kind.startsWith('remove-'))delete next[change.sourceId];else next[change.sourceId]=change.targetId;
  }
  const [freshSource,freshTarget]=await Promise.all([readProjects(root,workspace,true),readProjects(root,forge,false)]);
  if(freshSource.identity!==source.identity||freshTarget.identity!==target.identity)throw new Error('Project database identity changed during reconciliation.');
  const verification=planningMapPlan(freshSource.projects,freshTarget.projects,next,realpathSync(root),components);
  if(verification.changes.length||verification.blocked.length>plan.blocked.length)throw new Error('Project map changed during reconciliation; rerun after inspection.');
  publishPlanningMap(envPath,original,next);
  return {...result,written:true,mapHash:digest(JSON.stringify(next)),verification:{activeProjects:verification.activeProjects,kept:verification.kept,blocked:verification.blocked}};
}

export function publishPlanningMap(envPath,original,next){
  parsePlanningMap(JSON.stringify(next));
  if(readFileSync(envPath,'utf8')!==original)throw new Error('Forge environment changed during reconciliation; rerun without overwriting concurrent edits.');
  const line=`ORBIT_FORGE_CODEX_PROJECT_MAP=${JSON.stringify(next)}`;
  const matches=original.match(/^[ \t]*(?:export[ \t]+)?ORBIT_FORGE_CODEX_PROJECT_MAP[ \t]*=[^\r\n]*$/gm)||[];
  if(matches.length>1)throw new Error('Duplicate Forge project map configuration.');
  const content=matches.length?original.replace(/^[ \t]*(?:export[ \t]+)?ORBIT_FORGE_CODEX_PROJECT_MAP[ \t]*=[^\r\n]*$/m,()=>line):`${original.trimEnd()}\n${line}\n`;
  const temporary=`${envPath}.${randomUUID()}.tmp`;
  try{writeFileSync(temporary,content,{mode:0o600,flag:'wx'});if(readFileSync(envPath,'utf8')!==original)throw new Error('Forge environment changed before publication.');renameSync(temporary,envPath);}finally{rmSync(temporary,{force:true})}
}


export function summarizePlanningMap(plan){
  const activeChanges=plan.changes.filter(change=>['create-and-link','link-existing'].includes(change.kind)).length;
  const staleEntries=plan.changes.length-activeChanges;
  return {status:activeChanges||plan.blocked.length?'divergent':staleEntries?'stale':'aligned',authority:'local-database-and-explicit-config',activeProjects:plan.activeProjects,activeChanges,staleEntries,blocked:plan.blocked.length};
}
