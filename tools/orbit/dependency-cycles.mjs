import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {extname,resolve} from 'node:path';

// Iterative Kosaraju: no recursive traversal depth limit, linear graph work.
export function dependencyCycles(edges){
  const outgoing=new Map(),incoming=new Map();
  for(const {from,to} of edges){
    if(!outgoing.has(from))outgoing.set(from,[]);
    if(!outgoing.has(to))outgoing.set(to,[]);
    if(!incoming.has(from))incoming.set(from,[]);
    if(!incoming.has(to))incoming.set(to,[]);
    outgoing.get(from).push(to);incoming.get(to).push(from);
  }
  const visited=new Set(),completed=[];
  for(const start of [...outgoing.keys()].sort()){
    if(visited.has(start))continue;
    visited.add(start);
    const stack=[{node:start,next:0}];
    while(stack.length){
      const frame=stack.at(-1),neighbors=outgoing.get(frame.node);
      if(frame.next<neighbors.length){
        const next=neighbors[frame.next++];
        if(!visited.has(next)){visited.add(next);stack.push({node:next,next:0});}
      }else{completed.push(frame.node);stack.pop();}
    }
  }
  const assigned=new Set(),cycles=[];
  for(const start of completed.reverse()){
    if(assigned.has(start))continue;
    const component=[],stack=[start];assigned.add(start);
    while(stack.length){
      const node=stack.pop();component.push(node);
      for(const parent of incoming.get(node))if(!assigned.has(parent)){assigned.add(parent);stack.push(parent);}
    }
    if(component.length>1||outgoing.get(start).includes(start))cycles.push(component.sort());
  }
  return cycles.sort((left,right)=>left[0].localeCompare(right[0]));
}

// Inspect literal import/export/require syntax. Function bodies defer requires;
// dynamic import() is reported separately even if it appears at top level.
function importModes(ts,filename,text){
  const source=ts.createSourceFile(filename,text,ts.ScriptTarget.Latest,true);
  const modes=new Map(),rank={type:0,deferred:1,eager:2};
  const observe=(specifier,mode)=>{
    if(!modes.has(specifier)||rank[mode]>rank[modes.get(specifier)])modes.set(specifier,mode);
  };
  function visit(node,inFunction=false){
    if(ts.isImportDeclaration(node)&&ts.isStringLiteralLike(node.moduleSpecifier)){
      const clause=node.importClause,bindings=clause?.namedBindings;
      const onlyTypes=clause?.isTypeOnly||(!clause?.name&&bindings&&ts.isNamedImports(bindings)&&bindings.elements.length>0&&bindings.elements.every(item=>item.isTypeOnly));
      observe(node.moduleSpecifier.text,onlyTypes?'type':'eager');
    }else if(ts.isExportDeclaration(node)&&node.moduleSpecifier&&ts.isStringLiteralLike(node.moduleSpecifier)){
      const exports=node.exportClause;
      const onlyTypes=node.isTypeOnly||(exports&&ts.isNamedExports(exports)&&exports.elements.length>0&&exports.elements.every(item=>item.isTypeOnly));
      observe(node.moduleSpecifier.text,onlyTypes?'type':'eager');
    }else if(ts.isImportTypeNode(node)&&ts.isLiteralTypeNode(node.argument)&&ts.isStringLiteralLike(node.argument.literal)){
      observe(node.argument.literal.text,'type');
    }else if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference)&&node.moduleReference.expression&&ts.isStringLiteralLike(node.moduleReference.expression)){
      observe(node.moduleReference.expression.text,node.isTypeOnly?'type':inFunction?'deferred':'eager');
    }else if(ts.isCallExpression(node)&&node.arguments.length&&ts.isStringLiteralLike(node.arguments[0])){
      if(node.expression.kind===ts.SyntaxKind.ImportKeyword)observe(node.arguments[0].text,'deferred');
      else if(ts.isIdentifier(node.expression)&&node.expression.text==='require')observe(node.arguments[0].text,inFunction?'deferred':'eager');
    }
    ts.forEachChild(node,child=>visit(child,inFunction||ts.isFunctionLike(node)));
  }
  visit(source);
  return modes;
}

