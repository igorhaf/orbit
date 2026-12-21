import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { safePath } from './shared.mjs';

// Scope deliberately limited to relative source files. No execution,
// package resolution, symlink traversal, compiler configuration or network I/O.
const extensions=['.ts','.tsx','.mts','.cts','.js','.jsx','.mjs','.cjs'];
const sensitive=/(?:^|\/)(?:\.git|node_modules|\.next[^/]*|dist|data|backups?|sessions?|\.env(?:\.[^/]*)?|\.orbit\/(?:local|cache|sessions)|credentials?|secrets?)(?:\/|$)/i;
const localModule=/^\.{1,2}\/[\p{L}\p{N}_./@-]+$/u;
const maxTargets=256,maxTargetBytes=8_000_000,maxTargetFile=2_000_000,maxClaims=1024;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

function candidatePaths(importer,module){
  if(!localModule.test(module))return [];
  const base=posix.normalize(posix.join(posix.dirname(importer),module));
  if(base==='..'||base.startsWith('../')||posix.isAbsolute(base)||sensitive.test(base))return [];
  const ext=posix.extname(base);
  if(extensions.includes(ext)){
    const substitutions={'.js':['.ts','.tsx'],'.jsx':['.tsx'],'.mjs':['.mts'],'.cjs':['.cts']};
    return [base,...(substitutions[ext]??[]).map(suffix=>base.slice(0,-ext.length)+suffix)];
  }
  return [...extensions.map(suffix=>base+suffix),...extensions.map(suffix=>posix.join(base,'index'+suffix))];
}

function exportIndex(ts,path,bytes){
  const tree=ts.createSourceFile(path,bytes.toString('utf8'),ts.ScriptTarget.Latest,true);
  if(tree.parseDiagnostics.length)return null;
  const names=new Set(), forwards=new Map(), stars=new Set(), imports=new Map();
  const locals=new Set();
  function addBinding(node,output){
    if(ts.isIdentifier(node))output.add(node.text);
    else if(ts.isObjectBindingPattern(node)||ts.isArrayBindingPattern(node)){
      for(const element of node.elements)if(ts.isBindingElement(element))addBinding(element.name,output);
    }
  }
  // Import bindings are hoisted. Index them before resolving local export lists.
  const unique=(map,key,value)=>map.set(key,map.has(key)?null:value);
  for(const node of tree.statements){
    if(ts.isVariableStatement(node)){
      for(const declaration of node.declarationList.declarations)addBinding(declaration.name,locals);
    }else if(node.name&&ts.isIdentifier(node.name)&&!ts.isImportEqualsDeclaration(node))locals.add(node.name.text);
    if(!ts.isImportDeclaration(node)||!node.importClause||!ts.isStringLiteral(node.moduleSpecifier))continue;
    const clause=node.importClause,module=node.moduleSpecifier.text,bindings=clause.namedBindings;
    if(clause.name)unique(imports,clause.name.text,clause.isTypeOnly?null:{module,imported:'default'});
    if(bindings&&ts.isNamespaceImport(bindings))unique(imports,bindings.name.text,null);
    if(bindings&&ts.isNamedImports(bindings))for(const item of bindings.elements){
      unique(imports,item.name.text,clause.isTypeOnly||item.isTypeOnly?null:{module,imported:(item.propertyName??item.name).text});
    }
  }
  for(const node of tree.statements){
    if(ts.isExportDeclaration(node)){
      const module=node.moduleSpecifier;
      if(module&&!ts.isStringLiteral(module))return null;
      if(!node.exportClause){
        if(module&&!node.isTypeOnly)stars.add(module.text);
      }else if(ts.isNamedExports(node.exportClause)){
        for(const element of node.exportClause.elements){
          const name=element.name.text, imported=(element.propertyName??element.name).text;
          if(node.isTypeOnly||element.isTypeOnly)unique(forwards,name,null);
          else if(module)unique(forwards,name,{module:module.text,imported});
          else if(imports.has(imported))unique(forwards,name,locals.has(imported)?null:imports.get(imported));
          else if(locals.has(imported))names.add(name);
          else unique(forwards,name,null);
        }
      }else unique(forwards,node.exportClause.name.text,null);
      continue;
    }
    if(ts.isExportAssignment(node)&&!node.isExportEquals){names.add('default');continue;}
    if(!node.modifiers?.some(item=>item.kind===ts.SyntaxKind.ExportKeyword))continue;
    if(node.modifiers.some(item=>item.kind===ts.SyntaxKind.DefaultKeyword)){names.add('default');continue;}
    if(ts.isVariableStatement(node))for(const declaration of node.declarationList.declarations)addBinding(declaration.name,names);
    else if(node.name&&ts.isIdentifier(node.name))names.add(node.name.text);
  }
  for(const name of forwards.keys())if(names.delete(name))forwards.set(name,null);
  return {names,forwards,stars};
}

