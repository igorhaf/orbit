import {digest,validateEnvelope} from './ucs-contract.mjs';
import {ensure} from './mpr-policy.mjs';

// Read with the object's own authority. Only hashes and version identifiers
// cross into the registry. The host reauthorizes the link at synchronous bind.
export async function executionLink({scope,job,cards,runner,agents,cardScope}){
  const state=await runner.read(job.executionId);
  const {identity}=state;
  ensure(identity.executionId===job.executionId&&identity.cardId===job.taskId&&identity.revision===job.revision&&
    digest(state.scope)===digest(scope)&&identity.objective===job.contextHash&&state.attempt>0&&
    Object.values(state.effects).every(effect=>effect.status==='confirmed'),'unconfirmed-execution');
  ensure(cardScope.projectId===scope.projectId&&cardScope.workspaceId===scope.workspaceId&&
    cardScope.runtimeId===scope.runtimeId,'foreign-card-scope');
  const entries=(await cards.history(job.taskId)).map(validateEnvelope)
    .filter(body=>digest(body.scope)===digest(cardScope)&&body.payload.card.version===job.revision);
  const snapshot=entries.find(body=>body.type==='cards.snapshot'&&body.payload.card.id===job.taskId);
  const evr=entries.find(({type,payload})=>type==='cards.evr'&&payload.executionId===job.executionId&&
    payload.attempt===state.attempt&&payload.card.id===job.taskId);
  ensure(snapshot&&evr&&evr.payload.snapshotHash===snapshot.hash&&evr.payload.contextHash===job.contextHash&&
    evr.payload.baseline===identity.baseline,'unlinked-evr');
  const proofs=[];
  for(let attempt=1;attempt<=state.attempt;attempt++){
    const agent=await agents.read(job.executionId,attempt);
    ensure(agent.executionId===job.executionId&&agent.cardId===job.taskId&&agent.cardRevision===job.revision&&
      digest(agent.scope)===digest(scope)&&agent.attempt===attempt&&agent.instance===job.instanceKey&&
      agent.policy===identity.policy&&agent.principal===identity.agent,'foreign-agent');
    proofs.push({receipt:digest(agent),definition:agent.definition,instanceVersion:agent.configuration});
  }
  const link={card:evr.payload.card,executionId:job.executionId,hash:evr.hash,scopeHash:digest(scope),
    acl:job.acl,definition:proofs[0].definition};
  return ({operation,work,tail,receipts})=>{
    ensure(operation==='bind'&&work.origin&&identity.policy===work.policy&&identity.agent===work.agent&&
      work.instanceVersion===proofs[0].instanceVersion&&receipts.length===proofs.length&&
      proofs.every((proof,index)=>proof.receipt===receipts[index]&&proof.definition===work.agentDefinition&&
        proof.instanceVersion===work.instanceVersion),'unbound-attempt');
    return {...link,route:tail};
  };
}
