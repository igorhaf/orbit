import type {BypassOptions,Step} from '../delivery/contracts';
import {uid,record} from './delivery-input';
import type {DeliveryRun,PersistedDeliveryStep} from '../ports/delivery-run';

export function deliveryBypassOptions(value:unknown):BypassOptions{
  const options=value===undefined?{}:record(value) as BypassOptions;
  for(const [key,item] of Object.entries(options)){
    if(!['allWorkflowPolicies','approvals','tests','promotions','deployments','gates','steps'].includes(key)||key==='steps'&&(!Array.isArray(item)||item.some(entry=>typeof entry!=='string'||!uid(entry)))||key!=='steps'&&typeof item!=='boolean')throw new Error('Opção de bypass inválida.');
  }
  return options;
}
export function validateDeliveryDependencies(steps:Step[]){
  const positions=new Map(steps.map((step,index)=>[step.id,index]));
  for(const step of steps)for(const requirement of step.requires)if(requirement.startsWith('steps.')){
    const producer=requirement.split('.')[1];
    if(!positions.has(producer)||positions.get(producer)!>=step.position)throw new Error(`Dependência inválida em ${step.name}: ${requirement}`);
  }
}
export function validateRunSteps(run:DeliveryRun,steps:PersistedDeliveryStep[]){
  if(!steps.length||steps.some(row=>!row.step_id||row.step_snapshot.id!==row.step_id||row.step_snapshot.pipeline_id!==run.pipeline_id))throw new Error('Snapshot dos steps da execução indisponível.');
}
