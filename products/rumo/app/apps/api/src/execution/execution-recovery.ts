import {hashContextValue, type ContextManifest} from './context-manifest';
import {ProjectCheckFailure} from './project-checks';
import {identifier,isId} from './security';
import type {ExecutionConfig} from './types';
import type {ExecutionUsage} from './token-budget';

const actions=['analyze','review-code','implement-feature'];
const sha=/^[a-f0-9]{64}$/;
export type RecoveryStrategy='same_agent_retry'|'model_escalation'|'specialist_recovery';
export type RecoveryDiagnostic={schemaVersion:1;kind:'verification_failed'|'model_capacity'|'unclassified';workspaceState:'unchanged'|'changed'|'unverified';checkIndex:number|null};
export type RecoveryPolicy={schemaVersion:1;maxAttempts:number;specialists:Record<string,string[]>};
export type RecoveryAttempt={schemaVersion:1;parentRunId:string;rootRunId:string;attempt:number;strategy:RecoveryStrategy;principalAgent:string;agent:string;policyHash:string;parentDecisionHash:string;guidanceCheckIndex:number|null};
export type RecoveryPlan={status:'retry';attempt:RecoveryAttempt}|{status:'intervention';reason:string};

/** Automatic recovery is project-owned and bounded. An absent policy leaves the
 * ordinary terminal failure intact. No request may supply its own policy. */
export function projectRecoveryPolicy(config:Record<string,unknown>):RecoveryPolicy|null{
  const value=config.execution_recovery;
  if(value===undefined)return null;
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Política de recuperação inválida.');
  const raw=value as Record<string,unknown>;
  if(Object.keys(raw).some(key=>!['max_attempts','specialists'].includes(key))||typeof raw.max_attempts!=='number'||!Number.isSafeInteger(raw.max_attempts)||raw.max_attempts<2||raw.max_attempts>4)throw new Error('Limite de tentativas de recuperação inválido.');
  const specialists:Record<string,string[]>={};
  if(raw.specialists!==undefined){
    if(!raw.specialists||typeof raw.specialists!=='object'||Array.isArray(raw.specialists))throw new Error('Especialistas de recuperação inválidos.');
    for(const [action,agents] of Object.entries(raw.specialists)){
      if(!actions.includes(action)||!Array.isArray(agents)||!agents.length||agents.length>5||agents.some(agent=>!identifier(agent))||new Set(agents).size!==agents.length)throw new Error('Especialistas de recuperação inválidos.');
      specialists[action]=[...agents];
    }
  }
  return {schemaVersion:1,maxAttempts:raw.max_attempts,specialists};
}

export function diagnoseRecoveryFailure(error:unknown,usage:ExecutionUsage|undefined,workspaceState:RecoveryDiagnostic['workspaceState']):RecoveryDiagnostic{
  if(error instanceof ProjectCheckFailure)return {schemaVersion:1,kind:'verification_failed',workspaceState,checkIndex:error.index};
  if(usage?.schemaVersion===1&&usage.capacityFailure?.kind==='context_window_exceeded'&&usage.capacityFailure.source==='codex_error_event'&&['provider_code','explicit_diagnostic'].includes(usage.capacityFailure.evidence))return {schemaVersion:1,kind:'model_capacity',workspaceState,checkIndex:null};
  return {schemaVersion:1,kind:'unclassified',workspaceState,checkIndex:null};
}

export function recoveryDiagnostic(value:unknown):RecoveryDiagnostic|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const raw=value as RecoveryDiagnostic;
  if(raw.schemaVersion!==1||!['verification_failed','model_capacity','unclassified'].includes(raw.kind)||!['unchanged','changed','unverified'].includes(raw.workspaceState))return null;
  if(raw.kind==='verification_failed'?(typeof raw.checkIndex!=='number'||!Number.isSafeInteger(raw.checkIndex)||raw.checkIndex<0||raw.checkIndex>=10):raw.checkIndex!==null)return null;
  return {schemaVersion:1,kind:raw.kind,workspaceState:raw.workspaceState,checkIndex:raw.checkIndex};
}

