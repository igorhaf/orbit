import {canonicalContextJson,hashContextValue,hashContextText,type ContextManifest,type ContextObject,type ContextSource,type ContextManifestIdentity} from './context-manifest';
import {ProjectRegistry,type Project,type DemandKnowledgeIdentity,stringList} from './project-registry';
import {redactContext} from './security';
import {compilerPolicyForManifest} from './context-compiler-host';
import type {ContextCompilerPolicy} from './context-compiler';
import {defaultKnowledgeRetrievalPolicy,type KnowledgeCandidate,type KnowledgeRetrievalPolicy,type SemanticSelection,type SemanticRanker,ProjectKnowledgeRetriever,knowledgeQueryFromCard,knowledgeCompileInputs,knowledgeRetrievalMetadata} from './knowledge-retrieval';
import {assertFunctionalCatalogScope,assertKnowledgeRecordReference,functionalCatalogDirectory,isKnowledgeReferencePath,readCurrentKnowledgeRecord} from './knowledge-record-host';
import type {Db} from '../db';
import {embeddingModelKnown,OrbitEmbeddingsService} from '../plugins/ai/embeddings';
import {OrbitKnowledgeRetrievalService} from '../plugins/ai/knowledge-retrieval';
import {orbitContextRuntime} from '../orbit-architecture';
import {buildKnowledgeGraph,knowledgeRelationKinds,traverseKnowledgeGraph,type KnowledgeGraph,type KnowledgeRelation} from './knowledge-graph';

export type KnowledgeHostOptions={projects:ProjectRegistry;project:Project;user:string;workspaceId?:string|null;permissions:string[];signal?:AbortSignal;demand?:DemandKnowledgeIdentity};
export type KnowledgeCandidateCatalog={schemaVersion:1;policyId:'orbit-knowledge-catalog/1';policyHash:string;catalogHash:string;candidates:KnowledgeCandidate[];graph?:KnowledgeGraph;semanticSourceIds?:string[];unavailableReviewedRecords?:string[]};
const active=(signal?:AbortSignal)=>{if(signal?.aborted)throw new Error('Preparação do conhecimento interrompida.');};
const semantic=(source:ContextSource)=>Object.fromEntries(Object.entries(source).filter(([key])=>key!=='observedAt'));
function policy(project:Project){
 const raw=project.config.knowledge_retrieval;
 if(raw===undefined)return {schemaVersion:1,id:'orbit-knowledge-catalog/1',documents:[] as string[],files:[] as string[]};
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['documents','files','records','relations','graph','semantic_sources','functional_catalog'].includes(k)))throw new Error('Catálogo de conhecimento inválido.');
 const value=raw as Record<string,unknown>,documents=stringList(value.documents,'knowledge_retrieval.documents').sort(),files=stringList(value.files,'knowledge_retrieval.files').sort(),records=stringList(value.records,'knowledge_retrieval.records').sort();
 if(value.functional_catalog!==undefined&&typeof value.functional_catalog!=='boolean')throw new Error('Ativação do catálogo funcional inválida.');
 const functionalRecord=value.functional_catalog===true?`${orbitContextRuntime}/functional-catalog`:undefined;
 const functionalOverview=functionalRecord?`${functionalCatalogDirectory(orbitContextRuntime)}/overview.md`:undefined;
 if(functionalRecord&&!records.includes(functionalRecord)){records.push(functionalRecord);records.sort();}
 for(const document of documents)if(!/^(knowledge|rules|skills)\/[a-z][a-z0-9_-]{0,79}$/.test(document))throw new Error('Documento de recuperação inválido.');
 for(const file of files){if(!isKnowledgeReferencePath(file))throw new Error('Arquivo de recuperação reservado ou inválido.');assertFunctionalCatalogScope(file,orbitContextRuntime);}
 for(const reference of records)assertKnowledgeRecordReference(reference,orbitContextRuntime);
 if(value.graph!==undefined&&typeof value.graph!=='boolean')throw new Error('Ativação do grafo de conhecimento inválida.');
 const refs=new Set([...documents.map(ref=>'document:'+ref),...files.map(ref=>'file:'+ref),...records.map(ref=>'record:'+ref),...(functionalOverview?['file:'+functionalOverview]:[])]);
 const semanticSources=stringList(value.semantic_sources,'knowledge_retrieval.semantic_sources').sort();
 if(semanticSources.length>16||new Set(semanticSources).size!==semanticSources.length||semanticSources.some(ref=>!ref.startsWith('document:knowledge/')||!refs.has(ref)))throw new Error('Fontes semânticas exigem documentos de conhecimento declarados no catálogo.');
 const rawRelations=value.relations??[];
 if(!Array.isArray(rawRelations)||rawRelations.length>256||value.graph===false&&rawRelations.length>0)throw new Error('Relações do catálogo de conhecimento inválidas.');
 const seen=new Set<string>();
 const relations=rawRelations.map((item:unknown):KnowledgeRelation=>{
  if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).sort().join()!=='from,kind,to')throw new Error('Relação de conhecimento inválida.');
  const {from,to,kind}=item as KnowledgeRelation;
  if(typeof from!=='string'||typeof to!=='string'||!refs.has(from)||!refs.has(to)||from===to||!knowledgeRelationKinds.includes(kind))throw new Error('Relação exige referências distintas no catálogo autorizado e tipo válido.');
  const key=canonicalContextJson({from,to,kind});if(seen.has(key))throw new Error('Relação de conhecimento duplicada.');seen.add(key);
  return {from,to,kind,origin:'project_configuration'};
 }).sort((left,right)=>canonicalContextJson(left)<canonicalContextJson(right)?-1:1);
 // Preserve historical catalog hashes for configurations without graph declarations.
 return {schemaVersion:1,id:'orbit-knowledge-catalog/1',documents,files,...(records.length?{records}:{}),...(functionalRecord?{functionalRecord,functionalOverview}:{}),...(relations.length?{relations}:{}),...(value.graph===true?{graph:true as const}:{}),...(semanticSources.length?{semanticSources}:{})};
}

