import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { impactReviewReasons } from './impact-evidence.mjs';
import { inspectIntegration } from './integration-gate.mjs';
import { execute as delivery } from './knowledge.mjs';
import { observeConsistency } from './consistency.mjs';
import { execute as verify } from './verify.mjs';
import { execute as dsr } from './desired-state.mjs';
import { buildKnowledgeRecord, persistKnowledgeRecord } from './knowledge-reconciliation.mjs';
import { catalogRuntime, diagnosePlugins, buildCatalog, analyzeImpact, dependencyInventory, execute } from './catalog.mjs';
import { responsibilityLayer } from './dependency-cycles.mjs';
import { loadWorkspaceConfig } from './workspace-config.mjs';
import { modeledPluginFiles } from './domain-model.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'orbit-catalog-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, content) => { const absolute = join(root, path); mkdirSync(dirname(absolute), { recursive: true }); writeFileSync(absolute, content); };
  const runtime = (id = 'dev', app = id === 'dev' ? 'forge/app' : id === 'prod' ? 'workspace/app' : `${id}/app`) => {
    const result = { id, app };
    write(`${result.app}/apps/api/core-version.json`, JSON.stringify({ version: '1.2.0', pluginApiVersion: 1 }));
    write(`${result.app}/apps/api/package.json`, JSON.stringify({ scripts: { test: 'tsx --test src/a.spec.ts' } }));
    write(`${result.app}/apps/api/tsconfig.json`, '{}');
    write(`${result.app}/apps/web/tsconfig.json`, '{}');
    return result;
  };
  return { root, write, runtime };
}

test('a changed domain model selects the generated plugin and exposes provenance drift',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
  const path='Data Doc/model.json',directory=`${dev.app}/apps/api/src/plugins/modeled`,definition=`${directory}/definition.ts`;
  const model={name:'Fixture',version:'1.0.0',records:{task:{label:'Task'}}};
  const original=JSON.stringify(model),source={path,sha256:createHash('sha256').update(original).digest('hex'),version:model.version,recordKinds:['task']};
  write(path,original);
  for(const [file,value] of modeledPluginFiles('modeled',[],null,{version:'1.2.0',pluginApiVersion:1},null,{model,source}))write(`${directory}/${file}`,value);
  write(`${dev.app}/apps/api/src/consumer.ts`,"import './plugins/modeled/definition';");
  const config={runtimes:[dev,prod]};
  const current=analyzeImpact(root,config,[path]);
  assert.equal(current.modelImpact[0].status,'current');
  assert.deepEqual(current.files,[path]);
  assert.equal(current.runtimes.length,1);assert.equal(current.runtimes[0].id,'dev');
  assert.ok(current.dependencyTrace.some(edge=>edge.from===path&&edge.to===definition&&edge.kinds.includes('domain-model-provenance')));
  assert.ok(current.impactedFiles.includes(`${dev.app}/apps/api/src/consumer.ts`));
  write(path,JSON.stringify({...model,version:'1.1.0'}));
  write(definition,'export const changed=1;');
  const changed=analyzeImpact(root,config,[path]);
  assert.equal(changed.modelImpact[0].status,'review_required');
  assert.deepEqual(changed.modelImpact[0].observations.filter(file=>file.status==='changed').map(file=>file.path),[path,definition]);
  assert.equal(analyzeImpact(root,config,['Data Doc/unrelated.md']).modelImpact,undefined);
});

test('dependency inventory finds repeated source sites without counting registered projections',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
  const repeated='apps/api/src/repeated.ts',mapped='apps/api/src/mapped.ts',different='apps/api/src/different.ts';
  for(const item of [dev,prod]){
    write(`${item.app}/${repeated}`,'export const repeated=1;');write(`${item.app}/${mapped}`,'export const mapped=1;');
    write(`${item.app}/${different}`,`export const owner='${item.id}';`);
  }
  write('packages/shared/src/mapped.ts','export const mapped=1;');
  const config={runtimes:[dev,prod],sharedPackages:[{path:'packages/shared',files:[{source:'src/mapped.ts',target:mapped}]}]};
  const inventory=dependencyInventory(root,config,{path:`${dev.app}/${repeated}`,details:true});
  assert.equal(inventory.duplicateCandidates.groups,1);assert.equal(inventory.duplicateCandidates.repeatedSites,1);
  assert.equal(inventory.duplicateCandidates.candidates[0].relativePath,repeated);
  assert.deepEqual(inventory.neighborhood.duplicateCopies,[{runtime:'prod',path:`${prod.app}/${repeated}`}]);
  assert.equal(inventory.responsibilityReview.avoidedDuplicateReviews,2);
  const group=inventory.responsibilityReview.groups.find(row=>row.source==='packages/shared/src/mapped.ts');
  assert.equal(group.sites.length,3);
  assert.equal(inventory.neighborhood.responsibilityReview.source,`${dev.app}/${repeated}`);
  assert.equal(dependencyInventory(root,config,{projectRoot:join(root,dev.app)}).duplicateCandidates.groups,0);
});

test('literal lazy imports select downstream tests and computed loads remain explicit review sites',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),base=`${dev.app}/apps/api/src`;
  const target=`${base}/target.ts`,loader=`${base}/loader.ts`;
  write(target,'export const target=1;');
  write(loader,["export const lazy=()=>import('./target');",'export const unknown=(path:string)=>import(/* load */ path);',"export const other=(path:string)=>require(path);",'export const permission=(access:any)=>access.require("permission");'].join('\n'));
  write(`${base}/loader.spec.ts`,"import './loader';");
  const config={runtimes:[dev]};
  const inventory=dependencyInventory(root,config,{path:loader,details:true});
  assert.ok(inventory.neighborhood.outgoing.some(edge=>edge.to===target&&edge.kind==='import'));
  assert.deepEqual(inventory.neighborhood.computedModuleReview.sites.map(({kind,line})=>({kind,line})),[{kind:'import',line:2},{kind:'require',line:3}]);
  assert.equal(inventory.computedModuleReview.count,2);
  const impact=analyzeImpact(root,config,[target]);
  assert.ok(impact.impactedFiles.includes(`${base}/loader.spec.ts`));
  assert.equal(impact.computedModuleReview.count,2);
  write('tools/orbit/lazy.mjs',"export const lazy=()=>import('./target.mjs');");
  write('tools/orbit/target.mjs','export const target=1;');
  write('tools/orbit/lazy.test.mjs',"import './lazy.mjs';");
  write('tools/orbit/unrelated.test.mjs','export {};');
  assert.deepEqual(analyzeImpact(root,config,['tools/orbit/target.mjs']).testSelection.tooling,['tools/orbit/lazy.test.mjs']);
});

