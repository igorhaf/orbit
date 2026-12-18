import type {AssistantPluginDefinition} from '../rumo-assistant.contract';

/** Metadata only: external-project-spider is a capability parent, not a mounted browser. */
export const rumoOlxPlugin:AssistantPluginDefinition={
 id:'rumo-olx',name:'Anúncios OLX',version:'1.0.0',scope:'account',
 parentPlugin:'external-project-spider',dependencies:['external-project-spider','rumo-marketplace-cards'],
 description:'Cadastro privado de produtos e rascunhos de anúncios no Rumo.',
 contributions:{navigation:[{id:'rumo-olx',label:'Anúncios',href:'/olx',permission:'plugin.rumo-olx.read',group:{id:'marketplace',label:'Anúncios',order:70}}]},
 handlesRoute:path=>/^\/olx(?:\/|$)/.test(path),
 routePermission:(_path,method)=>`plugin.rumo-olx.${['GET','HEAD'].includes(method)?'read':'write'}`,
 capabilities:[{id:'read',name:'Consultar anúncios',permissions:['plugin.rumo-olx.read']},{id:'write',name:'Editar anúncios',permissions:['plugin.rumo-olx.write']}],
 assistantTools:[
  {id:'pending-contacts',name:'Contatos pendentes da OLX',domain:'olx',description:'Consulta conversas locais sincronizadas com mensagens recebidas não lidas e operações OLX pendentes.',keywords:['olx','contato','contatos','conversa','conversas','mensagem','mensagens','interessado','interessados','negociação','negociações','negociacao','negociacoes','não lida','nao lida','pendente','pendentes'],permissions:['plugin.rumo-olx.read'],readOnly:true,inputSchema:{type:'object',properties:{question:{type:'string',minLength:1,maxLength:4000}},required:['question'],additionalProperties:false},outputSchema:{type:'object'},maxOutputBytes:16000,async execute(_input,context){
   const chat=context.services?.rumoOlxChat as {assistantPendingContacts(owner:string):Promise<Array<{id:string;listing_id:string|null;counterpart:string|null;updated_at:string;unread:number;latest_unread_message:string|null;latest_unread_at:string|null}>>}|undefined;
   const listings=context.services?.rumoOlx as {listings(owner:string):Promise<Array<{id:string;title:string;external_state:string;sync_state:string}>>}|undefined;
   const ledger=context.services?.rumoOlxLedger as {list(owner:string):Promise<Array<{id:string;listing_id:string;state:string;kind:string;created_at:string}>>}|undefined;
   if(!chat||!listings||!ledger||!context.userId)throw new Error('Consulta OLX indisponível.');
   const [conversations,ads,operations]=await Promise.all([chat.assistantPendingContacts(context.userId),listings.listings(context.userId),ledger.list(context.userId)]);
   const adById=new Map(ads.map(ad=>[ad.id,ad.title]));
   return {source:'dados sincronizados e operações locais do Rumo',unread_conversations:conversations.map(item=>({counterpart:item.counterpart,listing:adById.get(item.listing_id||'')||null,unread:Number(item.unread),latest_message_excerpt:item.latest_unread_message,latest_message_at:item.latest_unread_at,updated_at:item.updated_at})),pending_operations:operations.filter(item=>['queued','running','awaiting_confirmation','intervention','inconclusive'].includes(item.state)).slice(0,30).map(item=>({kind:item.kind,state:item.state,listing:adById.get(item.listing_id)||null,created_at:item.created_at}))};
  }},
  {id:'listing-status',name:'Estados dos anúncios OLX',domain:'olx',description:'Consulta estados locais dos anúncios cadastrados no Rumo; não sincroniza nem altera dados externos.',keywords:['anúncio','anúncios','anuncio','anuncios','publicado','publicados','rascunho','rascunhos','estado','estados','status','publicação','publicacao','olx'],permissions:['plugin.rumo-olx.read'],readOnly:true,inputSchema:{type:'object',properties:{question:{type:'string',minLength:1,maxLength:4000}},required:['question'],additionalProperties:false},outputSchema:{type:'array'},maxOutputBytes:16000,async execute(_input,context){
   const service=context.services?.rumoOlx as {listings(owner:string):Promise<Array<{title:string;local_state:string;external_state:string;sync_state:string;last_sync:string|null;external_url:string|null}>>}|undefined;
   if(!service||!context.userId)throw new Error('Consulta de anúncios indisponível.');
   return (await service.listings(context.userId)).slice(0,50).map(item=>({title:item.title,local_state:item.local_state,external_state:item.external_state,sync_state:item.sync_state,last_sync:item.last_sync,linked:Boolean(item.external_url)}));
  }},
 ],
};
