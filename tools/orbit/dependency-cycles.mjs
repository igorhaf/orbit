import {originalRoots} from './stable-sources.mjs';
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

const responsibilityLayers=new Set(['presentation','api','application','domain','ports','adapters','infrastructure','declarations','engineering','test']);

/** Evaluate proposed source roles on the already observed graph. The actual
 * classification and approval gate remain unchanged. Identical projections share
 * one proposed role and one violation group. */
export function previewResponsibilityRoles(nodes,edges,groups,proposals,canonical,forwarding){
  if(!proposals||typeof proposals!=='object'||Array.isArray(proposals)||Object.keys(proposals).length<1||Object.keys(proposals).length>1000)throw new Error('Invalid responsibility role proposals.');
  const bySource=new Map(groups.map(group=>[group.source,group]));
  const proposed=new Map();
  for(const [source,role] of Object.entries(proposals)){
    const group=bySource.get(source);
    if(!group||!responsibilityLayers.has(role))throw new Error('Role proposals must identify an unclassified canonical source and a known layer.');
    for(const site of group.sites)proposed.set(site,role);
  }
  const hypothetical=new Map([...nodes].map(([path,node])=>[path,{...node}]));
  for(const [path,layer] of proposed)hypothetical.get(path).responsibilityLayer={layer,authority:'proposed-source-role'};
  const inferredForwarders=resolveForwardingRoles(hypothetical,edges,new Map(forwarding));
  const affected=path=>!nodes.get(path)?.responsibilityLayer&&!!hypothetical.get(path)?.responsibilityLayer;
  const roleOf=path=>hypothetical.get(path)?.responsibilityLayer?.layer;
  const violations=new Map();let physicalViolations=0;
  for(const edge of edges){
    if(edge.kind!=='import'||!affected(edge.from)&&!affected(edge.to))continue;
    const fromLayer=roleOf(edge.from),toLayer=roleOf(edge.to);
    if(!forbiddenLayerDependencies[fromLayer]?.has(toLayer))continue;
    physicalViolations++;
    const from=canonical(edge.from),to=canonical(edge.to),key=JSON.stringify([from,to,fromLayer,toLayer]);
    const group=violations.get(key)??{from,to,fromLayer,toLayer,occurrences:0};group.occurrences++;violations.set(key,group);
  }
  const entries=[...violations.values()].sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to));
  return {status:physicalViolations?'conflicts':'no_conflicts_observed',proposedSources:Object.keys(proposals).length,proposedSites:proposed.size,inferredForwarders,physicalViolations,violationGroups:entries.length,entries:entries.slice(0,20),truncated:entries.length>20,authority:'hypothetical-role-preview'};
}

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
reviewedRoles.set('packages/orbit-prompts/src/operational-agents.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/api/whatsapp.controller.ts','api');
reviewedRoles.set('packages/orbit-prompts/src/plugins/meta-whatsapp-assistant/meta-whatsapp-assistant.plugin.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-queue.ts','application');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-configuration.ts','infrastructure');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-store.ts','infrastructure');
// Runtime adapters retain the host-specific policies for collaboration, remote execution and budgets.
for (const host of ['forge','workspace','products/rumo','products/gastro-oceanica'])
  reviewedRoles.set(host+'/app/apps/api/src/plugins/ai/prompt-sessions.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-policy.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-budget.ts','domain');
