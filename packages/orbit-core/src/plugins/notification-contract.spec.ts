import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {publishPluginNotification} from './notification-contract';
test('publishes plugin notifications without requiring a board or card',async()=>{
 let inserted:Record<string,unknown>|undefined;
 const result=await publishPluginNotification('rumo-olx','user-1',{kind:'session_expired',title:'Sessão expirada',targetUrl:'/olx'},{notificationsEnabled:async id=>id==='user-1',insert:async row=>{inserted=row;return 'saved'}});
 assert.equal(result,'saved');assert.equal(inserted?.pluginId,'rumo-olx');assert.equal(inserted?.userId,'user-1');assert.equal(inserted?.boardId,null);assert.equal(inserted?.cardId,null);assert.equal(inserted?.targetUrl,'/olx');
});
test('honors disabled notifications and rejects external destinations',async()=>{
 let writes=0;const store={notificationsEnabled:async()=>false,insert:async()=>{writes++;return 'saved'}};
 assert.equal(await publishPluginNotification('example','user-1',{kind:'status',title:'Alerta'},store),null);assert.equal(writes,0);
 await assert.rejects(()=>publishPluginNotification('example','user-1',{kind:'status',title:'Alerta',targetUrl:'//outside.example'},store));assert.equal(writes,0);
});
