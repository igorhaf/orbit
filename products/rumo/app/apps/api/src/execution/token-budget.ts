import {hashContextValue,type ContextManifest} from './context-manifest';

const budgetStages=['analyze','review-code','implement-feature','prompt','prompt-question','prompt-resume','operational-agent','assist-text','assist-untrusted-text','interactive-planning'] as const;
export type BudgetStage=typeof budgetStages[number];
export type TokenBudgetPlan={schemaVersion:1;inputEstimate:number;outputReserve:number;limits:{input:number|null;output:number|null;total:number|null;attempts:number|null};revision?:RevisionBudget;stage?:BudgetStage};
export type RevisionBudget={historyHash:string;attempts:number;measuredAttempts:number;plannedAttempts:number;priorObserved:UsageCounts|null;priorEstimated:number|null;maxActual:number|null;maxEstimated:number|null};
export type PriorBudgetAttempt={id:string;status:string;plan:unknown;usage:unknown};
/** Captured prompt plans and measured receipts share the Card revision history.
 * Consumers deliberately include only recorded plans from the authorized project. */
export const recordedPromptBudgetHistorySql=`SELECT m.id,r.status,m.manifest #> '{configuration,tokenBudget}' AS plan,u.receipt AS usage,
    COALESCE(m.manifest #>> '{configuration,model}',r.model::text) AS model,NULL::jsonb AS route,NULL::text AS "decisionHash",NULL::text AS "promptHash",NULL::text AS "requestedConfigHash"
  FROM context_run_manifests m JOIN card_ai_runs r ON r.id=m.run_id
  LEFT JOIN prompt_turn_usage u ON u.manifest_id=m.id
  WHERE m.queue='card_ai_runs' AND m.card_id=$1 AND m.card_revision=$2 AND m.project_id=$3
    AND m.manifest #>> '{configuration,tokenBudget,schemaVersion}'='1' ORDER BY m.created_at,m.id`;

export type CapacityFailure={kind:'context_window_exceeded';source:'codex_error_event';evidence:'provider_code'|'explicit_diagnostic'};
export type UsageCounts={input:number;cachedInput:number;output:number;total:number};
export type ExecutionUsage={schemaVersion:1;unit:'provider_tokens';status:'observed'|'partial'|'unknown';observed:UsageCounts|null;completedTurns:number;measuredTurns:number;budgetStatus:'within_limit'|'exceeded'|'unverified'|'unlimited';plan:TokenBudgetPlan|null;capacityFailure?:CapacityFailure;revisionObserved?:{status:'observed'|'partial'|'unknown';known:UsageCounts|null;measuredAttempts:number;attempts:number}};
function integer(value:unknown,label:string,max=100_000_000):number{
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>max)throw new Error(`${label} inválido.`);
  return value;
}
function limit(value:unknown,label:string,max?:number):number|null{
  if(value===undefined||value===null)return null;
  const parsed=integer(value,label,max);if(!parsed)throw new Error(`${label} precisa ser positivo.`);return parsed;
}
function addUsage(a:UsageCounts|null,b:UsageCounts|null):UsageCounts|null{
  if(!a)return b;if(!b)return a;
  const result={input:a.input+b.input,cachedInput:a.cachedInput+b.cachedInput,output:a.output+b.output,total:a.total+b.total};
  if(!Object.values(result).every(Number.isSafeInteger))throw new Error('Consumo acumulado excede a precisão autorizada.');
  return result;
}
function counts(value:unknown):UsageCounts|null{
  if(!value||typeof value!=='object')return null;
  const row=value as UsageCounts;
  const parsed=providerUsageCounts({input_tokens:row.input,cached_input_tokens:row.cachedInput,output_tokens:row.output});
  return parsed&&parsed.total===row.total?parsed:null;
}
export type BudgetMeasurementAttempt={id:string;plan:unknown;observed:UsageCounts|null;complete:boolean};
function collectBudgetHistory(attempts:BudgetMeasurementAttempt[],historyHash:string):Omit<RevisionBudget,'maxActual'|'maxEstimated'>{
  let priorObserved:UsageCounts|null=null,priorEstimated:number|null=null,measuredAttempts=0,plannedAttempts=0;
  for(const row of attempts){
    const observed=counts(row.observed);
    if(observed){priorObserved=addUsage(priorObserved,observed);if(row.complete)measuredAttempts++;}
    const plan=row.plan as Partial<TokenBudgetPlan>|null;
    if(plan?.schemaVersion===1&&Number.isSafeInteger(plan.inputEstimate)&&Number.isSafeInteger(plan.outputReserve)&&plan.inputEstimate!>=0&&plan.outputReserve!>=0){
      const next:number=(priorEstimated??0)+plan.inputEstimate!+plan.outputReserve!;
      if(!Number.isSafeInteger(next))throw new Error('Estimativas acumuladas excedem a precisão autorizada.');
      priorEstimated=next;plannedAttempts++;
    }
  }
  return {historyHash,attempts:attempts.length,measuredAttempts,plannedAttempts,priorObserved,priorEstimated};
}
/** Aggregate actual provider observations from other execution hosts without
 * manufacturing CLI turn events. Missing and partial measurements remain explicit. */
