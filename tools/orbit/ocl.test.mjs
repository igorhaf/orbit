import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveLaboratory} from './ocl-laboratory.mjs';
import {adaptiveCycle} from './ocl.mjs';
import {digest} from './ucs-contract.mjs';

async function collect(lab,n,pass){
  const items=[];
  for(let i=0;i<n;i++)items.push(await lab.trial(pass));
  return items;
}

test('T29/T30 - failures change only released quality, reproducible review and independent monitoring',async t=>{
  const lab=await adaptiveLaboratory(t);
  const {cycle}=lab,job=lab.next();
  const spot=()=>cycle.preview(job).selected;
  assert.equal(spot().key,'expert');
  const cold=cycle.inspect(job);
  assert.equal(cold.changes.length,0);
  assert.throws(()=>lab.approve(job),/expired-recommendation/);
  const early=await collect(lab,7,false);
  assert.equal(spot().stats.attempts,0);
  assert.equal(spot().stats.samples,7);
  assert.equal(spot().stats.smoothed,1/9);
  assert.equal(cycle.inspect(job).changes.length,0);
  assert.equal(early[0].assessment.invalid,true);
  assert.equal(lab.invalidations.length,7);
  await lab.trial(false);
  const review=cycle.inspect(job);
  assert.equal(review.plan.selected.key,'expert');
  assert.equal(review.changes[0].samples,8);
  assert.equal(lab.calls.length,8);
  const revision=lab.approve(job);
  const adjusted=cycle.inspect(job);
  assert.equal(adjusted.revision,revision);
  assert.equal(adjusted.history.at(-1).evidence.receipt,review.fingerprint);
  const prior=adjusted.plan.rows.find(row=>row.key==='expert');
  assert.ok(Math.abs(prior.metrics.quality-prior.fit+.12)<1e-8);
  assert.equal(adjusted.plan.selected.key,'paid');
  assert.equal(adjusted.changes.length,0);
  const reopened=adaptiveCycle(lab.config);
  assert.equal(reopened.preview(job).selected.key,'paid');
  assert.equal(lab.calls.length,8);
  assert.throws(()=>cycle.change(job,{operation:'approve',expected:cold.revision,proposal:review.fingerprint}),/stale-policy/);
  const item=await lab.trial(true);
  assert.equal(item.decision.run.attempts[0].model.connection,'other');
  assert.equal(lab.calls.length,9);
  assert.equal(lab.epr.read(early[0].job.executionId).quality.verified,false);
  const base=cycle.change(job,{operation:'rollback',expected:revision,target:cold.revision});
  assert.notEqual(base,cold.revision);
  assert.equal(cycle.preview(job).selected.key,'expert');
  assert.equal(cycle.inspect(job).history.length,2);
  assert.equal(lab.calls.length,9);
});

test('T29 - detect a regression on fresh outcomes and compensate without deleting history',async t=>{
  const lab=await adaptiveLaboratory(t,{threshold:.5});
  const {cycle}=lab,job=lab.next();
  const first=await collect(lab,8,true);
  const approval=lab.approve(job);
  const release=cycle.preview(job).selected.stats.release;
  assert.equal(cycle.preview(job).selected.stats.reason,'approved');
  const follow=await collect(lab,8,false);
  assert.equal(follow[0].decision.run.attempts[0].learningVersion,release);
  const page=cycle.inspect(job);
  const row=page.changes.find(item=>item.action==='revert');
  assert.equal(row.follow.samples,8);
  assert.equal(row.follow.before,1);
  assert.equal(row.follow.after,0);
  assert.equal(row.follow.change,-1);
  const rollback=cycle.monitor(job);
  assert.notEqual(rollback,approval);
  assert.equal(lab.invalidations.at(-1).reason,'regression');
  const trail=cycle.inspect(job);
  assert.equal(trail.history.at(-1).operation,'revert');
  assert.equal(trail.history.at(-1).parent,approval);
  assert.equal(trail.plan.selected.metrics.quality,trail.plan.selected.fit);
  assert.equal(lab.calls.length,16);
  assert.equal(lab.epr.read(first[0].job.executionId).quality.verified,true);
  assert.equal(cycle.monitor(job),rollback);
});

