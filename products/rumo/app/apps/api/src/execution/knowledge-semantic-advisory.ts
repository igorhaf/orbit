import {OrbitEmbeddingsService,ORBIT_LOCAL_EMBEDDING_MODEL,localEmbeddingModel} from '../plugins/ai/embeddings';
import {cosineSimilarity} from '../plugins/ai/knowledge-retrieval';
import {hashContextValue,type ContextManifestIdentity} from './context-manifest';
import {redactContext} from './security';
import type {KnowledgeSemanticCandidates} from './knowledge-semantics';

import type {KnowledgeSemanticAdvisory} from './knowledge-semantic-port';
const cache=new Map<string,{expires:number;result:Promise<KnowledgeSemanticAdvisory>}>();
const limit=8,cacheTtlMs=5*60_000,maxCache=64;

/** Local-only retrieval of related statements. Similarity never grants equivalence or write authority. */
export function localKnowledgeAdvisory(scope:ContextManifestIdentity,candidates:KnowledgeSemanticCandidates,embeddings=new OrbitEmbeddingsService()):Promise<KnowledgeSemanticAdvisory>{
  const base={reference:candidates.reference,baselineDigest:candidates.baselineDigest,observedDigest:candidates.observedDigest,model:ORBIT_LOCAL_EMBEDDING_MODEL};
  const unavailable:KnowledgeSemanticAdvisory={...base,status:'unavailable',comparedBaseline:0,comparedObserved:0,omittedBaseline:candidates.baseline.length,omittedObserved:candidates.observed.length,relatedPairs:[]};
  if(!scope.workspaceId||embeddings.descriptor.id!==ORBIT_LOCAL_EMBEDDING_MODEL||!embeddings.isAvailable())return Promise.resolve(unavailable);
  const before=candidates.baseline.slice(0,limit),after=candidates.observed.slice(0,limit);
  if(!before.length||!after.length)return Promise.resolve(unavailable);
  const key=hashContextValue({runtime:scope.runtimeId,project:scope.projectId,workspace:scope.workspaceId,actor:scope.actorId,base,before:before.map(s=>s.hash),after:after.map(s=>s.hash)});
  const now=Date.now(),existing=cache.get(key);
  if(existing&&existing.expires>now)return existing.result;
  for(const [cachedKey,item] of cache)if(item.expires<=now)cache.delete(cachedKey);
  if(cache.size>=maxCache)cache.delete(cache.keys().next().value!);
  const result=(async():Promise<KnowledgeSemanticAdvisory>=>{
    try{
      const texts=[...before,...after].map(s=>redactContext(s.text).trim().slice(0,6000));
      if(texts.some(text=>!text))return unavailable;
      const vectors=await embeddings.embed(texts,[...before.map(()=>'query' as const),...after.map(()=>'passage' as const)]);
      const relatedPairs=before.flatMap((left,i)=>after.map((right,j)=>({baselineStatement:left.index,observedStatement:right.index,similarity:Math.round(Math.max(0,Math.min(1,cosineSimilarity(vectors[i],vectors[before.length+j])))*10000)/10000})))
        .filter(pair=>pair.similarity>=localEmbeddingModel.minimumSimilarity).sort((a,b)=>b.similarity-a.similarity||a.baselineStatement-b.baselineStatement||a.observedStatement-b.observedStatement).slice(0,6);
      return {...base,status:'available',comparedBaseline:before.length,comparedObserved:after.length,omittedBaseline:candidates.baseline.length-before.length,omittedObserved:candidates.observed.length-after.length,relatedPairs};
    }catch{return unavailable;}
  })();
  cache.set(key,{expires:now+cacheTtlMs,result});
  return result;
}
