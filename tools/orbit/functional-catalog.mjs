import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { runtimeEnvironment } from './plugin-state.mjs';
import { safePath } from './shared.mjs';
import recordContract from '../../packages/orbit-core/src/execution/knowledge-record-contract.js';
import lexical from '../../packages/orbit-core/src/execution/knowledge-lexical.js';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
const json = value => JSON.stringify(stable(value));
const ids = values => [...new Set(values || [])].sort();
const secretLiteral = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-(?:proj-)?[A-Za-z0-9_-]{30,})\b|(?:postgres(?:ql)?|mysql):\/\/[^\s/:]+:[^\s/@]+@/i;
const credentialField = /^(?:password|passwd|client_?secret|api_?key|access_?token|refresh_?token|private_?key)$/i;

/** Keep declarative schemas and state rules; omit demonstration payloads and secret literals. */
function contractOf(value, privateField = false) {
  if (Array.isArray(value)) return value.map(item => contractOf(item, privateField));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !['example','examples'].includes(key) && !(privateField && key === 'default'))
    .map(([key,item]) => [key, contractOf(item, privateField || credentialField.test(key))]));
  if (typeof value === 'string' && secretLiteral.test(value)) throw new Error('Unexpected secret literal in declared functional metadata.');
  return value;
}

function sourceReference(root, path, line, sourceCache) {
  let sha256=sourceCache?.get(path);
  if(!sha256){sha256=digest(readFileSync(safePath(root,path)));sourceCache?.set(path,sha256);}
  return {path, ...(Number.isInteger(line)&&line>0?{line}:{}), sha256};
}

export function joinFunctionalDefinitions(root, runtime, known, observed, sourceCache=new Map()) {
  const byId=new Map();
  for(const definition of known.plugins){
    const items=byId.get(definition.id)??[];items.push(definition);byId.set(definition.id,items);
  }
  if(observed?.runtime?.id!==runtime.id||!Array.isArray(observed.plugins)||
    observed.runtime.core?.version!==known.coreVersion?.version||observed.runtime.core?.pluginApiVersion!==known.coreVersion?.pluginApiVersion)throw new Error(`Catalog identity mismatch for ${runtime.id}.`);
  const used=new Set();
  return observed.plugins.map(plugin=>{
    if(typeof plugin.id!=='string'||!plugin.id||used.has(plugin.id)||typeof plugin.version!=='string'||typeof plugin.enabled!=='boolean')throw new Error('Invalid live plugin declaration.');
    used.add(plugin.id);
    const candidates=(byId.get(plugin.id)??[]).filter(item=>item.version===plugin.version);
    const declaration=candidates.find(item=>item.registered)||candidates[0];
    let source,sourceKind;
    if(declaration){
      if(json(ids(declaration.dependencies))!==json(ids(plugin.dependencies)))throw new Error(`Dependency mismatch for ${runtime.id}/${plugin.id}.`);
      source=sourceReference(root,declaration.path,declaration.line,sourceCache);sourceKind='static-declaration';
    }else if(plugin.id==='filesystem'){
      const path=`${runtime.app}/apps/api/src/execution/registries.ts`;
      const lines=readFileSync(safePath(root,path),'utf8').split('\n');
      const line=lines.findIndex(item=>item.includes('export function filesystemPlugin('))+1;
      if(!line)throw new Error(`Filesystem factory not found for ${runtime.id}.`);
      source=sourceReference(root,path,line,sourceCache);sourceKind='registered-factory';
    }else throw new Error(`No matching source declaration for ${runtime.id}/${plugin.id}.`);
    const {id,name,version,description,status,enabled,configuredEnabled,parentPlugin,dependencies,children,dependents,blockedBy,configurable,capabilities,actions,contributions}=plugin;
    return {...contractOf({id,name,version,description,status,enabled,configuredEnabled,parentPlugin,dependencies,children,dependents,blockedBy,configurable,capabilities,actions,contributions}),source,sourceKind};
  }).sort((a,b)=>a.id.localeCompare(b.id));
}

