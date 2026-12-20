import type {ContextSource} from '../execution/context-manifest';
import type {KnowledgeRecord} from '../execution/knowledge-record-contract';
import type {KnowledgeRevisionComparison} from '../execution/knowledge-consistency';
import type {KnowledgeSemanticCandidates} from '../execution/knowledge-semantics';
import type {HistoricalKnowledgeRequest,HistoricalKnowledgeResult} from '../execution/knowledge-history-contract';

export const KNOWLEDGE_RECORD_ACCESS=Symbol.for('orbit.knowledge-record-access');
export class HistoricalKnowledgeUnavailable extends Error {}
export type CurrentKnowledgeRecord={record:KnowledgeRecord;path:string;rawHash:string;text:string;comparison?:KnowledgeRevisionComparison;semanticCandidates?:KnowledgeSemanticCandidates};

/** Versioned knowledge and authorized resource reads are supplied by the host. */
export interface KnowledgeRecordAccess {
  isKnowledgeReferencePath(path:string):boolean;
  assertFunctionalCatalogScope(path:string,runtime:string):void;
  assertKnowledgeRecordReference(reference:string,runtime:string):void;
  functionalCatalogDirectory(runtime:string):string;
  functionalKnowledgeGraph:typeof import('../execution/knowledge-record-contract').functionalKnowledgeGraph;
  readScopedKnowledgeResource(root:string,path:string,runtime:string,maxFileBytes?:number):Promise<string>;
  readCurrentKnowledgeRecord(root:string,reference:string,runtime:string,baselineDigest?:string,includeSemanticCandidates?:boolean):Promise<CurrentKnowledgeRecord|null>;
  readReviewedFunctionalCatalog(root:string,runtime:string,expectedHash:string):Promise<string>;
  searchHistoricalKnowledgeRecord(root:string,runtime:string,request:HistoricalKnowledgeRequest):Promise<HistoricalKnowledgeResult>;
  assertCurrentKnowledgeRecordSource(root:string,source:ContextSource):Promise<void>;
}
