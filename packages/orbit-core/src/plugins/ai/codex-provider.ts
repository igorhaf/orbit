import type {ModelCatalogOption} from '../../execution/model-router';
import type {ContextBridgeExecutorHandle} from '../../execution/context-bridge';
import {prepareCodexContextBridge} from '../../execution/codex-context-bridge';
import {prepareContextDelivery,scopedPromptInstruction,type ContextDeliveryContract} from '../../execution/context-delivery';
import {currentIsolatedExecution,assertIsolatedExecutionRoot,isolatedCodexPolicy,assertIsolatedChecks,isolatedProcessEnvironment} from '../../execution/isolated-execution-policy';
import { extractPromptQuestion } from '../../prompt-question';
import { HttpException, Injectable } from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {spawn,type ChildProcessWithoutNullStreams} from 'node:child_process';
import { mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import {createInterface} from 'node:readline';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve as resolvePath, sep } from 'node:path';
import {spawnWorkspaceProcess} from '../../execution/workspace-process';
import {currentWorkspaceWriteLease} from '../../execution/workspace-coordinator';
import {runManagedProcess} from '../../execution/managed-process';
import { prepareOrbitCodexHome } from '../../codex-home';
import { orbitArchitecturePrompt, orbitContextRuntime } from '../../orbit-architecture';
import {assistanceArchitecturePolicy,type AssistancePolicyScope} from '../../orbit-architecture-prompt';
import { aiCodeAssistanceUnavailableMessage, assertAiTextAssistanceExecution, assertAiTextAssistanceOnly, canUseAiCodeDevelopment, canExecuteCodeLocally, codexCodeExecutionToolArgs, filterAiTextAssistanceOutput, managedCodexAgentArgs } from '../../execution/runtime-code-policy';
import { captureFileScope } from '../../execution/file-scope';
import {runProjectChecks} from '../../execution/project-checks';
import {redact} from '../../execution/security';
import {providerUsageCounts,planAssistanceTokenBudget,TokenBudgetTracker,validateTokenBudget,type TokenBudgetPlan,type ExecutionUsage,type UsageCounts} from '../../execution/token-budget';

