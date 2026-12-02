import {Body,Controller,Delete,Inject,Injectable,Param,Patch,Post,Req,HttpException} from '@nestjs/common';
import type {Request} from 'express';
import {Db} from '../../db';
import {labelColorOptions} from '../../card-rules';
import {AccessService} from '../../access/access';

type Payload=Record<string,unknown>;
type ActorRequest=Request&{orbitActor?:string};
function fail(message:string,status=400):never{throw new HttpException({message},status)}
const uuid=(value:string)=>{if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))fail('ID inválido.');return value};
const text=(value:unknown,name:string,max:number):string=>{if(typeof value!=='string')return fail(`${name} inválido.`);if(value.length>max)return fail(`${name} inválido.`);return value};
const requiredText=(value:unknown,name:string,max:number):string=>{if(typeof value!=='string')return fail(`${name} inválido.`);const trimmed=value.trim();if(!trimmed||trimmed.length>max)return fail(`${name} inválido.`);return trimmed};
const routeId=(value:string|undefined)=>{if(!value)return fail('ID inválido.');return uuid(value)};

@Injectable()
export class LabelsManagerService{
 constructor(@Inject(Db)private db:Db,@Inject(AccessService)private access:AccessService){}
 private async member(boardId:string,userId:string,allowClosed=false){
  uuid(boardId);
  let row=await this.db.one<{closed_at:Date|null}>('SELECT b.closed_at FROM authorized_board_members bm JOIN boards b ON b.id=bm.board_id WHERE bm.board_id=$1 AND bm.user_id=$2',[boardId,userId]);
  // AccessGuard has already applied boards.read/write, including root and profile-simulation policies.
  if(!row)row=await this.db.one<{closed_at:Date|null}>('SELECT closed_at FROM boards WHERE id=$1',[boardId]);
  if(!row)return fail('Quadro não encontrado.',404);
  if(row.closed_at&&!allowClosed)fail('Este quadro está fechado. Reabra-o para editar.',409);
  return row;
 }
 async create(boardId:string,userId:string,body:Payload){
  await this.member(boardId,userId);
  const name=body.name===undefined?'':text(body.name,'Nome',100).trim();
  const color=requiredText(body.color,'Cor',32);
  if(!labelColorOptions.has(color))fail('Cor inválida.');
  return this.db.one('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING *',[boardId,name,color]);
 }
 async update(boardId:string,labelId:string,userId:string,body:Payload){
  await this.member(boardId,userId);uuid(labelId);
  const name=body.name===undefined?null:text(body.name,'Nome',100).trim();
  const color=body.color===undefined?null:requiredText(body.color,'Cor',32);
  if(color&&!labelColorOptions.has(color))fail('Cor inválida.');
  const label=await this.db.one('UPDATE labels SET name=COALESCE($3,name),color=COALESCE($4,color) WHERE id=$1 AND board_id=$2 RETURNING *',[labelId,boardId,name,color]);
  if(!label)return fail('Etiqueta não encontrada.',404);
  return label;
 }
 async delete(boardId:string,labelId:string,userId:string){
  await this.member(boardId,userId);uuid(labelId);
  const deleted=await this.db.one('DELETE FROM labels WHERE id=$1 AND board_id=$2 RETURNING id',[labelId,boardId]);
  if(!deleted)return fail('Etiqueta não encontrada.',404);
  return {ok:true};
 }
 async toggle(cardId:string,labelId:string,userId:string){
  uuid(cardId);uuid(labelId);
  const client=await this.db.pool.connect();
  try{
   await client.query('BEGIN');
   const card=(await client.query<{board_id:string;kind:string;archived_at:Date|null;list_archived:Date|null;closed_at:Date|null}>(
    `SELECT l.board_id,c.kind,c.archived_at,l.archived_at AS list_archived,b.closed_at
     FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
     JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$2
     WHERE c.id=$1 FOR UPDATE OF c`,[cardId,userId],
   )).rows[0];
   if(!card)return fail('Cartão não encontrado.',404);
   if(card.closed_at)fail('Este quadro está fechado. Reabra-o para editar.',409);
   if(card.archived_at||card.list_archived)fail('Este cartão está arquivado.',409);
   if(!['normal','template'].includes(card.kind))fail('Este tipo de cartão não possui detalhes editáveis.',409);
   const label=(await client.query('SELECT id FROM labels WHERE id=$1 AND board_id=$2',[labelId,card.board_id])).rows[0];
   if(!label)return fail('Etiqueta não encontrada.',404);
   const existing=(await client.query('SELECT 1 FROM card_labels WHERE card_id=$1 AND label_id=$2',[cardId,labelId])).rows[0];
   if(existing)await client.query('DELETE FROM card_labels WHERE card_id=$1 AND label_id=$2',[cardId,labelId]);
   else await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT (card_id,label_id) DO NOTHING',[cardId,labelId]);
   await client.query('COMMIT');
   return {selected:!existing};
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
 }
 async setCodexReconciliationState(boardId:string,cardId:string,userId:string,state:'changed'|'created'|'reconciled'|'archived'|'kept'){
  const allowed={changed:{name:'Codex · Alterado',color:'blue'},created:{name:'Codex · Novo card',color:'blue'},reconciled:{name:'Codex · Reconciliado',color:'blue'},archived:{name:'Codex · Arquivado',color:'red'},kept:{name:'Codex · Mantido',color:'green'}} as const;
  const selected=allowed[state];if(!selected)return fail('Estado de reconciliação inválido.');
  if(!await this.access.boardPermission(boardId,userId,'boards.write'))return fail('Você não pode alterar este quadro.',403);
  const client=await this.db.pool.connect();
  try{
   await client.query('BEGIN');
   const card=(await client.query('SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND l.board_id=$2 FOR UPDATE OF c',[cardId,boardId])).rows[0];
   if(!card)return fail('Cartão fora do quadro selecionado.',404);
   const names=Object.values(allowed).map(item=>item.name);
   await client.query('DELETE FROM card_labels cl USING labels label WHERE cl.label_id=label.id AND cl.card_id=$1 AND label.board_id=$2 AND label.name=ANY($3::text[])',[cardId,boardId,names]);
   let label=(await client.query('SELECT id FROM labels WHERE board_id=$1 AND name=$2 AND color=$3 LIMIT 1',[boardId,selected.name,selected.color])).rows[0];
   if(!label)label=(await client.query('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[boardId,selected.name,selected.color])).rows[0];
   await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[cardId,label.id]);
   await client.query('COMMIT');
   return {name:selected.name,color:selected.color};
  }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error}finally{client.release()}
 }
}

@Controller()
export class LabelsManagerController{
 constructor(@Inject(LabelsManagerService)private labels:LabelsManagerService){}
 private user(req:ActorRequest){const actor=req.orbitActor;if(!actor)return fail('Autenticação necessária.',401);return actor}
 @Post('boards/:id/labels')create(@Req()req:ActorRequest,@Param('id')id:string|undefined,@Body()body:Payload){return this.labels.create(routeId(id),this.user(req),body)}
 @Patch('boards/:id/labels/:labelId')update(@Req()req:ActorRequest,@Param('id')id:string|undefined,@Param('labelId')labelId:string|undefined,@Body()body:Payload){return this.labels.update(routeId(id),routeId(labelId),this.user(req),body)}
 @Delete('boards/:id/labels/:labelId')delete(@Req()req:ActorRequest,@Param('id')id:string|undefined,@Param('labelId')labelId:string|undefined){return this.labels.delete(routeId(id),routeId(labelId),this.user(req))}
 @Post('cards/:cardId/labels/:labelId/toggle')toggle(@Req()req:ActorRequest,@Param('cardId')cardId:string|undefined,@Param('labelId')labelId:string|undefined){return this.labels.toggle(routeId(cardId),routeId(labelId),this.user(req))}
}
