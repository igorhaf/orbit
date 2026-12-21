import {favoriteOrder,featureId,featurePreferences,featureProfile,inboxCardIds,scheduledCardInput,securityActivityLabels,validateVaultCategoryOrder,vaultCategoryOrder} from '../domain/features-policy';
import type {FeatureAuthority,FeatureEvents,FeatureIntegrations,FeatureReject,FeatureStore,FeatureWatchScope} from '../ports/features';

export class FeaturesUseCases<Authority extends FeatureAuthority=FeatureAuthority> {
  private boardLinkProviders:Array<(board:string,user:string)=>Promise<string|null>>=[];
  registerBoardLinkProvider(provider:(board:string,user:string)=>Promise<string|null>){this.boardLinkProviders.push(provider);}
  private notificationProviders:Array<(user:string)=>Promise<void>>=[];
  registerNotificationProvider(provider:(user:string)=>Promise<void>){this.notificationProviders.push(provider);}
  constructor(private readonly store:FeatureStore,private readonly integrations:FeatureIntegrations,private readonly bad:FeatureReject,private readonly events?:FeatureEvents,public access?:Authority){}
  async member(boardId:string,userId:string){
    featureId(boardId,this.bad);
    if(this.access&&!await this.access.boardPermission(boardId,userId))this.bad('Quadro não encontrado.',404);
    const membership=await this.store.boardMember(boardId,userId);
    const row=membership??(this.access&&await this.access.boardPermission(boardId,userId)?await this.store.boardState(boardId):null);
    if(!row)return this.bad('Quadro não encontrado.',404);
    if(row.closed_at)this.bad('Este quadro está fechado. Reabra-o para editar.',409);
  }
  async cardBoard(cardId:string,userId:string,options:{allowArchivedHistory?:boolean}={}):Promise<string>{
    featureId(cardId,this.bad);
    const row=await this.store.cardScope(cardId);if(!row)return this.bad('Cartão não encontrado.',404);
    await this.member(row.board_id,userId);
    if(!options.allowArchivedHistory&&(row.list_archived||row.card_archived))this.bad('Este cartão está arquivado.',409);
    if(!['normal','template'].includes(row.kind))this.bad('Este tipo de cartão não possui detalhes editáveis.',409);
    if(await this.store.isVaultCard(cardId))this.bad('Cartões no cofre não possuem recursos de IA.',409);
    return row.board_id;
  }
  async account(userId:string){
    const account=await this.store.account(userId);if(!account)return this.bad('Conta não encontrada.',404);
    return this.access?{...account,...await this.access.me(userId)}:account;
  }
  loginHistory(userId:string){return this.store.loginHistory(userId);}
  async securityActivity(userId:string){
    const rows=await this.store.securityActivity(userId,Object.keys(securityActivityLabels));
    return rows.flatMap(row=>securityActivityLabels[row.action]?[{id:row.id,label:securityActivityLabels[row.action],created_at:row.created_at}]:[]);
  }
  async updateProfile(userId:string,body:Record<string,unknown>){
    const {name,avatar}=featureProfile(body,this.bad);await this.store.updateProfile(userId,name,avatar);return this.account(userId);
  }
  async updatePreferences(userId:string,body:Record<string,unknown>){
    const changes=featurePreferences(body,this.bad);
    if(body.vaultCategoryOrder!==undefined){
      if(this.access&&!this.access.resourceAvailable('vault'))this.bad('O Cofre não está disponível nesta instância.',409);
      const order=vaultCategoryOrder(body.vaultCategoryOrder,this.bad);
      validateVaultCategoryOrder(order,await this.store.vaultCategories(userId),this.bad);
      changes.vaultCategoryOrder=order;
    }
    await this.store.updatePreferences(userId,changes);return this.account(userId);
  }
  visit(boardId:string,userId:string){return this.store.visit(boardId,userId);}
  async reorderFavorites(userId:string,ids:unknown){
    await this.store.reorderFavorites(userId,favoriteOrder(ids,this.bad));return {ok:true};
  }
  toggleAssignee(cardId:string,userId:string){return this.toggleCardMember(cardId,userId,userId);}
  async toggleCardMember(cardId:string,actorId:string,memberId:string){
    const boardId=await this.cardBoard(cardId,actorId);featureId(memberId,this.bad);
    if(!(this.access?await this.access.boardPermission(boardId,memberId):await this.store.directBoardMember(boardId,memberId)))this.bad('Membro não pertence ao quadro.',404);
    const assigned=await this.store.toggleCardMember(cardId,memberId);
    await this.record(actorId,boardId,cardId,assigned?'assigned':'unassigned',assigned?'atribuiu um membro ao cartão':'removeu um membro do cartão');
    if(assigned)await this.notify(memberId,boardId,cardId,'assignment','Cartão atribuído a você',await this.store.cardTitle(cardId)||'');
    return {assigned};
  }
  async notifyAssignees(actorId:string,boardId:string,cardId:string,kind:string,title:string,body:string){
    for(const member of await this.store.assignees(cardId,actorId))await this.notify(member.user_id,boardId,cardId,kind,title,body);
  }
  async record(actorId:string,boardId:string|null,cardId:string|null,kind:string,body:string){
    await this.store.addActivity(actorId,boardId,cardId,kind,body.slice(0,1000));
    if(boardId)await this.notifyWatchers(actorId,boardId,cardId,kind,body);
  }
  async notify(userId:string,boardId:string,cardId:string|null,kind:string,title:string,body:string){
    if(this.access&&!await this.access.boardPermission(boardId,userId))return;
    const account=await this.account(userId);if(!account.preferences.notifications)return;
    await this.store.addNotification(userId,boardId,cardId,kind,title,body.slice(0,300));
    this.events?.notificationChanged(userId);
  }
  async mention(userId:string,boardId:string,cardId:string,body:string){
    const targets=new Set<string>();
    if(/@card\b/i.test(body))for(const row of await this.store.assignees(cardId))targets.add(row.user_id);
    if(/@board\b/i.test(body))for(const row of await this.store.boardMembers(boardId))targets.add(row.user_id);
    if(/@(igor|igorhaf)\b/i.test(body))targets.add(userId);
    if(!targets.size)return;
    const title=await this.store.cardTitle(cardId);
    for(const target of targets)await this.notify(target,boardId,cardId,'mention',`Menção em ${title||'um cartão'}`,body);
  }
  private async notifyWatchers(actorId:string,boardId:string,cardId:string|null,kind:string,body:string){
    const ids=new Set((await this.store.watchers(boardId,cardId)).map(row=>row.user_id));
    ids.delete(actorId);if(!ids.size)return;
    const title=cardId?await this.store.cardTitle(cardId):null;
    for(const id of ids)await this.notify(id,boardId,cardId,kind,`Atualização em ${title||'quadro'}`,body);
  }
  async watches(cardId:string,userId:string){
    const boardId=await this.cardBoard(cardId,userId);return this.store.watches(cardId,boardId,userId);
  }
  async toggleWatch(scope:FeatureWatchScope,id:string,userId:string){
    featureId(id,this.bad);let boardId:string;
    if(scope==='card')boardId=await this.cardBoard(id,userId);
    else if(scope==='list'){
      const row=await this.store.listBoard(id);if(!row)return this.bad('Lista não encontrada.',404);
      await this.member(row.board_id,userId);boardId=row.board_id;
    }else{await this.member(id,userId);boardId=id;}
    const watching=await this.store.toggleWatch(scope,id,userId);
    await this.record(userId,boardId,scope==='card'?id:null,watching?'watch_started':'watch_stopped',watching?'começou a acompanhar':'parou de acompanhar');
    return {watching};
  }
  home(userId:string){return this.store.home(userId);}
  trashSummary(userId:string){return this.store.trashSummary(userId);}
  activities(userId:string,limit=30){return this.store.activities(userId,limit);}
  credentialConstants(user:string){return this.integrations.credentialConstants(user);}
  async assignedCards(userId:string){
    if(this.access)await this.access.require(userId,'boards.read');
    const rows=await this.store.assignedCards(userId),permitted=new Set<string>();
    for(const board of new Set(rows.map(row=>row.board_id))){
      if(this.access?await this.access.boardPermission(board,userId):await this.store.directBoardMember(board,userId))permitted.add(board);
    }
    return rows.filter(row=>permitted.has(row.board_id));
  }
  async assignToInbox(userId:string,body:Record<string,unknown>){
    const ids=inboxCardIds(body,this.bad);
    if(this.access)await this.access.require(userId,'boards.write');
    const cards=[];
    for(const cardId of ids){
      const boardId=await this.cardBoard(cardId,userId);
      if(this.access&&!await this.access.boardPermission(boardId,userId,'boards.write'))this.bad('Você não pode assumir cartões deste quadro.',403);
      cards.push({id:cardId,boardId});
    }
    await this.store.assignToInbox(userId,cards);
    for(const board of new Set(cards.map(card=>card.boardId)))this.events?.boardChanged(board,'inbox');
    this.events?.notificationChanged(userId);
    return {assigned:true,card_ids:ids};
  }
  search(user:string,term:string){return this.integrations.search(user,term);}
  advancedSearch(user:string,filters:Record<string,string>){return this.integrations.advancedSearch(user,filters);}
  savedSearches(user:string){return this.integrations.savedSearches(user);}
  saveSearch(user:string,body:Record<string,unknown>){return this.integrations.saveSearch(user,body);}
  deleteSavedSearch(user:string,id:string){return this.integrations.deleteSavedSearch(user,id);}
  planner(userId:string,boardId?:string){return this.store.planner(userId,boardId?featureId(boardId,this.bad):undefined);}
  async createScheduledCard(userId:string,body:Record<string,unknown>){
    const input=scheduledCardInput(body,this.bad),target=await this.store.scheduleTarget(userId,input.board);
    if(!target)return this.bad('Não encontrei uma lista disponível para criar o cartão.',404);
    if(body.all_day!==undefined&&typeof body.all_day!=='boolean')this.bad('Tipo de agendamento inválido.');
    return this.store.createScheduledCard(target.id,input.title,input.description,input.start,input.end,body.all_day===true);
  }
  async notifications(userId:string){
    const account=await this.account(userId);
    await this.store.clearExpiredDueNotifications(userId);
    if(account.preferences.notifications){
      for(const provider of this.notificationProviders)await provider(userId);
      await this.store.createDueNotifications(userId);
    }
    const notifications=await this.store.notifications(userId);if(!this.access)return notifications;
    const allowed=new Map<string,boolean>();
    for(const notification of notifications)if(notification.board_id&&!allowed.has(notification.board_id))allowed.set(notification.board_id,await this.access.boardPermission(notification.board_id,userId));
    const visible=notifications.filter(notification=>!notification.board_id||allowed.get(notification.board_id));
    const targets=new Map<string,string|null>();
    for(const notification of visible)if(notification.board_id&&!notification.target_url){
      if(!targets.has(notification.board_id)){
        let target:string|null=null;
        for(const provider of this.boardLinkProviders){target=await provider(notification.board_id,userId);if(target)break;}
        targets.set(notification.board_id,target);
      }
      notification.target_url=targets.get(notification.board_id)??null;
    }
    return visible;
  }
  async markNotification(userId:string,id:string){
    featureId(id,this.bad);if(!await this.store.markNotification(userId,id))this.bad('Notificação não encontrada.',404);
    this.events?.notificationChanged(userId);return {ok:true};
  }
  async markCardPromptNotificationsRead(userId:string,cardId:string){
    const boardId=await this.cardBoard(cardId,userId);await this.store.markCardPromptNotificationsRead(userId,boardId,cardId);
    this.events?.notificationChanged(userId);return {ok:true};
  }
  async markAllNotifications(userId:string){await this.store.markAllNotifications(userId);this.events?.notificationChanged(userId);return {ok:true};}
  async clearAllNotifications(userId:string){await this.store.clearAllNotifications(userId);this.events?.notificationChanged(userId);return {ok:true};}
}