test('declared runtime module candidates participate in impact without implying eager execution',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
  const source='tools/orbit/runtime-health.mjs',target=`${dev.app}/apps/api/src/migration-equivalence.ts`,other=`${prod.app}/apps/api/src/migration-equivalence.ts`;
  write(source,"export const health=(root,runtime)=>require(safePath(root,runtimeModulePath('migration-equivalence',runtime)));\nexport const uncertain=(path)=>require(path);");
  write('tools/orbit/runtime-health.test.mjs',"import './runtime-health.mjs';");write(target,'export const check=1;');write(other,'export const check=2;');
  const config={runtimes:[dev,prod]};const inventory=dependencyInventory(root,config,{path:source,details:true});
  assert.deepEqual(inventory.neighborhood.outgoing.filter(edge=>edge.kind==='configured-module').map(edge=>edge.to).sort(),[target,other].sort());
  assert.equal(inventory.computedModuleReview.configuredSites,1);assert.equal(inventory.computedModuleReview.unresolvedSites,1);
  const impact=analyzeImpact(root,config,[target]);assert.ok(impact.dependencyTrace.some(edge=>edge.to===source&&edge.kinds.includes('configured-module')));
  assert.ok(impact.testSelection.tooling.includes('tools/orbit/runtime-health.test.mjs'));
  const missing=dependencyInventory(root,{runtimes:[dev,{id:'absent',app:'absent/app'}]},{path:source,details:true});
  assert.equal(missing.computedModuleReview.configuredSites,0);assert.equal(missing.computedModuleReview.unresolvedSites,2);
});

test('impact includes reviewed OKE dependencies and detects stale evidence without emitting statements',async t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),path='docs/rule.md',body='Current rule.';
  const context={root,config:{runtimes:[dev],sharedPackages:[]}};
  write(path,body);
  const record=buildKnowledgeRecord({runtime:'shared',key:'fixture',category:'engineering',delivery:null,baseline:null,sources:[{path,hash:createHash('sha256').update(body).digest('hex')}],context:[],statements:['Reviewed proprietary statement.']},null,'2026-12-18T00:00:00.000Z');
  persistKnowledgeRecord(root,record);
  const current=await execute('impact',['--files',path],context);
  assert.equal(current.knowledgeImpact.status,'observed');assert.equal(current.knowledgeImpact.records[0].digest,record.digest);assert.equal(current.knowledgeImpact.records[0].status,'current');
  assert.deepEqual(current.knowledgeImpact.records[0].affectedSources,[{path,status:'current',impact:'direct'}]);
  assert.doesNotMatch(JSON.stringify(current.knowledgeImpact),/Reviewed proprietary statement/);
  write(path,'Changed rule.');
  const changed=await execute('impact',['--files',path],context);
  assert.equal(changed.knowledgeImpact.records[0].status,'stale');assert.equal(changed.knowledgeImpact.records[0].reviewRequired,true);
});

test('catalog resolves factory parameters, class metadata, helpers, imports and capability permissions without executing source', t => {
  const { root, write, runtime } = fixture(t), dev = runtime();
  write('forge/app/apps/api/src/plugins/all.ts', `
    throw new Error('Catalog must never execute application code');
    export const basePlugin = {id:'base',name:'Base',version:'1.0.0'};
    function plugin(id:string) { return {plugin:{id,name:id,version:'1.0.0',dependencies:['base'],capabilities:['read','write'].map(action=>({id:action,name:action,permissions:[\`plugin.\${id}.\${action}\`]}))}}; }
    export const genericPlugins = [basePlugin,...['forms','documents'].map(id=>plugin(id).plugin)];
    export const providerDefinition=(id:string)=>({id,name:id,version:'1.0.0',dependencies:['base']});
    function object(properties:Record<string,unknown>, required=Object.keys(properties)) { return {type:'object',additionalProperties:false,properties,required}; }
    export const schemaPlugin={id:'schema',name:'Schema',version:'1.0.0',dependencies:['base'],contributions:{recordKinds:{entry:{schema:object({title:{type:'string'},state:{type:'string'}})}}}};
    const labels={draft:'Rascunho',active:'Ativo'};
    const choice=(...values:string[])=>({enum:values});
    const dynamicObject=(properties:Record<string,unknown>)=>({properties:Object.fromEntries(Object.entries(properties).map(([key,schema])=>[key,{...schema,...(!schema.title?{title:key}:{}),...(Array.isArray(schema.enum)?{enumLabels:Object.fromEntries(schema.enum.filter((value)=>typeof value==='string'&&Boolean(labels[value])).map((value)=>[value,labels[value]]))}:{})}]))});
    export const computedPlugin={id:'computed',name:'Computed',version:'1.0.0',dependencies:['base'],contributions:{recordKinds:{entry:{schema:dynamicObject({state:{type:'string',enum:['draft','active']},mode:choice('one','two')}),pattern:/^[a-z]+$/i.source}}}};
    export const composedPlugin={id:'composed',name:'Composed',version:'1.0.0',dependencies:['base'],capabilities:['read'].map(action=>({id:action})).concat(['reviewer'].map(role=>({id:'transition.'+role}))),contributions:{recordKinds:{entry:{transitions:{draft:['active','archived'].filter(state=>['active'].includes(state))},example:{digest:'0'.repeat(4)}}}}};
    export class Calendar { readonly id='calendar'; readonly name='Calendar'; readonly contributions={calendarSources:[{providerId:this.id,label:this.name}]}; }
    export const calendarPluginDefinition=(calendar:Calendar)=>({id:calendar.id,name:calendar.name,version:'1.0.0',dependencies:['base'],contributions:calendar.contributions});
  `);
  write('forge/app/apps/api/src/main.ts', `
    import {genericPlugins,schemaPlugin,computedPlugin,composedPlugin,providerDefinition,calendarPluginDefinition,Calendar} from './plugins/all';
    const create=(calendar:Calendar)=>{for(const plugin of genericPlugins)registry.register(plugin);registry.register(schemaPlugin);registry.register(computedPlugin);registry.register(composedPlugin);registry.register(providerDefinition('mail'));registry.register(calendarPluginDefinition(calendar));};
  `);
  const result = catalogRuntime(root, dev);
  assert.deepEqual(result.plugins.map(plugin => plugin.id), ['base', 'calendar', 'composed', 'computed', 'documents', 'forms', 'mail', 'schema']);
  assert.deepEqual(result.plugins.find(plugin => plugin.id === 'forms').permissions, ['plugin.forms.read', 'plugin.forms.write']);
  assert.deepEqual(result.plugins.find(plugin => plugin.id === 'schema').unresolvedContracts, []);
  assert.deepEqual(result.plugins.find(plugin => plugin.id === 'schema').contributions.recordKinds.entry.schema.required, ['title', 'state']);
  assert.deepEqual(result.plugins.find(plugin => plugin.id === 'computed').contributions.recordKinds.entry.schema.properties.state, { type: 'string', enum: ['draft', 'active'], title: 'state', enumLabels: { draft: 'Rascunho', active: 'Ativo' } });
  assert.equal(result.plugins.find(plugin => plugin.id === 'computed').contributions.recordKinds.entry.pattern, '^[a-z]+$');
  assert.deepEqual(result.plugins.find(plugin => plugin.id === 'computed').contributions.recordKinds.entry.schema.properties.mode.enum, ['one', 'two']);
  assert.deepEqual(result.plugins.find(plugin => plugin.id === 'composed').capabilities, [{ id: 'read' }, { id: 'transition.reviewer' }]);
  assert.deepEqual(result.plugins.find(plugin => plugin.id === 'composed').contributions.recordKinds.entry.transitions.draft, ['active']);
  assert.equal(result.plugins.find(plugin => plugin.id === 'composed').contributions.recordKinds.entry.example.digest, '0000');
  assert.equal(result.plugins.find(plugin => plugin.id === 'calendar').contributions.calendarSources[0].providerId, 'calendar');
  assert.equal(result.plugins.every(plugin => plugin.registered), true);
  assert.deepEqual(result.diagnostics, []);
});

