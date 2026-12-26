import {digest} from './ucs-contract.mjs';
import {ensure} from './mpr-policy.mjs';

// The router requests a lease only for inference. The queue and its authority
// remain in G16. The principal's definition and namespace remain in G17.
export function routingCheckpoint({runner,agents,verify,scope,clock=Date.now}){
  const complete=state=>Object.values(state.effects).every(effect=>effect.status==='confirmed');
  const current=(state,task)=>{
    ensure(state.identity.executionId===task.executionId&&state.identity.cardId===task.taskId&&
      state.identity.revision===task.revision&&digest(state.scope)===digest(scope),'checkpoint-identity');
    ensure(complete(state),'reconcile-effects');
  };
  const owner=slot=>'mpr-'+digest([slot.connection,slot.connectionVersion,slot.model,slot.effort]).slice(0,40);
  const leaseMs=600000;
  return {
    async attach({job,identity,receipt,route,previous,stage,packet,prior}){
      const run=job.executionId;
      let state=await runner.read(run);
      current(state,job);
      const target=!previous&&job.preparer?job.preparer:owner(route);
      let handoff=null;
      if(previous){
        const sender=prior.attempt===1&&job.preparer?job.preparer:owner(previous);
        ensure(state.phase==='running'&&state.lease?.owner===sender&&state.attempt===prior.attempt,'handoff-state');
        ensure(state.budget>0,'handoff-budget');
        const checkpoint=digest({identity,prior,effects:state.effects,receipts:state.receipts});
        const options={context:packet.hash,next:receipt,checkpoint,code:state.identity.baseline,recipient:target,
          reason:prior.code==='rate-limited'?'limit':stage==='correction'?'operator':'interrupted'};
        state=await runner.handoff(run,state.sequence,sender,options);
        const expected=state.handoffHash;
        state=await runner.lease(run,state.sequence,target,leaseMs);
        state=await runner.receive(run,state.sequence,target,expected,document=>
          document.context===packet.hash&&document.checkpoint===checkpoint&&document.next===receipt&&
          document.code===state.identity.baseline&&document.effects.every(effect=>effect.status==='confirmed')&&
          verify({operation:'receive',job,route,previous,document,receipt})===true);
        handoff={hash:expected,checkpoint,context:packet.hash,code:options.code,
          effectCount:Object.keys(state.effects).length,previous:previous.key,recipient:route.key};
      }else{
        ensure(state.phase==='context-resolved'&&state.attempt===1,'checkpoint-phase');
        state=await runner.lease(run,state.sequence,target,leaseMs);
        for(const phase of ['routed','queued','running'])
          state=await runner.transition(run,state.sequence,target,phase,{receipt});
      }
      current(state,job);
      const instance=await agents.capture({executionId:run,sequence:state.sequence,instanceKey:job.instanceKey,
        route:{provider:route.provider,model:route.model,effort:route.effort}});
      ensure(instance.principal===state.identity.agent&&instance.attempt===state.attempt,'agent-changed');
      const effectId='inference-'+state.attempt;
      ensure(!Object.hasOwn(state.effects,effectId),'duplicate-effect');
      state=await runner.reserveEffect(run,state.sequence,target,effectId,receipt);
      return {owner:target,sequence:state.sequence,effectId,attempt:state.attempt,agent:digest(instance),handoff,
        until:state.lease.until,checkpoint:digest(state)};
    },
    async confirm({job,binding,result}){
      const run=job.executionId;
      const state=await runner.read(run);
      ensure(state.lease?.owner===binding.owner&&state.sequence===binding.sequence&&
        digest(state)===binding.checkpoint,'checkpoint-changed');
      const next=await runner.confirmEffect(run,state.sequence,binding.owner,binding.effectId,result);
      current(next,job);
      return next.sequence;
    },
    async resume(job,binding,receipt){
      const state=await runner.read(job.executionId);
      current(state,job);
      ensure(state.phase==='running'&&state.lease?.owner===binding.owner&&state.lease.until>clock()&&
        state.attempt===binding.attempt&&state.effects[binding.effectId]?.receipt===receipt,'reconcile-effects');
      return state.sequence;
    }
  };
}
