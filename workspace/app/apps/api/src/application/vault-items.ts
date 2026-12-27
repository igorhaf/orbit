import {validateCredentials,validateVaultItemBody,vaultItemTitle} from '../domain/vault-credential-policy';
import type {VaultItemHost,VaultItemStore,VaultPayload} from '../ports/vault-items';

export class VaultItemsUseCases {
  constructor(private store:VaultItemStore,private host:VaultItemHost){}
  assertEnabled(){if(!this.host.isEnabled())this.host.unavailable()}
  private credentials(value:unknown){return validateCredentials(value,this.host.rejectCredential)}
  async vaultConstants(user:string){this.assertEnabled();return this.store.constants(user)}
  async vault(user:string){this.assertEnabled();return this.store.list(user)}
  async vaultItem(id:string,user:string){
    this.assertEnabled();this.host.validateId(id);
    const row=await this.store.item(id,user);
    if(!row)return this.host.reject('Credencial não encontrada.',404);
    return {id:row.id,title:row.title,created_at:row.created_at,updated_at:row.updated_at,credentials:this.credentials(this.host.decrypt(row.secret_data).credentials)};
  }
  async createVaultItem(user:string,body:VaultPayload){
    this.assertEnabled();validateVaultItemBody(body,this.host.reject);
    const title=vaultItemTitle(body.title??'Nova credencial',this.host.reject);
    const row=await this.store.create(user,title,this.host.encrypt({credentials:this.credentials(body.credentials)}));
    return this.vaultItem(row!.id,user);
  }
  async updateVaultItem(id:string,user:string,body:VaultPayload){
    this.assertEnabled();this.host.validateId(id);validateVaultItemBody(body,this.host.reject);
    const current=await this.store.current(id,user);
    if(!current)return this.host.reject('Credencial não encontrada.',404);
    const title=body.title===undefined?current.title:vaultItemTitle(body.title,this.host.reject);
    const fields=this.credentials(body.credentials===undefined?this.host.decrypt(current.secret_data).credentials:body.credentials);
    await this.store.assertReferencesRetained(user,id,fields);
    await this.store.update(id,user,title,this.host.encrypt({credentials:fields}));
    await this.host.refreshEnvironment?.(user,id,fields);
    return this.vaultItem(id,user);
  }
  async deleteVaultItem(id:string,user:string){
    this.assertEnabled();this.host.validateId(id);await this.store.assertReferencesRetained(user,id,[]);
    await this.store.delete(id,user);return {ok:true};
  }
}
