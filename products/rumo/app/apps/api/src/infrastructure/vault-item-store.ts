import type {Db} from '../db';
import {vaultConstants,assertVaultReferencesRetained} from '../credential-store';
import type {VaultCredential} from '../domain/vault-credential-policy';
import type {VaultItemRecord,VaultItemStore} from '../ports/vault-items';

export class PostgresVaultItemStore implements VaultItemStore {
  constructor(private db:Db){}
  constants(user:string){return vaultConstants(this.db,user)}
  list(user:string){return this.db.query('SELECT id,title,created_at,updated_at FROM vault_items WHERE owner_id=$1 ORDER BY updated_at DESC',[user])}
  item(id:string,user:string){return this.db.one<VaultItemRecord>('SELECT id,title,secret_data,created_at,updated_at FROM vault_items WHERE id=$1 AND owner_id=$2',[id,user])}
  current(id:string,user:string){return this.db.one<{title:string;secret_data:string}>('SELECT title,secret_data FROM vault_items WHERE id=$1 AND owner_id=$2',[id,user])}
  create(user:string,title:string,encrypted:string){return this.db.one<{id:string}>("INSERT INTO vault_items(owner_id,title,category,secret_data) VALUES($1,$2,'custom',$3) RETURNING id",[user,title,encrypted])}
  async update(id:string,user:string,title:string,encrypted:string){await this.db.query('UPDATE vault_items SET title=$3,secret_data=$4,updated_at=now() WHERE id=$1 AND owner_id=$2',[id,user,title,encrypted])}
  async delete(id:string,user:string){await this.db.query('DELETE FROM vault_items WHERE id=$1 AND owner_id=$2',[id,user])}
  assertReferencesRetained(user:string,id:string,fields:VaultCredential[]){return assertVaultReferencesRetained(this.db,user,id,fields)}
}
