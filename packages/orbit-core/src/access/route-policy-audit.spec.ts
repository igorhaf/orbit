import assert from 'node:assert/strict';
import test from 'node:test';
import { AccessGuard, AccessService } from './access';
import type { Db } from '../db';
import { vaultPlugin } from '../plugins/vault/vault.plugin';
import { mountedHttpRoutes, routePolicySamples, RoutePolicyAuditController } from './route-policy-audit';

test('mounted route inventory includes actual methods and implicit HEAD without assuming middleware handlers',()=>{
  const result=mountedHttpRoutes({router:{stack:[
    {route:{path:'/cards/:id',methods:{get:true,patch:true}}},
    {route:{path:'/cards/:id',methods:{head:true}}},
    {route:{path:['/health','/status'],methods:{get:true}}},
    {},
    {route:{path:/unsupported/,methods:{get:true}}},
  ]}});
  assert.equal(result.unsupported,1);
  assert.equal(result.routes.length,7);
  assert.equal(result.routes.filter(route=>route.path==='/cards/:id'&&route.method==='HEAD').length,1);
  assert.ok(result.routes.some(route=>route.path==='/status'&&route.method==='HEAD'));
});

test('declared product record and plugin management routes are specialized with actual metadata',()=>{
  const plugins=[{id:'gastro-records',kinds:['exam','patient']},{id:'board-view',kinds:[]}];
  const records=routePolicySamples('/extensions/:pluginId/:kind/:id',plugins);
  assert.equal(records.samples.length,2);
  assert.match(records.samples[0],/gastro-records\/exam\/10000000/);
  assert.deepEqual(routePolicySamples('/plugins/:id',plugins).samples,['/plugins/gastro-records','/plugins/board-view']);
  assert.equal(routePolicySamples('/access/scopes/:type/:id',plugins,['workspace','record']).samples.length,2);
  assert.equal(routePolicySamples('/files/*path',plugins).unresolved,true);
});

test('route audit uses the exact guard classifiers without executing a resource query',()=>{
  let queries=0;
  const db={query:async()=>{queries++;return []},one:async()=>{queries++;return null}} as unknown as Db;
  const access=new AccessService(db);
  access.bindPlugins([{id:'audit-plugin',name:'Audit',version:'1.0.0',handlesRoute:path=>path.startsWith('/public/audit')||path.startsWith('/private/audit'),routePermission:path=>path.startsWith('/public/')?null:'audit.read'}]);
  access.setHostRouteAvailability(path=>({pluginId:path.startsWith('/private/audit')?'audit-plugin':undefined,enabled:path!='/private/audit/disabled'}));
  assert.equal(access.observeRoutePolicy('/public/audit','GET').admission,'public');
  assert.equal(access.observeRoutePolicy('/private/audit','GET').permission,'audit.read');
  assert.equal(access.observeRoutePolicy('/private/audit/disabled','GET').availability,'plugin-disabled');
  const board=access.observeRoutePolicy('/cards/10000000-0000-4000-8000-000000000001/execute','POST');
  assert.equal(board.permission,'boards.write');
  assert.deepEqual(board.additionalPermissions,['execution.write']);
  assert.equal(board.resourceAuthorizationRequired,true);
  assert.equal(access.observeRoutePolicy('/vault/10000000-0000-4000-8000-000000000001','GET').resourceScope,'vault');
  assert.equal(access.observeRoutePolicy('/future/credentials','GET').permission,'root.only');
  access.registerSignedMiddlewareRoute('/internal/service');
  assert.deepEqual(access.signedRouteInventory(),[{path:'/internal/service',method:'POST',admission:'signed-service',requiresActorAuthorization:true}]);
  assert.equal(queries,0);
});

test('implicit plugin ownership enforces the default plugin grant while explicit delegation stays handler-owned',()=>{
  const access=new AccessService({} as Db);
  access.bindPlugins([
    {id:'implicit',name:'Implicit',version:'1.0.0',handlesRoute:path=>path==='/implicit'},
    {id:'delegated',name:'Delegated',version:'1.0.0',handlesRoute:path=>path==='/delegated',routePermission:()=>null},
  ]);
  access.registerRoutes('/registered');
  access.setHostRouteAvailability(()=>({enabled:true}));
  assert.equal(access.effectiveRoutePermission('/implicit','GET'),'plugin.implicit.read');
  assert.equal(access.effectiveRoutePermission('/implicit','POST'),'plugin.implicit.write');
  assert.equal(access.effectiveRoutePermission('/delegated','GET'),null);
  assert.equal(access.effectiveRoutePermission('/registered/resource','GET'),null);
  assert.equal(access.observeRoutePolicy('/implicit','GET').pluginPermissionSource,'default-plugin-permission');
  assert.equal(access.observeRoutePolicy('/registered/resource','GET').pluginPermissionSource,'registered-handler');
});


