import {createHash} from 'node:crypto';
import {cardContextsPrompt} from '../../application/card-context-material';
import type {CardContextReference} from '../../ports/card-context-reader';
import {questionGuidance} from '../../prompt-question';
import type {ExecutionResourceSecurity} from '../../ports/execution-resource-security';
import {contextJson,observedContextSource,relevantPluginSources} from '../../execution/context-runtime';
import {hashContextText,hashContextValue,type ContextManifestIdentity,type ContextSource,type ContextJson} from '../../execution/context-manifest';
import {compileContext,compilationMetadata,type ContextCompileBlock,type ContextCompilerPolicy} from '../../execution/context-compiler';
import type {ContextBridgeHostPolicy,PromptBridgePolicyReader} from '../../ports/execution-context-host';
import {knowledgeRetrievalMetadata,mergeKnowledgeSources} from '../../application/knowledge-retrieval';
import type {prepareProjectKnowledge} from '../../execution/knowledge-host';
import type {OperationalMemoryReader} from '../../ports/operational-memory';
import type {PluginCatalogPort} from '../../ports/plugin-registry';
import type {PromptChecklistRow,PromptConversationRow} from './card-prompt-material';

export type CardPromptContextMaterial={
  scope:ContextManifestIdentity;
  card:{title:string;description:string;card_revision:number};
  workspaceId:string|null;
  architecture:string;
  guidance:{executionGuidance:string;delegationGuidance:string;summaryInstruction:string;developmentGuidance:string};
  configured:{context:{write_scope?:string[]};permissions:string[]}|null;
  skillConfig:{skills:string[];agent:string|null}|null;
  skills:{text:string;sources:ContextSource[]}|null;
  projectInternal:boolean;
  linked:CardContextReference[];
  checklists:PromptChecklistRow[];
  conversation:PromptConversationRow[];
  images:{name:string;mimeType:string;data:Buffer}[];
  additional:string;
  previousQuestion:string|null;
  resuming:boolean;
  questionMode:boolean;
  model:string|null;
  effort:string|null;
  multipleAgents:boolean;
  projectChecks:string[][];
};

/** The host authorizes and loads material; the plugin owns its common source identities. */
export function cardPromptSources(material:CardPromptContextMaterial,registry:PluginCatalogPort,compilerEnabled:boolean,{redact}:Pick<ExecutionResourceSecurity,'redact'>):ContextSource[]{
  const {scope,card,workspaceId,architecture,guidance,configured,skillConfig,skills,projectInternal,linked,checklists,conversation,images,additional,previousQuestion}=material;
  const {title,description,card_revision,...controls}=card;
  const cardId=scope.cardId;
  if(linked.some(row=>row.workspace_id!==undefined&&row.workspace_id!==workspaceId))throw new Error('Contexto relacionado fora do workspace autorizado.');
  return [
    observedContextSource(scope,'host:architecture','host_policy',architecture,{origin:'host_architecture',trust:'host_policy',contentHash:hashContextText(architecture)}),
    observedContextSource(scope,'host:prompt-policy','host_policy',guidance,{trust:'host_policy'}),
    observedContextSource(scope,`card:${cardId}`,'demand',{title:redact(title),description:redact(description)},{origin:'card',resourceId:cardId,version:Number.isSafeInteger(card_revision)?String(card_revision):null,availability:Number.isSafeInteger(card_revision)?'available':'unverified',trust:'documental'}),
    observedContextSource(scope,'prompt:controls','configuration',{controls,skillConfig:skillConfig??null,scope:configured??null,projectInternal}),
    observedContextSource(scope,'prompt:checklists','checklists',contextJson(checklists)),
    observedContextSource(scope,'prompt:related-selection','card_selection',linked.map(row=>row.id)),
    ...linked.map(row=>observedContextSource(scope,`card:${row.id}`,'related_card',{title:redact(row.title),description:redact(row.description)},{origin:'linked_card',resourceId:row.id,version:Number.isSafeInteger(row.card_revision)?String(row.card_revision):null,availability:Number.isSafeInteger(row.card_revision)?'available':'unverified',trust:'documental'})),
    ...(skills?.sources??[]),
    observedContextSource(scope,'prompt:images','attachments',images.map(image=>({name:image.name,mimeType:image.mimeType,hash:createHash('sha256').update(image.data).digest('hex')}))),
    observedContextSource(scope,'prompt:conversation','conversation',contextJson(conversation),{trust:'historical'}),
    observedContextSource(scope,'prompt:turn','instruction',{additional,previousQuestion},{trust:'documental'}),
    ...(compilerEnabled&&previousQuestion?[observedContextSource(scope,'prompt:previous-question','previous_result',previousQuestion,{trust:'result'})]:[]),
    ...relevantPluginSources(scope,registry,['ai']),
  ];
}

