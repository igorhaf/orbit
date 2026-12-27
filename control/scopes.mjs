// Read-only classification. Splitting paths never grants permission to dispatch
// a card, move it to a different board, or drop its remaining dependencies.
import {createRequire} from 'node:module';
import {readFileSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {runtimeEnvironment} from '../tools/orbit/plugin-state.mjs';

const supervisor=resolve(import.meta.dirname,'..');
const require=createRequire(join(supervisor,'workspace/app/apps/api/package.json'));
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

export function partitionScope(root,composition,{environment,project,scope}){
  const expected=composition.components.find(c=>c.projectEnvironmentId===environment);
  if(!expected)return {state:'unknown-environment'};
  if(!Array.isArray(scope)||!scope.length)return {state:'missing-scope'};
  if(!project||!isAbsolute(project)||resolve(project)!==project||
     (project!==root&&!inTree(relative(root,project))))return {state:'unknown-project'};
  try{
    if(realpathSync(project)!==project||!lstatSync(project).isDirectory())return {state:'unknown-project'};
    if(validateWriteScope(scope).length!==scope.length)return {state:'invalid-scope'};
  }catch{return {state:'invalid-scope'};}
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

export async function scopeInventory(){
  const root=supervisor,composition=loadComposition(root);
  const runtime=JSON.parse(readFileSync(join(root,'orbit.workspace.json'))).runtimes.find(r=>r.id==='prod');
  const env=runtimeEnvironment(root,runtime);
  const url=new URL(env.DATABASE_URL);
  if(env.NODE_ENV!=='development'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.searchParams.has('host'))
    throw Error('local-workspace-required');
  const {Client}=require('pg');
  const db=new Client({connectionString:env.DATABASE_URL,connectionTimeoutMillis:4000,statement_timeout:6000});
  try{
    await db.connect();
    await db.query('BEGIN READ ONLY');
    const {rows}=await db.query(`SELECT b.project_environment_id AS environment, p.local_path AS project,
      cfg.context->'write_scope' AS scope
      FROM boards b JOIN lists l ON l.board_id=b.id JOIN cards c ON c.list_id=l.id
      JOIN card_execution_configs cfg ON cfg.card_id=c.id LEFT JOIN ai_projects p ON p.id=cfg.project_id
      WHERE b.closed_at IS NULL AND NOT b.is_inbox AND NOT b.is_collection
      AND c.archived_at IS NULL AND l.archived_at IS NULL AND cfg.enabled`);
    await db.query('ROLLBACK');
    const summary={};
    for(const row of rows){
      const {state,groups}=partitionScope(root,composition,row);
      const key=composition.components.find(c=>c.projectEnvironmentId===row.environment)?.id??'unknown';
      const entry=summary[key]??={active:0,classification:{},references:{}};
      entry.active++;
      entry.classification[state]=(entry.classification[state]??0)+1;
      for(const id of Object.keys(groups??{}))entry.references[id]=(entry.references[id]??0)+1;
    }
    return {active:rows.length,summary};
  }finally{await db.end();}
}
if(process.argv[1]===import.meta.filename)console.log(JSON.stringify(await scopeInventory(),null,2));
