import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {digest} from './ucs-contract.mjs';
import {routingLaboratory,scope,task,fixed,difference,contextBlock} from './mpr-laboratory.mjs';
import {providerRouter} from './mpr.mjs';
import {effectivePolicy} from './mpr-policy.mjs';

const localGate={
  attach:async({prior})=>({attempt:(prior?.attempt??0)+1,until:Date.now()+600000}),
  confirm:async()=>true,resume:async()=>true
};
const setup=(t,options={})=>routingLaboratory(t,{checkpoint:localGate,...options});
const route=(lab,change={})=>{
  const view=lab.router.preview({...task,...change});
  return {selected:view.selected?.key??null,view,reason:key=>view.rows.find(row=>row.key===key)?.reason};
};
const fresh=id=>({...task,executionId:id});

test('T23/T26 - two offers per provider, selector priorities, deterministic ties and comparable feedback',async t=>{
  const lab=await setup(t);
  const {router,bindings,layers,calls}=lab;
  const global=layers[0];
  const choices=[];
  for(const selector of [1,50,100]){
    global.selector=selector;
    const plan=route(lab);
    choices.push(plan.selected);
    assert.deepEqual(plan.view,route(lab).view);
    assert.equal(plan.view.rows.length,4);
    assert.ok(plan.view.rows.every(row=>row.metrics.uncertain===true));
  }
  assert.deepEqual(choices,['basic','strong','expert']);
  bindings.reverse();
  assert.equal(route(lab).selected,'expert');
  global.mode='codex';
  assert.equal(route(lab).selected,'strong');
  global.mode='claude';
  assert.equal(route(lab).selected,'expert');
  global.mode='manual';
  global.manual='paid';
  assert.equal(route(lab).selected,'paid');
  global.mode='preferred';
  global.preferred='basic';
  assert.equal(route(lab).selected,'basic');
  global.mode='auto';
  const run=await router.run(task);
  assert.equal(run.status,'validated');
  assert.equal(calls.length,1);
  assert.equal(calls[0].id,'third');
  const history=router.explain(task);
  assert.ok(history.findIndex(event=>event.kind==='dispatch')<history.findIndex(event=>event.kind==='request'));
  assert.doesNotMatch(JSON.stringify(history),/Keep the required|Optional difference|session_id|synthetic-secret/);
  assert.equal((await router.run(task)).status,'already-validated');
  const learned=route(lab,fresh('other')).view.rows.find(item=>item.key==='expert');
  assert.equal(learned.stats.attempts,1);
  assert.equal(learned.stats.successes,1);
  global.mode='codex';
  assert.equal(route(lab,fresh('other')).selected,'strong');
  global.mode='auto';
  assert.equal(route(lab,fresh('other')).view.selected.stats.attempts,1);
  assert.equal(route(lab,{...fresh('other'),kind:'other'}).view.selected.stats.attempts,0);
  assert.equal(calls.length,1);
  t.diagnostic(JSON.stringify({selectors:choices,attempts:calls.length,learning:learned.stats.attempts}));
});

test('T25/T26/T28 - effort, capability, manual, hierarchy and account gates precede ranking',async t=>{
  const {host,layers,router,registry,bindings,calls,reads,manager}=await setup(t);
  const top=layers[0];
  for(const selector of [0,101,5.5,'33',null]){
    assert.throws(()=>effectivePolicy(scope,task,[{...top,selector}]));
  }
  layers.push({level:'project',id:scope.projectId,version:'a',selector:95,minimumTier:2,paid:[],money:10000000});
  layers.push({level:'board',id:task.boardId,version:'b',selector:75,minimumTier:1});
  layers.push({level:'task',id:task.taskId,version:'c',selector:1,paid:['paid']});
  const view=router.preview(task);
  assert.equal(view.policy.selector,1);
  assert.equal(view.policy.sources.selector,'task');
  assert.deepEqual(view.policy.paid,[]);
  assert.equal(view.policy.money,top.money);
  assert.equal(view.rows.find(r=>r.key==='paid').reason,'paid-denied');
  assert.notEqual(view.selected?.key,'basic');
  layers.at(-1).id='other';
  assert.throws(()=>router.preview(task));
  layers.length=1;
  top.mode='manual';top.manual='strong';
  bindings[1].effort='high';
  assert.equal(router.preview(task).selected,null);
  bindings[1].effort='native';
  assert.equal(router.preview({...task,requires:['tools']}).selected,null);
  assert.equal(router.preview({...task,output:500}).selected,null);
  top.manual='paid';
  const original=bindings[3].connectionVersion;
  bindings[3].connectionVersion++;
  assert.equal(router.preview(task).selected,null);
  bindings[3].connectionVersion=original;
  top.money=1;
  assert.equal(router.preview(task).selected,null);
  top.money=9000000;
  top.currency='BRL';
  assert.equal(router.preview(task).selected,null);
  top.currency='USD';
  const wrapped=providerRouter({...host,registry:{list(...args){
    const view=registry.list(...args);
    for(const item of view.models){item.table=null;item.estimate.amount=null;}
    return view;
  }}});
  assert.equal(wrapped.preview(task).rows.find(r=>r.key==='paid').reason,'unknown-cost');
  top.paid=[];
  assert.equal((await router.run(task)).status,'paused');
  assert.equal(calls.length+reads.length,0);
  assert.equal(manager.profile('operator','other').available,'operational');
});

