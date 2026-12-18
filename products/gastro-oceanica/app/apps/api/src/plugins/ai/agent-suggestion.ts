import {Inject,Injectable} from '@nestjs/common';
import type {AgentSemanticSuggester,SemanticAgentCandidate} from '../../execution/agent-resolution';
import {confidentEmbeddingMatch,defaultEmbeddingModel,OrbitEmbeddingsService} from './embeddings';

function similarity(left:number[],right:number[]):number|null{
  if(!left.length||left.length!==right.length)return null;
  let dot=0,leftNorm=0,rightNorm=0;
  for(let i=0;i<left.length;i++){
    const a=left[i],b=right[i];
    if(!Number.isFinite(a)||!Number.isFinite(b))return null;
    dot+=a*b;leftNorm+=a*a;rightNorm+=b*b;
  }
  return leftNorm&&rightNorm?Math.max(-1,Math.min(1,dot/Math.sqrt(leftNorm*rightNorm))):null;
}

/** One bounded, optional embedding request. Low-confidence or ambiguous results remain unresolved. */
@Injectable()
export class OrbitAgentSemanticSuggester implements AgentSemanticSuggester {
  constructor(@Inject(OrbitEmbeddingsService) private readonly embeddings:OrbitEmbeddingsService){}
  async suggest(demand:string,candidates:readonly SemanticAgentCandidate[]){
    if(!this.embeddings.isAvailable()||!demand.trim()||demand.length>4000||!candidates.length||candidates.length>30||candidates.some(candidate=>!candidate.text.trim()||candidate.text.length>2000))return null;
    const vectors=await this.embeddings.embed([demand,...candidates.map(candidate=>candidate.text)],['query',...candidates.map(()=> 'passage' as const)]);
    if(vectors.length!==candidates.length+1)return null;
    const ranked=candidates.map((candidate,index)=>({id:candidate.id,score:similarity(vectors[0],vectors[index+1])}))
      .filter((candidate):candidate is {id:string;score:number}=>candidate.score!==null)
      .sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    if(ranked.length!==candidates.length)return null;
    const best=ranked[0],margin=best.score-(ranked[1]?.score??-1);
    const model=this.embeddings.descriptor??defaultEmbeddingModel;
    if(best.score<0.4||margin<0.025||!confidentEmbeddingMatch(model,best.score,ranked[1]?.score))return null;
    return {id:best.id,score:Math.round(best.score*10000)/10000,margin:Math.round(margin*10000)/10000};
  }
}
