import test from 'node:test';
import assert from 'node:assert/strict';
import {digest} from './ucs-contract.mjs';
import {performanceRegistry} from './epr.mjs';
import {performanceLaboratory,fixtureAuthority,independent,laboratoryWork} from './epr-laboratory.mjs';
import {measure} from './epr-summary.mjs';

function paid(lab){
  lab.layers[0].mode='manual';
  lab.layers[0].manual='paid';
  lab.pin('other','pinned-v1');
}
const period=()=>({from:Date.now()-60000,to:Date.now()});
function statement(item,channel,value,actor='reviewer'){
  return {channel,value,actor,expected:item.revision,at:Date.now(),source:'fixture',
    evidence:digest([item.run.tail,channel,value,actor,item.revision])};
}

test('T29 - journal, price snapshot, late settlement, repeat-safe reopening and dimensions',async t=>{
  const lab=await performanceLaboratory(t);
  paid(lab);
  const {job,detail,receipt}=await lab.observe();
  const a=detail.run.attempts[0];
  assert.equal(lab.epr.ingest(job),receipt);
  assert.throws(()=>lab.epr.ingest({...job,taskId:'foreign'}),/changed-execution/);
  assert.equal(a.usage.input,14);
  assert.equal(a.usage.output,4);
  assert.equal(a.usage.cache,0);
  assert.equal(a.usage.source,'acm-meter');
  assert.equal(a.economic.calculated.amount,.022);
  assert.equal(a.economic.actual,null);
  assert.equal(a.economic.estimated.amount,.323);
  assert.equal(a.actualEffort,null);
  assert.equal(detail.quality.verified,null);
  assert.equal(a.model.version,'pinned-v1');
  assert.ok(a.timing.inference>=0&&a.agentReceipt);
  assert.throws(()=>lab.epr.reconcile(job.executionId,receipt),/no-new-receipt/);
  lab.registry.settle('operator','other',a.decision,{actual:{currency:'USD',amount:.03,receipt:'bill-1'}});
  const revision=lab.epr.reconcile(job.executionId,receipt);
  assert.equal(lab.epr.reconcile(job.executionId,revision),revision);
  const reopened=performanceRegistry(lab.authority);
  assert.equal(reopened.read(job.executionId).receipt,receipt);
  for(const by of ['card','agent','layer','project','execution']){
    const {registrations,rows}=reopened.report({...period(),by});
    assert.equal(registrations,1);
    assert.equal(rows[0].key,detail.run.work[by]);
    assert.equal(rows[0].money.calculated.groups[0].total,.022);
    assert.equal(rows[0].money.observedOrCalculated.groups[0].total,.03);
    assert.equal(rows[0].tokens.total.total,18);
  }
  assert.throws(()=>reopened.report({...period(),by:'prompt'}),/invalid-dimension/);
  assert.throws(()=>reopened.report({from:0,to:Date.now()}),/invalid-period/);
  const next=await lab.observe();
  lab.registry.settle('operator','other',next.detail.run.attempts[0].decision,{actual:{currency:'USD',amount:.03,receipt:'bill-1'}});
  assert.throws(()=>reopened.reconcile(next.job.executionId,next.receipt),/duplicate-attribution/);
  assert.equal(reopened.read(next.job.executionId).revision,next.receipt);
});

test('T29 - subscription, failed handoff and absent counters stay separate from measured zero',async t=>{
  const lab=await performanceLaboratory(t);
  Object.assign(lab.layers[0],{mode:'preferred',preferred:'strong',fallback:true});
  lab.state.failures.set('second','rate-limited');
  const {job,detail,receipt}=await lab.observe();
  const [failure,recovery]=detail.run.attempts;
  assert.equal(failure.outcome.failure,'rate-limited');
  assert.equal(failure.usage.input,null);
  assert.equal(recovery.retry,true);
  assert.ok(recovery.handoff);
  assert.equal(detail.quality.verifiedRecovery,true);
  assert.throws(()=>lab.assess(job,independent(true)),/mixed-configuration/);
  lab.registry.settle('operator',recovery.model.connection,recovery.decision,{quota:{unit:'request',used:1,receipt:'quota-1'}});
  lab.epr.reconcile(job.executionId,receipt);
  const {rows}=lab.epr.report(period());
  assert.equal(rows.quota.groups[0].total,1);
  assert.equal(rows.quota.missing,1);
  assert.equal(rows.tokens.input.total,null);
  assert.equal(rows.tokens.input.subtotal,15);
  assert.equal(rows.money.observedOrCalculated.missing,2);
  assert.equal(rows.money.estimated.groups.length,0);
  assert.equal(rows.retries,1);
  assert.equal(rows.transfers,1);
  assert.equal(rows.failures['rate-limited'],1);
  assert.equal(measure([0]).total,0);
  assert.equal(measure([]).total,null);
});

