import {digest} from './ucs-contract.mjs';
import {ProviderFault} from './acm-adapters.mjs';
import {effectivePolicy,validId,count,validateSlot,authorizedSlot,requestFor,admission,reserveFor,rank,ensure,version} from './mpr-policy.mjs';
import {routingLedger} from './mpr-ledger.mjs';

const sha=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const transient=new Set(['rate-limited','unavailable','timeout','limit','circuit-open','incomplete','interrupted']);
const invalid=new Set(['output-invalid','validation-failed','context-limit','output-limit','response-limit']);
const routesOnly=choice=>({key:choice.key,connection:choice.connection,connectionVersion:choice.connectionVersion,
  model:choice.model,provider:choice.provider,effort:choice.effort,transport:choice.transport,billing:choice.billing});
const sum=(rows,read)=>rows.reduce((n,row)=>n+read(row),0);
const address=slot=>digest([slot.connection,slot.connectionVersion,slot.transport,slot.model,slot.effort]);
const packetIdentity=fragments=>fragments.map(({key,hash})=>({key,hash}));

function verifyJob(job){
  ensure(['executionId','boardId','taskId','purpose','dataClass','kind','instanceKey'].every(key=>validId(job[key]))&&
    count(job.revision)&&job.revision>0&&sha(job.contextHash)&&sha(job.acl)&&sha(job.criteriaHash)&&
    count(job.tier)&&job.tier>=1&&job.tier<=10&&[1,2,3].includes(job.validation)&&count(job.output)&&job.output>0&&
    Array.isArray(job.requires)&&job.requires.length<=20&&job.requires.every(validId)&&
    Array.isArray(job.evidence)&&job.evidence.length>0&&job.evidence.length<=192&&job.evidence.every(sha)&&
    new Set(job.evidence).size===job.evidence.length,'invalid-task');
}
function factsOf(entry){
  // Exclude latency samples from identity, but pin the observed generation,
  // effort review, tariff, expiry and adapter for the pre-dispatch recheck.
  return digest({id:entry.canonicalId,generation:entry.generation,fingerprint:entry.fingerprint,
    version:entry.connectionVersion,review:entry.review?.revision??null,rates:entry.table?.revision??null,
    observed:entry.profile?.observedAt??null,synced:entry.syncedAt,capabilities:entry.capabilities});
}

function packetFor({blocks,job,policy,stage,slot,contextCap}){
  ensure(Array.isArray(blocks)&&blocks.length>0&&blocks.length<=192,'invalid-context');
  const mandatory=new Set(job.evidence),included=new Set();
  for(const part of blocks){
    ensure(validId(part.key)&&!included.has(part.key)&&typeof part.text==='string'&&
      part.text.length<=256000&&digest(part.text)===part.hash&&count(part.priority)&&
      typeof part.required==='boolean'&&(!part.required||mandatory.has(part.hash)),'context-integrity');
    included.add(part.key);
  }
  const fixed=blocks.filter(part=>mandatory.has(part.hash));
  ensure(fixed.length===new Set(fixed.map(part=>part.hash)).size,'duplicate-context');
  if(![...mandatory].every(hash=>fixed.some(block=>block.hash===hash)))return null;
  const optional=blocks.filter(part=>!mandatory.has(part.hash)&&part.diff===true)
    .sort((a,b)=>b.priority-a.priority||a.key.localeCompare(b.key,'en'));
  const w=(policy.selector-1)/99;
  const hard=Math.min(contextCap,policy.input,policy.context,256000)-slot.safetyTokens;
  const used=sum(fixed,item=>Buffer.byteLength(item.text)+1)-1;
  if(used>hard)return null;
  const target=stage==='initial'?used+Math.floor((hard-used)*w):used;
  const selected=[...fixed];
  let bytes=used;
  for(const part of optional){
    const size=Buffer.byteLength(part.text)+1;
    if(bytes+size<=target){selected.push(part);bytes+=size;}
  }
  const text=selected.map(item=>item.text).join('\n');
  if(!text||Buffer.byteLength(text)>256000)return null;
  return {text,hash:digest(text),refs:packetIdentity(selected),omitted:blocks.length-selected.length};
}

function spending(events){
  const rows=events.filter(event=>event.kind==='outcome');
  return {attempts:events.filter(event=>event.kind==='dispatch').length,
    tokens:sum(rows,item=>item.data.chargedTokens+(item.data.validationTokens??0)),micros:sum(rows,item=>item.data.chargedMicros??0),
    elapsedMs:sum(rows,item=>item.data.elapsedMs),retryTokens:sum(rows.slice(1),item=>item.data.chargedTokens)};
}

