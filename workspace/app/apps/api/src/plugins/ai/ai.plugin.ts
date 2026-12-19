import {AI_TEXT, AI_UNTRUSTED_TEXT, type TextAssistance, type UntrustedTextAssistance} from '../ai-port';
import { Global, Module } from '@nestjs/common';
import { CodexAiService } from './codex-provider';
import { OrbitEmbeddingsService } from './embeddings';
import {OrbitAgentSemanticSuggester} from './agent-suggestion';
import {AGENT_SEMANTIC_SUGGESTER} from '../../execution/agent-resolution';
import {MODEL_CATALOG} from '../../execution/model-router';
import { OrbitKnowledgeRetrievalService } from './knowledge-retrieval';
import { isAiRoute } from './routes';
import type { PluginDefinition } from '../contract';
const ownsAiRoute=(path:string)=>isAiRoute(path);
export const aiPlugin:PluginDefinition={id:'ai',name:'Inteligência artificial',version:'1.0.0',description:'Assistência de texto, diálogo, busca semântica e execução com provedores de IA.',handlesRoute:ownsAiRoute,routePermission:(path,method)=>`${/^\/codex\/queues?(?:\/|$)/.test(path)?'queues':'ai'}.${['GET','HEAD'].includes(method)?'read':'write'}`,configuration:[{key:'CODEX_BIN',label:'Executável Codex',secret:false},{key:'CODEX_AI_TIMEOUT_MS',label:'Tempo limite de IA (ms)',secret:false},{key:'ORBIT_AI_EMBEDDINGS_ENABLED',label:'Ativar busca semântica com embeddings',secret:false},{key:'ORBIT_OPENAI_EMBEDDINGS_API_KEY',label:'Chave da API de embeddings',secret:true}],capabilities:[{id:'ai.settings',name:'Configurações e filas de IA',permissions:['ai.read','queues.read','queues.write']},{id:'ai.assistance',name:'Assistência de IA',permissions:['ai.write']}],contributions:{cardLayouts:[{id:'ai.assistant',name:'Assistente de IA',slots:['ai.controls','ai.comments','ai.prompt','ai.execution']} ]}};
// Only publish the operations allowed by each port. The provider owns the queue and activity sink.
const textProvider = {
  provide: AI_TEXT,
  inject: [CodexAiService],
  useFactory: (provider: TextAssistance): TextAssistance => ({
    models: () => provider.models(),
    complete: (...args) => provider.complete(...args),
  }),
};
const untrustedTextProvider = {
  provide: AI_UNTRUSTED_TEXT,
  inject: [CodexAiService],
  useFactory: (provider: UntrustedTextAssistance): UntrustedTextAssistance => ({
    models: () => provider.models(),
    isAvailable: () => provider.isAvailable(),
    completeUntrustedText: (...args) => provider.completeUntrustedText(...args),
  }),
};

@Global()
@Module({
  providers: [
    CodexAiService, OrbitEmbeddingsService, OrbitAgentSemanticSuggester,
    {provide:AGENT_SEMANTIC_SUGGESTER, useExisting:OrbitAgentSemanticSuggester},
    {provide:MODEL_CATALOG, useExisting:CodexAiService},
    textProvider, untrustedTextProvider,
  ],
  exports: [CodexAiService, OrbitEmbeddingsService, AGENT_SEMANTIC_SUGGESTER, MODEL_CATALOG, AI_TEXT, AI_UNTRUSTED_TEXT],
})
export class AiPluginModule {}

// Retrieval remains a plain service so host plugins pass their authorized
// candidates explicitly; it never queries or authorizes host-owned content.
export { OrbitKnowledgeRetrievalService };

export function aiPluginDefinition(provider:Pick<TextAssistance,'complete'>):PluginDefinition{
 return {...aiPlugin,actions:[{id:'complete',name:'Gerar resposta de IA',permissions:['ai.write'],requiredCapabilities:['ai.assistance'],inputSchema:{type:'object',properties:{instruction:{type:'string',minLength:1,maxLength:20000},model:{type:'string'},effort:{type:'string',enum:['low','medium','high','xhigh']}},required:['instruction'],additionalProperties:false},async execute(input,context){return {type:'text',value:await provider.complete(String(input.instruction),input.model as string|undefined,input.effort as string|undefined,context.userId?{actorId:context.userId,kind:'plugin',title:'Ação de plugin com IA',projectId:context.projectId,cardId:context.cardId}:undefined)}}}]};
}
