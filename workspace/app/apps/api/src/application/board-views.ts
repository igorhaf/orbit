import {boardViewPreference,boardViewParent} from '../domain/board-view-policy';
import type {BoardViewAuthority,BoardViewStore} from '../ports/board-views';

export class BoardViewsUseCases {
  constructor(private store:BoardViewStore,private authority:BoardViewAuthority){}
  async available(board:string,user:string){
    await this.authority.authorize(board,user);
    const views=(await Promise.all(this.authority.declarations().map(async view=>await this.authority.has(user,view.permission)?view:null))).filter(view=>view!==null);
    const preference=await this.store.preference(board,user);
    return {views,canWrite:await this.authority.canWrite(board,user),preferredViewId:views.find(view=>view.id===preference?.view_id)?.id||views[0]?.id||null,savedFilters:preference?.saved_filters||[]};
  }
  async save(board:string,user:string,body:Record<string,unknown>){
    const state=await this.available(board,user);
    const {viewId,filters}=boardViewPreference(state,body,this.authority.reject);
    await this.store.savePreference(board,user,viewId,filters);
    return this.available(board,user);
  }
  async setParent(board:string,user:string,card:string,body:Record<string,unknown>){
    const state=await this.available(board,user);
    if(!state.views.some(view=>view.id==='structured')||!state.canWrite)this.authority.reject('Sem permissão para organizar a hierarquia.',403);
    const parent=boardViewParent(card,body,this.authority.reject);
    await this.store.parentTransaction(board,async tx=>{
      const ids=parent?[card,parent]:[card];
      if(await tx.availableCount(ids)!==ids.length)this.authority.reject('Escolha cartões disponíveis neste quadro.');
      if(parent&&await tx.createsCycle(parent,card))this.authority.reject('Este movimento criaria um ciclo na hierarquia.',409);
      await tx.write(card,parent);
    });
    await this.authority.recordParent(user,board,card,parent);
    return this.relations(board,user,'structured');
  }
  async relations(board:string,user:string,viewId:string){
    const state=await this.available(board,user);
    if(!state.views.some(view=>view.id===viewId))this.authority.reject('Visualização indisponível ou sem permissão.',403);
    const links=await this.store.contextLinks(board);
    const parents=await this.store.parents(board);
    return {links:parents,contextLinks:links};
  }
}
