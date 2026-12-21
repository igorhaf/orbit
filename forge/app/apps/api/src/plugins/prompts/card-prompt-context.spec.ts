import * as resourceSecurity from '../../execution/security';
import {readPromptBridgePolicy} from '../../execution/context-bridge-host';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cardPromptSources,cardPromptBlocks,compileCardPromptContext,sharedPromptCompilationMatches,type CardPromptContextMaterial} from './card-prompt-context';
import {contextCompilerPolicyFromHost} from '../../execution/context-compiler-host';
import {compileContext,compilationMetadata} from '../../execution/context-compiler';
import {observedContextSource} from '../../execution/context-runtime';
import {PluginRegistry} from '../../execution/registries';

const material=():CardPromptContextMaterial=>({
  scope:{runtimeId:'dev',projectId:'project',workspaceId:'group',actorId:'actor',queue:'card_ai_runs',runId:'pending',cardId:'card',cardRevision:7,executor:'codex',executionType:'prompt'},
  workspaceId:'group',card:{title:'Demanda',description:'Implementar contrato',card_revision:7},architecture:'Política do host',
  guidance:{executionGuidance:'Execução. ',delegationGuidance:'Delegação. ',summaryInstruction:'Evidência.',developmentGuidance:'Desenvolvimento. '},
  configured:{context:{write_scope:['src']},permissions:['filesystem.read']},skillConfig:null,skills:null,projectInternal:true,
  linked:[{id:'related',title:'Relacionado',description:'Referência',url_token:'related',workspace_id:'group',card_revision:1}],
  checklists:[{checklist_title:'Verificar',item_text:'Validar',completed:false}],conversation:[{author_name:'Autor',body:'Histórico'}],
  images:[{name:'mock.png',mimeType:'image/png',data:Buffer.from('fixture')}],additional:'Próxima etapa',previousQuestion:'Pergunta anterior',resuming:true,questionMode:true,model:'model',effort:'high',multipleAgents:false,projectChecks:[],
});
const registry=()=>new PluginRegistry('dev');

test('card prompt keeps required current instruction, optional history and source correlation',()=>{
  const m=material();
  // Runtime card controls are observed without discarding host-specific properties.
  Object.assign(m.card,{ai_model:'model',workspace_id:'group'});
  const sources=cardPromptSources(m,registry(),true,resourceSecurity);
  const blocks=cardPromptBlocks(m,resourceSecurity);
  const ids=sources.map(source=>source.id);
  assert.ok(ids.includes('prompt:previous-question'));
  assert.ok(ids.includes('prompt:images'));
  const turn=blocks.find(block=>block.id==='turn')!;
  assert.equal(turn.required,true);
  assert.match(turn.text,/Próxima etapa/);
  assert.equal(blocks.find(block=>block.id==='history-0')?.required,false);
  assert.equal(blocks.find(block=>block.id==='related-related')?.required,false);
  for(const block of blocks)for(const id of block.sourceIds)assert.ok(ids.includes(id),id);
  assert.ok(!cardPromptSources(m,registry(),false,resourceSecurity).some(source=>source.id==='prompt:previous-question'));
  m.linked[0].workspace_id='other-group';
  assert.throws(()=>cardPromptSources(m,registry(),true,resourceSecurity),/fora do workspace/);
});

test('shared compiler returns the exact native compilation and rejects mismatched policy before retrieval',async t=>{
  const env={...process.env};
  t.after(()=>{process.env=env;});
  process.env={...env,ORBIT_CONTEXT_COMPILER_ENABLED:'1'};
  const compilerPolicy=contextCompilerPolicyFromHost()!;
  const m=material(), sources=cardPromptSources(m,registry(),true,resourceSecurity);
  // The fixture registry has no installed AI; the actual host separately checks capability.
  const authorized=sources.filter(source=>source.origin!=='plugin_registry');
  const expected=compileContext({identity:m.scope,turn:1,sources:authorized,blocks:cardPromptBlocks(m,resourceSecurity),policy:compilerPolicy});
  assert.equal(expected.status,'ready');
  let reads=0;
  const input={material:m,resourceSecurity,sources:authorized,compilerPolicy,readCompilerPolicy:contextCompilerPolicyFromHost,readBridgePolicy:readPromptBridgePolicy,turn:1,bridgePolicy:null,
    retrieve:async()=>{reads++;return null;},memory:async()=>null};
  const actual=await compileCardPromptContext(input);
  assert.equal(actual.prompt,expected.text);
  assert.deepEqual(actual.configuration.contextCompilation,compilationMetadata(expected));
  assert.equal(reads,1);
  await assert.rejects(()=>compileCardPromptContext({...input,compilerPolicy:{...compilerPolicy,budget:{...compilerPolicy.budget,maxEstimatedTokens:compilerPolicy.budget.maxEstimatedTokens+1}}}),/política de compilação/);
  assert.equal(reads,1);
});

test('observed card source and recovered references share the same scope',()=>{
  const m=material(), sources=cardPromptSources(m,registry(),true,resourceSecurity);
  const card=sources.find(source=>source.id==='card:card')!;
  assert.deepEqual(card.scope,{runtimeId:'dev',projectId:'project',workspaceId:'group',actorId:'actor'});
  assert.equal(card.version,'7');
  assert.equal(card.contentHash,observedContextSource(m.scope,'card:card','demand',{title:m.card.title,description:m.card.description}).contentHash);
});


test('shared resume decision accepts a changed answer but rejects changes to common required material',()=>{
  const previous={policy:{max:1000},decisions:[{blockId:'task',hash:'same'},{blockId:'turn',hash:'previous'}]};
  assert.equal(sharedPromptCompilationMatches(previous,{policy:previous.policy,decisions:[{blockId:'task',hash:'same'},{blockId:'turn',hash:'answer'},{blockId:'previous-question',hash:'new'}]}),true);
  assert.equal(sharedPromptCompilationMatches(previous,{...previous,decisions:[{blockId:'task',hash:'changed'}]}),false);
  assert.equal(sharedPromptCompilationMatches(previous,{...previous,policy:{max:999}}),false);
  assert.equal(sharedPromptCompilationMatches(previous,undefined),false);
  assert.equal(sharedPromptCompilationMatches(previous,{policy:previous.policy,decisions:[null]}),false);
});
