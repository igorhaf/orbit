import {hashContextValue} from './context-manifest';
import {agentResolutionPolicy,type AgentResolutionStrategy,type AgentResolutionRule,type AgentKnowledgeSelector} from './agent-resolution-policy';
import {identifier,redactContext} from './security';
import type {DocumentResource,ExecutionConfig} from './types';
import type {Project} from './project-registry';

export const AGENT_SEMANTIC_SUGGESTER='ORBIT_AGENT_SEMANTIC_SUGGESTER';
export type SemanticAgentCandidate={id:string;text:string};
export type SemanticAgentSuggestion={id:string;score:number;margin:number};
export interface AgentSemanticSuggester {suggest(demand:string,candidates:readonly SemanticAgentCandidate[]):Promise<SemanticAgentSuggestion|null>}
export type AgentHistory={runId:string;projectId:string;agent:string;cardRevision:number};
export type AgentResolutionAttempt={strategy:AgentResolutionStrategy|'pinned'|'recovery_specialist';outcome:'selected'|'no_match'|'unavailable'|'rejected'|'not_applicable'};
export type AgentKnowledgeEvidence={reference:string;revision:number;digest:string;recordHash:string;catalogPolicyHash:string};
export type AgentResolutionReceipt={
  schemaVersion:1;
  agentId:string|null;
  strategy:AgentResolutionStrategy|'pinned'|'unassigned'|'recovery_specialist';
  reason:string;
  policyHash:string;
  documentHash:string|null;
  sourceRunId:string|null;
  sourceCardRevision:number|null;
  semanticScore:number|null;
  semanticMargin:number|null;
  knowledge?:AgentKnowledgeEvidence;
  attempts:AgentResolutionAttempt[];
};

/** The first captured principal is shared by both Card execution entry points.
 * Historical prompts without a captured resolution do not establish a principal. */
export function principalAgentHistorySql(mode:'pinned'|'previous'){
  const filter=mode==='pinned'?'card_revision=$2':'project_id=$2 AND card_revision<$3';
  const order=mode==='pinned'?'created_at,id':'card_revision DESC,finished_at DESC NULLS LAST,id DESC';
  return `WITH candidates AS (
    SELECT id,project_id,COALESCE(input #>> '{execution_recovery,principalAgent}',agent) AS agent,card_revision,created_at,finished_at,status FROM card_runs
    WHERE card_id=$1 AND agent IS NOT NULL AND ${filter}
      ${mode==='pinned'?"AND (input->'execution_decision'->'principalAgent') ? 'strategy'":"AND status='success'"}
    UNION ALL
    SELECT r.id,r.project_id,m.manifest #>> '{configuration,principalAgent,agentId}',r.card_revision,r.created_at,r.finished_at,r.status
    FROM card_ai_runs r JOIN context_run_manifests m ON m.queue='card_ai_runs' AND m.run_id=r.id AND m.turn=0
    WHERE r.card_id=$1 AND ${mode==='pinned'?'r.card_revision=$2':"r.project_id=$2 AND r.card_revision<$3 AND r.status='success'"}
      AND m.manifest #>> '{configuration,principalAgent,schemaVersion}'='1'
      AND m.manifest #>> '{configuration,principalAgent,agentId}' IS NOT NULL
  ) SELECT id AS "runId",project_id AS "projectId",agent,card_revision AS "cardRevision"
    FROM candidates ORDER BY ${order} LIMIT 1`;
}

const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase('pt-BR');
function matches(rule:AgentResolutionRule,executor:string,action:string|null,granted:readonly string[],demand:string){
  return (!rule.executor||rule.executor===executor)&&(!rule.action||rule.action===action)&&(!rule.permissions||rule.permissions.every(permission=>granted.includes(permission)))&&(!rule.keywords||rule.keywords.every(word=>demand.includes(normalize(word))));
}

