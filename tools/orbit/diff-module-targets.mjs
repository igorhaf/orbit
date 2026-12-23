import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { safePath } from './shared.mjs';

// Source resolution is bounded to workspace snapshots. Compiler resolution uses
// a restricted virtual filesystem, without loading or executing imported modules.
const extensions=['.ts','.tsx','.mts','.cts','.js','.jsx','.mjs','.cjs'];
const sensitive=/(?:^|\/)(?:\.git|node_modules|\.next[^/]*|dist|data|backups?|sessions?|\.env(?:\.[^/]*)?|\.orbit\/(?:local|cache|sessions)|credentials?|secrets?)(?:\/|$)/i;
const localModule=/^\.{1,2}\/[\p{L}\p{N}_./@-]+$/u;
export const maxNamespaceMembers=8;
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
  const locals=new Set(), values=new Set(), namespaces=new Map();
  const runtimeDeclaration=node=>!ts.isInterfaceDeclaration(node)&&!ts.isTypeAliasDeclaration(node)
    &&!ts.isImportEqualsDeclaration(node)&&!node.modifiers?.some(m=>m.kind===ts.SyntaxKind.DeclareKeyword)
    &&(!ts.isFunctionDeclaration(node)||Boolean(node.body));
  function addBinding(node,output){
    if(ts.isIdentifier(node))output.add(node.text);
    else if(ts.isObjectBindingPattern(node)||ts.isArrayBindingPattern(node)){
      for(const element of node.elements)if(ts.isBindingElement(element))addBinding(element.name,output);
    }
  }
  // Import bindings are hoisted. Index them before resolving local export lists.
  const unique=(map,key,value)=>{
    if(map===imports&&map.has(key))namespaces.delete(key);
    map.set(key,map.has(key)?null:value);
  };
  for(const node of tree.statements){
    if(ts.isVariableStatement(node)){
      for(const declaration of node.declarationList.declarations){
        addBinding(declaration.name,locals);
        if(runtimeDeclaration(node))addBinding(declaration.name,values);
      }
    }else if(node.name&&ts.isIdentifier(node.name)&&!ts.isImportEqualsDeclaration(node)){
      locals.add(node.name.text);
      if(runtimeDeclaration(node))values.add(node.name.text);
    }
    if(!ts.isImportDeclaration(node)||!node.importClause||!ts.isStringLiteral(node.moduleSpecifier))continue;
    const clause=node.importClause,module=node.moduleSpecifier.text,bindings=clause.namedBindings;
    if(clause.name)unique(imports,clause.name.text,clause.isTypeOnly?null:{module,imported:'default'});
    if(bindings&&ts.isNamespaceImport(bindings)){
      const name=bindings.name.text;
      if(!imports.has(name)&&!clause.isTypeOnly)namespaces.set(name,module);
      unique(imports,name,null);
    }
    if(bindings&&ts.isNamedImports(bindings))for(const item of bindings.elements){
      unique(imports,item.name.text,clause.isTypeOnly||item.isTypeOnly?null:{module,imported:(item.propertyName??item.name).text});
    }
  }
  const direct=name=>{
    if(names.has(name))forwards.set(name,null);
    names.add(name);
  };
  function localExport(name,local){
    if(imports.has(local))unique(forwards,name,locals.has(local)?null:imports.get(local));
    else if(values.has(local))direct(name);
    else unique(forwards,name,null);
  }
  // A default expression snapshots a value. Follow its static source for review
  // without claiming live binding equivalence or evaluating the initializer.
  function defaultValue(expression){
    let value=ts.skipParentheses(expression);
    while(ts.isAsExpression(value)||ts.isTypeAssertionExpression(value)||ts.isNonNullExpression(value)||ts.isSatisfiesExpression(value)){
      value=ts.skipParentheses(value.expression);
    }
    if(ts.isIdentifier(value))return localExport('default',value.text);
    if(ts.isPropertyAccessExpression(value)||ts.isElementAccessExpression(value)){
      const base=ts.skipParentheses(value.expression);
      const module=ts.isIdentifier(base)&&!locals.has(base.text)&&namespaces.get(base.text);
      const member=ts.isPropertyAccessExpression(value)?value.name:value.argumentExpression;
      const imported=ts.isPropertyAccessExpression(value)||ts.isStringLiteralLike(member)?member.text:null;
      unique(forwards,'default',module&&imported?{module,imported}:null);
    }else direct('default');
  }
  const signatures=new Set();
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
          else localExport(name,imported);
        }
      }else unique(forwards,node.exportClause.name.text,null);
      continue;
    }
    if(ts.isExportAssignment(node)&&!node.isExportEquals){defaultValue(node.expression);continue;}
    if(!node.modifiers?.some(item=>item.kind===ts.SyntaxKind.ExportKeyword))continue;
    const isDefault=node.modifiers.some(item=>item.kind===ts.SyntaxKind.DefaultKeyword);
    if(!runtimeDeclaration(node)){
      // Overload signatures are followed by the implementation, if any.
      if(ts.isFunctionDeclaration(node)){
        if(isDefault||node.name)signatures.add(isDefault?'default':node.name.text);
      }else{
        if(isDefault)unique(forwards,'default',null);
        else if(ts.isVariableStatement(node)){
          const ambient=new Set();
          for(const declaration of node.declarationList.declarations)addBinding(declaration.name,ambient);
          for(const name of ambient)unique(forwards,name,null);
        }else if(node.name)unique(forwards,node.name.text,null);
      }
      continue;
    }
    if(isDefault){direct('default');continue;}
    if(ts.isVariableStatement(node))for(const declaration of node.declarationList.declarations)addBinding(declaration.name,names);
    else if(node.name&&ts.isIdentifier(node.name))names.add(node.name.text);
  }
  for(const name of signatures)if(!names.has(name))unique(forwards,name,null);
  for(const name of forwards.keys())if(names.delete(name))forwards.set(name,null);
  return {names,forwards,stars};
}

