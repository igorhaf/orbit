import {type RuntimeIoSample, type RuntimeResourceSample, type ResourceScope, type ObservabilityOperationMode, type ModelCostReceipt, type BudgetWindowMetric, type CompactionCounters} from '../ports/observability';
import {browserResourceCounterNames} from '../domain/browser-resource-observation';
import {componentEvidenceComponents,componentEvidenceCounters,isComponentEvidenceComponent} from './component-evidence';


const ioFields={read_bytes:'readBytes',write_bytes:'writeBytes',rchar:'logicalReadBytes',wchar:'logicalWriteBytes'} as const;
export function parseProcIo(text:string):RuntimeIoSample|null{
  const values:Record<string,number>={};
  for(const line of text.split('\n')){
    const match=/^([a-z_]+):\s*(\d+)$/.exec(line);
    if(!match||!Object.hasOwn(ioFields,match[1]))continue;
    const key=ioFields[match[1] as keyof typeof ioFields],value=Number(match[2]);
    if(Object.hasOwn(values,key)||!Number.isSafeInteger(value)||value<0)return null;
    values[key]=value;
  }
  return normalizeRuntimeIo({source:'linux-proc-self-io',...values});
}
function normalizeRuntimeIo(value:unknown):RuntimeIoSample|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>,keys=Object.values(ioFields);
  if(row.source!=='linux-proc-self-io'||Object.keys(row).length!==keys.length+1||keys.some(key=>typeof row[key]!=='number'||!Number.isSafeInteger(row[key])||Number(row[key])<0))return null;
  return {source:'linux-proc-self-io',readBytes:Number(row.readBytes),writeBytes:Number(row.writeBytes),logicalReadBytes:Number(row.logicalReadBytes),logicalWriteBytes:Number(row.logicalWriteBytes)};
}

/** A process-wide gauge cannot be attributed to a selected Card or component. */
export function globalRuntimeResourceScope(scope:ResourceScope):boolean{
  return [scope.cardId,scope.runId,scope.boardId,scope.cardScope,scope.component,scope.agent,scope.model,scope.operationMode,scope.subsystem].every(value=>value===undefined||value===null);
}