function observedRoutes(root, reference, runtime) {
  if(!reference)return null;
  const path=safePath(root,reference), raw=readFileSync(path), delta=JSON.parse(raw);
  const item=delta.runtimes?.find(row=>row.runtime===runtime);
  if(!item)throw new Error(`Missing route observation for ${runtime}.`);
  const base=readFileSync(safePath(root,item.baseline));
  if(digest(base)!==item.baselineSha256)throw new Error('Route baseline digest mismatch.');
  const prior=JSON.parse(base), key=row=>JSON.stringify(row.slice(0,3));
  const rows=new Map(prior.rows.map(row=>[key(row),row]));
  for(const removed of item.removed)rows.delete(JSON.stringify(removed));
  for(const row of [...item.added,...item.modified])rows.set(key(row),row);
  const ordered=[...rows.values()].sort((a,b)=>{for(let i=0;i<3;i++){if(a[i]<b[i])return -1;if(a[i]>b[i])return 1;}return 0;});
  if(digest(JSON.stringify(ordered))!==item.reconstructedSha256)throw new Error('Route observation reconstruction mismatch.');
  const columns=item.columns;
  const routeGroups=new Map();
  const pluginRoutes=new Map();
  for(const row of ordered){
    const value=Object.fromEntries(columns.map((column,i)=>[column,row[i]]));
    const group=value.pluginId??'core';
    const entry={method:value.method, path:value.routePattern, availability:value.availability, permission:value.permission, admission:value.admission};
    const routes=pluginRoutes.get(group)??new Map();routes.set(json(entry),entry);pluginRoutes.set(group,routes);
    if(!value.pluginId){const family=value.routePattern.split('/').filter(Boolean)[0]||'root';const current=routeGroups.get(family)??new Set();current.add(`${value.method} ${value.routePattern}`);routeGroups.set(family,current);}
  }
  return {evidence:{path:reference,sha256:digest(raw),baseline:item.baseline,baselineSha256:item.baselineSha256,observedAt:delta.capturedAt,authority:'reviewed-mounted-route-observation',mountedMethods:item.totalMountedMethods,specializations:item.totalSpecializations},
    pluginRoutes,coreRouteFamilies:[...routeGroups].map(([family,paths])=>({family,methods:paths.size})).sort((a,b)=>a.family.localeCompare(b.family))};
}

function ruleInventory(root,runtime,directory) {
  const path=`${directory}/rules.json`;
  const file=safePath(root,path);
  if(!existsSync(file))return [];
  const stat=lstatSync(file);
  if(!stat.isFile()||stat.size>2_000_000)throw new Error('Invalid product rule inventory size.');
  const artifact=JSON.parse(readFileSync(file,'utf8'));
  if(artifact.schemaVersion!==1||artifact.runtime!==runtime||!Array.isArray(artifact.rules))throw new Error('Invalid product rule inventory.');
  const seen=new Set();
  return artifact.rules.map(rule=>{
    if(typeof rule.id!=='string'||seen.has(rule.id)||typeof rule.statement!=='string'||!Array.isArray(rule.sources)||!rule.sources.length)throw new Error('Invalid product rule.');
    if(!/^[a-z0-9][a-z0-9_-]{0,127}$/.test(rule.id)||rule.sources.some(source=>typeof source?.path!=='string'||!source.path))throw new Error('Invalid product rule reference.');
    seen.add(rule.id);
    return rule;
  });
}

/** Match only paths already selected by the DA. Never read source bodies or
 * include rule prose, hashes or paths beyond the supplied impact scope. */
export function functionalRuleImpact({root,config},impact){
  const direct=new Set(impact.files),affected=new Set(impact.impactedFiles);
  const groups=new Map(),unavailable=[],missing=[];
  let matchedRules=0,references=0;
  for(const {id:runtime} of config.runtimes){
    let rules;
    try{
      const directory=recordContract.functionalCatalogDirectory(runtime);
      rules=ruleInventory(root,runtime,directory);
      if(!rules.length){missing.push(runtime);continue;}
    }catch{unavailable.push(runtime);continue;}
    for(const rule of rules){
      const paths=new Set(rule.sources.map(source=>source.path).filter(path=>direct.has(path)||affected.has(path)));
      if(!paths.size)continue;
      matchedRules++;
      for(const path of paths){
        if(!groups.has(path))groups.set(path,{path,impact:direct.has(path)?'direct':'dependency',rules:[]});
        groups.get(path).rules.push({runtime,id:rule.id});
        references++;
      }
    }
  }
  return {status:unavailable.length||missing.length?'partial':'observed',authority:'declared-rule-references',
    matchedRules,references,uniqueSources:groups.size,missing,unavailable,groups:[...groups.values()]};
}