const MAX_OUTPUT = 20_000;
const stripAnsi=(value:string)=>value.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`,'g'),'');
const timeoutSetting=(key:string,fallback:number)=>{
  const parsed=Number(process.env[key]);
  return Number.isFinite(parsed)?Math.min(3_600_000,Math.max(100,Math.floor(parsed))):fallback;
};
let codexExecutionTail:Promise<void>=Promise.resolve();
async function acquireCodexExecutionSlot():Promise<()=>void>{
  const previous=codexExecutionTail;
  let release!:()=>void;
  codexExecutionTail=new Promise<void>(resolve=>{release=resolve});
  await previous;
  let released=false;
  return ()=>{if(!released){released=true;release()}};
}
export type PromptFileChange = {path:string;kind:'add'|'delete'|'update';additions:number;deletions:number;diff:string};
export type PromptActivity = {id:string;kind:'command';command:string;output:string;status:'running'|'completed'|'failed';exitCode?:number};
type ProgressDetails = {fileChanges?:Array<Pick<PromptFileChange,'path'|'kind'>>;activity?:PromptActivity};
type Progress = (message:string,output?:boolean,replace?:boolean,details?:ProgressDetails)=>void;
export type PromptUsageTracking={plan:TokenBudgetPlan;onReceipt:(receipt:ExecutionUsage)=>Promise<void>|void};
export type CodexExecution = { output:string; sessionId:string|null;fileChanges:PromptFileChange[];activities:PromptActivity[] };
export type CodexPromptImage = { name:string; mimeType:string; data:Buffer };
export type AiActivityContext={actorId:string;kind:'card'|'comment'|'planning'|'assistant'|'plugin'|'codex';title:string;projectId?:string|null;cardId?:string|null;sensitiveContent?:boolean};
export type CodexProviderUsage={inputTokens:number;cachedInputTokens:number;outputTokens:number;totalTokens:number};
export type CodexModelOption=ModelCatalogOption;
/** Only a complete, internally consistent provider measurement is observable usage. */
export function parseCodexProviderUsage(line:string):CodexProviderUsage|null {
  try {
    const event:unknown=JSON.parse(line);
    if(!event||typeof event!=='object'||(event as {type?:unknown}).type!=='turn.completed')return null;
    const usage=providerUsageCounts((event as {usage?:unknown}).usage);
    return usage?{inputTokens:usage.input,cachedInputTokens:usage.cachedInput,outputTokens:usage.output,totalTokens:usage.total}:null;
  } catch {return null}
}
export const UNTRUSTED_TEXT_TOOL_ARGS=['--disable','shell_tool','--disable','unified_exec','--disable','code_mode','--disable','code_mode_tool_search','--disable','code_mode_host'] as const;
export type InteractiveThreadUsage=UsageCounts&{reasoningOutput:number;cacheWriteInput:number|null};
export type AssistanceBudgetReceipt={schemaVersion:1;stage:'assist-text'|'assist-untrusted-text'|'interactive-planning';estimator:'utf8-text-bytes-upper-bound/1'|'utf8-visible-planning-context/1';policy:Omit<ReturnType<typeof assistanceArchitecturePolicy>,'text'>;inputEstimate:number;outputReserve:number;imageBytes:number;state:'planned'|'finished'|'rejected_before_dispatch';usage:ExecutionUsage|null;interactive?:{threadReference:string;turnReference:string|null;providerTotal:InteractiveThreadUsage|null;observedReasoningOutput:number|null;observedCacheWriteInput:number|null}};
export type AiActivityEvent=AiActivityContext&{id:string;status:'running'|'success'|'error';updatedAt:string;content?:string|null;providerUsage?:CodexProviderUsage|null;budgetReceipt?:AssistanceBudgetReceipt};
export const codexErrorMessage=(detail:string) => {
  if (detail === 'A execução perdeu a autorização antes do despacho ao Codex.') return detail;
  if (/Canal MCP|catálogo MCP|Context Bridge Codex|reserva de contexto compilada|Orçamento MCP|Entrypoint MCP/.test(detail)) return 'O vínculo MCP da execução está indisponível ou não autorizado.';
  if (/ENOENT/.test(detail)) return 'O executável local do Codex não foi encontrado. Configure CODEX_BIN no servidor.';
  if (/mountinfo path is not absolute/i.test(detail)) return 'O Codex CLI instalado tem uma falha no sandbox Linux (mountinfo path is not absolute). Atualize o CODEX_BIN para uma versão estável posterior à correção e reinicie a API.';
  if (/(?:tempo limite|inatividade|tempo máximo|execução não está mais ativa)/i.test(detail)) return detail;
  if (/(?:usage limit|rate limit|quota|insufficient_quota|too many requests|credits? exhausted)/i.test(detail)) return 'O limite de uso ou de tokens da conta do Codex foi excedido. Verifique sua cota e tente novamente mais tarde.';
  if (/(?:context length|context window|maximum.*tokens|too many tokens|token limit)/i.test(detail)) return 'A solicitação excedeu o limite de tokens do modelo. Reduza o conteúdo ou divida a tarefa em partes menores.';
  if (/(?:not logged in|not authenticated|authentication required|unauthorized|invalid api key|login required|http\s*401|status\s*401)/i.test(detail)) return 'O Codex local não está autenticado. Execute `codex login` no servidor e tente novamente.';
  if (/(?:model_not_found|unknown model|model .* (?:not found|unavailable|not supported)|unsupported model|model does not exist)/i.test(detail)) return 'O modelo selecionado não está disponível nesta conta do Codex. Escolha outro modelo nas configurações de IA.';
  if (/(?:invalid|unsupported|unknown) (?:model )?(?:reasoning )?effort|reasoning_effort.*(?:invalid|unsupported)|effort.*not supported/i.test(detail)) return 'O esforço selecionado não é compatível com este modelo ou versão do Codex. Atualize o Codex ou escolha outro esforço.';
  if (/(?:unknown|unexpected|unrecognized) (?:argument|option|flag)|usage: codex/i.test(detail)) return 'A versão instalada do Codex CLI não aceita as opções usadas pelo Orbita. Atualize o Codex CLI no servidor.';
  if (/(?:enotfound|econnreset|econnrefused|network error|failed to connect|connection error|service unavailable|http\s*5\d\d|status\s*5\d\d)/i.test(detail)) return 'Não foi possível conectar ao serviço do Codex. Verifique a conexão do servidor e tente novamente.';
  return 'Não foi possível gerar a sugestão com o Codex local.';
};

@Injectable()
export class CodexAiService {
  private available:()=>boolean=()=>true;
  private activitySink:((event:AiActivityEvent)=>Promise<void>|void)|undefined;
  private modelCatalogCache:{expiresAt:number;models:CodexModelOption[]}|null=null;
  private modelCatalogRequest:Promise<CodexModelOption[]>|null=null;
  private async codexHome(){return prepareOrbitCodexHome()}
  setAvailability(check:()=>boolean){this.available=check}
  setActivitySink(sink:(event:AiActivityEvent)=>Promise<void>|void){this.activitySink=sink}
  isAvailable(){return this.available()}

  async models():Promise<CodexModelOption[]>{
    if(this.modelCatalogCache&&this.modelCatalogCache.expiresAt>Date.now())return this.modelCatalogCache.models;
    if(this.modelCatalogRequest)return this.modelCatalogRequest;
    this.modelCatalogRequest=this.loadModelCatalog();
    try{
      const models=await this.modelCatalogRequest;
      this.modelCatalogCache={models,expiresAt:Date.now()+5_000};
      return models;
    }finally{this.modelCatalogRequest=null}
  }

  private async loadModelCatalog():Promise<CodexModelOption[]>{
    const home=await this.codexHome();
    return new Promise<CodexModelOption[]>((resolve,reject)=>{
      const args=['app-server',...managedCodexAgentArgs,'-c','approval_policy="never"','-c','sandbox_mode="read-only"','-c','mcp_servers={}'];
      let child:ChildProcessWithoutNullStreams;
      try{child=spawn(process.env.CODEX_BIN||'codex',args,{env:isolatedProcessEnvironment(home),stdio:'pipe'})}catch(error){reject(error);return}
      let settled=false,sequence=0;
      const pending=new Map<number,{resolve:(value:unknown)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
      const finish=(error?:Error,models?:CodexModelOption[])=>{
        if(settled)return;settled=true;clearTimeout(timeout);
        for(const item of pending.values()){clearTimeout(item.timer);item.reject(error||new Error('Consulta do catálogo encerrada.'))}pending.clear();
        child.kill('SIGTERM');
        if(error)reject(error);else resolve(models||[]);
      };
      const timeout=setTimeout(()=>finish(new Error('Tempo limite ao consultar o catálogo do Codex.')),30_000);
      const call=<T>(method:string,params:Record<string,unknown>={})=>new Promise<T>((resolveCall,rejectCall)=>{
        const id=++sequence,timer=setTimeout(()=>{pending.delete(id);rejectCall(new Error(`O Codex não respondeu a ${method}.`))},20_000);
        pending.set(id,{resolve:value=>resolveCall(value as T),reject:rejectCall,timer});
        child.stdin.write(JSON.stringify({id,method,params})+'\n');
      });
      child.stderr.resume();
      createInterface({input:child.stdout}).on('line',line=>{
        let message:Record<string,unknown>;try{message=JSON.parse(line) as Record<string,unknown>}catch{return}
        if(typeof message.id!=='number')return;
        const item=pending.get(message.id);if(!item)return;
        clearTimeout(item.timer);pending.delete(message.id);
        if(message.error&&typeof message.error==='object')item.reject(new Error(String((message.error as Record<string,unknown>).message||'Erro no Codex App Server.')));
        else item.resolve(message.result);
      });
      child.once('error',error=>finish(error));
      child.once('exit',()=>{if(!settled)finish(new Error('O Codex App Server encerrou durante a consulta do catálogo.'))});
      child.stdin.once('error',error=>finish(error));
      void (async()=>{
        await call('initialize',{clientInfo:{name:'orbita_model_catalog',title:'Orbita model catalog',version:'1.0.0'},capabilities:{experimentalApi:true}});
        child.stdin.write(JSON.stringify({method:'initialized',params:{}})+'\n');
        const models:CodexModelOption[]=[];let cursor:string|null=null;
        for(let page=0;page<10;page++){
          const result:{data?:unknown[];nextCursor?:string|null}=await call('model/list',{limit:100,cursor,includeHidden:false});
          for(const raw of result.data||[]){
            if(!raw||typeof raw!=='object')continue;
            const entry=raw as Record<string,unknown>,id=entry.model,name=entry.displayName;
            if(entry.hidden===true||typeof id!=='string'||!id||typeof name!=='string'||!name)continue;
            const reasoningEfforts=Array.isArray(entry.supportedReasoningEfforts)?entry.supportedReasoningEfforts.flatMap(option=>{
              if(!option||typeof option!=='object')return[];
              const effort=(option as Record<string,unknown>).reasoningEffort;
              return typeof effort==='string'&&/^[a-z][a-z0-9_-]*$/.test(effort)?[effort]:[];
            }):[];
            if(!reasoningEfforts.length)continue;
            const modelVersion=typeof entry.modelVersion==='string'?entry.modelVersion:typeof entry.version==='string'?entry.version:null;
            const versionMatch=/^gpt-([0-9]+(?:\.[0-9]+)?)/i.exec(id);
            const version=modelVersion?(modelVersion.toUpperCase().startsWith('GPT-')?modelVersion:`GPT-${modelVersion}`):versionMatch?`GPT-${versionMatch[1]}`:'Codex';
            const nameWithoutVersion=name.toLowerCase().startsWith(version.toLowerCase())?name.slice(version.length).replace(/^[-_\s]+/,'').trim():name;
            const defaultReasoningEffort=typeof entry.defaultReasoningEffort==='string'&&reasoningEfforts.includes(entry.defaultReasoningEffort)?entry.defaultReasoningEffort:reasoningEfforts[0];
            models.push({id,name:nameWithoutVersion||name,version,reasoningEfforts,defaultReasoningEffort,isDefault:entry.isDefault===true});
          }
          cursor=typeof result.nextCursor==='string'&&result.nextCursor?result.nextCursor:null;
          if(!cursor)break;
        }
        if(!models.length)throw new Error('O Codex App Server não retornou modelos disponíveis.');
        finish(undefined,models);
      })().catch(error=>finish(error instanceof Error?error:new Error('Não foi possível consultar os modelos do Codex.')));
    }).catch(()=>{throw new HttpException({message:'O catálogo atual de modelos do Codex está indisponível.'},503)});
  }

  async complete(instruction: string, model?: string, effort?: string, activity?:AiActivityContext, onDelta?:(text:string)=>void): Promise<string> {
    return this.completeText(instruction,model,effort,activity,[],false,onDelta);
  }
  /** Generate a text-only draft from untrusted documents with every Codex execution tool disabled. */
  async completeUntrustedText(instruction: string, model?: string, effort?: string, activity?:AiActivityContext, images:CodexPromptImage[]=[],policyScope?:AssistancePolicyScope): Promise<string> {
    return this.completeText(instruction,model,effort,activity,images,true,undefined,policyScope);
  }

  private async completeText(instruction:string,model:string|undefined,effort:string|undefined,activity:AiActivityContext|undefined,images:CodexPromptImage[],untrusted:boolean,onDelta?:(text:string)=>void,policyScope?:AssistancePolicyScope):Promise<string>{
    assertAiTextAssistanceOnly(orbitContextRuntime,instruction);
    const id=activity&&this.activitySink?randomUUID():null;
    const {text:architecturePolicy,...policyReceipt}=assistanceArchitecturePolicy(orbitContextRuntime,untrusted,policyScope);
    const inputEstimate=Buffer.byteLength(`${architecturePolicy}\n\n${instruction}`,'utf8');
    const stage=untrusted?'assist-untrusted-text':'assist-text';
    const budgetReceipt:AssistanceBudgetReceipt={schemaVersion:1,stage,estimator:'utf8-text-bytes-upper-bound/1',policy:policyReceipt,inputEstimate,outputReserve:512,imageBytes:images.reduce((total,image)=>total+image.data.length,0),state:'rejected_before_dispatch',usage:null};
    let tracker:TokenBudgetTracker|null=null;
    const record=async(status:AiActivityEvent['status'],content?:string)=>{
      if(!id||!activity||!this.activitySink)return;
      const usage=tracker?.receipt();
      const measured=usage?.status==='observed'?usage.observed:null;
      const providerUsage=measured?{inputTokens:measured.input,cachedInputTokens:measured.cachedInput,outputTokens:measured.output,totalTokens:measured.total}:null;
      try{await this.activitySink({...activity,id,status,updatedAt:new Date().toISOString(),...(status==='running'?{}:{providerUsage}),budgetReceipt:{...budgetReceipt,usage:usage??null},...(content===undefined||activity.sensitiveContent?{}:{content:redact(content).slice(0,100000)})})}catch{/* Activity visibility must never interrupt an authorized AI request. */}
    };
    try{
      try{
        const plan=planAssistanceTokenBudget(inputEstimate,stage,process.env.ORBIT_AI_ASSISTANCE_TOKEN_BUDGET,process.env.ORBIT_AI_ASSISTANCE_OUTPUT_RESERVE);
        budgetReceipt.outputReserve=plan.outputReserve;
        tracker=new TokenBudgetTracker(plan);
      }catch(error){throw new HttpException(error instanceof Error?error.message:'Orçamento de assistência inválido.',409);}
      budgetReceipt.state='planned';
      await record('running');
      const progress:Progress|undefined=onDelta?(message,output)=>{if(output&&message)onDelta(message)}:undefined;
      const activeTracker=tracker;
      const observe=(event:unknown)=>{activeTracker.consume(event);return activeTracker.receipt().budgetStatus!=='exceeded';};
      const result=await this.run(instruction,process.cwd(),model,effort,progress,undefined,undefined,undefined,'planning',images,undefined,instruction,untrusted,undefined,observe,undefined,architecturePolicy);
      const usage=tracker.receipt();
      if(usage.budgetStatus==='exceeded'||usage.budgetStatus==='unverified')throw new HttpException('Orçamento de IA requer intervenção: '+usage.budgetStatus,409);
      const output=filterAiTextAssistanceOutput(orbitContextRuntime,typeof result==='string'?result:result.output);
      budgetReceipt.state='finished';
      await record('success',output);return output;
    }catch(error){if(tracker)budgetReceipt.state='finished';await record('error');throw error}
  }
  async execute(instruction: string, projectPath: string, model: string, effort: string, progress?:Progress, sessionId?:string|null, onSessionId?:(id:string)=>Promise<void>|void, onHeartbeat?:()=>Promise<boolean|void>|boolean|void, executionMode:'planning'|'bypass'='bypass', images:CodexPromptImage[]=[], writeScope?:string[], projectChecks:string[][]=[], allowQuestions=false, multipleAgents=false, contextDelivery?:ContextDeliveryContract,contextBridge?:ContextBridgeExecutorHandle,usageTracking?:PromptUsageTracking,registeredReview=false): Promise<CodexExecution> {
    assertAiTextAssistanceOnly(orbitContextRuntime,instruction);
    const codeDevelopmentAllowed=canUseAiCodeDevelopment(orbitContextRuntime);
    // Product APIs may retain legacy card settings, but assistive-only runtimes
    // must never inherit a writable mode, file scope, or process checks.
    const effectiveExecutionMode=codeDevelopmentAllowed?executionMode:'planning';
    const effectiveWriteScope=codeDevelopmentAllowed?writeScope:undefined;
    const effectiveProjectChecks=codeDevelopmentAllowed?projectChecks:[];
    assertAiTextAssistanceExecution(orbitContextRuntime,effectiveExecutionMode,(effectiveWriteScope?.length??0)>0,effectiveProjectChecks.length>0);
    const guardedProgress:Progress|undefined=!codeDevelopmentAllowed&&progress?(message,output,replace,details)=>{
      if(output)return;
      if(details?.fileChanges?.length||details?.activity)return;
      progress(message,output,replace,details);
    }:progress;
    if(contextBridge&&(!contextBridge.codexMcp||!canExecuteCodeLocally(orbitContextRuntime)||currentIsolatedExecution()))throw new HttpException('Context Bridge Codex não homologado para esta execução.',409);
    const lease=currentWorkspaceWriteLease();
    if(registeredReview&&(!canExecuteCodeLocally(orbitContextRuntime)||!lease||executionMode!=='planning'||sessionId||images.length||writeScope!==undefined||projectChecks.length||contextBridge||multipleAgents||!contextDelivery||!usageTracking))throw new HttpException('Revisão colaborativa exige uma etapa autorizada, textual e independente.',409);
    if((contextBridge||effectiveExecutionMode!=='planning'||effectiveWriteScope!==undefined||effectiveProjectChecks.length)&&!lease)throw new HttpException('Execução mutável sem proteção compartilhada do workspace.',409);
    await lease?.assertActive();
    await assertIsolatedExecutionRoot(projectPath);
    assertIsolatedChecks(effectiveProjectChecks);
    const verify=effectiveWriteScope===undefined?null:await captureFileScope(projectPath,effectiveWriteScope);
    const plan=usageTracking?validateTokenBudget(usageTracking.plan):null;
    const tracker=plan?new TokenBudgetTracker(plan):null;
    const observe=tracker?(event:unknown)=>{tracker.consume(event);return tracker.receipt().budgetStatus!=='exceeded';}:undefined;
    try{
      const scoped=scopedPromptInstruction(instruction,effectiveWriteScope);
      if(plan&&Buffer.byteLength(scoped,'utf8')>plan.inputEstimate)throw new HttpException('O material do prompt excede a estimativa autorizada.',409);
      const result=await this.run(scoped, projectPath, model, effort, guardedProgress, sessionId, onSessionId, onHeartbeat, effectiveExecutionMode, images, contextDelivery,instruction,registeredReview,undefined,observe,contextBridge);
      const usage=tracker?.receipt();
      if(usage?.budgetStatus==='exceeded'||usage?.budgetStatus==='unverified')throw new HttpException('Orçamento de IA requer intervenção: '+usage.budgetStatus,409);
      if(verify)await verify();
      if(effectiveProjectChecks.length&&!(allowQuestions&&extractPromptQuestion(typeof result==='string'?result:result.output))){
        progress?.('Validando as verificações obrigatórias do projeto…');
        const heartbeat=setInterval(()=>void Promise.resolve(onHeartbeat?.()).catch(()=>undefined),5000);
        try{await runProjectChecks(projectPath,effectiveProjectChecks,90000,lease?.signal)}finally{clearInterval(heartbeat)}
      }
      if(verify)await verify();
      const resultObject=typeof result==='string'?{output:result,sessionId:sessionId||null,fileChanges:[],activities:[]}:result;
      if(registeredReview&&(resultObject.fileChanges.length||resultObject.activities.length))throw new HttpException('A revisão colaborativa retornou operações fora do contrato textual.',409);
      if(!codeDevelopmentAllowed&&(resultObject.fileChanges.length||resultObject.activities.length))throw new HttpException({code:'ai_code_development_unavailable',message:aiCodeAssistanceUnavailableMessage()},403);
      const safeOutput=filterAiTextAssistanceOutput(orbitContextRuntime,resultObject.output);
      if(!codeDevelopmentAllowed&&progress)progress(safeOutput,true,true);
      return {...resultObject,output:safeOutput};
    }catch(error){
      if(verify){
        if(effectiveProjectChecks.length){const restored=await verify.rollback();if(restored.length)progress?.('As alterações da execução reprovada foram restauradas.');}
        else await verify();
      }
      throw error;
    }finally{if(tracker)await usageTracking!.onReceipt(tracker.receipt());}
  }
  private progressMessage(line:string):{message:string;output?:boolean;delta?:boolean;replace?:boolean;cumulative?:boolean;itemId?:string;fileChanges?:Array<{path:string;kind:'add'|'delete'|'update'}>;activity?:PromptActivity}|null {
    try {
      const event=JSON.parse(line) as {type?:string;delta?:string;text?:string;item_id?:string;item?:{id?:string;type?:string;server?:string;tool?:string;text?:string;delta?:string;command?:string;aggregated_output?:string;output?:string;changes?:{path?:string;kind?:string}[];status?:string;exit_code?:number}};
      const item=event.item;
      if((event.type==='message.delta'||event.type==='item/agentMessage/delta'||event.type==='item/agent_message/delta')&&(event.delta||item?.delta))return {message:event.delta||item?.delta||'',output:true,delta:true};
      if(event.type==='item.updated'&&item?.type==='agent_message'&&typeof item.text==='string')return {message:item.text,output:true,cumulative:true,itemId:item.id||event.item_id};
      if((event.type==='item.completed'||event.type==='item/agentMessage/completed')&&item?.type==='agent_message'&&item.text)return {message:item.text,output:true};
      if(item?.type==='command_execution'){
        const status=item.status==='completed'?'completed':item.status==='failed'||item.status==='declined'?'failed':'running';
        return {message:'',activity:{id:item.id||event.item_id||`command-${Date.now()}`,kind:'command',command:item.command||'Comando em execução',output:stripAnsi(item.aggregated_output||item.output||'').slice(-3000),status,...(typeof item.exit_code==='number'?{exitCode:item.exit_code}:{})}};
      }
      if(item?.type==='file_change'&&Array.isArray(item.changes)){
        const fileChanges=item.changes.filter(change=>typeof change.path==='string'&&['add','delete','update'].includes(change.kind||'')).map(change=>({path:change.path!,kind:change.kind as 'add'|'delete'|'update'}));
        if(item.status==='failed')return {message:'A alteração de arquivos falhou.'};
        if(fileChanges.length)return {message:`${fileChanges.length} arquivo${fileChanges.length===1?'':'s'} editado${fileChanges.length===1?'':'s'}.`,fileChanges};
      }
      if(item?.type==='mcp_tool_call'&&item.server==='orbit_context_bridge'&&typeof item.tool==='string'&&/^[a-z_]{1,80}$/.test(item.tool))return {message:`Context Bridge: ${item.tool} ${event.type==='item.completed'?'concluída':'iniciada'}.`};
      if(item?.type==='reasoning')return {message:'Analisando a solicitação…'};
      if(event.type==='turn.started')return {message:'Preparando a execução…'};
      if(event.type==='turn.completed')return {message:'Finalizando a execução…'};
      if(event.type==='error')return {message:'O Codex informou um erro.'};
    } catch { return null; }
    return null;
  }
  private async run(instruction: string, workingDirectory: string, model?: string, effort?: string, progress?:Progress, sessionId?:string|null, onSessionId?:(id:string)=>Promise<void>|void, onHeartbeat?:()=>Promise<boolean|void>|boolean|void, executionMode:'planning'|'bypass'='bypass', images:CodexPromptImage[]=[],contextDelivery?:ContextDeliveryContract,compiledInstruction=instruction,disableExecutionTools=false,onUsage?:(usage:CodexProviderUsage)=>void,onBudgetEvent?:(event:unknown)=>boolean,contextBridge?:ContextBridgeExecutorHandle,architecturePolicy=orbitArchitecturePrompt): Promise<string|CodexExecution> {
    if(!this.available())throw new HttpException('O plugin de IA está desativado.',409);
    await assertIsolatedExecutionRoot(workingDirectory);
    const codexHome = await this.codexHome();
    const directory = await mkdtemp(join(tmpdir(), 'orbit-codex-'));
    const output = join(directory, 'response.txt');
    const imageFiles:string[]=[];
    const executable = process.env.CODEX_BIN || 'codex';
    const idleTimeout = timeoutSetting('CODEX_AI_TIMEOUT_MS',300_000);
    const maxRuntime = timeoutSetting('CODEX_AI_MAX_RUNTIME_MS',900_000);
    let detectedSessionId: string|null = sessionId || null;
    const changedFiles=new Map<string,'add'|'delete'|'update'>();
    const activities=new Map<string,PromptActivity>();
    const dispatchedActivities=new Map<string,{output:string;at:number}>();
    let sessionPersistence=Promise.resolve();
    let sessionPersistenceError:unknown;

    try {
      for(let index=0;index<images.length;index++){
        const image=images[index];
        const extension=image.mimeType==='image/png'?'.png':image.mimeType==='image/webp'?'.webp':image.mimeType==='image/gif'?'.gif':image.mimeType==='image/avif'?'.avif':'.jpg';
        const imagePath=join(directory,`prompt-image-${index+1}${extension}`);
        await writeFile(imagePath,image.data,{mode:0o600});imageFiles.push(imagePath);
      }
      const envelope=contextDelivery?instruction:`${architecturePolicy}\n\n${instruction}`;
      const releaseExecution=await acquireCodexExecutionSlot();
      let mcp:Awaited<ReturnType<typeof prepareCodexContextBridge>>|undefined;
      try{
        if(onHeartbeat&&await onHeartbeat()===false)throw new Error('A execução perdeu a autorização antes do despacho ao Codex.');
        if(contextBridge)mcp=await prepareCodexContextBridge(contextBridge,contextDelivery,undefined,()=>progress?.('Context Bridge: catálogo MCP autorizado e consultado.'));
        if(contextDelivery){const receipt=prepareContextDelivery(compiledInstruction,envelope,contextDelivery);await contextDelivery.onDelivery?.(receipt);}
        await new Promise<void>((resolve, reject) => {
        const executionPolicy = currentIsolatedExecution() ? isolatedCodexPolicy(executionMode!=='planning') : executionMode === 'planning' ? ['--sandbox', 'read-only'] : ['--dangerously-bypass-approvals-and-sandbox'];
        const agentOptions=[...managedCodexAgentArgs,...(mcp?['--disable','plugins','--ignore-user-config','-c',mcp.config]:disableExecutionTools?['--disable','plugins','--ignore-user-config','-c','mcp_servers={}','-c','web_search="disabled"']:[]),...codexCodeExecutionToolArgs(orbitContextRuntime),...(disableExecutionTools?UNTRUSTED_TEXT_TOOL_ARGS:[])];
        const command = sessionId
          ? ['exec', ...agentOptions, '-C', workingDirectory, ...executionPolicy, '--skip-git-repo-check', 'resume', sessionId, ...(model ? ['--model', model] : []), ...(effort ? ['-c', `model_reasoning_effort=${JSON.stringify(effort)}`] : [])]
          : ['exec', ...agentOptions, ...executionPolicy, '--skip-git-repo-check', ...(model ? ['--model', model] : []), ...(effort ? ['-c', `model_reasoning_effort=${JSON.stringify(effort)}`] : []), '-C', workingDirectory];
        const bridgeEnv:NodeJS.ProcessEnv={CODEX_HOME:codexHome};
        if(mcp)for(const key of ['PATH','HOME','TMPDIR','LANG','LC_ALL'])if(process.env[key])bridgeEnv[key]=process.env[key];
        const child = spawnWorkspaceProcess(executable, [
          ...command,
          ...imageFiles.flatMap(image=>['--image',image]),
          ...((progress||onUsage||onBudgetEvent||mcp) ? ['--json'] : []),
          '--output-last-message', output, '-',
        ], { env: currentIsolatedExecution()?isolatedProcessEnvironment(codexHome):mcp?bridgeEnv:{ ...process.env, CODEX_HOME: codexHome }, stdio: ['pipe', (progress||onUsage||onBudgetEvent||mcp)?'pipe':'ignore', 'pipe'], detached:process.platform!=='win32' });
        child.stdin?.on('error', () => { /* The Codex process may exit before consuming the prompt. */ });
        child.stdin?.end(envelope);
        let stderr = '';
        let stdout = '';
        let receivedOutputDelta=false;
        const streamedItems=new Map<string,string>();
        let settled=false;
        let timedOut=false;
        let timeoutMessage='A resposta do Codex excedeu o tempo limite.';
        let killTimer:ReturnType<typeof setTimeout>|undefined;
        let timeoutTimer:ReturnType<typeof setTimeout>|undefined;
        let finish:(error?:Error)=>void=()=>undefined;
        const terminateProcessGroup=(signal:NodeJS.Signals)=>{
          try{
            if(process.platform!=='win32'&&child.pid)process.kill(-child.pid,signal);
            else child.kill(signal);
          }catch{/* O processo pode ter terminado entre a verificação e o sinal. */}
        };
        const timeoutProcess=(message:string)=>{
          if(settled||timedOut)return;
          timedOut=true;timeoutMessage=message;
          terminateProcessGroup('SIGTERM');
          killTimer=setTimeout(()=>{terminateProcessGroup('SIGKILL');killTimer=undefined;},2_000);
          killTimer.unref();
        };
        const armIdleTimeout=()=>{
          if(timeoutTimer)clearTimeout(timeoutTimer);
          timeoutTimer=setTimeout(()=>timeoutProcess('O Codex ficou sem enviar progresso e excedeu o limite de inatividade.'),idleTimeout);
          timeoutTimer.unref();
        };
        const activeLease=currentWorkspaceWriteLease();
        const onProtectionLost=()=>timeoutProcess('Execução interrompida por perda de proteção do workspace.');
        activeLease?.signal.addEventListener('abort',onProtectionLost,{once:true});
        if(activeLease?.signal.aborted)onProtectionLost();
        const onBridgeRevoked=()=>timeoutProcess('Canal MCP não foi autenticado ou teve a autorização revogada.');
        if(mcp){mcp.signal.addEventListener('abort',onBridgeRevoked,{once:true});void mcp.authorize(child.pid).catch(onBridgeRevoked);if(mcp.signal.aborted)onBridgeRevoked();}
        const heartbeatTimer=setInterval(()=>{
          if(child.exitCode===null&&child.signalCode===null)void Promise.resolve(onHeartbeat?.()).then(active=>{if(active===false)timeoutProcess('A execução não está mais ativa neste worker.')}).catch(()=>timeoutProcess('A proteção do worker deixou de responder.'));
        },timeoutSetting('CODEX_AI_HEARTBEAT_INTERVAL_MS',5_000));
        heartbeatTimer.unref();
        armIdleTimeout();
        const maxRuntimeTimer=setTimeout(()=>timeoutProcess('A execução do Codex excedeu o tempo máximo permitido.'),maxRuntime);
        maxRuntimeTimer.unref();
        const clearTimers=()=>{activeLease?.signal.removeEventListener('abort',onProtectionLost);mcp?.signal.removeEventListener('abort',onBridgeRevoked);if(timeoutTimer)clearTimeout(timeoutTimer);if(maxRuntimeTimer)clearTimeout(maxRuntimeTimer);if(killTimer&&!timedOut)clearTimeout(killTimer);clearInterval(heartbeatTimer);};
        finish=(error?:Error)=>{
          if(settled)return;
          settled=true;clearTimers();
          if(error)reject(error);else resolve();
        };
        child.stdout?.on('data',(chunk:Buffer)=>{
          armIdleTimeout();
          stdout+=chunk.toString();const lines=stdout.split(/\r?\n/);stdout=lines.pop()||'';
          for(const line of lines){
            const usage=onUsage&&parseCodexProviderUsage(line);if(usage)onUsage?.(usage);
            try {
              const event=JSON.parse(line) as {type?:string;thread_id?:string};
              if(onBudgetEvent&&!onBudgetEvent(event))timeoutProcess('Orçamento de IA excedido; intervenção necessária.');
              if(event.type==='thread.started'&&typeof event.thread_id==='string'){
                detectedSessionId=event.thread_id;
                sessionPersistence=sessionPersistence.then(async()=>{
                  try { await onSessionId?.(event.thread_id!); }
                  catch(error) { sessionPersistenceError=error; }
                });
              }
            } catch { /* Non-JSON output is ignored. */ }
            const update=this.progressMessage(line);
            if(update?.fileChanges){
              const normalized=update.fileChanges.flatMap(change=>{
                const absolute=isAbsolute(change.path)?resolvePath(change.path):resolvePath(workingDirectory,change.path);
                const path=relative(workingDirectory,absolute).split(sep).join('/');
                return path&&!path.startsWith('../')&&path!=='..'? [{path,kind:change.kind}]:[];
              });
              for(const change of normalized)changedFiles.set(change.path,change.kind);
              if(normalized.length)progress?.(update.message,false,false,{fileChanges:normalized});
            }
            if(update?.activity){
              activities.set(update.activity.id,update.activity);
              const previous=dispatchedActivities.get(update.activity.id);const now=Date.now();
              const shouldDispatch=update.activity.status!=='running'||!previous||now-previous.at>=1500||(update.activity.output.length<3000&&update.activity.output.length-previous.output.length>=600);
              if(shouldDispatch&&(!previous||previous.output!==update.activity.output||previous.at===0||update.activity.status!=='running')){
                dispatchedActivities.set(update.activity.id,{output:update.activity.output,at:now});
                progress?.('',false,false,{activity:update.activity});
              }
            }
            if(update?.output){
              if(update.delta){receivedOutputDelta=true;progress?.(update.message,true);}
              else if(update.cumulative&&update.itemId){
                receivedOutputDelta=true;
                const previous=streamedItems.get(update.itemId)||'';streamedItems.set(update.itemId,update.message);
                const append=update.message.startsWith(previous);
                const fragment=append?update.message.slice(previous.length):update.message;
                if(fragment)progress?.(fragment,true,!append);
              }else if(update.cumulative){receivedOutputDelta=true;progress?.(update.message,true,true);}
              else if(!receivedOutputDelta)progress?.(update.message,true);
            }
            else if(update&&!update.fileChanges&&!update.activity)progress?.(update.message.slice(0,2000));
          }
        });
        child.stderr?.on('data', (chunk: Buffer) => { armIdleTimeout();stderr = (stderr + chunk.toString()).slice(-2000); });
        child.on('error', error => {console.error('[CodexAi] Falha ao iniciar o processo.',redact(error.message));finish(error)});
        child.on('close', code => {
          if(stdout){const usage=onUsage&&parseCodexProviderUsage(stdout);if(usage)onUsage?.(usage);if(onBudgetEvent){try{onBudgetEvent(JSON.parse(stdout))}catch{/* O provedor pode encerrar com uma linha incompleta. */}}}
          if(timedOut)finish(new Error(timeoutMessage));
          else if (code === 0) finish();
          else finish(new Error(stderr || 'O Codex não conseguiu concluir a solicitação.'));
        });
      });
        await mcp?.assertDiscovered();
      }finally{try{await mcp?.close()}finally{releaseExecution()}}
      await sessionPersistence;
      if(sessionPersistenceError)throw sessionPersistenceError;
      const text = (await readFile(output, 'utf8')).trim();
      if (!text) throw new Error('O Codex não retornou conteúdo.');
      const fileChanges=progress?await this.reviewFileChanges(workingDirectory,[...changedFiles].map(([path,kind])=>({path,kind}))):[];
      const result={output:text.slice(0, MAX_OUTPUT),sessionId:detectedSessionId,fileChanges,activities:[...activities.values()]};
      return progress ? result : result.output;
    } catch (error) {
      const detail = error instanceof Error ? error.message : '';
      if (sessionId && !onBudgetEvent && !contextBridge && /(?:no (?:saved )?(?:session|conversation|thread|rollout)|(?:session|conversation|thread|rollout).*(?:not found|does not exist|could not be found)|could not find (?:the )?(?:session|conversation|thread|rollout))/i.test(detail)) {
        progress?.('A sessão anterior não está disponível neste armazenamento; iniciando uma nova sessão.');
        return await this.run(instruction, workingDirectory, model, effort, progress, null, onSessionId, onHeartbeat, executionMode, images, contextDelivery, compiledInstruction, disableExecutionTools, onUsage,undefined,undefined,architecturePolicy);
      }
      console.error('[CodexAi] Execução falhou.',redact(detail));
      await sessionPersistence;
      const failure=sessionPersistenceError||error;
      const failureDetail = failure instanceof Error ? failure.message : '';
      throw new HttpException(codexErrorMessage(failureDetail), 502);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  private async reviewFileChanges(workingDirectory:string,changes:Array<{path:string;kind:'add'|'delete'|'update'}>):Promise<PromptFileChange[]> {
    const safe=changes.slice(0,100);
    const runGit=async(args:string[])=>{const result=await runManagedProcess('git',args,{cwd:workingDirectory,timeoutMs:30000,maxOutputBytes:512*1024,signal:currentWorkspaceWriteLease()?.signal,env:currentIsolatedExecution()?isolatedProcessEnvironment():{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'}});return result.stdout;};
    const reviewed:PromptFileChange[]=[];
    for(const change of safe){
      let diff='';
      try{
        diff=(await runGit(['diff','--no-ext-diff','--no-textconv','--no-color','--unified=3','--',change.path]))+(await runGit(['diff','--cached','--no-ext-diff','--no-textconv','--no-color','--unified=3','--',change.path]));
        if(!diff&&change.kind==='add'){
          const absolute=resolvePath(workingDirectory,change.path);
          const root=await realpath(workingDirectory);const actual=await realpath(absolute);
          if(actual.startsWith(root+sep)){
            const details=await stat(actual);
            if(details.isFile()&&details.size<=128*1024){const contents=await readFile(actual,'utf8');diff=`--- /dev/null\n+++ b/${change.path}\n${contents.split(/\r?\n/).map(line=>`+${line}`).join('\n')}`;}
          }
        }
      }catch{/* O resumo de arquivos ainda pode ser exibido sem diff. */}
      diff=redact(diff.slice(0,30000));
      const lines=diff.split(/\r?\n/);
      reviewed.push({...change,additions:lines.filter(line=>line.startsWith('+')&&!line.startsWith('+++')).length,deletions:lines.filter(line=>line.startsWith('-')&&!line.startsWith('---')).length,diff});
    }
    return reviewed;
  }
}
