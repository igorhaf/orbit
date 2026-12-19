import {HttpException,Inject,Injectable,type OnModuleInit,type OnModuleDestroy} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Db} from '../../db';
import {isProtectedFieldEnvelope,openProtectedField,sealProtectedField} from '../../data-protector';
import {hashContextText,hashContextValue} from '../../execution/context-manifest';
import type {CodexModelOption} from '../ai/codex-provider';
import {evaluateTokenBudget,measuredBudgetHistory,planTokenBudget,type BudgetMeasurementAttempt,type ExecutionUsage,type TokenBudgetPlan,type UsageCounts} from '../../execution/token-budget';

export type OperationalTrigger='submission'|'event'|'operation';
export type OperationalBudgetPolicy={maxInput:number|null;maxOutput:number|null;maxTotal:number|null;maxChainTotal:number|null;maxChainEstimatedTotal:number|null;maxProviderCalls:number|null;outputReserve:number|null;providerReserve:number|null};
export type OperationalBudgetReceipt={estimator:'utf8-bytes-upper-bound/1';inputBytes:number;providerReserve:number;outputReserve:number;status:'estimated'|'blocked'|ExecutionUsage['budgetStatus'];plan:TokenBudgetPlan|null;reason?:'estimate_or_accumulation';chainObserved?:ExecutionUsage['revisionObserved']};
export type OperationalAgent={key:string;kind:string;name:string;purpose:string;instructions:string;enabled:boolean;context:{historyMessages:number;toolIds:string[]|null};input:{maxChars:number};output:{maxChars:number;requiredPhrases:string[]};model:string|null;effort:string|null;permissions:string[];chain:string[];triggers:OperationalTrigger[];budget?:OperationalBudgetPolicy;eventTypes?:string[]};
export type OperationalModel={model:string;effort:string};
export type OperationalUsage={status:'observed'|'unknown'|'not_used';input:number|null;output:number|null;cachedInput:number|null};
export type OperationalTool={pluginId:string;id:string;name:string};
export type OperationalStepResult={output:string;tools:OperationalTool[];usage:OperationalUsage};
export type OperationalRunResult={runId:string;output:string;model:string;effort:string;tools:OperationalTool[];usage:{input:number|null;output:number|null;cachedInput:number|null;knownInput:number;knownOutput:number;knownCachedInput:number;measuredSteps:number;steps:number};completedSteps:number;budget?:{providerCalls:number;estimatedInput:number;estimatedOutput:number;status:string}};
export class OperationalStepError extends Error {
  constructor(readonly original:unknown,readonly usage:OperationalUsage,readonly tools:OperationalTool[]=[]){super('Etapa operacional falhou.');}
}
const slug=/^[a-z][a-z0-9-]{1,63}$/;
const permission=/^[a-z][a-z0-9_.-]{1,159}$/;
const toolId=/^[a-z][a-z0-9_.-]{1,159}$/;
const modelId=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
const effortId=/^[a-z][a-z0-9_-]{0,39}$/;
const triggers:OperationalTrigger[]=['submission','event','operation'];
const invalid=(message:string,status=400):never=>{throw new HttpException(message,status);};
function record(value:unknown,keys:string[]):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!keys.includes(key)))return invalid('Configuração do agente inválida.');
  return value as Record<string,unknown>;
}
function stringValue(value:unknown,max:number,label:string,empty=false):string{
  if(typeof value!=='string'||value.length>max||(!empty&&!value.trim()))return invalid(`${label} inválido.`);
  return value.trim();
}
function match(value:unknown,pattern:RegExp,label:string):string{
  if(typeof value!=='string'||!pattern.test(value))return invalid(`${label} inválido.`);return value;
}
function numberValue(value:unknown,min:number,max:number,label:string):number{
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)return invalid(`${label} inválido.`);return value;
}
function stringList(value:unknown,max:number,validate:(value:unknown)=>string):string[]{
  if(!Array.isArray(value)||value.length>max)return invalid('Lista do agente inválida.');
  const parsed=value.map(validate);if(new Set(parsed).size!==parsed.length)return invalid('A configuração contém itens duplicados.');return parsed;
}
export function validateOperationalBudget(value:unknown):OperationalBudgetPolicy|undefined{
  if(value===undefined||value===null)return undefined;
  const p=record(value,['maxInput','maxOutput','maxTotal','maxChainTotal','maxChainEstimatedTotal','maxProviderCalls','outputReserve','providerReserve']);
  const limit=(key:string,min=1,max=100_000_000)=>p[key]==null?null:numberValue(p[key],min,max,'Limite de orçamento');
  return {maxInput:limit('maxInput'),maxOutput:limit('maxOutput'),maxTotal:limit('maxTotal'),maxChainTotal:limit('maxChainTotal'),maxChainEstimatedTotal:limit('maxChainEstimatedTotal'),maxProviderCalls:limit('maxProviderCalls',1,5),outputReserve:limit('outputReserve',0),providerReserve:limit('providerReserve',0)};
}
export function validateOperationalAgent(value:unknown):OperationalAgent{
  const r=record(value,['key','kind','name','purpose','instructions','enabled','context','input','output','model','effort','permissions','chain','triggers','budget','eventTypes']);
  const key=match(r.key,slug,'Identificador'),kind=match(r.kind,slug,'Tipo de agente');
  const context=record(r.context,['historyMessages','toolIds']),input=record(r.input,['maxChars']),output=record(r.output,['maxChars','requiredPhrases']);
  if(typeof r.enabled!=='boolean')return invalid('Estado do agente inválido.');
  const chain=stringList(r.chain,4,value=>match(value,slug,'Etapa'));if(chain.includes(key))return invalid('A cadeia não pode conter o próprio agente.');
  const enabledTriggers=stringList(r.triggers,3,value=>{
    if(!triggers.includes(value as OperationalTrigger))return invalid('Acionamento inválido.');return value as OperationalTrigger;
  }) as OperationalTrigger[];
  if(!enabledTriggers.length)return invalid('Selecione um acionamento autorizado.');
  const budget=validateOperationalBudget(r.budget),eventTypes=r.eventTypes===undefined?undefined:stringList(r.eventTypes,20,value=>match(value,permission,'Evento de domínio'));
  if(eventTypes?.length&&!enabledTriggers.includes('event'))return invalid('Habilite o acionamento por evento para selecionar eventos de domínio.');
  return {key,kind,name:stringValue(r.name,100,'Nome'),purpose:stringValue(r.purpose,400,'Finalidade'),instructions:stringValue(r.instructions,4000,'Instruções',true),enabled:r.enabled,context:{historyMessages:numberValue(context.historyMessages,0,6,'Histórico'),toolIds:context.toolIds===null?null:stringList(context.toolIds,50,value=>match(value,toolId,'Ferramenta'))},input:{maxChars:numberValue(input.maxChars,1,4000,'Entrada')},output:{maxChars:numberValue(output.maxChars,1,24000,'Saída'),requiredPhrases:stringList(output.requiredPhrases,10,value=>stringValue(value,120,'Critério'))},model:r.model===null?null:match(r.model,modelId,'Modelo'),effort:r.effort===null?null:match(r.effort,effortId,'Esforço'),permissions:stringList(r.permissions,30,value=>match(value,permission,'Permissão')),chain,triggers:enabledTriggers,...(budget?{budget}:{}),...(eventTypes?{eventTypes}:{})};
}
export function resolveOperationalChain(agents:readonly OperationalAgent[],key:string,trigger:OperationalTrigger):OperationalAgent[]{
  const first=agents.find(agent=>agent.key===key);
  if(!first?.enabled||!first.triggers.includes(trigger))return invalid('Agente ou acionamento indisponível.',409);
  const following=first.chain.map(id=>{
    const agent=agents.find(candidate=>candidate.key===id);
    if(!agent?.enabled||agent.kind!==first.kind||agent.chain.length)return invalid(`Etapa ${id} indisponível ou incompatível com uma cadeia linear.`,409);
    return agent;
  });
  return [first,...following].map(agent=>structuredClone(agent));
}
export function validateOperationalOutput(agent:OperationalAgent,value:string){
  if(!value.trim()||value.length>agent.output.maxChars||agent.output.requiredPhrases.some(phrase=>!value.toLocaleLowerCase('pt-BR').includes(phrase.toLocaleLowerCase('pt-BR'))))return invalid('A saída não atende aos critérios de validação do agente.',409);
}
export function selectOperationalModel(agent:Pick<OperationalAgent,'model'|'effort'>,catalog:readonly CodexModelOption[],preference:{model?:string;effort?:string}={}):OperationalModel{
  const available=catalog.filter(model=>model.reasoningEfforts.length>0);
  const selected=agent.model!==null?available.find(model=>model.id===agent.model):available.find(model=>model.id===preference.model)??available.find(model=>model.isDefault)??available[0];
  if(!selected)return invalid('O modelo configurado não consta no catálogo utilizável.',409);
  const effort=agent.effort??(preference.effort&&selected.reasoningEfforts.includes(preference.effort)?preference.effort:selected.defaultReasoningEffort);
  if(!selected.reasoningEfforts.includes(effort))return invalid('O esforço configurado não é compatível com o modelo disponível.',409);
  return {model:selected.id,effort};
}
function observedInteger(value:unknown):number|null{
  const number=typeof value==='string'&&/^\d+$/.test(value)?Number(value):value;
  return typeof number==='number'&&Number.isSafeInteger(number)&&number>=0?number:null;
}
export async function readOperationalProviderUsage(db:Db,userId:string,title:string,providerCalled:boolean){
  if(!providerCalled)return {usage:{status:'not_used',input:0,output:0,cachedInput:0} as OperationalUsage,sessionUsage:{inputTokens:null,outputTokens:null}};
  const row=await db.one<{provider_input_tokens:number|null;provider_output_tokens:number|null;provider_cached_input_tokens:number|null}>("SELECT provider_input_tokens,provider_output_tokens,provider_cached_input_tokens FROM ai_activity_events WHERE actor_id=$1 AND kind='assistant' AND title=$2 ORDER BY created_at DESC LIMIT 1",[userId,title]);
  const input=observedInteger(row?.provider_input_tokens),output=observedInteger(row?.provider_output_tokens),cachedInput=observedInteger(row?.provider_cached_input_tokens);
  const usage:OperationalUsage=input!==null&&output!==null&&cachedInput!==null&&cachedInput<=input?{status:'observed',input,output,cachedInput}:{status:'unknown',input:null,output:null,cachedInput:null};
  return {usage,sessionUsage:{inputTokens:providerCalled?input:null,outputTokens:providerCalled?output:null}};
}
function fieldContext(namespace:string,kind:string,id:string){return {pluginId:namespace,kind,recordId:id,revision:1,path:'value'};}
function readProtected<T>(value:unknown,namespace:string,kind:string,id:string):T{
  if(!isProtectedFieldEnvelope(value))return invalid('Registro de agente protegido indisponível.',503);
  return openProtectedField<T>(value,fieldContext(namespace,kind,id));
}
function configurationId(ownerId:string,key:string){return `${ownerId}:${key}`;}
function safeUsage(usage:OperationalUsage):OperationalUsage{
  if(usage.status==='not_used')return {status:'not_used',input:0,output:0,cachedInput:0};
  const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
  if(usage.status==='observed'&&valid(usage.input)&&valid(usage.output)&&valid(usage.cachedInput)&&usage.cachedInput<=usage.input)return usage;
  return {status:'unknown',input:null,output:null,cachedInput:null};
}

