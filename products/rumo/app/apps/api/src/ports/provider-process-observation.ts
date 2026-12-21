import type {ProcessResourceReceipt,InteractiveProcessResources} from '../execution/process-resource-contract';

export type ProviderProcessContext={
  source:'technical'|'prompt'|'assistance'|'interactive';
  runId?:string|null;
  cardId?:string|null;
  projectId?:string|null;
  actorId?:string|null;
  cardRevision?:number|null;
  agent?:string|null;
  model?:string|null;
  effort?:string|null;
  turn?:number|null;
};
export type ProviderProcessObservation=ProviderProcessContext&{
  id:string;
  status:'completed'|'failed'|'interrupted';
  durationMs:number;
  resources:ProcessResourceReceipt|InteractiveProcessResources|null;
};
export type ProviderProcessObserver=(observation:ProviderProcessObservation)=>Promise<void>|void;
