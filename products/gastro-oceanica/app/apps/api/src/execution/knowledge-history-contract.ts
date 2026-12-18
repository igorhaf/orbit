export type HistoricalKnowledgeSelector = {reference:string;revision:number}|{reference:string;digest:string};
export type HistoricalKnowledgeRequest = HistoricalKnowledgeSelector & {query:string;limit:number};
export type HistoricalKnowledgeResult = {
  schemaVersion:1;mode:'historical-reference-only';trust:'historical';validity:'not-revalidated';
  reference:string;revision:number;digest:string;recordHash:string;baselineCommit:string|null;reviewFingerprint:string|null;
  found:number;results:Array<{startLine:number;endLine:number;text:string;bodyHash:string;score:number}>;
};
export type HistoricalKnowledgeContextResult = HistoricalKnowledgeResult & {scope:{runtimeId:string;projectId:string;workspaceId:string|null;cardId:string|null;cardRevision:number|null}};

export function historicalKnowledgeRequest(value:unknown):value is HistoricalKnowledgeRequest {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const input=value as Record<string,unknown>;
  return Object.keys(input).every(key=>['reference','revision','digest','query','limit'].includes(key))&&
    typeof input.reference==='string'&&/^[a-z0-9][a-z0-9_-]{0,79}\/[a-z0-9][a-z0-9_-]{0,79}$/.test(input.reference)&&
    (input.revision!==undefined?Number.isSafeInteger(input.revision)&&Number(input.revision)>0&&input.digest===undefined:typeof input.digest==='string'&&/^[a-f0-9]{64}$/.test(input.digest))&&
    typeof input.query==='string'&&Buffer.byteLength(input.query)<=1024&&/[\p{L}\p{N}_-]{2,}/u.test(input.query.normalize('NFD').replace(/\p{M}/gu,''))&&
    Number.isSafeInteger(input.limit)&&Number(input.limit)>=1&&Number(input.limit)<=6;
}
