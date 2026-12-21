import {hashContextValue,type ContextManifest} from './context-manifest';
export type ModelCatalogOption={id:string;name:string;version:string;reasoningEfforts:string[];defaultReasoningEffort:string;isDefault:boolean};
export const MODEL_CATALOG=Symbol('ORBIT_MODEL_CATALOG');
export interface ModelCatalog{models():Promise<ModelCatalogOption[]>}
import type {PriorBudgetAttempt,CapacityFailure} from './token-budget';
import {isId} from '../domain/identifiers';

const modelId=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
const actions=['analyze','review-code','implement-feature'];
type ModelProfile={id:string;tier:number;contextWindow:number;inputCost:number|null;outputCost:number|null};
type RoutingPolicy={profiles:ModelProfile[];minimumTier:number;maxEstimatedCost:number|null};
export type ModelHistory={id:string;attempts:number;successes:number;meanSeconds:number|null};
export type ModelCapacityEvidence={runId:string;model:string;contextWindow:number;decisionHash:string;reason:CapacityFailure['kind']};
export type ModelCapacityAttempt=PriorBudgetAttempt&{model:string|null;route:unknown;decisionHash:string|null;promptHash:string|null;requestedConfigHash:string|null};
export type ModelRoutingReceipt={schemaVersion:1;requested:string|null;selected:string|null;strategy:'manual'|'lowest_known_cost'|'capability'|'provider_default'|'catalog_unavailable'|'capacity_escalation';policyHash:string;catalogHash:string|null;estimatedInput:number;estimatedOutput:number;minimumTier:number;contextWindow:number|null;estimatedCost:number|null;observedHistory:ModelHistory|null;escalation?:ModelCapacityEvidence};
function natural(value:unknown,min:number,max:number,label:string):number{
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)throw new Error(`${label} inválido.`);
  return value;
}
function cost(value:unknown):number|null{
  if(value===undefined||value===null)return null;
  if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1_000_000)throw new Error('Custo de modelo inválido.');
  return value;
}
function record(value:unknown,allowed:string[]):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!allowed.includes(key)))throw new Error('Política de roteamento de modelos inválida.');
  return value as Record<string,unknown>;
}
export function modelRoutingPolicy(value:unknown,action:string):RoutingPolicy{
  if(value===undefined)return {profiles:[],minimumTier:0,maxEstimatedCost:null};
  const raw=record(value,['profiles','minimum_tier','max_estimated_cost']);
  if(!Array.isArray(raw.profiles)||!raw.profiles.length||raw.profiles.length>50)throw new Error('Informe perfis de modelos autorizados.');
  const profiles=raw.profiles.map(item=>{
    const row=record(item,['id','tier','context_window','input_cost_per_million','output_cost_per_million']);
    if(typeof row.id!=='string'||!modelId.test(row.id))throw new Error('Identificador de modelo inválido.');
    return {id:row.id,tier:natural(row.tier,1,10,'Capacidade'),contextWindow:natural(row.context_window,1,10_000_000,'Janela de contexto'),inputCost:cost(row.input_cost_per_million),outputCost:cost(row.output_cost_per_million)};
  });
  if(new Set(profiles.map(profile=>profile.id)).size!==profiles.length)throw new Error('Perfis de modelos duplicados.');
  const tiers=raw.minimum_tier===undefined?{}:record(raw.minimum_tier,actions);
  for(const value of Object.values(tiers))natural(value,1,10,'Capacidade mínima');
  return {profiles,minimumTier:tiers[action]===undefined?(action==='implement-feature'?2:1):Number(tiers[action]),maxEstimatedCost:cost(raw.max_estimated_cost)};
}

/** The same demand and requested configuration may reuse only recorded provider
 * capacity failures from sealed earlier decisions. A failed test or timeout alone
 * supplies no evidence that a larger model would help. */
