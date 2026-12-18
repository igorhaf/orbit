import { Injectable } from "@nestjs/common";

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

function localEndpoint(){
  const token=process.env.ORBIT_LOCAL_EMBEDDINGS_TOKEN?.trim();
  try{
    const origin=new URL(process.env.ORBIT_LOCAL_EMBEDDINGS_ORIGIN??'');
    if(!token||token.length<32||origin.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(origin.hostname)||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)return null;
    return {url:new URL('/v1/embeddings',origin),token};
  }catch{return null;}
}

@Injectable()
export class OrbitEmbeddingsService {
  get descriptor():EmbeddingModel{return process.env.ORBIT_EMBEDDINGS_PROVIDER==='local'?localEmbeddingModel:defaultEmbeddingModel;}
  isAvailable() {
    if(process.env.ORBIT_AI_EMBEDDINGS_ENABLED?.trim().toLowerCase()!=="true")return false;
    if(process.env.ORBIT_EMBEDDINGS_PROVIDER==='local')return Boolean(localEndpoint());
    return (!process.env.ORBIT_EMBEDDINGS_PROVIDER||process.env.ORBIT_EMBEDDINGS_PROVIDER==='openai')&&Boolean(process.env.ORBIT_OPENAI_EMBEDDINGS_API_KEY?.trim());
  }

  async embed(inputs: string[],roles:EmbeddingRole|readonly EmbeddingRole[]='passage',signal?:AbortSignal): Promise<number[][]> {
    if (!this.isAvailable()) throw new Error("Embeddings are not configured.");
    if (!Array.isArray(inputs) || !inputs.length || inputs.length > 64
      || inputs.some((input) => typeof input !== "string" || !input.trim() || input.length > 8_000))
      throw new Error("Invalid embedding input.");
    const inputRoles=typeof roles==='string'?inputs.map(()=>roles):[...roles];
    if(inputRoles.length!==inputs.length||inputRoles.some(role=>role!=='query'&&role!=='passage'))throw new Error('Invalid embedding roles.');
    const model=this.descriptor,local=model.id===localEmbeddingModel.id?localEndpoint():null;
    if(model.id===localEmbeddingModel.id&&!local)throw new Error('Local embedding endpoint is unavailable.');
    const response = await fetch(local?.url??"https://api.openai.com/v1/embeddings", {
      method: "POST",redirect:"error",
      headers: { authorization: `Bearer ${local?.token??process.env.ORBIT_OPENAI_EMBEDDINGS_API_KEY!.trim()}`, "content-type": "application/json" },
      body: JSON.stringify({ model:model.id, input: inputs, encoding_format: "float",...(local?{roles:inputRoles}:{}) }),
      signal: signal?AbortSignal.any([signal,AbortSignal.timeout(30_000)]):AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Embedding provider returned HTTP ${response.status}.`);
    const payload = await response.json() as { data?: Array<{ index?: number; embedding?: unknown }> };
    if (!Array.isArray(payload.data) || payload.data.length !== inputs.length) throw new Error("Embedding response shape is invalid.");
    const ordered: number[][] = Array(inputs.length).fill(undefined);
    for (const item of payload.data) {
      const index=Number(item.index);
      if (!Number.isInteger(item.index) || index < 0 || index >= inputs.length || ordered[index]!==undefined
        || !Array.isArray(item.embedding) || item.embedding.length !== model.dimensions
        || item.embedding.some((value) => typeof value !== "number" || !Number.isFinite(value)))
        throw new Error("Embedding response contains an invalid vector.");
      ordered[index] = item.embedding as number[];
    }
    if (ordered.some((item) => !item)) throw new Error("Embedding response omitted a vector.");
    return ordered;
  }
}