test('reports missing dependencies, duplicate ids, incompatible versions, missing parent and dependency cycles', () => {
  const plugins = [
    { id:'a', version:'1.0.0', path:'a.ts', dependencies:['b'] },
    { id:'b', version:'1.0.0', path:'b.ts', dependencies:['a', 'missing'] },
    { id:'a', version:'1.0.0', path:'a-copy.ts', dependencies:[] },
    { id:'child', version:'1.0.0', path:'child.ts', dependencies:[], parentPlugin:'a', coreCompatibility:{minVersion:'3.0.0'} },
  ];
  const diagnostics = diagnosePlugins(plugins, {version:'1.2.0', pluginApiVersion:1});
  for (const code of ['duplicate-plugin', 'missing-dependency', 'dependency-cycle', 'parent-without-dependency', 'incompatible-core']) assert.ok(diagnostics.some(item=>item.code===code), code);
});

test('compares contracts across runtimes and reports unresolved declared dependencies', t => {
  const { root, write, runtime } = fixture(t), dev = runtime(), prod = runtime('prod');
  write('forge/app/apps/api/src/plugins/feature.ts', "export const featurePlugin={id:'feature',name:'Feature',version:'1.0.0',dependencies:[]};");
  write('workspace/app/apps/api/src/plugins/feature.ts', "export const featurePlugin={id:'feature',name:'Feature',version:'1.1.0',dependencies:[]}; export const unknownPlugin={id:'unknown',name:'Unknown',version:'1.0.0',dependencies:externalDependencies()};");
  write('forge/app/apps/api/src/main.ts', "import {featurePlugin} from './plugins/feature'; registry.register(featurePlugin);");
  write('workspace/app/apps/api/src/main.ts', "import {featurePlugin,unknownPlugin} from './plugins/feature'; registry.register(featurePlugin); registry.register(unknownPlugin);");
  const result = buildCatalog(root, {runtimes:[dev,prod]});
  assert.equal(result.ok,false);
  assert.ok(result.diagnostics.some(item=>item.code==='divergent-plugin-contract'));
  assert.ok(result.diagnostics.some(item=>item.code==='unresolved-plugin-contract'));
  assert.throws(()=>buildCatalog(root,{runtimes:[dev]},'missing'),/Unknown runtime/);
});

test('follows transitive imports and shared projections to recommend impacted tests in all consumers', t => {
  const { root, write, runtime } = fixture(t), dev = runtime(), prod = runtime('prod');
  for (const entry of [dev,prod]) {
    write(`${entry.app}/apps/api/src/core.ts`, 'export const x=1;');
    write(`${entry.app}/apps/api/src/wrapper.ts`, "export {x} from './core';");
    write(`${entry.app}/apps/api/src/wrapper.spec.ts`, "import {x} from './wrapper';");
    write(`${entry.app}/apps/api/src/wrapper.integration.spec.ts`, "import {x} from './wrapper';");
  }
  write('packages/core/src/core.ts', 'export const x=1;');
  const result = analyzeImpact(root,{runtimes:[dev,prod],sharedPackages:[{path:'packages/core',files:[{source:'src/core.ts',target:'apps/api/src/core.ts'}]}]},['packages/core/src/core.ts']);
  assert.deepEqual(result.runtimes.map(runtime=>runtime.id),['dev','prod']);
  assert.ok(result.impactedFiles.includes('workspace/app/apps/api/src/wrapper.spec.ts'));
  const commands=result.checks.flatMap(check=>check.command);
  assert.ok(commands.some(value=>value.endsWith('wrapper.spec.ts')));
  assert.ok(!commands.some(value=>value.endsWith('wrapper.integration.spec.ts')));
  for (const check of result.checks.filter(item => item.id.endsWith(':unit:affected'))) {
    assert.equal(check.env.TSX_TSCONFIG_PATH, 'apps/api/tsconfig.json');
    assert.deepEqual(check.command.slice(0, 5), ['node', '--import', 'tsx', '--test', '--test-concurrency=1']);
  }
  assert.throws(()=>analyzeImpact(root,{runtimes:[dev]},['../secret']),/escapes/);
});

test('uses conservative impact for unknown shared configuration and scopes known runtime changes', t => {
  const { root, write, runtime } = fixture(t), dev = runtime(), prod = runtime('prod');
  write('forge/app/apps/api/src/feature.ts', 'export const x=1;');
  const config={runtimes:[dev,prod]};
  const scoped=analyzeImpact(root,config,['forge/app/apps/api/src/feature.ts']);
  assert.deepEqual(scoped.runtimes.map(runtime=>runtime.id),['dev']);
  assert.equal(scoped.conservative,false);
  const broad=analyzeImpact(root,config,['infrastructure/unknown.json']);
  assert.deepEqual(broad.runtimes.map(runtime=>runtime.id),['dev','prod']);
  assert.equal(broad.conservative,true);
});

