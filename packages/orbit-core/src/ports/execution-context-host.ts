import type {ContextJson,ContextManifest,ContextObject,ContextQueryClient,StoredContextManifest} from '../execution/context-manifest';
import type {ContextBridgeExecutorHandle} from '../execution/types';
import type {ContextBridgeLimits,ContextBridgeKnowledgePolicy} from '../execution/context-bridge-contract';
import type {Project,ProjectRegistry} from '../execution/project-registry';
import type {PluginCatalogPort} from './plugin-registry';
import type {WorkspaceWriteLease} from './workspace-write-lease';
import type {DiscoveryCaptureReceipt,DiscoveryReadFilter,StoredDiscovery,DiscoveryEvidenceRecord} from '../execution/discovery-journal-contract';

export type ContextBridgeHostPolicy={schemaVersion:1;protocol:'orbit-context-bridge/1';transport:'local-bound-adapter';codexIntegration:'not_homologated'|'stdio_peer_bound';limits:ContextBridgeLimits;knowledge?:ContextBridgeKnowledgePolicy};
export type PromptBridgePolicyReader=(compilation:ContextJson|undefined,knowledgeMetadata?:ContextJson,captured?:ContextBridgeHostPolicy)=>ContextBridgeHostPolicy|null;
export type CurrentContextCard={id:string;card_revision:number;workspace_id?:string|null;title:string|null;description:string|null};
export type BridgeAuthority=Pick<WorkspaceWriteLease,'owner'|'signal'|'assertActive'>;
export type OpenContextBridgeInput={db:ContextQueryClient;projects:ProjectRegistry;plugins:PluginCatalogPort;record:StoredContextManifest;project:Project;signal:AbortSignal;card:()=>Promise<CurrentContextCard>} & (
  {lease:WorkspaceWriteLease;workerId:string;remote?:never}|{remote:BridgeAuthority;lease?:never;workerId?:never});
export type OpenedContextBridge={handle:ContextBridgeExecutorHandle;close(reason?:string):Promise<void>};
export type CaptureExecutionDiscoveriesInput={db:ContextQueryClient;projects:ProjectRegistry;record:StoredContextManifest|null;project:Project;lease:WorkspaceWriteLease;workerId:string;signal:AbortSignal;output:unknown;authorizeCard:()=>Promise<{id:string;card_revision:number;workspace_id?:string|null}>};
export type DiscoveryCaptureSummary={state:'unavailable_or_not_recorded'}|{schemaVersion:1;manifestId:string|null;turn:number|null;receipts:Array<{state:DiscoveryCaptureReceipt['state'];proposalCount:number;code?:string;semanticApproval:false}>;scope:'last_host_receipt_not_global_history'};
export type DiscoveryHistory={schemaVersion:1;latestCapture:DiscoveryCaptureSummary;records:Array<Omit<StoredDiscovery,'statement'|'evidence'>&{statement:string|null;statementVisibility:'reviewed_for_ingestion_not_semantically_approved'|'withheld_pending_authorized_review';evidence:Array<DiscoveryEvidenceRecord&{recordedState:DiscoveryEvidenceRecord['state'];availability:'not_revalidated'}>;semanticApproval:false}>;countsByCategory:Record<string,number>;countsScope:'returned_page_only';limit:number;offset:number;hasMore:boolean;state:'proposed';compatibility:'historical_not_revalidated';approvalWorkflow:'not_implemented'};

export interface ExecutionContextHost {
  cardBridgePolicy(compilation:ContextJson|undefined,env?:NodeJS.ProcessEnv,knowledgeMetadata?:ContextJson):ContextBridgeHostPolicy|null;
  bridgePolicyForManifest(manifest:ContextManifest|null):ContextBridgeHostPolicy|null;
  bridgeConfiguration(configuration:ContextObject,policy:ContextBridgeHostPolicy|null):ContextObject;
  openBridge(input:OpenContextBridgeInput):Promise<OpenedContextBridge>;
  discoveryConfiguration(configuration:ContextObject,projectId:string,captured?:Pick<StoredContextManifest,'manifest'>|null):ContextObject;
  captureDiscoveries(input:CaptureExecutionDiscoveriesInput):Promise<DiscoveryCaptureReceipt[]>;
  readDiscoveries(db:ContextQueryClient,record:StoredContextManifest,actorId:string,filter?:DiscoveryReadFilter):Promise<DiscoveryHistory>;
}
