import {createHash} from 'node:crypto';
import {evaluateTokenBudget,planAssistanceTokenBudget,providerUsageCounts,revisionBudgetHistory,type ExecutionUsage,type PriorBudgetAttempt,type TokenBudgetPlan,type UsageCounts} from '../../execution/token-budget';
import {assistanceArchitecturePolicy} from '../../orbit-architecture-prompt';
import type {AssistanceBudgetReceipt,InteractiveThreadUsage} from '../ai-port';

export const planningReference=(id:string)=>createHash('sha256').update(id).digest('hex');
export const emptyPlanningTotal:InteractiveThreadUsage={input:0,cachedInput:0,output:0,total:0,reasoningOutput:0,cacheWriteInput:0};
const counter=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;

/** The App Server publishes cumulative thread counters. A turn's usage is the
 * difference from a verified preceding total, never the last model call alone. */
export function planningProviderTotal(raw:unknown):InteractiveThreadUsage|null{
  if(!raw||typeof raw!=='object')return null;
  const v=raw as Record<string,unknown>;
  const counts=providerUsageCounts({input_tokens:v.inputTokens,cached_input_tokens:v.cachedInputTokens,output_tokens:v.outputTokens});
  if(!counts||counts.total!==v.totalTokens||!counter(v.reasoningOutputTokens)||v.cacheWriteInputTokens!==undefined&&!counter(v.cacheWriteInputTokens))return null;
  return {...counts,reasoningOutput:v.reasoningOutputTokens,cacheWriteInput:counter(v.cacheWriteInputTokens)?v.cacheWriteInputTokens:null};
}

export function storedPlanningTotal(raw:unknown):InteractiveThreadUsage|null{
  if(!raw||typeof raw!=='object')return null;
  const v=raw as Record<string,unknown>;
  return planningProviderTotal({inputTokens:v.input,cachedInputTokens:v.cachedInput,outputTokens:v.output,totalTokens:v.total,reasoningOutputTokens:v.reasoningOutput,...(v.cacheWriteInput===null?{}:{cacheWriteInputTokens:v.cacheWriteInput})});
}

export type PlanningHistoryRow=PriorBudgetAttempt&{turnReference:string|null;total:unknown};

/** Every admitted turn is counted. A legacy or interrupted turn without a
 * complete receipt cannot substantiate an accumulated token ceiling. */
export function interactivePlanningHistory(rows:PlanningHistoryRow[],turnIds:string[],baseline:InteractiveThreadUsage|null){
  const attempts:PriorBudgetAttempt[]=[];
  const recorded=new Set<string>();
  for(const row of rows){
    const {id,status,plan,usage,turnReference}=row;
    if(turnReference){
      if(recorded.has(turnReference))throw new Error('Histórico duplicado de planejamento; intervenção necessária.');
      recorded.add(turnReference);
    }
    attempts.push({id,status,plan,usage});
  }
  for(const turnId of new Set(turnIds)){
    const reference=planningReference(turnId);
    if(!recorded.has(reference))attempts.push({id:reference,status:'unknown',plan:null,usage:null});
  }
  if(!baseline&&attempts.length===0)attempts.push({id:'unknown-history',status:'unknown',plan:null,usage:null});
  return revisionBudgetHistory(attempts);
}

function subtract(current:InteractiveThreadUsage,previous:InteractiveThreadUsage):InteractiveThreadUsage|null{
  return planningProviderTotal({inputTokens:current.input-previous.input,cachedInputTokens:current.cachedInput-previous.cachedInput,
    outputTokens:current.output-previous.output,totalTokens:current.total-previous.total,reasoningOutputTokens:current.reasoningOutput-previous.reasoningOutput,
    ...(current.cacheWriteInput===null||previous.cacheWriteInput===null?{}:{cacheWriteInputTokens:current.cacheWriteInput-previous.cacheWriteInput})});
}

export class PlanningBudget {
  readonly threadReference:string;
  readonly inputEstimate:number;
  private plan:TokenBudgetPlan|null=null;
  private latest:InteractiveThreadUsage|null=null;
  private earlyTotals=new Map<string,{latest:InteractiveThreadUsage|null;uncertain:boolean}>();
  private earlyOverflow=false;
  private uncertain=false;
  private state:AssistanceBudgetReceipt['state']='rejected_before_dispatch';
  private turnId:string|null=null;
  private completed=false;
  private budgetInterrupt:NonNullable<NonNullable<AssistanceBudgetReceipt['interactive']>['budgetInterrupt']>='not_requested';
  private outputEstimate=512;

  constructor(threadId:string,visibleContextBytes:number,private readonly baseline:InteractiveThreadUsage|null,private readonly history?:ReturnType<typeof revisionBudgetHistory>){
    this.threadReference=planningReference(threadId);
    this.inputEstimate=visibleContextBytes;
  }

