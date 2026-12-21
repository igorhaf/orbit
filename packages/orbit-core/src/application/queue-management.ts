import {queueSettings,queueUpdate} from '../domain/queue-settings';
import type {QueueAuthority,QueueSettings,QueueStore} from '../ports/queue-management';

export class QueueManagementUseCases {
  constructor(private store:QueueStore,private authority:QueueAuthority){}
  async settings(user:string):Promise<QueueSettings>{
    const row=await this.store.preferences(user);
    if(!row)return this.authority.reject('Usuário não encontrado.',404);
    return queueSettings(row.preferences);
  }
  async update(actor:string,body:Record<string,unknown>){
    const {owner,changes}=queueUpdate(actor,body,(message,status)=>this.authority.reject(message,status));
    if(owner!==actor&&!await this.authority.isRootForAuthorization(actor))return this.authority.reject('Somente ROOT gerencia filas de outros usuários.',403);
    await this.settings(owner);
    await this.store.updatePreferences(owner,changes);
    await this.authority.audit(actor,'queue.settings',JSON.stringify({owner,...changes}));
    return this.settings(owner);
  }
  async list(actor:string){
    await this.authority.enforceQuota();
    const root=await this.authority.isRootForAuthorization(actor);
    const items=await this.store.entries(actor,root);
    const owners=[...new Set([actor,...items.map(item=>String(item.user_id))])];
    const accounts=await this.store.accounts(owners);
    const queues=accounts.flatMap(account=>['prompt','comment','execution','delivery'].map(kind=>({id:account.id+':'+kind,ownerId:account.id,ownerName:account.name,kind,paused:kind!=='delivery'&&queueSettings(account.preferences).paused,items:items.filter(item=>item.user_id===account.id&&item.kind===kind)})));
    return {queues,root,historyLimit:50};
  }
}
