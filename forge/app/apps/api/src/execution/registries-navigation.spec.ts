import assert from 'node:assert/strict';
import test from 'node:test';
import { PluginRegistry, resolveHostPluginRoute, resolvePluginRoute } from './registries';
import type { ExecutionInput } from './types';

function registerNavigation(href: string) {
  const registry = new PluginRegistry();
  registry.register({
    id: 'navigation-fixture',
    name: 'Navigation fixture',
    version: '1.0.0',
    contributions: { navigation: [{ id: 'filtered-list', label: 'Filtered list', href }] },
  });
}

test('accepts canonical same-origin links with a query string', () => {
  assert.doesNotThrow(() => registerNavigation('/extensions/gastro-clinic?kind=appointment'));
  assert.doesNotThrow(() => registerNavigation('/calendar?kind=schedule_block&state=active'));
});

test('rejects external, ambiguous, non-canonical and fragment navigation URLs', () => {
  for (const href of [
    'https://example.test/calendar',
    '//example.test/calendar',
    '/\\\\example.test/calendar',
    '/../outside',
    '/calendar#details',
    '/calendar?kind=has space',
  ]) assert.throws(() => registerNavigation(href), /Link de navegação inválido/);
});

test('rejects a dependency cycle without retaining the cyclic plugin', () => {
  const registry = new PluginRegistry();
  registry.register({ id: 'plugin-a', name: 'Plugin A', version: '1.0.0', dependencies: ['plugin-b'] });

  assert.throws(() => registry.register({
    id: 'plugin-b', name: 'Plugin B', version: '1.0.0', dependencies: ['plugin-a'],
  }), /Dependência circular: plugin-b → plugin-a → plugin-b/);
  assert.deepEqual(registry.list().map(plugin => plugin.id), ['plugin-a']);
  assert.equal(registry.isEnabled('plugin-a'), false);
});

test('fails closed when a registered plugin has a missing dependency', () => {
  const registry = new PluginRegistry();
  registry.register({ id: 'plugin-a', name: 'Plugin A', version: '1.0.0', dependencies: ['missing-plugin'] });

  assert.equal(registry.isEnabled('plugin-a'), false);
  assert.throws(() => registry.dependencyChain('plugin-a'), /Dependência não instalada: missing-plugin/);
});

test('resolves a plugin route together with the effective enabled state', () => {
  const registry = new PluginRegistry();
  registry.register({
    id: 'route-plugin',
    name: 'Route plugin',
    version: '1.0.0',
    handlesRoute: path => path.startsWith('/extensions/route-plugin'),
  });

  assert.deepEqual(resolvePluginRoute(registry, '/extensions/route-plugin/settings'), { pluginId: 'route-plugin', enabled: true });
  registry.setEnabled('route-plugin', false);
  assert.deepEqual(resolvePluginRoute(registry, '/extensions/route-plugin/settings'), { pluginId: 'route-plugin', enabled: false });
  assert.deepEqual(resolvePluginRoute(registry, '/unowned'), { pluginId: undefined, enabled: true });
});

test('all declared owners gate an overlapping route, including an uninstalled extension', () => {
  const registry=new PluginRegistry();
  registry.register({id:'base',name:'Base',version:'1.0.0',handlesRoute:path=>path.startsWith('/shared/')});
  registry.register({id:'extension',name:'Extension',version:'1.0.0',dependencies:['base'],handlesRoute:path=>path==='/shared/extension'});
  assert.equal(resolveHostPluginRoute(registry,'/shared/extension').enabled,true);
  registry.setEnabled('extension',false);
  assert.equal(resolveHostPluginRoute(registry,'/shared/extension').enabled,false);
  assert.equal(resolveHostPluginRoute(registry,'/shared/base').enabled,true);
  registry.setEnabled('extension',true);
  registry.setInstalled('extension',false);
  assert.equal(resolveHostPluginRoute(registry,'/shared/extension').enabled,false);
  registry.setInstalled('extension',true);
  registry.setEnabled('base',false);
  assert.equal(resolveHostPluginRoute(registry,'/shared/extension').enabled,false);
  registry.setEnabled('base',true);
  assert.equal(resolveHostPluginRoute(registry,'/shared/extension').enabled,true);
});