  authorize(policy?:string,reserve?:string){
    const plan=planAssistanceTokenBudget(this.inputEstimate,'interactive-planning',policy,reserve,this.history);
    if(plan.revision?.maxActual!=null&&!this.baseline)throw new Error('Baseline do consumo acumulado indisponível; intervenção necessária.');
    this.plan=plan;
    this.outputEstimate=this.plan.outputReserve;
    this.state='planned';
  }

  bind(turnId:string){
    if(!this.turnId)this.turnId=turnId;
    return this.turnId===turnId;
  }

  observe(turnId:string,raw:unknown):'ignored'|'observed'|'interrupt'{
    if(this.state==='rejected_before_dispatch')return 'ignored';
    const next=planningProviderTotal(raw);
    if(!this.turnId&&this.state==='planned'){
      // Notifications can precede the turn/start acknowledgement. Retain only
      // bounded numeric totals until the provider confirms the actual turn ID.
      if(!/^[a-zA-Z0-9_-]{1,200}$/.test(turnId))return 'ignored';
      if(!this.earlyTotals.has(turnId)&&this.earlyTotals.size>=4){this.earlyOverflow=true;return 'ignored';}
      const pending=this.earlyTotals.get(turnId)??{latest:null,uncertain:false};
      if(!next||(pending.latest&&!subtract(next,pending.latest))||(this.baseline&&!subtract(next,this.baseline)))pending.uncertain=true;
      else pending.latest=next;
      this.earlyTotals.set(turnId,pending);
      return 'ignored';
    }
    if(this.turnId!==turnId)return 'ignored';
    return this.applyTotal(next);
  }

  consumeEarlyTotals():'ignored'|'observed'|'interrupt'{
    if(!this.turnId)return 'ignored';
    const pending=this.earlyTotals.get(this.turnId);
    this.earlyTotals.clear();
    const uncertain=this.earlyOverflow||Boolean(pending?.uncertain);
    this.earlyOverflow=false;
    const newlyUncertain=uncertain&&!this.uncertain;
    this.uncertain ||= uncertain;
    const result=pending?.latest?this.applyTotal(pending.latest):'ignored';
    return result==='ignored'&&newlyUncertain?'observed':result;
  }

  private applyTotal(next:InteractiveThreadUsage|null):'ignored'|'observed'|'interrupt'{
    if(!next||(this.latest&&!subtract(next,this.latest))||(this.baseline&&!subtract(next,this.baseline))){
      if(this.uncertain)return 'ignored';
      this.uncertain=true;return 'observed';
    }
    if(this.latest&&Object.keys(next).every(key=>next[key as keyof InteractiveThreadUsage]===this.latest?.[key as keyof InteractiveThreadUsage]))return 'ignored';
    this.latest=next;
    if(this.usage()?.budgetStatus==='exceeded'&&this.budgetInterrupt==='not_requested'){
      this.budgetInterrupt=this.state==='planned'?'requested':'after_finish';
      if(this.budgetInterrupt==='requested')return 'interrupt';
    }
    return 'observed';
  }

  settleInterrupt(outcome:'acknowledged'|'rejected'){
    if(this.budgetInterrupt!=='requested')return false;
    this.budgetInterrupt=outcome;return true;
  }

  finish(turnId?:string){
    if(turnId&&this.turnId!==turnId)return false;
    if(this.state!=='planned')return false;
    this.completed=turnId!==undefined;
    this.state='finished';return true;
  }

  terminalTotal(){return this.completed&&!this.uncertain?this.latest:null;}
  get finished(){return this.state==='finished';}

  private observed(){return this.baseline&&this.latest?subtract(this.latest,this.baseline):null;}

  usage():ExecutionUsage|null{
    if(!this.plan)return null;
    const delta=this.observed();
    const observed:UsageCounts|null=delta?{input:delta.input,cachedInput:delta.cachedInput,output:delta.output,total:delta.total}:null;
    const status=observed?(this.completed&&!this.uncertain?'observed':'partial'):'unknown';
    return {schemaVersion:1,unit:'provider_tokens',status,observed,completedTurns:Number(this.completed),measuredTurns:Number(status==='observed'),...evaluateTokenBudget(this.plan,observed,status),plan:this.plan};
  }

  receipt():AssistanceBudgetReceipt{
    const {kind,sourceSha256,deliveredSha256,fullBytes,deliveredBytes}=assistanceArchitecturePolicy('dev',false);
    const policy={kind,sourceSha256,deliveredSha256,fullBytes,deliveredBytes};
    const delta=this.observed();
    return {schemaVersion:1,stage:'interactive-planning',estimator:'utf8-visible-planning-context/1',policy,inputEstimate:this.inputEstimate,outputReserve:this.outputEstimate,imageBytes:0,state:this.state,usage:this.usage(),
      interactive:{threadReference:this.threadReference,turnReference:this.turnId?planningReference(this.turnId):null,providerTotal:this.terminalTotal(),observedReasoningOutput:delta?.reasoningOutput??null,observedCacheWriteInput:delta?.cacheWriteInput??null,budgetInterrupt:this.budgetInterrupt}};
  }
}