test('T30 - new price, plausible quota, provider loss, version and exclusive preferences',async t=>{
  const lab=await adaptiveLaboratory(t);
  const job=lab.next(),{cycle}=lab;
  const plan=()=>cycle.preview(job);
  const set=patch=>lab.update(job,patch);
  set({mode:'manual',manual:'paid',money:400000,selector:100});
  assert.equal(plan().selected.estimate,.323);
  const history=await lab.trial(true);
  const old=history.decision.run.attempts[0];
  lab.state.reviews.get('other')({table:{currency:'USD',lines:[
    {type:'input',unit:'token',per:1000,amount:3},{type:'output',unit:'token',per:1000,amount:4}]}});
  const costly=plan();
  assert.equal(costly.selected,null);
  assert.equal(costly.rows.find(row=>row.key==='paid').reason,'money-limit');
  assert.equal(lab.epr.read(history.job.executionId).run.attempts[0].economic.tariff,old.economic.tariff);
  set({mode:'codex',selector:1});
  assert.equal(plan().selected.provider,'codex');
  set({mode:'codex',selector:100});
  assert.equal(plan().selected.key,'strong');
  lab.approved.delete('second');
  assert.equal(plan().selected.key,'basic');
  assert.equal(plan().rows.find(row=>row.key==='strong').reason,'benchmark-required');
  set({mode:'claude',selector:1});
  assert.equal(plan().selected.provider,'claude');
  lab.pin('third','pinned-v2');
  assert.equal(plan().selected,null);
  assert.equal(plan().rows.find(row=>row.key==='expert').reason,'benchmark-required');
  set({mode:'auto',selector:100,money:400000});
  assert.equal(plan().selected.key,'basic');
  lab.manager.revoke('operator','first',1);
  assert.equal(plan().selected,null);
  set({mode:'auto',selector:100});
  assert.equal(plan().selected?.key,'paid');
  assert.equal(plan().rows.find(row=>row.key==='basic').reason!=null,true);
  assert.equal(lab.calls.length,1);
  assert.equal(lab.epr.read(history.job.executionId).receipt,history.decision.receipt);
});

test('T30 - deterministic result before context or connection, current rights, budgets and cache revision',async t=>{
  let writable=true,local=true;
  const lab=await adaptiveLaboratory(t,{permit:({operation})=>operation==='read'||writable,
    options:{additional:{resolveLocal:async()=>local?{receipt:digest('rule'),expires:Date.now()+20000}:null,
      verifyCache:()=>true,validate:async()=>({passed:true,evidence:digest('validated-by-host')})}}});
  const job=lab.next(),{cycle}=lab;
  const second=lab.next({taskId:job.taskId});
  const a=await cycle.execute(job);
  assert.equal(a.response.origin,'deterministic');
  local=false;
  assert.equal((await cycle.execute(second)).response.origin,'verified-cache');
  assert.equal(lab.calls.length,0);
  assert.equal(lab.contexts.length,0);
  const sample=lab.next();
  const patch=change=>lab.update(sample,change);
  assert.throws(()=>patch({tokens:999999}),/limit-increase/);
  assert.throws(()=>patch({paid:['basic']}),/unsupported-change/);
  assert.throws(()=>patch({minimumQuality:0}),/unsupported-change/);
  assert.throws(()=>patch({selector:101}),/invalid-policy/);
  assert.throws(()=>patch({mode:'manual',manual:'ghost'}),/invalid-preference/);
  patch({mode:'off'});
  assert.equal((await cycle.execute(lab.next({taskId:job.taskId}))).response.status,'paused');
  writable=false;
  assert.throws(()=>patch({selector:40}),/ocl-denied/);
  await assert.rejects(cycle.execute(lab.next()),/ocl-denied/);
  assert.equal(lab.calls.length,0);
  lab.db.prepare("UPDATE ocl_history SET body='{}' WHERE seq=1").run();
  assert.throws(()=>cycle.preview(sample),/corrupt-policy/);
});