export function priorModelCapacityEvidence(attempts:ModelCapacityAttempt[],promptHash:string,requestedConfigHash:string,policy:RoutingPolicy):ModelCapacityEvidence|undefined{
  const policyHash=hashContextValue(policy);
  let result:ModelCapacityEvidence|undefined;
  for(const row of attempts){
    if(row.status!=='failed'||row.promptHash!==promptHash||row.requestedConfigHash!==requestedConfigHash||!isId(row.id)||!row.decisionHash||!(/^[a-f0-9]{64}$/.test(row.decisionHash)))continue;
    const route=row.route as Partial<ModelRoutingReceipt>|null;
    const usage=row.usage as {schemaVersion?:unknown;capacityFailure?:CapacityFailure}|null;
    const failure=usage?.capacityFailure;
    if(usage?.schemaVersion!==1||failure?.kind!=='context_window_exceeded'||failure.source!=='codex_error_event'||!['provider_code','explicit_diagnostic'].includes(failure.evidence))continue;
    if(route?.schemaVersion!==1||route.policyHash!==policyHash||!row.model||!modelId.test(row.model)||route.selected!==row.model||typeof route.contextWindow!=='number'||!Number.isSafeInteger(route.contextWindow)||route.contextWindow<1||route.contextWindow>10_000_000)continue;
    if(!result||route.contextWindow>=result.contextWindow)result={runId:row.id,model:row.model,contextWindow:route.contextWindow,decisionHash:row.decisionHash,reason:failure.kind};
  }
  return result;
}

/** Selection uses the provider's current catalog. Profiles record project-verified
 * capability, window and prices in a single currency, per million units. */
export function resolveExecutionModel(input:{requested:string|null;policy:RoutingPolicy;catalog:ModelCatalogOption[]|null;estimatedInput:number;estimatedOutput:number;history?:ModelHistory[];capacityEvidence?:ModelCapacityEvidence}):ModelRoutingReceipt{
  const {requested,policy,catalog,estimatedInput,estimatedOutput}=input;
  const escalation=requested===null?input.capacityEvidence:undefined;
  natural(estimatedInput,0,10_000_000,'Estimativa de entrada');natural(estimatedOutput,0,10_000_000,'Estimativa de saída');
  if(requested!==null&&!modelId.test(requested))throw new Error('Modelo solicitado inválido.');
  const available=(catalog??[]).filter(item=>modelId.test(item.id));
  const base={schemaVersion:1 as const,requested,policyHash:hashContextValue(policy),catalogHash:available.length?hashContextValue(available.map(item=>({id:item.id,isDefault:item.isDefault})).sort((a,b)=>a.id.localeCompare(b.id))):null,estimatedInput,estimatedOutput,minimumTier:policy.minimumTier};
  if(!available.length){
    if(requested||policy.profiles.length||escalation)throw new Error('Catálogo do provedor indisponível para a seleção autorizada.');
    return {...base,selected:null,strategy:'catalog_unavailable',contextWindow:null,estimatedCost:null,observedHistory:null};
  }
  const candidates=available.flatMap(option=>{
    if(requested&&option.id!==requested)return [];
    const profile=policy.profiles.find(row=>row.id===option.id);
    if(policy.profiles.length&&(!profile||profile.tier<policy.minimumTier||profile.contextWindow<estimatedInput+estimatedOutput))return [];
    if(escalation&&(!profile||profile.id===escalation.model||profile.contextWindow<=escalation.contextWindow))return [];
    const estimatedCost=profile&&profile.inputCost!==null&&profile.outputCost!==null?(profile.inputCost*estimatedInput+profile.outputCost*estimatedOutput)/1_000_000:null;
    if(policy.maxEstimatedCost!==null&&(estimatedCost===null||estimatedCost>policy.maxEstimatedCost))return [];
    const history=input.history?.find(row=>row.id===option.id)??null;
    return [{option,profile,estimatedCost,history}];
  });
  if(!candidates.length)throw new Error(escalation?'Nenhum modelo de maior janela atende à falha de capacidade observada e ao orçamento autorizado.':'Nenhum modelo disponível atende à capacidade, janela e orçamento autorizados.');
  candidates.sort((a,b)=>{
    const costOrder=(a.estimatedCost??Infinity)<(b.estimatedCost??Infinity)?-1:(a.estimatedCost??Infinity)>(b.estimatedCost??Infinity)?1:0;
    const reliableHistory=(row:ModelHistory|null)=>row&&row.attempts>=3?row.successes/row.attempts:null;
    const qualityA=reliableHistory(a.history)??0.5,qualityB=reliableHistory(b.history)??0.5;
    const observedOrder=policy.profiles.length?qualityB-qualityA||(a.history?.meanSeconds??Infinity)-(b.history?.meanSeconds??Infinity):0;
    return costOrder||observedOrder||Number(b.option.isDefault)-Number(a.option.isDefault)||(a.profile?.tier??0)-(b.profile?.tier??0)||a.option.id.localeCompare(b.option.id);
  });
  const chosen=candidates[0];
  // A catalog with no verified profile provides availability and provider preference only.
  if(!requested&&!policy.profiles.length&&!chosen.option.isDefault)return {...base,selected:null,strategy:'provider_default',contextWindow:null,estimatedCost:null,observedHistory:null};
  return {...base,selected:chosen.option.id,strategy:requested?'manual':escalation?'capacity_escalation':chosen.estimatedCost!==null?'lowest_known_cost':chosen.profile?'capability':'provider_default',contextWindow:chosen.profile?.contextWindow??null,estimatedCost:chosen.estimatedCost,observedHistory:chosen.history,...(escalation?{escalation}:{})};
}