function sourceModes(root,ts){
  const cache=new Map(),observations=new Map();
  return {
    classify(edge){
      let result=observations.get(edge.from);
      if(!result){
        const text=readFileSync(resolve(root,edge.from),'utf8'),extension=extname(edge.from);
        // API emits decorator metadata. The Web runtime erases types without it.
        // ESNext emission keeps the import/require distinction available to the audit.
        const api=edge.from.includes('/apps/api/')||edge.from.startsWith('packages/')&&!edge.from.startsWith('packages/orbit-ui/');
        const key=[createHash('sha256').update(text).digest('hex'),extension,api?'api':'web'].join(':');
        result=cache.get(key);
        if(!result){
          const syntax=importModes(ts,edge.from,text);
          const emitted=/\.[cm]?tsx?$/.test(extension)?ts.transpileModule(text,{fileName:edge.from,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,experimentalDecorators:api,emitDecoratorMetadata:api}}).outputText:text;
          result={syntax,emitted:importModes(ts,'emitted.js',emitted)};cache.set(key,result);
        }
        observations.set(edge.from,result);
      }
      const emitted=result.emitted.get(edge.specifier),syntax=result.syntax.get(edge.specifier);
      return emitted==='eager'||emitted==='deferred'?emitted:syntax==='type'?'type-only':syntax?'erased':'unclassified';
    },
    counts(){return {observedFiles:observations.size,uniqueSourceAnalyses:cache.size,reusedAnalyses:observations.size-cache.size};}
  };
}

function groupedCycles(cycles,canonical){
  const groups=new Map();
  for(const members of cycles){
    const sources=[...new Set(members.map(path=>canonical(path)))].sort();
    const key=JSON.stringify(sources),group=groups.get(key)||{sources,occurrences:[]};
    group.occurrences.push(members);groups.set(key,group);
  }
  return [...groups.values()].sort((a,b)=>a.sources[0].localeCompare(b.sources[0]));
}

// Boundary restrictions apply only to explicitly identified source layers.
// Other files are reported by the inventory but require ownership classification.
const forbiddenLayerDependencies={
  domain:new Set(['presentation','api','application','adapters','infrastructure']),
  ports:new Set(['presentation','api','adapters','infrastructure']),
  application:new Set(['presentation','api','adapters','infrastructure']),
  presentation:new Set(['api','application','domain','infrastructure']),
};

export function auditDependencyCycles(root,ts,nodes,edges,canonical){
  const imports=edges.filter(edge=>edge.kind==='import');
  const structural=dependencyCycles(imports);
  const componentOf=new Map();
  for(const [index,members] of structural.entries())for(const path of members)componentOf.set(path,index);
  const classifier=sourceModes(root,ts),internal=[];
  for(const edge of imports){
    if(componentOf.has(edge.from)&&componentOf.get(edge.from)===componentOf.get(edge.to))internal.push({...edge,mode:classifier.classify(edge)});
  }
  const eager=dependencyCycles(internal.filter(edge=>edge.mode==='eager'));
  const potential=dependencyCycles(internal.filter(edge=>edge.mode==='eager'||edge.mode==='unclassified'));
  const violations=[];
  for(const edge of imports){
    const from=nodes.get(edge.from)?.responsibilityLayer?.layer,to=nodes.get(edge.to)?.responsibilityLayer?.layer;
    if(forbiddenLayerDependencies[from]?.has(to))violations.push({...edge,fromLayer:from,toLayer:to,mode:classifier.classify(edge)});
  }
  const roleCounts={},authorityCounts={};
  for(const node of nodes.values())if(node.responsibilityLayer){const {layer,authority}=node.responsibilityLayer;roleCounts[layer]=(roleCounts[layer]||0)+1;authorityCounts[authority]=(authorityCounts[authority]||0)+1;}
  const modeCounts={};
  for(const edge of internal)modeCounts[edge.mode]=(modeCounts[edge.mode]||0)+1;
  return {schemaVersion:1,sourceGraph:{cycles:structural.length,files:structural.reduce((total,cycle)=>total+cycle.length,0),groups:groupedCycles(structural,canonical)},
    eagerGraph:{cycles:eager.length,files:eager.reduce((total,cycle)=>total+cycle.length,0),groups:groupedCycles(eager,canonical)},
    potentialEagerCycles:potential.length,internalModes:modeCounts,internalEdges:internal,layerViolations:violations,
    analysis:classifier.counts(),responsibilityCoverage:{classified:Object.values(roleCounts).reduce((sum,count)=>sum+count,0),unclassified:nodes.size-Object.values(roleCounts).reduce((sum,count)=>sum+count,0),roles:roleCounts,authorities:authorityCounts},limitations:['Source cycles include literal imports and reexports, including erased type references. Projection and plugin edges are excluded from the physical runtime graph.', 'Eager edges are observed in isolated TypeScript emission using API decorator metadata or Web type erasure. This is conservative static evidence, not a bundle or runtime trace.', 'Dynamic/computed imports and dependency injection need separate runtime evidence. Only source roles explicitly reviewed or declared by a layer directory are checked for forbidden implementation dependencies. Unclassified and mixed modules are accounted for separately.']};
}