test('T23/T27 - temporary failure uses a verified intra-provider alternative first',async t=>{
  const lab=await setup(t);
  lab.layers[0].mode='codex';
  lab.layers[0].selector=1;
  lab.bindings[1].quota=10;
  lab.state.failures.set('first','rate-limited');
  const result=await lab.router.run(task);
  assert.equal(result.status,'validated');
  assert.deepEqual(lab.calls.map(item=>item.id),['first','second']);
  const events=lab.router.explain(task);
  assert.ok(events.find(e=>e.kind==='outcome').data.openUntil>events[0].at);
  assert.equal(events.filter(e=>e.kind==='dispatch').length,2);
  assert.ok(lab.calls[0].text.includes(fixed));
  assert.equal(lab.calls[1].text,fixed);
  assert.equal(route(lab,fresh('new')).reason('basic'),'circuit-open');
  t.diagnostic('codex first → second, one verified principal and two distinct attempts');
});

test('T23/T28 - no provider, disabled AI, deterministic verification and scoped cache',async t=>{
  const receipt=digest('known');
  const lab=await setup(t,{additional:{resolveLocal:async()=>({receipt,expires:Date.now()+10000}),
    verifyCache:()=>true,validate:async()=>({passed:true,evidence:digest('test')})}});
  lab.layers[0].mode='off';
  assert.equal((await lab.router.run(task)).origin,'deterministic');
  assert.equal(lab.calls.length,0);
  const disabled=providerRouter({...lab.host,resolveLocal:null});
  assert.equal((await disabled.run(fresh('pending'))).origin,'verified-cache');
  assert.equal((await disabled.run({...fresh('next'),revision:2})).status,'paused');
  lab.layers[0].mode='auto';
  lab.layers[0].allow=[];
  assert.equal(disabled.preview(fresh('no-auth')).selected,null);
  assert.equal(lab.calls.length+lab.reads.length,0);
  await assert.rejects(()=>disabled.run({...task,dataClass:'restricted'}),/policy-changed/);
  assert.equal(lab.calls.length,0);
});

test('T23/T25 - use native billing only with a measured host limit, valid effort and matching tariff',async t=>{
  const lab=await setup(t,{verifiedEfforts:['high']});
  const [basic,strong,expert,paid]=lab.bindings;
  const top=lab.layers[0];
  Object.assign(top,{mode:'manual',manual:strong.key});
  strong.effort='high';
  assert.equal(route(lab).selected,strong.key);
  assert.equal((await lab.router.run(task)).status,'validated');
  assert.ok(lab.calls[0].args.some(arg=>arg.includes('model_reasoning_effort')&&arg.includes('high')));
  top.manual=expert.key;
  expert.effort='high';
  assert.equal((await lab.router.run(fresh('claude-effort'))).status,'validated');
  assert.ok(lab.calls[1].args.includes('--effort'));
  top.manual=basic.key;
  basic.nativeCeiling=null;
  assert.equal(route(lab,fresh('unbounded')).selected,null);
  top.manual=paid.key;
  const choice=route(lab,fresh('api')).view.selected;
  assert.ok(choice.micros>0);
  assert.ok(choice.estimate>0);
  assert.equal(choice.currency,'USD');
  assert.equal((await lab.router.run(fresh('api'))).status,'validated');
  assert.equal(lab.calls.length,3);
  const log=lab.router.explain(fresh('api'));
  assert.equal(log.find(row=>row.kind==='outcome').data.usage.inputTokens,14);
  assert.equal(log.find(row=>row.kind==='outcome').data.accounting,'measured');
});