export function cardPromptBlocks(material:CardPromptContextMaterial,{redactContext}:Pick<ExecutionResourceSecurity,'redactContext'>):ContextCompileBlock[]{
  const {scope,card,architecture,guidance,configured,skills,linked,checklists,conversation,images,additional,previousQuestion,resuming,questionMode,model,effort,multipleAgents,projectChecks}=material;
  const {title,description}=card;
  const blocks:ContextCompileBlock[]=[];
  const add=(id:string,section:ContextCompileBlock['section'],sourceIds:string[],text:string,required=true,priority:ContextCompileBlock['priority']='direct')=>{
    if(text)blocks.push({id,section,sourceIds,text:redactContext(text),required,priority,kind:'structured'});
  };
  add('host-architecture','rules',['host:architecture'],architecture);
  add('host-execution','operations',['host:prompt-policy'],`${guidance.executionGuidance}${guidance.delegationGuidance}${guidance.developmentGuidance}${guidance.summaryInstruction}`);
  add('task','task',[`card:${scope.cardId}`],JSON.stringify({title,description:description||title}));
  add('controls','technical',['prompt:controls'],JSON.stringify({executor:'codex',model,effort,multipleAgents,writeScope:configured?.context.write_scope??null,permissions:configured?.permissions??[],checks:projectChecks}));
  add('turn','task',['prompt:turn'],JSON.stringify({instruction:additional||'Continue a implementação e informe o próximo resultado.'}));
  if(previousQuestion)add('previous-question','history',['prompt:previous-question'],previousQuestion);
  add('question-continuity','operations',['prompt:turn'],questionMode?questionGuidance(resuming):'');
  const skillSources=(skills?.sources??[]).filter(source=>source.type!=='configuration'&&source.provenance?.selectionOnly!==true);
  if(skills?.text)add('skills','dependencies',skillSources.map(source=>source.id),skills.text);
  add('checklists','task',['prompt:checklists'],checklists.length?JSON.stringify({checklists,instruction:'Execute os itens pendentes do cartão, um por vez; valide antes de concluir e registre bloqueios. Itens concluídos são somente referência.'}):'');
  for(const row of linked)add(`related-${row.id}`,'dependencies',[`card:${row.id}`],cardContextsPrompt([row]),false,'related');
  conversation.forEach((row,index)=>add(`history-${index}`,'history',['prompt:conversation'],JSON.stringify(row),false,'historical'));
  add('images','dependencies',['prompt:images'],images.length?`${images.length} imagens anexadas são entregues separadamente. Seu custo de tokens não é conhecido; o orçamento limita apenas o texto controlado pelo Orbita.`:'');
  return blocks;
}

/** Compile the same authorized material for all hosts, with host-owned retrieval inputs. */
export async function compileCardPromptContext(input:{
  material:CardPromptContextMaterial;
  resourceSecurity:Pick<ExecutionResourceSecurity,'redactContext'>;
  sources:ContextSource[];
  compilerPolicy:ContextCompilerPolicy;
  readCompilerPolicy:()=>ContextCompilerPolicy|null;
  turn:number;
  bridgePolicy:ContextBridgeHostPolicy|null|undefined;
  readBridgePolicy:PromptBridgePolicyReader;
  retrieve:()=>Promise<Awaited<ReturnType<typeof prepareProjectKnowledge>>|null>;
  memory:()=>ReturnType<OperationalMemoryReader>;
  completeSources?:(sources:ContextSource[])=>Promise<ContextSource[]>;
}){
  const {material,sources,compilerPolicy,turn}=input;
  const activePolicy=input.readCompilerPolicy();
  if(!activePolicy||hashContextValue(activePolicy)!==hashContextValue(compilerPolicy))throw new Error('A política de compilação do host mudou; reconciliação necessária.');
  const blocks=cardPromptBlocks(material,input.resourceSecurity);
  const retrieval=await input.retrieve();
  if(retrieval){mergeKnowledgeSources(sources,retrieval.sources);blocks.push(...retrieval.blocks);}
  const memory=await input.memory();
  if(memory){sources.push(...memory.sources);blocks.push(...memory.blocks);}
  const completeSources=input.completeSources?await input.completeSources(sources):sources;
  const compilation=compileContext({identity:material.scope,turn,sources:completeSources,blocks,policy:compilerPolicy});
  if(compilation.status!=='ready')throw new Error('Compilação de contexto bloqueada: '+compilation.blockers.join('; '));
  const metadata=compilationMetadata(compilation);
  const knowledge=retrieval?{...retrieval.metadata,...knowledgeRetrievalMetadata(retrieval.result,compilation)}:undefined;
  const bridgePolicy=input.bridgePolicy===undefined?input.readBridgePolicy(metadata,knowledge):input.bridgePolicy;
  if(bridgePolicy&&hashContextValue(input.readBridgePolicy(metadata,knowledge,bridgePolicy))!==hashContextValue(bridgePolicy))throw new Error('A política do Bridge mudou durante a execução.');
  return {
    sources:completeSources,prompt:compilation.text,bridgePolicy,semanticSelection:retrieval?.result.semantic??null,
    configuration:{contextCompilation:metadata,...(memory?{operationalMemory:memory.metadata}:{}),...(knowledge?{knowledgeRetrieval:knowledge}:{})},
  };
}


/** A resumed answer may change only the turn-specific compilation decisions. */
export function sharedPromptCompilationMatches(previous:ContextJson|undefined,next:ContextJson|undefined){
  const shared=(value:ContextJson|undefined)=>{
    if(!value||typeof value!=='object'||Array.isArray(value)||!value.policy||!Array.isArray(value.decisions))return null;
    const decisions=value.decisions;
    if(decisions.some(decision=>!decision||typeof decision!=='object'||Array.isArray(decision)||typeof decision.blockId!=='string'))return null;
    return {policy:value.policy,decisions:decisions.filter(decision=>!['turn','question-continuity','previous-question'].includes((decision as {blockId:string}).blockId))};
  };
  const before=shared(previous),after=shared(next);
  return Boolean(before&&after&&hashContextValue(before)===hashContextValue(after));
}