test('default impact includes staged, unstaged and untracked files without reading their contents', async t => {
  const {root,write,runtime}=fixture(t),dev=runtime();
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
  git('init','--quiet');
  write('.gitignore','.env\n');
  write('forge/app/apps/api/src/tracked.ts','export const x=1;');
  git('add','.');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--quiet','-m','baseline');
  write('forge/app/apps/api/src/tracked.ts','export const x=2;');
  write('forge/app/apps/api/src/staged.ts','export const y=1;');
  git('add','forge/app/apps/api/src/staged.ts');
  write('forge/app/apps/api/src/untracked.ts','export const z=1;');
  write('.env','SECRET=not-indexed');
  const result=await execute('impact',[],{root,config:{runtimes:[dev]}});
  assert.deepEqual(result.files,['forge/app/apps/api/src/staged.ts','forge/app/apps/api/src/tracked.ts','forge/app/apps/api/src/untracked.ts']);
});

test('plugin dependency edges include consumers without source imports and tooling checks focus related suites', t => {
  const {root,write,runtime}=fixture(t), dev=runtime();
  write('forge/app/apps/api/src/plugins/base.ts', "export const basePlugin={id:'base',name:'Base',version:'1.0.0',dependencies:[]};");
  write('forge/app/apps/api/src/plugins/child.ts', "export const childPlugin={id:'child',name:'Child',version:'1.0.0',dependencies:['base']};");
  write('forge/app/apps/api/src/child.spec.ts', "import {childPlugin} from './plugins/child';");
  const impact=analyzeImpact(root,{runtimes:[dev]},['forge/app/apps/api/src/plugins/base.ts']);
  assert.ok(impact.impactedFiles.includes('forge/app/apps/api/src/child.spec.ts'));
  assert.deepEqual(impact.runtimes[0].plugins,['base','child']);
  write('tools/orbit/feature.test.mjs','');
  write('tools/orbit/other.test.mjs','');
  const tooling=analyzeImpact(root,{runtimes:[dev]},['tools/orbit/feature.mjs']);
  assert.deepEqual(tooling.runtimes,[]);
  assert.equal(tooling.conservative,false);
  const toolingCheck = tooling.checks.find(check => check.id === 'orbit-tooling');
  assert.ok(toolingCheck);
  assert.deepEqual(toolingCheck.command, ['node', '--test', '--test-concurrency=1', 'tools/orbit/feature.test.mjs']);
  assert.deepEqual(toolingCheck.env, { ORBIT_TEST_RUNTIME: 'dev' });
  const conservative = analyzeImpact(root,{runtimes:[dev]},['tools/orbit/unpaired.mjs']);
  assert.ok(conservative.checks.find(check => check.id === 'orbit-tooling').command.includes('tools/orbit/other.test.mjs'));
  const workspaceChange = analyzeImpact(root,{runtimes:[dev]},['orbit.workspace.json']);
  assert.ok(workspaceChange.checks.find(check => check.id === 'orbit-tooling').command.includes('tools/orbit/other.test.mjs'));
});

test('metadata cache invalidates both runtime source and imported shared metadata changes', t => {
  const {root,write,runtime}=fixture(t), dev=runtime();
  write('packages/shared/version.ts', "export const pluginVersion='1.0.0';");
  write('forge/app/apps/api/src/plugins/feature.ts', "import {pluginVersion} from '../../../../../../packages/shared/version'; export const featurePlugin={id:'feature',name:'Feature',version:pluginVersion,dependencies:[]};");
  const first=catalogRuntime(root,dev);
  assert.equal(first.plugins[0].version,'1.0.0');
  assert.equal(first.cache.hit,false);
  assert.equal(catalogRuntime(root,dev).cache.hit,true);
  write('packages/shared/version.ts', "export const pluginVersion='1.1.0';");
  const sharedChange=catalogRuntime(root,dev);
  assert.equal(sharedChange.cache.hit,false);
  assert.equal(sharedChange.plugins[0].version,'1.1.0');
  write('forge/app/apps/api/src/plugins/feature.ts', "export const featurePlugin={id:'feature',name:'Feature',version:'1.2.0',dependencies:[]};");
  const sourceChange=catalogRuntime(root,dev);
  assert.equal(sourceChange.cache.hit,false);
  assert.equal(sourceChange.plugins[0].version,'1.2.0');
});

test('clean checkout ignores only Next route declarations in generated web entrypoints', t=>{
  const {root,write,runtime}=fixture(t),dev=runtime();
  const web=dev.app+'/apps/web';
  write(web+'/next-env.d.ts', [
    "import './.next-native-dev/dev/types/routes.d.ts';",
    "import './.next-dev/dev/types/root-params.d.ts';",
    "import './.next/types/routes.d.ts';",
    "import './.next/types/missing.d.ts';"
  ].join('\n'));
  write(web+'/app.ts',"import './.next/types/routes.d.ts';");
  const result=dependencyInventory(root,{runtimes:[dev]},{details:true,verifyBoundaries:true});
  assert.equal(result.importGate,'failed');
  assert.deepEqual(result.unresolvedLocal.map(item=>[item.from,item.specifier]).sort(),[
    [web+'/app.ts','./.next/types/routes.d.ts'],
    [web+'/next-env.d.ts','./.next/types/missing.d.ts']
  ]);
});

test('impact ignores generated .next variants and returns tooling fast path without creating application catalogs', t => {
  const {root,write,runtime}=fixture(t), dev=runtime();
  write('forge/app/apps/api/src/core.ts','export const x=1;');
  write('forge/app/apps/web/.next-native-dev/generated.js', "import {x} from '../../api/src/core';");
  const result=analyzeImpact(root,{runtimes:[dev]},['forge/app/apps/api/src/core.ts']);
  assert.ok(!result.impactedFiles.some(path=>path.includes('.next')));
  const tooling=analyzeImpact(root,{runtimes:[{id:'missing',app:'absent/app'}]},['docs/note.md']);
  assert.deepEqual(tooling.runtimes,[]);
  assert.match(tooling.notes[0],/fast path/);
});

test('impact resolves deleted projected modules and separates integration/browser test candidates', t=>{
 const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
 write('packages/shared/src/removed.ts','export const x=1;');
 for(const entry of [dev,prod]){
  write(`${entry.app}/apps/api/src/use.ts`,"import {x} from './removed';");
  write(`${entry.app}/apps/api/src/use.spec.ts`,"import './use';");
  write(`${entry.app}/apps/api/src/use.integration.spec.ts`,"import './use';");
  write(`${entry.app}/apps/api/src/use.browser.spec.ts`,"import './use';");
 }
 const result=analyzeImpact(root,{runtimes:[dev,prod],sharedPackages:[{path:'packages/shared',files:[{source:'src/removed.ts',target:'apps/api/src/removed.ts',runtimes:['dev']}]}]},['packages/shared/src/removed.ts']);
 assert.deepEqual(result.projectedFiles,['forge/app/apps/api/src/removed.ts']);
 assert.deepEqual(result.testSelection.integration,['forge/app/apps/api/src/use.integration.spec.ts']);
 assert.ok(result.dependencyTrace.some(edge=>edge.to==='forge/app/apps/api/src/removed.ts'&&edge.kinds.includes('projection')));
 assert.ok(result.dependencyTrace.some(edge=>edge.to==='forge/app/apps/api/src/use.integration.spec.ts'&&edge.kinds.includes('import')));
 assert.deepEqual(result.testSelection.browser,['forge/app/apps/api/src/use.browser.spec.ts']);
 assert.deepEqual(result.testSelection.unit,['forge/app/apps/api/src/use.spec.ts']);
});