export function normalizeRuntimeResources(value:unknown):RuntimeResourceSample|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>,measurements=['rssBytes','heapUsedBytes','heapTotalBytes','externalBytes','cpuUserMicros','cpuSystemMicros','uptimeSeconds'] as const;
  if(row.source!=='node-api-process'||typeof row.observedAt!=='string'||row.observedAt.length>40||!Number.isFinite(Date.parse(row.observedAt))||Object.keys(row).length!==measurements.length+2+(row.io!==undefined?1:0)||measurements.some(key=>typeof row[key]!=='number'||!Number.isSafeInteger(row[key])||Number(row[key])<0)||Number(row.heapUsedBytes)>Number(row.heapTotalBytes))return null;
  const io=row.io!==undefined?normalizeRuntimeIo(row.io):null;if(row.io!==undefined&&!io)return null;
  return {source:'node-api-process',observedAt:row.observedAt,rssBytes:Number(row.rssBytes),heapUsedBytes:Number(row.heapUsedBytes),heapTotalBytes:Number(row.heapTotalBytes),externalBytes:Number(row.externalBytes),cpuUserMicros:Number(row.cpuUserMicros),cpuSystemMicros:Number(row.cpuSystemMicros),uptimeSeconds:Number(row.uptimeSeconds),...(io?{io}:{})};
}
const observedIntegrationComponents=['trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser','olx_session','olx_session_check','dropbox','github','gmail','outlook_mail','webhooks','google_drive','github_actions','gitlab_ci','bamboo','alexa_certificate','meta_whatsapp','usda_fooddata','embedding_local','embedding_openai','forge_gateway','workspace_gateway','cloudflare_ready','credential_migration','credential_migration_api','integration_collector'] as const;
const sharedIntegrationProducts=['forge','workspace','rumo','gastro-oceanica'] as const;
const integrationProducts:Record<typeof observedIntegrationComponents[number],readonly string[]>={
  trello:['forge','rumo'],olx_official:['rumo'],rumo_finance:['rumo'],
  google_calendar:sharedIntegrationProducts,google_authorization:sharedIntegrationProducts,microsoft_graph:sharedIntegrationProducts,
  spider:['forge'],olx_https:['rumo'],olx_browser:['rumo'],olx_session:['rumo'],olx_session_check:['rumo'],
  dropbox:sharedIntegrationProducts,github:sharedIntegrationProducts,gmail:sharedIntegrationProducts,outlook_mail:sharedIntegrationProducts,
  credential_migration:sharedIntegrationProducts,credential_migration_api:sharedIntegrationProducts,webhooks:sharedIntegrationProducts,google_drive:sharedIntegrationProducts,github_actions:sharedIntegrationProducts,gitlab_ci:sharedIntegrationProducts,bamboo:sharedIntegrationProducts,
  alexa_certificate:sharedIntegrationProducts,meta_whatsapp:['forge','workspace','rumo'],usda_fooddata:['rumo'],
  embedding_local:sharedIntegrationProducts,embedding_openai:sharedIntegrationProducts,forge_gateway:sharedIntegrationProducts,workspace_gateway:sharedIntegrationProducts,
  cloudflare_ready:sharedIntegrationProducts,integration_collector:sharedIntegrationProducts,
};
export function integrationComponentInProduct(component:string,product:string):boolean{
  return isObservedIntegrationComponent(component)&&integrationProducts[component].includes(product);
}
export function isObservedIntegrationComponent(value:unknown):value is typeof observedIntegrationComponents[number]{return typeof value==='string'&&observedIntegrationComponents.some(component=>component===value);}
const observabilityComponents=['orchestrator','recovery','arp','router','budget','operational_agents','prompt_engine','marketplace','delivery','gate','context-bridge','context-compiler','compactor','card_dependencies','card_succession','tools','independent_validation','validation','lexical','graph','knowledge_record_host','memory','discovery_journal','discovery_review','dsr','semantic','psr','kr','oke','da',...componentEvidenceComponents,...observedIntegrationComponents];
export function isObservabilityComponent(value:unknown):value is string{return typeof value==='string'&&observabilityComponents.includes(value)}
export const observabilitySubsystems={
  execution:['orchestrator','recovery','arp','router','budget','operational_agents','prompt_engine','tools','provider_process','independent_validation','card_dependencies','card_succession','cvm'],
  knowledge:['context-bridge','context-compiler','compactor','lexical','semantic','graph','memory','discovery_journal','discovery_review','kr','oke','knowledge_record_host','pcr','ce'],
  reconciliation:['delivery','gate','validation','psr','dsr','da','pce','plugin_architecture','plugin_operations'],
  marketplace:['marketplace'],
  integrations:observedIntegrationComponents,
} as const;
export type ObservabilitySubsystem=keyof typeof observabilitySubsystems;
export function isObservabilitySubsystem(value:unknown):value is ObservabilitySubsystem{
  return typeof value==='string'&&Object.hasOwn(observabilitySubsystems,value);
}
export function isObservabilityOperationMode(value:unknown):value is ObservabilityOperationMode{return value==='deterministic'||value==='assisted'||value==='unknown'}
const observabilityUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isObservabilityCardScope(value:unknown):value is string[]{return Array.isArray(value)&&value.every(id=>typeof id==='string'&&observabilityUuid.test(id))}

/** The router receipt has no billing currency. Preserve unknown values and never infer one. */
export function normalizeModelCostReceipt(value:unknown,product?:string):ModelCostReceipt|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>;
  const eventId=row.eventId,receiptProduct=row.product;
  if(typeof eventId!=='string'||eventId.length>150||typeof receiptProduct!=='string'||
    ![`${receiptProduct}_model_routing:`,`${receiptProduct}_prompt_model:`].some(prefix=>eventId.startsWith(prefix))||
    (product!==undefined&&receiptProduct!==product)||
    typeof row.observedAt!=='string'||!Number.isFinite(Date.parse(row.observedAt))||
    ['cardId','runId','model'].some(key=>row[key]!==null&&row[key]!==undefined&&(typeof row[key]!=='string'||row[key].length>100)))return null;
  const cost=row.estimatedCost===null||row.estimatedCost===undefined?null:typeof row.estimatedCost==='number'?row.estimatedCost:NaN;
  if(cost!==null&&(!Number.isFinite(cost)||cost<0||cost>100_000_000))return null;
  return {eventId,product:receiptProduct,cardId:typeof row.cardId==='string'?row.cardId:null,runId:typeof row.runId==='string'?row.runId:null,model:typeof row.model==='string'?row.model:null,observedAt:row.observedAt,estimatedCost:cost,unit:null,kind:'model_router_estimate'};
}