function reviewedRules(root, runtime, directory, sourceCache=new Map()) {
  return ruleInventory(root,runtime,directory).map(rule=>{
    const sourceObservations=rule.sources.map(reference=>{
      try {const observed=sourceReference(root,reference.path,reference.line,sourceCache);return {...reference,status:observed.sha256===reference.sha256?'current':'changed'};}
      catch {return {...reference,status:'unavailable'};}
    });
    const current=sourceObservations.every(item=>item.status==='current');
    return {id:rule.id,pluginIds:rule.pluginIds||[],...(current?{statement:rule.statement}:{}),sources:sourceObservations,status:current?'current':'stale'};
  });
}

function ruleOfRecord(kind, record) {
  const transitions=Object.entries(record.transitions||{}).map(([from,to])=>`${from} → ${(to||[]).join(', ')||'terminal'}`).join('; ');
  const required=Array.isArray(record.schema?.required)?record.schema.required.join(', '):'';
  const properties=Object.keys(record.schema?.properties||{});
  return [`${kind} (${record.label||kind}): estado inicial ${record.initial||'não declarado'}.`,transitions?`Transições ${transitions}.`:'',
    `Campos ${properties.join(', ')||'não declarados'}.`,required?`Obrigatórios ${required}.`:'',
    record.uniqueFields?.length?`Unicidade ${record.uniqueFields.join(', ')}.`:'',record.resourceScoped?'Escopo individual do registro.':'',
    record.managePermission?`Permissão ${record.managePermission}.`:'',record.managePermissions?.length?`Permissões específicas ${record.managePermissions.join(', ')}.`:''].filter(Boolean).join(' ');
}

export function renderFunctionalOverview(catalog) {
  const lines=[`# Catálogo funcional · ${catalog.runtime}`,'',`Identidade ${catalog.runtime}, contrato Core ${catalog.coreApi.version}, fonte compartilhada ${catalog.coreSourceVersion}. Autoridade: inventário assinado do host e fontes com hash. Os estados ativos, bloqueados e desativados representam a observação capturada.`,
    '',`Manifesto estruturado: ${catalog.directory}/catalog.json. A disponibilidade de integração externa e a execução de todas as regras distribuídas requerem evidências próprias.`,
    '',`Capacidades de plataforma por família de rota observada: ${catalog.coreRouteFamilies.map(item=>`${item.family} (${item.methods})`).join(', ')||'sem matriz de rota vinculada'}.`,''];
  for(const plugin of catalog.plugins){
    const details=[`Versão ${plugin.version} · ${plugin.status}. ${plugin.description||'Descrição não declarada.'}`,
      `Dependências ${plugin.dependencies?.join(', ')||'nenhuma declarada'}. ${plugin.blockedBy?.length?`Bloqueado por ${plugin.blockedBy.join(', ')}.`:''} Fonte ${plugin.source.path}${plugin.source.line?`:${plugin.source.line}`:''}.`];
    if(plugin.capabilities?.length)details.push(`Capacidades ${plugin.capabilities.map(item=>`${item.name||item.id} (${item.id})${item.permissions?.length?' ['+item.permissions.join(', ')+']':''}`).join('; ')}.`);
    if(plugin.actions?.length)details.push(`Ações ${plugin.actions.map(item=>`${item.name||item.id} (${item.id})${item.permissions?.length?' ['+item.permissions.join(', ')+']':''}`).join('; ')}.`);
    const contributions=plugin.contributions||{};
    const surfaces=[...(contributions.navigation||[]),...(contributions.settings||[]),...(contributions.boardViews||[]),...(contributions.cardTypes||[]),...(contributions.cardLayouts||[])];
    if(surfaces.length)details.push(`Interfaces declaradas ${surfaces.map(item=>`${item.label||item.name||item.id}${item.href?' '+item.href:''}`).join('; ')}.`);
    if(plugin.routePolicies?.length)details.push(`Rotas de propriedade declarada observadas ${plugin.routePolicies.length}; exemplos ${plugin.routePolicies.slice(0,4).map(item=>`${item.method} ${item.path}`).join('; ')}. As decisões detalhadas pertencem ao inventário de rota.`);
    lines.push(`## ${plugin.id} · ${plugin.name||plugin.id}`,'',details.join('\n'),'');
    for(const [kind,record] of Object.entries(contributions.recordKinds||{}))lines.push(`Registro ${plugin.id}/${kind}. ${ruleOfRecord(kind,record)}`,'');
  }
  lines.push('## Regras distribuídas revisadas','','As regras abaixo são incluídas quando os hashes de suas fontes permanecem vigentes.','');
  for(const rule of catalog.rules.filter(item=>item.status==='current'))lines.push(`### ${rule.id}`,'',`${rule.statement} Fontes ${rule.sources.map(item=>item.path+(item.line?`:${item.line}`:'')).join('; ')}.`,'');
  const stale=catalog.rules.filter(item=>item.status!=='current');if(stale.length)lines.push(`Regras que precisam de nova revisão: ${stale.map(item=>item.id).join(', ')}.`,'');
  const body=lines.join('\n')+'\n';
  if(Buffer.byteLength(body)>60000)throw new Error(`Functional overview exceeds bounded project file size: ${catalog.runtime}.`);
  return body;
}

