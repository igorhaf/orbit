import type {PromptCommitMetadata} from '../../prompt-result';
import type {ContextManifest,ContextManifestRepository,StoredContextManifest} from '../../execution/context-manifest';
import type {PriorBudgetAttempt} from '../../execution/token-budget';
import type {PromptActivity,PromptFileChange,PromptUsageTracking} from '../ai-port';

export type PromptArtifacts={fileChanges:PromptFileChange[];activities:PromptActivity[]};
export type CompletedPrompt=PromptArtifacts&{output:string;summary:string|null;sessionId:string|null;commit:PromptCommitMetadata};
export type CardPromptLock={status:'retry'|'inactive'}|{status:'acquired';release():Promise<void>};
export type CardPromptReply={cardId:string;userId:string;authorLabel:string;commentId:string;body:string};

/** Persistence and ownership fencing for one admitted prompt run. */
export interface CardPromptRunStore {
  status():Promise<string|undefined>;
  ownedStatus():Promise<string|undefined>;
  isActive():Promise<boolean>;
  isRunning():Promise<boolean>;
  heartbeat():Promise<void>;
  providerHeartbeat():Promise<boolean>;
  tryCardLock(cardId:string,onLost:()=>void):Promise<CardPromptLock>;
  recordCoordination(state:object):Promise<void>;
  previousSession(cardId:string,projectId:string,revision:number):Promise<string|undefined>;
  claim(prompt:string):Promise<boolean>;
  recordPrompt(prompt:string):Promise<void>;
  recordSession(sessionId:string):Promise<void>;
  persistProgress(output:string|null,files:string|null,activities:string|null):Promise<void>;
  waitForAnswer(question:string,sessionId:string|null,artifacts:PromptArtifacts):Promise<boolean>;
  complete(result:CompletedPrompt,reply?:CardPromptReply):Promise<void>;
  projectPath(projectId:string,userId:string):Promise<string|undefined>;
  fail(message:string):Promise<boolean>;
  completeCommentJob(commentId:string):Promise<void>;
  failCommentJob(commentId:string,message:string):Promise<void>;
}

/** The store seals the review attempt under the same Card lock and transaction
 * as its budget history. Application code builds the immutable manifest. */
export interface CardPromptReviewStore {
  isOwned(runId:string,workerId:string,cardRevision:number|null):Promise<boolean>;
  permissions(cardId:string):Promise<string[]|undefined>;
  admit(parent:StoredContextManifest,workerId:string,repository:Pick<ContextManifestRepository,'store'>,build:(attempts:PriorBudgetAttempt[])=>ContextManifest):Promise<StoredContextManifest>;
  usageTracking(record:StoredContextManifest):PromptUsageTracking|undefined;
}
