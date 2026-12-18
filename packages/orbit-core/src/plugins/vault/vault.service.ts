import {Inject,Injectable,HttpException} from '@nestjs/common';
import type {Request} from 'express';
import {Db} from '../../db';
import {FeaturesService} from '../../features';
import {PluginRegistry} from '../../execution/registries';
import {decryptVaultPayload,encryptVaultPayload} from '../../vault-crypto';
import {credentials,vaultConstants,assertVaultReferencesRetained} from '../../credential-store';
import {id as uuid} from '../../access/access';
type Payload=Record<string,unknown>;
const fail=(message:string,code=400):never=>{throw new HttpException({message},code)};
const value=(v:unknown,name:string,max=160)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max)fail(`${name} inválido.`);return (v as string).trim()};
@Injectable()
export class VaultService{
 constructor(@Inject(Db)private db:Db,@Inject(FeaturesService)private features:FeaturesService,@Inject(PluginRegistry)private registry:PluginRegistry){}
 assertEnabled(){if(!this.registry.isEnabled('vault'))throw new HttpException('O Cofre não está disponível nesta instância.',409)}
 user(req:Request){return this.features.user(req)}
 private encrypt(payload:Payload){return encryptVaultPayload(payload)}
 private decrypt(value:string):Payload{try{return decryptVaultPayload(value)}catch{return fail('Não foi possível abrir esta credencial.',409)}}
 async vaultConstants(user:string){this.assertEnabled();return vaultConstants(this.db,user)}
 async vault(user:string){this.assertEnabled();return this.db.query('SELECT id,title,created_at,updated_at FROM vault_items WHERE owner_id=$1 ORDER BY updated_at DESC',[user])}
 async vaultItem(id:string,user:string){this.assertEnabled();uuid(id);const row=await this.db.one<{id:string;title:string;secret_data:string;created_at:string;updated_at:string}>('SELECT id,title,secret_data,created_at,updated_at FROM vault_items WHERE id=$1 AND owner_id=$2',[id,user]);if(!row)return fail('Credencial não encontrada.',404);return {id:row.id,title:row.title,created_at:row.created_at,updated_at:row.updated_at,credentials:credentials(this.decrypt(row.secret_data).credentials)}}
 async createVaultItem(user:string,body:Payload){this.assertEnabled();if(Object.keys(body).some(key=>!['title','credentials'].includes(key)))return fail('O Cofre armazena somente nome e credenciais.');const title=value(body.title??'Nova credencial','Nome');const row=await this.db.one<{id:string}>("INSERT INTO vault_items(owner_id,title,category,secret_data) VALUES($1,$2,'custom',$3) RETURNING id",[user,title,this.encrypt({credentials:credentials(body.credentials)})]);return this.vaultItem(row!.id,user)}
 async updateVaultItem(id:string,user:string,body:Payload){this.assertEnabled();uuid(id);if(Object.keys(body).some(key=>!['title','credentials'].includes(key)))return fail('O Cofre armazena somente nome e credenciais.');const current=await this.db.one<{title:string;secret_data:string}>('SELECT title,secret_data FROM vault_items WHERE id=$1 AND owner_id=$2',[id,user]);if(!current)return fail('Credencial não encontrada.',404);const title=body.title===undefined?current.title:value(body.title,'Nome');const fields=credentials(body.credentials===undefined?this.decrypt(current.secret_data).credentials:body.credentials);await assertVaultReferencesRetained(this.db,user,id,fields);await this.db.query('UPDATE vault_items SET title=$3,secret_data=$4,updated_at=now() WHERE id=$1 AND owner_id=$2',[id,user,title,this.encrypt({credentials:fields})]);return this.vaultItem(id,user)}
 async deleteVaultItem(id:string,user:string){this.assertEnabled();uuid(id);await assertVaultReferencesRetained(this.db,user,id,[]);await this.db.query('DELETE FROM vault_items WHERE id=$1 AND owner_id=$2',[id,user]);return {ok:true}}
}