// Reviewed roles for existing canonical modules. Mixed files and host-specific
// code keep their observed layer label until their responsibilities are audited.
const coreRoles={
  domain:['access/privileges.ts','access/profile-simulation-core.ts','access/editorial-permissions.ts','execution/context-retention.ts','execution/knowledge-graph.ts','execution/knowledge-consistency.ts','execution/knowledge-semantics.ts','git/rules.ts','plugins/common/identifiers.ts','plugins/card-layout-values.ts','execution/agent-resolution-policy.ts','execution/token-budget.ts','execution/model-router.ts','execution/context-compiler.ts','execution/discovery-review.ts','plugins/card-impact-policy.ts'],
  ports:['execution/knowledge-semantic-port.ts','execution/context-manifest.ts','delivery/contracts.ts','calendar/types.ts','mail/types.ts','orbit-architecture-contract.ts','execution/knowledge-record-contract.js','prompt-question.ts','prompt-result.ts','execution/local-tool-contract.ts','database-port.ts','backup-archives.ts','execution/discovery-review-store.ts','execution/context-bridge-contract.ts','execution/discovery-journal-contract.ts','execution/host-operations.ts','plugins/contract.ts','plugins/notification-contract.ts','plugins/ai-port.ts','backup-destinations.ts','execution/types.ts','execution/forge-run-contract.ts','execution/knowledge-history-contract.ts','execution/context-delivery.ts'],
  application:['execution/agent-resolution.ts','execution/project-registry.ts','execution/context-builder.ts','execution/execution-decision.ts','execution/execution.service.ts','execution/discovery-review-application.ts','execution/execution-recovery.ts','backup-service.ts','execution/context-runtime.ts','execution/context-bridge.ts','execution/knowledge-host.ts'],
  adapters:['google/credentials.ts','execution/knowledge-semantic-advisory.ts','plugins/local-tools.plugin.ts','execution/local-tool-executor.ts','execution/host-adapters.ts','execution/executor-composition.ts','backup-archive-adapter.ts','google/drive-backup.plugin.ts','plugins/ai/codex-provider.ts','execution/codex-executor.ts','execution/plugin-action-executor.ts','execution/context-bridge-adapter.ts','execution/context-bridge-mcp.ts','execution/forge-run-service-client.ts','plugins/external-project-spider/crawler.ts','plugins/external-project-spider/secure-web-request.ts','plugins/plugin-settings-host.ts'],
  infrastructure:['execution/context-technical-state.ts','db.ts','database-backup.ts','config-backup.ts','attachment-backup.ts','vault-backup.ts','execution/discovery-journal-repository.ts','execution/discovery-review-repository.ts','execution/context-bridge-repository.ts','execution/managed-process.ts','execution/workspace-process.ts','plugins/plugin-settings-boundary.ts','generate-web-push-keys.ts'],
};
const reviewedRoles=new Map(Object.entries(coreRoles).flatMap(([role,paths])=>paths.map(path=>['packages/orbit-core/src/'+path,role])));
// UI workflows own view state, composition and formatting. Browser/HTTP adapters
// own the external transport and storage; DTO contracts have no executable dependency.
const uiRoles={
  ports:['lib/api-contract.ts'],
  adapters:['lib/api.ts','lib/api-client.ts','lib/session.ts','lib/access-rbac-flow.ts','lib/profile-account-flow.ts','lib/card-description-upload.ts','lib/clipboard-files.ts'],
  presentation:['lib/view-helpers.ts','lib/plugin-availability.ts','lib/access-styles.ts','lib/history.ts','plugins/project-boards/use-creation-availability.ts','plugins/board-views/hierarchy.ts','lib/board-list-filter.ts','lib/board-tools-flow.ts','plugins/board-views/custom-field-filter.ts','lib/inbox.ts','lib/use-hydrated.ts','lib/comment-replies.ts','lib/plugin-navigation.ts','lib/home-session.ts','lib/shell-ui-flow.ts','lib/board-drag.ts','lib/permissions.ts','plugins/records/record-write-access.ts','lib/card-revision-history.ts','lib/social-login-flow.ts','plugins/board-views/search.ts','plugins/card-layouts/facet-backfill.logic.ts','lib/auth-login-flow.ts','lib/card-description.ts','lib/card-move.ts','lib/board-directory-flow.ts','lib/board-page-flow.ts','lib/home-board-search.ts'],
  infrastructure:['public/push-worker.js'],
};
for(const [role,paths] of Object.entries(uiRoles))for(const path of paths)reviewedRoles.set('packages/orbit-ui/src/'+path,role);
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-identity.ts','domain');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-queue.ts','application');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-configuration.ts','infrastructure');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-store.ts','infrastructure');
reviewedRoles.set('packages/orbit-prompts/src/prompt-project-directories.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-context.ts','application');
reviewedRoles.set('packages/orbit-observability/src/runtime-resource-history.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/plugins/trello/trello-client.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/integration-observation.ts','adapters');
reviewedRoles.set('packages/orbit-observability/src/integration-observation-collector.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/plugins/trello/trello.plugin.ts','declarations');
reviewedRoles.set('packages/orbit-core/src/plugins/ai/ai.plugin.ts','adapters');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-assistant-model.ts','domain');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-olx/ai-assistance.ts','application');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-lexical.js','domain');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-lexical-loader.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-retrieval.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/context-compactor.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-observations.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-runtime.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-run-repository.ts','infrastructure');
export function responsibilityLayer(path){
  const reviewed=reviewedRoles.get(path);
  if(reviewed)return {layer:reviewed,authority:'reviewed-source-role'};
  if(/(?:\.(?:spec|test)\.[cm]?[jt]sx?$|(?:^|\/)(?:__tests__|tests|test-support)\/)/.test(path))return {layer:'test',authority:'test-source-convention'};
  if(/\.d\.[cm]?ts$/.test(path))return {layer:'declarations',authority:'typescript-declaration'};
  if(/(?:^|\/)sql\/migrations\/.*\.sql$/.test(path))return {layer:'infrastructure',authority:'database-migration-source'};
  if(/(?:^|\/)sql\/.*\.sql$/.test(path))return {layer:'infrastructure',authority:'database-schema-source'};
  if(/(?:\/apps\/web\/|^packages\/orbit-ui\/|^packages\/orbit-core\/scaffold\/web\/).*\.css$/.test(path))return {layer:'presentation',authority:'stylesheet-source'};
  if(path==='packages/orbit-core/core-version.json'||/\/apps\/api\/core-version\.json$/.test(path))return {layer:'declarations',authority:'version-contract-metadata'};
  if(path==='workspace/app/apps/web/public/architecture-registry.json')return {layer:'declarations',authority:'architecture-registry-projection'};
  if(path==='products/rumo/app/apps/api/src/plugins/nutrition-data/taco-4a-edicao.json')return {layer:'infrastructure',authority:'reviewed-data-source'};
  if(/(?:^packages\/orbit-core\/|\/apps\/api\/)src\/execution\/workspace-supervisor\.py$/.test(path))return {layer:'infrastructure',authority:'reviewed-host-process'};
  if(/(?:^packages\/orbit-core\/|\/apps\/api\/)src\/execution\/context-bridge-peer\.py$/.test(path))return {layer:'adapters',authority:'reviewed-host-process'};
  const declared=/(?:^|\/)src\/(domain|application|ports|adapters|infrastructure)\//.exec(path)?.[1];
  if(declared)return {layer:declared,authority:'declared-directory'};
  // Framework entry points and view components have explicit presentation/API roles.
  // Files containing host services or mixed responsibilities still require review.
  if(/(?:\/apps\/web\/|^packages\/orbit-ui\/(?:src|app|components|plugins)\/|^packages\/orbit-core\/scaffold\/web\/app\/).*\.tsx$/.test(path))return {layer:'presentation',authority:'framework-view-source'};
  if(/(?:\/apps\/api\/src\/|^packages\/orbit-core\/src\/).*\.controller\.ts$/.test(path))return {layer:'api',authority:'controller-entrypoint'};
  if(/^(?:tools\/orbit|scripts)\//.test(path))return {layer:'engineering',authority:'development-tool-source'};
  return null;
}

/** Explicit type declarations/imports have no executable layer dependency. */
export function explicitTypeOnlyModule(ts,filename,text,parsed){
  if(!/\.[cm]?tsx?$/.test(filename))return false;
  const source=parsed??ts.createSourceFile(filename,text,ts.ScriptTarget.Latest,true);
  const isTypeDeclaration=statement=>ts.isTypeAliasDeclaration(statement)||ts.isInterfaceDeclaration(statement);
  if(source.parseDiagnostics.length||!source.statements.some(statement=>isTypeDeclaration(statement)||ts.isExportDeclaration(statement)&&(statement.isTypeOnly||!!statement.exportClause&&ts.isNamedExports(statement.exportClause)&&statement.exportClause.elements.length>0&&statement.exportClause.elements.every(item=>item.isTypeOnly))))return false;
  return source.statements.every(statement=>{
    if(isTypeDeclaration(statement)||ts.isEmptyStatement(statement))return true;
    if(ts.isImportDeclaration(statement)){
      const clause=statement.importClause,bindings=clause?.namedBindings;
      return clause?.isTypeOnly===true||!clause?.name&&!!bindings&&ts.isNamedImports(bindings)&&bindings.elements.length>0&&bindings.elements.every(item=>item.isTypeOnly);
    }
    if(ts.isExportDeclaration(statement))return statement.isTypeOnly||!!statement.exportClause&&ts.isNamedExports(statement.exportClause)&&statement.exportClause.elements.every(item=>item.isTypeOnly);
    return false;
  });
}

/** A pure forwarding module has no local implementation and no import side effects.
 * Its role may be inherited only when every forwarded source resolves to one known layer. */
export function forwardingSpecifiers(ts,filename,text,parsed){
  if(!/\.[cm]?[jt]sx?$/.test(filename))return null;
  const source=parsed??ts.createSourceFile(filename,text,ts.ScriptTarget.Latest,true);
  if(source.parseDiagnostics.length)return null;
  const statements=source.statements.filter(statement=>!ts.isEmptyStatement(statement));
  if(!statements.length||!statements.every(statement=>ts.isExportDeclaration(statement)&&statement.moduleSpecifier&&ts.isStringLiteralLike(statement.moduleSpecifier)))return null;
  return [...new Set(statements.map(statement=>statement.moduleSpecifier.text))].sort();
}

export function resolveForwardingRoles(nodes,edges,pending){
  const outgoing=new Map();
  for(const edge of edges)if(edge.kind==='import'||edge.kind==='projected-import'){
    const list=outgoing.get(edge.from)||[];list.push(edge);outgoing.set(edge.from,list);
  }
  let changed=true,inherited=0;
  while(changed){
    changed=false;
    for(const [source,{sites,specifiers}] of pending){
      const roles=new Set();let unresolved=false;
      for(const path of sites)for(const specifier of specifiers){
        const targets=(outgoing.get(path)||[]).filter(edge=>edge.specifier===specifier);
        if(!targets.length){unresolved=true;continue;}
        for(const target of targets){const role=nodes.get(target.to)?.responsibilityLayer?.layer;if(!role)unresolved=true;else roles.add(role);}
      }
      if(unresolved||roles.size!==1)continue;
      const role={layer:roles.values().next().value,authority:'forwarding-source-role'};
      for(const path of sites)nodes.get(path).responsibilityLayer=role;
      inherited+=sites.length;pending.delete(source);changed=true;
    }
  }
  return inherited;
}
