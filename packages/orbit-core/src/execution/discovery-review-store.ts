import type {ContextQueryResultClient} from './context-manifest';
import type {DiscoveryReviewOrigin,DiscoveryEvidenceCompatibility,DiscoveryReviewCommand,DiscoveryReviewDecision,DiscoveryReviewSnapshot,DiscoveryReviewPolicy,resolveDiscoveryReviewRetry} from './discovery-review';
import type {ResolvedEditorialConditions,EditorialSourceReference} from './discovery-review-sources';
export type {DiscoveryReviewOrigin} from './discovery-review';

export type DiscoveryReviewConnection=ContextQueryResultClient&{release:()=>void};
export type DiscoveryReviewPool={connect:()=>Promise<DiscoveryReviewConnection>};
/** Host-supplied assessment only. Historical Journal evidence is not a positive assessment.
 * This callback and all repository methods confer no authentication/authorization. */
export type DiscoveryReviewEvidenceResolver=(origin:DiscoveryReviewOrigin,db:ContextQueryResultClient)=>Promise<DiscoveryEvidenceCompatibility>;
/** Must lock/version-check the actual authorization records through this transaction.
 * A preflight-only callback does not satisfy this contract. Errors must be safe store errors. */
export type DiscoveryReviewTransactionGuard=(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin,operation:'read'|'decide'|'publish',command?:DiscoveryReviewCommand)=>Promise<void>;
export type PersistedDiscoveryReview={decision:DiscoveryReviewDecision;state:DiscoveryReviewSnapshot['state'];evidenceCompatibility:DiscoveryEvidenceCompatibility;policy:DiscoveryReviewPolicy}
export type DiscoveryPublicationRecord={
 schemaVersion:1;discoveryId:string;reviewRevision:number;decisionHash:string;proposalHash:string;
 runtimeId:string;projectId:string;workspaceId:string|null;actorId:string;cardId:string;cardRevision:number;
 queue:DiscoveryReviewOrigin['queue'];runId:string;turn:number;manifestId:string;artifactHash:string;
 category:string;statement:string;policyReference:EditorialSourceReference;evidenceReference:EditorialSourceReference;
 publishedBy:string;publishedAt:string;
};
export type DiscoveryPublication={record:DiscoveryPublicationRecord;contentHash:string};
export type DiscoveryPublicationGuard=(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin)=>Promise<void>;

export class DiscoveryReviewStoreError extends Error{constructor(readonly code:string){super(code);this.name='DiscoveryReviewStoreError'}}
export interface DiscoveryReviewStore {
 record(origin:DiscoveryReviewOrigin,command:DiscoveryReviewCommand,policy:DiscoveryReviewPolicy|null):Promise<ReturnType<typeof resolveDiscoveryReviewRetry>>;
 current(origin:DiscoveryReviewOrigin,policy:DiscoveryReviewPolicy|null):Promise<DiscoveryReviewSnapshot>;
 history(origin:DiscoveryReviewOrigin):Promise<PersistedDiscoveryReview[]>;
 publish(origin:DiscoveryReviewOrigin,actorId:string,expectedRevision:number):Promise<DiscoveryPublication>;
 currentPublication(origin:DiscoveryReviewOrigin):Promise<DiscoveryPublication|null>;
 publicationHistory(origin:DiscoveryReviewOrigin):Promise<DiscoveryPublication[]>;
}
export type DiscoveryReviewStoreFactory=(evidence?:DiscoveryReviewEvidenceResolver,authorize?:DiscoveryReviewTransactionGuard,conditions?:(db:ContextQueryResultClient,origin:DiscoveryReviewOrigin)=>Promise<ResolvedEditorialConditions>,assertLocalScopeBeforeCommit?:()=>undefined,publicationGuard?:DiscoveryPublicationGuard)=>DiscoveryReviewStore;
