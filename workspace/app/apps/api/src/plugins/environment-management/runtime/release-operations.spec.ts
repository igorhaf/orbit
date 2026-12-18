import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {ReleaseOperationsService} from './release-operations';
import {verifyInventoryRequest} from '../../../access/environment-inventory-auth';

test('inventory uses target service identity without forwarding session',async()=>{
 const previousFetch=globalThis.fetch, previousSecret=process.env.ORBIT_RUNTIME_INVENTORY_SECRET;
 process.env.ORBIT_RUNTIME_INVENTORY_SECRET='x'.repeat(32);
 try {
  globalThis.fetch=async (_url,options)=>{const headers=options?.headers as Record<string,string>;assert.equal(headers.Authorization,undefined);assert.equal(headers.Cookie,undefined);assert.equal(options?.redirect,'error');assert.equal(verifyInventoryRequest({method:'GET',path:'/plugins',remoteAddress:'127.0.0.1',headers,runtime:'dev',secret:process.env.ORBIT_RUNTIME_INVENTORY_SECRET}),true);return new Response(JSON.stringify({runtime:{id:'dev',core:{version:'1.0.1',pluginApiVersion:1}},plugins:[]}))};
  const service=new ReleaseOperationsService() as unknown as {livePluginInventory(url:string,runtime:string):Promise<unknown>};
  assert.deepEqual(await service.livePluginInventory('http://127.0.0.1:3000','dev'),{core:{version:'1.0.1',pluginApiVersion:1},plugins:[]});
  globalThis.fetch=async()=>new Response(JSON.stringify({runtime:{id:'dev',core:{version:'1.0.1',pluginApiVersion:1}},plugins:[{id:'google_calendar',version:'1.0.0',parentPlugin:'calendar.base',dependencies:['calendar_base'],status:'active',enabled:true}]}));
  const underscored=await service.livePluginInventory('http://127.0.0.1:3000','dev') as {plugins:Array<{id:string;parentPlugin:string;dependencies:string[]}>};
  assert.equal(underscored.plugins[0].id,'google_calendar');assert.equal(underscored.plugins[0].parentPlugin,'calendar.base');assert.deepEqual(underscored.plugins[0].dependencies,['calendar_base']);
  globalThis.fetch=async()=>new Response(JSON.stringify({runtime:{id:'prod',core:{version:'1.0.1',pluginApiVersion:1}},plugins:[]}));
  assert.match(String((await service.livePluginInventory('http://127.0.0.1:3000','dev') as {error:string}).error),/identidade/i);
  delete process.env.ORBIT_RUNTIME_INVENTORY_SECRET;
  assert.match(String((await service.livePluginInventory('http://127.0.0.1:3000','dev') as {error:string}).error),/segredo/i);
 } finally {globalThis.fetch=previousFetch;if(previousSecret===undefined)delete process.env.ORBIT_RUNTIME_INVENTORY_SECRET;else process.env.ORBIT_RUNTIME_INVENTORY_SECRET=previousSecret}
});

test('archived service units are rejected before any health or system query', async () => {
 const service = new ReleaseOperationsService() as unknown as { component(unit: string, endpoint?: string): Promise<unknown> };
 for (const id of ['adope', 'safdoulas', 'suinda']) {
  for (const kind of ['api', 'web']) assert.equal(await service.component(`native-${id}-${kind}.service`), null);
 }
});

test('monitoring-only products preserve declared version when offline and expose divergence when online', async()=>{
 const previousFetch=globalThis.fetch, previousSecret=process.env.ORBIT_RUNTIME_INVENTORY_SECRET;
 process.env.ORBIT_RUNTIME_INVENTORY_SECRET='x'.repeat(32);
 type ObservedEnvironment={runtime:{coreVersionSource?:string;sourcePackageVersion?:string;coreVersionAligned:boolean|null};services:Array<{health:string}>;processManagementAvailable:boolean};
 const service=new ReleaseOperationsService() as unknown as {environment(value:Record<string,unknown>):Promise<ObservedEnvironment>};
 const fixture={id:'fixture',path:'/tmp/fixture/app',name:'Fixture',apiUrl:'http://127.0.0.1:4010/health',webUrl:'http://127.0.0.1:3010',webPort:3010,monitoringOnly:true,coreManifest:{version:'1.0.1',pluginApiVersion:1,sourcePackageVersion:'1.19.91'}};
 try{
  globalThis.fetch=async()=>{throw new Error('offline')};
  const offline=await service.environment(fixture);assert.equal(offline.runtime.coreVersionSource,'source');assert.equal(offline.runtime.sourcePackageVersion,'1.19.91');assert.equal(offline.runtime.coreVersionAligned,null);assert.ok(offline.services.every((s:{health:string})=>s.health==='unhealthy'));
  globalThis.fetch=async url=>String(url).endsWith('/plugins')?new Response(JSON.stringify({runtime:{id:'fixture',core:{version:'1.0.1',pluginApiVersion:1},sourcePackageVersion:'1.19.90'},plugins:[]})):new Response('ok');
  const online=await service.environment(fixture);assert.equal(online.runtime.coreVersionSource,'live');assert.equal(online.runtime.sourcePackageVersion,'1.19.90');assert.equal(online.runtime.coreVersionAligned,false);assert.ok(online.services.every((s:{health:string})=>s.health==='healthy'));assert.equal(online.processManagementAvailable,false);
 }finally{globalThis.fetch=previousFetch;if(previousSecret===undefined)delete process.env.ORBIT_RUNTIME_INVENTORY_SECRET;else process.env.ORBIT_RUNTIME_INVENTORY_SECRET=previousSecret;}
});