export function measuredBudgetHistory(attempts:BudgetMeasurementAttempt[]):Omit<RevisionBudget,'maxActual'|'maxEstimated'>{
  return collectBudgetHistory(attempts,hashContextValue(attempts));
}
export function revisionBudgetHistory(attempts:PriorBudgetAttempt[]):Omit<RevisionBudget,'maxActual'|'maxEstimated'>{
  const measurements=attempts.map(row=>{
    const usage=row.usage as Partial<ExecutionUsage>|null;
    const observed=usage?.schemaVersion===1?counts(usage.observed):null;
    const complete=!!observed&&usage?.status==='observed'&&Number.isSafeInteger(usage.completedTurns)&&usage.completedTurns!>0&&usage.completedTurns===usage.measuredTurns;
    return {id:row.id,plan:row.plan,observed,complete};
  });
  return collectBudgetHistory(measurements,hashContextValue(attempts));
}
function stageLimits(value:unknown):Map<string,{input:number|null;output:number|null;total:number|null}>{
  const result=new Map<string,{input:number|null;output:number|null;total:number|null}>();
  if(value===undefined)return result;
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Política de orçamento por etapa inválida.');
  for(const [stage,entry] of Object.entries(value)){
    if(!budgetStages.includes(stage as BudgetStage)||!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some(key=>!['max_input','max_output','max_total'].includes(key)))throw new Error('Limite por etapa inválido.');
    const rule=entry as Record<string,unknown>;
    result.set(stage,{input:limit(rule.max_input,'Limite de entrada da etapa'),output:limit(rule.max_output,'Limite de saída da etapa'),total:limit(rule.max_total,'Limite total da etapa')});
  }
  return result;
}
function stricter(global:number|null,local:number|null|undefined){
  return global===null?local??null:local==null?global:Math.min(global,local);
}
export function planTokenBudget(value:unknown,inputEstimate:number,outputReserve:number,history?:Omit<RevisionBudget,'maxActual'|'maxEstimated'>,stage?:string):TokenBudgetPlan{
  if(value!==undefined&&(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['max_input','max_output','max_total','max_attempts','max_revision_total','max_revision_estimated_total','stages'].includes(key))))throw new Error('Política de orçamento de tokens inválida.');
  const raw=(value??{}) as Record<string,unknown>;
  const stages=stageLimits(raw.stages);
  if(stage!==undefined&&!budgetStages.includes(stage as BudgetStage)||stage===undefined&&stages.size)throw new Error('Etapa de orçamento inválida ou ausente.');
  const local=stage===undefined?undefined:stages.get(stage);
  const maxActual=limit(raw.max_revision_total,'Limite acumulado da revisão'),maxEstimated=limit(raw.max_revision_estimated_total,'Limite estimado acumulado da revisão');
  if(!history&&(maxActual!==null||maxEstimated!==null))throw new Error('Histórico da revisão necessário ao orçamento acumulado.');
  return validateTokenBudget({schemaVersion:1,inputEstimate,outputReserve,limits:{input:stricter(limit(raw.max_input,'Limite de entrada'),local?.input),output:stricter(limit(raw.max_output,'Limite de saída'),local?.output),total:stricter(limit(raw.max_total,'Limite total'),local?.total),attempts:limit(raw.max_attempts,'Limite de tentativas',100)},...(history?{revision:{...history,maxActual,maxEstimated}}:{}),...(stage?{stage}:{})});
}

