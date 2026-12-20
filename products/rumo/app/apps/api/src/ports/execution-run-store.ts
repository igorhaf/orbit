import type {PoolClient,QueryResultRow} from 'pg';
import type {RevisionFreshness} from '../domain/card-revision';
import type {DevelopmentFacetSnapshot} from '../domain/development-facet';
import type {ExecutionConfig,ExecutionResult} from '../execution/types';
import type {ForgeRunDispatch} from '../execution/forge-run-contract';

/** Checkout identity belongs to the host/Core, never to an agent's prompt. */
export type IsolatedCheckoutRequest={
  version:1;mode:'isolated';projectId:string;workspaceId?:string;sourceRoot:string;repositoryRoot:string;
  projectSubdirectory:string;commonDir:string;reference:string;branch:string|null;baseCommit:string;
  sourceIdentity:PhysicalIdentity;repositoryIdentity:PhysicalIdentity;commonIdentity:PhysicalIdentity;capturedAt:string;
};
export type PhysicalIdentity={dev:number;ino:number};
export type Run={worker_id?:string|null;card_revision?:number|null;id:string;card_id:string;project_id:string;user_id:string;agent:string|null;executor:string;action:string;status:string;stage:string;input:{config:ExecutionConfig;card:{id:string;title:string;description?:string;card_revision?:number};development_facet?:DevelopmentFacetSnapshot;resources?:unknown;checkout_request?:IsolatedCheckoutRequest;context_manifest_id?:string;selected_model?:string|null;requested_model?:string|null;execution_decision?:unknown;execution_snapshots?:Record<string,unknown>;execution_recovery?:import('../execution/execution-recovery').RecoveryAttempt;recovery_policy?:import('../execution/execution-recovery').RecoveryPolicy};cancel_requested:boolean};
export type WorkspaceRunInput=ForgeRunDispatch;
export type WorkspaceRun={source_run_id:string;source_card_id:string;source_project_id:string;actor_id:string;forge_project_id:string;card_revision:number;context_manifest_id:string;context_manifest_hash:string;prompt_hash:string;dispatch_digest:string;input:WorkspaceRunInput;status:string;stage:string;worker_id:string|null;cancel_requested:boolean};

export interface RunStore {
  history(cardId:string):Promise<QueryResultRow[]>;
  detail(id:string):Promise<Run&{current_card_revision:number;freshness:RevisionFreshness}|null>;
  readonly workerId:string;
  enqueue(client:PoolClient,card:{id:string;title:string;card_revision:number},user:string,config:ExecutionConfig,key:string,facet:DevelopmentFacetSnapshot,checkoutRequest?:IsolatedCheckoutRequest,onInserted?:(client:PoolClient,run:Run)=>Promise<void>):Promise<Run>;
  log(client:PoolClient,id:string,stage:string,message:string):Promise<void>;
  claim():Promise<Run|undefined>;
  stage(id:string,stage:string,message:string):Promise<void>;
  finish(run:Run,status:'success'|'failed'|'cancelled',output?:ExecutionResult,error?:string,after?:(client:PoolClient)=>Promise<void>):Promise<void>;
}
export type WorkspaceRunOutput={summary:string;outputs:{type:string;label?:string;value:unknown}[];fileScopeEvidence?:unknown};
export type WorkspaceRunDetail={id:string;status:string;stage:string;output:unknown;error:string|null;created_at:string;started_at:string|null;finished_at:string|null;logs:{id:string|number;stage:string;message:string;created_at:string}[];logsCursor:string;logsHasMore:boolean};
export interface WorkspaceRunStore {
  readonly workerId:string;
  enqueue(input:WorkspaceRunInput,forgeProjectId:string):Promise<WorkspaceRun>;
  claim():Promise<WorkspaceRun|undefined>;
  stage(id:string,stage:string,message:string):Promise<void>;
  heartbeat(id:string,signal:AbortController):Promise<void>;
  finish(id:string,status:'success'|'failed'|'cancelled',output?:WorkspaceRunOutput,error?:string):Promise<void>;
  cancel(actorId:string,sourceRunId:string,forgeProjectId:string):Promise<{source_run_id:string;status:string}|null>;
  detail(actorId:string,sourceRunId:string,forgeProjectId:string,afterLogId?:string):Promise<WorkspaceRunDetail|null>;
}
