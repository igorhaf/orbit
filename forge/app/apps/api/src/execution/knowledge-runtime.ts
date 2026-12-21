import {startThreadCpuMeter} from '../adapters/thread-cpu-meter';
import { ProjectKnowledgeRetrieval } from '../application/knowledge-retrieval';
import type { DatabasePort } from '../database-port';
import type { SemanticRanker } from '../ports/knowledge-lexical-engine';
import type { EmbeddingRankObservation } from '../ports/knowledge-observation';
import type { KnowledgeRuntime } from '../ports/knowledge-runtime';
import { OrbitEmbeddingsService } from '../plugins/ai/embeddings';
import { OrbitKnowledgeRetrievalService } from '../plugins/ai/knowledge-retrieval';
import { hashContextValue, type ContextManifestIdentity } from './context-manifest';
import { recordKnowledgeObservation } from './knowledge-observations';
import { knowledgeLexicalEngine } from './knowledge-lexical-loader';
import { redactContext } from './security';

export function createKnowledgeRuntime(embeddings=new OrbitEmbeddingsService()):KnowledgeRuntime{
  function semanticRanker(db:Pick<DatabasePort,'query'>,scope:ContextManifestIdentity,signal?:AbortSignal,purpose:'retrieval'|'compaction'|'dynamic'='retrieval'):SemanticRanker{
    const service=new OrbitKnowledgeRetrievalService(db,embeddings);
    return {model:embeddings.descriptor.id,rank:async(query,candidates)=>{
      if(!scope.workspaceId||!service.isAvailable())return null;
      const text=redactContext(query).trim().slice(0,8000);if(!text)return [];
      let measurement:EmbeddingRankObservation|undefined;
      try{
        const ranked=await service.rank({workspaceId:scope.workspaceId,pluginId:'project-context',collectionId:hashContextValue({runtime:scope.runtimeId,project:scope.projectId,actor:scope.actorId,...(purpose==='compaction'?{purpose}: {})})},text,candidates.map(candidate=>({key:candidate.id,text:redactContext(candidate.text),value:candidate.id})),6,signal,value=>{measurement=value;});
        return ranked.map(row=>({id:row.value,score:Math.min(1,Math.max(0,row.score))}));
      }finally{if(measurement)await recordKnowledgeObservation(db,scope,{component:'semantic',purpose:purpose==='retrieval'?'initial':purpose,measurement});}
    }};
  }

  return Object.freeze({
    lexicalEngine: knowledgeLexicalEngine,
    retrieval: new ProjectKnowledgeRetrieval(knowledgeLexicalEngine,startThreadCpuMeter),
    semanticRanker,
    recordObservation: recordKnowledgeObservation,
  });
}

export const knowledgeRuntime=createKnowledgeRuntime();
