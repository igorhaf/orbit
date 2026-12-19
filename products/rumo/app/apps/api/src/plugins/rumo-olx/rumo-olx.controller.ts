import {Body,Controller,Delete,Get,HttpException,Inject,Optional,Param,Patch,Post,Query,Req,Res} from '@nestjs/common';
import type {Response} from 'express';
import {RequestRateLimiter,configuredRequestLimit} from '../../access/request-rate-limits';
import {AccessService,type AccessRequest} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {RumoOlxService} from './rumo-olx.service';
import {RumoOlxAiAssistance} from './ai-assistance';
import {RumoOlxBrowserSession} from './browser-session';
import {RumoOlxChatService} from './chat-service';
import {RumoOlxOperationLedger} from './operation-ledger';
import {RumoOlxApiConnection} from './api-connection';
@Controller('olx')
export class RumoOlxController{
 constructor(@Inject(RumoOlxService) private readonly service:RumoOlxService,@Inject(AccessService) private readonly access:AccessService,@Inject(PluginRegistry) private readonly plugins:PluginRegistry,@Inject(RumoOlxAiAssistance) private readonly ai:RumoOlxAiAssistance,@Inject(RumoOlxBrowserSession) private readonly session:RumoOlxBrowserSession,@Inject(RumoOlxChatService) private readonly chat:RumoOlxChatService,@Inject(RumoOlxOperationLedger) private readonly ledger:RumoOlxOperationLedger,@Optional()@Inject(RumoOlxApiConnection) private readonly apiConnection:RumoOlxApiConnection={} as RumoOlxApiConnection){}
 private async actor(req:AccessRequest,write=false){
  const user=req.orbitActor;if(!user)throw new HttpException('Autenticação necessária.',401);
  if(!this.plugins.isEnabled('rumo-olx'))throw new HttpException('Anúncios não disponível nesta instância.',409);
  if(this.access.isProfileSimulation(user))throw new HttpException('Anúncios indisponível em simulação.',403);
  if(!await this.access.pluginRequest(user,'rumo-olx',write?'write':'read',req.path))throw new HttpException('Acesso negado.',403);
  return user;
 }
 @Post('suggestions') async suggest(@Req() req:AccessRequest,@Body() body:unknown){const user=await this.actor(req,true);await this.access.require(user,'ai.write');if(!this.plugins.isEnabled('ai'))throw new HttpException('IA indisponível.',409);return this.ai.suggest(body,[],user)}
 @Post('products/:id/suggestions') async suggestProduct(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){const user=await this.actor(req,true);await this.access.require(user,'ai.write');if(!this.plugins.isEnabled('ai'))throw new HttpException('IA indisponível.',409);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['model','effort'].includes(key)))throw new HttpException('Dados inválidos.',400);const facts=await this.service.productAiFacts(user,id);const images=await this.service.productAiImages(user,id);const result=await this.ai.suggest({facts:JSON.stringify(facts),...(body as Record<string,unknown>)},images,user);return {...result,images_used:images.length}}
 @Get('session') async sessionStatus(@Req() req:AccessRequest){return this.session.status(await this.actor(req))}
 @Post('session/connect') async connectSession(@Req() req:AccessRequest){return this.session.connect(await this.actor(req,true))}
 @Post('session/complete') async completeSession(@Req() req:AccessRequest){return this.session.complete(await this.actor(req,true))}
 @Patch('session/settings') async sessionSettings(@Req() req:AccessRequest,@Body() body:unknown){return this.session.settings(await this.actor(req,true),body)}
 @Delete('session') async disconnectSession(@Req() req:AccessRequest){return this.session.disconnect(await this.actor(req,true))}
 @Get('api-connection') async apiConnectionStatus(@Req() req:AccessRequest){return this.apiConnection.status(await this.actor(req))}
 @Post('api-connection/connect') async connectApi(@Req() req:AccessRequest){return this.apiConnection.start(await this.actor(req,true))}
 @Post('api-connection/webhook') async connectWebhook(@Req() req:AccessRequest){return this.apiConnection.configureWebhook(await this.actor(req,true))}
 @Delete('api-connection') async disconnectApi(@Req() req:AccessRequest){return this.apiConnection.disconnect(await this.actor(req,true))}
 @Get('oauth/callback') async oauthCallback(@Query('code') code:string|undefined,@Query('state') state:string|undefined,@Query('error') error:string|undefined,@Res() response:Response){
  try{await this.apiConnection.callback(code,state,error);const origin=process.env.WEB_ORIGIN||'http://localhost:3000';const redirect=new URL('/olx',origin);redirect.searchParams.set('olx_api','connected');return response.redirect(303,redirect.toString())}
  catch{const origin=process.env.WEB_ORIGIN||'http://localhost:3000';const redirect=new URL('/olx',origin);redirect.searchParams.set('olx_api','error');return response.redirect(303,redirect.toString())}
 }
 @Get('chats') async chats(@Req() req:AccessRequest){return this.chat.conversations(await this.actor(req))}
 @Get('chats/:id/messages') async messages(@Req() req:AccessRequest,@Param('id') id:string){return this.chat.messages(await this.actor(req),id)}
 @Post('chats/:id/drafts') async draftMessage(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){return this.chat.draft(await this.actor(req,true),id,body)}
 @Post('chats/:id/suggestions') async suggestChatReply(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){const owner=await this.actor(req,true);await this.access.require(owner,'ai.write');if(!this.plugins.isEnabled('ai'))throw new HttpException('IA indisponível.',409);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['model','effort'].includes(key)))throw new HttpException('Dados inválidos.',400);const context=await this.chat.replyContext(owner,id);return this.ai.suggestReply({...context,...body},owner)}
 @Post('chats/:id/messages/:messageId/send') async sendChatMessage(@Req() req:AccessRequest,@Param('id') id:string,@Param('messageId') messageId:string,@Body() body:unknown){const owner=await this.actor(req,true);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>key!=='confirmed')||(body as {confirmed?:unknown}).confirmed!==true)throw new HttpException('Confirme o envio da mensagem.',400);return this.chat.sendDraft(owner,id,messageId)}
 @Post('chats/:id/messages/:messageId/reconcile') async reconcileChatMessage(@Req() req:AccessRequest,@Param('id') id:string,@Param('messageId') messageId:string,@Body() body:unknown){return this.chat.reconcileMessage(await this.actor(req,true),id,messageId,body)}
 @Post('chats/:id/read') async readChat(@Req() req:AccessRequest,@Param('id') id:string){return this.chat.markRead(await this.actor(req,true),id)}
 @Get('operations') async operations(@Req() req:AccessRequest){return this.ledger.list(await this.actor(req))}
 @Post('operations/:id/cancel') async cancelOperation(@Req() req:AccessRequest,@Param('id') id:string){return this.ledger.cancel(await this.actor(req,true),id)}
 @Post('operations/:id/retry') async retryOperation(@Req() req:AccessRequest,@Param('id') id:string){return this.ledger.retryIntervention(await this.actor(req,true),id)}
 @Post('operations/:id/reconcile') async reconcileOperation(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){return this.ledger.reconcile(await this.actor(req,true),id,body)}
 @Post('operations/:id/diagnostic') async diagnoseOperation(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){const owner=await this.actor(req,true);await this.access.require(owner,'ai.write');if(!this.plugins.isEnabled('ai'))throw new HttpException('IA indisponível.',409);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['model','effort'].includes(key)))throw new HttpException('Dados inválidos.',400);return this.ai.diagnoseOperation({operation:await this.ledger.diagnosticContext(owner,id),...(body as Record<string,unknown>)},owner)}
 @Post('listings/:id/operations') async enqueueOperation(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){
  const owner=await this.actor(req,true);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['request_id','kind','confirmed'].includes(key)))throw new HttpException('Solicitação inválida.',400);
  const input=body as {request_id?:unknown;kind?:unknown;confirmed?:unknown};if(typeof input.request_id!=='string'||!['publish','update','sync'].includes(String(input.kind))||input.confirmed!==true)throw new HttpException('Confirme a operação e informe sua chave de solicitação.',400);
  if(input.kind==='sync'){
   if(!await this.service.hasExternalListing(owner,id))throw new HttpException('Vincule primeiro um anúncio externo válido.',409);
   return this.ledger.enqueue(owner,id,input.request_id,'sync',true);
  }
  const state=await this.session.status(owner);if(state.state!=='valid')throw new HttpException('Conecte e valide a sessão OLX antes de enfileirar operações.',409);
  const readiness=await this.service.publicationReadiness(owner,id);if(!readiness.ready)throw new HttpException({message:'Anúncio incompleto para publicação.',missing:readiness.missing},409);
  if(input.kind==='update'&&!await this.service.hasExternalListing(owner,id))throw new HttpException('O anúncio ainda não possui vínculo externo para atualização.',409);
  return this.ledger.enqueue(owner,id,input.request_id,input.kind as 'publish'|'update',true);
 }
 @Get('overview') async overview(@Req() req:AccessRequest){return this.service.overview(await this.actor(req))}
 @Get('settings') async settings(@Req() req:AccessRequest){return this.service.syncSettings(await this.actor(req))}
 @Patch('settings') async updateSettings(@Req() req:AccessRequest,@Body() body:unknown){return this.service.updateSyncSettings(await this.actor(req,true),body)}
 @Get('products') async products(@Req() req:AccessRequest){return this.service.products(await this.actor(req))}
 @Post('products') async createProduct(@Req() req:AccessRequest,@Body() body:unknown){return this.service.createProduct(await this.actor(req,true),body)}
 @Patch('products/:id') async updateProduct(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){return this.service.updateProduct(await this.actor(req,true),id,body)}
 @Get('products/:id/price-observations') async priceObservations(@Req() req:AccessRequest,@Param('id') id:string){return this.service.priceObservations(await this.actor(req),id)}
 @Post('products/:id/price-observations') async addPriceObservation(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){return this.service.addPriceObservation(await this.actor(req,true),id,body)}
 @Delete('price-observations/:id') async deletePriceObservation(@Req() req:AccessRequest,@Param('id') id:string){return this.service.deletePriceObservation(await this.actor(req,true),id)}
 @Get('products/:id/images') async productImages(@Req() req:AccessRequest,@Param('id') id:string){return this.service.productImages(await this.actor(req),id)}
 @Post('products/:id/images') async addProductImage(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){return this.service.addProductImage(await this.actor(req,true),id,body)}
 @Get('images/:id') async image(@Req() req:AccessRequest,@Param('id') id:string){return this.service.image(await this.actor(req),id)}
 @Delete('images/:id') async deleteImage(@Req() req:AccessRequest,@Param('id') id:string){return this.service.deleteImage(await this.actor(req,true),id)}
 @Get('listings') async listings(@Req() req:AccessRequest){return this.service.listings(await this.actor(req))}
 @Post('listings') async createListing(@Req() req:AccessRequest,@Body() body:unknown){return this.service.createListing(await this.actor(req,true),body)}
 @Patch('listings/:id') async updateListing(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){return this.service.updateListing(await this.actor(req,true),id,body)}
 @Post('listings/:id/link') async linkExistingListing(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){return this.service.linkExistingListing(await this.actor(req,true),id,body)}
}