test('host compatibility routes preserve explicit adapter ownership and gate connectors', () => {
  const registry=new PluginRegistry('dev');
  registry.register({id:'environment-management',name:'Environment',version:'1.0.0',handlesRoute:path=>path.startsWith('/spider-operations')});
  registry.register({id:'external-project-spider',name:'Spider',version:'1.0.0'});
  registry.register({id:'gmail',name:'Gmail',version:'1.0.0'});
  registry.register({id:'outlook_mail',name:'Outlook',version:'1.0.0'});
  registry.register({id:'trello',name:'Trello',version:'1.0.0'});
  registry.register({id:'cards',name:'Cards',version:'1.0.0',handlesRoute:path=>path.startsWith('/boards/')});
  registry.setEnabled('environment-management',false);
  assert.equal(resolveHostPluginRoute(registry,'/spider-operations/status',{override:'external-project-spider'}).enabled,true);
  registry.setEnabled('external-project-spider',false);
  assert.equal(resolveHostPluginRoute(registry,'/spider-operations/status',{override:'external-project-spider'}).enabled,false);
  registry.setEnabled('gmail',false);
  assert.equal(resolveHostPluginRoute(registry,'/mail/gmail/messages').enabled,false);
  assert.equal(resolveHostPluginRoute(registry,'/mail/providers').enabled,true);
  registry.setEnabled('outlook_mail',false);
  assert.equal(resolveHostPluginRoute(registry,'/mail/providers').enabled,false);
  registry.setEnabled('trello',false);
  assert.equal(resolveHostPluginRoute(registry,'/boards/id/trello',{additionalOwner:'trello'}).enabled,false);
  assert.equal(resolveHostPluginRoute(registry,'/boards/id').enabled,true);
});

test('discovery honors effective dependencies, project selection and action capability permissions', async()=>{
  const registry=new PluginRegistry('dev');let calls=0;
  registry.register({id:'base',name:'Base',version:'1.0.0'});
  registry.register({id:'operation',name:'Operation',version:'1.0.0',dependencies:['base'],capabilities:[{id:'read',name:'Read',permissions:['filesystem.read']},{id:'write',name:'Write',permissions:['filesystem.write']}],actions:[{id:'run',name:'Run',requiredCapabilities:['read'],permissions:['process.execute'],inputSchema:{type:'object',additionalProperties:false},execute:async()=>{calls++;return {type:'text',value:'ok'}}}]});
  assert.deepEqual(registry.discover(['filesystem.read'],['operation'])[0].capabilities.map(item=>item.id),['read']);
  assert.deepEqual(registry.discover(['filesystem.read'],['operation'])[0].actions,[]);
  assert.equal(registry.discover(['filesystem.read','process.execute'],['operation'])[0].actions[0].id,'run');
  assert.deepEqual(registry.discover(['*'],[]),[]);
  registry.setEnabled('base',false);
  assert.deepEqual(registry.discover(['*']),[]);
  assert.throws(()=>registry.getAction('operation','run'),/desativado/);
  registry.setEnabled('base',true);
  registry.setAuthorizer(async()=>{registry.setEnabled('base',false)});
  await assert.rejects(()=>registry.execute({plugin:'operation',action:'run',config:{}},{permissions:['filesystem.read','process.execute'],userId:'actor'} as ExecutionInput),/desativado/);
  assert.equal(calls,0);
  registry.setEnabled('base',true);registry.setAuthorizer(async()=>{});
  await registry.execute({plugin:'operation',action:'run',config:{}},{permissions:['filesystem.read','process.execute'],userId:'actor'} as ExecutionInput);
  assert.equal(calls,1);
  registry.setInstalled('operation',false);assert.deepEqual(registry.discover(['*']),[]);
});

test('activation validation detects an incompatible transitive dependency before changing state',()=>{
  const registry=new PluginRegistry('rumo');
  registry.register({id:'software-development',name:'Software development',version:'1.0.0'});
  registry.register({id:'child',name:'Child',version:'1.0.0',dependencies:['software-development']});
  registry.setEnabled('child',false);
  assert.throws(()=>registry.assertCanSetEnabled('child',true),/Forge e no Workspace/);
  assert.equal(registry.catalog().find(item=>item.id==='child')?.configuredEnabled,false);
});


