import {createHash,randomBytes} from 'node:crypto';
import {HttpException,Inject,Injectable} from '@nestjs/common';
import {Db} from '../../db';
import {encryptVaultPayload,decryptVaultPayload} from '../../vault-crypto';
import {OlxClient} from './olx-client';

const scopes=['autoupload','chat','basic_user_info','autoservice'] as const;
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
@Injectable()
export class RumoOlxApiConnection {
 constructor(@Inject(Db) private readonly db:Db,@Inject(OlxClient) private readonly client:OlxClient){}
 private config(){const clientId=process.env.OLX_CLIENT_ID?.trim(),clientSecret=process.env.OLX_CLIENT_SECRET?.trim(),redirectUri=process.env.RUMO_OLX_REDIRECT_URI?.trim();if(!clientId||!clientSecret||!redirectUri)throw new HttpException('Configure OLX_CLIENT_ID, OLX_CLIENT_SECRET e RUMO_OLX_REDIRECT_URI após o registro da aplicação OLX.',503);return {clientId,clientSecret,redirectUri}}
 async start(owner:string){const {clientId,redirectUri}=this.config();const state=randomBytes(32).toString('base64url');await this.db.query('INSERT INTO rumo_olx_api_connections(owner_id,pending_state_hash,pending_state_until) VALUES($1,$2,now()+interval \'10 minutes\') ON CONFLICT(owner_id) DO UPDATE SET pending_state_hash=$2,pending_state_until=now()+interval \'10 minutes\',updated_at=now()',[owner,digest(state)]);return {authorization_url:this.client.authorizationUrl({clientId,redirectUri,state,scopes:[...scopes]})}}
 async callback(code:string|undefined,state:string|undefined,error:string|undefined){
  if(!state||state.length>100||!/^[-_A-Za-z0-9]+$/.test(state))throw new HttpException('Estado OAuth inválido ou expirado.',400);
  const row=await this.db.one<{owner_id:string}>('UPDATE rumo_olx_api_connections SET pending_state_hash=NULL,pending_state_until=NULL,updated_at=now() WHERE pending_state_hash=$1 AND pending_state_until>now() RETURNING owner_id',[digest(state)]);
  if(!row)throw new HttpException('Estado OAuth inválido ou expirado.',400);
  if(error||!code||code.length>2048)throw new HttpException('A autorização da OLX não foi concluída.',400);
  const config=this.config();let token:{accessToken:string;tokenType:'Bearer'};try{token=await this.client.exchangeCode({...config,code})}catch{throw new HttpException('Não foi possível concluir a autorização da API OLX.',502)}
  await this.db.query("UPDATE rumo_olx_api_connections SET encrypted_access_token=$2,requested_scopes=$3,connected_at=now(),updated_at=now() WHERE owner_id=$1",[row.owner_id,encryptVaultPayload({access_token:token.accessToken}),[...scopes]]);
  return row.owner_id;
 }
 async status(owner:string){const row=await this.db.one<{encrypted_access_token:string|null;requested_scopes:string[];webhook_secret_hash:string|null;connected_at:string|null}>('SELECT encrypted_access_token,requested_scopes,webhook_secret_hash,connected_at FROM rumo_olx_api_connections WHERE owner_id=$1',[owner]);return {connected:Boolean(row?.encrypted_access_token),requested_scopes:row?.requested_scopes||[],webhook_configured:Boolean(row?.webhook_secret_hash),connected_at:row?.connected_at||null}}
 async accessToken(owner:string){const row=await this.db.one<{encrypted_access_token:string|null}>('SELECT encrypted_access_token FROM rumo_olx_api_connections WHERE owner_id=$1',[owner]);if(!row?.encrypted_access_token)throw new HttpException('Conecte a API oficial OLX para usar o chat.',409);try{const value=decryptVaultPayload(row.encrypted_access_token);if(typeof value.access_token!=='string'||!value.access_token)throw new Error();return value.access_token}catch{throw new HttpException('A credencial da API OLX não pôde ser lida. Reconecte a integração.',409)}}
 async configureWebhook(owner:string){
  const token=await this.accessToken(owner);const origin=process.env.RUMO_OLX_WEBHOOK_ORIGIN?.trim().replace(/\/$/,'');if(!origin)throw new HttpException('Configure RUMO_OLX_WEBHOOK_ORIGIN como URL HTTPS pública.',503);
  let base:URL;try{base=new URL(origin)}catch{throw new HttpException('RUMO_OLX_WEBHOOK_ORIGIN inválida.',503)}if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw new HttpException('RUMO_OLX_WEBHOOK_ORIGIN deve ser HTTPS sem credenciais ou parâmetros.',503);
  const secret=randomBytes(32).toString('base64url'),webhook=`${origin}/olx/inbound/${secret}`;if(webhook.length>100)throw new HttpException('A URL pública do webhook OLX ultrapassa o limite de 100 caracteres.',409);
  try{const response=await this.client.configureChatWebhook(token,webhook);if(!response.configured)throw new Error()}catch{throw new HttpException('A OLX não confirmou a configuração do webhook. A configuração local não foi ativada.',502)}
  await this.db.query('UPDATE rumo_olx_api_connections SET webhook_secret_hash=$2,updated_at=now() WHERE owner_id=$1',[owner,digest(secret)]);return {configured:true,endpoint:`${origin}/olx/inbound/[segredo]`};
 }
 async verifyWebhookSecret(secret:string){if(secret.length<40||secret.length>100)return null;return this.db.one<{owner_id:string}>('SELECT owner_id FROM rumo_olx_api_connections WHERE webhook_secret_hash=$1 AND encrypted_access_token IS NOT NULL',[digest(secret)])}
 async disconnect(owner:string){const token=await this.db.one<{encrypted_access_token:string|null}>('SELECT encrypted_access_token FROM rumo_olx_api_connections WHERE owner_id=$1',[owner]);if(token?.encrypted_access_token){try{const value=decryptVaultPayload(token.encrypted_access_token);if(typeof value.access_token==='string')await this.client.configureChatWebhook(value.access_token,null)}catch{/* local disconnect must still revoke stored data */}}await this.db.query('DELETE FROM rumo_olx_api_connections WHERE owner_id=$1',[owner]);return {ok:true}}
}
