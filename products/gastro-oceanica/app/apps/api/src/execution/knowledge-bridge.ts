import {redactContext} from '../adapters/execution-secret-redaction';
import {assertContextManifestIntegrity,canonicalContextJson,hashContextText,type ContextJson,type ContextObject,type ContextSource,type StoredContextManifest} from './context-manifest';
import {prepareKnowledgeCandidates,knowledgePolicyForManifest,searchAuthorizedHistoricalKnowledge} from './knowledge-host';
import type {HistoricalKnowledgeRequest,HistoricalKnowledgeContextResult} from './knowledge-history-contract';
import {knowledgeCandidateEvidence,knowledgeCorpusHash,type KnowledgeResult,type KnowledgeRetrievalPolicy} from '../application/knowledge-retrieval';
import type {LexicalRetrievalObservation} from '../ports/knowledge-observation';
import {knowledgeRuntime} from './knowledge-runtime';
import type {KnowledgeRuntime} from '../ports/knowledge-runtime';
import type {ProjectRegistry,Project} from './project-registry';
import {localEmbeddingModel} from '../domain/embedding-models';
import type {Db} from '../db';

export type KnowledgeBridgePolicy={schemaVersion:1;maxQueryBytes:number;maxResults:number;semanticModel?:string;history?:true};
export type KnowledgeBridgeCallback={candidates:ContextSource[];search:(query:string,limit:number,signal:AbortSignal)=>Promise<KnowledgeResult>;history?:(request:HistoricalKnowledgeRequest,signal:AbortSignal)=>Promise<HistoricalKnowledgeContextResult>};
const sha=/^[0-9a-f]{64}$/;
const object=(v:unknown):v is ContextObject=>!!v&&typeof v==='object'&&!Array.isArray(v);
const clone=<T>(v:T):T=>JSON.parse(canonicalContextJson(v));

/** 07A already captured identities, versions, body/source hashes and origin/scope
 * identity hashes for every candidate. Older or incomplete evidence stays closed. */
export function assertKnowledgeBridgeMetadata(metadata:ContextJson|undefined):asserts metadata is ContextObject{
 if(!object(metadata)||metadata.schemaVersion!==1||!object(metadata.policy)||metadata.policy.id!=='orbit-lexical-retrieval/1'||!Array.isArray(metadata.considered)||!Number.isSafeInteger(metadata.candidateCount)||metadata.candidateCount!==metadata.considered.length||metadata.considered.length>60||!['catalogHash','catalogPolicyHash','corpusHash'].every(key=>typeof metadata[key]==='string'&&sha.test(metadata[key] as string)))throw new Error('Catálogo lexical capturado indisponível ou incompleto.');
 const ids=new Set<string>();
 for(const row of metadata.considered){if(!object(row)||typeof row.id!=='string'||!row.id||ids.has(row.id)||typeof row.version!=='string'||!row.version||typeof row.authorizationPolicy!=='string'||!row.authorizationPolicy||typeof row.trust!=='string'||!['documental','observation','historical','hypothesis','result'].includes(row.trust)||!['contentHash','bodyHash','sourceIdentityHash'].every(key=>typeof row[key]==='string'&&sha.test(row[key] as string)))throw new Error('Identidade histórica de candidato lexical inválida.');ids.add(row.id)}
}

