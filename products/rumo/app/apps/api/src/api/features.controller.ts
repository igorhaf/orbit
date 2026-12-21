import {Body,Controller,Delete,Get,HttpException,Inject,Optional,Param,Patch,Post,Put,Query,Req,Res} from '@nestjs/common';
import type {Request,Response} from 'express';
import type {AccessRequest} from '../access/access';
import {configuredRequestLimit,RequestRateLimiter} from '../access/request-rate-limits';
import {PluginNotifications} from '../plugins/notifications';
import {FeaturesService,featureBad as bad} from '../adapters/features';

@Controller()
export class FeaturesController {
  constructor(@Inject(FeaturesService) private features: FeaturesService,@Inject(RequestRateLimiter) private requestLimits:RequestRateLimiter,
    @Optional() @Inject(PluginNotifications) private pluginNotifications?: PluginNotifications) {}
  private notificationDelivery() { return this.pluginNotifications || bad('Notificações push indisponíveis.',503); }
  private accountHistoryUser(req:Request) { const user=this.features.user(req),actor=(req as AccessRequest).orbitActor;if(actor&&actor!==user)bad('O histórico da conta está disponível somente ao titular.',403);return user; }
  private async limitSearch(operation:string,req:Request,response:Response,user:string){
    const origin=req.ip||req.socket.remoteAddress||'unknown';
    const result=await this.requestLimits.consume(operation,[{kind:'identity',value:user,limit:configuredRequestLimit('ORBIT_RATE_LIMIT_SEARCH_IDENTITY',60)},{kind:'origin',value:origin,limit:configuredRequestLimit('ORBIT_RATE_LIMIT_SEARCH_ORIGIN',300)}],60_000);
    if(!result.allowed){response.setHeader('Retry-After',String(result.retryAfterSeconds));response.setHeader('Cache-Control','no-store');throw new HttpException('Limite de consultas atingido. Tente novamente em instantes.',429)}
  }
  @Get('account') account(@Req() req: Request) { return this.features.account(this.features.user(req)); }
  @Get('account/login-history') loginHistory(@Req() req:Request) { return this.features.loginHistory(this.accountHistoryUser(req)); }
  @Get('account/security-activity') securityActivity(@Req() req:Request) { return this.features.securityActivity(this.accountHistoryUser(req)); }
  @Patch('account') updateAccount(@Req() req: Request,@Body() body: Record<string, unknown>) { return this.features.updateProfile(this.features.user(req),body); }
  @Patch('account/preferences') preferences(@Req() req: Request,@Body() body: Record<string, unknown>) { return this.features.updatePreferences(this.features.user(req),body); }
  @Get('account/activity') activity(@Req() req: Request) { return this.features.activities(this.features.user(req),60); }
  @Get('account/credential-constants') constants(@Req()req:Request){return this.features.credentialConstants(this.features.user(req))}
  @Get('account/cards') cards(@Req() req: Request) { return this.features.assignedCards(this.features.user(req)); }
  @Get('inbox/cards') inboxCards(@Req() req:Request){return this.features.assignedCards(this.features.user(req))}
  @Post('inbox/cards') assignInbox(@Req() req:Request,@Body() body:Record<string,unknown>){return this.features.assignToInbox(this.features.user(req),body)}
  @Get('home') home(@Req() req: Request) { return this.features.home(this.features.user(req)); }
  @Get('trash/summary') trashSummary(@Req() req: Request) { return this.features.trashSummary(this.features.user(req)); }
  @Patch('favorites/reorder') favorites(@Req() req: Request,@Body() body: {ids: string[]}) { return this.features.reorderFavorites(this.features.user(req),body.ids); }
  @Post('cards/:id/assignee/toggle') toggleAssignee(@Req() req: Request,@Param('id') id: string) { return this.features.toggleAssignee(id,this.features.user(req)); }
  @Post('cards/:id/assignees/:userId/toggle') toggleCardMember(@Req() req: Request,@Param('id') id: string,@Param('userId') userId: string) { return this.features.toggleCardMember(id,this.features.user(req),userId); }
  @Get('cards/:id/watches') watches(@Req() req:Request,@Param('id') id:string){return this.features.watches(id,this.features.user(req));}
  @Post('cards/:id/watch/toggle') watchCard(@Req() req:Request,@Param('id') id:string){return this.features.toggleWatch('card',id,this.features.user(req));}
  @Post('lists/:id/watch/toggle') watchList(@Req() req:Request,@Param('id') id:string){return this.features.toggleWatch('list',id,this.features.user(req));}
  @Post('boards/:id/watch/toggle') watchBoard(@Req() req:Request,@Param('id') id:string){return this.features.toggleWatch('board',id,this.features.user(req));}
  @Get('search') async search(@Req() req: Request,@Res({passthrough:true}) response:Response,@Query('q') q='') { const user=this.features.user(req);await this.limitSearch('query.search',req,response,user);return this.features.search(user,q); }
  @Get('search/advanced') async advancedSearch(@Req() req:Request,@Res({passthrough:true}) response:Response,@Query() query:Record<string,string>){const user=this.features.user(req);await this.limitSearch('query.search-advanced',req,response,user);return this.features.advancedSearch(user,query);}
  @Get('saved-searches') savedSearches(@Req() req:Request){return this.features.savedSearches(this.features.user(req));}
  @Post('saved-searches') saveSearch(@Req() req:Request,@Body() body:Record<string,unknown>){return this.features.saveSearch(this.features.user(req),body);}
  @Delete('saved-searches/:id') deleteSavedSearch(@Req() req:Request,@Param('id') id:string){return this.features.deleteSavedSearch(this.features.user(req),id);}
  @Get('planner') planner(@Req() req:Request,@Query('board_id') boardId?:string){return this.features.planner(this.features.user(req),boardId);}
  @Post('planner/cards') createScheduledCard(@Req() req:Request,@Body() body:Record<string,unknown>){return this.features.createScheduledCard(this.features.user(req),body);}
  @Get('notifications') notifications(@Req() req: Request) { return this.features.notifications(this.features.user(req)); }
  @Get('notifications/push/config') pushConfig(@Req() req: Request) { return this.notificationDelivery().pushConfig(this.features.user(req)); }
  @Put('notifications/push/subscription') subscribePush(@Req() req:Request,@Body() body:unknown){return this.notificationDelivery().subscribePush(this.features.user(req),body);}
  @Delete('notifications/push/subscription') unsubscribePush(@Req() req:Request,@Body() body:unknown){const endpoint=body&&typeof body==='object'&&!Array.isArray(body)?(body as {endpoint?:unknown}).endpoint:undefined;return this.notificationDelivery().unsubscribePush(this.features.user(req),endpoint);}
  @Patch('cards/:id/prompt-notifications/read') readCardPromptNotifications(@Req() req:Request,@Param('id') id:string){return this.features.markCardPromptNotificationsRead(this.features.user(req),id);}
  @Patch('notifications/read-all') readAll(@Req() req: Request) { return this.features.markAllNotifications(this.features.user(req)); }
  @Delete('notifications') clearAll(@Req() req: Request) { return this.features.clearAllNotifications(this.features.user(req)); }
  @Patch('notifications/:id/read') read(@Req() req: Request,@Param('id') id: string) { return this.features.markNotification(this.features.user(req),id); }
}
