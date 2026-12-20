export const ORBIT_EMBEDDING_MODEL = "text-embedding-3-small";
export const ORBIT_EMBEDDING_DIMENSIONS = 1536;
export const ORBIT_LOCAL_EMBEDDING_MODEL = "multilingual-e5-base-q8@d59ab9ac3405fabf723089ec5577010211014c99";
const previousLocalEmbeddingModel = "multilingual-e5-small-q8@761b726dd34fb83930e26aab4e9ac3899aa1fa78";
export type EmbeddingRole="query"|"passage";
export type EmbeddingModel={id:string;dimensions:number;minimumSimilarity:number;minimumMargin?:number;singleCandidateSimilarity?:number};
export const defaultEmbeddingModel:EmbeddingModel={id:ORBIT_EMBEDDING_MODEL,dimensions:ORBIT_EMBEDDING_DIMENSIONS,minimumSimilarity:0.15};
export const localEmbeddingModel:EmbeddingModel={id:ORBIT_LOCAL_EMBEDDING_MODEL,dimensions:768,minimumSimilarity:0.82,minimumMargin:0.02,singleCandidateSimilarity:0.87};
export function embeddingModelKnown(id:unknown):id is string{return id===defaultEmbeddingModel.id||id===localEmbeddingModel.id||id===previousLocalEmbeddingModel}

/** Scores from different embedding models have different distributions. */
export function confidentEmbeddingMatch(model:EmbeddingModel,best:number,second?:number){
  if(second===undefined)return best>=(model.singleCandidateSimilarity??model.minimumSimilarity);
  return best>=model.minimumSimilarity&&best-second>=(model.minimumMargin??0);
}
