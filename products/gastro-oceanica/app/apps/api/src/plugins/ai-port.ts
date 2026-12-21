import type {ModelCatalog, ModelCatalogOption} from '../execution/model-router';
import type {ContextBridgeExecutorHandle} from '../execution/types';
import type {ContextDeliveryContract} from '../execution/context-delivery';
import type {ExecutionUsage, TokenBudgetPlan, UsageCounts} from '../execution/token-budget';
import type {ProviderProcessContext} from '../ports/provider-process-observation';
import type {AssistancePolicyScope,assistanceArchitecturePolicy} from '../orbit-architecture-prompt';

export type {ModelCatalogOption};

export type InteractiveThreadUsage=UsageCounts&{reasoningOutput:number;cacheWriteInput:number|null};
export type AssistanceBudgetReceipt={schemaVersion:1;stage:'assist-text'|'assist-untrusted-text'|'interactive-planning';estimator:'utf8-text-bytes-upper-bound/1'|'utf8-visible-planning-context/1';policy:Omit<ReturnType<typeof assistanceArchitecturePolicy>,'text'>;inputEstimate:number;outputReserve:number;imageBytes:number;state:'planned'|'finished'|'rejected_before_dispatch';usage:ExecutionUsage|null;interactive?:{threadReference:string;turnReference:string|null;providerTotal:InteractiveThreadUsage|null;observedReasoningOutput:number|null;observedCacheWriteInput:number|null;budgetInterrupt?:'not_requested'|'requested'|'acknowledged'|'rejected'|'after_finish'}};


// Optional plugin port; the card domain never invokes a specific AI provider.
export const ORBIT_AI_CARD=Symbol('ORBIT_AI_CARD');
export interface AiCardOperations {
 aiCard(card:string,user:string,body:Record<string,unknown>):Promise<{output:string;items:string[]}>;
 aiComment(card:string,user:string,body:Record<string,unknown>):Promise<{output:string}>;
 aiMerge(user:string,body:Record<string,unknown>):Promise<{title:string;description:string;items:string[]}>;
 aiEmailSummary(user:string,body:Record<string,unknown>,project?:string|null):Promise<{title:string;summary:string;items:string[];due_date:string|null}>;
}

export type PromptFileChange = {path:string;kind:'add'|'delete'|'update';additions:number;deletions:number;diff:string};
export type PromptActivity = {id:string;kind:'command';command:string;output:string;status:'running'|'completed'|'failed';exitCode?:number};
type ProgressDetails = {fileChanges?:Array<Pick<PromptFileChange,'path'|'kind'>>;activity?:PromptActivity};
export type PromptProgress = (message:string,output?:boolean,replace?:boolean,details?:ProgressDetails)=>void;
export type PromptUsageTracking={plan:TokenBudgetPlan;onReceipt:(receipt:ExecutionUsage)=>Promise<void>|void};
export type PromptExecution = { output:string; sessionId:string|null;fileChanges:PromptFileChange[];activities:PromptActivity[] };
export type PromptImage = { name:string; mimeType:string; data:Buffer };
export type AiActivityContext={actorId:string;kind:'card'|'comment'|'planning'|'assistant'|'plugin'|'codex';title:string;projectId?:string|null;cardId?:string|null;sensitiveContent?:boolean};

export const AI_TEXT = Symbol('orbit.ai.text');
export const AI_UNTRUSTED_TEXT = Symbol('orbit.ai.untrusted-text');

export interface TextAssistance extends ModelCatalog {
  complete(instruction: string, model?: string, effort?: string, activity?: AiActivityContext,
    onDelta?: (text:string) => void): Promise<string>;
}

export interface UntrustedTextAssistance extends ModelCatalog {
  isAvailable(): boolean;
  completeUntrustedText(instruction: string, model?: string, effort?: string,
    activity?: AiActivityContext, images?: PromptImage[], policyScope?: AssistancePolicyScope): Promise<string>;
}

export interface PromptExecutor {
  execute(
    instruction: string, projectPath: string, model: string, effort: string,
    progress?: PromptProgress, sessionId?: string | null,
    onSessionId?: (id:string) => Promise<void> | void,
    onHeartbeat?: () => Promise<boolean | void> | boolean | void,
    executionMode?: 'planning' | 'bypass', images?: PromptImage[], writeScope?: string[],
    projectChecks?: string[][], allowQuestions?: boolean, multipleAgents?: boolean,
    contextDelivery?: ContextDeliveryContract, contextBridge?: ContextBridgeExecutorHandle,
    usageTracking?: PromptUsageTracking, registeredReview?: boolean, processContext?:ProviderProcessContext,
  ): Promise<PromptExecution>;
}