test('route audit rejects non-root accounts before reading mounted routes',async()=>{
  const access=new AccessService({one:async()=>({id:'reader',is_root:false,disabled:false})} as unknown as Db);
  const controller=new RoutePolicyAuditController(access,{} as never,{} as never);
  await assert.rejects(()=>controller.audit({orbitActor:'reader'} as never),error=>error instanceof Error&&'getStatus' in error&&(error.getStatus as ()=>number)()===403);
});

test('actual guard checks resource ownership, target board membership and additional execution permissions',async()=>{
  const actor='10000000-0000-4000-8000-000000000001';
  const owner='10000000-0000-4000-8000-000000000002';
  const board='10000000-0000-4000-8000-000000000003';
  const foreignBoard='10000000-0000-4000-8000-000000000004';
  const card='10000000-0000-4000-8000-000000000005';
  const list='10000000-0000-4000-8000-000000000006';
  const resource='10000000-0000-4000-8000-000000000007';
  const grants=new Set(['boards.read','boards.write','vault.read','vault.write','notebooks.read','projects.read']);
  let resourceOwner=actor,shared=false,destination=board;
  const db={
    async one(sql:string,args:string[]){
      if(sql.includes('FROM users'))return {id:actor,is_root:false,disabled:false,session_version:0};
      if(sql.includes('FROM boards'))return {role:args[0]===board?'member':null,workspace_id:null,is_inbox:false,workspaces_enabled:true};
      if(sql.includes('FROM cards r'))return args[0]===card?{board_id:board}:null;
      if(sql.includes('FROM lists'))return args[0]===list?{board_id:destination}:null;
      if(sql.includes('SELECT owner_id FROM'))return args[0]===resource?{owner_id:resourceOwner}:null;
      return null;
    },
    async query(){return [];},
  } as unknown as Db;
  const access=new AccessService(db);
  access.bindPlugins([vaultPlugin]);
  access.authenticate=async()=>access.account(actor);
  access.has=async(_user,permission)=>grants.has(permission);
  access.registerResources({list:async()=>[],authorize:async(_user,_kind,_key,write)=>shared&&!write});
  const guard=new AccessGuard(access,db);
  const invoke=(path:string,method='GET',body={})=>guard.canActivate({switchToHttp:()=>({getRequest:()=>({path,method,body,headers:{authorization:'Bearer fixture'}})})} as never);
  assert.equal(await invoke('/cards/'+card),true);
  await assert.rejects(()=>invoke('/boards/'+foreignBoard),/Acesso não autorizado/);
  assert.equal(await invoke('/cards/'+card,'PATCH',{list_id:list}),true);
  destination=foreignBoard;
  await assert.rejects(()=>invoke('/cards/'+card,'PATCH',{list_id:list}),/Acesso não autorizado/);
  await assert.rejects(()=>invoke('/cards/'+card+'/execute','POST'),/Acesso não autorizado/);
  grants.add('execution.write');
  assert.equal(await invoke('/cards/'+card+'/execute','POST'),true);
  assert.equal(await invoke('/vault/'+resource),true);
  resourceOwner=owner;
  await assert.rejects(()=>invoke('/vault/'+resource),/não está compartilhado/);
  shared=true;
  assert.equal(await invoke('/vault/'+resource),true);
  await assert.rejects(()=>invoke('/vault/'+resource,'PATCH'),/não está compartilhado/);
  await assert.rejects(()=>invoke('/vault/'+resource+'/copy-to-card','POST',{list_id:list}),/Acesso não autorizado/);
  destination=board;
  assert.equal(await invoke('/vault/'+resource+'/copy-to-card','POST',{list_id:list}),true);
  assert.equal(await invoke('/notebooks/'+resource),true);
  assert.equal(await invoke('/ai/projects/'+resource),true);
  await assert.rejects(()=>invoke('/vault/'+board),/Recurso não encontrado/);
});
