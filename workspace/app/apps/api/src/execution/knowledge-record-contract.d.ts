export type KnowledgeRecordReference = { path: string; hash: string };
export type KnowledgeRecordInput = {
  runtime: string; key: string; category: 'demand' | 'functional' | 'architectural' | 'engineering';
  delivery: unknown; baseline: unknown; sources: KnowledgeRecordReference[];
  context: KnowledgeRecordReference[]; statements: string[];
};
export type KnowledgeRecord = KnowledgeRecordInput & {
  schemaVersion: 1; kind: 'orbit-knowledge-reconciliation'; authority: 'delivery-review-receipt';
  revision: number; previousDigest: string | null; capturedAt: string; contentHash: string; digest: string;
};
export function createKnowledgeRecordContract(hashValue: (value: unknown) => string): {
  recordRoot: string;
  recordDirectory(runtime: string, key: string): string;
  verifyKnowledgeRecord(record: unknown, runtime: string, key: string, digest: string): KnowledgeRecord;
  verifyKnowledgeHistory(records: readonly KnowledgeRecord[]): void;
  buildKnowledgeRecord(input: KnowledgeRecordInput, previous: KnowledgeRecord | undefined, capturedAt: string): KnowledgeRecord;
};

export const functionalCatalogRoot: string;
export function functionalCatalogScope(path: string): string | null | undefined;
export function functionalCatalogDirectory(runtime: string): string;
export function reviewedStatementLines(raw:string,record:KnowledgeRecord):{lines:string[];start:number;end:number;text:string};
export function functionalKnowledgeGraph(catalog:unknown,runtime:string,anchorSourceId:string,references:KnowledgeRecordReference[],relatedSources:{id:string;paths:string[]}[],hashText:(value:string)=>string):{entities:import('./knowledge-graph').KnowledgeGraphEntity[];relations:import('./knowledge-graph').KnowledgeRelation[]};