test('tooling impact follows import consumers and Data Doc updates stay passive',t=>{
 const {root,write,runtime}=fixture(t),dev=runtime();
 write('tools/orbit/helper.mjs','export const x=1;');write('tools/orbit/consumer.mjs',"export {x} from './helper.mjs';");write('tools/orbit/consumer.test.mjs',"import './consumer.mjs';");write('tools/orbit/other.test.mjs','');
 const impact=analyzeImpact(root,{runtimes:[dev]},['tools/orbit/helper.mjs','Data Doc/report.md']);
 assert.deepEqual(impact.testSelection.tooling,['tools/orbit/consumer.test.mjs']);assert.deepEqual(impact.runtimes,[]);
});

test('dependency inventory reuses identical source parses, resolves layers and keeps project boundaries',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
  const canonical='packages/core/src/domain/rule.ts',source='export const rule=1;';
  write(canonical,source);
  for(const item of [dev,prod]){
    write(`${item.app}/apps/api/src/domain/rule.ts`,source);
    write(`${item.app}/apps/api/src/application/use.ts`,"import {rule} from '../domain/rule'; import './missing'; export const use=rule;");
    write(`${item.app}/apps/web/lib/view.ts`,"export const view='view';");
    write(`${item.app}/apps/web/app/page.tsx`,"import {view} from '@/lib/view'; export const page=view;");
  }
  write('workspace/app/apps/api/src/application/outside.ts',"import '../../../../../../forge/app/apps/api/src/domain/rule';");
  const config={runtimes:[dev,prod],sharedPackages:[{id:'core',path:'packages/core',files:[{source:'src/domain/rule.ts',target:'apps/api/src/domain/rule.ts'}]}]};
  const all=dependencyInventory(root,config,{path:canonical,details:true});
  assert.equal(all.scan.files,10);
  assert.ok(all.scan.reused>=4);
  assert.equal(all.scan.files,all.scan.parsed+all.scan.reused);
  assert.equal(all.neighborhood.incomingCount,2);
  assert.equal(all.edgeCounts.projection,2);
  assert.ok(all.layerEdges.some(edge=>edge.from==='application'&&edge.to==='domain'&&edge.kind==='import'));
  assert.ok(all.edgeInventory.some(edge=>edge.from.endsWith('page.tsx')&&edge.to.endsWith('lib/view.ts')));
  assert.equal(all.unresolvedLocalCount,2);
  const scoped=dependencyInventory(root,config,{projectRoot:join(root,prod.app),path:'workspace/app/apps/api/src/application/use.ts',details:true});
  assert.ok(scoped.nodeInventory.every(node=>node.path.startsWith(prod.app)));
  assert.equal(scoped.edgeCounts.projection,undefined);
  assert.equal(scoped.outsideProjectCount,1);
  assert.throws(()=>dependencyInventory(root,config,{projectRoot:join(root,prod.app),path:canonical}),/escapes/);
});

test('canonical imports are reconciled through byte-identical projected copies only',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
  const canonical='packages/core/src/rule.ts',source="import {db} from './db'; export const rule=db;";
  write(canonical,source);
  for(const item of [dev,prod]){
    write(`${item.app}/apps/api/src/rule.ts`,source);
    write(`${item.app}/apps/api/src/db.ts`,'export const db=1;');
  }
  const config={runtimes:[dev,prod],sharedPackages:[{id:'core',path:'packages/core',files:[{source:'src/rule.ts',target:'apps/api/src/rule.ts'}]}]};
  const before=dependencyInventory(root,config,{path:canonical,details:true});
  assert.equal(before.resolvedThroughProjection,1);
  assert.equal(before.unresolvedLocalCount,0);
  assert.equal(before.neighborhood.outgoingCount,2);
  assert.ok(before.neighborhood.outgoing.every(edge=>edge.kind==='projected-import'));
  write('workspace/app/apps/api/src/rule.ts',source+'\n// local divergence');
  const changed=dependencyInventory(root,config,{path:canonical,details:true});
  assert.equal(changed.neighborhood.outgoingCount,1);
  assert.deepEqual(changed.unresolvedLocal[0].unresolvedRuntimes,['prod']);
});

test('architecture inventory records exported declarations, literal route contracts and migration DDL',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),api=dev.app+'/apps/api';
  const file=api+'/src/sample.ts';
  write(file,"import type { Policy } from './other';\nexport interface Output { id: string; policy?: Policy }\nconst ITEM=':id';\n@Controller('records') class Records { @Get(ITEM) get() {} @Post(resolvePath()) create() {} }");
  write(api+'/src/other.ts','export type Policy = { allowed: boolean };');
  write(api+'/sql/migrations/001_records.sql','CREATE TABLE IF NOT EXISTS records(id uuid);\nALTER TABLE records ADD COLUMN name text;');
  const architecture=[{id:'sample',ownership:{source:file},contracts:[api+'/src/other.ts',api+'/sql/migrations/001_records.sql']},{id:'broad',ownership:{source:api+'/src'}},{id:'policy',ownership:{source:api+'/src/other.ts'}},{id:'policy-alias',ownership:{source:api+'/src/other.ts'}}];
  const inventory=dependencyInventory(root,{runtimes:[dev]},{architecture,details:true,verifyBoundaries:true});
  assert.deepEqual(inventory.nodeInventory.find(node=>node.path===api+'/sql/migrations/001_records.sql').responsibilityLayer,{layer:'infrastructure',authority:'database-migration-source'});
  assert.deepEqual(inventory.nodeInventory.find(node=>node.path===api+'/src/other.ts').responsibilityLayer,{layer:'declarations',authority:'explicit-type-module'});
  assert.equal(inventory.nodeInventory.find(node=>node.path===file).responsibilityLayer,undefined,'a module with runtime implementation remains eligible for review');
  const observed=inventory.components.sample.publicContracts;
  assert.equal(observed.types,2);
  assert.equal(observed.routes,2);
  assert.equal(observed.routeSample[0].path,'/records/:id');
  assert.equal(observed.routeSample[1].path,null);
  assert.equal(observed.schemaDeclarations,2);
  assert.equal(inventory.components.sample.unmappedDependencies,0);
  assert.deepEqual(inventory.components.sample.componentDependencies.map(item=>({kind:item.kind,componentIds:item.componentIds,count:item.count})),[{kind:'import',componentIds:['policy','policy-alias'],count:1}]);
  assert.equal(inventory.contractInventory.unresolvedRoutePaths,1);
  assert.equal(inventory.contractInventory.schemaFiles,1);
  assert.match(inventory.contractInventory.schemaFingerprint,/^[a-f0-9]{64}$/);
});