/** Host configuration only. A project file or request cannot opt the service in. */
export function knowledgePolicyFromHost(compilerPolicy:ContextCompilerPolicy|null|undefined,env:NodeJS.ProcessEnv=process.env):KnowledgeRetrievalPolicy|null{
 const enabled=env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;
 if(enabled===undefined||enabled==='0')return null;
 if(enabled!=='1')throw new Error('Ativação da recuperação lexical inválida no host.');
 if(!compilerPolicy)throw new Error('A recuperação lexical exige o Context Compiler.');
 return defaultKnowledgeRetrievalPolicy();
}
/** Legacy stays legacy. Captured retrieval requires the current host policy. */
export function knowledgePolicyForManifest(manifest:ContextManifest|null,env:NodeJS.ProcessEnv=process.env):KnowledgeRetrievalPolicy|null{
 const captured=manifest?.configuration.knowledgeRetrieval;
 if(captured===undefined)return null;
 if(!captured||typeof captured!=='object'||Array.isArray(captured)||captured.schemaVersion!==1||!captured.policy||typeof captured.policy!=='object'||Array.isArray(captured.policy))throw new Error('Contrato de recuperação capturado inválido.');
 const current=knowledgePolicyFromHost(compilerPolicyForManifest(manifest,env),env);
 if(!current||canonicalContextJson(current)!==canonicalContextJson(captured.policy))throw new Error('A política de recuperação do host mudou; reconciliação necessária.');
 return current;
}

/** Candidate discovery is a bounded, explicit allowlist, independent of which
 * documents were previously added to the prompt. No glob or tree walk occurs. */
