import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {PluginActionContext} from '../contract';
import type {CodexAiService} from './codex-provider';
import {aiPluginDefinition} from './ai.plugin';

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