test('cycle audit distinguishes eager imports from erased types and deferred module loads',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),base=dev.app+'/apps/api/src/';
  write(base+'domain/entity.ts',"import type { Store } from '../infrastructure/store'; export interface Entity { store: Store }");
  write(base+'infrastructure/store.ts',"import type { Entity } from '../domain/entity'; export interface Store { entity: Entity }");
  write(base+'application/use.ts',"import { adapter } from '../adapters/adapter'; export function use(){ return adapter(); }");
  write(base+'adapters/adapter.ts',"import { use } from '../application/use'; export function adapter(){ return use; }");
  write(base+'lazy-a.ts',"export async function load(){ return import('./lazy-b'); }");
  write(base+'lazy-b.ts',"import { load } from './lazy-a'; export function use(){return load;}");
  const inventory=dependencyInventory(root,{runtimes:[dev]},{verifyCycles:true});
  assert.equal(inventory.ok,false);assert.equal(inventory.cycleGate,'failed');
  const audit=inventory.cycleAudit;
  assert.equal(audit.sourceGraph.cycles,3);
  assert.equal(audit.eagerGraph.cycles,1);
  assert.equal(audit.potentialEagerCycles,1);
  assert.equal(audit.internalModes['type-only'],2);
  assert.equal(audit.internalModes.deferred,1);
  assert.deepEqual(audit.layerViolations.map(edge=>[edge.fromLayer,edge.toLayer,edge.mode]).sort(),[
    ['application','adapters','eager'],['domain','infrastructure','type-only'],
  ]);
});

test('boundary gate rejects a noncyclic implementation dependency and accepts a public port',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),base=dev.app+'/apps/api/src/';
  write(base+'infrastructure/adapter.ts','export const value=1;');
  write(base+'ports/contract.ts','export interface Port { value:number }');
  write(base+'application/use.ts',"import {value} from '../infrastructure/adapter'; export const result=value;");
  const rejected=dependencyInventory(root,{runtimes:[dev]},{verifyCycles:true,verifyBoundaries:true});
  assert.equal(rejected.cycleGate,'passed');assert.equal(rejected.boundaryGate,'failed');assert.equal(rejected.ok,false);
  write(base+'application/use.ts',"import type {Port} from '../ports/contract'; export function read(input:Port){return input.value;}");
  const accepted=dependencyInventory(root,{runtimes:[dev]},{verifyCycles:true,verifyBoundaries:true});
  assert.equal(accepted.boundaryGate,'passed');assert.equal(accepted.ok,true);
});

test('pure forwarding modules inherit one verified layer and reveal indirect boundary violations',t=>{
 const {root,write,runtime}=fixture(t),dev=runtime(),base=dev.app+'/apps/api/src/';
 write(base+'infrastructure/storage.ts','export const storage=1;');
 write(base+'ports/store.ts','export interface Store { value:number }');
 write(base+'facade.ts',"export {storage} from './infrastructure/storage';");
 write(base+'nested.ts',"export * from './facade';");
 write(base+'types.ts',"export type {Store} from './ports/store';");
 write(base+'mixed.ts',"export * from './facade'; export type {Store} from './ports/store';");
 write(base+'unresolved.ts',"export * from './missing';");
 write(base+'application/consumer.ts',"import {storage} from '../nested'; export const consume=storage;");
 const inventory=dependencyInventory(root,{runtimes:[dev]},{details:true,verifyBoundaries:true});
 const role=path=>inventory.nodeInventory.find(node=>node.path===base+path)?.responsibilityLayer;
 assert.deepEqual(role('facade.ts'),{layer:'infrastructure',authority:'forwarding-source-role'});
 assert.deepEqual(role('nested.ts'),{layer:'infrastructure',authority:'forwarding-source-role'});
 assert.deepEqual(role('types.ts'),{layer:'declarations',authority:'explicit-type-module'});
 assert.equal(role('mixed.ts'),undefined);assert.equal(role('unresolved.ts'),undefined);
 assert.equal(inventory.responsibilityReview.inferredForwarders,2);assert.equal(inventory.boundaryGate,'failed');
 assert.ok(inventory.cycleAudit.layerViolations.some(edge=>edge.from===base+'application/consumer.ts'&&edge.to===base+'nested.ts'));
});


test('canonical views and scaffold entries use the presentation layer of their projections', () => {
  for (const path of ['packages/orbit-ui/app/search/page.tsx', 'packages/orbit-ui/components/auth-token-screen.tsx',
    'packages/orbit-ui/plugins/ai/card-ai.tsx', 'packages/orbit-core/scaffold/web/app/layout.tsx']) {
    assert.equal(responsibilityLayer(path)?.layer, 'presentation', path);
  }
  assert.equal(responsibilityLayer('packages/orbit-ui/plugins/ai/transport.ts'), null);
  assert.equal(responsibilityLayer('packages/orbit-ui/unknown/file.tsx'), null);
});

test('reviewed non-TypeScript assets have explicit responsibility without inventing imports',()=>{
  const cases = {
    'packages/orbit-ui/src/app/globals.css':'presentation',
    'forge/app/apps/api/sql/schema.sql':'infrastructure',
    'packages/orbit-core/core-version.json':'declarations',
    'workspace/app/apps/web/public/architecture-registry.json':'declarations',
    'packages/orbit-core/src/execution/workspace-supervisor.py':'infrastructure',
    'packages/orbit-core/src/execution/context-bridge-peer.py':'adapters',
    'packages/orbit-core/src/application/discovery-capture.ts':'application',
    'packages/orbit-core/src/execution/discovery-journal-contract.ts':'ports',
    'forge/app/apps/api/check-core-projections.mjs':'engineering',
    'workspace/app/apps/web/next.config.ts':'infrastructure',
    'products/fixture/app/apps/web/postcss.config.mjs':'engineering',
    'products/fixture/app/apps/api/src/plugins/nutrition-data/taco-4a-edicao.json':'infrastructure',
  };
  for(const [file,layer] of Object.entries(cases))assert.equal(responsibilityLayer(file)?.layer,layer,file);
  assert.equal(responsibilityLayer('products/fixture/app/apps/api/src/unreviewed.py'),null);
  assert.equal(responsibilityLayer('products/fixture/app/apps/api/src/postcss.config.mjs'),null);
});