/** Selects only existing authorized project documents. No other strategy runs after selection. */
export async function resolveExecutionAgent(input:{
  project:Project;config:ExecutionConfig;boardId:string;title:string;description:string;cardRevision:number;
  pinned:AgentHistory|null;previous:()=>Promise<AgentHistory|null>;
  document:(id:string)=>Promise<DocumentResource>;semantic?:AgentSemanticSuggester;
  knowledge?:(selector:AgentKnowledgeSelector)=>Promise<AgentKnowledgeEvidence|null>;
}):Promise<AgentResolutionReceipt>{
  const {project,config}=input;
  const policy=agentResolutionPolicy(project.config,input.boardId);
  const policyHash=hashContextValue(policy),attempts:AgentResolutionAttempt[]=[];
  const executor=config.executor||String(project.config.default_executor||'codex');
  const candidates=new Set(project.resources.filter(item=>item.kind==='agents').map(item=>item.id));
  const configured=Array.isArray(project.config.agents)?project.config.agents.filter(identifier):[];
  const ordered=[...new Set([...configured,...[...candidates].sort()])].filter(id=>candidates.has(id));
  const loaded=new Map<string,DocumentResource|null>();
  async function validate(id:string,explicit=false):Promise<DocumentResource|null>{
    if(!identifier(id)||!candidates.has(id))return null;
    if(!loaded.has(id)){
      try{loaded.set(id,await input.document(id));}catch{loaded.set(id,null);}
    }
    const agent=loaded.get(id);
    if(!agent||agent.id!==id||agent.kind!=='agents')return null;
    const allowed=agent.metadata.permissions;
    if(Array.isArray(allowed)&&allowed.length&&config.permissions.some(permission=>!allowed.includes(permission)))return null;
    if(!explicit&&(agent.metadata.executor&&agent.metadata.executor!==executor||agent.metadata.action&&config.action&&agent.metadata.action!==config.action))return null;
    return agent;
  }
  function selected(strategy:AgentResolutionReceipt['strategy'],reason:string,agent:DocumentResource|null,history?:AgentHistory,semantic?:SemanticAgentSuggestion,knowledge?:AgentKnowledgeEvidence):AgentResolutionReceipt{
    return {schemaVersion:1,agentId:agent?.id??null,strategy,reason,policyHash,documentHash:agent?.hash??null,sourceRunId:history?.runId??null,sourceCardRevision:history?.cardRevision??null,semanticScore:semantic?.score??null,semanticMargin:semantic?.margin??null,...(knowledge?{knowledge}:{}),attempts};
  }
  if(executor!=='codex'&&!config.agent)return selected('unassigned','deterministic_executor',null);
  if(input.pinned){
    if(input.pinned.projectId!==project.id||input.pinned.cardRevision!==input.cardRevision||config.agent&&config.agent!==input.pinned.agent)throw new Error('A versão do cartão já possui um agente principal. Crie uma nova revisão para alterar a escolha.');
    const agent=await validate(input.pinned.agent,true);
    if(!agent)throw new Error('O agente principal da revisão não está mais disponível ou autorizado. Reconcilie uma nova revisão.');
    attempts.push({strategy:'pinned',outcome:'selected'});
    return selected('pinned','same_card_revision',agent,input.pinned);
  }
  const demand=normalize(`${input.title}\n${input.description}`);
  for(const strategy of policy.order){
    if(strategy==='manual'){
      if(!config.agent){attempts.push({strategy,outcome:'no_match'});continue;}
      const agent=await validate(config.agent,true);
      if(!agent)throw new Error('Agente selecionado manualmente não está registrado ou autorizado para a execução.');
      attempts.push({strategy,outcome:'selected'});return selected(strategy,'explicit_card_configuration',agent);
    }
    if(executor!=='codex') {attempts.push({strategy,outcome:'not_applicable'});continue;}
    if(strategy==='deterministic'){
      let rejected=false;
      const reviewed=new Map<string,AgentKnowledgeEvidence|null>();
      for(const rule of policy.rules.filter(item=>matches(item,executor,config.action,config.permissions,demand))){
        const agent=await validate(rule.agent);
        if(!agent){rejected=true;continue;}
        if(rule.knowledge){
          const key=hashContextValue(rule.knowledge);
          if(!reviewed.has(key))reviewed.set(key,await input.knowledge?.(rule.knowledge)??null);
          const evidence=reviewed.get(key);
          if(!evidence||evidence.reference!==rule.knowledge.reference){rejected=true;continue;}
          attempts.push({strategy,outcome:'selected'});
          return selected(strategy,'reviewed_knowledge_rule',agent,undefined,undefined,evidence);
        }
        attempts.push({strategy,outcome:'selected'});return selected(strategy,'configured_rule',agent);
      }
      attempts.push({strategy,outcome:rejected?'rejected':'no_match'});continue;
    }
    if(strategy==='previous'){
      const history=await input.previous();
      const agent=history&&history.projectId===project.id&&history.cardRevision<input.cardRevision?await validate(history.agent):null;
      if(agent&&history){attempts.push({strategy,outcome:'selected'});return selected(strategy,'previous_card_revision',agent,history);}
      attempts.push({strategy,outcome:history?'rejected':'no_match'});continue;
    }
    if(strategy==='semantic'){
      if(!policy.semantic||!input.semantic){attempts.push({strategy,outcome:'unavailable'});continue;}
      const eligible:SemanticAgentCandidate[]=[];
      for(const id of ordered.slice(0,30)){
        const agent=await validate(id);
        if(agent)eligible.push({id,text:redactContext([agent.name,agent.metadata.description,agent.metadata.action,agent.body.slice(0,1000)].filter(value=>typeof value==='string').join('\n')).slice(0,2000)});
      }
      if(!eligible.length){attempts.push({strategy,outcome:'no_match'});continue;}
      let suggestion:SemanticAgentSuggestion|null;
      try{suggestion=await input.semantic.suggest(redactContext(`${input.title}\n${input.description}`).slice(0,4000),eligible);}catch{attempts.push({strategy,outcome:'unavailable'});continue;}
      if(suggestion&&eligible.some(item=>item.id===suggestion!.id)&&Number.isFinite(suggestion.score)&&suggestion.score>=-1&&suggestion.score<=1&&Number.isFinite(suggestion.margin)&&suggestion.margin>=0&&suggestion.margin<=2){
        const agent=await validate(suggestion.id);
        if(agent){attempts.push({strategy,outcome:'selected'});return selected(strategy,'semantic_candidate',agent,undefined,suggestion);}
      }
      attempts.push({strategy,outcome:suggestion?'rejected':'no_match'});continue;
    }
    const id=strategy==='default'?policy.defaultAgent:policy.fallbackAgent;
    const ids=id?[id]:strategy==='fallback'?ordered:[];
    for(const candidate of ids){
      const agent=await validate(candidate);
      if(agent){attempts.push({strategy,outcome:'selected'});return selected(strategy,strategy==='default'?'project_or_board_default':id?'configured_fallback':'eligible_catalog_fallback',agent);}
    }
    attempts.push({strategy,outcome:ids.length?'rejected':'no_match'});
  }
  return selected('unassigned',executor==='codex'?'no_authorized_agent':'deterministic_executor',null);
}