const stateOf=outcome=>{
  if(!outcome)return 'initial';
  if(transient.has(outcome.code))return 'temporary';
  if(invalid.has(outcome.code))return 'insufficient';
  return 'stop';
};
function recovery(row,prior,failure,stage){
  if(!prior)return null;
  if(row.key===prior.key)return stage==='correction'&&failure==='insufficient'?null:'already-tried';
  if(stage==='correction')return 'agent-correction-first';
  if(failure==='insufficient'&&row.tier<=prior.tier&&
    !(row.model===prior.model&&row.depth>prior.depth))return 'no-capacity-increase';
  return null;
}
function hardLimits(row,spent,policy){
  if(spent.attempts>=policy.attempts)return 'attempt-limit';
  if(spent.attempts&&spent.attempts>policy.retries)return 'retry-limit';
  if(spent.tokens+row.tokens+policy.validationTokens>policy.tokens)return 'token-budget';
  if(spent.attempts&&spent.retryTokens+row.tokens>policy.retryTokens)return 'retry-tokens';
  if(spent.micros+(row.micros??0)>policy.money)return 'money-limit';
  if(spent.elapsedMs+row.timeoutMs+policy.validationMs>policy.elapsedMs)return 'time-limit';
  return null;
}

function publicRow(slot){
  const {fit,economy,risk,tier,validation,timeoutMs,quotaKey,quotaVersion,evidence}=slot;
  return {...routesOnly(slot),fit,economy,risk,tier,validation,timeoutMs,quotaKey,quotaVersion,evidence,
    quotaLimit:slot.quota,depth:slot.depth??0,reason:null};
}