/** Accept numeric aggregates only. Additional payload fields never cross hosts. */
export function normalizeBudgetWindow(value:unknown):BudgetWindowMetric|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>,counts=['attempts','planned','measured','partial','unknown','notUsed','blocked'] as const;
  const amounts=['estimatedInput','estimatedOutput','observedInput','observedOutput','observedCachedInput'] as const;
  const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
  if(counts.some(key=>!valid(row[key]))||amounts.some(key=>row[key]!==null&&!valid(row[key])))return null;
  const result=Object.fromEntries([...counts,...amounts].map(key=>[key,row[key]])) as BudgetWindowMetric;
  if(result.planned>result.attempts||result.blocked>result.attempts||result.measured+result.partial+result.unknown+result.notUsed!==result.attempts)return null;
  if((result.planned===0)!==(result.estimatedInput===null)||(result.planned===0)!==(result.estimatedOutput===null))return null;
  const measured=result.measured+result.partial;
  if((measured===0)!==(result.observedInput===null)||(measured===0)!==(result.observedOutput===null)||(measured===0)!==(result.observedCachedInput===null)||(result.observedCachedInput??0)>(result.observedInput??0))return null;
  return result;
}

export function parseProductObservabilityRequest(payload:Record<string,unknown>){
  if(Object.keys(payload).some(key=>!['operation','actorEmail','cardId','runId','component','agent','model','hours','cardScope','operationMode','subsystem'].includes(key))||
    payload.operation!=='observability_read'||typeof payload.actorEmail!=='string'||payload.actorEmail.length>254||
    ['cardId','runId'].some(key=>payload[key]!==undefined&&(typeof payload[key]!=='string'||!observabilityUuid.test(payload[key])))||
    payload.cardScope!==undefined&&!isObservabilityCardScope(payload.cardScope)||payload.operationMode!==undefined&&!isObservabilityOperationMode(payload.operationMode)||
    payload.component!==undefined&&!isObservabilityComponent(payload.component)||payload.subsystem!==undefined&&!isObservabilitySubsystem(payload.subsystem)||
    ['agent','model'].some(key=>payload[key]!==undefined&&(typeof payload[key]!=='string'||payload[key].length>100||!(key==='model'?/^[\w.:/@+-]+$/:/^[\w.:/+-]+$/).test(payload[key])))||
    typeof payload.hours!=='number'||![1,24,168,720].includes(payload.hours))return null;
  return {actorEmail:payload.actorEmail,filters:{cardId:typeof payload.cardId==='string'?payload.cardId:undefined,runId:typeof payload.runId==='string'?payload.runId:undefined,component:typeof payload.component==='string'?payload.component:undefined,agent:typeof payload.agent==='string'?payload.agent:undefined,model:typeof payload.model==='string'?payload.model:undefined,hours:payload.hours,subsystem:isObservabilitySubsystem(payload.subsystem)?payload.subsystem:undefined,cardScope:isObservabilityCardScope(payload.cardScope)?[...new Set(payload.cardScope.map(id=>id.toLowerCase()))]:undefined,operationMode:isObservabilityOperationMode(payload.operationMode)?payload.operationMode:undefined}};
}

/** Measurable data handoffs on the canonical Architecture Registry. Each value
 * is sourced from an established receipt, never inferred from neighbouring events. */
export const connectionMeasurements={
  'ce>cc':'eligible_context_utf8',
  'cc>manifest':'compiled_manifest_receipt',
  'cc>orchestrator':'delivered_compiled_utf8',
  'orchestrator>codex':'adapter_envelope_utf8',
  'manifest>bridge':'bound_manifest_receipt',
  'bridge>mcp':'adapter_response_utf8',
  'lexical>ce':'selected_rendered_knowledge_utf8',
  'graph>ce':'selected_rendered_knowledge_utf8',
  'hybrid>cc':'selected_rendered_knowledge_utf8',
} as const;
export type ObservabilityConnection=keyof typeof connectionMeasurements;
export type ConnectionWindowMetric={product:string;edge:ObservabilityConnection;bucket:string;operations:number;knownBytes:number;bytes:number|null;knownItems:number;items:number|null};