test('T26 - attempt, token, time, validation and shared caps resist preference overrides',async t=>{
  const lab=await setup(t);
  const top=lab.layers[0];
  const original=structuredClone(top);
  top.selector=100;
  for(const patch of [{input:1},{output:10},{tokens:150},{context:5},{elapsedMs:3999},
    {validationMs:0},{attempts:0},{minimumTier:8},{minimumQuality:100}]){
    Object.assign(top,original,patch);
    assert.equal(route(lab).selected,null,JSON.stringify(patch));
  }
  Object.assign(top,original,{attempts:1,retries:0,mode:'manual',manual:'basic'});
  lab.state.failures.set('first','timeout');
  assert.equal((await lab.router.run(task)).status,'paused');
  assert.equal(lab.calls.length,1);
  const other=await setup(t,{additional:{sharedLimits:{project:{period:'dec',attempts:1,tokens:500,micros:0}}}});
  other.layers[0].mode='codex';
  assert.equal((await other.router.run(task)).status,'validated');
  assert.equal(route(other,fresh('next')).selected,null);
  assert.equal(other.calls.length,1);
});

test('T27 - reserve retries separately, reject invalid replies, correct locally and escalate only on evidence',async t=>{
  let repaired=0;
  const levels=[];
  const lab=await setup(t,{additional:{repair:async()=>{repaired++;return null;},
    validate:async({level})=>{
      levels.push(level);
      return {passed:levels.length>=3,evidence:digest(['checks',levels.length])};
    }}});
  lab.layers[0].allow=['basic','strong','expert'];
  lab.bindings[1].quota=12;lab.bindings[2].quota=5;
  lab.layers[0].selector=1;
  const result=await lab.router.run(task);
  assert.equal(result.status,'validated');
  assert.deepEqual(lab.calls.map(item=>item.id),['first','first','second']);
  assert.deepEqual(levels,[3,3,3]);
  assert.equal(repaired,2);
  assert.equal(lab.calls[1].text,fixed);
  const journal=lab.router.explain(task);
  assert.deepEqual(journal.filter(e=>e.kind==='dispatch').map(e=>e.data.stage),['initial','correction','resume']);
  assert.equal(journal.filter(e=>e.kind==='outcome'&&e.data.code==='validation-failed').length,2);
  const denied=await setup(t);
  denied.layers[0].retryTokens=1;
  denied.state.failures.set('second','rate-limited');
  assert.equal((await denied.router.run(task)).status,'paused');
  assert.equal(denied.calls.length,1);
  const fixedLocally=await setup(t,{additional:{
    repair:async()=>({receipt:digest('fixed')}),
    validate:async({origin})=>({passed:origin==='deterministic',evidence:digest('test')})}});
  assert.equal((await fixedLocally.router.run(task)).origin,'deterministic');
  assert.equal(fixedLocally.calls.length,1);
});

test('T27/T28 - unapproved account or provider transfer, quota and hard cooldown',async t=>{
  const lab=await setup(t);
  const top=lab.layers[0];
  top.transfer=[];
  top.mode='preferred';top.preferred='strong';
  top.paid=[];
  lab.state.failures.set('second','rate-limited');
  const result=await lab.router.run(task);
  assert.equal(result.status,'paused');
  assert.equal(lab.calls.length,1);
  assert.ok(result.summary.rows.some(row=>row.reason==='transfer-denied'));
  assert.ok(result.summary.rows.some(row=>row.reason==='paid-denied'));
  assert.ok(lab.calls.every(call=>call.id!=='other'));
  const metered=await setup(t);
  metered.layers[0].mode='manual';metered.layers[0].manual='strong';
  metered.bindings[1].quota=1;
  assert.equal((await metered.router.run(task)).status,'validated');
  assert.equal(route(metered,fresh('next')).reason('strong'),'quota-exhausted');
  assert.equal((await metered.router.run(fresh('next'))).status,'paused');
  assert.equal(metered.calls.length,1);
});