export function providerRouter({scope,principal,registry,db,authorize,settings,readContext,clock=Date.now,
  sharedLimits={},checkpoint,performance,validate,repair,resolveLocal,verifyCache}){
  scope=structuredClone(scope);
  sharedLimits=structuredClone(sharedLimits);
  const ledger=routingLedger(db,scope,sharedLimits,clock);
  const permit=(operation,job,extra={})=>authorize({operation,scope:structuredClone(scope),principal,
    job:structuredClone(job),...structuredClone(extra)})===true;
  function bind(task,operation){
    const job=structuredClone(task);
    verifyJob(job);
    ensure(permit(operation,job),'denied');
    const {layers,slots}=structuredClone(settings({principal,scope:structuredClone(scope),job:structuredClone(job)}));
    const policy=effectivePolicy(scope,job,layers);
    ensure(Array.isArray(slots)&&slots.length<=64);
    slots.forEach(validateSlot);
    ensure(new Set(slots.map(s=>s.key)).size===slots.length&&new Set(slots.map(address)).size===slots.length);
    const key=digest([scope,job.executionId]);
    const identity=digest([scope,job,policy.hash,slots,version,sharedLimits]);
    const events=ledger.history(key);
    ensure(!events.length||events[0].data.identity===identity,'task-or-policy-changed');
    return {job,slots,policy,key,identity,events};
  }
  function note(ctx,kind,data){
    const event=ledger.note(ctx.key,ctx.events,kind,data);
    ctx.events.push(event);
    return event;
  }
  function observe(ctx,slot,stage,previous,spent){
    const {policy,job}=ctx;
    const row=publicRow(slot);
    const binding=routesOnly(slot);
    const reject=reason=>({row:{...row,reason}});
    const gate=authorizedSlot(policy,slot,previous);
    if(gate)return reject(gate);
    if(!permit('route',job,{binding,stage,from:previous&&routesOnly(previous)}))return reject('denied');
    const circuit=ledger.circuit(row);
    if(circuit)return {row:{...row,reason:'circuit-open',until:circuit.untilMs}};
    if(slot.expires<=clock())return reject('evidence-expired');
    if(slot.billing==='subscription'&&!slot.nativeCeiling)return reject('native-limit-unknown');
    const task={...queryTask(job),scope,paid:policy.paid.includes(slot.key),
      allowNativeOutputLimit:policy.allowNative.includes(slot.key),model:slot.model,
      maxOutputTokens:job.output,inputTokens:1,usage:[],requires:['text']};
    const fetched=registry.list(principal,slot.connection,task);
    const raw=fetched.models[0];
    if(!raw)return reject(fetched.error??'not-listed');
    if(raw.reason!=='eligible')return reject(raw.reason);
    if(raw.provider!==slot.provider||raw.connectionVersion!==slot.connectionVersion||
      raw.billing!==slot.billing||raw.transport!==slot.transport)return reject('binding-changed');
    const allowance=raw.window==null?0:raw.window-(raw.transport==='anthropic-api'?0:slot.nativeCeiling??job.output);
    if(allowance<=0)return reject('window-unknown');
    const blocks=readContext({scope:structuredClone(scope),job:structuredClone(job),binding,stage,
      previous:previous&&routesOnly(previous),maxTokens:allowance,receipts:confirmed(ctx)});
    const packet=packetFor({blocks,slot,job,policy,stage,contextCap:allowance});
    if(!packet)return reject('mandatory-context');
    const request={...requestFor(job,policy,slot,packet),scope};
    const current=registry.list(principal,slot.connection,request);
    const entry=current.models[0];
    if(!entry)return reject('not-listed');
    row.catalogEvidence={
      syncedAt:entry.syncedAt??null,source:entry.source,status:entry.lifecycle,access:entry.reason,
      model:entry.snapshot??null,efforts:entry.efforts??[],revision:entry.review?.revision??null,
      rateVersion:entry.table?.revision??null,currency:entry.table?.currency??null,
      units:(entry.table?.lines??[]).map(({type,per,unit,amount})=>({type,per,unit,amount})),
      validUntil:entry.validUntil,profileExpires:entry.profile?.expiresAt??null,
      capability:entry.capabilities?.effort??'unknown',window:entry.window,
      reviewSource:entry.review?.source??null,rateSource:entry.table?.source??null,
      rateFrom:entry.table?.effectiveAt??null,rateUntil:entry.table?.expires??null
    };
    const reason=admission({scope,slot,job,policy,entry,request,now:clock()});
    if(reason)return reject(reason);
    if(entry.snapshot!=null&&slot.snapshot!=null&&slot.snapshot!==entry.snapshot)return reject('snapshot-changed');
    if(slot.snapshot!=null&&entry.snapshot==null)return reject('snapshot-unconfirmed');
    if(entry.profile?.expiresAt==null||!Number.isFinite(Date.parse(entry.profile.expiresAt)))return reject('profile-unknown');
    const reserve=reserveFor(entry,request,policy);
    if(reserve.denied)return reject(reserve.denied);
    const bindingHash=digest([scope,job.kind,address(slot),entry.generation,entry.snapshot??null,
      entry.review?.revision??null,slot.evidence,job.dataClass,job.validation,job.tier,job.purpose,job.requires]);
    Object.assign(row,reserve,{inputTokens:request.inputTokens,maxOutputTokens:request.maxOutputTokens,
      tokens:request.inputTokens+request.maxOutputTokens,contextHash:packet.hash,omitted:packet.omitted,
      evidenceHashes:packet.refs.map(ref=>ref.hash),profileHash:factsOf(entry),review:entry.review?.revision??null,
      catalog:current.revision,generation:entry.generation,adapter:entry.profile.origin,rates:entry.table?.revision??null,currency:entry.table?.currency??null,
      estimate:entry.estimate.amount,reviewedSnapshot:entry.snapshot,cohort:bindingHash,
      stats:null,expires:Math.min(entry.validUntil,Date.parse(entry.profile.expiresAt),slot.expires,
        entry.table?.expires??Infinity,entry.review?.expires??Infinity)});
    // Operational hosts can supply G21 evidence. A missing grant or cold
    // cohort never falls back to raw completion counts in that mode.
    row.stats=performance?performance.statistics(job,policy.hash,row):ledger.stats(bindingHash);
    row.reason=hardLimits(row,spent,policy);
    if(row.reason)return {row};
    if(row.stats.hold)return reject(row.stats.hold);
    if(row.expires<=clock()+row.timeoutMs)return reject('expiry-before-deadline');
    if(policy.validationTokens===0||policy.validationMs===0)return reject('validation-not-reserved');
    const check=ledger.check(row);
    return {row:{...row,...check},packet,request};
  }
  function confirmed(ctx){
    return ctx.events.filter(e=>e.kind==='outcome').map(e=>e.hash);
  }
  function queryTask(job){return {purpose:job.purpose,dataClass:job.dataClass};}
  function plan(ctx,stage,previous=null){
    const {slots,events,job,policy,identity}=ctx;
    const spent=spending(events);
    const last=events.findLast(e=>e.kind==='outcome')?.data;
    const failure=stateOf(last);
    const failed=events.filter(e=>e.kind==='dispatch').map(e=>e.data.selected);
    const options=slots.map(slot=>{
      const reason=recovery(slot,previous,failure,stage);
      if(reason)return {row:{...publicRow(slot),reason}};
      if(stage!=='correction'&&failed.some(row=>row.key===slot.key))
        return {row:{...publicRow(slot),reason:'already-tried'}};
      try{return observe(ctx,slot,stage,previous,spent);}
      catch(error){
        if(error instanceof ProviderFault)return {row:{...publicRow(slot),reason:error.code}};
        throw error;
      }
    });
    const rows=options.map(item=>item.row);
    const local=previous?rows.filter(row=>row.provider===previous.provider):rows;
    const selected=rank(local,policy)??(previous?rank(rows.filter(row=>row.provider!==previous.provider),policy):null);
    const chosen=options.find(choice=>choice.row===selected);
    for(const option of options)if(option.row!==selected&&option.row.reason===null&&!option.row.score)
      option.row.reason='same-provider-first';
    const lead=selected?selected.provider===previous?.provider?'same-provider':previous?'provider-transfer':'initial':null;
    const summary={version,identity,stage,policy,spent,code:last?.code??null,lead,
      selected,rows:rows.sort((a,b)=>a.key.localeCompare(b.key,'en'))};
    return {summary,chosen};
  }

  function stop(ctx,reason,summary=null){
    const data={identity:ctx.identity,reason,summary,spent:spending(ctx.events)};
    const event=note(ctx,'pause',data);
    return {status:'paused',reason,receipt:event.hash,summary};
  }
  async function deterministic(ctx,stage,previous=null){
    const {job,policy,identity}=ctx;
    const cacheable={...job,executionId:null};
    const key=digest([scope,cacheable,policy.hash,ctx.slots,version,stage,stage==='initial'?null:previous?.hash??null]);
    const local=stage==='initial'?resolveLocal:repair;
    const cached=ledger.cached(key);
    let proof=null,origin='deterministic';
    if(cached&&permit('reuse',job,{receipt:cached})&&await verifyCache?.({job:structuredClone(job),receipt:cached})===true){
      proof={receipt:cached};
      origin='verified-cache';
    }else if(local&&permit('local',job,{stage})){
      proof=await local({job:structuredClone(job),stage,prior:previous?.data.result??null});
    }
    if(!proof)return null;
    ensure(sha(proof.receipt)&&permit('accept-local',job,{receipt:proof.receipt}),'local-proof-denied');
    const ok=await validate({job:structuredClone(job),origin,receipt:proof.receipt,
      level:Math.max(policy.minimumValidation,job.validation),phase:stage});
    if(ok?.passed!==true||!sha(ok.evidence))return null;
    if(!permit('deliver',job,{origin,receipt:proof.receipt}))return stop(ctx,'delivery-denied');
    const event=note(ctx,'complete',{identity,origin,receipt:proof.receipt,evidence:ok.evidence});
    if(origin==='deterministic'&&count(proof.expires)&&proof.expires>clock()&&proof.expires<=clock()+86400000&&
      permit('cache-write',job))ledger.remember(key,proof.receipt,proof.expires);
    return {status:'validated',origin,receipt:event.hash,result:proof.receipt};
  }
  function recordOutcome(ctx,event,fields){
    const {job,events,key}=ctx;
    const row=event.data.selected;
    const measured=fields.usage;
    const known=count(measured?.inputTokens)&&count(measured?.outputTokens)&&
      count(measured.inputTokens+measured.outputTokens);
    const chargedTokens=known?measured.inputTokens+measured.outputTokens:row.tokens;
    const measuredCost=fields.calculated;
    const chargedMicros=measuredCost!=null&&measuredCost.amount!==null&&measuredCost.currency===row.currency?
      Math.ceil(measuredCost.amount*1000000):row.micros;
    const elapsedMs=Math.max(0,Math.ceil(clock()-event.at));
    const validationTokens=fields.verified?ctx.policy.validationTokens:0;
    const exceeded=chargedTokens>row.tokens||chargedMicros>row.micros||
      elapsedMs>row.timeoutMs+ctx.policy.validationMs;
    const data={...fields,elapsedMs,chargedMicros,chargedTokens,validationTokens,attempt:event.data.spent.attempts+1,
      accounting:known?'measured':'reserved',dispatch:event.hash,openUntil:fields.openUntil??null,exceeded};
    const final=ledger.conclude(key,events,event,row,data);
    events.push(final);
    if(!performance&&fields.verified&&permit('learn',job,{receipt:final.hash,cohort:row.cohort}))
      ledger.learn(row.cohort,final.hash,fields.code==='accepted',elapsedMs,data.attempt>1);
    return final;
  }
  function completion(ctx,outcome){
    const {job}=ctx;
    if(outcome.data.exceeded)return stop(ctx,'actual-overrun');
    if(outcome.data.code!=='accepted')return null;
    const data={identity:ctx.identity,origin:'inference',receipt:outcome.data.result,evidence:outcome.data.evidence};
    const final=note(ctx,'complete',data);
    return {status:'validated',origin:data.origin,receipt:final.hash,result:data.receipt};
  }
  function failureCode(error){
    if(!(error instanceof ProviderFault))return 'unverified';
    return ['rate-limited','unavailable','timeout','canceled','incomplete','response-limit','circuit-open',
      'unsupported','policy-denied','denied','authentication-required','not-authorized','paid-denied',
      'invalid-request','output-limit','context-limit','connection-revoked','stale-connection','invalid-provider-response',
      'connection-busy','unverified','binding-changed'].includes(error.code)?error.code:'provider-error';
  }
  function circuit(code,delay){
    if(!transient.has(code))return null;
    return clock()+Math.max(1000,Math.min(3600000,count(delay)?delay:code==='rate-limited'?60000:15000));
  }
  async function invoke(ctx,choice,summary,previous,prior){
    const {job,policy,events,identity}=ctx;
    const {row,packet,request}=choice;
    ensure(checkpoint&&typeof checkpoint.attach==='function'&&typeof checkpoint.confirm==='function','checkpoint-required');
    const event=ledger.reserve(ctx.key,events,summary);
    events.push(event);
    const proof=await checkpoint.attach({job:structuredClone(job),identity,receipt:event.hash,
      route:routesOnly(row),previous:previous&&routesOnly(previous),stage:summary.stage,
      packet:{hash:packet.hash,refs:packet.refs},prior:prior&&structuredClone(prior)});
    const bound=note(ctx,'bound',{dispatch:event.hash,proof});
    const binding=routesOnly(row);
    ensure(bind(job,'submit').identity===identity&&permit('send',job,{binding,receipt:event.hash,
      hashes:packet.refs.map(block=>block.hash),stage:summary.stage}),'submission-denied');
    const deadline=Math.min(event.at+row.timeoutMs,row.expires,proof.until);
    const time=deadline-clock();
    let result=null,usage=null,calculated=null,code=null,delay=null,decisionId=null,received=0;
    let text='';
    try{
      if(time<10)throw new ProviderFault('binding-changed');
      const answer=await registry.execute(principal,row.connection,row.model,
        {...request,text:packet.text,timeoutMs:time},chunk=>{
          received+=Buffer.byteLength(chunk);
          if(received>256000||clock()>=deadline)throw new ProviderFault('response-limit');
          text+=chunk;
        },decision=>{
          if(factsOf(decision.snapshot)!==row.profileHash||clock()>=deadline||decision.selected!==row.model||
            decision.snapshot.estimate.amount!==row.estimate||!permit('commit-send',job,{binding,receipt:event.hash}))
            throw new ProviderFault('binding-changed');
          decisionId=decision.id;
          note(ctx,'request',{binding:bound.hash,decisionId,revision:decision.revision});
          return true;
        });
      if(!answer.execution)throw new ProviderFault('binding-changed');
      usage=answer.execution.usage;
      calculated=answer.execution.calculated;
      result=digest(text);
      code='answered';
    }catch(error){
      code=failureCode(error);
      delay=error instanceof ProviderFault?error.retryAfterMs:null;
    }
    const observation={code,decisionId,result,usage,calculated,received,openUntil:circuit(code,delay)};
    const pin=digest({identity,dispatch:event.hash,observation});
    // Unconfirmed dispatches are held for reconciliation even if the provider
    // returned an error. Durable confirmation precedes every subsequent transfer.
    note(ctx,'observed',{receipt:pin,observation});
    await checkpoint.confirm({job,binding:proof,result:pin});
    let verified=false,evidence=null;
    if(code==='answered'){
      if(!permit('validate',job,{binding})||clock()>event.at+row.timeoutMs+policy.validationMs)
        code='validation-timeout';
      else{
        const checked=await validate({job:structuredClone(job),origin:'inference',level:Math.max(job.validation,
          policy.minimumValidation,row.validation),text,route:binding,receipt:pin,phase:summary.stage});
        ensure(sha(checked?.evidence)&&typeof checked.passed==='boolean','validation-evidence');
        verified=true;
        evidence=checked.evidence;
        code=checked.passed?'accepted':'validation-failed';
        if(clock()>event.at+row.timeoutMs+policy.validationMs)code='validation-timeout';
      }
    }
    const final=recordOutcome(ctx,event,{...observation,code,verified,evidence,pin});
    if(verified&&code==='accepted'&&!final.data.exceeded&&permit('deliver',job,{binding,result})){
      return {outcome:final,text};
    }
    return {outcome:final,text:null};
  }
  function priorDispatch(ctx){
    const previous=ctx.events.findLast(e=>e.kind==='dispatch');
    if(!previous)return null;
    const after=ctx.events.slice(ctx.events.indexOf(previous)+1);
    const binding=after.find(row=>row.kind==='bound')?.data.proof;
    const outcome=after.find(row=>row.kind==='outcome');
    return {previous,after,binding,outcome};
  }
  async function run(task){
    const ctx=bind(task,'route-job');
    const {job,policy,events,identity}=ctx;
    const end=events.at(-1);
    if(end?.kind==='complete')return {status:'already-validated',receipt:end.hash};
    if(end?.kind==='pause')return {status:'paused',receipt:end.hash,reason:end.data.reason};
    if(!end){
      note(ctx,'begin',{identity,policy:policy.hash,jobHash:digest(job)});
      const local=await deterministic(ctx,'initial');
      if(local)return local;
    }
    if(policy.locks.some(rule=>rule.mode==='off'))return stop(ctx,'no-ai');
    let previous=priorDispatch(ctx);
    if(previous&&!previous.outcome){
      const observed=previous.after.find(event=>event.kind==='observed')?.data;
      if(!observed||!previous.binding)return stop(ctx,'reconcile-before-retry');
      await checkpoint.resume(job,previous.binding,observed.receipt);
      if(observed.observation.code==='answered')return stop(ctx,'recover-output-by-receipt');
      previous.outcome=recordOutcome(ctx,previous.previous,{...observed.observation,pin:observed.receipt,
        verified:false,evidence:null});
    }
    for(;;){
      const outcome=previous?.outcome??null;
      const prior=previous?.previous.data.selected??null;
      const stage=stateOf(outcome?.data);
      let next=stage==='initial'?'initial':'resume';
      if(outcome){
        const done=completion(ctx,outcome);
        if(done)return done;
        if(stage==='stop')return stop(ctx,outcome.data.code);
        const local=await deterministic(ctx,'repair',outcome);
        if(local)return local;
        if(stage==='insufficient'&&previous.previous.data.stage==='initial'&&policy.retries&&
          outcome.data.code!=='context-limit')next='correction';
      }
      if(outcome&&spending(events).attempts>=policy.attempts)return stop(ctx,'attempt-limit');
      if(outcome&&spending(events).attempts>policy.retries)return stop(ctx,'retry-limit');
      let planResult=plan(ctx,next,prior);
      if(!planResult.chosen&&next==='correction'){
        note(ctx,'correction-unavailable',planResult.summary);
        planResult=plan(ctx,'escalation',prior);
      }
      const {summary,chosen}=planResult;
      if(!chosen){
        const reason=summary.rows.find(row=>row.reason?.endsWith('budget')||row.reason?.endsWith('limit'))?.reason??
          (policy.mode==='manual'?'manual-unavailable':prior?'operator-required':'no-eligible-route');
        return stop(ctx,reason,summary);
      }
      if(prior&&!permit('transfer',job,{from:routesOnly(prior),to:routesOnly(chosen.row),context:chosen.packet.hash,
        evidence:chosen.packet.refs.map(block=>block.hash),receipt:outcome.hash}))return stop(ctx,'transfer-denied',summary);
      const attempt=await invoke(ctx,chosen,summary,prior,outcome?.data??null);
      previous=priorDispatch(ctx);
      if(attempt.text!==null){
        const result=completion(ctx,attempt.outcome);
        return {...result,text:attempt.text};
      }
      if(attempt.outcome.data.code==='accepted')return stop(ctx,'delivery-denied');
    }
  }
  return Object.freeze({
    run,
    preview(task){
      const ctx=bind(task,'preview');
      ensure(!ctx.events.length,'execution-started');
      return plan(ctx,'initial').summary;
    },
    explain(task){
      const ctx=bind(task,'history');
      return ctx.events;
    }
  });
}
