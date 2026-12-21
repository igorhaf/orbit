import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {classifySessionResponse,RumoOlxBrowserSession} from './browser-session';
test('classifies only explicit authentication evidence as expired',()=>{
 assert.equal(classifySessionResponse(401,null),'expired');
 assert.equal(classifySessionResponse(302,'https://auth.olx.com.br/login'),'expired');
 assert.equal(classifySessionResponse(302,'https://conta.olx.com.br/acesso?returnToToken=x'),'expired');
 assert.equal(classifySessionResponse(200,null,'https://conta.olx.com.br/anuncios'),'valid');
 assert.equal(classifySessionResponse(403,null),'unknown');
 assert.equal(classifySessionResponse(200,null),'unknown');
 assert.equal(classifySessionResponse(302,'https://example.org/'),'unknown');
});
test('defaults interval without persisting secrets and validates settings',async()=>{
 const session=new RumoOlxBrowserSession({one:async()=>null} as never,{} as never,{} as never);
 assert.deepEqual(await session.status('actor'),{state:'not_configured',check_interval_minutes:30,last_checked_at:null});
 await assert.rejects(()=>session.settings('actor',{check_interval_minutes:1}));
 await assert.rejects(()=>session.settings('actor',{check_interval_minutes:30,secret:'x'}));
});

test('session capture and periodic checks record only authorized metadata, never authentication body sizes',async t=>{
 const {chromium,request}=await import('playwright');
 const {EventEmitter}=await import('node:events');
 const priorDisplay=process.env.DISPLAY,priorVault=process.env.VAULT_ENCRYPTION_KEY;
 process.env.DISPLAY=':fixture';process.env.VAULT_ENCRYPTION_KEY='synthetic-test-vault-key';
 t.after(()=>{if(priorDisplay===undefined)delete process.env.DISPLAY;else process.env.DISPLAY=priorDisplay;if(priorVault===undefined)delete process.env.VAULT_ENCRYPTION_KEY;else process.env.VAULT_ENCRYPTION_KEY=priorVault;});
 const receipts:import('../integration-observation').IntegrationObservation[]=[];
 const responseUrl='https://conta.olx.com.br/anuncios';
 let sizeReads=0,closed=0,notifications=0,statusCode=200,location:string|null=null,transportFailure=false;
 let row:{state:string;encrypted_state:string|null;check_interval_minutes:number;last_checked_at:string|null}={state:'not_configured',encrypted_state:null,check_interval_minutes:30,last_checked_at:null};
 const db={query:async(sql:string,params:unknown[])=>{
  if(sql.startsWith('SELECT owner_id'))return row.encrypted_state?[{...row,owner_id:'actor'}]:[];
  if(sql.includes("'authentication_required'"))row.state='authentication_required';
  else if(sql.includes('encrypted_state,state,last_checked_at')){row={...row,encrypted_state:String(params[1]),state:'unknown'};}
  return [];
 },one:async(sql:string,params:unknown[])=>{
  if(sql.startsWith('UPDATE rumo_olx_sessions')){if(row.encrypted_state!==params[2])return null;row={...row,state:String(params[1]),last_checked_at:new Date().toISOString()};return {owner_id:'actor'};}
  return row;
 }};
 const context=Object.assign(new EventEmitter(),{newPage:async()=>({goto:async()=>{
   context.emit('request');context.emit('requestfinished',{sizes:async()=>{sizeReads++;throw Error('sensitive sizes must never be read')}});
 }}),storageState:async()=>({cookies:[{domain:'.olx.com.br',name:'fixture',value:'synthetic-session-marker'}],origins:[]}),close:async()=>{closed++;}});
 const browser=Object.assign(new EventEmitter(),{newContext:async()=>context,newBrowserCDPSession:async()=>{throw Error('CPU unavailable')},close:async()=>{closed++;browser.emit('disconnected');}});
 t.mock.method(chromium,'launch',async()=>browser as never);
 t.mock.method(request,'newContext',async()=>({get:async()=>{if(transportFailure)throw Error('fixture network failure');return {status:()=>statusCode,ok:()=>statusCode>=200&&statusCode<300,headers:()=>({location}),url:()=>responseUrl};},dispose:async()=>{}} as never));
 const session=new RumoOlxBrowserSession(db as never,{publish:async()=>{notifications++;}} as never,{isEnabled:()=>true} as never,event=>receipts.push(event));
 try{
  assert.equal((await session.connect('actor')).state,'authentication_required');
  assert.equal((await session.complete('actor')).state,'valid');assert.equal(closed,2);
  assert.equal(receipts[0].component,'olx_session');assert.equal(receipts[0].operationResult,'captured');assert.equal(receipts[0].browserResources?.browserRequestsFinished,1);assert.equal(receipts[0].browserResources?.browserRequestsSized,0);assert.equal(receipts[0].browserResources?.browserRequestBodyBytes,null);assert.equal(sizeReads,0);
  assert.equal(receipts[1].component,'olx_session_check');assert.equal(receipts[1].operationResult,'valid');assert.equal(receipts[1].statusCode,200);assert.equal(receipts[1].requestBytes,null);assert.equal(receipts[1].responseBytes,null);
  statusCode=302;location='https://auth.olx.com.br/login?fixture=private';await session.checkDue();assert.equal(receipts[2].operationResult,'expired');assert.equal(notifications,1);
  transportFailure=true;await session.checkDue();assert.equal(receipts[3].operationResult,'unknown');assert.equal(receipts[3].statusCode,null);
  assert.ok(!JSON.stringify(receipts).includes('synthetic-session-marker'));assert.ok(!JSON.stringify(receipts).includes('auth.olx.com.br'));assert.ok(!JSON.stringify(receipts).includes('actor'));
  await session.connect('actor');await session.disconnect('actor');assert.equal(receipts[4].operationResult,'closed');
  await session.connect('actor');browser.emit('disconnected');await new Promise<void>(resolve=>setImmediate(resolve));assert.equal(receipts[5].operationResult,'closed');
  await session.connect('actor');await session.disconnect('actor');assert.equal(receipts[6].operationResult,'closed');
 }finally{await session.onModuleDestroy()}
});