test('action execution preserves public context and validates the default output envelope',async()=>{
  const registry=new PluginRegistry('dev');
  const signal=new AbortController().signal;
  const input={runId:'run',cardId:'card',userId:'actor',projectId:'project',title:'Private title',prompt:'Private prompt',workingDirectory:'/project',projectRoot:'/project',permissions:['filesystem.read'],action:'execute',integrations:[],signal,writeScope:['allowed.txt']} satisfies ExecutionInput;
  registry.register({id:'operation',name:'Operation',version:'1.0.0',capabilities:[{id:'read',name:'Read',permissions:['filesystem.read']}],actions:[
    {id:'read',name:'Read',requiredCapabilities:['read'],inputSchema:{type:'object',additionalProperties:false},async execute(_config,context){
      assert.deepEqual(context.execution,input);
      assert.notEqual(context.execution?.permissions,input.permissions);
      assert.notEqual(context.execution?.writeScope,input.writeScope);
      return {type:'text',value:'ok'};
    }},
    {id:'invalid',name:'Invalid',requiredCapabilities:['read'],inputSchema:{type:'object'},async execute(){return {type:'text'} as never;}}
  ]});
  const action=registry.discover(['filesystem.read'])[0].actions[0];
  assert.ok(action.outputSchema?.required);
  assert.deepEqual(await registry.execute({plugin:'operation',action:'read',config:{}},input),{type:'text',value:'ok'});
  await assert.rejects(()=>registry.execute({plugin:'operation',action:'invalid',config:{}},input),/Saída do plugin inválida/);
});


test('plugin operation observer distinguishes execution, rejection and cancellation without private bodies',async()=>{
  const observations:import('../ports/plugin-registry').PluginOperationObservation[]=[];
  const registry=new PluginRegistry('dev',async event=>{observations.push(event);throw Error('observer unavailable')});
  const controller=new AbortController();
  const input={runId:'fixture-run',cardId:'fixture-card',projectId:'fixture-project',userId:'actor',title:'private title',prompt:'private prompt',projectRoot:'.',workingDirectory:'.',permissions:['fixture.read'],action:'execute',integrations:[],signal:controller.signal};
  registry.register({id:'fixture',name:'Fixture',version:'1.0.0',actions:[
    {id:'success',name:'Success',permissions:['fixture.read'],inputSchema:{type:'object'},async execute(){return {type:'text',value:'private body'}}},
    {id:'failure',name:'Failure',permissions:['fixture.read'],inputSchema:{type:'object'},async execute(){throw Error('private failure')}},
    {id:'cancel',name:'Cancel',permissions:['fixture.read'],inputSchema:{type:'object'},async execute(){controller.abort();throw Error('cancelled')}},
  ]});
  assert.deepEqual(await registry.execute({plugin:'fixture',action:'success'},input),{type:'text',value:'private body'});
  await assert.rejects(()=>registry.execute({plugin:'fixture',action:'failure'},input),/private failure/);
  await assert.rejects(()=>registry.execute({plugin:'fixture',action:'success'},{...input,permissions:[]}),/Permissão/);
  await assert.rejects(()=>registry.execute({plugin:'fixture',action:'private-unregistered'},input),/Capacidade/);
  await assert.rejects(()=>registry.execute({plugin:'fixture',action:'cancel'},input),/cancelled/);
  assert.deepEqual(observations.map(({status,invoked,actionId})=>({status,invoked,actionId})),[
    {status:'recorded',invoked:true,actionId:'success'},{status:'failed',invoked:true,actionId:'failure'},
    {status:'blocked',invoked:false,actionId:'success'},{status:'blocked',invoked:false,actionId:'unregistered'},{status:'cancelled',invoked:true,actionId:'cancel'}]);
  assert.ok(observations.every(event=>event.durationMs>=0));
  assert.doesNotMatch(JSON.stringify(observations),/private/);
});