/** Runtime-configured budgets for direct AI requests without a Card revision. */
export function planAssistanceTokenBudget(inputEstimate:number,stage:'assist-text'|'assist-untrusted-text'|'interactive-planning',policyJson?:string,reserveText?:string,history?:Omit<RevisionBudget,'maxActual'|'maxEstimated'>):TokenBudgetPlan{
  let policy:unknown;
  try{policy=policyJson===undefined?undefined:JSON.parse(policyJson);}catch{throw new Error('Política de orçamento da assistência inválida.');}
  if(reserveText!==undefined){
    if(!/^\d+$/.test(reserveText)||!Number.isSafeInteger(Number(reserveText)))throw new Error('Reserva de saída da assistência inválida.');
    return planTokenBudget(policy,inputEstimate,Number(reserveText),history,stage);
  }
  const base=planTokenBudget(policy,inputEstimate,0,history,stage);
  const revision=base.revision;
  const actualRemaining=revision?.maxActual==null?512:revision.maxActual-(revision.priorObserved?.total??0)-inputEstimate;
  const estimatedRemaining=revision?.maxEstimated==null?512:revision.maxEstimated-(revision.priorEstimated??0)-inputEstimate;
  const outputReserve=Math.min(512,base.limits.output??512,base.limits.total===null?512:base.limits.total-inputEstimate,actualRemaining,estimatedRemaining);
  return validateTokenBudget({...base,outputReserve});
}
function validateRevisionBudget(value:unknown,input:number,output:number,maximumAttempts:number|null):RevisionBudget{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='attempts,historyHash,maxActual,maxEstimated,measuredAttempts,plannedAttempts,priorEstimated,priorObserved')throw new Error('Orçamento acumulado da revisão inválido.');
  const r=value as RevisionBudget;
  if(typeof r.historyHash!=='string'||!/^[a-f0-9]{64}$/.test(r.historyHash))throw new Error('Histórico de orçamento inválido.');
  const attempts=integer(r.attempts,'Tentativas anteriores',Number.MAX_SAFE_INTEGER),measuredAttempts=integer(r.measuredAttempts,'Tentativas medidas',attempts),plannedAttempts=integer(r.plannedAttempts,'Tentativas estimadas',attempts);
  const priorObserved=r.priorObserved===null?null:counts(r.priorObserved),priorEstimated=r.priorEstimated===null?null:integer(r.priorEstimated,'Estimativa acumulada',Number.MAX_SAFE_INTEGER);
  if(r.priorObserved!==null&&!priorObserved||measuredAttempts>0&&!priorObserved||attempts===0&&priorObserved!==null||(plannedAttempts===0)!==(priorEstimated===null))throw new Error('Consumo acumulado inválido.');
  const maxActual=limit(r.maxActual,'Limite acumulado da revisão'),maxEstimated=limit(r.maxEstimated,'Limite estimado acumulado da revisão');
  if(maximumAttempts!==null&&attempts>=maximumAttempts)throw new Error('Limite de tentativas para esta revisão atingido; intervenção necessária.');
  if(maxActual!==null&&(attempts!==measuredAttempts|| (priorObserved?.total??0)+input+output>maxActual))throw new Error('Orçamento acumulado observado da revisão insuficiente ou incompleto; intervenção necessária.');
  if(maxEstimated!==null&&(attempts!==plannedAttempts||(priorEstimated??0)+input+output>maxEstimated))throw new Error('Orçamento estimado acumulado da revisão insuficiente ou incompleto; intervenção necessária.');
  return {historyHash:r.historyHash,attempts,measuredAttempts,plannedAttempts,priorObserved,priorEstimated,maxActual,maxEstimated};
}
export function validateTokenBudget(value:unknown):TokenBudgetPlan{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['schemaVersion','inputEstimate','outputReserve','limits','revision','stage'].includes(key)))throw new Error('Plano de orçamento inválido.');
  const plan=value as TokenBudgetPlan;
  if(plan.stage!==undefined&&!budgetStages.includes(plan.stage))throw new Error('Etapa do orçamento inválida.');
  if(plan.schemaVersion!==1||!plan.limits||typeof plan.limits!=='object'||Array.isArray(plan.limits)||Object.keys(plan.limits).sort().join(',')!=='attempts,input,output,total')throw new Error('Plano de orçamento inválido.');
  const input=integer(plan.inputEstimate,'Estimativa de entrada'),output=integer(plan.outputReserve,'Reserva de saída');
  const limits={input:limit(plan.limits.input,'Limite de entrada'),output:limit(plan.limits.output,'Limite de saída'),total:limit(plan.limits.total,'Limite total'),attempts:limit(plan.limits.attempts,'Limite de tentativas',100)};
  if(input>(limits.input??Infinity)||output>(limits.output??Infinity)||input+output>(limits.total??Infinity))throw new Error('O orçamento estimado excede os limites autorizados.');
  const revision=plan.revision===undefined?undefined:validateRevisionBudget(plan.revision,input,output,limits.attempts);
  return {schemaVersion:1,inputEstimate:input,outputReserve:output,limits,...(revision?{revision}:{}),...(plan.stage?{stage:plan.stage}:{})};
}
export function capturedTokenBudget(manifest:ContextManifest):TokenBudgetPlan|undefined{
  return manifest.configuration.tokenBudget===undefined?undefined:validateTokenBudget(manifest.configuration.tokenBudget);
}