/** A recovery specialist must be a registered, action-compatible agent with
 * authority for the complete existing demand scope. The principal remains pinned. */
export async function authorizedRecoverySpecialist(project:Project,config:ExecutionConfig,id:string,document:(id:string)=>Promise<DocumentResource>):Promise<DocumentResource|null>{
  if(!identifier(id)||!project.resources.some(resource=>resource.kind==='agents'&&resource.id===id))return null;
  let agent:DocumentResource;
  try{agent=await document(id);}catch{return null;}
  const permissions=agent.metadata.permissions;
  if(agent.id!==id||agent.kind!=='agents'||!Array.isArray(permissions)||config.permissions.some(permission=>!permissions.includes(permission))||agent.metadata.executor!=='codex'||agent.metadata.action!==config.action)return null;
  return agent;
}

export function specialistRecoveryResolution(project:Project,boardId:string,agent:DocumentResource,previous:AgentHistory):AgentResolutionReceipt{
  return {schemaVersion:1,agentId:agent.id,strategy:'recovery_specialist',reason:'authorized_recovery_specialist',policyHash:hashContextValue(agentResolutionPolicy(project.config,boardId)),documentHash:agent.hash,sourceRunId:previous.runId,sourceCardRevision:previous.cardRevision,semanticScore:null,semanticMargin:null,attempts:[{strategy:'recovery_specialist',outcome:'selected'}]};
}
