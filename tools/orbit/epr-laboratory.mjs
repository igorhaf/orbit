import {digest} from './ucs-contract.mjs';
import {performanceRegistry} from './epr.mjs';
import {effectivePolicy} from './mpr-policy.mjs';
import {providerRouter} from './mpr.mjs';
import {routingLaboratory,task,scope} from './mpr-laboratory.mjs';

export function laboratoryWork({job,policy}){
  return {source:'laboratory',agent:'author',definition:digest('doc-v1'),instanceVersion:digest('profile-v1'),
    workingSet:2500,technology:['node','sqlite'],risk:'medium',profile:'engineering',role:'developer',layer:'service',
    contextVersion:digest('ucs-v1'),toolsVersion:digest('tools-v1'),validationVersion:digest('gates-v1'),
    scopeVersion:digest('group-v1'),policy,origin:digest(['source',job.executionId,job.taskId,job.revision])};
}
export function fixtureAuthority({operation,scope,job,tail,work}){
  if(operation==='bind')return {executionId:job.executionId,card:{id:job.taskId,version:job.revision},hash:digest(['cards.evr',job.taskId,tail]),
    route:tail,definition:work.agentDefinition,scopeHash:digest(scope),acl:job.acl};
  return operation==='attest';
}
export async function performanceLaboratory(t,{clock=Date.now,learning,describe=laboratoryWork,
  verify=fixtureAuthority,authorize=()=>true,options={}}={}){
  const gate={attach:async({prior,route})=>({agent:digest(['agent-fixture',route.key]),attempt:(prior?.attempt??0)+1,
    until:clock()+60000,handoff:prior?{hash:digest(['transfer',prior.dispatch])}:null}),confirm:async()=>true,resume:async()=>true};
  const lab=await routingLaboratory(t,{clock,checkpoint:gate,...options});
  const host={db:lab.db,scope:lab.host.scope,principal:lab.host.principal,registry:lab.registry,
    authorize,verify,describe,source:'laboratory',learning,clock};
  const epr=performanceRegistry(host);
  const router=providerRouter({...lab.host,performance:epr});
  const policy=()=>effectivePolicy(lab.host.scope,task,lab.layers).hash;
  let index=0;
  const next=(change={})=>{
    const n=++index;
    return {...task,taskId:'task-'+n,executionId:'run-'+n,...change};
  };
  async function observe(change={}){
    const job=next(change);
    const response=await router.run(job);
    const receipt=epr.ingest(job);
    return {job,response,receipt,detail:epr.read(job.executionId)};
  }
  function assess(job,changes){
    let expected=epr.read(job.executionId).revision;
    for(const [channel,value] of Object.entries(changes)){
      const actor=channel==='independent'?'second-reviewer':channel==='configuration'?'client':'test-runner';
      const proof={channel,value,actor,at:clock(),source:'fixture',expected};
      expected=epr.attest(job.executionId,{...proof,evidence:digest([job.executionId,channel,value,expected])});
    }
    return expected;
  }
  const pin=(key,version)=>lab.state.reviews.get(key)({review:{snapshot:version,window:4096,
    efforts:['low','high'],capabilities:{effort:'supported'}}});
  return {...lab,epr,router,authority:host,next,observe,assess,policy,pin};
}
export const independent=(passed,version='pinned-v1',effort='native')=>({
  configuration:{version,effort},tests:passed,engineering:true,independent:passed,regression:false
});
