import {digest} from './ucs-contract.mjs';
import {adaptiveCycle} from './ocl.mjs';
import {performanceLaboratory,independent} from './epr-laboratory.mjs';

export async function adaptiveLaboratory(t,{permit=()=>true,clock=Date.now,options={},learning={},...overrides}={}){
  const lab=await performanceLaboratory(t,{clock,learning:{enabled:true,...learning},options});
  lab.layers[0].selector=100;
  for(const key of ['first','second','third','other'])lab.pin(key,'pinned-v1');
  const invalidations=[];
  const approved=new Map();
  function replay({cohort,candidate,fit,evidence}){
    // Re-evaluate fixed admission facts only. This is a synthetic benchmark,
    // not a provider score. Real hosts supply their own approved corpus.
    const pins=approved.get(candidate.connection);
    if(!pins||pins.version!==candidate.version||pins.generation!==candidate.connectionVersion||
      pins.effort!==candidate.requestedEffort||pins.evidence!==evidence)return null;
    const checks=[pins.prior===fit,candidate.validation>=1,!!candidate.version,pins.profile===candidate.review];
    return {method:'local-replay',approved:checks.every(Boolean),cohort,prior:fit,samples:checks.length,
      expires:pins.expires,receipt:digest([pins,checks,cohort])};
  }
  for(const slot of lab.bindings){
    const entry=lab.registry.list('operator',slot.connection,{model:slot.model,purpose:'draft',dataClass:'internal',
      scope:lab.host.scope,paid:true,allowNativeOutputLimit:true,maxOutputTokens:100,inputTokens:1,usage:[],requires:['text']}).models[0];
    approved.set(slot.connection,{version:entry.snapshot,profile:entry.review.revision,prior:slot.fit,
      generation:slot.connectionVersion,effort:slot.effort,expires:slot.expires,evidence:slot.evidence});
  }
  const config={host:lab.host,epr:lab.epr,permit,clock,benchmark:replay,
    invalidate:entry=>invalidations.push(entry),...overrides};
  const cycle=adaptiveCycle(config);
  function verify(job,success){
    const facts=independent(success);
    const attempts=lab.epr.read(job.executionId).run.attempts;
    if(!attempts.length||attempts.some(row=>row.cohort!==attempts[0].cohort))delete facts.configuration;
    const proofs=Object.entries(facts).map(([channel,value])=>({
      channel,value,actor:channel==='independent'?'external-reviewer':'fixture-validator',
      at:clock(),source:'fixture',evidence:digest(['fixture',job.executionId,channel,value])
    }));
    return cycle.feedback(job,proofs);
  }
  async function trial(success,change={}){
    const job=lab.next(change);
    const {response}=await cycle.execute(job);
    if(response.status!=='validated')throw Error(response.reason||response.status);
    const assessment=verify(job,success);
    return {job,assessment,decision:lab.epr.read(job.executionId)};
  }
  const update=(job,patch)=>cycle.change(job,{expected:cycle.inspect(job).revision,operation:'configure',patch});
  const approve=job=>{
    const state=cycle.inspect(job);
    return cycle.change(job,{expected:state.revision,operation:'approve',proposal:state.fingerprint});
  };
  return {...lab,cycle,config,approved,invalidations,trial,verify,update,approve};
}
