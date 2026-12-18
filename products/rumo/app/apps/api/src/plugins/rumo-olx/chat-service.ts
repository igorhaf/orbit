import {HttpException,Inject,Injectable,Optional} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Db} from '../../db';
import {PluginNotifications} from '../notifications';
import {OlxClient} from './olx-client';
import {RumoOlxApiConnection} from './api-connection';

const uuid=(v:unknown):string=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v))throw new HttpException('Identificador inválido.',400);return v};
@Injectable()
export class RumoOlxChatService {
 constructor(@Inject(Db)private readonly db:Db,@Optional()@Inject(OlxClient)private readonly client?:OlxClient,@Optional()@Inject(RumoOlxApiConnection)private readonly apiConnection?:RumoOlxApiConnection,@Optional()@Inject(PluginNotifications)private readonly notifications?:PluginNotifications){}
 conversations(owner:string){return this.db.query(`SELECT c.id,c.listing_id,c.external_id,c.counterpart,c.last_read_at,c.updated_at,
  (SELECT count(*)::int FROM rumo_olx_messages m WHERE m.owner_id=c.owner_id AND m.conversation_id=c.id AND m.direction='incoming' AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at)) unread
  FROM rumo_olx_conversations c WHERE c.owner_id=$1 ORDER BY c.updated_at DESC LIMIT 200`,[owner])}
 assistantPendingContacts(owner:string){return this.db.query(`SELECT c.id,c.listing_id,c.counterpart,c.updated_at,
  (SELECT count(*)::int FROM rumo_olx_messages m WHERE m.owner_id=c.owner_id AND m.conversation_id=c.id AND m.direction='incoming' AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at)) unread,
  (SELECT left(m.body,320) FROM rumo_olx_messages m WHERE m.owner_id=c.owner_id AND m.conversation_id=c.id AND m.direction='incoming' AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at) ORDER BY m.created_at DESC,m.id DESC LIMIT 1) latest_unread_message,
  (SELECT m.created_at FROM rumo_olx_messages m WHERE m.owner_id=c.owner_id AND m.conversation_id=c.id AND m.direction='incoming' AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at) ORDER BY m.created_at DESC,m.id DESC LIMIT 1) latest_unread_at
  FROM rumo_olx_conversations c WHERE c.owner_id=$1 AND EXISTS(SELECT 1 FROM rumo_olx_messages m WHERE m.owner_id=c.owner_id AND m.conversation_id=c.id AND m.direction='incoming' AND (c.last_read_at IS NULL OR m.created_at>c.last_read_at)) ORDER BY c.updated_at DESC,c.id LIMIT 30`,[owner])}
 async messages(owner:string,id:string){return this.db.query('SELECT id,direction,body,status,external_at,created_at FROM rumo_olx_messages WHERE owner_id=$1 AND conversation_id=$2 ORDER BY created_at,id LIMIT 500',[owner,uuid(id)])}
 async replyContext(owner:string,id:string){const conversation=await this.db.one<{listing_id:string;product_name:string;title:string;description:string;price_cents:number|null}>('SELECT c.listing_id,p.name product_name,l.title,l.description,l.price_cents FROM rumo_olx_conversations c JOIN rumo_sale_listings l ON l.id=c.listing_id AND l.owner_id=c.owner_id JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id WHERE c.owner_id=$1 AND c.id=$2',[owner,uuid(id)]);if(!conversation)throw new HttpException('Conversa não encontrada.',404);const messages=await this.db.query<{direction:string;body:string}>('SELECT direction,body FROM rumo_olx_messages WHERE owner_id=$1 AND conversation_id=$2 ORDER BY created_at DESC,id DESC LIMIT 20',[owner,uuid(id)]);return {conversation, messages:messages.reverse()}}
 async draft(owner:string,id:string,body:unknown){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='body')||typeof (body as {body?:unknown}).body!=='string')throw new HttpException('Mensagem inválida.',400);const text=(body as {body:string}).body.trim();if(!text||text.length>10000)throw new HttpException('Mensagem inválida.',400);
  const row=await this.db.one(`INSERT INTO rumo_olx_messages(owner_id,conversation_id,direction,body,status) SELECT $1,id,'outgoing',$3,'draft' FROM rumo_olx_conversations WHERE owner_id=$1 AND id=$2 RETURNING id,direction,body,status,created_at`,[owner,uuid(id),text]);if(!row)throw new HttpException('Conversa não encontrada.',404);return row}
 async sendDraft(owner:string,conversationId:string,messageId:string){
  if(!this.client||!this.apiConnection)throw new HttpException('A integração oficial de chat não está disponível.',503);
  const conversation=uuid(conversationId),message=uuid(messageId);
  const draft=await this.db.one<{id:string;body:string;chat_id:string}>('SELECT m.id,m.body,c.external_id chat_id FROM rumo_olx_messages m JOIN rumo_olx_conversations c ON c.id=m.conversation_id AND c.owner_id=m.owner_id WHERE m.id=$1 AND m.owner_id=$2 AND m.conversation_id=$3 AND m.direction=\'outgoing\' AND m.status=\'draft\'',[message,owner,conversation]);
  if(!draft)throw new HttpException('Rascunho não encontrado ou já processado.',404);
  const externalMessageId=randomUUID();const claimed=await this.db.one("UPDATE rumo_olx_messages SET status='queued',external_id=$3 WHERE id=$1 AND owner_id=$2 AND status='draft' RETURNING id",[message,owner,externalMessageId]);if(!claimed)throw new HttpException('O rascunho já está sendo enviado ou foi processado.',409);
  try{
   const token=await this.apiConnection.accessToken(owner),result=await this.client.sendMessage(token,{chatId:draft.chat_id,messageId:externalMessageId,textMessage:draft.body});
   if(result.state==='sent'){const sent=await this.db.one("UPDATE rumo_olx_messages SET status='sent',external_at=now() WHERE id=$1 AND owner_id=$2 AND status='queued' RETURNING id,status,external_at",[message,owner]);return sent||{id:message,status:'inconclusive'}}
  }catch{/* Never retry after dispatch; network outcomes may be ambiguous. */}
  await this.db.query("UPDATE rumo_olx_messages SET status='inconclusive' WHERE id=$1 AND owner_id=$2 AND status='queued'",[message,owner]);return {id:message,status:'inconclusive'};
 }
 async reconcileMessage(owner:string,conversationId:string,messageId:string,input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!['confirmed','outcome'].includes(key)))throw new HttpException('Confirmação inválida.',400);const body=input as Record<string,unknown>;if(body.confirmed!==true||!['sent','not_sent'].includes(String(body.outcome)))throw new HttpException('Confirme o resultado que você verificou na OLX.',400);
  const status=body.outcome==='sent'?'sent':'failed';const row=await this.db.one('UPDATE rumo_olx_messages SET status=$4,external_at=CASE WHEN $4=\'sent\' THEN COALESCE(external_at,now()) ELSE external_at END WHERE id=$1 AND owner_id=$2 AND conversation_id=$3 AND direction=\'outgoing\' AND status=\'inconclusive\' RETURNING id,status,external_at',[uuid(messageId),owner,uuid(conversationId),status]);if(!row)throw new HttpException('A mensagem não aguarda conciliação.',409);return row;
 }
 async ingest(owner:string,body:unknown){
  if(!body||typeof body!=='object'||Array.isArray(body))throw new HttpException('Evento inválido.',400);const value=body as Record<string,unknown>;
  if(typeof value.chatId!=='string'||!value.chatId.trim()||value.chatId.length>256||typeof value.messageId!=='string'||!value.messageId.trim()||value.messageId.length>256||typeof value.message!=='string'||!value.message.trim()||value.message.length>10000||typeof value.listId!=='string'||!/^\d{1,32}$/.test(value.listId)||value.origin!=='buyer'||value.senderType!=='account'||typeof value.messageTimestamp!=='string'||!Number.isFinite(Date.parse(value.messageTimestamp)))throw new HttpException('Evento de chat OLX inválido.',400);
  const counterpart=typeof value.name==='string'?value.name.trim().slice(0,160)||null:null;const externalAt=new Date(value.messageTimestamp).toISOString();const client=await this.db.pool.connect();let insertedId:string|null=null;
  try{
   await client.query('BEGIN');const conversation=await client.query<{id:string}>(`INSERT INTO rumo_olx_conversations(owner_id,listing_id,external_id,counterpart) SELECT $1,l.id,$3,$4 FROM rumo_sale_listings l WHERE l.owner_id=$1 AND l.platform='olx' AND l.external_id=$2 ON CONFLICT(owner_id,external_id) DO UPDATE SET counterpart=COALESCE(EXCLUDED.counterpart,rumo_olx_conversations.counterpart),updated_at=now() RETURNING id`,[owner,value.listId,value.chatId.trim(),counterpart]);
   if(!conversation.rows[0])throw new HttpException('Anúncio do evento não pertence a esta conta do Rumo.',404);
   const inserted=await client.query<{id:string}>(`INSERT INTO rumo_olx_messages(owner_id,conversation_id,external_id,direction,body,status,external_at) VALUES($1,$2,$3,'incoming',$4,'received',$5) ON CONFLICT(conversation_id,external_id) DO NOTHING RETURNING id`,[owner,conversation.rows[0].id,value.messageId.trim(),value.message.trim(),externalAt]);
   if(inserted.rows[0]){insertedId=inserted.rows[0].id;await client.query('UPDATE rumo_olx_conversations SET updated_at=now() WHERE id=$1',[conversation.rows[0].id])}
   await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  if(insertedId)await this.notifications?.publish('rumo-olx',owner,{kind:'olx_new_message',title:'Nova mensagem na OLX',body:'Uma conversa recebeu nova mensagem. Abra Anúncios para acompanhar.',targetUrl:'/olx'});
  return {accepted:true,duplicate:!insertedId};
 }
 async markRead(owner:string,id:string){const row=await this.db.one('UPDATE rumo_olx_conversations SET last_read_at=now() WHERE owner_id=$1 AND id=$2 RETURNING id,last_read_at',[owner,uuid(id)]);if(!row)throw new HttpException('Conversa não encontrada.',404);return row}
}
