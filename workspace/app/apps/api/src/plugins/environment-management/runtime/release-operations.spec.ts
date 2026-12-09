import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {ReleaseOperationsService} from './release-operations';
import {verifyInventoryRequest} from '../../../access/environment-inventory-auth';

test('inventory uses target service identity without forwarding session',async()=>{
 const previousFetch=globalThis.fetch, previousSecret=process.env.ORBIT_RUNTIME_INVENTORY_SECRET;
 process.env.ORBIT_RUNTIME_INVENTORY_SECRET='x'.repeat(32);
 try {
  globalThis.fetch=async (_url,options)=>{const headers=options?.headers as Record<string,string>;assert.equal(headers.Authorization,undefined);assert.equal(headers.Cookie,undefined);assert.equal(options?.redirect,'error');assert.equal(verifyInventoryRequest({method:'GET',path:'/plugins',remoteAddress:'127.0.0.1',headers,runtime:'dev',secret:process.env.ORBIT_RUNTIME_INVENTORY_SECRET}),true);return new Response(JSON.stringify({plugins:[]}))};
  const service=new ReleaseOperationsService() as unknown as {livePluginInventory(url:string,runtime:string):Promise<unknown>};
  assert.deepEqual(await service.livePluginInventory('http://127.0.0.1:3000','dev'),{plugins:[]});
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