/** Estimate only the actual envelope sent to the provider, plus an explicit
 * host-internal reservation. The provider's later measurement is authoritative. */
export function operationalBudgetPlan(agent:OperationalAgent,root:OperationalAgent,instruction:string,previous:BudgetMeasurementAttempt[]):OperationalBudgetReceipt{
  const inputBytes=Buffer.byteLength(instruction,'utf8'),providerReserve=agent.budget?.providerReserve??0,outputReserve=agent.budget?.outputReserve??agent.output.maxChars*4;
  const base={estimator:'utf8-bytes-upper-bound/1' as const,inputBytes,providerReserve,outputReserve};
  try{
    const plan=planTokenBudget({max_input:agent.budget?.maxInput,max_output:agent.budget?.maxOutput,max_total:agent.budget?.maxTotal,max_attempts:root.budget?.maxProviderCalls,max_revision_total:root.budget?.maxChainTotal,max_revision_estimated_total:root.budget?.maxChainEstimatedTotal},inputBytes+providerReserve,outputReserve,measuredBudgetHistory(previous),'operational-agent');
    return {...base,status:'estimated',plan};
  }catch{return {...base,status:'blocked',plan:null,reason:'estimate_or_accumulation'};}
}
function operationalObservation(usage:OperationalUsage):UsageCounts|null{
  if(usage.status==='unknown')return null;
  const input=usage.input!,output=usage.output!,cachedInput=usage.cachedInput!;
  return Number.isSafeInteger(input+output)?{input,output,cachedInput,total:input+output}:null;
}
export function finalizeOperationalBudget(receipt:OperationalBudgetReceipt,usage:OperationalUsage):OperationalBudgetReceipt{
  if(!receipt.plan)return receipt;
  const observed=operationalObservation(safeUsage(usage)),assessment=evaluateTokenBudget(receipt.plan,observed,observed?'observed':'unknown');
  return {...receipt,status:assessment.budgetStatus,...(assessment.revisionObserved?{chainObserved:assessment.revisionObserved}:{})};
}