export function recoveryAttempt(value:unknown):RecoveryAttempt|null{
  if(value===undefined||value===null)return null;
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Recibo de recuperação inválido.');
  const raw=value as RecoveryAttempt;
  if(raw.schemaVersion!==1||!isId(raw.parentRunId)||!isId(raw.rootRunId)||!Number.isSafeInteger(raw.attempt)||raw.attempt<2||raw.attempt>4||!['same_agent_retry','model_escalation','specialist_recovery'].includes(raw.strategy)||!identifier(raw.principalAgent)||!identifier(raw.agent)||typeof raw.policyHash!=='string'||!sha.test(raw.policyHash)||typeof raw.parentDecisionHash!=='string'||!sha.test(raw.parentDecisionHash)||raw.strategy==='specialist_recovery'&&raw.agent===raw.principalAgent||raw.strategy==='same_agent_retry'&&raw.agent!==raw.principalAgent||raw.guidanceCheckIndex!==null&&(!Number.isSafeInteger(raw.guidanceCheckIndex)||raw.guidanceCheckIndex<0||raw.guidanceCheckIndex>=10))throw new Error('Recibo de recuperação inválido.');
  return {schemaVersion:1,parentRunId:raw.parentRunId,rootRunId:raw.rootRunId,attempt:raw.attempt,strategy:raw.strategy,principalAgent:raw.principalAgent,agent:raw.agent,policyHash:raw.policyHash,parentDecisionHash:raw.parentDecisionHash,guidanceCheckIndex:raw.guidanceCheckIndex};
}

/** Every continuation is a new sealed run. Recovery cannot replay integrations
 * with external effects or infer safe authorship from a failed shared checkout. */
export function planExecutionRecovery(input:{policy:RecoveryPolicy;parentRunId:string;decisionHash:string;agent:string|null;action:string;executor:string;integrations:ExecutionConfig['integrations'];diagnostic:RecoveryDiagnostic|null;prior:RecoveryAttempt|null;capacityVerified:boolean;specialist:string|null}):RecoveryPlan{
  const {policy,prior,diagnostic}=input;
  if(input.executor!=='codex'||!identifier(input.agent)||!isId(input.parentRunId)||!sha.test(input.decisionHash))return {status:'intervention',reason:'missing_execution_authority'};
  if(!diagnostic||diagnostic.kind==='unclassified')return {status:'intervention',reason:'unclassified_failure'};
  if(diagnostic.workspaceState!=='unchanged'||input.integrations.some(integration=>integration.plugin!=='filesystem'||integration.action!=='read'))return {status:'intervention',reason:'effects_unverified'};
  const policyHash=hashContextValue(policy),attempt=(prior?.attempt??1)+1;
  if(prior&&prior.policyHash!==policyHash)return {status:'intervention',reason:'policy_changed'};
  if(attempt>policy.maxAttempts)return {status:'intervention',reason:'attempt_limit'};
  const principalAgent=prior?.principalAgent??input.agent;
  let strategy:RecoveryStrategy,agent=input.agent,guidanceCheckIndex=prior?.guidanceCheckIndex??null;
  if(diagnostic.kind==='model_capacity'&&input.capacityVerified&&prior?.strategy!=='model_escalation'&&prior?.strategy!=='specialist_recovery')strategy='model_escalation';
  else if(diagnostic.kind==='verification_failed'&&!prior){strategy='same_agent_retry';guidanceCheckIndex=diagnostic.checkIndex;}
  else if(input.specialist&&input.specialist!==principalAgent&&input.specialist!==input.agent&&policy.specialists[input.action]?.includes(input.specialist)&&prior?.strategy!=='specialist_recovery'){
    strategy='specialist_recovery';agent=input.specialist;
    if(diagnostic.kind==='verification_failed')guidanceCheckIndex=diagnostic.checkIndex;
  }else return {status:'intervention',reason:diagnostic.kind==='model_capacity'?'capacity_unavailable':'no_eligible_specialist'};
  return {status:'retry',attempt:{schemaVersion:1,parentRunId:input.parentRunId,rootRunId:prior?.rootRunId??input.parentRunId,attempt,strategy,principalAgent,agent,policyHash,parentDecisionHash:input.decisionHash,guidanceCheckIndex}};
}

/** The original Card remains untouched. The fixed recovery instruction is
 * derived from the verified check index, never from arbitrary process output. */
export function applyRecoveryGuidance(config:ExecutionConfig,attempt:RecoveryAttempt|null):ExecutionConfig{
  if(attempt?.guidanceCheckIndex===null||attempt?.guidanceCheckIndex===undefined)return config;
  const guidance=`Recuperação da execução: a verificação obrigatória ${attempt.guidanceCheckIndex+1} falhou na tentativa anterior. Reproduza o diagnóstico com as verificações autorizadas do projeto, corrija somente a causa dentro do escopo desta demanda e valide novamente. Preserve todo trabalho preexistente.`;
  return {...config,context:{...config.context,instructions:[config.context.instructions,guidance].filter(Boolean).join('\n\n')}};
}

export function capturedRecoveryAttempt(manifest:ContextManifest|null):RecoveryAttempt|null{
  return recoveryAttempt(manifest?.configuration.executionRecovery);
}