test('catalog resolves named facade reexports and reports circular registration without executing code',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime();
  const api=dev.app+'/apps/api/src/';
  write(api+'plugins/definition.ts',"throw Error('must not execute'); export const plugin={id:'fixture',name:'Fixture',version:'1.0.0'};");
  write(api+'plugins/facade.ts',"export {plugin as primaryPlugin} from './definition';");
  write(api+'plugins/second.ts',"import {primaryPlugin} from './facade'; export {primaryPlugin as forwardedPlugin};");
  write(api+'plugins/cycle-a.ts',"export {cyclePlugin} from './cycle-b';");
  write(api+'plugins/cycle-b.ts',"export {cyclePlugin} from './cycle-a';");
  write(api+'main.ts',"import {forwardedPlugin} from './plugins/second'; import {cyclePlugin} from './plugins/cycle-a'; registry.register(forwardedPlugin); registry.register(cyclePlugin);");
  const result=catalogRuntime(root,dev,undefined,{cache:false});
  const plugin=result.plugins.find(item=>item.id==='fixture');
  assert.equal(plugin.registered,true);
  assert.equal(plugin.path,api+'plugins/definition.ts');
  assert.ok(result.diagnostics.some(item=>item.code==='unresolved-plugin-registration'&&item.expression==='cyclePlugin'));
});

test('role preview evaluates one canonical source across projections without approving a role',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
  const canonical='packages/core/src/reader.ts',source='export const read=()=>1;';
  write(canonical,source);
  for(const item of [dev,prod]){
    write(`${item.app}/apps/api/src/reader.ts`,source);
    write(`${item.app}/apps/api/src/forward-reader.ts`,"export {read} from './reader';");
    write(`${item.app}/apps/api/src/application/use.ts`,"import {read} from '../forward-reader'; export const use=()=>read();");
  }
  const config={runtimes:[dev,prod],sharedPackages:[{id:'core',path:'packages/core',files:[{source:'src/reader.ts',target:'apps/api/src/reader.ts'}]}]};
  const result=dependencyInventory(root,config,{details:true,verifyBoundaries:true,roleProposals:{[canonical]:'infrastructure'}});
  assert.equal(result.boundaryGate,'passed');
  assert.equal(result.rolePreview.status,'conflicts');
  assert.equal(result.rolePreview.proposedSites,3);
  assert.equal(result.rolePreview.physicalViolations,2);
  assert.equal(result.rolePreview.inferredForwarders,2);
  assert.ok(result.responsibilityReview.groups.some(group=>group.source===canonical));
  assert.equal(result.nodeInventory.find(node=>node.path===canonical).responsibilityLayer,undefined);
  const alternative=dependencyInventory(root,config,{path:`${prod.app}/apps/api/src/reader.ts`,proposedLayer:'ports'});
  assert.equal(alternative.rolePreview.status,'no_conflicts_observed');
  assert.equal(alternative.rolePreview.proposedSites,3);
  assert.throws(()=>dependencyInventory(root,config,{roleProposals:{[canonical]:'unknown'}}),/known layer/);
});

test('boundary verification rejects a missing local import in one physical runtime projection',t=>{
  const {root,write,runtime}=fixture(t),dev=runtime(),prod=runtime('prod');
  const source="import type { Policy } from './ports/policy'; export const check=(value:Policy)=>value;";
  const port='export interface Policy { allowed:boolean }';
  write('packages/core/src/check.ts',source);write('packages/core/src/ports/policy.ts',port);
  for(const item of [dev,prod])write(`${item.app}/apps/api/src/check.ts`,source);
  write(`${dev.app}/apps/api/src/ports/policy.ts`,port);
  const mapping={source:'src/ports/policy.ts',target:'apps/api/src/ports/policy.ts',runtimes:['dev']};
  const config={runtimes:[dev,prod],sharedPackages:[{id:'core',path:'packages/core',files:[{source:'src/check.ts',target:'apps/api/src/check.ts'},mapping]}]};
  const failed=dependencyInventory(root,config,{verifyBoundaries:true});
  assert.equal(failed.boundaryGate,'passed');assert.equal(failed.importGate,'failed');assert.equal(failed.ok,false);
  assert.deepEqual(failed.unresolvedImportSample,[{from:`${prod.app}/apps/api/src/check.ts`,specifier:'./ports/policy'}]);
  mapping.runtimes.push('prod');write(`${prod.app}/apps/api/src/ports/policy.ts`,port);
  const passed=dependencyInventory(root,config,{verifyBoundaries:true});
  assert.equal(passed.importGate,'passed');assert.equal(passed.unresolvedLocalCount,0);assert.equal(passed.ok,true);
});

test('impact carries migration risks, shared projections and selected tests through the same revision', async t => {
  const {root,write,runtime} = fixture(t);
  const dev = runtime();
  const config = {schemaVersion:1,runtimes:[dev],sharedPackages:[{
    id:'core',version:'1.0.0',path:'packages/core',files:[{source:'src/core.ts',target:'apps/api/src/core.ts'}]
  }]};
  const source='packages/core/src/core.ts';
  const projected=dev.app+'/apps/api/src/core.ts';
  const migration=dev.app+'/apps/api/sql/migrations/002_fixture.sql';
  const spec=dev.app+'/apps/api/src/core.spec.ts';
  const git=(...args)=>execFileSync('git',args,{cwd:root});
  git('init','-q');
  write('orbit.workspace.json',JSON.stringify(config));
  write('packages/core/package.json',JSON.stringify({name:'core',version:'1.0.0',orbit:{files:config.sharedPackages[0].files}}));
  write(source,'export const value=1;');
  write(projected,'export const value=1;');
  write(spec,"import './core';");
  git('add','.');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture');
  write(source,'export const value=2;');
  write(migration,'CREATE TABLE sample(id integer);');
  const context={root,config},files=[source,migration],args=['--files',files.join(',')];
  const result=await execute('impact',args,context);
  const pce=await observeConsistency(context,{files});
  const desired=await dsr('dsr',['inspect',...args],context);
  const validation=await verify('check',args,context);
  assert.equal(result.knowledgeImpact.status,'observed');
  for(const consumer of [pce,desired,result.knowledgeImpact,validation])
    assert.equal(consumer.impactDigest,result.impactDigest);
  assert.deepEqual(validation.projectedFiles,[projected]);
  assert.deepEqual(pce.impact.projectedFiles,validation.projectedFiles);
  assert.deepEqual(desired.consistencyEvidence.impact.testSelection,validation.testSelection);
  assert.ok(validation.checks.some(check=>check.id==='dev:api:unit'));
  assert.ok(validation.structural);
  const row=pce.impact.structural.files.find(file=>file.path===migration);
  assert.equal(row.kind,'migration');
  assert.ok(row.risks.includes('migration-review'));
  const milestone = 'migration-plan';
  await delivery('delivery', [
    'init', '--milestone', milestone, '--runtime', dev.id,
    '--requirement', 'Shared projection', '--acceptance', 'Migration reviewed',
  ], context);
  const gate = await inspectIntegration({ milestone, files }, context);
  assert.equal(gate.impact.impactDigest, result.impactDigest);
  assert.equal(gate.impact.knowledgeImpact.impactDigest, result.impactDigest);
  assert.deepEqual(gate.impact.projectedFiles, [projected]);
  assert.deepEqual(gate.impact.testSelection, result.testSelection);
  assert.deepEqual(gate.verification.map(check => check.id), validation.checks.map(check => check.id));
  const gateMigration = gate.impact.structural.files.find(file => file.path === migration);
  assert.deepEqual(gateMigration.risks, row.risks);
  assert.equal(gate.decision, 'blocked');
  assert.ok(gate.blockers.some(item => item.code === 'required-verification-missing'));
  t.diagnostic(JSON.stringify({scenario:'migration',impactDigest:result.impactDigest,
    risks:row.risks,projections:validation.projectedFiles,checks:validation.checks.map(check=>check.id),
    gateDigest:gate.impact.impactDigest,decision:gate.decision,blockers:[...new Set(gate.blockers.map(item=>item.code))]}));
});