@Injectable()
export class OperationalAgentService implements OnModuleInit,OnModuleDestroy {
  private recoveryTimer:ReturnType<typeof setInterval>|undefined;
  constructor(@Inject(Db) private readonly db:Db){}
  onModuleInit(){this.recoveryTimer=setInterval(()=>void this.recoverInterrupted().catch(()=>undefined),30000);this.recoveryTimer.unref();void this.recoverInterrupted().catch(()=>undefined);}
  onModuleDestroy(){if(this.recoveryTimer)clearInterval(this.recoveryTimer);}
  async recoverInterrupted(){
    await this.db.query(`WITH interrupted AS (
      UPDATE operational_agent_runs SET status='error',failure_code='interrupted',finished_at=now() WHERE status='running' AND heartbeat_at<now()-interval '2 minutes' RETURNING id
    ) UPDATE operational_agent_steps SET status='error',finished_at=now() WHERE run_id IN (SELECT id FROM interrupted) AND status='running'`);
  }
  async list(ownerId:string,namespace:string,defaults:readonly OperationalAgent[]):Promise<OperationalAgent[]>{
    const rows=await this.db.query<{agent_key:string;configuration:string}>('SELECT agent_key,configuration FROM operational_agents WHERE owner_id=$1 AND namespace=$2 ORDER BY agent_key',[ownerId,namespace]);
    const result=new Map(defaults.map(agent=>[agent.key,validateOperationalAgent(agent)]));
    for(const row of rows){
      const configured=validateOperationalAgent(readProtected(row.configuration,namespace,'agent-configuration',configurationId(ownerId,row.agent_key)));
      if(configured.key!==row.agent_key||result.has(row.agent_key)&&result.get(row.agent_key)?.kind!==configured.kind)return invalid('Configuração incompatível com o agente do produto.',409);
      result.set(configured.key,configured);
    }
    return [...result.values()];
  }
  async save(ownerId:string,namespace:string,key:string,value:unknown,defaults:readonly OperationalAgent[]):Promise<OperationalAgent>{
    const agent=validateOperationalAgent(value);
    const existing=defaults.find(item=>item.key===key);
    if(key!==agent.key||existing&&existing.kind!==agent.kind)return invalid('A identidade do agente não pode ser alterada.');
    const encrypted=sealProtectedField(agent,fieldContext(namespace,'agent-configuration',configurationId(ownerId,key)));
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const written=await client.query(`INSERT INTO operational_agents(owner_id,namespace,agent_key,kind,configuration) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(owner_id,namespace,agent_key) DO UPDATE SET configuration=EXCLUDED.configuration,updated_at=now()
        WHERE operational_agents.kind=EXCLUDED.kind RETURNING agent_key`,[ownerId,namespace,key,agent.kind,encrypted]);
      if(!written.rows.length)return invalid('O tipo de um agente existente não pode ser alterado.',409);
      await client.query('DELETE FROM operational_agent_event_subscriptions WHERE owner_id=$1 AND namespace=$2 AND agent_key=$3',[ownerId,namespace,key]);
      if(agent.enabled&&agent.triggers.includes('event')&&agent.eventTypes?.length)await client.query(`INSERT INTO operational_agent_event_subscriptions(owner_id,namespace,agent_key,event_type) SELECT $1,$2,$3,unnest($4::text[])`,[ownerId,namespace,key,agent.eventTypes]);
      await client.query('COMMIT');return agent;
    }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error;}finally{client.release();}

  }
  async recentRuns(ownerId:string,namespace:string){
    return this.db.query(`SELECT r.id,r.agent_key,r.trigger,r.status,r.failure_code,r.created_at,r.finished_at,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('position',s.position,'agentKey',s.agent_key,'status',s.status,'model',s.model,'effort',s.effort,'configurationHash',s.configuration_hash,'tools',s.tools,'usage',s.usage,'createdAt',s.created_at,'finishedAt',s.finished_at) ORDER BY s.position) FROM operational_agent_steps s WHERE s.run_id=r.id),'[]'::jsonb) AS steps
      FROM operational_agent_runs r WHERE r.owner_id=$1 AND r.namespace=$2 ORDER BY r.created_at DESC,r.id LIMIT 50`,[ownerId,namespace]);
  }
  async runDetail(ownerId:string,namespace:string,runId:string,authorizeReplay:(agentKey:string,tools:OperationalTool[],requestKey:string)=>Promise<void>){
    const row=await this.db.one<{id:string;agent_key:string;status:string;result:string|null;request_key:string}>('SELECT id,agent_key,status,result,request_key FROM operational_agent_runs WHERE id=$1 AND owner_id=$2 AND namespace=$3',[runId,ownerId,namespace]);
    if(!row)return invalid('Execução não encontrada.',404);
    const result=row.status==='success'&&row.result?readProtected<OperationalRunResult>(row.result,namespace,'agent-run-result',row.id):null;
    if(result)await authorizeReplay(row.agent_key,result.tools,row.request_key);
    return {runId:row.id,status:row.status,result};
  }
  async execute(input:{ownerId:string;namespace:string;key:string;trigger:OperationalTrigger;requestKey:string;question:string;agents:readonly OperationalAgent[];selectModel:(agent:OperationalAgent)=>OperationalModel|Promise<OperationalModel>;authorize:(agent:OperationalAgent)=>Promise<void>;authorizeReplay:(tools:OperationalTool[])=>Promise<void>;invoke:(agent:OperationalAgent,selection:OperationalModel,previous:string|null,step:number,runId:string,authorizeBudget:(instruction:string)=>Promise<void>)=>Promise<OperationalStepResult>}):Promise<OperationalRunResult>{
    const {ownerId,namespace,key,trigger,question}=input;
    const chain=resolveOperationalChain(input.agents,key,trigger);
    if(typeof input.requestKey!=='string'||!input.requestKey.trim()||input.requestKey.length>160||input.requestKey.includes('\0'))return invalid('Identificador da execução inválido.');
    if(!question.trim()||chain.some(agent=>question.length>agent.input.maxChars))return invalid('A entrada excede os limites do agente.');
    for(const agent of chain)await input.authorize(agent);
    const inputHash=hashContextValue({key,trigger,questionHash:hashContextText(question)}),id=randomUUID();
    const lookup=()=>this.db.one<{id:string;status:string;input_hash:string;result:string|null}>('SELECT id,status,input_hash,result FROM operational_agent_runs WHERE owner_id=$1 AND namespace=$2 AND request_key=$3',[ownerId,namespace,input.requestKey]);
    const replay=async(previous:Awaited<ReturnType<typeof lookup>>)=>{
      if(!previous||previous.input_hash!==inputHash)return invalid('A chave de execução pertence a outra entrada.',409);
      if(previous.status==='success'&&previous.result){const result=readProtected<OperationalRunResult>(previous.result,namespace,'agent-run-result',previous.id);await input.authorizeReplay(result.tools);return result;}
      return invalid('A solicitação já possui uma execução registrada.',409);
    };
    const existing=await lookup();if(existing)return replay(existing);
    const selections=await Promise.all(chain.map(agent=>input.selectModel(agent)));
    const created=await this.db.one(`INSERT INTO operational_agent_runs(id,owner_id,namespace,agent_key,trigger,request_key,input_hash,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,'running') ON CONFLICT(owner_id,namespace,request_key) DO NOTHING RETURNING id`,[id,ownerId,namespace,key,trigger,input.requestKey,inputHash]);
    if(!created)return replay(await lookup());
    let leaseLost=false,renewal:Promise<void>|undefined;
    const renew=()=>{
      if(leaseLost)return Promise.resolve();
      return renewal??=(async()=>{try{const rows=await this.db.query("UPDATE operational_agent_runs SET heartbeat_at=now() WHERE id=$1 AND status='running' RETURNING id",[id]);if(!rows.length)leaseLost=true;}catch{leaseLost=true;}finally{renewal=undefined;}})();
    };
    const assertActive=async()=>{await renew();if(leaseLost)return invalid('A execução operacional perdeu sua autorização de continuidade.',409);};
    const heartbeat=setInterval(()=>void renew(),15000);heartbeat.unref();
    let previous:string|null=null,completedSteps=0;
    const attempts:BudgetMeasurementAttempt[]=[];
    const usedTools=new Map<string,OperationalTool>(),usage={knownInput:0,knownOutput:0,knownCachedInput:0,measuredSteps:0,steps:chain.length};
    try{
      for(const [index,agent] of chain.entries()){
        const step=index+1,selection=selections[index],stepId=randomUUID();
        await assertActive();await input.authorize(agent);
        if(previous!==null&&question.length+previous.length>agent.input.maxChars)return invalid('A entrada da etapa excede o limite configurado do agente.',409);
        const snapshot={agent,selection};
        const encrypted=sealProtectedField(snapshot,fieldContext(namespace,'agent-step-snapshot',stepId));
        await this.db.query(`INSERT INTO operational_agent_steps(id,run_id,position,agent_key,configuration_hash,snapshot,input_hash,status,model,effort)
          VALUES($1,$2,$3,$4,$5,$6,$7,'running',$8,$9)`,[stepId,id,step,agent.key,hashContextValue(snapshot),encrypted,hashContextValue({questionHash:hashContextText(question),previousHash:previous===null?null:hashContextText(previous)}),selection.model,selection.effort]);
        let result:OperationalStepResult|undefined;
        const stage:{budget?:OperationalBudgetReceipt}={};
        const authorizeBudget=async(instruction:string)=>{
          if(stage.budget)return invalid('A etapa já possui autorização de orçamento.',409);
          await assertActive();await input.authorize(agent);
          stage.budget=operationalBudgetPlan(agent,chain[0],instruction,attempts);
          await this.db.query("UPDATE operational_agent_steps SET usage=$2::jsonb WHERE id=$1 AND status='running'",[stepId,JSON.stringify({status:'unknown',input:null,output:null,cachedInput:null,budget:stage.budget})]);
          if(!stage.budget.plan)return invalid('O orçamento estimado do agente ou da cadeia exige intervenção.',409);
        };
        try{
          result=await input.invoke(agent,selection,previous,step,id,authorizeBudget);
          const observed=safeUsage(result.usage);
          if(observed.status!=='not_used'&&!stage.budget?.plan)return invalid('Consumo de IA sem plano autorizado.',409);
          if(stage.budget){
            stage.budget=finalizeOperationalBudget(stage.budget,observed);
            if(stage.budget.status==='exceeded'||stage.budget.status==='unverified')return invalid('O consumo observado do agente ou da cadeia exige intervenção.',409);
            if(stage.budget.plan){const measurement=operationalObservation(observed);attempts.push({id:stepId,plan:stage.budget.plan,observed:measurement,complete:measurement!==null});}
          }
          validateOperationalOutput(agent,result.output);
          await this.db.query(`UPDATE operational_agent_steps SET status='success',output_hash=$2,tools=$3::jsonb,usage=$4::jsonb,finished_at=now() WHERE id=$1 AND status='running'`,[stepId,hashContextText(result.output),JSON.stringify(result.tools),JSON.stringify({...observed,...(stage.budget?{budget:stage.budget}:{})})]);
          if(observed.status!=='unknown'){usage.knownInput+=observed.input!;usage.knownOutput+=observed.output!;usage.knownCachedInput+=observed.cachedInput!;usage.measuredSteps++;}
          for(const tool of result.tools)usedTools.set(`${tool.pluginId}.${tool.id}`,tool);
          previous=result.output;completedSteps++;
        }catch(error){
          const observed=result?safeUsage(result.usage):error instanceof OperationalStepError?safeUsage(error.usage):stage.budget?.status==='blocked'?{status:'not_used' as const,input:0,output:0,cachedInput:0}:{status:'unknown' as const,input:null,output:null,cachedInput:null};
          if(stage.budget?.plan)stage.budget=finalizeOperationalBudget(stage.budget,observed);
          await this.db.query(`UPDATE operational_agent_steps SET status='error',output_hash=$2,tools=$3::jsonb,usage=$4::jsonb,finished_at=now() WHERE id=$1 AND status='running'`,[stepId,result?hashContextText(result.output):null,JSON.stringify(result?.tools??(error instanceof OperationalStepError?error.tools:[])),JSON.stringify({...observed,...(stage.budget?{budget:stage.budget}:{})})]);
          throw error instanceof OperationalStepError?error.original:error;
        }
      }
      const complete=usage.measuredSteps===usage.steps,selection=selections[selections.length-1];
      const plans=attempts.map(row=>row.plan as TokenBudgetPlan);
      const hasActualLimit=plans.some(plan=>plan.limits.input!==null||plan.limits.output!==null||plan.limits.total!==null||plan.revision?.maxActual!=null);
      const hasEstimatedLimit=plans.some(plan=>plan.limits.attempts!==null||plan.revision?.maxEstimated!=null);
      const budget={providerCalls:attempts.length,estimatedInput:plans.reduce((total,plan)=>total+plan.inputEstimate,0),estimatedOutput:plans.reduce((total,plan)=>total+plan.outputReserve,0),status:attempts.length===0?'not_applicable':hasActualLimit?'within_limit':hasEstimatedLimit?'estimated_limit':'unlimited'};
      const result:OperationalRunResult={runId:id,output:previous!,model:selection.model,effort:selection.effort,tools:[...usedTools.values()],usage:{...usage,input:complete?usage.knownInput:null,output:complete?usage.knownOutput:null,cachedInput:complete?usage.knownCachedInput:null},completedSteps,budget};
      await assertActive();const encrypted=sealProtectedField(result,fieldContext(namespace,'agent-run-result',id));
      const written=await this.db.query("UPDATE operational_agent_runs SET status='success',result=$2,finished_at=now() WHERE id=$1 AND status='running' RETURNING id",[id,encrypted]);
      if(!written.length)return invalid('A execução operacional deixou de estar ativa.',409);
      return result;
    }catch(error){
      await this.db.query("UPDATE operational_agent_runs SET status='error',failure_code='execution_failed',finished_at=now() WHERE id=$1 AND status='running'",[id]);
      throw error;
    }finally{clearInterval(heartbeat);}
  }
}