export async function prepareKnowledgeCandidates(options:KnowledgeHostOptions):Promise<KnowledgeCandidateCatalog>{
 const {projects,project,user,signal}=options,scope={workspaceId:options.workspaceId??null};active(signal);
 await projects.revalidateSelection(project,user,[],scope);active(signal);
 const configured=policy(project),policyHash=hashContextValue(configured),candidates:KnowledgeCandidate[]=[],references=new Map<string,string>(),reviewedSources=new Map<string,string[]>();
 const unavailableReviewedRecords:string[]=[];
 for(const reference of configured.documents){
  active(signal);const [kind,id]=reference.split('/') as ['knowledge'|'rules'|'skills',string],document=await projects.document(project,kind,id);active(signal);
  const required=stringList(document.metadata.permissions,'permissions');
  // Unauthorized resources affect neither result bodies nor public counts.
  if(required.some(permission=>!options.permissions.includes(permission)))continue;
  const source={...projects.documentSource(project,document,user,scope,'knowledge_candidate'),version:'sha256:'+document.hash,required:false,trust:'documental' as const,selectionReason:'knowledge_retrieval_candidate'};
  candidates.push({source,text:redactContext(document.body),authorizationPolicy:configured.id+':'+policyHash});
  references.set('document:'+reference,source.id);
 }
 if(options.permissions.includes('filesystem.read'))for(const path of configured.files){
  active(signal);const selected=await projects.fileSource(project,path,user,scope,{required:false,type:'reference',selectionReason:'knowledge_retrieval_candidate'});active(signal);
  if(selected.text===null)throw new Error('Arquivo configurado para recuperação indisponível.');
  candidates.push({source:{...selected.source,version:'sha256:'+String(selected.source.provenance?.rawHash)},text:redactContext(selected.text),authorizationPolicy:configured.id+':'+policyHash});
  references.set('file:'+path,selected.source.id);
 }
 if(options.permissions.includes('filesystem.read'))for(const reference of configured.records??[]){
  active(signal);
  const current=await readCurrentKnowledgeRecord(project.root,reference,orbitContextRuntime);
  active(signal);
  if(!current){unavailableReviewedRecords.push(reference);continue;}
  const selected=await projects.fileSource(project,current.path,user,scope,{required:false,type:'knowledge_record',selectionReason:'knowledge_retrieval_candidate'});
  if(selected.source.provenance?.rawHash!==current.rawHash)throw new Error('O registro de conhecimento mudou durante a preparação.');
  const source={...selected.source,version:'sha256:'+current.rawHash,provenance:{...selected.source.provenance,
    knowledgeRecordReference:reference,knowledgeRecordDigest:current.record.digest,knowledgeRecordRevision:current.record.revision,knowledgeRecordAuthority:current.record.authority}};
  candidates.push({source,text:current.text,authorizationPolicy:configured.id+':'+policyHash});
  references.set('record:'+reference,source.id);
  reviewedSources.set(source.id,[...new Set([...current.record.sources,...current.record.context].map(item=>item.path))]);
  if(reference===configured.functionalRecord&&configured.functionalOverview){
   const path=configured.functionalOverview, expected=current.record.context.find(item=>item.path===path);
   if(!expected)throw new Error('O catálogo funcional revisado não referencia o resumo do produto.');
   const selectedOverview=await projects.fileSource(project,path,user,scope,{required:false,type:'functional_catalog',selectionReason:'functional_catalog_candidate'});
   if(selectedOverview.text===null||selectedOverview.source.provenance?.rawHash!==expected.hash)throw new Error('O catálogo funcional mudou durante a preparação.');
   const overviewSource={...selectedOverview.source,version:'sha256:'+expected.hash,provenance:{...selectedOverview.source.provenance,
    knowledgeRecordReference:reference,knowledgeRecordDigest:current.record.digest,knowledgeRecordRevision:current.record.revision,knowledgeRecordAuthority:current.record.authority}};
   const previous=candidates.findIndex(candidate=>candidate.source.id===overviewSource.id);
   const candidate={source:overviewSource,text:redactContext(selectedOverview.text),authorizationPolicy:configured.id+':'+policyHash};
   if(previous>=0)candidates[previous]=candidate;else candidates.push(candidate);
   references.set('file:'+path,overviewSource.id);
  }
 }
 await projects.configurationSource(project,user,scope);active(signal);
 const observed=await projects.revalidateSelection(project,user,candidates.map(c=>c.source),scope);active(signal);
 if(canonicalContextJson(observed.map(semantic))!==canonicalContextJson(candidates.map(c=>semantic(c.source))))throw new Error('Uma fonte candidata mudou durante a preparação do conhecimento.');
 // Domain providers capture current authorized material directly. A new capture
 // at the result boundary checks all returned and omitted domain candidates.
 const contributed=options.demand?await projects.contributedKnowledge(project,user,scope,options.demand,Math.max(1,defaultKnowledgeRetrievalPolicy().maxCandidates-candidates.length)):{sources:[],relations:[]};
 active(signal);
 for(const item of contributed.sources)candidates.push({...item,authorizationPolicy:configured.id+':'+policyHash});
 const ordered=candidates.sort((a,b)=>a.source.id<b.source.id?-1:a.source.id>b.source.id?1:0);
 if(new Set(ordered.map(c=>c.source.id)).size!==ordered.length)throw new Error('Candidato de conhecimento ambíguo.');
 const relations:KnowledgeRelation[]=[...contributed.relations];
 for(const relation of configured.relations??[]){const from=references.get(relation.from),to=references.get(relation.to);if(from&&to)relations.push({...relation,from,to});}
 // Reviewed records already bind their source paths to hashes. Relate only those also authorized in this catalog.
 for(const [recordId,paths] of configured.graph||configured.relations?.length?reviewedSources:[]){
  const targets=new Set(paths);
  for(const candidate of ordered)if(candidate.source.logicalPath&&targets.has(candidate.source.logicalPath)&&candidate.source.id!==recordId)relations.push({from:recordId,to:candidate.source.id,kind:'depends_on',origin:'reviewed_record'});
 }
 const graph=buildKnowledgeGraph(ordered.map(candidate=>candidate.source),relations);
 return {schemaVersion:1,policyId:'orbit-knowledge-catalog/1',policyHash,catalogHash:hashContextValue({policyHash,sources:ordered.map(c=>({source:semantic(c.source),authorizationPolicy:c.authorizationPolicy})),...(graph?{graphHash:graph.hash}:{})}),candidates:ordered,...(graph?{graph}:{}),...((configured.semanticSources??[]).length?{semanticSourceIds:(configured.semanticSources??[]).flatMap(reference=>references.get(reference)??[])}:{}),...(unavailableReviewedRecords.length?{unavailableReviewedRecords}:{})};
}
/** Rebuild only the explicit catalog to reauthorize both selected and omitted
 * candidates. A corpus change may change ranking and cannot update an old run. */