export function capturedModelRouting(manifest:ContextManifest,selected:string|null):ModelRoutingReceipt|null{
  const raw=manifest.configuration.modelRouting;
  if(raw===undefined)return null;
  const receipt=raw as unknown as ModelRoutingReceipt;
  if(!receipt||receipt.schemaVersion!==1||manifest.identity.executor!=='codex'||receipt.selected!==selected||!['manual','lowest_known_cost','capability','provider_default','catalog_unavailable','capacity_escalation'].includes(receipt.strategy)||!(/^[a-f0-9]{64}$/.test(receipt.policyHash))||receipt.catalogHash!==null&&!/^[a-f0-9]{64}$/.test(receipt.catalogHash)||receipt.requested!==null&&!modelId.test(receipt.requested)||receipt.strategy==='manual'&&(receipt.requested!==selected||!selected)||receipt.strategy==='catalog_unavailable'&&(selected!==null||receipt.catalogHash!==null))throw new Error('Recibo de roteamento de modelos divergente.');
  natural(receipt.estimatedInput,0,10_000_000,'Estimativa de entrada');natural(receipt.estimatedOutput,0,10_000_000,'Estimativa de saída');natural(receipt.minimumTier,0,10,'Capacidade mínima');
  if(receipt.contextWindow!==null&&natural(receipt.contextWindow,1,10_000_000,'Janela de contexto')<receipt.estimatedInput+receipt.estimatedOutput)throw new Error('Janela insuficiente no recibo de roteamento.');
  if(receipt.strategy==='capacity_escalation'){
    const e=receipt.escalation;
    if(!e||receipt.requested!==null||!receipt.selected||!isId(e.runId)||!modelId.test(e.model)||e.model===receipt.selected||e.reason!=='context_window_exceeded'||!(/^[a-f0-9]{64}$/.test(e.decisionHash))||receipt.contextWindow===null||natural(e.contextWindow,1,10_000_000,'Janela anterior')>=receipt.contextWindow)throw new Error('Evidência de escalonamento divergente.');
  }else if(receipt.escalation!==undefined)throw new Error('Recibo de escalonamento incompatível.');
  if(receipt.estimatedCost!==null&&(!Number.isFinite(receipt.estimatedCost)||receipt.estimatedCost<0))throw new Error('Custo estimado inválido.');
  return receipt;
}
