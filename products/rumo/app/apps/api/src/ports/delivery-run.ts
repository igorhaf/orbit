import type {BypassOptions,RunContext,RunMode,Step,StepHandler,StepResult,StepStatus} from '../delivery/contracts';

export type DeliveryRun={id:string;pipeline_id:string;project_id:string;card_id:string|null;triggered_by:string;trigger_type:string;trigger_key:string|null;mode:RunMode;status:string;context:RunContext;bypass_options:BypassOptions;bypass_reason:string|null;current_step_id:string|null};
export type DeliveryPipeline={id:string;project_id:string;enabled:boolean;execution_policy:Record<string,unknown>;owner_id:string};
export type PreparedDeliveryRun={pipeline:DeliveryPipeline;userId:string;cardId:string|null;mode:RunMode;options:BypassOptions;reason:string|null;context:RunContext;steps:Step[];bypassedSteps:string[]};
export type DeliveryTarget={environment_id:string;server_id:string|null;repository_id:string|null;git_remote_id:string|null;git_branch:string|null};
export type PersistedDeliveryStep={step_id:string|null;step_snapshot:Step;status:StepStatus};
export interface DeliveryRunStore {
  steps(pipelineId:string):Promise<Step[]>;
  target(targetId:string,projectId:string,userId:string):Promise<DeliveryTarget|null>;
  cardProject(cardId:string,userId:string):Promise<{project_id:string|null}|null>;
  create(input:PreparedDeliveryRun):Promise<DeliveryRun>;
  claim(runId:string):Promise<DeliveryRun|null>;
  runSteps(runId:string):Promise<PersistedDeliveryStep[]>;
  bypassStep(run:DeliveryRun,step:Step):Promise<void>;
  beginStep(run:DeliveryRun,step:Step):Promise<void>;
  nextAttempt(runId:string,stepId:string,attempt:number):Promise<void>;
  requestApproval(run:DeliveryRun,step:Step):Promise<void>;
  completeStep(run:DeliveryRun,step:Step,result:StepResult,context:RunContext,attempt:number):Promise<void>;
  failStep(run:DeliveryRun,step:Step,message:string):Promise<void>;
  failRun(run:DeliveryRun,message:string,onlyRunning:boolean):Promise<void>;
  completeRun(run:DeliveryRun):Promise<void>;
  decide(userId:string,runId:string,approve:boolean,prepare:(step:Step)=>Promise<string|null>):Promise<void>;
  detail(userId:string,runId:string):Promise<(DeliveryRun&{steps:Record<string,unknown>[];approvals:Record<string,unknown>[];audit:Record<string,unknown>[]})|null>;
  list(userId:string,projectId:string):Promise<Record<string,unknown>[]>;
  cancel(userId:string,runId:string):Promise<boolean>;
  queued():Promise<{id:string}[]>;
}
export interface DeliveryExecutionHost {
  pipeline(id:string,user:string):Promise<DeliveryPipeline>;
  project(id:string,user:string):Promise<unknown>;
  canBypass(user:string):Promise<boolean>;
  validate(step:Step):StepHandler;
  handler(type:string):StepHandler;
  deployment(id:string):unknown;
  promotion(id:string):unknown;
  repository(id:string,user:string,project:string):Promise<{id:string;branches:string[]}>;
  remote(id:string,repository:string):Promise<unknown>;
  server(id:string,user:string):Promise<unknown>;
  redact(user:string,value:string):Promise<string>;
  redactor(user:string):Promise<(value:string)=>string>;
}
