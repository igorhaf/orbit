import { Inject, Injectable, Optional } from "@nestjs/common";

import { INTEGRATION_OBSERVER, observedJsonRequest, type IntegrationObserver } from "../integration-observation";
import { defaultEmbeddingModel, localEmbeddingModel, type EmbeddingModel, type EmbeddingRole } from '../../domain/embedding-models';

export * from '../../domain/embedding-models';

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
  constructor(@Optional() @Inject(INTEGRATION_OBSERVER) private readonly observer?: IntegrationObserver) {}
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
    return observedJsonRequest(this.observer,local?"embedding_local":"embedding_openai",local?.url??"https://api.openai.com/v1/embeddings", {
      method: "POST",redirect:"error",
      headers: { authorization: `Bearer ${local?.token??process.env.ORBIT_OPENAI_EMBEDDINGS_API_KEY!.trim()}`, "content-type": "application/json" },
      body: JSON.stringify({ model:model.id, input: inputs, encoding_format: "float",...(local?{roles:inputRoles}:{}) }),
      signal: signal?AbortSignal.any([signal,AbortSignal.timeout(30_000)]):AbortSignal.timeout(30_000),
    },async(response,json)=>{
      if (!response.ok) throw new Error(`Embedding provider returned HTTP ${response.status}.`);
      const payload = await json() as { data?: Array<{ index?: number; embedding?: unknown }> };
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
    });
  }
}
