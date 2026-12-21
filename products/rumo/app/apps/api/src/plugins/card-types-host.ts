import {HttpException,Inject,Injectable} from '@nestjs/common';
import {AccessService} from '../access/access';
import {Db} from '../db';
import {FeaturesService} from '../features';
import {PluginRegistry} from '../execution/registries';

import {CardTypePolicyError,cardTypeOptions,cardTypePlugins,configuredCardTypes,resolveRequestedCardType,uniqueCardTypes,validateCardTypeConfig,validateCardTypeSetting,type CardTypeDeclaration,type CardTypeSetting} from '../domain/card-type-policy';

type TypeRow=CardTypeDeclaration;
export const cardTypeError=(message:string,status=400):never=>{throw new HttpException({message},status)};
const applyPolicy=<T>(action:()=>T):T=>{try{return action()}catch(error){if(error instanceof CardTypePolicyError)return cardTypeError(error.message,error.status);throw error}};

@Injectable()
export class CardTypesService {
 constructor(@Inject(Db) protected db:Db,@Inject(FeaturesService) private features:FeaturesService,@Inject(PluginRegistry) private registry:PluginRegistry,@Inject(AccessService) protected access:AccessService){}
 protected declarations():TypeRow[]{return uniqueCardTypes(this.registry.list().flatMap(plugin=>(plugin.contributions?.cardTypes||[]).map(type=>({id:type.id,name:type.name,description:type.description,pluginId:plugin.id,enabled:this.registry.isEnabled(plugin.id)}))))}
 private async settingsRows(){return this.db.query<CardTypeSetting>('SELECT type_id,scope_key,enabled FROM card_type_settings')}
 async boardTypes(boardId:string,user:string){
  await this.features.member(boardId,user);const settings=await this.settingsRows();
  const candidates=configuredCardTypes(this.declarations(),settings,boardId);
  const authorized=candidates.length<=1||await this.access.isRootForAuthorization(user)?candidates:await Promise.all(candidates.map(async type=>await this.access.has(user,`cards.type.${type.id}.use`)?type:null)).then(rows=>rows.filter((type):type is TypeRow=>Boolean(type)));
  return cardTypeOptions(authorized,candidates.length);
 }
 async cardType(cardId:string,user:string){const boardId=await this.features.cardBoard(cardId,user);const current=await this.db.one<{card_type_id:string|null}>('SELECT card_type_id FROM card_plugin_layouts WHERE card_id=$1',[cardId]);return {...await this.boardTypes(boardId,user),currentTypeId:current?.card_type_id||null}}
 async select(cardId:string,user:string,typeId:unknown){
  const boardId=await this.features.cardBoard(cardId,user);if(typeof typeId!=='string')return cardTypeError('Tipo de cartão inválido.');
  const options=await this.boardTypes(boardId,user),type=options.types.find(item=>item.id===typeId);if(!type)return cardTypeError('Você não tem acesso a este tipo de cartão neste quadro.',403);
  const current=await this.db.one<{card_type_id:string|null;plugin_ids:string[]}>('SELECT card_type_id,plugin_ids FROM card_plugin_layouts WHERE card_id=$1',[cardId]);const currentPlugin=this.declarations().find(row=>row.id===current?.card_type_id)?.pluginId;const pluginIds=cardTypePlugins(current?.plugin_ids||[],currentPlugin,type.pluginId);
  await this.db.query('INSERT INTO card_plugin_layouts(card_id,card_type_id,plugin_ids) VALUES($1,$2,$3) ON CONFLICT(card_id) DO UPDATE SET card_type_id=$2,plugin_ids=$3,updated_at=now()',[cardId,typeId,pluginIds]);return this.cardType(cardId,user)
 }
 async resolveForCreate(boardId:string,user:string,requested:unknown):Promise<string|null>{
  const options=await this.boardTypes(boardId,user);return applyPolicy(()=>resolveRequestedCardType(options,requested));
 }
 async config(actor:string){if(!await this.access.isRootForAuthorization(actor))cardTypeError('Somente ROOT pode configurar os tipos de cartão da instância.',403);const [settings,types,boards]=await Promise.all([this.settingsRows(),Promise.resolve(this.declarations()),this.db.query<{id:string;title:string}>('SELECT id,title FROM boards WHERE NOT is_inbox AND NOT is_collection AND closed_at IS NULL ORDER BY title')]);return {types,settings,boards}}
 async setConfig(actor:string,body:Record<string,unknown>){
  if(!await this.access.isRootForAuthorization(actor))cardTypeError('Somente ROOT pode configurar os tipos de cartão da instância.',403);
  const {typeId,scope}=applyPolicy(()=>validateCardTypeConfig(body,()=>this.declarations()));
  if(scope!=='*'&&!await this.db.one('SELECT id FROM boards WHERE id=$1',[scope]))cardTypeError('Quadro não encontrado.',404);
  const enabled=applyPolicy(()=>validateCardTypeSetting(scope,body.enabled));
  if(enabled===null)await this.db.query('DELETE FROM card_type_settings WHERE type_id=$1 AND scope_key=$2',[typeId,scope]);
  else await this.db.query('INSERT INTO card_type_settings(type_id,scope_key,enabled) VALUES($1,$2,$3) ON CONFLICT(type_id,scope_key) DO UPDATE SET enabled=$3,updated_at=now()',[typeId,scope,enabled]);
  await this.access.audit(actor,'card_type.settings.updated',`${typeId}:${scope}:${String(body.enabled)}`);return this.config(actor)
 }
}