const compactionCounterNames=['compactionOriginalEstimatedBytes','compactionDeliveredEstimatedBytes','compactionSavedEstimatedBytes','compactionLexicalBlocks','compactionSemanticBlocks','compactionSemanticAttempts','compactionExcerptOriginalEstimatedBytes','compactionExcerptDeliveredEstimatedBytes'] as const;
export const retrievalCounterNames={lexical:['lexicalCandidates','lexicalCorpusBytes','lexicalCacheHits','lexicalCacheMisses','lexicalSelectedChunks','semanticSelectionReplays'],semantic:['embeddingCacheHits','embeddingCacheMisses','embeddingRequests','embeddingPassages','embeddingQueries']} as const;
export function mergeRemoteResourceCounters(base:unknown,resource:unknown,events:number,component:string):unknown{
  if(resource===undefined)return base;
  const key=component==='lexical'?lexicalCpuCounter:isObservedIntegrationComponent(component)&&!['olx_browser','olx_session','integration_collector'].includes(component)?integrationCpuCounter:null;
  if(!key||!base||typeof base!=='object'||Array.isArray(base)||Object.hasOwn(base,key))return null;
  const normalized=normalizeNamedCounters(resource,events,[key]);
  return normalized?{...base,...normalized}:null;
}

export function mergeRemoteBrowserResourceCounters(base:unknown,resource:unknown,events:number,component:string):unknown{
  if(resource===undefined)return base;
  if(!['olx_browser','olx_session'].includes(component)||!base||typeof base!=='object'||Array.isArray(base)||browserResourceCounterNames.some(key=>Object.hasOwn(base,key)))return null;
  const normalized=normalizeNamedCounters(resource,events,browserResourceCounterNames);
  return normalized?{...base,...normalized}:null;
}