export async function createKnowledgeBridgeCallback(options:{record:StoredContextManifest;projects:ProjectRegistry;project:Project;permissions:string[];db?:Pick<Db,'query'>;authorize:(signal:AbortSignal)=>Promise<void>},runtime:KnowledgeRuntime=knowledgeRuntime):Promise<KnowledgeBridgeCallback>{
 const {record,projects,project}=options,identity=clone(record.manifest.identity),captured=clone(record.manifest.configuration.knowledgeRetrieval),fingerprint=record.manifest.fingerprint;
 assertContextManifestIntegrity(record.manifest);assertKnowledgeBridgeMetadata(captured);
 const policy=knowledgePolicyForManifest(record.manifest);if(!policy)throw new Error('A recuperação lexical não foi capturada.');
 const bridgePolicy=record.manifest.configuration.contextBridge as ContextObject|undefined;
 const capturedKnowledge=bridgePolicy?.knowledge as ContextObject|undefined;
 const semanticModel=capturedKnowledge?.semanticModel;
 const history=capturedKnowledge?.history===true;
 const bridgeFlag=(suffix:string)=>identity.queue==='card_runs'?process.env[`ORBIT_CARD_CONTEXT_BRIDGE_${suffix}`]??process.env[`ORBIT_CONTEXT_BRIDGE_${suffix}`]:process.env[`ORBIT_CONTEXT_BRIDGE_${suffix}`];
 if(semanticModel!==undefined&&(semanticModel!==localEmbeddingModel.id||!options.db))throw new Error('Provedor semântico capturado indisponível.');
 const scope={runtimeId:identity.runtimeId,projectId:identity.projectId,workspaceId:identity.workspaceId,actorId:identity.actorId};
 const currentPolicy=()=>{const bridge=record.manifest.configuration.contextBridge;if(!object(bridge)||!object(bridge.knowledge)||bridge.knowledge.schemaVersion!==1||bridgeFlag('ENABLED')!=='1'||bridgeFlag('KNOWLEDGE_ENABLED')!=='1')throw new Error('A pesquisa dinâmica não está autorizada no host.');if(history&&bridgeFlag('HISTORY_ENABLED')!=='1')throw new Error('A política de consulta histórica mudou.');if(semanticModel!==undefined&&(process.env.ORBIT_KNOWLEDGE_SEMANTIC_ENABLED!=='1'||process.env.ORBIT_EMBEDDINGS_PROVIDER!=='local'||process.env.ORBIT_AI_EMBEDDINGS_ENABLED?.trim().toLowerCase()!=='true'))throw new Error('A política semântica dinâmica mudou.');assertContextManifestIntegrity(record.manifest);if(record.manifest.fingerprint!==fingerprint||canonicalContextJson(knowledgePolicyForManifest(record.manifest))!==canonicalContextJson(policy))throw new Error('Contexto ou política lexical mudou.');};
 const alive=(signal:AbortSignal)=>{if(signal.aborted)throw new Error('Consulta lexical revogada.');};
 const compatible=async(signal:AbortSignal)=>{
  alive(signal);await options.authorize(signal);alive(signal);currentPolicy();
  const host={redactText:redactContext,projects,project,user:identity.actorId,workspaceId:identity.workspaceId,permissions:options.permissions,signal,demand:{cardId:identity.cardId,cardRevision:identity.cardRevision!}};
  const catalog=await prepareKnowledgeCandidates(host);alive(signal);
  const considered=catalog.candidates.map(knowledgeCandidateEvidence),corpusHash=knowledgeCorpusHash(scope,policy,considered,catalog.graph);
  if(catalog.catalogHash!==captured.catalogHash||catalog.policyHash!==captured.catalogPolicyHash||canonicalContextJson(considered)!==canonicalContextJson(captured.considered)||corpusHash!==captured.corpusHash||canonicalContextJson(catalog.graph??null)!==canonicalContextJson(captured.graph??null))throw new Error('O corpus lexical capturado mudou ou perdeu autorização.');
  await options.authorize(signal);alive(signal);return catalog;
 };
 const initialController=new AbortController(),initial=await compatible(initialController.signal);
 return {candidates:initial.candidates.map(c=>clone(c.source)),...(history?{history:async(request:HistoricalKnowledgeRequest,signal:AbortSignal)=>{
  await compatible(signal);
  const result=await searchAuthorizedHistoricalKnowledge({redactText:redactContext,projects,project,user:identity.actorId,workspaceId:identity.workspaceId,permissions:options.permissions,signal,demand:{cardId:identity.cardId,cardRevision:identity.cardRevision!}},request,String(captured.catalogPolicyHash));
  await compatible(signal);await options.authorize(signal);alive(signal);return clone(result);
 }}:{}),async search(query,limit,signal){
  if(typeof query!=='string'||!query.trim()||Buffer.byteLength(query)>1024||!Number.isSafeInteger(limit)||limit<1||limit>3)throw new Error('Parâmetros de consulta lexical inválidos.');
  const catalog=await compatible(signal);
  const semantic=semanticModel&&options.db&&options.permissions.includes('ai.read')&&catalog.semanticSourceIds?.length?{sourceIds:new Set(catalog.semanticSourceIds),ranker:runtime.semanticRanker(options.db,identity,signal,'dynamic')}:undefined;
  let measurement:LexicalRetrievalObservation|undefined;
  const result=await runtime.retrieval.retrieve({semantic,identity,checkout:{approvedRootHash:hashContextText(project.root)},query:{text:query,fields:['dynamic_query'],cardId:identity.cardId,cardRevision:identity.cardRevision},candidates:catalog.candidates,relations:catalog.graph?.edges,entities:catalog.graph?.nodes.filter((node):node is import('./knowledge-graph').KnowledgeGraphEntity=>!!node.anchorSourceId),policy:policy as KnowledgeRetrievalPolicy,signal,observe:value=>{measurement=value;},authorize:async candidate=>{
   alive(signal);await options.authorize(signal);alive(signal);
   // compatible() revalidates the full product capture at both boundaries.
   if(candidate.source.origin==='product_knowledge')return true;
   const observed=await projects.revalidateSelection(project,identity.actorId,[candidate.source],{workspaceId:identity.workspaceId});alive(signal);
   const current=observed[0];if(!current)return false;
   const withoutObservation=(source:ContextSource)=>Object.fromEntries(Object.entries(source).filter(([key])=>key!=='observedAt'));
   const before=withoutObservation(candidate.source),after=withoutObservation(current);
   return canonicalContextJson(before)===canonicalContextJson(after);
  }});
  // Compatibility rechecks the policy, observations, identities and graph of the
  // entire captured corpus, including candidates omitted by ranking.
  await compatible(signal);await options.authorize(signal);alive(signal);
  if(result.corpusHash!==captured.corpusHash)throw new Error('O corpus lexical divergiu durante a consulta.');
  if(measurement)await runtime.recordObservation(options.db,identity,{component:'lexical',purpose:'dynamic',measurement});
  // Keep the captured retrieval policy and result fingerprint intact. The broker
  // selects up to the requested presentation limit and accounts for omissions.
  return clone(result);
 }};
}
