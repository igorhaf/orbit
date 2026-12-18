import assert from 'node:assert/strict';
import test from 'node:test';
import type { AccessRequest, AccessService } from '../access/access';
import type { Db } from '../db';
import { PluginRegistry, resolvePluginRoute } from '../execution/registries';
import { LegacyPluginSettingsService, pluginInstallationCatalog, pluginSettingsAuthorizer, restorePluginLifecycle } from './plugin-lifecycle';

function registry(version='1.0.0'){
  const result = new PluginRegistry('prod');
  result.register({id:'base',name:'Base',version,handlesRoute:path=>path.startsWith('/base')});
  result.register({id:'child',name:'Child',version,dependencies:['base'],handlesRoute:path=>path.startsWith('/child')});
  result.register({id:'board-view',name:'Board',version});
  result.register({id:'structured-view',name:'Structured',version});
  return result;
}

test('restores installation and activation together, with legacy state retained after a version update',async()=>{
  const rows=[
    {plugin_id:'base',kind:'enabled',value:false},
    {plugin_id:'retired',kind:'enabled',value:true},
    {plugin_id:'child',kind:'installed',value:false},
  ];
  let queries=0;
  const db={query:async(sql:string)=>{queries++;assert.match(sql,/plugin_settings/);assert.match(sql,/plugin_installations/);return rows}} as unknown as Db;
  for(const version of ['1.0.0','1.1.0']){
    const host=registry(version);
    const receipt=await restorePluginLifecycle(db,host);
    assert.equal(receipt.applied,2);
    assert.deepEqual(receipt.ignored,[{id:'retired',kind:'enabled',reason:'unknown-or-policy'}]);
    assert.equal(host.getById('base').version,version);
    assert.equal(host.isInstalled('child'),false);
    assert.equal(resolvePluginRoute(host,'/child/action').enabled,false);
    host.setInstalled('child',true);
    assert.equal(host.isEnabled('child'),false);
    host.setEnabled('base',true);
    assert.equal(host.isEnabled('child'),true);
  }
  assert.equal(queries,2);
});

test('serializes toggle authorization and preserves committed effective state and dependency visibility',async()=>{
  const host=registry();
  const persisted:string[]=[],notifications:string[]=[];
  const db={one:async()=>({generation:null}),query:async(_sql:string,params:unknown[])=>{persisted.push(String(params[0])+':'+params[1]);return []}} as unknown as Db;
  const settings=new LegacyPluginSettingsService(db,host,'prod',id=>{notifications.push(id)});
  await assert.rejects(settings.toggle('base',false,async()=>{throw new Error('denied')}),/denied/);
  assert.deepEqual(persisted,[]);
  const results=await Promise.all([settings.toggle('base',false,async()=>{}),settings.toggle('base',true,async()=>{})]);
  assert.deepEqual(results,[{id:'base',enabled:false},{id:'base',enabled:true}]);
  assert.deepEqual(persisted,['base:false','base:true']);
  assert.deepEqual(notifications,['base','base']);
  assert.equal(host.isEnabled('child'),true);
});

test('last installed board view remains protected and failed writes leave configuration intact',async()=>{
  const host=registry();
  host.setInstalled('structured-view',false);
  const statements:string[]=[];
  const db={one:async()=>({generation:null}),pool:{connect:async()=>({query:async(sql:string)=>{
    statements.push(sql);
    return {rows:sql.includes('unnest')?[{plugin_id:'board-view',enabled:true,installed:true},{plugin_id:'structured-view',enabled:true,installed:false}]:[]};
  },release(){}})}} as unknown as Db;
  const settings=new LegacyPluginSettingsService(db,host,'prod',()=>{throw new Error('unexpected notification')});
  await assert.rejects(settings.toggle('board-view',false,async()=>{}),/Mantenha ativo/);
  assert.equal(host.isEnabled('board-view'),true);
  assert.ok(statements.some(s=>s==='ROLLBACK'));
  assert.equal(statements.some(s=>s.includes('INSERT INTO')),false);
});