test('impact requires review for incomplete analysis and unresolved aliases, including sites outside the sample', t => {
  const {root,write,runtime} = fixture(t);
  const config = {runtimes:[runtime()],sharedPackages:[]};
  const path = 'tools/orbit/late.mjs';
  const git = (...args) => execFileSync('git',args,{cwd:root});
  git('init','-q');
  write(path,'export const value=1;');
  git('add','.');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write(path,'export const broken = ;');
  const partial=analyzeImpact(root,config,[path],{reference:'HEAD'});
  assert.ok(impactReviewReasons(partial).includes('structural-analysis-incomplete'));
  write('tools/orbit/early.mjs',Array.from({length:101},(_,i)=>'export const load'+i+' = path=>import(path);').join('\n'));
  write(path,'export const load = path=>import(path);');
  const late=analyzeImpact(root,config,[path],{reference:'HEAD'});
  assert.equal(late.computedModuleReview.truncated,true);
  assert.equal(late.computedModuleReview.unresolvedAffectedSites,1);
  assert.ok(impactReviewReasons(late).includes('computed-module-review'));
  write(path,'export const value=2;');
  const safe=analyzeImpact(root,config,[path],{reference:'HEAD'});
  assert.deepEqual(impactReviewReasons(safe),[]);
  const targets={ambiguousSites:1,unresolvedAliases:1};
  assert.deepEqual(impactReviewReasons({...safe,structural:{...safe.structural,semanticReview:{moduleTargets:targets}}}),['module-target-review']);
});

test('N08 a product owns a static adapter, its cache and its validation plan', t => {
  const {root,write,runtime}=fixture(t);
  const dev=runtime(), prod=runtime('prod'), product=runtime('new-shop','products/new-shop/app');
  write('orbit.workspace.json',JSON.stringify({schemaVersion:1,runtimes:[dev,prod],sharedPackages:[]}));
  write('products/new-shop/product.profile.json',JSON.stringify({...product,ports:{api:4101,web:3101}}));
  const config=loadWorkspaceConfig(root);
  assert.equal(config.runtimes.at(-1).id,product.id);
  const directory=product.app+'/apps/api/src/';
  const source=directory+'billing.ts', manifest=directory+'product-contracts/shop-domain-contracts.json';
  const plugin={id:'billing',name:'Billing',version:'1.0.0',dependencies:[]};
  const definition="throw new Error('Static catalog must never run the connector'); export const billingPlugin="+JSON.stringify(plugin)+";";
  const main="import {billingPlugin} from './billing'; registry.register(billingPlugin);";
  const record={schemaVersion:1,id:'new-shop-domain-contracts',sourceRuntime:product.id,
    ownership:'product',execution:'not-installed-in-forge',plugins:[{...plugin,source}]};
  const save=data=>write(manifest,JSON.stringify(data));
  const baseline=catalogRuntime(root,dev);
  write(source,definition);
  write(directory+'main.ts',main);
  save(record);
  const catalog=buildCatalog(root,config);
  assert.equal(catalog.ok,true,JSON.stringify(catalog.diagnostics));
  const host=catalog.runtimes.find(item=>item.id==='dev');
  assert.equal(host.cache.hit,true);
  assert.equal(host.cache.fingerprint,baseline.cache.fingerprint);
  assert.deepEqual(host.plugins,[]);
  assert.deepEqual(catalog.runtimes.at(-1).externalContracts,[record]);
  const impact=analyzeImpact(root,config,[source,manifest,directory+'main.ts']);
  assert.deepEqual(impact.runtimes.map(item=>item.id),[product.id]);
  assert.deepEqual(impact.projectedFiles,[]);
  assert.deepEqual(impact.checks.map(item=>item.id),['new-shop:api:typecheck']);
  assert.equal(catalogRuntime(root,product).cache.hit,true);
  for(const override of [{version:'2.0.0'},{source:'../foreign.ts'},{dependencies:['missing']},{parentPlugin:'alien'}]){
    save({...record,plugins:[{...record.plugins[0],...override}]});
    const changed=buildCatalog(root,config);
    assert.equal(changed.runtimes.at(-1).cache.hit,false);
    assert.ok(changed.diagnostics.some(item=>item.code==='external-product-contract-drift'));
    assert.equal(changed.runtimes[0].cache.hit,true);
  }
  save({...record,execution:'install-in-forge'});
  assert.equal(buildCatalog(root,config).ok,false);
  save({...record,sourceRuntime:'other'});
  assert.equal(buildCatalog(root,config).ok,false);
  save({...record,plugins:[...record.plugins,...record.plugins]});
  assert.ok(buildCatalog(root,config).diagnostics.some(item=>item.code==='duplicate-product-claim'));
  write(manifest,'{');
  assert.equal(buildCatalog(root,config).ok,false);
  save(record);
  write('forge/app/apps/api/src/billing.ts',definition);
  write('forge/app/apps/api/src/main.ts',main);
  assert.ok(buildCatalog(root,config).diagnostics.some(item=>item.code==='product-installed-in-forge'));
  rmSync(join(root,'forge/app/apps/api/src'),{recursive:true});
  assert.equal(buildCatalog(root,config).ok,true);
});