function writeAtomic(root,path,text){
  const target=safePath(root,path);mkdirSync(dirname(target),{recursive:true});
  const temporary=`${target}.${randomUUID()}.tmp`;writeFileSync(temporary,text,{flag:'wx'});renameSync(temporary,target);
}

export async function captureFunctionalCatalog(context,staticCatalog,{runtimeId,write=false,routeEvidence}={}){
  const {root,config}=context, runtimes=config.runtimes.filter(item=>!runtimeId||item.id===runtimeId);
  if(!runtimes.length)throw new Error('Unknown functional catalog runtime.');
  if(!staticCatalog.ok)throw new Error('Static catalog is inconsistent; reconcile source before capture.');
  const forge=config.runtimes.find(item=>item.id==='dev');
  const req=createRequire(resolve(root,forge.app,'package.json'));
  const {inventoryHeaders}=req('tsx/cjs/api').require(resolve(root,'packages/orbit-core/src/access/environment-inventory-auth.ts'),resolve(root,forge.app,'package.json'));
  const head=execFileSync('git',['rev-parse','--verify','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const coreSourceVersion=config.sharedPackages.find(item=>item.id==='@orbit/core-source').version;
  const observations=[],sourceCache=new Map();
  for(const runtime of runtimes){
    const env=runtimeEnvironment(root,runtime);
    const response=await fetch(`http://127.0.0.1:${runtime.apiPort}/plugins`,{headers:inventoryHeaders(runtime.id,env.ORBIT_RUNTIME_INVENTORY_SECRET),redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw new Error(`Signed functional inventory ${runtime.id}: HTTP ${response.status}.`);
    const known=staticCatalog.runtimes.find(item=>item.id===runtime.id),observed=await response.json();
    const plugins=joinFunctionalDefinitions(root,runtime,known,observed,sourceCache);
    const directory=recordContract.functionalCatalogDirectory(runtime.id);
    const catalogPath=`${directory}/catalog.json`,overviewPath=`${directory}/overview.md`;
    const current=existsSync(safePath(root,catalogPath))?JSON.parse(readFileSync(safePath(root,catalogPath),'utf8')):null;
    const routes=observedRoutes(root,routeEvidence??current?.routes?.path,runtime.id);
    for(const plugin of plugins)plugin.routePolicies=routes?[...(routes.pluginRoutes.get(plugin.id)?.values()||[])]:[];
    const rules=reviewedRules(root,runtime.id,directory,sourceCache);
    const body={schemaVersion:1,runtime:runtime.id,directory,sourceCommit:head,coreSourceVersion,coreApi:observed.runtime.core,
      authority:'signed-runtime-catalog-and-source-declarations',routes:routes?.evidence??null,coreRouteFamilies:routes?.coreRouteFamilies??[],plugins,rules};
    const fingerprint=digest(json(body));
    const catalog={...body,fingerprint,capturedAt:current?.fingerprint===fingerprint?current.capturedAt:new Date().toISOString()};
    const overview=renderFunctionalOverview(catalog),content=JSON.stringify(catalog,null,2)+'\n';
    const reused=existsSync(safePath(root,overviewPath))&&readFileSync(safePath(root,overviewPath),'utf8')===overview&&existsSync(safePath(root,catalogPath))&&readFileSync(safePath(root,catalogPath),'utf8')===content;
    observations.push({catalog,overview,content,catalogPath,overviewPath,reused,summary:{runtime:runtime.id,observedAt:new Date().toISOString(),fingerprint,plugins:plugins.length,active:plugins.filter(plugin=>plugin.enabled).length,recordKinds:plugins.reduce((count,plugin)=>count+Object.keys(plugin.contributions?.recordKinds||{}).length,0),actions:plugins.reduce((count,plugin)=>count+(plugin.actions?.length||0),0),reviewedRules:rules.length,staleRules:rules.filter(rule=>rule.status==='stale').length,overviewBytes:Buffer.byteLength(overview),catalogPath,overviewPath,reused}});
  }
  // Observe and validate all requested products before replacing any catalog.
  if(write)for(const item of observations)if(!item.reused){writeAtomic(root,item.catalogPath,item.content);writeAtomic(root,item.overviewPath,item.overview);}
  return {operation:'functional-catalog',written:write,observations:observations.map(item=>item.summary),sourceEvidence:{references:observations.reduce((count,item)=>count+item.catalog.plugins.length+item.catalog.rules.reduce((sum,rule)=>sum+rule.sources.length,0),0),uniqueReads:sourceCache.size},authority:'signed-local-api-and-source-hashes'};
}

/** Verify saved source hashes, the observed route delta and the bounded derived
 * overview without opening a session, importing product code, or calling a model. */
export function verifyFunctionalCatalog({root,config},runtimeId){
  const selected=config.runtimes.filter(runtime=>!runtimeId||runtime.id===runtimeId);
  if(!selected.length)throw new Error('Unknown functional catalog runtime.');
  const version=config.sharedPackages.find(item=>item.id==='@orbit/core-source')?.version;
  const sourceCache=new Map();
  const review=new Map();
  let references=0;
  const observations=selected.map(runtime=>{
    const directory=recordContract.functionalCatalogDirectory(runtime.id);
    const catalog=JSON.parse(readFileSync(safePath(root,`${directory}/catalog.json`),'utf8'));
    const {fingerprint,capturedAt,...body}=catalog;
    if(catalog.schemaVersion!==1||catalog.runtime!==runtime.id||catalog.directory!==directory||catalog.coreSourceVersion!==version||digest(json(body))!==fingerprint)throw new Error(`Functional catalog identity or fingerprint differs: ${runtime.id}.`);
    for(const plugin of catalog.plugins){
      if(sourceReference(root,plugin.source.path,plugin.source.line,sourceCache).sha256!==plugin.source.sha256)throw new Error(`Functional source changed: ${runtime.id}/${plugin.id}.`);
    }
    const rules=reviewedRules(root,runtime.id,directory,sourceCache);
    references+=catalog.plugins.length+rules.reduce((count,rule)=>count+rule.sources.length,0);
    const ruleEvidenceChanged=json(rules)!==json(catalog.rules);
    for(const rule of rules)for(const source of rule.sources){
      if(source.status==='current')continue;
      if(!review.has(source.path))review.set(source.path,new Map());
      review.get(source.path).set(runtime.id+'/'+rule.id,{runtime:runtime.id,id:rule.id,status:source.status});
    }
    if(catalog.routes){
      const routeData=observedRoutes(root,catalog.routes.path,runtime.id);
      if(json(routeData.evidence)!==json(catalog.routes)||json(routeData.coreRouteFamilies)!==json(catalog.coreRouteFamilies))throw new Error(`Route evidence changed: ${runtime.id}.`);
      for(const plugin of catalog.plugins)if(json([...(routeData.pluginRoutes.get(plugin.id)?.values()||[])])!==json(plugin.routePolicies))throw new Error(`Route association changed: ${runtime.id}/${plugin.id}.`);
    }
    const overview=readFileSync(safePath(root,`${directory}/overview.md`),'utf8');
    if(renderFunctionalOverview(catalog)!==overview)throw new Error(`Derived functional overview differs: ${runtime.id}.`);
    const partition=lexical.chunkLexical(overview,{maxBytes:6000,maxChunks:256});
    if(partition.omissions.length)throw new Error(`Functional overview exceeds retrieval block limits: ${runtime.id}.`);
    return {runtime:runtime.id,fingerprint,capturedAt,plugins:catalog.plugins.length,ruleEvidenceChanged,reviewedRules:rules.length,staleRules:rules.filter(rule=>rule.status!=='current').length,chunks:partition.chunks.length,overviewBytes:Buffer.byteLength(overview),sourceHashesVerified:catalog.plugins.length+rules.reduce((count,rule)=>count+rule.sources.filter(source=>source.status==='current').length,0)};
  });
  const reviewGroups=[...review].map(([path,rules])=>({path,rules:[...rules.values()]}));
  return {operation:'functional-catalog-verification',readOnly:true,
    ok:observations.every(item=>!item.ruleEvidenceChanged&&!item.staleRules),observations,reviewGroups,
    sourceEvidence:{references,uniqueReads:sourceCache.size}};
}
