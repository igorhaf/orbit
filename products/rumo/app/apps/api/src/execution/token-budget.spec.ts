import assert from 'node:assert/strict';
import {test} from 'node:test';
import {planTokenBudget,planAssistanceTokenBudget,validateTokenBudget,TokenBudgetTracker,providerUsageCounts,revisionBudgetHistory,providerCapacityFailure} from './token-budget';
const completion=(input:number,cached:number,output:number)=>({type:'turn.completed',usage:{input_tokens:input,cached_input_tokens:cached,output_tokens:output}});
test('Token budget rejects excess estimates and invalid policy',()=>{
  assert.throws(()=>planTokenBudget({max_total:99},80,20),/excede/);
  assert.throws(()=>planTokenBudget({max_attempts:0},5,5),/positivo/);
  assert.throws(()=>planTokenBudget({unknown:1},5,5),/inválida/);
});
test('stage policy only tightens global limits and remains bound to observed usage',()=>{
  const policy={max_input:80,max_total:110,stages:{analyze:{max_input:40,max_total:70},'implement-feature':{max_input:200,max_output:25}}};
  const analysis=planTokenBudget(policy,30,20,undefined,'analyze');
  assert.equal(analysis.stage,'analyze');assert.equal(analysis.limits.input,40);assert.equal(analysis.limits.total,70);
  assert.deepEqual(validateTokenBudget(analysis),analysis);
  assert.throws(()=>planTokenBudget(policy,41,20,undefined,'analyze'),/excede/);
  assert.throws(()=>planTokenBudget(policy,81,20,undefined,'implement-feature'),/excede/);
  assert.throws(()=>planTokenBudget(policy,30,26,undefined,'implement-feature'),/excede/);
  assert.throws(()=>planTokenBudget(policy,30,20),/Etapa/);
  assert.throws(()=>planTokenBudget({stages:{unknown:{max_total:50}}},10,10,undefined,'analyze'),/etapa/);
  assert.throws(()=>validateTokenBudget({...analysis,stage:'unknown'}),/Etapa/);
  const tracker=new TokenBudgetTracker(analysis);tracker.consume(completion(45,0,5));
  assert.equal(tracker.receipt().budgetStatus,'exceeded');assert.equal(tracker.receipt().plan?.stage,'analyze');
  assert.equal(planTokenBudget({},10,10).stage,undefined);
});
test('Provider usage remains unknown until measured, and accumulates distinct turns',()=>{
  const tracker=new TokenBudgetTracker(planTokenBudget({max_total:100},30,20));
  assert.equal(tracker.receipt().observed,null);assert.equal(tracker.receipt().budgetStatus,'unverified');
  tracker.consume({type:'turn.started'});tracker.consume(completion(30,10,10));
  tracker.consume({type:'turn.started'});tracker.consume(completion(45,15,20));
  assert.deepEqual(tracker.receipt().observed,{input:75,cachedInput:25,output:30,total:105});
  assert.equal(tracker.receipt().budgetStatus,'exceeded');
  tracker.consume(completion(45,15,20));assert.equal(tracker.receipt().observed?.total,105);assert.equal(tracker.receipt().status,'partial');
});
test('Incomplete or invalid usage never becomes a zero measurement',()=>{
  const tracker=new TokenBudgetTracker(null);tracker.consume({type:'turn.completed'});
  assert.equal(tracker.receipt().status,'unknown');assert.equal(tracker.receipt().observed,null);
  assert.equal(providerUsageCounts({input_tokens:1,cached_input_tokens:2,output_tokens:0}),null);
  tracker.consume({type:'turn.started'});tracker.consume(completion(1,0,0));
  assert.equal(tracker.receipt().status,'partial');assert.equal(tracker.receipt().observed?.total,1);
});


test('Revision budget accumulates provider usage and reserves the next attempt under both limits',()=>{
  const plan=planTokenBudget({},30,20);const old=new TokenBudgetTracker(plan);old.consume(completion(20,5,10));
  const history=revisionBudgetHistory([{id:'first',status:'success',plan,usage:old.receipt()}]);
  assert.deepEqual(history.priorObserved,{input:20,cachedInput:5,output:10,total:30});
  assert.equal(history.priorEstimated,50);assert.equal(history.measuredAttempts,1);
  assert.throws(()=>planTokenBudget({max_revision_total:79},30,20,history),/acumulado observado/);
  assert.throws(()=>planTokenBudget({max_revision_estimated_total:99},30,20,history),/estimado acumulado/);
  assert.throws(()=>planTokenBudget({max_attempts:1},30,20,history),/tentativas/);
  const next=new TokenBudgetTracker(planTokenBudget({max_revision_total:100,max_revision_estimated_total:100,max_attempts:2},30,20,history));
  next.consume(completion(60,10,20));const receipt=next.receipt();
  assert.equal(receipt.budgetStatus,'exceeded');assert.deepEqual(receipt.revisionObserved,{status:'observed',known:{input:80,cachedInput:15,output:30,total:110},measuredAttempts:2,attempts:2});
});
test('Unknown previous usage requires intervention for a configured actual cumulative ceiling',()=>{
  const plan=planTokenBudget({},20,10),history=revisionBudgetHistory([{id:'failed',status:'failed',plan,usage:null}]);
  assert.equal(history.priorObserved,null);assert.equal(history.measuredAttempts,0);
  assert.throws(()=>planTokenBudget({max_revision_total:100},20,10,history),/incompleto/);
  const next=new TokenBudgetTracker(planTokenBudget({max_revision_estimated_total:100},20,10,history));next.consume(completion(10,0,5));
  assert.deepEqual(next.receipt().revisionObserved,{status:'partial',known:{input:10,cachedInput:0,output:5,total:15},measuredAttempts:1,attempts:2});
});
test('Assistance reserve respects the smaller remaining cumulative budget and explicit reservations',()=>{
  const plan=planTokenBudget({},30,20),tracker=new TokenBudgetTracker(plan);
  tracker.consume(completion(25,5,15));
  const history=revisionBudgetHistory([{id:'first',status:'success',plan,usage:tracker.receipt()}]);
  const policy=JSON.stringify({max_revision_total:100,max_revision_estimated_total:90,max_attempts:2});
  const next=planAssistanceTokenBudget(30,'interactive-planning',policy,undefined,history);
  assert.equal(next.outputReserve,10);
  assert.throws(()=>planAssistanceTokenBudget(30,'interactive-planning',policy,'11',history),/estimado acumulado/);
  assert.throws(()=>planAssistanceTokenBudget(30,'interactive-planning','{"max_attempts":1}',undefined,history),/tentativas/);
});
test('Capacity failures are taken from provider error events, not model or tool text',()=>{
  assert.equal(providerCapacityFailure({type:'item.completed',item:{text:'context_length_exceeded'}}),undefined);
  assert.equal(providerCapacityFailure({type:'error',message:'rate limit exceeded'}),undefined);
  const track=new TokenBudgetTracker(null);track.consume({type:'turn.started'});track.consume({type:'turn.failed',error:{code:'context_length_exceeded'}});
  assert.equal(track.receipt().capacityFailure?.kind,'context_window_exceeded');assert.equal(track.receipt().observed,null);
  track.consume({type:'turn.started'});track.consume(completion(1,0,1));assert.equal(track.receipt().capacityFailure,undefined);
});
