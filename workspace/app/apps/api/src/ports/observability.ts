export const productObservabilityPath='/internal/forge/observability';
export const productObservabilityAudience='orbit-forge-observability';
export const productObservabilitySchema='orbit-observability-source/1';
export type RuntimeIoSample={source:'linux-proc-self-io';readBytes:number;writeBytes:number;logicalReadBytes:number;logicalWriteBytes:number};
export type RuntimeResourceSample={source:'node-api-process';observedAt:string;rssBytes:number;heapUsedBytes:number;heapTotalBytes:number;externalBytes:number;cpuUserMicros:number;cpuSystemMicros:number;uptimeSeconds:number;io?:RuntimeIoSample};
export type ResourceScope={cardId?:unknown;runId?:unknown;boardId?:unknown;cardScope?:unknown;component?:unknown;agent?:unknown;model?:unknown;operationMode?:unknown;subsystem?:unknown};
export type ObservabilityOperationMode='deterministic'|'assisted'|'unknown';

export type ModelCostReceipt={eventId:string;product:string;cardId:string|null;runId:string|null;model:string|null;observedAt:string;estimatedCost:number|null;unit:null;kind:'model_router_estimate'};

export type BudgetWindowMetric = {
  attempts:number; planned:number; measured:number; partial:number; unknown:number; notUsed:number; blocked:number;
  estimatedInput:number|null; estimatedOutput:number|null; observedInput:number|null; observedOutput:number|null; observedCachedInput:number|null;
};
export type CompactionCounters=Record<string,{sum:number|null;known:number;latest:number|null;latestAt:string;max?:number|null}>;
