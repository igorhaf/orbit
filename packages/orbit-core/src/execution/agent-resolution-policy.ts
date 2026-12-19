import {identifier,isId} from '../domain/identifiers';
import {permissions} from './types';

export const agentResolutionStrategies=['manual','deterministic','previous','default','semantic','fallback'] as const;
export type AgentResolutionStrategy=typeof agentResolutionStrategies[number];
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
export type AgentKnowledgeSelector={reference:string;terms:string[]};
export type AgentResolutionRule={agent:string;executor?:string;action?:string;permissions?:string[];keywords?:string[];knowledge?:AgentKnowledgeSelector};
export type AgentResolutionPolicy={
  order:AgentResolutionStrategy[];
  rules:AgentResolutionRule[];
  defaultAgent:string|null;
  fallbackAgent:string|null;
  semantic:boolean;
};

type PolicyOverride=Partial<AgentResolutionPolicy>;
function object(value:unknown,label:string):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error(`${label} inválido.`);
  return value as Record<string,unknown>;
}
function keys(value:Record<string,unknown>,allowed:readonly string[],label:string){
  if(Object.keys(value).some(key=>!allowed.includes(key)))throw new Error(`${label} contém um campo desconhecido.`);
}
function agentId(value:unknown,label:string):string|null{
  if(value===null)return null;
  if(!identifier(value))throw new Error(`${label} inválido.`);
  return value;
}
function parseOrder(value:unknown):AgentResolutionStrategy[]{
  if(!Array.isArray(value)||value.length>agentResolutionStrategies.length||!value.length||value.some(item=>!agentResolutionStrategies.includes(item))||new Set(value).size!==value.length)throw new Error('Ordem de resolução de agentes inválida.');
  const order=value as AgentResolutionStrategy[];
  if(order.includes('manual')&&order[0]!=='manual')throw new Error('A escolha manual autorizada deve preceder as estratégias automáticas.');
  return order[0]==='manual'?[...order]:['manual',...order];
}
function parseRules(value:unknown):AgentResolutionRule[]{
  if(!Array.isArray(value)||value.length>30)throw new Error('Regras de resolução de agentes inválidas.');
  return value.map((item,index)=>{
    const rule=object(item,`Regra ${index+1}`);
    keys(rule,['agent','executor','action','permissions','keywords','knowledge'],`Regra ${index+1}`);
    const agent=agentId(rule.agent,'Agente da regra');
    if(!agent)throw new Error('A regra exige um agente.');
    const result:AgentResolutionRule={agent};
    for(const field of ['executor','action'] as const)if(rule[field]!==undefined){
      if(!identifier(rule[field]))throw new Error(`Seletor ${field} inválido.`);
      result[field]=rule[field];
    }
    if(rule.permissions!==undefined){
      if(!Array.isArray(rule.permissions)||rule.permissions.length>30||!rule.permissions.length||rule.permissions.some(value=>!permissions.includes(value)))throw new Error('Permissões de regra inválidas.');
      result.permissions=[...new Set(rule.permissions as string[])];
    }
    if(rule.keywords!==undefined){
      if(!Array.isArray(rule.keywords)||rule.keywords.length>20||!rule.keywords.length||rule.keywords.some(value=>typeof value!=='string'||!value.trim()||value.length>80))throw new Error('Palavras-chave de regra inválidas.');
      result.keywords=[...new Set((rule.keywords as string[]).map(value=>value.trim()))];
    }
    if(!result.executor&&!result.action&&!result.permissions&&!result.keywords)throw new Error('A regra exige pelo menos um seletor.');
    if(rule.knowledge!==undefined){
      const knowledge=object(rule.knowledge,'Seletor de conhecimento da regra');
      keys(knowledge,['reference','terms'],'Seletor de conhecimento da regra');
      if(typeof knowledge.reference!=='string'||!(/^[a-z0-9][a-z0-9_-]{0,79}\/[a-z0-9][a-z0-9_-]{0,79}$/).test(knowledge.reference)||!Array.isArray(knowledge.terms)||!knowledge.terms.length||knowledge.terms.length>20||knowledge.terms.some(term=>typeof term!=='string'||term.trim().length<2||term.length>80))throw new Error('Conhecimento da regra inválido.');
      result.knowledge={reference:knowledge.reference,terms:[...new Set((knowledge.terms as string[]).map(term=>term.trim()))]};
    }
    return result;
  });
}
function parseOverride(value:unknown,allowBoards=false):PolicyOverride{
  const input=object(value,'Política de resolução de agentes');
  keys(input,['order','rules','default_agent','fallback_agent','semantic',...(allowBoards?['boards']:[])],'Política de resolução de agentes');
  const result:PolicyOverride={};
  if(input.order!==undefined)result.order=parseOrder(input.order);
  if(input.rules!==undefined)result.rules=parseRules(input.rules);
  if(input.default_agent!==undefined)result.defaultAgent=agentId(input.default_agent,'Agente padrão');
  if(input.fallback_agent!==undefined)result.fallbackAgent=agentId(input.fallback_agent,'Agente de fallback');
  if(input.semantic!==undefined){if(typeof input.semantic!=='boolean')throw new Error('Sugestão semântica inválida.');result.semantic=input.semantic;}
  return result;
}

/** Project-owned policy; board UUID overrides affect only that board in this project. */
export function agentResolutionPolicy(config:Record<string,unknown>,boardId?:string):AgentResolutionPolicy{
  const configuredExecution=config.execution&&typeof config.execution==='object'&&!Array.isArray(config.execution)?config.execution as Record<string,unknown>:{};
  const defaults:AgentResolutionPolicy={order:[...agentResolutionStrategies],rules:[],defaultAgent:identifier(configuredExecution.agent)?configuredExecution.agent:null,fallbackAgent:null,semantic:false};
  if(config.agent_resolution===undefined)return defaults;
  const raw=object(config.agent_resolution,'Política de resolução de agentes');
  const policy={...defaults,...parseOverride(raw,true)};
  if(raw.boards===undefined)return policy;
  const boards=object(raw.boards,'Políticas de quadro');
  if(Object.keys(boards).length>200)throw new Error('Limite de políticas de quadro excedido.');
  let selected:PolicyOverride={};
  for(const [id,value] of Object.entries(boards)){
    if(!isId(id))throw new Error('Identificador de quadro da política inválido.');
    const override=parseOverride(value);
    if(id===boardId)selected=override;
  }
  return {...policy,...selected};
}
