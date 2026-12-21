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

test('host observer is visible to the AI module and distinguishes local and OpenAI embedding transports',async t=>{
 const {Global,Module}=await import('@nestjs/common');
 const {NestFactory}=await import('@nestjs/core');
 const {OrbitEmbeddingsService,localEmbeddingModel,defaultEmbeddingModel}=await import('./embeddings');
 const {INTEGRATION_OBSERVER}=await import('../integration-observation');
 const observations:import('../integration-observation').IntegrationObservation[]=[];
 class FixtureHost {}
 Global()(FixtureHost);
 Module({imports:[AiPluginModule],providers:[{provide:INTEGRATION_OBSERVER,useValue:(event:import('../integration-observation').IntegrationObservation)=>observations.push(event)}],exports:[INTEGRATION_OBSERVER]})(FixtureHost);
 const keys=['ORBIT_AI_EMBEDDINGS_ENABLED','ORBIT_EMBEDDINGS_PROVIDER','ORBIT_LOCAL_EMBEDDINGS_ORIGIN','ORBIT_LOCAL_EMBEDDINGS_TOKEN','ORBIT_OPENAI_EMBEDDINGS_API_KEY'] as const;
 const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 t.after(()=>{for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}});
 process.env.ORBIT_AI_EMBEDDINGS_ENABLED='true';process.env.ORBIT_EMBEDDINGS_PROVIDER='local';process.env.ORBIT_LOCAL_EMBEDDINGS_ORIGIN='http://127.0.0.1:12345';process.env.ORBIT_LOCAL_EMBEDDINGS_TOKEN='synthetic-local-token-32-characters';process.env.ORBIT_OPENAI_EMBEDDINGS_API_KEY='synthetic-openai-token';
 const fetch=t.mock.method(globalThis,'fetch',async(_url:unknown,init:RequestInit)=>{
   const body=JSON.parse(String(init.body));const model=body.model===localEmbeddingModel.id?localEmbeddingModel:defaultEmbeddingModel;
   return Response.json({data:body.input.map((_text:string,index:number)=>({index,embedding:Array(model.dimensions).fill(1)}))});
 });
 const app=await NestFactory.createApplicationContext(FixtureHost,{logger:false,abortOnError:false});
 try{
   const embeddings=app.get(OrbitEmbeddingsService);
   const local=await embeddings.embed(['private fixture'],'query');assert.equal(local[0].length,localEmbeddingModel.dimensions);
   process.env.ORBIT_EMBEDDINGS_PROVIDER='openai';const remote=await embeddings.embed(['private fixture']);assert.equal(remote[0].length,defaultEmbeddingModel.dimensions);
   assert.equal(fetch.mock.callCount(),2);
   assert.deepEqual(observations.map(o=>[o.component,o.statusCode,o.failed]),[['embedding_local',200,false],['embedding_openai',200,false]]);
   assert(observations.every(o=>Number(o.requestBytes)>0&&Number(o.responseBytes)>0));
   assert.doesNotMatch(JSON.stringify(observations),/private fixture|synthetic-local-token|synthetic-openai-token|127\.0\.0\.1/);
 }finally{await app.close();}
});

test('card assistance records every checklist suggestion in one history transaction and retains only novel items',async()=>{
 const {AiCardAssistanceUseCases}=await import('../../application/ai-card-assistance');
 const history=[{text:'Revisar documentação inicial'}],batches:string[][]=[];
 const items=['Revisar documentação inicial','Publicar relatório final','Publicar relatório final','Atualizar cadastro financeiro'];
 let transactions=0;
 const store={isVaultCard:async()=>false,card:async()=>({title:'Fixture',description:''}),comments:async()=>[],withChecklistHistory:async(operationCard:string,operation:(tx:{known:()=>Promise<{text:string}[]>;append:(entries:{text:string;normalized:string}[])=>Promise<void>})=>Promise<unknown>)=>{
   assert.equal(operationCard,'card');transactions++;
   return operation({known:async()=>history,append:async entries=>{batches.push(entries.map(entry=>entry.text));for(const entry of entries)history.push({text:entry.text});}});
 }};
 const host={cardBoard:async()=> 'board',record:async()=>{},settingsForCard:async()=>({model:'fixture',effort:'high'}),skillInstructionsForCard:async()=>'',contextPrompt:async()=>''};
 let output=JSON.stringify(items);
 const assistance=new AiCardAssistanceUseCases(store as never,host as never,{complete:async()=>output},message=>{throw Error(message);});
 assert.deepEqual((await assistance.aiCard('card','user',{action:'checklist'})).items,['Publicar relatório final','Atualizar cadastro financeiro']);
 assert.deepEqual(batches,[items]);
 assert.deepEqual((await assistance.aiCard('card','user',{action:'checklist'})).items,[]);
 assert.deepEqual(batches,[items,items]);
 output='[]';assert.deepEqual((await assistance.aiCard('card','user',{action:'checklist'})).items,[]);
 output=JSON.stringify(items);assert.deepEqual((await assistance.aiCard('card','user',{action:'action_items'})).items,items);
 assert.equal(transactions,2);
});