test('shared authorization reauthenticates the queued actor and checks plugin management',async()=>{
  const grants:string[]=[];
  const access={authenticate:async()=>({id:'actor'}),require:async(actor:string,permission:string)=>{grants.push(actor+':'+permission)}} as unknown as AccessService;
  const req={orbitActor:'actor',headers:{authorization:'Bearer test-token'}} as AccessRequest;
  await pluginSettingsAuthorizer(access,req)();
  assert.deepEqual(grants,['actor:plugins.manage']);
  await assert.rejects(pluginSettingsAuthorizer(access,{...req,orbitActor:'different'} as AccessRequest)(),/não autorizado/);
});

test('catalog computes dependency metadata in one registry traversal while preserving prior semantics',()=>{
  const host=registry();
  host.setEnabled('base',false);
  const original=host.list.bind(host);
  let inspections=0;
  host.list=()=>{inspections++;return original()};
  const previous=host.list().map(plugin=>({
    id:plugin.id,children:host.list().filter(child=>child.parentPlugin===plugin.id).map(child=>child.id),
    dependents:host.dependents(plugin.id),blockedBy:host.blockedBy(plugin.id),enabled:host.isEnabled(plugin.id),
  }));
  const priorInspections=inspections;
  inspections=0;
  const current=host.catalog().map(({id,children,dependents,blockedBy,enabled})=>({id,children,dependents,blockedBy,enabled}));
  assert.deepEqual(current,previous);
  assert.equal(priorInspections,9);
  assert.equal(inspections,1);
});

test('child event contributions disappear from operational discovery when the base is disabled or removed',async()=>{
  const {webhookEventOptions}=await import('./webhooks');
  const host=new PluginRegistry('prod');
  host.register({id:'record-base',name:'Base',version:'1.0.0'});
  host.register({id:'event-extension',name:'Events',version:'1.0.0',parentPlugin:'record-base',dependencies:['record-base'],
    recordEvents:{sourcePluginId:'record-base',events:[{type:'record-base.changed',label:'Changed',version:1}],onSnapshot:()=>['record-base.changed']}});
  const available=()=>webhookEventOptions(host).some(event=>event.type==='record-base.changed');
  assert.equal(available(),true);
  host.setEnabled('record-base',false);
  assert.equal(available(),false);
  assert.equal(host.catalog().find(plugin=>plugin.id==='event-extension')?.configuredEnabled,true);
  host.setEnabled('record-base',true);
  assert.equal(available(),true);
  host.setInstalled('record-base',false);
  assert.equal(available(),false);
  host.setInstalled('record-base',true);
  assert.equal(available(),true);
});


test('installation candidates honor host ownership and include compatible uninstalled packages',()=>{
  const rumo=new PluginRegistry('rumo');
  const prod=new PluginRegistry('prod');
  for(const host of [rumo,prod]){
    host.register({id:'base',name:'Base',version:'1.0.0'});
    host.register({id:'google_drive',name:'Drive',version:'1.0.0',dependencies:['base']});
    host.register({id:'software-development',name:'Development',version:'1.0.0'});
    host.register({id:'private-host',name:'Private',version:'1.0.0'});
    host.restrictInstallation('private-host');
  }
  assert.equal(rumo.isInstalled('google_drive'),false);
  assert.equal(rumo.isInstalled('google_drive',true),true);
  assert.deepEqual(pluginInstallationCatalog(rumo).plugins.map(p=>p.id),['base','google_drive']);
  assert.deepEqual(pluginInstallationCatalog(prod).plugins.map(p=>p.id),['base','software-development']);
  assert.throws(()=>rumo.setInstalled('private-host',true),/indisponível/);
});

