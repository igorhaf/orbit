import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WhatsAppAssistant} from './whatsapp';
import {canReplyDirectly, reminderDate} from '../domain/whatsapp';
import type {WhatsAppHost,WhatsAppStore,MetaWhatsAppOperations} from '../ports/whatsapp';

function fixture(owner:string|null){
 const calls:string[]=[];
 const store={
  configuration:async()=>owner?{owner_id:owner,encrypted_configuration:'sealed'}:null,
  save:async()=>{calls.push('save');return false},
  list:async()=>({board_id:'board'})
 } as unknown as WhatsAppStore;
 const host={
  fail:(message:string,status=400)=>{throw Object.assign(new Error(message),{status})},
  enabled:()=>true,canAssist:async()=>true,canWrite:async()=>true,
  seal:()=>{calls.push('seal');return 'sealed'},
  open:()=>{calls.push('open');return {accessToken:'fixture-private'}}
 } as unknown as WhatsAppHost;
 return {service:new WhatsAppAssistant(store,host,{} as MetaWhatsAppOperations),calls};
}

test('WhatsApp rejects foreign reads and writes before opening saved settings',async()=>{
 const {service,calls}=fixture('owner');
 await assert.rejects(service.settings('other'),{status:403});
 await assert.rejects(service.save('other',{}),{status:403});
 assert.deepEqual(calls,[]);
});
test('WhatsApp refuses a concurrent ownership change',async()=>{
 const {service,calls}=fixture(null);
 await assert.rejects(service.save('owner',{}),{status:403});
 assert.deepEqual(calls,['seal','save']);
});
test('WhatsApp settings return secret presence only',async()=>{
 const result=await fixture('owner').service.settings('owner');
 assert.equal(result.secretsConfigured.accessToken,true);
 assert.doesNotMatch(JSON.stringify(result),/fixture-private/);
});
test('WhatsApp refuses duplicate recipients before persistence',async()=>{
 const {service,calls}=fixture(null);
 const recipient={phone:'+5511999999999',listId:'list'};
 await assert.rejects(service.save('owner',{recipients:[recipient,recipient]}),/apenas uma vez/);
 assert.deepEqual(calls,[]);
});
test('WhatsApp bounds direct replies and future reminders',()=>{
 const now=Date.UTC(2026,0,1),day=86400000;
 assert.equal(canReplyDirectly(new Date(now+1),now),false);
 assert.equal(canReplyDirectly(new Date(now-day),now),false);
 assert.equal(canReplyDirectly(new Date(now-day+1),now),true);
 assert.equal(reminderDate(new Date(now).toISOString(),now),null);
 assert.equal(reminderDate(new Date(now+365*day).toISOString(),now),null);
 const tomorrow=new Date(now+day).toISOString();
 assert.equal(reminderDate(tomorrow,now),tomorrow);
});
