import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PlanningBudget,emptyPlanningTotal,interactivePlanningHistory,planningProviderTotal,planningReference,type PlanningHistoryRow} from './planning-budget';
import {CodexIdeService} from './codex-ide.controller';

const total=(input:number,cache:number,output:number,reasoning:number,cacheWrite=0)=>({inputTokens:input,cachedInputTokens:cache,outputTokens:output,totalTokens:input+output,reasoningOutputTokens:reasoning,cacheWriteInputTokens:cacheWrite});

test('interactive budget subtracts cumulative counters, avoids duplicate events and interrupts excess once',()=>{
 const baseline=planningProviderTotal(total(100,20,30,5));assert.ok(baseline);
 const budget=new PlanningBudget('thread',200,baseline);
 budget.authorize(JSON.stringify({stages:{'interactive-planning':{max_output:10}}}));
 budget.bind('turn');assert.equal(budget.observe('stale',total(110,23,34,6)),'ignored');
 assert.equal(budget.observe('turn',total(110,23,34,6)),'observed');
 assert.equal(budget.observe('turn',total(110,23,34,6)),'ignored');
 assert.equal(budget.observe('turn',total(120,25,45,9)),'interrupt');
 assert.equal(budget.observe('turn',total(130,25,46,10)),'observed');
 assert.equal(budget.finish('turn'),true);
 assert.equal(budget.receipt().interactive?.budgetInterrupt,'requested');
 assert.equal(budget.settleInterrupt('rejected'),true);assert.equal(budget.settleInterrupt('acknowledged'),false);
 const receipt=budget.receipt();assert.equal(receipt.usage?.budgetStatus,'exceeded');assert.deepEqual(receipt.usage?.observed,{input:30,cachedInput:5,output:16,total:46});
 assert.equal(receipt.interactive?.budgetInterrupt,'rejected');assert.equal(receipt.interactive?.observedReasoningOutput,5);assert.equal(receipt.interactive?.providerTotal?.total,176);
});

test('interactive budget preserves unknown baselines, invalid counter updates and pre-dispatch rejection',()=>{
 const resumed=new PlanningBudget('resumed',200,null);resumed.authorize('{"max_output":100}');resumed.bind('turn');resumed.observe('turn',total(120,30,40,5));resumed.finish('turn');
 assert.equal(resumed.receipt().usage?.status,'unknown');assert.equal(resumed.receipt().usage?.budgetStatus,'unverified');assert.equal(resumed.terminalTotal()?.total,160);
 const reset=new PlanningBudget('reset',200,resumed.terminalTotal());reset.authorize();reset.bind('next');reset.observe('next',total(10,0,2,0));reset.finish('next');assert.equal(reset.receipt().usage?.status,'unknown');assert.equal(reset.terminalTotal(),null);
 const denied=new PlanningBudget('denied',200,emptyPlanningTotal);assert.throws(()=>denied.authorize('{"max_input":1}'),/orçamento estimado/i);assert.equal(denied.receipt().state,'rejected_before_dispatch');assert.equal(denied.receipt().usage,null);
 const late=new PlanningBudget('late',200,emptyPlanningTotal);late.authorize('{"max_output":1}');late.bind('turn');late.finish('turn');
 assert.equal(late.observe('turn',total(100,0,2,0)),'observed');assert.equal(late.receipt().interactive?.budgetInterrupt,'after_finish');assert.equal(late.receipt().usage?.budgetStatus,'exceeded');
 const disconnected=new PlanningBudget('disconnected',200,emptyPlanningTotal);disconnected.authorize();disconnected.bind('turn');disconnected.observe('turn',total(5,0,2,0));disconnected.finish();assert.equal(disconnected.receipt().usage?.status,'partial');assert.equal(disconnected.receipt().usage?.completedTurns,0);assert.equal(disconnected.terminalTotal(),null);
});


test('early cumulative usage is attributed only to the confirmed turn and retains invalid history',()=>{
 const budget=new PlanningBudget('thread',200,emptyPlanningTotal);budget.authorize('{"max_output":10}');
 assert.equal(budget.observe('previous',total(1000,0,1000,0)),'ignored');
 assert.equal(budget.observe('actual',total(20,2,6,1)),'ignored');
 assert.equal(budget.observe('actual',total(24,3,14,2)),'ignored');
 assert.equal(budget.receipt().usage?.observed,null);
 assert.equal(budget.bind('actual'),true);assert.equal(budget.consumeEarlyTotals(),'interrupt');
 assert.equal(budget.consumeEarlyTotals(),'ignored');budget.finish('actual');
 assert.equal(budget.receipt().usage?.observed?.total,38);
 const invalid=new PlanningBudget('thread',200,emptyPlanningTotal);invalid.authorize();
 invalid.observe('actual',total(20,2,6,1));invalid.observe('actual',total(10,1,3,0));invalid.bind('actual');invalid.consumeEarlyTotals();invalid.finish('actual');
 assert.equal(invalid.receipt().usage?.status,'partial');assert.equal(invalid.terminalTotal(),null);
});