test('T30 - interrupted review, validation failures and transfer retain receipt provenance',async t=>{
  const lab=await adaptiveLaboratory(t);
  lab.update(lab.next(),{mode:'preferred',preferred:'strong',fallback:true});
  lab.state.failures.set('second','rate-limited');
  const {job,decision}=await lab.trial(true);
  const [one,two]=decision.run.attempts;
  assert.equal(one.outcome.failure,'rate-limited');
  assert.equal(two.transferred,true);
  assert.equal(two.model.provider,'codex');
  assert.equal(lab.calls.length,2);
  const record=lab.cycle.activity(job,{from:Date.now()-10000,to:Date.now(),by:'card'});
  assert.equal(record.timeline[0].attempts[1].checkpoint,two.agentReceipt);
  assert.equal(record.timeline[0].attempts[1].handoff,two.handoff);
  assert.equal(record.timeline[0].attempts[0].outcome.failure,'rate-limited');
  assert.equal(record.report.rows[0].transfers,1);
  assert.throws(()=>lab.verify({...job,revision:2},false),/different-execution/);
});

test('T30 - learned route respects live catalog, outage, expiry and evidence-bound recommendations',async t=>{
  let now=Date.now();
  const lab=await adaptiveLaboratory(t,{clock:()=>now,ttlMs:60000});
  const {cycle}=lab,job=lab.next();
  const baseline=await collect(lab,8,false);
  const proposal=cycle.inspect(job);
  lab.assess(baseline[0].job,{tests:true});
  assert.throws(()=>cycle.change(job,{expected:proposal.revision,operation:'approve',proposal:proposal.fingerprint}),
    /expired-recommendation/);
  lab.approve(job);
  assert.equal(cycle.preview(job).selected.key,'paid');
  const history=await lab.trial(true);
  assert.equal(history.decision.run.attempts[0].model.connection,'other');
  lab.manager.revoke('operator','other',1);
  assert.equal(cycle.preview(job).selected.key,'strong');
  assert.equal(cycle.preview(job).rows.find(item=>item.key==='expert').stats.reason,'approved');
  now+=61000;
  assert.equal(cycle.preview(job).selected.key,'expert');
  assert.equal(cycle.preview(job).selected.stats.reason,'grant-expired');
  assert.equal(lab.calls.length,9);
  assert.equal(lab.epr.read(history.job.executionId).run.attempts[0].economic.calculated.amount,.022);
  const mismatched={...lab.host,scope:{...lab.host.scope,actorId:'other'}};
  assert.throws(()=>adaptiveCycle({...lab.config,host:mismatched}),/unbound-registry/);
});

test('T30 - a stale release cannot authorize output after its policy has changed',async t=>{
  const lab=await adaptiveLaboratory(t);
  const job=lab.next();
  const plan=lab.cycle.inspect(job);
  const env=adaptiveCycle({...lab.config,benchmark:entry=>{
    const fact=lab.config.benchmark(entry);
    return {...fact,prior:0};
  }});
  assert.equal(env.preview(job).selected,null);
  assert.equal(lab.calls.length,0);
  lab.update(job,{selector:1,mode:'manual',manual:'basic'});
  assert.throws(()=>lab.cycle.change(job,{operation:'rollback',expected:plan.revision,target:plan.revision}),/stale-policy/);
  const row=lab.cycle.preview(job).selected;
  assert.equal(row.key,'basic');
  assert.ok(row.stats.benchmark);
  assert.ok(row.catalogEvidence.validUntil>Date.now());
  assert.equal(lab.calls.length,0);
});