export const lexicalCpuCounter='lexicalThreadCpuMicros';
export const integrationCpuCounter='providerDecodeCpuMicros';
const integrationCounterNames=['providerHttpRequests','providerRetryAttempts','providerRequestBodyBytes','providerResponseBodyBytes','providerHttp2xx','providerHttp3xx','providerHttp4xx','providerHttp5xx','providerNoResponse'] as const;
const browserCounters=['browserPublished','browserIntervention','browserFailed','browserInconclusive'] as const;
const browserSessionCounters=['browserSessionCaptured','browserSessionClosed','browserSessionFailed'] as const;
const sessionCheckCounters=['sessionCheckValid','sessionCheckExpired','sessionCheckUnknown'] as const;
const lossCounters=['collectorOverloadLosses','collectorInvalidReceipts','collectorShutdownLosses','collectorUnconfirmedWrites'] as const;
export function normalizeIntegrationCounters(raw:unknown,events:number,component?:string):CompactionCounters|null{
  if(component==='olx_browser'||component==='olx_session'||component==='integration_collector'){
    const names=component==='olx_browser'?browserCounters:component==='olx_session'?browserSessionCounters:lossCounters;
    const hasResources=component!=='integration_collector'&&raw&&typeof raw==='object'&&browserResourceCounterNames.some(name=>Object.hasOwn(raw,name));
    const counters=normalizeNamedCounters(raw,events,hasResources?[...names,...browserResourceCounterNames]:names);
    if(!counters||names.some(name=>counters[name].known!==events))return null;
    const total=names.reduce((sum,name)=>sum+Number(counters[name].sum),0);
    if(component==='integration_collector')return total>=events?counters:null;
    if(total!==events)return null;
    if(hasResources){
      const {browserRequestsStarted:started,browserRequestsFinished:finished,browserRequestsFailed:failed,browserRequestsSized:sized,
        browserRequestBodyBytes:sent,browserResponseBodyBytes:received,browserCpuSamples:cpuSamples,browserObservedCpuMicros:cpu,
        browserRssSamples:rssSamples,browserSampledPeakRssKiB:rss}=counters;
      if([finished,failed,sized,cpuSamples,rssSamples].some(metric=>metric.known!==started.known)||Number(finished.sum)+Number(failed.sum)>Number(started.sum)||Number(sized.sum)>Number(finished.sum)||Number(rssSamples.sum)>Number(cpuSamples.sum)||
        sent.known!==received.known||sent.known>Number(sized.sum)||sent.known>sized.known||cpu.known>Number(cpuSamples.sum)||cpu.known>cpuSamples.known||rss.known>Number(rssSamples.sum)||rss.known>rssSamples.known)return null;
      if(component==='olx_session'&&(sized.sum!==null&&sized.sum!==0||sent.known!==0||received.known!==0))return null;
    }
    return counters;
  }
  const names=component==='olx_session_check'?[...integrationCounterNames,integrationCpuCounter,...sessionCheckCounters]:raw&&typeof raw==='object'&&Object.hasOwn(raw,integrationCpuCounter)?[...integrationCounterNames,integrationCpuCounter]:integrationCounterNames;
  const counters=normalizeNamedCounters(raw,events,names);
  if(!counters||counters.providerHttpRequests.known!==events||counters.providerHttpRequests.sum!==events)return null;
  for(const name of ['providerRetryAttempts','providerHttp2xx','providerHttp3xx','providerHttp4xx','providerHttp5xx','providerNoResponse']){
    if(counters[name].known!==events||Number(counters[name].sum)>events)return null;
  }
  if(component==='olx_session_check'&&(sessionCheckCounters.some(name=>counters[name].known!==events)||sessionCheckCounters.reduce((sum,name)=>sum+Number(counters[name].sum),0)!==events||['providerRequestBodyBytes','providerResponseBodyBytes','providerDecodeCpuMicros'].some(name=>counters[name].known!==0)))return null;
  return counters;
}
export function normalizeCompactionCounters(raw:unknown,events:number):CompactionCounters|null{
  return normalizeNamedCounters(raw,events,compactionCounterNames);
}
export function normalizeRetrievalCounters(raw:unknown,events:number,component:'lexical'|'semantic'):CompactionCounters|null{
  const names=retrievalCounterNames[component];
  return normalizeNamedCounters(raw,events,component==='lexical'&&raw&&typeof raw==='object'&&Object.hasOwn(raw,lexicalCpuCounter)?[...names,lexicalCpuCounter]:names);
}
export function normalizeComponentEvidenceCounters(raw:unknown,events:number,component:string):CompactionCounters|null{
  if(!isComponentEvidenceComponent(component)||!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const names=Object.keys(raw),allowed:readonly string[]=componentEvidenceCounters[component];
  if(!names.length||names.some(name=>!allowed.includes(name)))return null;
  return normalizeNamedCounters(raw,events,names);
}
function normalizeNamedCounters(raw:unknown,events:number,names:readonly string[]):CompactionCounters|null{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const value=raw as Record<string,unknown>,result:CompactionCounters={};
  const keys=Object.keys(value);if(keys.length!==names.length||keys.some(key=>!names.includes(key)))return null;
  const count=(item:unknown):item is number=>typeof item==='number'&&Number.isSafeInteger(item)&&item>=0;
  for(const key of names){
    const item=value[key] as Record<string,unknown>|undefined;
    if(!item||typeof item!=='object'||Array.isArray(item)||!count(item.known)||item.known>events||typeof item.latestAt!=='string'||!Number.isFinite(Date.parse(item.latestAt))||item.sum!==null&&!count(item.sum)||item.latest!==null&&!count(item.latest)||item.known===0&&item.sum!==null||item.known>0&&item.sum===null||item.latest!==null&&(item.known===0||item.sum===null||Number(item.latest)>Number(item.sum)))return null;
    if(['providerProcessPeakRssKiB','providerInteractiveRssBoundaryMaxKiB','browserSampledPeakRssKiB'].includes(key)&&((item.known===0&&item.max!==null)||(item.known>0&&(!count(item.max)||Number(item.max)>Number(item.sum)||item.latest!==null&&Number(item.max)<Number(item.latest)))))return null;
    result[key]={sum:item.sum as number|null,known:item.known,latest:item.latest as number|null,latestAt:item.latestAt,...(['providerProcessPeakRssKiB','providerInteractiveRssBoundaryMaxKiB','browserSampledPeakRssKiB'].includes(key)?{max:item.max as number|null}:{})};
  }
  return result;
}

/** Validate and reconstruct fixed fields at the federation boundary. Missing
 * byte measurements remain null, even when a counted transfer exists. */
export function normalizeConnectionWindow(value:unknown,product:string):ConnectionWindowMetric|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>;
  const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
  if(row.product!==product||typeof row.edge!=='string'||!Object.hasOwn(connectionMeasurements,row.edge)||typeof row.bucket!=='string'||!Number.isFinite(Date.parse(row.bucket))||
    !valid(row.operations)||row.operations<1||!valid(row.knownBytes)||row.knownBytes>row.operations||!valid(row.knownItems)||row.knownItems>row.operations||
    (row.knownBytes===0?row.bytes!==null:!valid(row.bytes))||(row.knownItems===0?row.items!==null:!valid(row.items)))return null;
  return {product,edge:row.edge as ObservabilityConnection,bucket:row.bucket,operations:row.operations,knownBytes:row.knownBytes,bytes:row.bytes as number|null,knownItems:row.knownItems,items:row.items as number|null};
}
