import {hashContextValue,type ContextQueue,type ContextSource,type StoredContextManifest} from './context-manifest';

export const discoveryCategories=['technical_observation','dependency_candidate','risk_candidate','hypothesis','incompatibility_report','decision_proposal','documentation_reference'] as const;
export type DiscoveryCategory=typeof discoveryCategories[number];

export type DiscoveryBinding={runtimeId:string;projectId:string;workspaceId:string|null;actorId:string;cardId:string;cardRevision:number;queue:ContextQueue;runId:string;turn:number;manifestId:string;contextFingerprint:string;workerId:string};
export type DiscoveryCapturePolicy={schemaVersion:1;id:'orbit-discovery-capture/1';retention:'explicit_admin_policy';textHandling:'review_required';maxProposals:8;maxStatementBytes:2048};
export type DiscoveryEvidenceRecord={kind:'manifest_source'|'artifact'|'declared_reference';reference:string;hash:string|null;version:string|null;state:'historical_reference'|'verified'|'unverified'|'unavailable'|'changed';location?:{startLine:number;endLine:number}};
export type DiscoveryProposalRecord={category:DiscoveryCategory;statement:string;evidence:DiscoveryEvidenceRecord[];proposalHash:string};
export type DiscoverySubmission={submissionKey:string;artifactId:string;artifactHash:string;origin:'structured_output'|'authorized_submission'|'artifact';executor:string;policy:DiscoveryCapturePolicy;proposals:DiscoveryProposalRecord[]};
export type StoredDiscovery={id:string;schemaVersion:1;captureId:string;position:number;runtimeId:string;projectId:string;workspaceId:string|null;actorId:string;cardId:string;cardRevision:number;queue:ContextQueue;runId:string;turn:number;manifestId:string;contextFingerprint:string;artifactId:string;artifactHash:string;origin:DiscoverySubmission['origin'];executor:string;policy:DiscoveryCapturePolicy;category:DiscoveryCategory;statement:string;proposalHash:string;evidence:DiscoveryEvidenceRecord[];state:'proposed';verification:'review_required';recordedAt:string;compatibility:'historical_not_revalidated';persistence:'persisted';artifactAvailability:'not_revalidated'};
export type DiscoveryReadScope=Pick<DiscoveryBinding,'runtimeId'|'projectId'|'workspaceId'|'actorId'|'queue'|'runId'|'cardId'>;
export type DiscoveryReadFilter={category?:DiscoveryCategory;limit?:number;offset?:number};
export class DiscoveryJournalStoreError extends Error{constructor(readonly code:string){super(code);this.name='DiscoveryJournalStoreError'}}
export function discoveryProposalHash(v:Pick<DiscoveryProposalRecord,'category'|'statement'|'evidence'>){return hashContextValue({category:v.category,statement:v.statement,evidence:v.evidence})}
export type DiscoveryProposalEnvelope={schemaVersion:1;kind:'orbit.discovery.proposals';proposals:Array<{category:DiscoveryCategory;statement:string;evidence:Array<{kind:DiscoveryEvidenceRecord['kind'];reference:string;location?:{startLine:number;endLine:number}}>}>};
export class DiscoveryJournalError extends Error{constructor(readonly code:string){super(code);this.name='DiscoveryJournalError'}}
export type DiscoveryJournalStore={capture:(b:DiscoveryBinding,s:DiscoverySubmission)=>Promise<{status:'persisted'|'duplicate';records:StoredDiscovery[]}>};
export type DiscoveryCaptureAuthority={record:StoredContextManifest;workerId:string;runtimeId:string;signal:AbortSignal;authorize:()=>Promise<void>;observe:(source:ContextSource)=>Promise<ContextSource|null>};
export type DiscoveryCaptureReceipt={schemaVersion:1;state:'disabled'|'absent'|'empty'|'persisted'|'duplicate'|'rejected'|'pending';proposalCount:number;code?:string;artifactAvailability:'host_observed_not_durable';semanticApproval:false};
export type DiscoveryCapturePolicyPort={
  policyForRecord:(record:StoredContextManifest)=>DiscoveryCapturePolicy|null;
  ingestionReviewed:(projectId:string,envelopeHash:string)=>boolean;
  validateEnvelope:(value:unknown)=>DiscoveryProposalEnvelope;
};
export function isDiscoveryReference(value:string){return /^[A-Za-z0-9][A-Za-z0-9_.:@/-]{0,159}$/.test(value)&&!value.includes('..')}