test('interactive history counts unique admitted attempts and legacy turns without manufacturing measurements',()=>{
 const thread='thread',turn='recorded';
 const first=new PlanningBudget(thread,30,emptyPlanningTotal);first.authorize(undefined,'20');first.bind(turn);first.observe(turn,total(25,5,15,2));first.finish(turn);
 const receipt=first.receipt();
 const row:PlanningHistoryRow={id:'first',status:'success',plan:receipt.usage?.plan,usage:receipt.usage,turnReference:planningReference(turn),total:first.terminalTotal()};
 const history=interactivePlanningHistory([row],[turn,turn],first.terminalTotal());
 assert.equal(history.attempts,1);assert.equal(history.priorObserved?.total,40);assert.equal(history.priorEstimated,50);
 const next=new PlanningBudget(thread,30,first.terminalTotal(),history);next.authorize('{"max_revision_total":100,"max_revision_estimated_total":90}');next.bind('next');
 assert.equal(next.receipt().outputReserve,10);assert.equal(next.observe('next',total(70,8,35,4)),'interrupt');
 assert.equal(next.receipt().usage?.revisionObserved?.known?.total,105);
 const unknown=interactivePlanningHistory([row],[turn,'legacy'],first.terminalTotal());
 assert.equal(unknown.attempts,2);assert.equal(unknown.measuredAttempts,1);
 assert.throws(()=>new PlanningBudget(thread,30,first.terminalTotal(),unknown).authorize('{"max_revision_total":1000}'),/incompleto/);
 assert.throws(()=>new PlanningBudget(thread,30,null,history).authorize('{"max_revision_total":1000}'),/Baseline/);
 assert.throws(()=>interactivePlanningHistory([row,{...row,id:'duplicate'}],[turn],first.terminalTotal()),/duplicado/);
 assert.equal(interactivePlanningHistory([],[],null).measuredAttempts,0);
});

