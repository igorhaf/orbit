import {stable} from '../tools/orbit/host-sources.mjs';
// Add technical projects without editing existing boards, cards or runs.
// Authentication and mutations belong to each application's own API.
import {createRequire} from 'node:module';
import {readFileSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {runtimeEnvironment,runtimeEnvironmentPath} from '../tools/orbit/plugin-state.mjs';
import {parsePlanningMap,publishPlanningMap} from '../tools/orbit/planning-map.mjs';
import {layout,repositoryMatrix,verifyDispatchInputs,verifyInitialComposition} from './inventory.mjs';
import {currentBindings,publishBindings,predictiveOnly} from './dispatch-bindings.mjs';
import {exportContexts} from './context-export.mjs';
import {promotionStatus} from './board-promotions.mjs';

const root=resolve(import.meta.dirname,'..');
const config=JSON.parse(readFileSync(join(root,'orbit.workspace.json')));
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function ensure(test,code){if(!test)throw Error(code);}
// The stable Forge uses the historical runtime id "dev". Only ORBIT_STAGE
// distinguishes a staged instance from the original host at the same source.
export function checkDispatchHost(stage,expected){
  ensure(expected==='prod'&&(stage===undefined||stage===expected),'unexpected-dispatch-stage');
}
function host(id,port,stage){
  const runtime=config.runtimes.find(r=>r.id===id);
  ensure(runtime.apiPort===port&&runtime.app===(id==='dev'?stable.forge:stable.workspace),'unexpected-native-host');
  const env=runtimeEnvironment(root,runtime),url=new URL(env.DATABASE_URL);
  checkDispatchHost(env.ORBIT_STAGE,stage);
  ensure(env.NODE_ENV==='development'&&env.ORBIT_ENV==='development'&&
    ['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.searchParams.has('host'),'local-development-only');
  const {Client}=createRequire(join(root,runtime.app,'apps/api/package.json'))('pg');
  const email=env.ORBIT_BOOTSTRAP_ROOT_EMAIL?.trim().toLowerCase();
  ensure(email,'missing-owner');
  async function inspect(native){
    const db=new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:4000,statement_timeout:5000});
    try{
      await db.connect();
      await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const identity=(await db.query('SELECT current_database() AS db,inet_server_addr() AS addr,inet_server_port() AS port,current_schema() AS schema')).rows[0];
      ensure(identity.schema==='public','invalid-schema');
      const owners=await db.query('SELECT id FROM users WHERE lower(email)=$1 AND email_verified AND NOT disabled AND is_root',[email]);
      ensure(owners.rows.length===1,'missing-verified-owner-'+id);
      const owner=owners.rows[0].id;
      if(native){
        const {rows}=await db.query(`SELECT c.id AS card,c.card_revision AS revision,b.id AS board
          FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
          JOIN workspace_repository_catalog r USING(project_environment_id)
          WHERE c.id=$1 AND r.component_id=$2 AND b.closed_at IS NULL AND NOT b.is_inbox AND NOT b.is_collection
          AND NOT c.completed AND c.archived_at IS NULL AND l.archived_at IS NULL AND c.kind='normal'
          AND c.mirror_source_id IS NULL AND NOT EXISTS(SELECT 1 FROM vault_items WHERE card_id=c.id)
          AND EXISTS(SELECT 1 FROM card_facet_revisions f WHERE f.card_id=c.id AND f.facet='development'
            AND f.revision=1 AND f.request_key='goal-'||c.id::text)
          AND EXISTS(SELECT 1 FROM checklist_items i JOIN checklists k ON k.id=i.checklist_id
            WHERE i.card_id=c.id AND k.title='Prompts do Goal' AND NOT i.completed)`,[native.card,native.component]);
        ensure(rows.length===1,'missing-active-native-board-goal');
        await requireDependenciesDelivered(db,native.card);
        await db.query('ROLLBACK');
        return rows[0];
      }
      const projects=(await db.query('SELECT id,name,local_path,is_internal_orbit FROM ai_projects WHERE owner_id=$1',[owner])).rows;
      await db.query('ROLLBACK');
      return {owner,identity:JSON.stringify(identity),projects};
    }finally{await db.end();}
  }
  async function authorize(owner){
    const request=async(path,body,token,method='POST',statusOnly=false)=>{
      const response=await fetch('http://127.0.0.1:'+port+path,{method,redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
      if(statusOnly){await response.body?.cancel();return response.status;}
      if(!response.ok){await response.body?.cancel();throw Error(id+' '+path+' HTTP '+response.status);}
      return response.json();
    };
    ensure(env.ORBIT_BOOTSTRAP_ROOT_PASSWORD,'missing-local-login');
    const {token,user}=await request('/auth/login',{email,password:env.ORBIT_BOOTSTRAP_ROOT_PASSWORD});
    ensure(user?.is_root&&user.id===owner&&typeof token==='string'&&token,'unexpected-actor');
    return (path,body,method,statusOnly)=>request(path,body,token,method,statusOnly);
  }
  return {inspect,authorize,email,runtime,map:parsePlanningMap(env.ORBIT_FORGE_CODEX_PROJECT_MAP)};
}

// The supervisor can advance before the Workspace API is promoted. Use
// the installed dependency policy when present and honor existing links
// on the earlier stable schema too. Both checks run in the origin snapshot.
export async function requireDependenciesDelivered(db,card){
  const {rows:[version]}=await db.query("SELECT to_regprocedure('workspace_pending_dependencies(uuid)') IS NOT NULL AS installed");
  const pending=version.installed
    ? 'SELECT 1 FROM workspace_pending_dependencies($1) LIMIT 1'
    : `WITH RECURSIVE needed(id) AS (
        SELECT depends_on_card_id FROM card_dependencies WHERE card_id=$1 AND kind IN ('mandatory','execution')
        UNION
        SELECT d.depends_on_card_id FROM needed n JOIN card_dependencies d ON d.card_id=n.id
        WHERE d.kind IN ('mandatory','execution')
      )
      SELECT 1 FROM needed n JOIN cards c ON c.id=n.id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      WHERE c.id=$1 OR c.archived_at IS NOT NULL OR l.archived_at IS NOT NULL OR b.closed_at IS NOT NULL
        OR NOT (c.completed OR COALESCE((SELECT bool_and(i.completed) FROM checklist_items i JOIN checklists k ON k.id=i.checklist_id
          WHERE i.card_id=c.id AND k.title='Prompts do Goal'),false))
      LIMIT 1`;
  ensure((await db.query(pending,[card])).rows.length===0,'native-goal-dependencies-pending');
}

export async function nativeGoal(component,slug){
  const card=slug.replace(/^predictive-/,'');
  ensure(predictiveOnly(component)&&slug==='predictive-'+card&&idPattern.test(card),'expected-predictive-goal-card-uuid');
  const workspace=host('prod',4000,layout(root).composition.dispatch.hostStage);
  return workspace.inspect({component,card});
}

export function workspaceState(c,rows){
  const matching=rows.filter(row=>row.component_id===c.id);
  const row=matching[0];
  ensure(matching.length===1&&row.project_environment_id===c.projectEnvironmentId&&row.checkout_path===c.checkout&&
    row.dev_branch===c.branches.dev&&row.hom_branch===c.branches.hom&&row.prod_branch===c.branches.prod&&
    (row.remote_url===null||row.remote_url===c.remote),'workspace-conflict-'+c.id);
  return row.remote_url!==null;
}

const repositoryPath='/environment-management/repositories';
export function checkCatalog(components,catalog){
  const {supervisor,repositories}=catalog??{};
  ensure(supervisor?.repository==='orbit'&&supervisor.branch==='main'&&supervisor.remote==='origin'&&
    Array.isArray(repositories)&&repositories.length===components.length,'unexpected-workspace-catalog');
  for(const component of components){
    const configured=workspaceState(component,repositories);
    ensure(configured===Boolean(component.remote),'workspace-remote-drift-'+component.id);
  }
}

// Probe the shared controller with no commit. Neither a checkout path nor a
// usable registration can be sent here. A 400 only proves input rejection.
export async function checkRegistration(components,request){
  checkCatalog(components,await request(repositoryPath,undefined,'GET'));
  const status=await request(repositoryPath+'/workspace/project',{},'POST',true);
  const route=({400:'invalid-input-rejected',401:'unauthorized',403:'forbidden',404:'route-not-found'})[status]??'unexpected-response';
  return {catalog:components.length,route,status};
}

export async function workspaceReviewSource(){
  const workspace=host('prod',4000,layout(root).composition.dispatch.hostStage);
  const {owner}=await workspace.inspect();
  const request=await workspace.authorize(owner);
  return {owner,get:path=>request(path,undefined,'GET')};
}

export async function workspaceRepositories(){
  const workspace=host('prod',4000,layout(root).composition.dispatch.hostStage);
  const {owner}=await workspace.inspect();
  const request=await workspace.authorize(owner);
  const url=repositoryPath;
  return {list:async()=>(await request(url,undefined,'GET')).repositories,
    update:(id,settings)=>request(url+'/'+id,settings,'PUT')};
}

export function matchBinding(projects,path,name,internal){
  const existing=projects.filter(row=>row.local_path===path||row.name===name);
  if(!existing.length)return null;
  const [row]=existing;
  ensure(existing.length===1&&row.local_path===path&&row.name===name&&row.is_internal_orbit===internal&&idPattern.test(row.id),'existing-project-conflict');
  return row.id;
}

export function extendMap(current,plans){
  const next={...current};
  ensure(new Set(plans.map(p=>p.sourceId)).size===plans.length&&new Set(plans.map(p=>p.targetId)).size===plans.length,'ambiguous-binding');
  for(const {sourceId,targetId} of plans){
    ensure(idPattern.test(sourceId)&&idPattern.test(targetId),'incomplete-binding');
    ensure(!Object.hasOwn(next,sourceId)||next[sourceId]===targetId,'mapping-conflict');
    next[sourceId]=targetId;
  }
  return next;
}

// The map is also consumed outside the queue. Install the restrictive pins
// first. If publishing the map fails the unmatched pins are inert, and a
// retry can complete the pair without reverting a concurrent edit.
export function linkProjects(storage,plans,map,path,original,recheck){
  const next=extendMap(map,plans);
  const unchanged=()=>readFileSync(path,'utf8')===original&&recheck()===true;
  publishBindings(storage,plans,next,unchanged);
  ensure(unchanged()&&currentBindings(storage,plans).every(Boolean),'binding-drift');
  if(JSON.stringify(next)!==JSON.stringify(map))publishPlanningMap(path,original,next);
  return next;
}

export async function bindings(operation='--inspect'){
  ensure(['--forge','--workspace','--inspect','--preflight','--check-registration','--link'].includes(operation),'invalid-operation');
  verifyInitialComposition(root);
  const {composition,storage}=layout(root),before=repositoryMatrix(root);
  const {dispatch}=composition;
  const forge=host('dev',4001,dispatch.hostStage),workspace=host('prod',4000,dispatch.hostStage);
  const target=await forge.inspect(),source=await workspace.inspect();
  ensure(forge.email===workspace.email&&source.identity!==target.identity,'runtime-or-owner-conflict');
  const plans=composition.components.map(c=>{
    const dev=before.find(row=>row.component===c.id&&row.stage===dispatch.targetStage);
    const internal=dispatch.nativeComponents.includes(c.id);
    const path=join(root,c.devCheckout),context=join(root,'.orbit/local/workspace/repository-context',c.id,dev.commit);
    ensure(realpathSync(path)===path,'noncanonical-dev-root');
    const name=c.id+' DEV',sourceName=name+' · '+dev.commit.slice(0,12);
    const targetId=matchBinding(target.projects,path,name,internal),sourceId=matchBinding(source.projects,context,sourceName,internal);
    if(sourceId&&forge.map[sourceId])ensure(forge.map[sourceId]===targetId,'mapping-conflict');
    return {id:c.id,dev,internal,path,context,name,sourceName,sourceId,targetId};
  });
  let authorize;
  if(['--workspace','--link','--preflight','--check-registration'].includes(operation)){
    verifyDispatchInputs(root,before);
    ensure(plans.every(p=>p.targetId),'missing-forge-project');
    const index=exportContexts(false,true);
    ensure(plans.every(p=>index.some(row=>row.component===p.id&&row.commit===p.dev.commit)),'unpublished-context');
  }
  if(operation==='--check-registration'||operation==='--workspace'||operation==='--link'){
    authorize=await workspace.authorize(source.owner);
    if(operation==='--check-registration'){
      const result=await checkRegistration(composition.components,authorize);
      verifyDispatchInputs(root,before);
      return result;
    }
    checkCatalog(composition.components,await authorize(repositoryPath,undefined,'GET'));
  }
  for(const plan of plans){
    if(operation==='--forge'&&!plan.targetId){
      authorize??=await forge.authorize(target.owner);
      const created=await authorize('/ai/projects',{name:plan.name,local_path:plan.path,is_internal_orbit:plan.internal});
      ensure(created.local_path===plan.path&&idPattern.test(created.id),'invalid-forge-response');
      plan.targetId=created.id;
    }
    if(operation==='--workspace'&&!plan.sourceId){
      const created=await authorize(repositoryPath+'/'+plan.id+'/project',{commit:plan.dev.commit});
      ensure(created.component===plan.id&&created.branch===plan.dev.branch&&created.commit===plan.dev.commit&&idPattern.test(created.projectId),'invalid-workspace-response');
      plan.sourceId=created.projectId;
    }
  }
  if(!['--inspect','--preflight'].includes(operation)){
    for(const [current,prior] of [[forge,target],[workspace,source]]){
      const fresh=await current.inspect();
      ensure(fresh.identity===prior.identity&&fresh.owner===prior.owner,'binding-drift');
      for(const p of plans)ensure(current===forge?matchBinding(fresh.projects,p.path,p.name,p.internal)===p.targetId:
        matchBinding(fresh.projects,p.context,p.sourceName,p.internal)===p.sourceId,'project-drift');
    }
    ensure(JSON.stringify(before)===JSON.stringify(repositoryMatrix(root)),'ref-drift');
  }
  if(operation==='--workspace'||operation==='--link'){
    checkCatalog(composition.components,await authorize(repositoryPath,undefined,'GET'));
    verifyDispatchInputs(root,before);
  }
  // The catalog remains complete. Only eligible targets get a writable dispatch binding.
  const writable=plans.filter(p=>!predictiveOnly(p.id));
  if(operation==='--link'){
    const path=runtimeEnvironmentPath(root,forge.runtime),original=readFileSync(path,'utf8');
    const cfg=createRequire(join(root,forge.runtime.app,'package.json'))('dotenv').parse(original);
    ensure(JSON.stringify(parsePlanningMap(cfg.ORBIT_FORGE_CODEX_PROJECT_MAP))===JSON.stringify(forge.map),'host-map-changed');
    const next=linkProjects(storage,writable,forge.map,path,original,()=>verifyDispatchInputs(root,before));
    forge.map=parsePlanningMap(runtimeEnvironment(root,forge.runtime).ORBIT_FORGE_CODEX_PROJECT_MAP);
    ensure(JSON.stringify(next)===JSON.stringify(forge.map),'mapping-publication-failed');
    ensure(currentBindings(storage,writable).every(Boolean),'binding-drift');
  }
  const pins=currentBindings(storage,plans);
  return plans.map((p,i)=>({component:p.id,pinned:pins[i],forge:Boolean(p.targetId),workspace:Boolean(p.sourceId),
    ...(operation==='--preflight'?{policy:developmentPolicy(composition,before,p.id)}:{}),
    linked:Boolean(p.sourceId&&p.targetId&&forge.map[p.sourceId]===p.targetId)}));
}

// Report the required route separately from the live project bindings.
export function developmentPolicy({dispatch,components},matrix,id){
  const component=components.find(c=>c.id===id);
  ensure(component,'unknown-development-target');
  const {hostStage,goal}=dispatch;
  return {
    hostStage,
    surface:dispatch.surface,
    executor:dispatch.executor,
    platformBranches:dispatch.nativeComponents.map(name=>components.find(c=>c.id===name).branches[hostStage]),
    generation:predictiveOnly(id)?'predictive-board-only':'goal',
    writeScope:goal.writeScope,
    bases:goal.baseStages.map(stage=>component.branches[stage]),
    integrateInto:component.branches[goal.integrationStage],
    homologation:dispatch.homologation,
    promotions:['hom','prod'].map(stage=>promotionStatus(matrix,id,stage))
  };
}

if(process.argv[1]===import.meta.filename){
  if(process.argv.length>3)throw Error('Use --inspect, --preflight, --check-registration, --forge, --workspace or --link');
  console.log(JSON.stringify(await bindings(process.argv[2]),null,2));
}