export function providerUsageCounts(usage:unknown):UsageCounts|null{
  if(!usage||typeof usage!=='object')return null;
  const {input_tokens:input,cached_input_tokens:cachedInput,output_tokens:output}=usage as Record<string,unknown>;
  if(typeof input!=='number'||typeof cachedInput!=='number'||typeof output!=='number'||![input,cachedInput,output].every(value=>Number.isSafeInteger(value)&&value>=0)||cachedInput>input||!Number.isSafeInteger(input+output))return null;
  return {input,cachedInput,output,total:input+output};
}

export function providerCapacityFailure(event:unknown):CapacityFailure|undefined{
  if(!event||typeof event!=='object')return undefined;
  const row=event as {type?:unknown;error?:unknown;message?:unknown;code?:unknown};
  if(row.type!=='error'&&row.type!=='turn.failed')return undefined;
  const error=row.error&&typeof row.error==='object'?row.error as {code?:unknown;message?:unknown;codexErrorInfo?:unknown}:null;
  const info=error?.codexErrorInfo;
  const code=error?.code??row.code??info;
  if(code==='context_length_exceeded'||code==='context_window_exceeded'||code==='contextWindowExceeded')return {kind:'context_window_exceeded',source:'codex_error_event',evidence:'provider_code'};
  const message=error?.message??row.message;
  if(typeof message==='string'&&/\b(?:context_length_exceeded|context_window_exceeded|maximum context length|context window (?:was |has been |is )?exceeded|exceeds? (?:the |this model's )?(?:maximum )?context (?:length|window))\b/i.test(message))return {kind:'context_window_exceeded',source:'codex_error_event',evidence:'explicit_diagnostic'};
  return undefined;
}

/** Interpret the provider's actual measurement using a captured plan, regardless
 * of which authorized execution adapter produced it. */
export function evaluateTokenBudget(plan:TokenBudgetPlan|null,observed:UsageCounts|null,status:ExecutionUsage['status']):Pick<ExecutionUsage,'budgetStatus'|'revisionObserved'>{
  const limits=plan?.limits,revision=plan?.revision;
  let known:UsageCounts|null=null,overflow=false;
  if(revision){try{known=addUsage(revision.priorObserved,observed)}catch{known=revision.priorObserved;overflow=true;}}
  const measuredAttempts=revision?revision.measuredAttempts+Number(status==='observed'):0;
  const revisionObserved=revision?{status:(known?!overflow&&measuredAttempts===revision.attempts+1?'observed':'partial':'unknown') as 'observed'|'partial'|'unknown',known,measuredAttempts,attempts:revision.attempts+1}:undefined;
  const limited=limits&&(limits.input!==null||limits.output!==null||limits.total!==null||revision?.maxActual!=null);
  const exceeded=limited&&((observed&&(observed.input>(limits.input??Infinity)||observed.output>(limits.output??Infinity)||observed.total>(limits.total??Infinity)))||(revision?.maxActual!=null&&(overflow||!!known&&known.total>revision.maxActual)));
  return {budgetStatus:exceeded?'exceeded':limited?status==='observed'?'within_limit':'unverified':'unlimited',...(revisionObserved?{revisionObserved}:{})};
}

/** The CLI reports usage at a completed turn. Only complete measurements are
 * accumulated. Repeated terminal events and an interrupted turn stay explicit. */
export class TokenBudgetTracker {
  private observed:UsageCounts|null=null;
  private completed=0;
  private measured=0;
  private active=false;
  private uncertain=false;
  private terminal=false;
  private capacityFailure:CapacityFailure|undefined;
  constructor(private readonly plan:TokenBudgetPlan|null){}
  consume(event:unknown){
    if(!event||typeof event!=='object')return;
    const {type,usage}=event as {type?:unknown;usage?:Record<string,unknown>};
    if(type==='error'||type==='turn.failed'){const failure=providerCapacityFailure(event);if(failure)this.capacityFailure=failure;}
    if(type==='turn.started'){
      if(this.active)this.uncertain=true;
      this.active=true;this.terminal=false;this.capacityFailure=undefined;return;
    }
    if(type==='turn.failed'){this.active=false;this.terminal=true;this.uncertain=true;return;}
    if(type!=='turn.completed')return;
    if(this.terminal){this.uncertain=true;return;}
    this.active=false;this.terminal=true;this.completed++;this.capacityFailure=undefined;
    const counts=providerUsageCounts(usage);
    if(!counts){this.uncertain=true;return;}
    const previous=this.observed??{input:0,cachedInput:0,output:0,total:0};
    const next={input:previous.input+counts.input,cachedInput:previous.cachedInput+counts.cachedInput,output:previous.output+counts.output,total:previous.total+counts.total};
    if(!Object.values(next).every(Number.isSafeInteger)){this.uncertain=true;return;}
    this.observed=next;this.measured++;
  }
  receipt():ExecutionUsage{
    const observed=this.observed;
    const status=observed?(this.active||this.uncertain||this.measured!==this.completed?'partial':'observed'):'unknown';
    return {schemaVersion:1,unit:'provider_tokens',status,observed,completedTurns:this.completed,measuredTurns:this.measured,...evaluateTokenBudget(this.plan,observed,status),plan:this.plan,...(this.capacityFailure?{capacityFailure:this.capacityFailure}:{})};
  }
}