/** Build one bounded filesystem view per snapshot. Absolute virtual paths never
 * become operating-system paths, and package metadata is the only JSON read. */
function compilerResolver(root,inventory,readBaseline,ts,side){
  const prefix='/orbit-snapshot/';
  const directories=new Set(['']);
  if(side==='source')for(const path of inventory.keys()){
    let directory=posix.dirname(path);
    while(directory!=='.'&&!directories.has(directory)){
      directories.add(directory);directory=posix.dirname(directory);
    }
  }
  const cache=new Map(),configs=new Map();
  let reads=0,bytes=0,probes=0,exhausted=false;
  function relative(path){
    if(path===prefix.slice(0,-1))return '';
    if(!path.startsWith(prefix)||path.includes('\\')||path.split('/').includes('..'))return null;
    const name=path.slice(prefix.length);
    return sensitive.test(name)||/\.(?:pem|key|p12|pfx|enc)$/i.test(name)?null:name;
  }
  function stat(path){
    const name=relative(path);
    if(name===null)return null;
    if(++probes>20000){exhausted=true;return null;}
    if(side==='source'){
      const entry=inventory.get(name);
      if(entry)return entry.type==='blob'&&/^100[67][0-7]{2}$/.test(entry.mode)?{file:true,size:entry.size,entry}:null;
      return directories.has(name)?{directory:true}:null;
    }
    if(name==='')return {directory:true};
    try{
      const absolute=safePath(root,name),info=lstatSync(absolute);
      return {file:info.isFile(),directory:info.isDirectory(),size:info.size,absolute};
    }catch{return null;}
  }
  function readFile(path){
    if(cache.has(path))return cache.get(path);
    const name=relative(path);
    if(name===null||!/(?:^|\/)(?:package|tsconfig(?:[._-][\w.-]+)?)\.json$/.test(name))return undefined;
    const info=stat(path);
    if(!info?.file||!Number.isSafeInteger(info.size))return undefined;
    if(info.size>128000||reads>=256||bytes+info.size>2000000){exhausted=true;return undefined;}
    reads++;bytes+=info.size;
    try{
      const content=info.entry?readBaseline([info.entry]).get(info.entry.id):readFileSync(info.absolute);
      if(content?.length!==info.size)return undefined;
      const text=content.toString('utf8');cache.set(path,text);return text;
    }catch{return undefined;}
  }
  const host={fileExists:path=>Boolean(stat(path)?.file),directoryExists:path=>Boolean(stat(path)?.directory),
    readFile,readDirectory:()=>[],getCurrentDirectory:()=>prefix,useCaseSensitiveFileNames:true,
    realpath:path=>path};
  function nearest(importer,name){
    let dir=posix.dirname(importer);
    for(let depth=0;depth<32;depth++){
      const path=prefix+posix.join(dir,name);
      if(host.fileExists(path))return path;
      if(dir==='.')break;
      dir=posix.dirname(dir);
    }
  }
  return (importer,module)=>{
    if(posix.isAbsolute(module)||module.includes('\\')||(!module.startsWith('.')&&module.split('/').includes('..')))return {reason:'unsafe-module-specifier'};
    const config=nearest(importer,'tsconfig.json');
    if(!config)return {reason:'compiler-config-unavailable'};
    let options=configs.get(config);
    if(!options){
      const input=ts.readConfigFile(config,readFile);
      if(input.error||input.config.extends||input.config.references)return {reason:'compiler-config-review-required'};
      const parsed=ts.convertCompilerOptionsFromJson(input.config.compilerOptions??{},posix.dirname(config));
      if(parsed.errors.length)return {reason:'compiler-config-invalid'};
      options=parsed.options;configs.set(config,options);
    }
    // NodeNext/Node16 distinguish the import and require conditions. For the
    // static import declarations observed here use the file's implied format.
    let mode;
    if(options.moduleResolution===ts.ModuleResolutionKind.NodeNext||options.moduleResolution===ts.ModuleResolutionKind.Node16||options.module===ts.ModuleKind.NodeNext||options.module===ts.ModuleKind.Node16){
      if(/\.[mc]ts$|\.[mc]js$/.test(importer))mode=/\.m[jt]s$/.test(importer)?ts.ModuleKind.ESNext:ts.ModuleKind.CommonJS;
      else{
        const manifest=nearest(importer,'package.json');
        try{mode=manifest&&JSON.parse(readFile(manifest)).type==='module'?ts.ModuleKind.ESNext:ts.ModuleKind.CommonJS;}
        catch{return {reason:'package-metadata-review-required'};}
      }
    }
    try{
      const result=ts.resolveModuleName(module,prefix+importer,options,host,undefined,undefined,mode).resolvedModule;
      if(exhausted)return {reason:'compiler-resolution-budget-exceeded'};
      const path=result&&relative(result.resolvedFileName);
      if(!path||!extensions.includes(posix.extname(path))||/\.d\.[cm]?ts$/.test(path))return {reason:'compiler-target-unavailable'};
      return {path,provenance:{method:'typescript-resolution',configHash:digest(readFile(config)),targetPathHash:digest(path)}};
    }catch{return {reason:'compiler-resolution-review-required'};}
  };
}