test('T27/T28 - provider fallback needs fresh evidence, G16 reconciliation and a renewed transfer grant',async t=>{
  let grant=false;
  const lab=await setup(t,{allow:({operation})=>operation!=='transfer'||grant});
  lab.layers[0].allow=['strong','expert'];
  lab.layers[0].mode='preferred';lab.layers[0].preferred='strong';
  lab.state.failures.set('second','rate-limited');
  const blocked=await lab.router.run(task);
  assert.equal(blocked.reason,'transfer-denied');
  assert.equal(lab.calls.length,1);
  grant=true;
  assert.equal((await lab.router.run(task)).status,'paused');
  const partial=await setup(t,{checkpoint:{...localGate,confirm:async()=>{throw Error('unconfirmed');},
    resume:async()=>{throw Error('review-needed');}}});
  partial.state.failures.set('second','rate-limited');
  await assert.rejects(partial.router.run(task),/unconfirmed/);
  await assert.rejects(partial.router.run(task),/review-needed/);
  assert.equal(partial.calls.length,1);
  assert.equal(partial.router.explain(task).filter(row=>row.kind==='dispatch').length,1);
});

test('T28 - denied purpose, ACL, stale project, unknown price and local-only trust fail before dispatch',async t=>{
  const lab=await setup(t,{allow:({operation})=>operation!=='route'});
  assert.equal((await lab.router.run(task)).status,'paused');
  assert.equal(lab.calls.length+lab.reads.length,0);
  assert.equal(lab.contexts.length,0);
  const protectedHost=providerRouter({...lab.host,authorize:()=>false});
  assert.throws(()=>protectedHost.explain(task),/denied/);
  assert.throws(()=>protectedHost.preview(task),/denied/);
  const other=providerRouter({...lab.host,scope:{...scope,projectId:'other-project'},authorize:()=>true});
  assert.equal(other.preview(task).selected,null);
  assert.equal(lab.calls.length+lab.reads.length,0);
  const changed=providerRouter({...lab.host,authorize:()=>true,readContext:()=>[contextBlock('private','unrelated')]});
  assert.throws(()=>changed.preview(fresh('context')),/context-integrity/);
  assert.equal(lab.reads.length,0);
});

test('T23/T27 - metadata-only replay never sends twice on a torn write or two workers',async t=>{
  let started,complete;
  const waiting=new Promise(resolve=>{started=resolve;});
  const release=new Promise(resolve=>{complete=resolve;});
  const lab=await setup(t);
  lab.state.onCall=async()=>{started();await release;};
  const first=lab.router.run(task);
  await waiting;
  const resumed=providerRouter(lab.host);
  try{
    assert.equal((await resumed.run(task)).status,'paused');
  }finally{complete();}
  await assert.rejects(first,/stale-attempt/);
  assert.equal(lab.calls.length,1);
  assert.equal((await resumed.run(task)).status,'paused');
  assert.equal(lab.calls.length,1);
});

test('T26 - scoped verified replay, cached results are denied when revision, ACL or validation changes',async t=>{
  const receipt=digest('verified-result');
  let rechecks=0;
  const lab=await setup(t,{additional:{resolveLocal:async()=>({receipt,expires:Date.now()+5000}),
    verifyCache:()=>{rechecks++;return true;},validate:async()=>({passed:true,evidence:digest('checks')})}});
  assert.equal((await lab.router.run(task)).origin,'deterministic');
  assert.equal((await lab.router.run(fresh('cached'))).origin,'verified-cache');
  const isolated=providerRouter({...lab.host,resolveLocal:null});
  lab.layers[0].mode='off';
  for(const diff of [{revision:2},{acl:digest('changed')},{criteriaHash:digest('criteria-v2')},{validation:3}]){
    assert.equal((await isolated.run({...fresh(randomUUID()),...diff})).status,'paused');
  }
  assert.equal(rechecks,1);
  assert.equal(lab.calls.length+lab.reads.length,0);
});

test('T23/T26/T28 - exact provider fences, manual overrides and disabled policy never widen permissions',async t=>{
  const lab=await setup(t);
  const {layers,bindings,router,calls}=lab;
  const global=layers[0];
  global.mode='off';
  layers.push({level:'task',id:task.taskId,version:'v2',mode:'auto',selector:100});
  assert.equal(router.preview(task).selected,null);
  global.mode='codex';
  assert.equal(router.preview(task).selected.key,'strong');
  assert.equal(router.preview(task).rows.find(r=>r.key==='paid').reason,'provider-only');
  global.mode='manual';global.manual='expert';
  assert.equal(router.preview(task).selected.key,'expert');
  layers[1].mode='codex';
  assert.equal(router.preview(task).selected,null);
  global.mode='auto';
  layers[1].mode='preferred';layers[1].preferred='strong';layers[1].fallback=true;
  bindings[1].fit=.10;
  global.fallback=false;
  const noFallback=router.preview(task);
  assert.equal(noFallback.policy.fallback,false);
  assert.equal(noFallback.selected,null);
  assert.equal(calls.length,0);
});