test('Forge interactive gateway persists the budget receipt and performs a single interrupt when measured use exceeds the limit',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'orbit-interactive-budget-'));const previous=process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET,previousReserve=process.env.ORBIT_AI_ASSISTANCE_OUTPUT_RESERVE;
 const writes:unknown[][]=[],calls:string[]=[];
 const resourceWrites:unknown[][]=[];
 let failWrite=false;
 const db={query:async(sql:string,params:unknown[])=>{
  if(sql.startsWith('SELECT')){
   assert.deepEqual(params,['actor','project',planningReference('fixture-thread')]);
   const latest=new Map(writes.map(row=>[row[0],row]));
   return [...latest.values()].flatMap(row=>{
    const receipt=JSON.parse(String(row[12]));
    return receipt.state==='rejected_before_dispatch'?[]:[{id:row[0],status:row[6],plan:receipt.usage?.plan,usage:receipt.usage,turnReference:receipt.interactive.turnReference,total:receipt.interactive.providerTotal}];
   });
  }
  if(failWrite)throw new Error('fixture database unavailable');
  if(sql.startsWith('INSERT INTO provider_process_observations')){resourceWrites.push(params);return []}
  writes.push(params);return [];
 }};
 const service=new CodexIdeService(...([db,{},{isEnabled:()=>true},{get:async()=>({id:'project',root:directory})},{},{}] as unknown as ConstructorParameters<typeof CodexIdeService>));
 const internal=service as unknown as {owner:()=>Promise<unknown>;connection:()=>Promise<unknown>;load:()=>Promise<void>;turn:(user:string,id:string,text:string)=>Promise<void>;recordEvent:(c:unknown,event:unknown)=>void};
 const thread='fixture-thread',turn='fixture-turn';
 let resourceWindow=false,terminalBeforeAck=false,malformedAck=false,closed=0;
 const resourceConfirmed:boolean[]=[];
 const c={rpc:{beginResourceWindow:()=>{resourceWindow=true},endResourceWindow:(_thread:string,confirmed:boolean)=>{if(!resourceWindow)return undefined;resourceWindow=false;resourceConfirmed.push(confirmed);return {durationMs:30,resources:{source:'linux-process-interval',measurementStatus:'observed',userCpuMs:20,systemCpuMs:10,rssBoundaryMaxKiB:1000,readKiB:0,writeKiB:null}}},call:async(method:string)=>{calls.push(method);if(method==='turn/start'){
   if(malformedAck)return {};
   internal.recordEvent(c,{method:'thread/tokenUsage/updated',params:{threadId:thread,turnId:turn,tokenUsage:{total:total(40,5,15,2)}}});
   if(!terminalBeforeAck)internal.recordEvent(c,{method:'turn/started',params:{threadId:thread,turn:{id:turn,status:'inProgress'}}});
   internal.recordEvent(c,{method:'thread/tokenUsage/updated',params:{threadId:thread,turnId:turn,tokenUsage:{total:total(40,5,15,2)}}});
   internal.recordEvent(c,{method:'turn/completed',params:{threadId:thread,turn:{id:turn,status:terminalBeforeAck?'completed':'interrupted'}}});
   if(terminalBeforeAck)internal.recordEvent(c,{method:'turn/started',params:{threadId:thread,turn:{id:turn,status:'inProgress'}}});
   return {turn:{id:turn,status:'inProgress'}};}return {};},close:()=>{closed++;}},sequence:0,loaded:new Set([thread]),active:new Map(),starting:new Set(),touched:Date.now(),partials:new Map(),history:new Map(),home:directory,writes:Promise.resolve(),planning:new Map(),newThreads:new Set([thread])};
 internal.owner=async()=>({id:thread,projectId:'project'});internal.connection=async()=>c;internal.load=async()=>{};
 try{
  delete process.env.ORBIT_AI_ASSISTANCE_OUTPUT_RESERVE;process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET='{"max_input":1}';
  await assert.rejects(()=>internal.turn('actor',thread,'Planeje a próxima etapa.'),/orçamento estimado/i);assert.deepEqual(calls,[]);
  process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET='{"max_output":10}';
  failWrite=true;
  await assert.rejects(()=>internal.turn('actor',thread,'Planeje a próxima etapa.'),/registrar o orçamento/);assert.deepEqual(calls,[]);
  failWrite=false;
  await internal.turn('actor',thread,'Planeje a próxima etapa.');await new Promise(resolve=>setImmediate(resolve));await c.writes;
  assert.deepEqual(calls,['turn/start','turn/interrupt']);
  assert.equal(resourceWrites.length,1);assert.equal(resourceWrites[0][0],writes.at(-1)?.[0]);assert.equal(resourceWrites[0][1],'interactive');assert.equal(resourceWrites[0][11],'interrupted');assert.equal(JSON.parse(String(resourceWrites[0][13])).userCpuMs,20);
  const records=writes.map(row=>JSON.parse(String(row[12])));assert.equal(records[0].state,'rejected_before_dispatch');assert.equal(records.at(-1).usage.budgetStatus,'exceeded');assert.equal(records.at(-1).interactive.budgetInterrupt,'acknowledged');
  assert.equal(records.at(-1).usage.observed.total,55);assert.equal(writes.at(-1)?.[6],'error');assert.equal(writes.at(-1)?.[7],null);
  process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET='{"max_attempts":1}';
  await assert.rejects(()=>internal.turn('actor',thread,'Planeje outra etapa.'),/tentativas/);
  assert.deepEqual(calls,['turn/start','turn/interrupt']);
  terminalBeforeAck=true;calls.length=0;writes.length=0;resourceWrites.length=0;
  c.history.clear();c.active.clear();c.planning.clear();c.newThreads.add(thread);
  process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET='{"max_output":10}';
  await internal.turn('actor',thread,'Planeje a próxima etapa.');await c.writes;
  assert.deepEqual(calls,['turn/start']);assert.equal(c.active.has(thread),false);
  const terminal=JSON.parse(String(writes.at(-1)?.[12]));
  assert.equal(terminal.usage.status,'observed');assert.equal(terminal.usage.budgetStatus,'exceeded');assert.equal(terminal.interactive.budgetInterrupt,'after_finish');
  assert.equal(resourceConfirmed.at(-1),false);
  malformedAck=true;terminalBeforeAck=false;calls.length=0;writes.length=0;resourceWrites.length=0;
  c.history.clear();c.active.clear();c.planning.clear();c.newThreads.add(thread);
  await assert.rejects(()=>internal.turn('actor',thread,'Planeje outra etapa.'),/Confirmação de turno Codex inválida/);
  await c.writes;
  assert.equal(closed,1);assert.equal(resourceWindow,false);assert.equal(resourceConfirmed.at(-1),false);
  assert.equal(resourceWrites.length,1);assert.equal(resourceWrites[0][11],'failed');
  assert.equal(resourceWrites[0][0],writes.at(-1)?.[0]);assert.equal(writes.at(-1)?.[6],'error');
  assert.equal(JSON.parse(String(writes.at(-1)?.[12])).state,'finished');
 }finally{await service.onModuleDestroy();if(previous===undefined)delete process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET;else process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET=previous;if(previousReserve===undefined)delete process.env.ORBIT_AI_ASSISTANCE_OUTPUT_RESERVE;else process.env.ORBIT_AI_ASSISTANCE_OUTPUT_RESERVE=previousReserve;await rm(directory,{recursive:true,force:true});}
});
