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