test('T25/T28 - price revision and live rights are rechecked after reservation before the vault',async t=>{
  let change;
  const lab=await setup(t,{checkpoint:{...localGate,attach:async input=>{
    change();return localGate.attach(input);
  }}});
  const policy=lab.layers[0];
  policy.mode='manual';policy.manual='paid';
  change=()=>lab.state.reviews.get('other')({
    table:{currency:'USD',lines:[{type:'input',unit:'token',per:1000,amount:9},
      {type:'output',unit:'token',per:1000,amount:11}]}});
  const result=await lab.router.run(task);
  assert.equal(result.status,'paused');
  assert.equal(lab.calls.length+lab.reads.length,0);
  assert.equal(lab.router.explain(task).find(e=>e.kind==='outcome').data.code,'binding-changed');
  const revoked=await setup(t,{allow:({operation})=>operation!=='commit-send'});
  assert.equal((await revoked.router.run(task)).status,'paused');
  assert.equal(revoked.calls.length+revoked.reads.length,0);
  assert.equal(revoked.router.explain(task).filter(e=>e.kind==='dispatch').length,1);
});

test('T27 - a real transport deadline aborts the simulated port, with no late text or second dispatch',async t=>{
  const lab=await setup(t);
  lab.layers[0].mode='manual';lab.layers[0].manual='strong';
  lab.bindings[1].timeoutMs=15;
  let ended=false;
  lab.state.onCall=async()=>{await new Promise(r=>setTimeout(r,65));ended=true;};
  const response=await lab.router.run(task);
  assert.equal(response.status,'paused');
  assert.equal(response.text,undefined);
  assert.equal(lab.calls.length,1);
  assert.equal(lab.router.explain(task).find(event=>event.kind==='outcome').data.code,'timeout');
  await new Promise(r=>setTimeout(r,80));
  assert.equal(ended,true);
  assert.equal(lab.calls.length,1);
});

test('T26/T28 - selector explanation, no access, unknown price and audited delivery in operator console',async t=>{
  const {renderPlan,renderTrail}=await import('./mpr-console.mjs');
  const lab=await setup(t);
  const top=lab.layers[0];
  top.selector=100;
  lab.state.reviews.get('other')({table:{currency:'USD',lines:[
    {type:'input',unit:'token',per:100,amount:3}]}});
  const screen=renderPlan(lab.router.preview(task));
  assert.match(screen,/100/);
  assert.match(screen,/custo desconhecido/i);
  assert.match(screen,/monetário desconhecido/i);
  assert.match(screen,/incerta/i);
  assert.match(screen,/expert/);
  await lab.router.run(task);
  const output=renderTrail(lab.router.explain(task));
  assert.match(output,/accepted/);
  assert.doesNotMatch(output,/Keep the required|session|fixture-only-marker/);
  top.mode='off';
  assert.match(renderPlan(lab.router.preview(fresh('offline'))),/desativada/i);
  assert.equal(lab.calls.length,1);
});

test('T27 - host policy recheck prevents raw sessions, missing evidence and configuration swaps',async t=>{
  const lab=await setup(t,{additional:{readContext:({stage})=>stage==='initial'?
    [contextBlock('rule',fixed),contextBlock('private','not in the approved difference',false)].map(block=>
      block.key==='rule'?block:{...block,diff:false}):[contextBlock('wrong',difference,false)]}});
  lab.layers[0].mode='preferred';lab.layers[0].preferred='strong';
  lab.state.failures.set('second','rate-limited');
  const result=await lab.router.run(task);
  assert.equal(result.status,'paused');
  assert.equal(lab.calls[0].text,fixed);
  assert.equal(lab.calls.length,1);
  assert.ok(result.summary.rows.some(r=>r.reason==='mandatory-context'));
  assert.doesNotMatch(JSON.stringify(lab.router.explain(task)),/not in the approved difference/);
});
