import {digest} from './ucs-contract.mjs';
import {ensure,count,validId,effectivePolicy} from './mpr-policy.mjs';
import {routingLedger} from './mpr-ledger.mjs';
import {providerRouter} from './mpr.mjs';

const zero='0'.repeat(64);
const cold=reason=>({attempts:0,successes:null,retries:null,elapsedMs:null,registry:'ocl-v1',reason});
const fields=['selector','mode','manual','preferred','fallback','tokens','money','elapsedMs','attempts','retries','output'];
const ids=['projectId','workspaceId','runtimeId','productId','actorId'];
const stamp=value=>{ensure(count(value),'invalid-time');return value;};
const proof=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);

// The private journal holds immutable versions, never credentials or Card text.
// All consumers of a registry must share its actor, workspace and environment.
export function adaptiveCycle({host,epr,permit,benchmark,invalidate,clock=host.clock??Date.now,
  threshold=.12,ttlMs=604800000}){
  const {db,principal}=host;
  const scope=structuredClone(host.scope);
  ensure(ids.every(key=>validId(scope[key]))&&typeof permit==='function'&&typeof benchmark==='function'&&
    typeof invalidate==='function'&&Number.isFinite(threshold)&&threshold>=.01&&threshold<=.5&&
    count(ttlMs)&&ttlMs>=60000&&ttlMs<=7776000000,'invalid-cycle');
  const access=(operation,job,extra={})=>permit({scope:structuredClone(scope),principal,operation,
    job:structuredClone(job),...structuredClone(extra)})===true;
  const allow=(op,job,extra)=>ensure(access(op,job,extra),'ocl-denied');
  ensure(['prod','laboratory'].includes(host.registry.authorityMode),'invalid-registry');
  ensure(epr.scopeHash===digest(scope)&&epr.principalHash===digest(principal)&&
    (host.registry.authorityMode==='laboratory')===(epr.source==='laboratory'),'unbound-registry');
  const owner=digest(['ocl-v1',scope,host.registry.authorityMode]);
  db.exec(`
    CREATE TABLE IF NOT EXISTS ocl_history(
      owner TEXT NOT NULL, seq INTEGER NOT NULL, fingerprint TEXT NOT NULL, body TEXT NOT NULL,
      PRIMARY KEY(owner,seq), UNIQUE(owner,fingerprint)
    ) STRICT;
  `);
  const log=db.prepare('SELECT body,fingerprint FROM ocl_history WHERE owner=? ORDER BY seq');
  db.exec(`CREATE TABLE IF NOT EXISTS ocl_runs(
    owner TEXT NOT NULL, execution TEXT NOT NULL, stamp INTEGER NOT NULL,
    revision TEXT NOT NULL, receipt TEXT NOT NULL, PRIMARY KEY(owner,execution)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS ocl_recent ON ocl_runs(owner,stamp DESC,execution);`);
  const record=db.prepare('INSERT INTO ocl_runs VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING');
  const recent=db.prepare('SELECT * FROM ocl_runs WHERE owner=? AND stamp>? AND stamp<=? ORDER BY stamp DESC,execution LIMIT 201');
  const insert=db.prepare('INSERT INTO ocl_history VALUES(?,?,?,?)');
  const head=db.prepare('SELECT fingerprint FROM ocl_history WHERE owner=? ORDER BY seq DESC LIMIT 1');
  function versions(){
    let parent=zero;
    const events=log.all(owner).map(({body,fingerprint},index)=>{
      const value=JSON.parse(body);
      ensure(value.owner===owner&&value.seq===index+1&&value.parent===parent&&digest(value)===fingerprint,'corrupt-policy');
      parent=fingerprint;
      return {...value,hash:fingerprint};
    });
    return events;
  }
  const state=()=>{
    const history=versions();
    const current=history.at(-1);
    return {history,current,revision:current?.hash??zero,patch:current?.patch??{},grants:current?.grants??{}};
  };
  function append(before,operation,patch,grants,evidence){
    const at=stamp(clock());
    const event={owner,threshold,ttlMs,seq:before.history.length+1,at,parent:before.revision,operation,actor:digest(principal),
      patch,grants,evidence};
    const hash=digest(event);
    db.exec('BEGIN IMMEDIATE');
    try{
      ensure((head.get(owner)?.fingerprint??zero)===before.revision,'stale-policy');
      insert.run(owner,event.seq,hash,JSON.stringify(event));
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    return hash;
  }
  function applySettings(request,patch){
    const {layers,slots}=structuredClone(host.settings(request));
    const {job}=request;
    const base=effectivePolicy(scope,job,layers);
    if(!Object.keys(patch).length)return {layers,slots};
    const positions=layers.filter(layer=>['global','project'].includes(layer.level));
    const lower=layers.filter(layer=>!positions.includes(layer));
    const effective={level:'project',id:scope.projectId,version:'ocl-'+digest(patch).slice(0,24)};
    const existing=positions.find(layer=>layer.level==='project');
    const upper=effectivePolicy(scope,job,positions);
    // Retain the original provider locks, ACL, paid list, transfer graph and gates.
    ensure(!existing||!['manual','codex','claude','off'].includes(existing.mode)||
      ((!patch.mode||patch.mode===existing.mode)&&(!patch.manual||existing.manual===patch.manual)),'locked-parent');
    for(const key of ['tokens','money','elapsedMs','attempts','retries','output']){
      if(patch[key]!=null)ensure(count(patch[key])&&patch[key]<=upper[key],'limit-increase');
    }
    const layer={...existing,...patch,...effective};
    const combined=[layers[0],layer,...lower];
    const policy=effectivePolicy(scope,job,combined);
    for(const key of ['manual','preferred']){
      if(patch[key])ensure(base.allow.includes(patch[key])&&slots.some(slot=>slot.key===patch[key]),'invalid-preference');
    }
    ensure(policy.attempts>0&&policy.retries<policy.attempts&&policy.output>0&&
      policy.tokens>=policy.validationTokens&&policy.elapsedMs>policy.validationMs,'inconsistent-caps');
    return {layers:combined,slots};
  }
  const settingsFor=(job,patch)=>applySettings({job,scope:structuredClone(scope),principal},patch);
  function checkUpdate(job,patch){
    ensure(patch&&Object.getPrototypeOf(patch)===Object.prototype&&Object.keys(patch).every(key=>fields.includes(key)),
      'unsupported-change');
    settingsFor(job,patch);
  }
  function evaluate(job,policy,row,version){
    const {study,stats}=epr.calibration(job,policy,row);
    const {quality}=study;
    const limits={minimum:study.minimum,samples:quality.samples,window:study.windowMs,
      interval95:quality.interval95,smoothed:quality.smoothed,coverage:study.issues};
    const key=study.cohort;
    const grant=version.grants[key];
    const noGrant={...cold('review-required'),...limits,cohort:key};
    const current=version.revision;
    const fact=benchmark({job:structuredClone(job),scope:structuredClone(scope),principal,
      cohort:key,candidate:structuredClone(study.binding),fit:row.fit,evidence:row.evidence});
    const benchmarked=fact?.approved===true&&proof(fact.receipt)&&fact.cohort===key&&
      count(fact.expires)&&fact.expires>clock()&&fact.prior===row.fit&&fact.method==='local-replay'&&count(fact.samples)&&fact.samples>=1;
    if(!benchmarked)return {...noGrant,hold:'benchmark-required'};
    const baseline={...noGrant,benchmark:fact.receipt,release:current,reason:stats.reason??'review-required'};
    if(!grant||grant.expires<=clock()||grant.benchmark!==fact.receipt)
      return {...baseline,reason:grant?'grant-expired':baseline.reason};
    if(stats.reason||stats.cohort!==key)return {...baseline,reason:stats.reason??'different-cohort'};
    const follow=epr.cohortFor(job,policy,row,grant.activation);
    const independent=follow.quality;
    const delta=follow.sufficient?independent.fraction-grant.before:null;
    const reduced={samples:independent.samples,change:delta,after:independent.fraction,before:grant.before};
    if(delta!==null&&delta<=-threshold)return {...baseline,reason:'regression',follow:reduced};
    if(stats.receipt!==grant.receipt&&study.quality.fraction<grant.before-threshold)
      return {...baseline,reason:'degraded-evidence',follow:reduced};
    if(stats.attempts<grant.samples||stats.version!==grant.stats.version)
      return {...baseline,reason:'stale-grant'};
    return {...grant.stats,...limits,benchmark:grant.benchmark,release:grant.activation,
      follow:reduced,reason:'approved',policyRevision:current};
  }

  function routerFor(version){
    const performance={statistics:(job,policy,row)=>evaluate(job,policy,row,version)};
    return providerRouter({...host,authorize:input=>{
      if(input.operation==='commit-send'){
        ensure((head.get(owner)?.fingerprint??zero)===version.revision,'stale-policy');
        if(!access('run',input.job))return false;
      }
      return host.authorize(input);
    },settings:request=>{
      ensure((head.get(owner)?.fingerprint??zero)===version.revision,'stale-policy');
      return applySettings(request,version.patch);
    },performance});
  }
  function preview(job){
    allow('read',job);
    return routerFor(state()).preview(job);
  }
  function propose(job,version){
    const plan=routerFor(version).preview(job);
    const grants={};
    const changes=[];
    for(const row of plan.rows){
      if(!row.stats?.benchmark)continue;
      const stats=epr.statistics(job,plan.policy.hash,row);

      const current=version.grants[row.stats.cohort];
      const regression=['regression','degraded-evidence'].includes(row.stats.reason);
      if(regression){
        changes.push({key:row.key,action:'revert',receipt:stats.receipt,cohort:stats.cohort,follow:row.stats.follow});
        continue;
      }
      if(row.reason||!stats.attempts||!proof(stats.receipt))continue;
      if(version.history.some(entry=>entry.operation==='revert'&&entry.evidence.changes.some(change=>
        change.cohort===stats.cohort&&change.receipt===stats.receipt)))continue;
      if(current?.receipt===stats.receipt&&row.stats.reason==='approved')continue;
      const signal={key:row.key,cohort:stats.cohort,receipt:stats.receipt,samples:stats.attempts,
        before:stats.successes/stats.attempts,benchmark:row.stats.benchmark,stats};
      const activation=digest([version.revision,stats.cohort,stats.receipt,row.stats.benchmark]);
      grants[stats.cohort]={...signal,activation,expires:clock()+ttlMs};
      changes.push({key:row.key,action:'adjust',receipt:stats.receipt,cohort:stats.cohort,
        samples:stats.attempts,interval:stats.interval95,before:signal.before,benchmark:row.stats.benchmark,
        validation:stats.version});
    }
    return {plan,changes,grants,fingerprint:digest([version.revision,changes,plan.policy.hash])};
  }
  function change(job,command){
    ensure(['configure','approve','rollback','revert'].includes(command.operation),'invalid-control');
    allow(command.operation,job,{command});
    const old=state();
    ensure(command.expected===old.revision,'stale-policy');
    const action=command.operation;
    if(action==='configure'){
      checkUpdate(job,command.patch);
      return append(old,action,command.patch,{},{base:old.revision,fields:Object.keys(command.patch)});
    }
    if(action==='rollback'){
      const target=old.history.find(event=>event.hash===command.target);
      ensure(target||command.target===zero,'missing-version');
      const patch=target?.patch??{};
      checkUpdate(job,patch);
      // Returning to earlier parameters does not reactivate an old learning grant.
      return append(old,action,patch,{}, {target:command.target});
    }
    const review=propose(job,old);
    const affected=review.changes.filter(item=>(item.action==='revert')===(action==='revert'));
    ensure(affected.length&&command.proposal===review.fingerprint,'expired-recommendation');
    const grants=Object.fromEntries(Object.entries(old.grants).filter(([,g])=>g.expires>clock()));
    for(const row of affected){
      if(action==='revert')delete grants[row.cohort];
      else grants[row.cohort]=review.grants[row.cohort];
    }
    ensure(Object.keys(grants).length<=256,'adaptive-policy-full');
    return append(old,action,old.patch,grants,{receipt:review.fingerprint,changes:affected});
  }
  function feedback(job,proofs){
    allow('evaluate',job);
    ensure(Array.isArray(proofs)&&proofs.length>0&&proofs.length<=16,'invalid-proofs');
    const item=epr.read(job.executionId);
    ensure(item.run.work.card===job.taskId&&item.run.work.revision===job.revision&&item.run.work.acl===job.acl,
      'different-execution');
    let expected=item.revision;
    for(const proof of proofs){
      if(item.history.some(record=>record.evidence===proof.evidence)){
        ensure(item.history.some(record=>record.evidence===proof.evidence&&record.channel===proof.channel&&
          digest(record.value)===digest(proof.value)),'replayed-proof');
        continue;
      }
      expected=epr.attest(job.executionId,{...proof,expected});
    }
    const latest=epr.read(job.executionId);
    const invalid=latest.quality.regression===true||latest.quality.verified===false;
    if(invalid)invalidate({scope:structuredClone(scope),reason:'failed-validation',revision:expected,
      contexts:[latest.run.work.context,...latest.run.attempts.map(item=>item.context)]});
    return {receipt:latest.receipt,revision:expected,quality:latest.quality,invalid};
  }
  function monitor(job){
    allow('read',job);
    const old=state();
    const review=propose(job,old);
    const regressions=review.changes.filter(row=>row.action==='revert');
    if(!regressions.length)return old.revision;
    const revision=change(job,{operation:'revert',expected:old.revision,proposal:review.fingerprint});
    invalidate({scope:structuredClone(scope),reason:'regression',revision,
      contexts:regressions.map(item=>item.cohort)});
    return revision;
  }
  async function execute(job){
    allow('run',job);
    const version=state();
    const router=routerFor(version);
    const response=await router.run(job);
    const receipt=epr.ingest(job);
    const item=epr.read(job.executionId);
    record.run(owner,job.executionId,item.run.ended,version.revision,receipt);
    return {response,receipt,revision:version.revision};
  }
  const timelineStore=routingLedger(db,scope,host.sharedLimits??{},clock);
  function trace(execution){
    const events=timelineStore.history(digest([scope,execution]));
    return events.filter(event=>event.kind==='dispatch').map(event=>{
      const {rows,policy,selected,lead,stage}=event.data;
      return {key:selected.key,lead,stage,selector:policy.selector,mode:policy.mode,decision:event.hash,
        alternatives:rows.filter(route=>route.reason!=='denied').map(route=>({key:route.key,reason:route.reason,score:route.score?.utility??null}))};
    });
  }
  function activity(job,{from,to,by='agent'}){
    allow('history',job);
    const report=epr.report({from,to,by});
    const total=epr.report({from,to});
    const events=recent.all(owner,from,to);
    const timeline=[];
    for(const event of events.slice(0,200)){
      let item;
      try{item=epr.read(event.execution,to);}
      catch(error){if(error.message==='epr-forbidden')continue;throw error;}
      ensure(event.receipt===item.receipt,'unbound-activity');
      const {run,quality}=item;
      timeline.push({execution:event.execution,release:event.revision,at:event.stamp,
        card:run.work.card,agent:run.work.agent,revision:run.work.revision,origin:run.origin,
        trace:trace(event.execution),
        status:run.status,stop:run.stop,quality,totalMs:run.totalMs,attempts:run.attempts.map(a=>({
          connection:a.model.connection,model:a.model.model,version:a.actualVersion??a.model.version,
          attempt:a.attempt,effort:a.actualEffort,requested:a.model.requestedEffort,
          escalated:a.escalated,transferred:a.transferred,usage:a.usage,economic:a.economic,
          outcome:a.outcome,checkpoint:a.agentReceipt,handoff:a.handoff,validation:a.outcome.evidence
        }))});
    }
    return {report,total,timeline,truncated:events.length>200};
  }
  function inspect(job){
    allow('read',job);
    const current=state();
    const {plan,changes,fingerprint}=propose(job,current);
    return {revision:current.revision,patch:current.patch,history:current.history,plan,changes,fingerprint};
  }
  return Object.freeze({preview,execute,inspect,change,monitor,feedback,activity});
}
