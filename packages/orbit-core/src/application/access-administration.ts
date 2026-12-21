import {accessExceptions,validatedPrivileges} from '../domain/access-administration-policy';
import type {AccessAdministrationAuthority,AccessAdministrationStore} from '../ports/access-administration';

export class AccessAdministrationUseCases {
  constructor(private store:AccessAdministrationStore,private authority:AccessAdministrationAuthority){}
  private validate(values:unknown){return validatedPrivileges(values,()=>this.authority.catalog(),this.authority.reject)}
  async changed(actor:string,action:string,target:string){
    for(const user of await this.store.invalidateNonRootSessions())this.authority.revoke(user.id);
    await this.authority.audit(actor,action,target);
  }
  groups(){return this.store.groups()}
  async group(actor:string,body:Record<string,unknown>,key?:string){
    await this.authority.require(actor,'access.manage');
    const name=this.authority.validateName(body.name),permissions=this.validate(body.permissions);
    if(!Array.isArray(body.members))return this.authority.reject('Membros inválidos.',400);
    const members=body.members.map(value=>this.authority.validateId(value));if(key)this.authority.validateId(key);
    const row=await this.store.groupTransaction(async transaction=>{
      const group=await transaction.write(name,permissions,key);
      if(!group)return this.authority.reject('Grupo não encontrado.',404);
      await transaction.replaceMembers(group.id,members);
      return group;
    });
    await this.changed(actor,'group.updated',row.id);return row;
  }
  async delete(actor:string,key:string){
    await this.authority.require(actor,'access.manage');await this.store.deleteGroup(this.authority.validateId(key));
    await this.changed(actor,'group.deleted',key);return {ok:true};
  }
  async settings(actor:string,body:Record<string,unknown>){
    await this.authority.require(actor,'access.manage');const catalog=await this.authority.privilegeCatalog();
    const ids=body.source?catalog.filter(permission=>permission.source===body.source).map(permission=>permission.id):this.validate(body.permissions);
    if(typeof body.enabled!=='boolean'||ids.length===0)return this.authority.reject('Estado ou origem inválida.',400);
    await this.store.writeSettings(ids,body.enabled);
    await this.changed(actor,'privileges.enabled',`${body.source||'selected'}:${body.enabled}`);return {ok:true};
  }
  exceptions(user:string){return this.store.exceptions(this.authority.validateId(user))}
  async saveExceptions(actor:string,user:string,body:Record<string,unknown>){
    await this.authority.require(actor,'access.manage');
    const account=await this.authority.account(this.authority.validateId(user));
    const values=accessExceptions(account,body.exceptions,()=>this.authority.catalog(),this.authority.reject);
    await this.store.replaceExceptions(user,values);
    this.authority.revoke(user);await this.authority.audit(actor,'user.exceptions.updated',user);return {ok:true};
  }
}
