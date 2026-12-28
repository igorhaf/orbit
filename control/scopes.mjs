import {stable,workspaceApi} from '../tools/orbit/host-sources.mjs';
// Read-only classification. Splitting paths never grants permission to dispatch
// a card, move it to a different board, or drop its remaining dependencies.
import {isDeepStrictEqual} from 'node:util';
import {exportContexts} from './context-export.mjs';
import {layout,repositoryMatrix,verifyDispatchInputs} from './inventory.mjs';
import {projectionIndex,reviewCard,reviewPage,reviewSummary,saveReview} from './scope-review.mjs';
import {createRequire} from 'node:module';
import {readFileSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {runtimeEnvironment} from '../tools/orbit/plugin-state.mjs';

const supervisor=resolve(import.meta.dirname,'..');
const require=createRequire(workspaceApi);
const {validateWriteScope}=require('./dist/domain/write-scope.js');

function inTree(path){
  return path!==''&&!isAbsolute(path)&&path!=='..'&&!path.startsWith('../');
}
function safeFile(root,path){
  if(!inTree(path)||/[\x00-\x1f*?\[\]]/.test(path)||path.split('/').some(part=>['data','backups','.git'].includes(part)))return false;
  try{validateWriteScope([path]);}catch{return false;}
  const parts=path.split('/');
  for(let i=0;i<parts.length;i++){
    let info;
    try{info=lstatSync(join(root,...parts.slice(0,i+1)));}
    catch(error){if(error.code==='ENOENT')return true;throw error;}
    if(i===parts.length-1?!info.isFile():!info.isDirectory())return false;
  }
  return true;
}

export function partitionScope(root,composition,{environment,project,scope},publications){
  const expected=composition.components.find(c=>c.projectEnvironmentId===environment);
  if(!expected)return {state:'unknown-environment'};
  if(!Array.isArray(scope)||!scope.length)return {state:'missing-scope'};
  if(!project||!isAbsolute(project)||resolve(project)!==project||
     (project!==root&&!inTree(relative(root,project))))return {state:'unknown-project'};
  try{
    if(realpathSync(project)!==project||!lstatSync(project).isDirectory())return {state:'unknown-project'};
    if(validateWriteScope(scope).length!==scope.length)return {state:'invalid-scope'};
  }catch{return {state:'invalid-scope'};}
  // A published context is a descriptor, never a physical write root.
  // Its scope is already relative to one checkout. Do not strip prefixes.
  const contexts=join(root,'.orbit/local/workspace/repository-context');
  if(project===contexts||project.startsWith(contexts+'/')){
    const [id,commit,...suffix]=relative(contexts,project).split('/');
    if(id!==expected.id||suffix.length||!(/^[a-f0-9]{40}$/).test(commit))return {state:'wrong-context'};
    if(!publications)return {state:'unchecked-context'};
    if(!publications.some(p=>p.component===id&&p.commit===commit&&p.verified===true))return {state:'stale-context'};
    const dest=join(root,expected.devCheckout);
    if(realpathSync(dest)!==dest||!scope.every(path=>safeFile(dest,path)))return {state:'invalid-scope'};
    return {state:'published-context',groups:{[id]:[...scope]}};
  }
  const groups=new Map();
  for(const path of scope){
    const source=relative(root,join(project,path));
    if(!safeFile(root,source)||/^(?:products\/(?:hom|dev)|\.orbit\/local)(?:\/|$)/.test(source))
      return {state:'invalid-scope'};
    const matches=composition.components.filter(c=>c.sourceRoots.some(prefix=>source===prefix||source.startsWith(prefix+'/')));
    if(matches.length>1)return {state:'ambiguous-source'};
    const component=matches[0];
    const id=component?.id??'supervisor';
    const dest=component?relative(component.sourceRoots[0],source):source;
    if(component&&!safeFile(join(root,component.devCheckout),dest))return {state:'invalid-scope'};
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(dest);
  }
  const state=groups.size>1?'multiple-repositories':groups.has('supervisor')?'supervisor-only':
    !groups.has(expected.id)?'different-product':'same-product';
  return {state,groups:Object.fromEntries(groups)};
}

const {parseYaml}=require('./dist/execution/project-registry.js');
const {validateProjectChecks}=require('./dist/domain/project-check-policy.js');

function resource(base,path,limit=64000){
  if(!safeFile(base,path))throw Error('unsafe-resource');
  try{
    const name=join(base,path),stat=lstatSync(name);
    if(!stat.isFile()||stat.nlink!==1||stat.size>limit||realpathSync(name)!==name)throw Error('invalid-resource');
    return {bytes:readFileSync(name),executable:Boolean(stat.mode&0o111)};
  }catch(error){if(error.code==='ENOENT')return null;throw error;}
}

// Compare only syntax, policy and bytes. The host must rebuild and authorize
// the actual context for each run, even if this report finds no differences.
export function compareScope(root,component,row,paths,published){
  const reasons=new Set();
  const dest=join(root,component.devCheckout);
  const original=join(root,component.sourceRoots[0]);
  const project=row.project;
  let equal=0,absent=0;
  for(const path of paths){
    try{
      const a=resource(original,path,2097152),b=resource(dest,path,2097152);
      if(!a&&!b)absent++;
      else if(a&&b&&a.executable===b.executable&&a.bytes.equals(b.bytes))equal++;
      else reasons.add('file-changed');
    }catch{reasons.add('file-unverified');}
  }
  if(absent)reasons.add('new-path');
  if(project!==original)reasons.add('project-root-changed');
  if(row.working_directory!=='.'||project!==original)reasons.add('working-directory-review');
  if(row.integrations)reasons.add('integration-review');
  if(row.extra_context)reasons.add('additional-context');
  try{
    const yaml=base=>parseYaml(resource(base,'.orbit/orbit.yaml').bytes.toString());
    const source=yaml(project),target=yaml(dest),delivered=yaml(published);
    if(!isDeepStrictEqual(target,delivered))reasons.add('published-policy-changed');
    if(!isDeepStrictEqual(validateProjectChecks(source.post_execution_checks),validateProjectChecks(target.post_execution_checks)))
      reasons.add('checks-changed');
    if(source.require_write_scope===true&&target.require_write_scope!==true)reasons.add('scope-setting-changed');
    for(const key of ['token_budget','model_routing','agent_resolution','execution_recovery','knowledge_retrieval','project_context','permissions','skills','execution'])
      if(!isDeepStrictEqual(source[key],target[key]))reasons.add(key+'-changed');
    if(!isDeepStrictEqual(source,target))reasons.add('project-configuration-changed');
    const allowed=target.permissions?.length?target.permissions:['filesystem.read','process.execute'];
    if(!Array.isArray(allowed)||row.permissions.some(p=>!allowed.includes(p)))reasons.add('permission-mismatch');
    const selected={agents:row.agent?[row.agent]:[],skills:row.skills,rules:row.rules??[],knowledge:row.knowledge??[]};
    for(const [kind,ids] of Object.entries(selected)){
      if(!Array.isArray(ids))throw Error('invalid-selection');
      for(const id of ids){
        if(typeof id!=='string'||!/^[a-z0-9-]+$/.test(id)){reasons.add(kind+'-unverified');continue;}
        const path='.orbit/'+kind+'/'+id+'.md';
        const a=resource(project,path),b=resource(dest,path),c=resource(published,path);
        if(!a||!b||!c||!a.bytes.equals(b.bytes)||!b.bytes.equals(c.bytes))reasons.add(kind+'-changed-or-missing');
      }
    }
  }catch{reasons.add('context-unverified');}
  return {files:paths.length,equal,absent,reasons:[...reasons].sort()};
}

export async function scopeInventory(compare=false,review=false){
  if(review)compare=true;
  const root=supervisor,composition=loadComposition(root);
  // Use the current source for classification, leaving the extraction receipt intact.
  for(const c of composition.components)c.sourceRoots=[stable[c.id]];
  const config=JSON.parse(readFileSync(join(root,'orbit.workspace.json')));
  const runtime=config.runtimes.find(r=>r.id==='prod');
  const env=runtimeEnvironment(root,runtime);
  const url=new URL(env.DATABASE_URL);
  if(env.NODE_ENV!=='development'||env.ORBIT_ENV!=='development'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.searchParams.has('host'))
    throw Error('local-workspace-required');
  const matrix=compare?repositoryMatrix(root):null;
  const publications=compare?exportContexts(false,true):null;
  if(review)verifyDispatchInputs(root,matrix);
  const index=review?projectionIndex(root,config):null,cards=[];
  const reviewFields=review?`, b.id AS board,c.id AS card,c.card_revision,w.code,r.revision AS facet,
      CASE WHEN coalesce(c.ai_project_id,b.ai_default_project_id) IS NULL THEN 'unset'
           WHEN coalesce(c.ai_project_id,b.ai_default_project_id)=cfg.project_id THEN 'same' ELSE 'different' END AS prompt,
      encode(sha256(convert_to(jsonb_build_array(cfg,p.owner_id,p.local_path,c.ai_project_id,b.ai_default_project_id,
        c.card_revision,f.revision,r.content_hash,b.project_environment_id)::text,'UTF8')),'hex') AS snapshot`:'';
  const reviewJoins=review?`LEFT JOIN workspace_identities w ON w.kind='CARD' AND w.entity_key=c.id::text
      LEFT JOIN card_facets f ON f.card_id=c.id AND f.facet='development'
      LEFT JOIN card_facet_revisions r ON r.card_id=c.id AND r.facet=f.facet AND r.revision=f.revision
        AND f.content=r.content AND f.origin=r.origin AND f.provenance=r.provenance
        AND r.content_hash=encode(sha256(convert_to(f.content::text,'UTF8')),'hex')`:'';
  const fields=compare?`, cfg.working_directory,cfg.agent,cfg.skills,cfg.permissions,
      cfg.context->'rules' AS rules,cfg.context->'knowledge' AS knowledge,
      cfg.integrations<>'[]'::jsonb AS integrations,
      cfg.context - ARRAY['write_scope','rules','knowledge']::text[] <> '{}'::jsonb AS extra_context`:'';
  const {Client}=require('pg');
  const db=new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:4000,statement_timeout:6000});
  try{
    await db.connect();
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows}=await db.query(`SELECT b.project_environment_id AS environment, p.local_path AS project,
      cfg.context->'write_scope' AS scope${fields}${reviewFields}
      FROM boards b JOIN lists l ON l.board_id=b.id JOIN cards c ON c.list_id=l.id
      JOIN card_execution_configs cfg ON cfg.card_id=c.id LEFT JOIN ai_projects p ON p.id=cfg.project_id
      ${reviewJoins}
      WHERE b.closed_at IS NULL AND NOT b.is_inbox AND NOT b.is_collection
      AND c.archived_at IS NULL AND l.archived_at IS NULL AND cfg.enabled ORDER BY c.id`);
    await db.query('ROLLBACK');
    const summary={};
    for(const row of rows){
      const {state,groups}=partitionScope(root,composition,row,publications);
      const key=composition.components.find(c=>c.projectEnvironmentId===row.environment)?.id??'unknown';
      const entry=summary[key]??={active:0,classification:{},references:{}};
      let result;
      if(compare&&state==='same-product'){
        const component=composition.components.find(c=>c.id===key);
        const dev=matrix.find(r=>r.component===key&&r.stage==='dev');
        const dir=join(root,'.orbit/local/workspace/repository-context',key,dev.commit);
        result=compareScope(root,component,row,groups[key],dir);
        const info=entry.comparison??={configs:0,files:0,equal:0,absent:0,reasons:{}};
        info.configs++;
        for(const field of ['files','equal','absent'])info[field]+=result[field];
        for(const reason of result.reasons)info.reasons[reason]=(info.reasons[reason]??0)+1;
      }
      if(review)cards.push(reviewCard(row,key,state,groups,result,composition,index));
      entry.active++;
      entry.classification[state]=(entry.classification[state]??0)+1;
      for(const id of Object.keys(groups??{}))entry.references[id]=(entry.references[id]??0)+1;
    }
    if(compare&&!isDeepStrictEqual(matrix,repositoryMatrix(root)))throw Error('refs-changed-during-comparison');
    if(review){
      const path=saveReview(layout(root).storage,reviewPage(cards,matrix,runtime.webPort));
      return {...reviewSummary(cards),path};
    }
    return {active:rows.length,summary};
  }finally{await db.end();}
}
if(process.argv[1]===import.meta.filename){
  if(process.argv.length>3||process.argv[2]&&!['--compare','--review'].includes(process.argv[2]))throw Error('Use --compare, --review or omit to classify');
  console.log(JSON.stringify(await scopeInventory(process.argv[2]==='--compare',process.argv[2]==='--review'),null,2));
}