/** Resolve only bounded candidates from both snapshots and compare each group's
 * actual source sites. A match is source evidence, never a behavior or runtime
 * import-resolution proof; dynamic or escaped namespaces remain unconfirmed. */
export function observeModuleTargets(root,inventory,readBaseline,ts,groups){
  const targets=new Map(),resolutions=new Map(),requests=[];let targetBytes=0,claims=0;
  const compiler={source:compilerResolver(root,inventory,readBaseline,ts,'source'),destination:compilerResolver(root,inventory,readBaseline,ts,'destination')};
  function locate(side,importer,module){
    const key=JSON.stringify([side,importer,module]);
    if(resolutions.has(key))return resolutions.get(key);
    const relative=localModule.test(module);
    const resolution=compiler[side](importer,module);
    const compiled=relative&&resolution.reason==='compiler-config-unavailable'?null:resolution;
    const candidates=relative?candidatePaths(importer,module):compiled?.path?[compiled.path]:[],found=[];let unsafe=false;
    for(const path of candidates){
      if(sensitive.test(path)){unsafe=true;continue;}
      if(side==='source'){
        const entry=inventory.get(path);if(entry){if(entry.type!=='blob'||!/^100[67][0-7]{2}$/.test(entry.mode)||!Number.isSafeInteger(entry.size))unsafe=true;else found.push({path,entry,size:entry.size});}
      }else{
        try{const absolute=safePath(root,path),stat=lstatSync(absolute);if(stat.isFile()&&!stat.isSymbolicLink())found.push({path,absolute,size:stat.size});else if(!stat.isDirectory())unsafe=true;}
        catch(error){if(error.code!=='ENOENT'&&error.code!=='ENOTDIR')unsafe=true;}
      }
    }
    if(compiled&&relative&&found.length===1&&compiled.path!==found[0].path)unsafe=true;
    let result={status:unsafe?'unavailable':found.length>1?'ambiguous':'unavailable'};
    if(!unsafe&&found.length===1){
      const target=found[0],id=JSON.stringify([side,target.path]);
      if(targets.has(id))result={status:'selected',target:targets.get(id)};
      else if(targets.size>=maxTargets||target.size>maxTargetFile||targetBytes+target.size>maxTargetBytes)result={status:'limited'};
      else{targetBytes+=target.size;targets.set(id,target);result={status:'selected',target};}
    }
    if(compiled)result={...result,reason:compiled.reason??(result.target?undefined:result.status==='ambiguous'?'multiple-source-candidates':'compiler-target-review-required'),provenance:compiled.provenance};
    resolutions.set(key,result);return result;
  }
  for(const group of groups){
    const aliases=[];requests.push(aliases);
    if(!group.bindings)continue;
    const {before,after}=group.bindings;
    for(const name of new Set([...before.imports.keys(),...after.imports.keys()])){
      const a=before.imports.get(name),b=after.imports.get(name);
      if(!(a?.module||b?.module))continue;
      const alias={relative:Boolean(a?.relative||b?.relative),sameSpecifier:a?.foreign===b?.foreign,source:[],destination:[]};aliases.push(alias);
      for(const [side,binding,paths] of [['source',a,group.sourcePaths],['destination',b,group.destinationPaths]]){
        if(!binding?.module)continue;
        const members=binding.members?.size>1?[...binding.members].sort():[binding.imported];
        for(const importer of paths){
          const result=claims++<maxClaims?locate(side,importer,binding.module):{status:'limited'};
          alias[side].push({...result,members});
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
      if(!site.target)continue;
      // A physical alias counts once. Member paths share the site's hop budget
      // but never share cycle detection, wildcard obligations or origin identity.
      const budget={visits:0};
      site.paths=site.members.map(imported=>{
        const branch={imported,budget};
        if(imported!=='*'&&!site.target.exports?.names.has(imported)){
          branch.pending=new Set();
          frontier.push({site:branch,side,target:site.target,name:imported,ancestors:new Set(),required:[]});
        }
        return branch;
      });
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
      if(count>8-site.budget.visits||claims+count>maxClaims){site.chainLimited=true;site.invalid=true;continue;}
      const path=new Set(ancestors).add(key);
      for(const module of modules){
        site.budget.visits++;claims++;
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
    const result={status:'bounded-relative-source-observation',relativeAliases:aliases.filter(alias=>alias.relative).length,sourceSites:0,destinationSites:0,resolvedSites:0,ambiguousSites:0,unavailableSites:0,limitedSites:0,namedReexportSites:0,reexportCycleSites:0,reexportLimitedSites:0,changedOriginAliases:0,directExportSites:0,unconfirmedExportSites:0,identicalContentAliases:0,changedContentAliases:0,mixedContentAliases:0,unresolvedAliases:0,sameSpecifierChangedContentAliases:0};
    const compilerSites=[];let cycleAndLimitSites=0;
    for(const alias of aliases){
      for(const side of ['source','destination'])for(const site of alias[side]){
        if(site.provenance||site.reason)compilerSites.push({side,status:site.target?.contentHash?'resolved':site.status,reason:site.reason??null,provenance:site.provenance??null,contentHash:site.target?.contentHash??null});
      }
      result.sourceSites+=alias.source.length;result.destinationSites+=alias.destination.length;
      const origins={source:new Set(),destination:new Set()};
      let forwarded=false,allOrigins=true;
      const hashes={source:new Set(),destination:new Set()};let complete=Boolean(alias.source.length&&alias.destination.length);
      for(const side of ['source','destination'])for(const site of alias[side]){
        if(site.target?.contentHash){
          result.resolvedSites++;hashes[side].add(site.target.contentHash);
          const bindings=[];
          let direct=true;
          for(const branch of site.paths){
            const {imported}=branch;
            if(imported!=='*'&&site.target.exports?.names.has(imported)){
              bindings.push([imported,JSON.stringify([site.target.contentHash,imported])]);
            }else{
              direct=false;
              if(!branch.invalid&&!branch.pending?.size&&branch.origin)bindings.push([imported,branch.origin]);
            }
          }
          if(direct)result.directExportSites++;
          else if(bindings.length===site.paths.length)result.namedReexportSites++;
          else result.unconfirmedExportSites++;
          if(site.paths.some(branch=>branch.chain))forwarded=true;
          const cycle=site.paths.some(branch=>branch.cycle),limited=site.paths.some(branch=>branch.chainLimited);
          // Forge counts each unconfirmed physical site once. Keep the joint
          // reason in the detailed observation when both branches failed.
          if(cycle)result.reexportCycleSites++;
          else if(limited)result.reexportLimitedSites++;
          if(cycle&&limited)cycleAndLimitSites++;
          // Retain ordinary named-import comparisons across renamed facades.
          if(bindings.length===site.paths.length)origins[side].add(bindings.length===1?bindings[0][1]:JSON.stringify(bindings));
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
    if(compilerSites.length)result.compilerSites=compilerSites;
    if(cycleAndLimitSites)result.reexportCycleAndLimitSites=cycleAndLimitSites;
    return result;
  });
  return {observations,analysis:{physicalTargetsRead,reexportTargetsRead:physicalTargetsRead-initialReads,uniqueTargetContents:analyzed.size,reusedTargetContents:physicalTargetsRead-analyzed.size}};
}
