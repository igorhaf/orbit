export type KnowledgeScope = { workspaceId: string; pluginId: string; collectionId: string };
export type KnowledgeCandidate<T> = { key: string; text: string; value: T };
const workspaceIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateKnowledgeScope(scope: KnowledgeScope) {
  if (!scope || !workspaceIdPattern.test(scope.workspaceId)
    || typeof scope.pluginId !== "string" || !scope.pluginId.trim() || scope.pluginId.length > 120
    || typeof scope.collectionId !== "string" || !scope.collectionId.trim() || scope.collectionId.length > 200)
    throw new Error("Invalid knowledge retrieval scope.");
}

export function cosineSimilarity(left: number[], right: number[]) {
  if(left.length!==right.length||!left.length)return 0;
  let dot = 0, leftNorm = 0, rightNorm = 0;
  for (let index = 0; index < left.length; index++) {
    dot += left[index] * right[index]; leftNorm += left[index] ** 2; rightNorm += right[index] ** 2;
  }
  return leftNorm && rightNorm ? dot / Math.sqrt(leftNorm * rightNorm) : 0;
}

export function normalizeKnowledgeCandidates<T>(candidates:KnowledgeCandidate<T>[],hashFor:(text:string)=>string){
  return candidates.slice(0,200).filter(item=>typeof item.key==='string'&&item.key.trim()&&typeof item.text==='string'&&item.text.trim()).map(item=>{
    // eslint-disable-next-line no-control-regex
    const text=item.text.replace(/\u0000/g,'').trim().slice(0,6000);
    return {...item,text,hash:hashFor(text)};
  });
}
export function validCachedEmbedding(raw:number[]|string,dimensions:number){
  const embedding=typeof raw==='string'?JSON.parse(raw) as unknown:raw;
  return Array.isArray(embedding)&&embedding.length===dimensions&&embedding.every(value=>typeof value==='number'&&Number.isFinite(value))?embedding as number[]:null;
}
