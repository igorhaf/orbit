import type {ContextManifestIdentity} from './context-manifest';
import type {KnowledgeSemanticCandidates} from './knowledge-semantics';

export const KNOWLEDGE_SEMANTIC_ADVISER='ORBIT_KNOWLEDGE_SEMANTIC_ADVISER';
export type KnowledgeSemanticAdvisory={reference:string;baselineDigest:string;observedDigest:string;model:string;status:'available'|'unavailable';comparedBaseline:number;comparedObserved:number;omittedBaseline:number;omittedObserved:number;relatedPairs:{baselineStatement:number;observedStatement:number;similarity:number}[]};
export type KnowledgeSemanticAdviser=(scope:ContextManifestIdentity,candidates:KnowledgeSemanticCandidates)=>Promise<KnowledgeSemanticAdvisory>;