export async function revalidateKnowledgeCandidates(options:KnowledgeHostOptions,catalog:KnowledgeCandidateCatalog):Promise<void>{
 const current=await prepareKnowledgeCandidates(options);
 if(current.policyHash!==catalog.policyHash||current.catalogHash!==catalog.catalogHash)throw new Error('O corpus de conhecimento mudou ou perdeu autorização.');
}

/** Captured selections are replayed against the current authorized corpus, without another provider request. */
export function semanticSelectionForManifest(manifest:ContextManifest|null|undefined):SemanticSelection|null{
 const metadata=manifest?.configuration.knowledgeRetrieval;
 const captured=metadata&&typeof metadata==='object'&&!Array.isArray(metadata)?metadata.semantic:undefined;
 if(captured===undefined)return null;
 if(!captured||typeof captured!=='object'||Array.isArray(captured)||captured.schemaVersion!==1||!embeddingModelKnown(captured.model))throw new Error('Captura semântica inválida.');
 return captured as unknown as SemanticSelection;
}
function semanticRanker(db:Db,scope:ContextManifestIdentity):SemanticRanker{
 const embeddings=new OrbitEmbeddingsService(),service=new OrbitKnowledgeRetrievalService(db,embeddings);
 return {model:embeddings.descriptor.id,rank:async(query,candidates)=>{
  if(!scope.workspaceId||!service.isAvailable())return null;
  const text=redactContext(query).trim().slice(0,8000);if(!text)return [];
  const ranked=await service.rank({workspaceId:scope.workspaceId,pluginId:'project-context',collectionId:hashContextValue({runtime:scope.runtimeId,project:scope.projectId,actor:scope.actorId})},text,candidates.map(candidate=>({key:candidate.id,text:redactContext(candidate.text),value:candidate.id})),6);
  return ranked.map(row=>({id:row.value,score:Math.min(1,Math.max(0,row.score))}));
 }};
}