/** Resolve only bounded candidates from both snapshots and compare each group's
 * actual source sites. A match is source evidence, never a behavior or runtime
 * import-resolution proof; namespace bindings remain unconfirmed. */
export function observeModuleTargets(root,inventory,readBaseline,ts,groups){
  const targets=new Map(),resolutions=new Map(),requests=[];let targetBytes=0,claims=0;
  function locate(side,importer,module){
    const key=JSON.stringify([side,importer,module]);
    if(resolutions.has(key))return resolutions.get(key);
    const candidates=candidatePaths(importer,module),found=[];let unsafe=false;
    for(const path of candidates){
      if(sensitive.test(path)){unsafe=true;continue;}
      if(side==='source'){
        const entry=inventory.get(path);if(entry){if(entry.type!=='blob'||!/^100[67][0-7]{2}$/.test(entry.mode)||!Number.isSafeInteger(entry.size))unsafe=true;else found.push({path,entry,size:entry.size});}
      }else{
        try{const absolute=safePath(root,path),stat=lstatSync(absolute);if(stat.isFile()&&!stat.isSymbolicLink())found.push({path,absolute,size:stat.size});else if(!stat.isDirectory())unsafe=true;}
        catch(error){if(error.code!=='ENOENT'&&error.code!=='ENOTDIR')unsafe=true;}
      }
    }
    let result={status:unsafe?'unavailable':found.length>1?'ambiguous':'unavailable'};
    if(!unsafe&&found.length===1){
      const target=found[0],id=JSON.stringify([side,target.path]);
      if(targets.has(id))result={status:'selected',target:targets.get(id)};
      else if(targets.size>=maxTargets||target.size>maxTargetFile||targetBytes+target.size>maxTargetBytes)result={status:'limited'};
      else{targetBytes+=target.size;targets.set(id,target);result={status:'selected',target};}
    }
    resolutions.set(key,result);return result;
  }
  for(const group of groups){
    const aliases=[];requests.push(aliases);
    if(!group.bindings)continue;
    const {before,after}=group.bindings;
    for(const name of new Set([...before.imports.keys(),...after.imports.keys()])){
      const a=before.imports.get(name),b=after.imports.get(name);
      if(!(a?.relative||b?.relative))continue;
      const alias={sameSpecifier:a?.foreign===b?.foreign,source:[],destination:[]};aliases.push(alias);
      for(const [side,binding,paths] of [['source',a,group.sourcePaths],['destination',b,group.destinationPaths]]){
        if(!binding?.relative)continue;
        for(const importer of paths){
          const result=claims++<maxClaims?locate(side,importer,binding.module):{status:'limited'};
          alias[side].push({...result,imported:binding.imported});
        }
      }
    }
  }
  const analyzed=new Map(),blobs=new Map();let physicalTargetsRead=0;
  function readTargets(batch){
    const baselineEntries=[...new Map(batch.filter(target=>target.entry&&!blobs.has(target.entry.id)).map(target=>[target.entry.id,target.entry])).values()];
    if(baselineEntries.length){
      try{for(const [id,bytes] of readBaseline(baselineEntries))blobs.set(id,bytes);}
      catch{/* Missing baseline entries remain unconfirmed. */}
    }
    for(const target of batch){
      try{
        const bytes=target.entry?blobs.get(target.entry.id):readFileSync(safePath(root,target.path));
        if(!bytes||bytes.length!==target.size||bytes.length>maxTargetFile)continue;
        const hash=digest(bytes),key=JSON.stringify([posix.extname(target.path),hash]);
        if(!analyzed.has(key))analyzed.set(key,exportIndex(ts,target.path,bytes));
        target.contentHash=hash;target.exports=analyzed.get(key);physicalTargetsRead++;
      }catch{/* unavailable: no source text or error details escape */}
    }
  }
  readTargets([...targets.values()]);
  const initialReads=physicalTargetsRead;

  // Breadth-first batches keep Git calls bounded by depth, even across projections.
  // Resolve the specifier relative to each physical file, never to a cached AST.
  let frontier=[];
  const loaded=new Set(targets.values());
  for(const aliases of requests)for(const alias of aliases)for(const side of ['source','destination']){
    for(const site of alias[side]){
      if(!site.target||site.imported==='*'||site.target.exports?.names.has(site.imported))continue;
      site.visits=0;
      site.pending=new Set();
      frontier.push({site,side,target:site.target,name:site.imported,ancestors:new Set(),required:[]});
    }
  }
  // Bound the total number of hops per site, including sibling branches.
  // An unread branch could shadow a unique origin. Never accept partial matches.
  while(frontier.length){
    const next=[];
    for(const {site,side,target,name,ancestors,required} of frontier){
      if(site.invalid)continue;
      const index=target.exports;
      if(!index){site.invalid=true;continue;}
      const key=JSON.stringify([target.path,name]);
      if(ancestors.has(key)){site.cycle=true;site.invalid=true;continue;}
      if(index.names.has(name)){
        for(const requirement of required)site.pending.delete(requirement);
        // Two files with equal bytes still represent distinct bindings within a snapshot.
        if(site.binding&&site.binding!==key)site.invalid=true;
        else{site.binding=key;site.origin=JSON.stringify([target.contentHash,name]);}
        continue;
      }
      const explicit=index.forwards.has(name),forward=index.forwards.get(name);
      if(explicit&&!forward){site.invalid=true;continue;}
      // A wildcard omits default and yields to every explicit declaration.
      if(!explicit&&(name==='default'||!index.stars.size))continue;
      const modules=explicit?[forward.module]:index.stars;
      const count=explicit?1:index.stars.size;
      site.chain=true;
      if(count>8-site.visits||claims+count>maxClaims){site.chainLimited=true;site.invalid=true;continue;}
      const path=new Set(ancestors).add(key);
      for(const module of modules){
        site.visits++;claims++;
        const result=locate(side,target.path,module);
        if(!result.target){
          site.invalid=true;
          if(result.status==='limited')site.chainLimited=true;
          break;
        }
        // A named reexport must resolve even if a sibling star supplies the same name.
        const obligation=explicit?Symbol():null;
        if(obligation)site.pending.add(obligation);
        next.push({site,side,target:result.target,name:explicit?forward.imported:name,ancestors:path,
          required:obligation?[...required,obligation]:required});
      }
    }
    const batch=[...targets.values()].filter(target=>!loaded.has(target));
    if(batch.length)readTargets(batch);
    for(const target of batch)loaded.add(target);
    frontier=next;
  }
  const observations=requests.map(aliases=>{
    const result={status:'bounded-relative-source-observation',relativeAliases:aliases.length,sourceSites:0,destinationSites:0,resolvedSites:0,ambiguousSites:0,unavailableSites:0,limitedSites:0,namedReexportSites:0,reexportCycleSites:0,reexportLimitedSites:0,changedOriginAliases:0,directExportSites:0,unconfirmedExportSites:0,identicalContentAliases:0,changedContentAliases:0,mixedContentAliases:0,unresolvedAliases:0,sameSpecifierChangedContentAliases:0};
    for(const alias of aliases){
      result.sourceSites+=alias.source.length;result.destinationSites+=alias.destination.length;
      const origins={source:new Set(),destination:new Set()};
      let forwarded=false,allOrigins=true;
      const hashes={source:new Set(),destination:new Set()};let complete=Boolean(alias.source.length&&alias.destination.length);
      for(const side of ['source','destination'])for(const site of alias[side]){
        if(site.target?.contentHash){
          result.resolvedSites++;hashes[side].add(site.target.contentHash);
          if(site.invalid||site.pending?.size)site.origin=undefined;
          const direct=site.target.exports?.names.has(site.imported);
          if(direct)result.directExportSites++;
          else if(site.origin)result.namedReexportSites++;
          else result.unconfirmedExportSites++;
          if(site.chain)forwarded=true;
          if(site.cycle)result.reexportCycleSites++;
          if(site.chainLimited)result.reexportLimitedSites++;
          if(direct||site.origin)origins[side].add(site.origin??JSON.stringify([site.target.contentHash,site.imported]));
          else allOrigins=false;
        }else{complete=false;if(site.status==='limited')result.limitedSites++;else if(site.status==='ambiguous')result.ambiguousSites++;else result.unavailableSites++;}
      }
      if(forwarded&&complete&&allOrigins&&origins.source.size===1&&origins.destination.size===1
        &&!origins.destination.has([...origins.source][0]))result.changedOriginAliases++;
      if(!complete)result.unresolvedAliases++;
      else if(hashes.source.size!==1||hashes.destination.size!==1)result.mixedContentAliases++;
      else if([...hashes.source][0]===[...hashes.destination][0])result.identicalContentAliases++;
      else{result.changedContentAliases++;if(alias.sameSpecifier)result.sameSpecifierChangedContentAliases++;}
    }
    return result;
  });
  return {observations,analysis:{physicalTargetsRead,reexportTargetsRead:physicalTargetsRead-initialReads,uniqueTargetContents:analyzed.size,reusedTargetContents:physicalTargetsRead-analyzed.size}};
}