@Controller('olx')
export class RumoOlxWebhookController{
 constructor(@Inject(RumoOlxApiConnection) private readonly apiConnection:RumoOlxApiConnection,@Inject(RumoOlxChatService) private readonly chat:RumoOlxChatService,@Inject(PluginRegistry)private readonly plugins:PluginRegistry,@Inject(RequestRateLimiter)private readonly rateLimit:RequestRateLimiter){}
 @Post('inbound/:secret') async inbound(@Param('secret') secret:string,@Body() body:unknown,@Req() req:AccessRequest){if(!this.plugins.isEnabled('rumo-olx'))throw new HttpException('Webhook indisponível.',404);const origin=(req.ip||req.socket.remoteAddress||'unknown').replace(/^::ffff:/,'');const sourceIps=(process.env.RUMO_OLX_WEBHOOK_SOURCE_IPS||'54.162.151.93').split(',').map(value=>value.trim()).filter(Boolean);if(!sourceIps.includes(origin))throw new HttpException('Webhook inválido.',404);const limit=await this.rateLimit.consume('olx.webhook',[{kind:'origin',value:origin,limit:configuredRequestLimit('RUMO_OLX_WEBHOOK_RATE_LIMIT',120)}],60_000);if(!limit.allowed)throw new HttpException('Webhook temporariamente limitado.',429);const owner=await this.apiConnection.verifyWebhookSecret(secret);if(!owner)throw new HttpException('Webhook inválido.',404);return this.chat.ingest(owner.owner_id,body)}
}
