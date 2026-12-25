import {channel} from 'node:diagnostics_channel';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {sourceComposition,head,git,hash,stamp,fingerprint,requireState,createVersionManifest} from './generation-baseline.mjs';
import {inventoryAt,dependencyPlan,globalEvidence,validationPolicy,reconcileCandidate,globalEvent,
  globalProjection,analyzerPolicy} from './global-reconciliation.mjs';
import {persist,journal} from './generation-store.mjs';

// Only the throwaway supervisor imports this module. Production never accepts
// this policy, local credentials, partial projections or the laboratory target.
export function laboratoryGate({root,repo,origin,baseline,seed,observed,plan,authority,result,request,service,artifact,home}){
  const started=performance.now(),cpu=process.cpuUsage();
  // Observe the synchronous Forge decision. The fixture health checker and
  // PostgreSQL are outside this scope. No URL, key or request body is logged.
  const counters={calls:0,tokens:0};
  function count(){ counters.calls++; counters.tokens=null; }
  const transports=['undici:request:create','http.client.request.start'].map(channel);
  const initial=inventoryAt(repo,plan);
  const config=fingerprint([seed.configuration,process.versions.node]);
  const validation={verifier:'local-host-observer',configuration:config,defaults:'contracts-and-service/v1',components:{},
    acceptance:fingerprint(['registry','health','source','contracts','migration','plugin-compatibility','regression'])};
  const basePlan=dependencyPlan(initial.components,{},validationPolicy({...validation,now:Date.now()}));
  const before=fingerprint(observed);
  function proof(row,tests){
    const testedAt=Date.now();
    return {key:row.key,testedAt,expires:testedAt+3600000,verifier:validation.verifier,status:'passed',
      evidence:fingerprint({key:row.key,tests}),tests};
  }
  const passed=(id,value)=>({id,status:'passed',evidenceHash:fingerprint(value)});
  const matrix=globalEvidence(basePlan,{},row=>{
    requireState(observed.length===2 && observed.every(host=>host.revision===seed.commit &&
      host.artifact===seed.artifact && host.receipt) && !initial.composition.differences.length,'unobserved-origin');
    return proof(row,[passed('BSM-observed',observed),passed('catalog-and-projection',[row.source,row.contract])]);
  }).map(row=>({...row,release:{commit:seed.commit,version:seed.version,tag:seed.tag,artifact:seed.artifact}}));
  const prior={baseline:baseline.manifest,composition:initial.composition,matrix,matrixHash:fingerprint(matrix)};
  const anchor=fingerprint({manifest:baseline.manifest,composition:initial.composition.hash,matrix:prior.matrixHash});
  prior.anchor=anchor;
  const policy={stage:'laboratory',previousScope:initial.components.map(row=>row.id),originDigest:anchor,approvedFiles:request.files.concat(result.files.filter(file=>file.startsWith('docs/architecture/value/'))).sort(),
    gate:result.gate,impact:result.gate.impact.impactDigest,topology:plan,architecture:initial.architecture,registry:initial.topology,validation};
  const desired={authority:'approved',status:'aligned',revision:result.commit,hash:null,impactDigest:policy.impact};
  const state={...baseline,evidence:before,checkedAt:Date.now(),hash:initial.composition.hash,healthy:true};
  const environment={stage:'laboratory',approver:authority.approver,supervisor:authority.supervisor};
  const events=[];
  function reconcile(candidate){
    for(const port of transports)port.subscribe(count);
    try{
      const approval=decide(candidate);
      requireState(counters.calls===0,'outgoing-request-during-reconciliation');
      return approval;
    }finally{for(const port of transports)port.unsubscribe(count);}
  }
  function decide(candidate){
    const body=candidate.payload;
    const image=JSON.parse(artifact);
    requireState(image.commit===body.commit && image.version===body.version && hash(artifact)===body.artifact &&
      service.length===2 && service.every(slot=>slot.ok),'unverified-executable');
    const outputs={...image.modules,...image.consumerChecks};
    const measure={artifact:hash(artifact),artifacts:{},targets:[...new Set(Object.keys(outputs).map(key=>key.split('/')[0]))],verified:true};
    for(const runtime of measure.targets){
      const output=Object.entries(outputs).filter(([path])=>path.startsWith(runtime+'/'));
      requireState(output.length>=2 && output.every(([,code])=>typeof code==='string' && code.trim()),'incomplete-consumer-output');
    }
    const validationTests=result.gate.verification.map(check=>({id:check.id,status:check.status,evidenceHash:check.evidenceHash}));
    const signed=reconcileCandidate({baseline,prior,observed:state,desired:{...desired,hash:body.composition.hash},
      root,candidate,policy,measure,validator:row=>{
        requireState(row.source && row.contract && !body.composition.differences.length && validationTests.length,
          'local-contract-or-regression-required');
        if(row.kind==='application' && row.changed){
          requireState(measure.targets.includes(row.runtime),'missing-checked-projection');
          measure.artifacts[row.id]=fingerprint(Object.entries(outputs).filter(([path])=>path.startsWith(row.runtime+'/')));
        }else if(row.changed){
          measure.artifacts[row.id]=fingerprint({source:row.source,commit:body.commit,contract:row.contract});
        }
        return proof(row,[passed('contract-integrity',[row.source,row.contract,row.dependencies]),
          ...validationTests,passed('service-readiness',service)]);
      }});
    const approval={body:signed,...authority.approve(signed)};
    Object.assign(state,{policy:signed.payload.policy,desired:signed.payload.desired,contract:signed.payload.contract,
      impact:signed.payload.analysis.revision,live:before});
    return approval;
  }
  function observe(manifest){
    const body=manifest.payload;
    const tree=origin.resolveProof();
    requireState(tree.manifest===baseline.manifest && tree.baseline===baseline.baseline &&
      head(root)===body.commit && hash(artifact)===body.artifact &&
      stamp(join(home,'artifacts',body.artifact+'.json'))===body.artifact &&
      git(repo,'rev-parse','refs/heads/'+body.branch)===body.commit,'live-candidate-drift');
    return {...state,...tree};
  }
  function record(manifest,stage,targets,baselineId,blockers=[]){
    const payload=manifest.payload.reconciliation.body.payload;
    const consumed=process.cpuUsage(cpu);
    const event=globalEvent(payload,{stage,baseline:baselineId,targets,blockers,started,
      measured:{cpuMicros:consumed.user+consumed.system,...counters,source:'node-http-and-undici-during-sync-grg'}});
    const receipt=journal(home).append('global-reconciliation',{observation:event});
    events.push({...event,digest:receipt.digest});
    return event;
  }
  return {reconcile,observe,record,summary:()=>({events,projection:globalProjection(events),baseline:baseline.manifest,
    authority:false,scope:'laboratory',historical:analyzerPolicy().R10})};
}
