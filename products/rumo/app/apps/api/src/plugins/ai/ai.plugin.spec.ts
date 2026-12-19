import {AI_TEXT, AI_UNTRUSTED_TEXT, type TextAssistance, type UntrustedTextAssistance} from '../ai-port';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {PluginActionContext} from '../contract';
import type {CodexAiService} from './codex-provider';
import {AiPluginModule,aiPluginDefinition} from './ai.plugin';
import {MODEL_CATALOG} from '../../execution/model-router';
import {CodexAiService as CodexAiProvider} from './codex-provider';

test('AI plugin action forwards actor and card context for activity attribution',async()=>{
 let received:unknown[]=[];
 const provider={complete:async(...args:Parameters<CodexAiService['complete']>)=>{received=args;return 'resposta'}} as Pick<CodexAiService,'complete'>;
 const action=aiPluginDefinition(provider).actions?.find(item=>item.id==='complete');
 if(!action?.execute)throw new Error('AI completion action is not registered.');
 const context:PluginActionContext={userId:'actor-1',projectId:'project-1',cardId:'card-1'};
 const result=await action.execute({instruction:'resuma',model:'luna',effort:'high'},context);
 assert.deepEqual(result,{type:'text',value:'resposta'});
 assert.deepEqual(received,['resuma','luna','high',{actorId:'actor-1',kind:'plugin',title:'Ação de plugin com IA',projectId:'project-1',cardId:'card-1'}]);
});


test('the AI module binds its model catalog through the provider-independent port',()=>{
 const providers=Reflect.getMetadata('providers',AiPluginModule) as {provide?:unknown;useExisting?:unknown}[];
 assert.ok(providers.some(provider=>provider.provide===MODEL_CATALOG&&provider.useExisting===CodexAiProvider));
 assert.ok((Reflect.getMetadata('exports',AiPluginModule) as unknown[]).includes(MODEL_CATALOG));
});

test('text ports retain the provider context and isolate document processing from execution', async () => {
  const calls:unknown[][] = [];
  const provider = {
    enabled:true,
    async models(){return [];},
    isAvailable(){return this.enabled;},
    async complete(...args:Parameters<TextAssistance['complete']>){
      args[4]?.('partial');
      return 'answer';
    },
    async completeUntrustedText(...args:Parameters<UntrustedTextAssistance['completeUntrustedText']>){
      calls.push(args);
      return 'draft';
    },
    execute(){assert.fail('text consumers cannot execute project code');},
  };
  const providers = Reflect.getMetadata('providers',AiPluginModule);
  const exported = Reflect.getMetadata('exports',AiPluginModule);
  const resolve = (token:symbol) => {
    const binding = providers.find((candidate:{provide?:symbol}) => candidate.provide === token);
    assert.ok(exported.includes(token));
    assert.deepEqual(binding.inject,[CodexAiProvider]);
    return binding.useFactory(provider);
  };
  const text:TextAssistance = resolve(AI_TEXT);
  const documents:UntrustedTextAssistance = resolve(AI_UNTRUSTED_TEXT);
  assert.deepEqual(Object.keys(text).sort(), ['complete','models']);
  assert.deepEqual(Object.keys(documents).sort(), ['completeUntrustedText','isAvailable','models']);
  const deltas:string[] = [];
  assert.equal(await text.complete('request','model','low',undefined,chunk=>deltas.push(chunk)), 'answer');
  assert.deepEqual(deltas,['partial']);
  provider.enabled = false;
  assert.equal(documents.isAvailable(),false);
  const activity = {actorId:'user',kind:'plugin' as const,title:'documents',sensitiveContent:true};
  const images = [{name:'fixture.png',mimeType:'image/png',data:Buffer.from('fixture')}];
  assert.equal(await documents.completeUntrustedText('draft','model','low',activity,images,'product-document'),'draft');
  assert.deepEqual(calls,[['draft','model','low',activity,images,'product-document']]);
});