export const projectKnowledgeRetriever=new ProjectKnowledgeRetriever();
const retrieval=projectKnowledgeRetriever;
/** Host composition seam shared by the two queues. Semantic fallback requires explicit authorization and a configured provider. */
export async function prepareProjectKnowledge(options:KnowledgeHostOptions&{scope:ContextManifestIdentity;compilerPolicy:ContextCompilerPolicy|null;policy:KnowledgeRetrievalPolicy;db?:Db;semanticSelection?:SemanticSelection|null;card:{id:string;title:string;description:string;card_revision?:number|null}}){
 if(!options.compilerPolicy)throw new Error('A recuperação lexical exige o Context Compiler.');
 if(options.scope.actorId!==options.user||options.scope.projectId!==options.project.id||options.scope.cardId!==options.card.id||options.scope.cardRevision!==options.card.card_revision)throw new Error('Identidade da demanda de conhecimento incompatível.');
 if(canonicalContextJson(knowledgePolicyFromHost(options.compilerPolicy))!==canonicalContextJson(options.policy))throw new Error('A política de recuperação do host mudou durante a preparação.');
 const host={...options,workspaceId:options.scope.workspaceId,demand:{cardId:options.card.id,cardRevision:options.scope.cardRevision!}};
 const catalog=await prepareKnowledgeCandidates(host);
 const semanticEnabled=process.env.ORBIT_KNOWLEDGE_SEMANTIC_ENABLED==='1'&&options.permissions.includes('ai.read')&&!!catalog.semanticSourceIds?.length&&!!options.db&&options.semanticSelection!==null;
 if(options.semanticSelection&&!semanticEnabled)throw new Error('A autorização da seleção semântica capturada mudou.');
 const semanticOptions=semanticEnabled?{sourceIds:new Set(catalog.semanticSourceIds),ranker:semanticRanker(options.db!,options.scope),...(options.semanticSelection?{captured:options.semanticSelection}:{})}:undefined;
 const result=await retrieval.retrieve({semantic:semanticOptions,identity:options.scope,checkout:{approvedRootHash:hashContextText(options.project.root)},query:knowledgeQueryFromCard(options.card),candidates:catalog.candidates,relations:catalog.graph?.edges,policy:options.policy,signal:options.signal,authorize:async candidate=>{
  active(options.signal);
  // Product observations are authorized as one capture before and after local ranking.
  // They are never eligible for the document-only external semantic provider.
  if(candidate.source.origin==='product_knowledge')return true;
  const observed=await options.projects.revalidateSelection(options.project,options.user,[candidate.source],{workspaceId:options.scope.workspaceId});
  active(options.signal);
  return canonicalContextJson(observed.map(semantic))===canonicalContextJson([semantic(candidate.source)]);
 }});
 await revalidateKnowledgeCandidates(host,catalog);
 const inputs=knowledgeCompileInputs(result);
 return {...inputs,result,metadata:{...knowledgeRetrievalMetadata(result),catalogPolicyHash:catalog.policyHash,catalogHash:catalog.catalogHash} as ContextObject};
}

export class KnowledgeGraphSourceUnavailable extends Error {}

/** Current, authorized graph and transitive impact evidence. The caller supplies a card's permissions and scope. */
export async function inspectKnowledgeGraph(options:KnowledgeHostOptions,sourceId?:string){
 const catalog=await prepareKnowledgeCandidates(options);
 if(sourceId!==undefined&&!catalog.candidates.some(candidate=>candidate.source.id===sourceId))throw new KnowledgeGraphSourceUnavailable('Fonte de conhecimento não disponível no catálogo.');
 const impact=sourceId&&catalog.graph?traverseKnowledgeGraph(catalog.graph,[sourceId],'impact'):[];
 const related=sourceId&&catalog.graph?traverseKnowledgeGraph(catalog.graph,[sourceId],'related'):[];
 await revalidateKnowledgeCandidates(options,catalog);
 return {schemaVersion:1,catalogHash:catalog.catalogHash,graph:catalog.graph??null,sources:catalog.candidates.map(({source})=>({id:source.id,type:source.type,version:source.version,contentHash:source.contentHash,trust:source.trust})),unavailableReviewedRecords:catalog.unavailableReviewedRecords??[],sourceId:sourceId??null,impact,related};
}