reviewedRoles.set('packages/orbit-prompts/src/prompt-project-directories.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-context.ts','application');
reviewedRoles.set('packages/orbit-observability/src/runtime-resource-history.ts','infrastructure');
reviewedRoles.set('packages/orbit-observability/src/component-evidence.ts','infrastructure');
// Public barrels bridge multiple layers and contain no implementation.
reviewedRoles.set('packages/orbit-observability/src/contract.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/trello-sync.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/trello/trello-client.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/integration-observation.ts','adapters');
reviewedRoles.set('packages/orbit-observability/src/integration-observation-collector.ts','infrastructure');
reviewedRoles.set('packages/orbit-observability/src/browser-resource-meter.ts','application');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-olx/browser-resource-observation.ts','adapters');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-olx/worker.ts','adapters');
reviewedRoles.set('packages/orbit-observability/src/integration-loss-journal.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/plugins/trello/trello.plugin.ts','declarations');
reviewedRoles.set('packages/orbit-core/src/plugins/ai/ai.plugin.ts','adapters');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-assistant-model.ts','domain');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-olx/ai-assistance.ts','application');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-lexical.js','domain');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-lexical-loader.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-retrieval.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/context-compactor.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/registries.ts','adapters');
for(const path of [
  'packages/orbit-cards/src/cards-search.ts',
  'packages/orbit-cards/src/cards-archive.ts',
  'packages/orbit-cards/src/cards-board-cards.ts',
  'packages/orbit-cards/src/cards-board-create.ts',
  'packages/orbit-cards/src/cards-board-delete.ts',
  'packages/orbit-cards/src/cards-board-get.ts',
  'packages/orbit-cards/src/cards-board-list.ts',
  'packages/orbit-cards/src/cards-board-state.ts',
  'packages/orbit-cards/src/cards-board-update.ts',
  'packages/orbit-cards/src/cards-copy-content.ts',
  'packages/orbit-cards/src/cards-history.ts',
  'packages/orbit-cards/src/cards-list-copy.ts',
  'packages/orbit-cards/src/cards-list-lifecycle.ts',
  'packages/orbit-cards/src/cards-board-copy.ts',
  'packages/orbit-cards/src/cards-content.ts',
  'packages/orbit-cards/src/cards-card-mutation.ts',
  'packages/orbit-cards/src/cards-card-batch.ts',
])reviewedRoles.set(path,'infrastructure');
for(const path of [
  'packages/orbit-cards/src/cards.plugin.ts',
  'forge/app/apps/api/src/plugins/environment-management/platform-operations.plugin.ts',
  'workspace/app/apps/api/src/plugins/environment-management/ai-economy.plugin.ts',
])reviewedRoles.set(path,'declarations');
for(const path of [
  'products/rumo/app/apps/api/src/plugins/rumo-assistant.plugin.ts',
  'products/rumo/app/apps/api/src/plugins/rumo-nutrition.plugin.ts',
  'products/rumo/app/apps/api/src/plugins/rumo-olx/rumo-olx.plugin.ts',
])reviewedRoles.set(path,'adapters');
for(const path of [
  'packages/orbit-core/src/cloudflare-tunnel/configuration.ts',
  'packages/orbit-core/src/mail/security.ts',
  'packages/orbit-core/src/card-rules.ts',
  'packages/orbit-core/src/plugins/board-views/required-views.ts',
  'packages/orbit-core/src/git/review.ts',
  'packages/orbit-core/src/migration-backup-policy.ts',
  'packages/orbit-core/src/execution/prompt-run-mode.ts',
  'packages/orbit-cards/src/card-dependency-graph.ts',
  'packages/orbit-prompts/src/agent-selection.ts',
])reviewedRoles.set(path,'domain');
for(const path of [
  'packages/orbit-core/src/access/access-policy.ts',
  'packages/orbit-cards/src/cards-host.contract.ts',
])reviewedRoles.set(path,'ports');
for(const path of [
  'packages/orbit-core/src/execution/development-policy.ts',
  'packages/orbit-prompts/src/session-lifecycle.ts',
])reviewedRoles.set(path,'application');
for(const path of [
  'packages/orbit-core/src/plugins/ai/embeddings.ts',
  'packages/orbit-core/src/delivery/executors.ts',
  'packages/orbit-core/src/dropbox/dropbox.client.ts',
  'packages/orbit-core/src/github/github.client.ts',
  'packages/orbit-core/src/public-api-url.ts',
  'packages/orbit-core/src/google/redirect-uri.ts',
  'packages/orbit-core/src/access/profile-simulation-context.ts',
  'packages/orbit-core/src/access/environment-inventory-auth.ts',
  'packages/orbit-core/src/calendar/microsoft-timezones.ts',
  'packages/orbit-core/src/git/pipeline.ts',
  'packages/orbit-core/src/notebook-markdown.ts',
  'packages/orbit-core/src/notebook-sanitizer.ts',
  'packages/orbit-core/src/execution/plugin-action-executor.ts',
  'packages/orbit-observability/src/product-native-observability.ts',
])reviewedRoles.set(path,'adapters');
for(const path of [
  'packages/orbit-core/src/secrets.ts',
  'packages/orbit-core/src/keyring-crypto.ts',
  'packages/orbit-core/src/codex-home.ts',
  'packages/orbit-core/src/execution/workspace-root.ts',
  'packages/orbit-core/src/access/bootstrap-root.ts',
  'packages/orbit-core/src/plugins/webhook-delivery-claim.ts',
  'packages/orbit-core/src/plugins/webhook-event-enqueue.ts',
  'packages/orbit-core/src/plugins/ai/activity-repository.ts',
  'packages/orbit-prompts/src/operational-agent-events.ts',
])reviewedRoles.set(path,'infrastructure');
for(const path of [
  'packages/orbit-core/src/plugins/software-development/software-development.plugin.ts',
  'packages/orbit-core/src/plugins/labels/labels.plugin.ts',
  'packages/orbit-core/src/plugins/notebooks.ts',
  'packages/orbit-core/src/plugins/process-board/process-board.plugin.ts',
  'packages/orbit-core/src/plugins/settings.ts',
  'packages/orbit-core/src/plugins/workspace-vault.ts',
  'packages/orbit-cards/src/workspace-cards.plugin.ts',
  'packages/orbit-prompts/src/prompts.plugin.ts',
])reviewedRoles.set(path,'declarations');
reviewedRoles.set('packages/orbit-core/src/boards/board-membership.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/api/access.guard.ts','api');
reviewedRoles.set('packages/orbit-core/src/plugins/records/rules.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-observations.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-runtime.ts','adapters');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-run-repository.ts','infrastructure');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-run-port.ts','ports');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-execution.ts','application');
reviewedRoles.set('packages/orbit-prompts/src/card-prompt-collaboration.ts','application');
reviewedRoles.set('packages/orbit-cards/src/card-type-policy.ts','domain');
reviewedRoles.set('packages/orbit-cards/src/card-types-host.ts','adapters');
reviewedRoles.set('packages/orbit-cards/src/card-types.controller.ts','api');
reviewedRoles.set('packages/orbit-cards/src/api/card-links.controller.ts','api');
reviewedRoles.set('packages/orbit-cards/src/cards-dependencies.ts','adapters');
reviewedRoles.set('packages/orbit-cards/src/cards-succession.ts','adapters');
// Plugin contributions and registration remain at the compatibility entry points.
reviewedRoles.set('packages/orbit-core/src/plugins/cms.plugin.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/card-layouts.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/mail/mail.service.ts','adapters');
reviewedRoles.set('packages/orbit-cards/src/card-types-base.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/ai/queue-management.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/board-views/board-views.service.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/board-views/board-views.controller.ts','api');
reviewedRoles.set('packages/orbit-core/src/plugins/board-views/board-views.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/vault/vault.service.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/labels/labels.service.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/labels/labels.controller.ts','api');
reviewedRoles.set('packages/orbit-core/src/plugins/labels/labels.manager.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/access/management.service.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/access/management.controller.ts','api');
reviewedRoles.set('packages/orbit-core/src/access/management.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/ai/knowledge-retrieval.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/plugin-lifecycle.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/plugin-settings.ts','adapters');
// Compatibility barrels contain only reexports; declarations bind application use cases.
for(const path of ['dropbox/dropbox.plugin.ts','github/github.plugin.ts','plugins/webhooks.ts','plugins/notifications.ts','workspaces/workspace-branding.ts','workspaces/workspaces.plugin.ts','plugins/ai/card-service.ts','cloudflare-tunnel/cloudflare-tunnel.plugin.ts','delivery/runner.ts','access/auth-lifecycle.ts','access/auth-email-change.ts','access/mfa.ts','access/social-login.ts','prompt-sessions.ts','card-extensions.ts','access/access-engine.ts','features.ts'])reviewedRoles.set(`packages/orbit-core/src/${path}`,'adapters');
for(const path of ['dropbox/dropbox.definition.ts','github/github.definition.ts','plugins/webhooks.definition.ts','workspaces/workspace-branding.definition.ts','workspaces/workspaces.definition.ts','cloudflare-tunnel/cloudflare-tunnel.definition.ts'])reviewedRoles.set(`packages/orbit-core/src/${path}`,'declarations');
reviewedRoles.set('packages/orbit-core/src/plugins/plugin-settings.service.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/plugin-settings.controller.ts','api');
reviewedRoles.set('packages/orbit-core/src/execution/editorial-plugin-settings-orchestration.ts','adapters');
reviewedRoles.set('packages/orbit-cards/src/workspace-reconciliation-label-policy.ts','domain');
reviewedRoles.set('packages/orbit-cards/src/workspace-reconciliation-labels.ts','adapters');
// Responsibilities reviewed from the source declarations, imports and implementation.
for(const path of [
  "forge/app/apps/api/src/plugins/codex-ide/forge-gateway.ts",
  "forge/app/apps/api/src/plugins/codex-ide/transport.ts",
  "forge/app/apps/api/src/plugins/codex-ide/project-map.ts",
  "forge/app/apps/api/src/plugins/external-project-spider/operations-auth.ts",
  "forge/app/apps/api/src/product-observability-client.ts",
  "packages/orbit-core/src/alexa-orbit/alexa-orbit.plugin.ts",
  "packages/orbit-core/src/alexa-orbit/body-parser.ts",
  "packages/orbit-core/src/alexa-orbit/security.ts",
  "packages/orbit-core/src/calendar/microsoft-graph.ts",
  "packages/orbit-core/src/calendar/microsoft-teams.plugin.ts",
  "packages/orbit-core/src/calendar/orbit-card-provider.ts",
  "packages/orbit-core/src/cloudflare-tunnel/cloudflared-adapter.ts",
  "packages/orbit-core/src/delivery/git-service.ts",
  "packages/orbit-core/src/delivery/handlers.ts",
  "packages/orbit-core/src/execution/orbit-automation.ts",
  "packages/orbit-core/src/mail/connection-client.ts",
  "packages/orbit-core/src/mail/gmail.plugin.ts",
  "packages/orbit-core/src/mail/outlook-mail.plugin.ts",
  "packages/orbit-core/src/managed-backup.ts",
  "packages/orbit-core/src/plugins/codex-ide/forge-run-gateway.ts",
  "packages/orbit-core/src/plugins/external-project-spider/web-workflow.ts",
  "packages/orbit-core/src/plugins/trello/trello-sync.service.ts",
  "packages/orbit-core/src/request-validation.ts",
  "packages/orbit-core/src/security/secure-https-target.ts",
  "packages/orbit-core/src/vault-crypto.ts",
  "products/rumo/app/apps/api/src/plugins/pluggy-client.ts",
  "products/rumo/app/apps/api/src/plugins/pluggy-webhooks.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-cards-host.adapter.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-olx/api-connection.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-olx/browser-adapter.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-olx/olx-client.ts",
  "workspace/app/apps/api/src/plugins/codex-ide/forge-gateway.client.ts",
  "workspace/app/apps/api/src/plugins/codex-ide/transport.ts",
  "workspace/app/apps/api/src/plugins/environment-management/delivery-adapter.ts",
  "workspace/app/apps/api/src/plugins/environment-management/runtime/spider-operations.ts",
])reviewedRoles.set(path,'adapters');
for(const path of [
  "forge/app/apps/api/src/access/access.ts",
  "packages/orbit-core/src/access/route-policy-audit.ts",
  "packages/orbit-core/src/delivery/controller.ts",
  "packages/orbit-core/src/plugins/records/audit.ts",
  "packages/orbit-prompts/src/operational-agent-host.ts",
  "products/gastro-oceanica/app/apps/api/src/access/access.ts",
  "products/rumo/app/apps/api/src/access/access.ts",
  "workspace/app/apps/api/src/access/access.ts",
  "workspace/app/apps/api/src/architecture-observability.ts",
])reviewedRoles.set(path,'api');
for(const path of [
  "packages/orbit-core/src/calendar/source-registry.ts",
  "packages/orbit-core/src/mail/provider-registry.ts",
  "packages/orbit-prompts/src/assistant-engine.ts",
  "packages/orbit-prompts/src/card-prompt-material.ts",
])reviewedRoles.set(path,'application');
for(const path of [
  "forge/app/apps/api/src/plugins/annotations/definition.ts",
  "forge/app/apps/api/src/plugins/environment-management/environment-management-config.ts",
  "forge/app/apps/api/src/plugins/external-project-spider/definition.ts",
  "forge/app/apps/api/src/plugins/external-project-spider/operations-route.ts",
  "forge/app/apps/api/src/runtime-identity.ts",
  "packages/orbit-core/src/plugins/board-views/board-view.plugins.ts",
  "packages/orbit-core/src/plugins/codex-ide/codex-ide.plugin.ts",
  "packages/orbit-core/src/plugins/environment-management/environment-management.plugin.ts",
  "products/gastro-oceanica/app/apps/api/src/plugins/annotations/definition.ts",
  "products/gastro-oceanica/app/apps/api/src/plugins/gastro-units/definition.ts",
  "products/gastro-oceanica/app/apps/api/src/professional-profile-catalog.ts",
  "products/gastro-oceanica/app/apps/api/src/runtime-identity.ts",
  "products/rumo/app/apps/api/src/plugins/external-project-spider/definition.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-cards.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-settings.ts",
  "products/rumo/app/apps/api/src/runtime-identity.ts",
  "workspace/app/apps/api/src/plugins/environment-management/environment-management-config.ts",
  "workspace/app/apps/api/src/plugins/workspace-settings.ts",
  "workspace/app/apps/api/src/runtime-identity.ts",
])reviewedRoles.set(path,'declarations');
for(const path of [
  "packages/orbit-core/src/access/board-membership.ts",
  "packages/orbit-core/src/cloudflare-tunnel/redaction.ts",
  "packages/orbit-core/src/orbit-architecture-prompt.ts",
  "packages/orbit-core/src/plugins/plugin-settings-policy.ts",
  "products/gastro-oceanica/app/apps/api/src/gastro-ai-policy.ts",
  "products/gastro-oceanica/app/apps/api/src/plugins/plugin-settings-policy.ts",
  "products/rumo/app/apps/api/src/plugins/finance-engine.ts",
])reviewedRoles.set(path,'domain');
for(const path of [
  "packages/orbit-core/src/dev-watch-core.mjs",
  "workspace/app/apps/api/src/card-facet-backfill.ts",
  "workspace/app/apps/api/src/card-facet-dual-backfill.ts",
  "workspace/app/apps/api/src/gastro-impact-backfill.ts",
])reviewedRoles.set(path,'engineering');
for(const path of [
  "forge/app/apps/api/src/plugins/codex-ide/undo.ts",
  "packages/orbit-cards/src/cards-crud.ts",
  "packages/orbit-cards/src/cards-lists.ts",
  "packages/orbit-cards/src/cards-update.ts",
  "packages/orbit-cards/src/notebook-card.ts",
  "packages/orbit-core/src/access/login-history.ts",
  "packages/orbit-core/src/backup.ts",
  "packages/orbit-core/src/calendar/microsoft-subscriptions.ts",
  "packages/orbit-core/src/cloudflare-tunnel/process-manager.ts",
  "packages/orbit-core/src/codex-limits.ts",
  "packages/orbit-core/src/comments/comment-bundle.ts",
  "packages/orbit-core/src/credential-store.ts",
  "packages/orbit-core/src/data-protector.ts",
  "packages/orbit-core/src/delivery/management.ts",
  "packages/orbit-core/src/execution/context-bridge-peer.ts",
  "packages/orbit-core/src/execution/discovery-editorial-policy-store.ts",
  "packages/orbit-core/src/execution/editorial-authorization-generation.ts",
  "packages/orbit-core/src/execution/editorial-plugin-settings-writer.ts",
  "packages/orbit-core/src/google-drive-backup.ts",
  "packages/orbit-core/src/migrate-integration-credentials.ts",
  "packages/orbit-core/src/migrate.ts",
  "packages/orbit-core/src/migrations.ts",
  "packages/orbit-core/src/plugins/ai/knowledge-retention.ts",
  "packages/orbit-core/src/plugins/card-facet-proposals.ts",
  "packages/orbit-core/src/plugins/notebooks-service.ts",
  "packages/orbit-core/src/plugins/records/documents.ts",
  "packages/orbit-core/src/seed.ts",
  "products/gastro-oceanica/app/apps/api/scripts/seed-gastro-demo.ts",
  "products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts",
  "workspace/app/apps/api/src/plugins/codex-ide/undo.ts",
  "workspace/app/apps/api/src/plugins/environment-management/runtime/host-monitor.ts",
])reviewedRoles.set(path,'infrastructure');
for(const path of [
  "packages/orbit-core/src/execution/process-resource-contract.ts",
  "packages/orbit-core/src/plugins/external-project-spider/spider-contract.ts",
])reviewedRoles.set(path,'ports');
for(const path of [
  "forge/app/apps/web/components/branding-defaults.ts",
  "forge/app/apps/web/plugins/codex-ide/types.ts",
  "packages/orbit-ui/src/lib/execution.ts",
  "products/gastro-oceanica/app/apps/web/components/branding-defaults.ts",
  "products/gastro-oceanica/app/apps/web/components/clinical-template-validation.ts",
  "products/gastro-oceanica/app/apps/web/lib/gastro-report-period.ts",
  "products/gastro-oceanica/app/apps/web/lib/gastro-role-presets.ts",
  "products/gastro-oceanica/app/apps/web/plugins/records/encounter-timer.ts",
  "products/rumo/app/apps/web/app/assistant/session-state.ts",
  "products/rumo/app/apps/web/components/branding-defaults.ts",
  "workspace/app/apps/web/plugins/codex-ide/reconciliation-execution.ts",
  "workspace/app/apps/web/plugins/environment-management/architecture-graph.ts",
  "workspace/app/apps/web/plugins/environment-management/architecture-observability-metrics.ts",
])reviewedRoles.set(path,'presentation');
for(const path of [
  "packages/orbit-core/src/integration-test-db.ts",
])reviewedRoles.set(path,'test');
// The execution use cases obtain these concrete boundaries through the host ports.
for(const path of [
  'packages/orbit-core/src/execution/operational-memory.ts',
  'packages/orbit-core/src/execution/run-repository.ts',
  'packages/orbit-core/src/execution/workspace-run-repository.ts',
  'packages/orbit-core/src/plugins/card-facet-store.ts',
])reviewedRoles.set(path,'infrastructure');
for(const path of [
  'packages/orbit-core/src/execution/runtime-code-policy.ts',
  'packages/orbit-core/src/orbit-events.ts',
])reviewedRoles.set(path,'adapters');
// Reviewed host composition and separated context/access adapters.
for(const path of [
  'forge/app/apps/api/src/access/access-host-policy.ts',
  'forge/app/apps/api/src/branding-defaults.ts',
  'forge/app/apps/api/src/main.ts',
  'forge/app/apps/api/src/plugins/card-impact-host-policy.ts',
  'forge/app/apps/api/src/seed-host-policy.ts',
  'packages/orbit-core/scaffold/api/src/main.ts',
  'packages/orbit-core/src/access/login-attempts.ts',
  'packages/orbit-core/src/access/login-factors.ts',
  'packages/orbit-core/src/access/profile-simulation-plugins.ts',
  'packages/orbit-core/src/access/request-rate-limits.ts',
  'packages/orbit-core/src/boards/legacy-collection-board-policy.ts',
  'packages/orbit-core/src/branding-seed.ts',
  'packages/orbit-core/src/cloudflare-tunnel/integration.ts',
  'packages/orbit-core/src/execution/codex-context-bridge.ts',
  'packages/orbit-core/src/execution/context-bridge-mcp-entry.ts',
  'packages/orbit-core/src/execution/discovery-publication-knowledge.ts',
  'packages/orbit-core/src/execution/editorial-authorization-snapshot.ts',
  'packages/orbit-core/src/plugins/ai/agent-suggestion.ts',
  'packages/orbit-core/src/plugins/ai/routes.ts',
  'packages/orbit-core/src/plugins/project-boards/project-boards.plugin.ts',
  'packages/orbit-core/src/plugins/sdk.ts',
  'packages/orbit-core/src/plugins/vault/vault.plugin.ts',
  'packages/orbit-core/src/vault-integration-credentials.ts',
  'products/gastro-oceanica/app/apps/api/src/access/access-host-policy.ts',
  'products/gastro-oceanica/app/apps/api/src/branding-defaults.ts',
  'products/gastro-oceanica/app/apps/api/src/main.ts',
  'products/gastro-oceanica/app/apps/api/src/plugins/card-impact-host-policy.ts',
  'products/gastro-oceanica/app/apps/api/src/seed-host-policy.ts',
  'products/rumo/app/apps/api/src/access/access-host-policy.ts',
  'products/rumo/app/apps/api/src/branding-defaults.ts',
  'products/rumo/app/apps/api/src/main.ts',
  'products/rumo/app/apps/api/src/plugins/card-impact-host-policy.ts',
  'products/rumo/app/apps/api/src/seed-host-policy.ts',
  'workspace/app/apps/api/src/access/access-host-policy.ts',
  'workspace/app/apps/api/src/access/login-flow.ts',
  'workspace/app/apps/api/src/main.ts',
  'workspace/app/apps/api/src/plugins/card-impact-host-policy.ts',
  'workspace/app/apps/api/src/seed-host-policy.ts',
])reviewedRoles.set(path,'adapters');
for(const path of [
  'packages/orbit-core/src/plugins/records/catalog.ts',
])reviewedRoles.set(path,'declarations');
for(const path of [
  'packages/orbit-core/src/plugins/records/ownership.ts',
])reviewedRoles.set(path,'domain');
for(const path of [
  'packages/orbit-core/src/card-contexts.ts',
  'packages/orbit-core/src/migration-equivalence.ts',
  'packages/orbit-core/src/seed-policy.ts',
])reviewedRoles.set(path,'infrastructure');
reviewedRoles.set('packages/orbit-core/src/execution/context-compiler-host.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/isolated-execution-policy.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/project-checks.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/orbit-architecture-host.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/orbit-architecture.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/core-compatibility.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/runtime-identity.ts','declarations');
reviewedRoles.set('packages/orbit-core/src/card-versions.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/discovery-review-sources.ts','application');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-bridge.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/discovery-review-access-host.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/discovery-editorial-observation.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/git/integration-gate.ts','adapters');
reviewedRoles.set('forge/app/apps/api/src/architecture-observability.ts','adapters');
reviewedRoles.set('workspace/app/apps/api/src/workspace-native-observability.ts','adapters');
reviewedRoles.set('products/rumo/app/apps/api/src/rumo-marketplace-observability.ts','adapters');
reviewedRoles.set('forge/app/apps/api/src/architecture-operations.ts','adapters');
reviewedRoles.set('forge/app/apps/api/src/dsr-observability.ts','adapters');
reviewedRoles.set('forge/app/apps/api/src/architecture-run-link.ts','adapters');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/gastro-clinic-calendar.ts','adapters');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/plugins/gastro-clinic-sidebar.ts','api');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/gastro-clinic.plugin.ts','api');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/gastro-finance.plugin.ts','api');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/gastro-reports.plugin.ts','api');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/gastro-inventory.plugin.ts','api');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/gastro-clinic-scheduling.ts','api');
reviewedRoles.set('products/gastro-oceanica/app/apps/api/src/plugins/gastro-units/units-api.ts','api');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-operational-events.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/context-bridge-host.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/knowledge-record-host.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/config.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/security.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/provider-process.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/branding.ts','api');
reviewedRoles.set('packages/orbit-core/src/env-settings.ts','api');
reviewedRoles.set('packages/orbit-core/src/alexa-orbit/model.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/alexa-orbit/interpretation.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/tool-diagnostics.ts','adapters');
reviewedRoles.set('workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts','infrastructure');
reviewedRoles.set('forge/app/apps/api/src/plugins/codex-ide/planning-budget.ts','domain');
reviewedRoles.set('workspace/app/apps/api/src/architecture-run-owner.ts','adapters');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/nutrition-engine.ts','adapters');
reviewedRoles.set('packages/orbit-core/scaffold/api/src/plugin-registry.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/scaffold/api/src/access.ts','infrastructure');
reviewedRoles.set('workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts','adapters');
reviewedRoles.set('workspace/app/apps/api/src/plugins/environment-management/runtime/release-operations.ts','adapters');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-task-reminders.ts','infrastructure');
reviewedRoles.set('workspace/app/apps/api/src/plugins/environment-management/runtime/rag-monitoring.ts','infrastructure');
reviewedRoles.set('workspace/app/apps/api/src/plugins/environment-management/environment-management.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/editorial-plugin-settings-recovery.ts','application');
reviewedRoles.set('packages/orbit-core/src/execution/discovery-journal-host.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/discovery-review-runtime.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/workspace-coordinator.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/execution/isolated-checkout.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/execution/file-scope.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/execution/discovery-journal.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/execution/discovery-editorial-authority.ts','infrastructure');
reviewedRoles.set('packages/orbit-core/src/monitoring.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/records/records.service.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/git/git.plugin.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/alexa-orbit/alexa-orbit.service.ts','adapters');
reviewedRoles.set('packages/orbit-core/src/plugins/record-cards/record-cards.plugin.ts','api');
reviewedRoles.set('packages/orbit-core/src/calendar/google-calendar.plugin.ts','api');
reviewedRoles.set('packages/orbit-core/src/calendar/outlook-calendar.plugin.ts','api');
reviewedRoles.set('packages/orbit-core/src/calendar/calendar.service.ts','api');
reviewedRoles.set('packages/orbit-core/src/planner/planner.plugin.ts','adapters');
// Forge HTTP composition and the iClinic plugin descriptor. Rules and stores live in dedicated layers.
reviewedRoles.set('forge/app/apps/api/src/plugins/adope-events/adope-events.plugin.ts','api');
reviewedRoles.set('forge/app/apps/api/src/plugins/cms/adope-home.plugin.ts','api');
reviewedRoles.set('forge/app/apps/api/src/plugins/cms/adope-site.plugin.ts','api');
reviewedRoles.set('forge/app/apps/api/src/plugins/crm/crm.plugin.ts','api');
reviewedRoles.set('forge/app/apps/api/src/plugins/external-project-spider/saas/iclinic.ts','declarations');
reviewedRoles.set('forge/app/apps/api/src/plugins/external-project-spider/spider.service.ts','adapters');
reviewedRoles.set('workspace/app/apps/api/src/plugins/card-types.ts','api');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-task-cards.ts','api');
// Rumo Marketplace HTTP composition and OLX chat adapter. Rules and stores live in dedicated layers.
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-marketplace-cards.ts','api');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-olx/chat-service.ts','adapters');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-finance.ts','api');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-nutrition.ts','api');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-assistant.ts','api');
reviewedRoles.set('products/rumo/app/apps/api/src/plugins/rumo-olx/rumo-olx.service.ts','adapters');
export function responsibilityLayer(path){
  // Roles were reviewed before the split. Only exact stable prefixes carry
  // that identity. DEV, HOM and unrelated products have their own paths.
  const moved=/^products\/(workspace|forge|core)(\/.*)$/.exec(path);
  if(moved)path=originalRoots[moved[1]]+moved[2];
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
  if(/\/apps\/(?:api|web)\/(?:eslint\.config\.mjs|postcss\.config\.mjs|check-core-projections\.mjs|dev-watch\.mjs)$/.test(path))return {layer:'engineering',authority:'runtime-build-tooling'};
  if(/(?:\/apps\/web\/|^packages\/orbit-core\/scaffold\/web\/)next\.config\.ts$/.test(path))return {layer:'infrastructure',authority:'runtime-host-configuration'};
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