test('T29 - authorization, evidence, independent decisions, corrections and withdrawal',async t=>{
  let hidden=false;
  const lab=await performanceLaboratory(t,{authorize:({operation})=>operation!=='inspect'||!hidden,
    verify:request=>request.operation==='attest'?request.actor!=='untrusted':fixtureAuthority(request)});
  paid(lab);
  const {job,detail}=await lab.observe();
  const submit=fact=>lab.epr.attest(job.executionId,fact);
  assert.throws(()=>submit(statement(detail,'independent',true,'author')),/self-approval/);
  assert.throws(()=>submit(statement(detail,'independent',true,'actor')),/self-approval/);
  assert.throws(()=>submit(statement(detail,'tests',true,'untrusted')),/evidence-required/);
  assert.throws(()=>submit(statement(detail,'satisfaction',7)),/invalid-opinion/);
  const review=statement(detail,'tests',true);
  submit(review);
  assert.throws(()=>submit(review),/stale-review/);
  const next=await lab.observe();
  assert.throws(()=>lab.epr.attest(next.job.executionId,{...review,expected:next.detail.revision,at:Date.now()}),/duplicate-attribution/);
  lab.assess(job,{...independent(true),acceptance:false,satisfaction:2,business:false,rework:3,intervention:true});
  const prior=lab.epr.read(job.executionId);
  assert.equal(prior.quality.verified,true);
  assert.equal(prior.quality.business,false);
  assert.equal(prior.quality.accepted,false);
  assert.equal(prior.quality.satisfaction,2);
  assert.equal(prior.quality.rework,3);
  assert.equal(prior.history[0].version,1);
  assert.equal(prior.reviews.tests.version,2);
  assert.equal(prior.run.attempts[0].actualEffort,'native');
  submit(statement(prior,'regression',true));
  const current=lab.epr.read(job.executionId);
  assert.equal(current.quality.verified,false);
  hidden=true;
  assert.equal(lab.epr.report(period()).registrations,0);
  assert.throws(()=>lab.epr.read(job.executionId),/epr-forbidden/);
  hidden=false;
  submit(statement(current,'void',true));
  assert.equal(lab.epr.report(period()).registrations,1);
  assert.throws(()=>lab.epr.read(job.executionId),/epr-forbidden/);
  assert.throws(()=>performanceRegistry({...lab.authority,source:'operational'}),/operational-proof-required/);
  const other=performanceRegistry({...lab.authority,scope:{...lab.host.scope,actorId:'visitor'}});
  assert.equal(other.report(period()).registrations,0);
  lab.db.prepare("UPDATE epr_runs SET body='{}' WHERE id=?").run(next.job.executionId);
  assert.throws(()=>lab.epr.read(next.job.executionId),/corrupt-record/);
});

test('T29 - one Card one trial, bounded update with no extra call, material changes and expiration',async t=>{
  let now=Date.now(),risk='medium';
  const lab=await performanceLaboratory(t,{clock:()=>now,learning:{enabled:true,maxDelta:.09,windowMs:60000},
    describe:ctx=>({...laboratoryWork(ctx),risk})});
  paid(lab);
  const plan=()=>lab.router.preview(lab.next()).selected;
  for(let i=0;i<8;i++){
    now++;
    const {job}=await lab.observe({taskId:'card-'+Math.min(6,i)});
    lab.assess(job,independent(false));
  }
  assert.equal(plan().stats.sample,7);
  assert.equal(plan().stats.attempts,0);
  const {job}=await lab.observe();
  lab.assess(job,independent(false));
  const calls=lab.calls.length;
  const row=plan();
  assert.equal(row.stats.attempts,8);
  assert.equal(row.stats.successes,0);
  assert.ok(Math.abs(row.metrics.quality-row.fit+.09)<1e-9);
  assert.ok(row.stats.interval95[1]>.3);
  const study=lab.epr.cohortFor(lab.next(),lab.policy(),row);
  assert.equal(study.quality.smoothed,.1);
  assert.equal(study.issues['repeated-card'],1);
  const disabled=performanceRegistry({...lab.authority,learning:{enabled:false}});
  assert.equal(disabled.statistics(lab.next(),lab.policy(),row).reason,'disabled');
  assert.throws(()=>performanceRegistry({...lab.authority,learning:{minimum:1}}),/invalid-learning-grant/);
  risk='high';
  assert.equal(plan().stats.sample,0);
  risk='medium';
  assert.equal(lab.epr.statistics(lab.next(),lab.policy(),{...row,effort:'high'}).sample,0);
  lab.pin('other','pinned-v2');
  assert.equal(plan().stats.sample,0);
  assert.equal(lab.calls.length,calls);
  now+=61000;
  assert.equal(lab.epr.statistics(lab.next(),lab.policy(),row).sample,0);
  assert.equal(lab.epr.report({from:now-120000,to:now}).registrations,9);
});

test('T29 - deterministic check has no spend or sample, partial data and reviews retain their dates',async t=>{
  const lab=await performanceLaboratory(t,{options:{additional:{resolveLocal:async()=>({
    receipt:digest('known'),expires:Date.now()+10000}),validate:async()=>({passed:true,evidence:digest('test')})}}});
  lab.layers[0].mode='off';
  const {job,detail}=await lab.observe();
  assert.equal(detail.run.origin,'deterministic');
  assert.equal(detail.run.ai,false);
  assert.equal(detail.run.attempts.length,0);
  assert.equal(detail.quality.verified,null);
  assert.equal(lab.calls.length,0);
  const old=Date.now();
  await new Promise(resolve=>setTimeout(resolve,5));
  lab.assess(job,{business:true});
  assert.equal(lab.epr.read(job.executionId,old).quality.business,null);
  assert.equal(lab.epr.read(job.executionId).quality.business,true);
  const row=lab.epr.report(period()).rows;
  assert.equal(row.aiRuns,0);
  assert.equal(row.money.observedOrCalculated.groups.length,0);
  lab.assess(job,{void:true});
  assert.equal(lab.epr.report({from:old-10000,to:old}).registrations,0);
});
