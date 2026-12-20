export const contextBridgeProtocol='orbit-context-bridge/1' as const;
export type ContextBridgeKnowledgePolicy={schemaVersion:1;maxQueryBytes:number;maxResults:number;semanticModel?:string;history?:true};
export type ContextBridgeLimits={maxRequests:number;maxResponseBytes:number;maxTotalBytes:number;requestTimeoutMs:number;maxConcurrent:number;maxSources:number;maxDependencyDepth:number;maxRequestBytes?:number};
export const contextBridgeCapabilities=['context.describe','sources.list','sources.read','context.compatibility','sources.dependencies'] as const;
export type ContextBridgeCapability=typeof contextBridgeCapabilities[number]|'knowledge.search'|'knowledge.history';
export type ContextBridgeKnowledgeAudit={schemaVersion:1;queryHash:string;corpusHash:string;policy:string;found:number;returned:number;omitted:number;remainingBytes?:number;sources:Array<{sourceId:string;sourceIdentityHash:string;sourceHash:string|null;sourceVersion:string|null}>};
export type ContextBridgeAuditEvent={phase:'bridge_created'|'request_received'|'authorized'|'response_prepared'|'response_emitted'|'delivery_unverified'|'denied'|'closed'|'revoked';requestId?:string;capability?:ContextBridgeCapability;sourceId?:string;sourceIdentityHash?:string;sourceHash?:string|null;sourceVersion?:string|null;status?:string;reason?:string;responseHash?:string;returnedBytes?:number;chargedBytes?:number;observedAt:string;knowledge?:ContextBridgeKnowledgeAudit};
export type StoredBridgeAuditEvent={
  id:string;sequence:string;bridgeId:string;manifestId:string;
  contextFingerprint:string;event:ContextBridgeAuditEvent;recordedAt:string;
};
