import {confidentEmbeddingMatch,defaultEmbeddingModel} from '../domain/embedding-models';
import {cosineSimilarity,normalizeKnowledgeCandidates,validateKnowledgeScope,validCachedEmbedding,type KnowledgeScope,type KnowledgeCandidate} from '../domain/knowledge-ranking';
import type {EmbeddingRankObservation} from '../ports/knowledge-observation';
import type {KnowledgeEmbeddingProvider,KnowledgeVectorIndex} from '../ports/knowledge-vector-index';

/** Workspace-scoped vector retrieval. Raw candidate text is not written to the index. */
export class KnowledgeVectorRanking {
  constructor(private index:KnowledgeVectorIndex,private embeddings:KnowledgeEmbeddingProvider,private hashFor:(text:string)=>string){}
  isAvailable(){return this.embeddings.isAvailable()}
  async rank<T>(scope:KnowledgeScope,query:string,candidates:KnowledgeCandidate<T>[],limit=5,signal?:AbortSignal,observe?:(value:EmbeddingRankObservation)=>void){
    const started=performance.now(),model=this.embeddings.descriptor??defaultEmbeddingModel;
    const observation:EmbeddingRankObservation={model:model.id,durationMs:0,cacheHits:null,cacheMisses:null,requests:0,embeddedPassages:0,embeddedQueries:0,status:'error'};
    try{
      signal?.throwIfAborted();
      if(!this.isAvailable()){observation.status='unavailable';return [] as Array<{value:T;score:number}>;}
      validateKnowledgeScope(scope);
      if(typeof query!=='string'||!query.trim()||query.length>8000)throw Error('Invalid knowledge query.');
      if(!Array.isArray(candidates))throw Error('Invalid knowledge candidates.');
      const bounded=normalizeKnowledgeCandidates(candidates,this.hashFor);
      if(!bounded.length){await this.index.clear(scope,model.id);observation.cacheHits=0;observation.cacheMisses=0;observation.status='recorded';return [];}
      const byHash=new Map<string,number[]>();
      const hashes=[...new Set(bounded.map(item=>item.hash))];
      for(const row of await this.index.read(scope,model.id,hashes)){
        const embedding=validCachedEmbedding(row.embedding,model.dimensions);
        if(embedding)byHash.set(row.content_hash,embedding);
      }
      if(byHash.size)await this.index.touch(scope,model.id,[...byHash.keys()]);
      const missing=[...new Map(bounded.filter(item=>!byHash.has(item.hash)).map(item=>[item.hash,item.text])).entries()];
      observation.cacheHits=byHash.size;observation.cacheMisses=missing.length;
      for(let offset=0;offset<missing.length;offset+=64){
        const batch=missing.slice(offset,offset+64);observation.requests++;
        const vectors=await this.embeddings.embed(batch.map(([,text])=>text),'passage',signal);
        observation.embeddedPassages+=vectors.length;signal?.throwIfAborted();
        const rows=batch.map(([hash],index)=>({content_hash:hash,embedding:vectors[index]}));
        for(const row of rows)byHash.set(row.content_hash,row.embedding);
        await this.index.write(scope,model.id,model.dimensions,rows);
      }
      await this.index.prune(scope,model.id,hashes);
      observation.requests++;
      const [queryVector]=await this.embeddings.embed([query.slice(0,8000)],'query',signal);
      observation.embeddedQueries=1;signal?.throwIfAborted();
      const ranked=bounded.map(item=>({value:item.value,hash:item.hash,score:cosineSimilarity(queryVector,byHash.get(item.hash)!)})).sort((a,b)=>b.score-a.score);
      observation.status='recorded';
      if(model.minimumMargin!==undefined){const best=ranked[0],second=ranked.find(item=>item.hash!==best.hash);return confidentEmbeddingMatch(model,best.score,second?.score)?[{value:best.value,score:best.score}]:[];}
      return ranked.filter(item=>item.score>=model.minimumSimilarity).slice(0,Math.max(1,Math.min(8,limit))).map(({value,score})=>({value,score}));
    }finally{if(observe)observe({...observation,durationMs:Math.round(performance.now()-started)});}
  }
}