test('versioned installation persists the dependency chain before updating local flags, and removal preserves dependent configuration',async()=>{
  const host=registry();
  host.setInstalled('base',false);host.setInstalled('child',false);host.setEnabled('child',false);
  const writes:Array<{sql:string;args?:unknown[]}>=[],notifications:string[]=[];
  let fail=false;
  const db={one:async()=>({generation:null}),pool:{connect:async()=>({query:async(sql:string,args?:unknown[])=>{
    writes.push({sql,args});
    if(sql.includes('INSERT INTO public.plugin_installations')&&fail)throw new Error('write failed');
    return {rows:[],command:sql==='COMMIT'?'COMMIT':undefined};
  },release(){}})}} as unknown as Db;
  const settings=new LegacyPluginSettingsService(db,host,'prod',id=>{notifications.push(id)});
  const request={id:'child',installed:true,expectedVersion:'1.0.0'};
  await assert.rejects(settings.changeInstallation(request,async()=>{throw new Error('denied')}),/denied/);
  await assert.rejects(settings.changeInstallation({...request,expectedVersion:'0.9.0'},async()=>{}),/versão disponível mudou/);
  assert.equal(writes.length,0);
  fail=true;
  await assert.rejects(settings.changeInstallation(request,async()=>{}),/write failed/);
  assert.equal(host.isInstalled('child'),false);
  assert.equal(notifications.length,0);
  fail=false;
  const result=await settings.changeInstallation(request,async()=>{});
  assert.deepEqual(result.order,['base','child']);
  assert.equal(result.enabled,false);
  assert.equal(host.isInstalled('base'),true);
  assert.equal(host.isInstalled('child'),true);
  const installed=pluginInstallationCatalog(host).plugins.find(p=>p.id==='base')!;
  assert.deepEqual(installed.dependents,['child']);
  await assert.rejects(settings.changeInstallation({id:'base',installed:false,expectedVersion:'1.0.0'},async()=>{},{base:'Protegido'}),/Protegido/);
  await settings.changeInstallation({id:'base',installed:false,expectedVersion:'1.0.0'},async()=>{});
  assert.equal(host.isInstalled('base'),false);
  assert.equal(host.isInstalled('child'),true);
  assert.equal(host.isConfiguredEnabled('child'),false);
  assert.equal(host.isEnabled('child'),false);
  assert.deepEqual(notifications,['child','base']);
  assert.ok(writes.some(w=>w.sql==='COMMIT'));
  assert.ok(writes.some(w=>w.sql==='ROLLBACK'));
});

test('installation removal cannot remove the last board presentation',async()=>{
  const host=registry();
  host.setInstalled('structured-view',false);
  const db={one:async()=>({generation:null}),pool:{connect:async()=>({query:async(sql:string)=>({rows:sql.includes('unnest')?[{plugin_id:'board-view',enabled:true,installed:true},{plugin_id:'structured-view',enabled:true,installed:false}]:[]}),release(){}})}} as unknown as Db;
  const settings=new LegacyPluginSettingsService(db,host,'prod',()=>{});
  await assert.rejects(settings.changeInstallation({id:'board-view',installed:false,expectedVersion:'1.0.0'},async()=>{}),/Mantenha ativo/);
  assert.equal(host.isInstalled('board-view'),true);
});


test('an uncertain install commit is reconciled from persisted flags with no duplicate mutation',async()=>{
  const host=registry();host.setInstalled('base',false);host.setInstalled('child',false);
  let writes=0,discarded=false;
  const db={one:async()=>({generation:null}),query:async()=>[{plugin_id:'base',installed:true},{plugin_id:'child',installed:true}],
    pool:{connect:async()=>({query:async(sql:string)=>{
      if(sql.includes('INSERT INTO public.plugin_installations'))writes++;
      if(sql==='COMMIT')throw new Error('connection lost');
      return {rows:[]};
    },release(discard:boolean){discarded=discard;}})}} as unknown as Db;
  const service=new LegacyPluginSettingsService(db,host,'prod',()=>{});
  const result=await service.changeInstallation({id:'child',installed:true,expectedVersion:'1.0.0'},async()=>{});
  assert.equal(writes,1);assert.equal(discarded,true);assert.equal(result.enabled,true);
  assert.equal(host.isInstalled('base'),true);assert.equal(host.isInstalled('child'),true);
});
