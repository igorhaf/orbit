import {test} from 'node:test';
import assert from 'node:assert/strict';
import {QueueManagement} from './queue-management';

test('queue settings retain manual pause and only root edits another owner',async()=>{
 let preferences:Record<string,unknown>={codexQueuePaused:false,codexQueueAutoPaused:true,codexQueueAutoResume:true};const updates:Array<Record<string,unknown>>=[];
 const db={one:async()=>({preferences}),query:async(sql:string,args:unknown[])=>{if(sql.startsWith('UPDATE users')){const patch=JSON.parse(String(args[1]));updates.push(patch);preferences={...preferences,...patch}}return []}};
 let root=false;const manager=new QueueManagement(db as never,{account:async()=>({is_root:root}),isRootForAuthorization:async()=>root,audit:async()=>{}} as never);
 assert.deepEqual(await manager.settings('owner'),{paused:false});
 assert.deepEqual(await manager.update('owner',{paused:true}),{paused:true});
 assert.deepEqual(await manager.update('owner',{paused:false}),{paused:false});
 assert.equal(updates[0].codexQueuePaused,true);assert.equal(updates[1].codexQueuePaused,false);
 await assert.rejects(()=>manager.update('owner',{userId:'11111111-1111-4111-8111-111111111111',paused:true}),error=>(error as {getStatus():number}).getStatus()===403);
 root=true;assert.deepEqual(await manager.update('owner',{userId:'11111111-1111-4111-8111-111111111111',paused:true}),{paused:true});
 for(const body of [{},{autoResume:true},{paused:'false'},{paused:true,invented:1},{userId:'bad',paused:true}])await assert.rejects(()=>manager.update('owner',body),error=>(error as {getStatus():number}).getStatus()===400);
});
