import {HttpException,Inject,Injectable,OnModuleDestroy,OnModuleInit,Optional} from '@nestjs/common';
import type {PoolClient} from 'pg';
import {Db} from '../../db';
import {FeaturesService} from '../../features';
import {AccessService} from '../../access/access';
import {OrbitEvents} from '../../orbit-events';
import {PluginRegistry} from '../../execution/registries';
import {TrelloClient,TrelloRequestError,trelloId,type TrelloBoard,type TrelloList,type TrelloCard} from './trello-client';
import {INTEGRATION_OBSERVER,type IntegrationObserver} from '../integration-observation';

type Connection={id:string;board_id:string;trello_board_id:string;trello_board_name:string;created_by:string;enabled:boolean};
type PendingCard={id:string;title:string;description:string;due_date:Date|null;archived_at:Date|null;updated_at:string;card_revision:number;trello_card_id:string|null;trello_list_id:string;last_orbit_update:string|null};
type CreateAttempt={orbit_card_id:string;orbit_updated_at:string;remote_card_id:string|null;remote_activity_at:Date|null};
const fail=(message:string,status=400):never=>{throw new HttpException({message},status);};
const connectionLock=(id:string)=>`orbit-trello:${id}`;
const eligibleCard="c.kind='normal' AND c.mirror_source_id IS NULL AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) AND NOT EXISTS(SELECT 1 FROM record_card_links rc WHERE rc.card_id=c.id)";
const activity=(value:string|undefined)=>value&&Number.isFinite(Date.parse(value))?new Date(value):null;
async function transaction<T>(client:PoolClient,work:()=>Promise<T>):Promise<T>{
  await client.query('BEGIN');
  try{const result=await work();await client.query('COMMIT');return result;}
  catch(error){await client.query('ROLLBACK');throw error;}
}

@Injectable()
export class TrelloSyncService implements OnModuleInit,OnModuleDestroy{
  private readonly client:TrelloClient;
  private readonly syncing=new Set<string>();
  private timer?:ReturnType<typeof setInterval>;
  private tickActive=false;
  constructor(@Inject(Db) private db:Db,@Inject(FeaturesService) private features:FeaturesService,
    @Inject(OrbitEvents) private events:OrbitEvents,@Inject(PluginRegistry) private plugins:PluginRegistry,
    @Inject(AccessService) private access:AccessService,
    @Optional() @Inject(INTEGRATION_OBSERVER) observer?:IntegrationObserver){this.client=new TrelloClient(process.env,undefined,observer);}

  onModuleInit(){
    if(process.env.ORBIT_ENV==='development'&&process.env.ORBIT_ALLOW_EXTERNAL_AUTOMATION!=='true')return;
    if(this.plugins.isEnabled('trello'))void this.connectDefault().catch(()=>undefined);
    const configured=Number(process.env.TRELLO_SYNC_INTERVAL_MS||5000);
    const interval=Number.isFinite(configured)?Math.min(3_600_000,Math.max(1000,Math.floor(configured))):5000;
    this.timer=setInterval(()=>void this.tick().catch(()=>undefined),interval);
    this.timer.unref();
  }
  onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
  private requireActive(){if(!this.plugins.isEnabled('trello'))fail('O plugin Trello está desativado.',409);}
  private async authorizeBoard(boardId:string,userId:string,write=false){
    this.requireActive();
    await this.features.member(boardId,userId);
    if(write&&!await this.access.boardPermission(boardId,userId,'boards.write'))fail('Sem permissão para sincronizar este quadro.',403);
    if(await this.db.one('SELECT 1 FROM record_card_links WHERE board_id=$1',[boardId]))fail('A sincronização Trello é exclusiva de quadros de cartões comuns.',409);
  }
  async available(boardId:string,userId:string){
    await this.authorizeBoard(boardId,userId,true);
    const boards=await this.client.request<TrelloBoard[]>('members/me/boards','GET',{fields:'name,url,closed'});
    return boards.filter(board=>!board.closed).map(board=>({id:board.id,name:board.name,url:board.url||null}));
  }
  async connections(boardId:string,userId:string){
    await this.authorizeBoard(boardId,userId);
    return this.db.query(`SELECT c.id,c.trello_board_id,c.trello_board_name,c.enabled,c.last_synced_at,c.last_error,c.created_at,
      (SELECT count(*)::int FROM trello_create_attempts a WHERE a.connection_id=c.id) AS pending_creates
      FROM trello_connections c WHERE c.board_id=$1 ORDER BY c.created_at`,[boardId]);
  }
  async connect(boardId:string,userId:string,source:unknown){
    await this.authorizeBoard(boardId,userId,true);
    const remote=await this.client.request<TrelloBoard>(`boards/${trelloId(source,'Quadro do Trello')}`,'GET',{fields:'name,closed'});
    if(remote.closed)fail('Não é possível conectar um quadro Trello fechado.',409);
    const id=trelloId(remote.id,'Quadro do Trello');
    const connection=await this.db.one<Connection>(`INSERT INTO trello_connections(board_id,trello_board_id,trello_board_name,created_by) VALUES($1,$2,$3,$4)
      ON CONFLICT(board_id,trello_board_id) DO UPDATE SET enabled=true,trello_board_name=EXCLUDED.trello_board_name
      RETURNING *`,[boardId,id,remote.name.slice(0,160),userId]);
    return this.db.one('SELECT id,trello_board_id,trello_board_name,enabled,last_synced_at,last_error,created_at FROM trello_connections WHERE id=$1',[connection!.id]);
  }
  async disconnect(boardId:string,userId:string,id:string){
    await this.authorizeBoard(boardId,userId,true);
    const client=await this.db.pool.connect();
    try{return await transaction(client,async()=>{
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[connectionLock(id)]);
      const removed=await client.query('DELETE FROM trello_connections WHERE id=$1 AND board_id=$2 RETURNING id',[id,boardId]);
      if(!removed.rowCount)fail('Conexão Trello não encontrada.',404);
      return {ok:true};
    });}finally{client.release();}
  }
  async syncBoard(boardId:string,userId:string){
    await this.authorizeBoard(boardId,userId,true);
    const rows=await this.db.query<{id:string}>('SELECT id FROM trello_connections WHERE board_id=$1 AND enabled',[boardId]);
    const connections=[];let failure:unknown;
    for(const row of rows){try{connections.push(await this.sync(row.id));}catch(error){failure??=error;}}
    if(failure)throw failure;
    return {connections};
  }
  private async listBoard(listId:string){
    const row=await this.db.one<{board_id:string}>('SELECT board_id FROM lists WHERE id=$1 AND archived_at IS NULL',[listId]);
    if(!row)return fail('Lista não encontrada.',404);
    return row.board_id;
  }
  async listOptions(listId:string,userId:string){
    const boardId=await this.listBoard(listId);
    await this.authorizeBoard(boardId,userId,true);
    const connections=await this.db.query<Connection>('SELECT * FROM trello_connections WHERE board_id=$1 AND enabled ORDER BY created_at',[boardId]);
    return Promise.all(connections.map(async connection=>{
      const lists=await this.client.request<TrelloList[]>(`boards/${connection.trello_board_id}/lists`,'GET',{fields:'name,closed,pos',filter:'open'});
      const mapping=await this.db.one<{trello_list_id:string}>('SELECT trello_list_id FROM trello_list_mappings WHERE connection_id=$1 AND orbit_list_id=$2',[connection.id,listId]);
      return {connection_id:connection.id,trello_board_name:connection.trello_board_name,mapped_list_id:mapping?.trello_list_id||null,lists:lists.filter(item=>!item.closed).map(item=>({id:item.id,name:item.name}))};
    }));
  }
  async mapList(listId:string,userId:string,connectionValue:unknown,remoteValue:unknown){
    const boardId=await this.listBoard(listId);
    await this.authorizeBoard(boardId,userId,true);
    const removing=connectionValue===null||connectionValue===''||remoteValue===null||remoteValue==='';
    let connection:Connection|null=null;
    let remote:TrelloList|null=null;
    if(!removing){
      if(typeof connectionValue!=='string')fail('Conexão Trello inválida.');
      connection=await this.db.one<Connection>('SELECT * FROM trello_connections WHERE id=$1 AND board_id=$2 AND enabled',[connectionValue,boardId]);
      if(!connection)return fail('Conexão Trello não encontrada.',404);
      const remoteId=trelloId(remoteValue,'Lista do Trello');
      remote=await this.client.request<TrelloList>(`lists/${remoteId}`,'GET',{fields:'name,closed,idBoard'});
      if(remote.closed||remote.id!==remoteId||remote.idBoard!==connection.trello_board_id)return fail('A lista não pertence ao quadro Trello selecionado ou está fechada.',409);
    }
    const client=await this.db.pool.connect();
    try{await transaction(client,async()=>{
      // Serialize changes of one local list, then lock its current and requested connections.
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`orbit-trello-list:${listId}`]);
      const current=(await client.query<{connection_id:string}>('SELECT connection_id FROM trello_list_mappings WHERE orbit_list_id=$1',[listId])).rows;
      for(const id of [...new Set([...current.map(row=>row.connection_id),...(connection?[connection.id]:[])])].sort())
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[connectionLock(id)]);
      const list=(await client.query('SELECT id FROM lists WHERE id=$1 AND board_id=$2 AND archived_at IS NULL FOR UPDATE',[listId,boardId])).rows[0];
      if(!list)fail('A lista mudou durante o vínculo.',409);
      if(connection&&remote){
        const stillValid=(await client.query('SELECT id FROM trello_connections WHERE id=$1 AND board_id=$2 AND enabled',[connection.id,boardId])).rows[0];
        if(!stillValid)fail('Conexão Trello não encontrada.',404);
        const used=(await client.query('SELECT orbit_list_id FROM trello_list_mappings WHERE connection_id=$1 AND trello_list_id=$2 AND orbit_list_id<>$3',[connection.id,remote.id,listId])).rows[0];
        if(used)fail('Esta lista do Trello já está vinculada a outra coluna local.',409);
      }
      await client.query('DELETE FROM trello_list_mappings WHERE orbit_list_id=$1',[listId]);
      if(connection&&remote)await client.query('INSERT INTO trello_list_mappings(connection_id,trello_list_id,trello_list_name,orbit_list_id) VALUES($1,$2,$3,$4)',[connection.id,remote.id,remote.name.slice(0,160),listId]);
    });}finally{client.release();}
    if(connection)await this.sync(connection.id);
    return {ok:true,mapped_list_id:remote?.id??null};
  }

  private async labels(client:PoolClient,boardId:string,source:string){
    const ids:string[]=[];
    for(const [name,color] of new Map([['trello','blue_dark'],[source,'green_dark']])){
      const existing=(await client.query<{id:string}>('SELECT id FROM labels WHERE board_id=$1 AND name=$2 LIMIT 1',[boardId,name])).rows[0];
      if(existing){
        await client.query('UPDATE labels SET color=$3 WHERE id=$1 AND board_id=$2 AND color IS DISTINCT FROM $3',[existing.id,boardId,color]);
        ids.push(existing.id);
      }else ids.push((await client.query<{id:string}>('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[boardId,name,color])).rows[0].id);
    }
    return ids;
  }
  private async pullCard(client:PoolClient,connection:Connection,listId:string,remote:TrelloCard,index:number,labelIds:string[]){
    const id=trelloId(remote.id,'Cartão do Trello'),remoteActivity=activity(remote.dateLastActivity);
    if(!remoteActivity)return fail('O Trello não informou a versão da alteração do cartão.',502);
    const due=remote.due&&Number.isFinite(Date.parse(remote.due))?new Date(remote.due):null;
    return transaction(client,async()=>{
      const list=(await client.query('SELECT id FROM lists WHERE id=$1 AND board_id=$2 AND archived_at IS NULL',[listId,connection.board_id])).rows[0];
      if(!list)return false;
      const mapping=(await client.query<{orbit_card_id:string;last_trello_activity:Date|null;last_orbit_update:string|null}>('SELECT orbit_card_id,last_trello_activity,last_orbit_update::text FROM trello_card_mappings WHERE connection_id=$1 AND trello_card_id=$2',[connection.id,id])).rows[0];
      if(mapping?.last_trello_activity&&remoteActivity<=mapping.last_trello_activity)return false;
      let card:{id:string;updated_at:string}|undefined;
      if(mapping){
        // Never move a mapped card back from another board or overwrite a record or credential.
        const local=(await client.query<{id:string;local_changed:boolean}>(`SELECT c.id,COALESCE(c.updated_at>$3::timestamptz,false) AS local_changed FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND l.board_id=$2 AND ${eligibleCard} FOR UPDATE OF c`,[mapping.orbit_card_id,connection.board_id,mapping.last_orbit_update])).rows[0];
        if(!local||local.local_changed)return false;
        card=(await client.query<{id:string;updated_at:string}>(`UPDATE cards SET list_id=$2,title=$3,description=$4,due_date=$5,position=$6,archived_at=$7,updated_at=now() WHERE id=$1 RETURNING id,updated_at::text`,[local.id,listId,remote.name.slice(0,300),remote.desc||'',due,index,remote.closed?new Date():null])).rows[0];
        await client.query('UPDATE trello_card_mappings SET last_trello_activity=$3,last_orbit_update=$4 WHERE connection_id=$1 AND trello_card_id=$2',[connection.id,id,remoteActivity,card.updated_at]);
      }else{
        card=(await client.query<{id:string;updated_at:string}>(`INSERT INTO cards(list_id,title,description,due_date,position,archived_at) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,updated_at::text`,[listId,remote.name.slice(0,300),remote.desc||'',due,index,remote.closed?new Date():null])).rows[0];
        await client.query('INSERT INTO trello_card_mappings(connection_id,trello_card_id,orbit_card_id,last_trello_activity,last_orbit_update) VALUES($1,$2,$3,$4,$5)',[connection.id,id,card.id,remoteActivity,card.updated_at]);
      }
      for(const label of labelIds)await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[card.id,label]);
      return true;
    });
  }
  private async finalizeCreate(client:PoolClient,connection:Connection,attempt:CreateAttempt){
    if(!attempt.remote_card_id)fail('Criação Trello sem confirmação. Concilie o cartão antes de repetir.',409);
    await transaction(client,async()=>{
      const local=(await client.query(`SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id JOIN trello_list_mappings lm ON lm.connection_id=$1 AND lm.orbit_list_id=l.id
        WHERE c.id=$2 AND l.board_id=$3 AND l.archived_at IS NULL AND ${eligibleCard} FOR UPDATE OF c`,[connection.id,attempt.orbit_card_id,connection.board_id])).rows[0];
      if(!local)fail('O cartão deixou o escopo sincronizado. Preserve a criação pendente até corrigir o vínculo.',409);
      await client.query('INSERT INTO trello_card_mappings(connection_id,trello_card_id,orbit_card_id,last_trello_activity,last_orbit_update) VALUES($1,$2,$3,$4,$5)',[connection.id,attempt.remote_card_id,attempt.orbit_card_id,attempt.remote_activity_at,attempt.orbit_updated_at]);
      await client.query('DELETE FROM trello_create_attempts WHERE connection_id=$1 AND orbit_card_id=$2',[connection.id,attempt.orbit_card_id]);
    });
  }
  private async pushPending(client:PoolClient,connection:Connection){
    const attempts=(await client.query<CreateAttempt>('SELECT orbit_card_id,orbit_updated_at::text,remote_card_id,remote_activity_at FROM trello_create_attempts WHERE connection_id=$1 ORDER BY created_at',[connection.id])).rows;
    // A lost POST response must never trigger a second remote creation or pull a duplicate.
    if(attempts.some(attempt=>!attempt.remote_card_id))fail('Criação Trello sem confirmação. Concilie o cartão antes de repetir.',409);
    for(const attempt of attempts)await this.finalizeCreate(client,connection,attempt);
    const cards=(await client.query<PendingCard>(`SELECT c.id,c.title,c.description,c.due_date,c.archived_at,c.updated_at::text,c.card_revision,m.trello_card_id,m.last_orbit_update::text,lm.trello_list_id
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN trello_list_mappings lm ON lm.orbit_list_id=l.id AND lm.connection_id=$1
      LEFT JOIN trello_card_mappings m ON m.orbit_card_id=c.id AND m.connection_id=$1
      WHERE l.board_id=$2 AND l.archived_at IS NULL AND ${eligibleCard}
      AND (m.trello_card_id IS NULL OR m.last_orbit_update IS NULL OR c.updated_at>m.last_orbit_update)`,[connection.id,connection.board_id])).rows;
    for(const card of cards){
      await this.authorizeBoard(connection.board_id,connection.created_by,true);
      // Recheck the source identity and scope immediately before exporting.
      const current=(await client.query(`SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id JOIN trello_list_mappings lm ON lm.orbit_list_id=l.id AND lm.connection_id=$1
        LEFT JOIN trello_card_mappings m ON m.orbit_card_id=c.id AND m.connection_id=$1
        WHERE l.board_id=$2 AND l.archived_at IS NULL AND c.id=$3 AND c.card_revision=$4
        AND m.trello_card_id IS NOT DISTINCT FROM $5 AND lm.trello_list_id=$6 AND ${eligibleCard}`,
        [connection.id,connection.board_id,card.id,card.card_revision,card.trello_card_id,card.trello_list_id])).rows[0];
      if(!current)continue;
      const data={name:card.title,desc:card.description||'',due:card.due_date?card.due_date.toISOString():'',closed:String(Boolean(card.archived_at)),idList:trelloId(card.trello_list_id,'Lista do Trello')};
      if(card.trello_card_id){
        const remote=await this.client.request<TrelloCard>(`cards/${trelloId(card.trello_card_id,'Cartão do Trello')}`,'PUT',data);
        await client.query('UPDATE trello_card_mappings SET last_orbit_update=$3,last_trello_activity=COALESCE($4,last_trello_activity) WHERE connection_id=$1 AND trello_card_id=$2',[connection.id,card.trello_card_id,card.updated_at,activity(remote.dateLastActivity)]);
        continue;
      }
      this.client.assertConfigured();
      await client.query('INSERT INTO trello_create_attempts(connection_id,orbit_card_id,orbit_updated_at) VALUES($1,$2,$3)',[connection.id,card.id,card.updated_at]);
      let remote:TrelloCard;
      try{remote=await this.client.request<TrelloCard>('cards','POST',data);}
      catch(error){
        if(error instanceof TrelloRequestError&&error.outcome==='rejected')await client.query('DELETE FROM trello_create_attempts WHERE connection_id=$1 AND orbit_card_id=$2',[connection.id,card.id]);
        throw error;
      }
      const id=trelloId(remote.id,'Cartão do Trello'),remoteActivity=activity(remote.dateLastActivity);
      await client.query('UPDATE trello_create_attempts SET remote_card_id=$3,remote_activity_at=$4 WHERE connection_id=$1 AND orbit_card_id=$2',[connection.id,card.id,id,remoteActivity]);
      await this.finalizeCreate(client,connection,{orbit_card_id:card.id,orbit_updated_at:card.updated_at,remote_card_id:id,remote_activity_at:remoteActivity});
    }
    return cards.length>0||attempts.length>0;
  }
  async pendingCreates(boardId:string,userId:string,id:string){
    await this.authorizeBoard(boardId,userId,true);
    return this.db.query(`SELECT a.orbit_card_id,a.created_at,a.remote_card_id,
      CASE WHEN l.board_id=$2 AND ${eligibleCard} THEN c.title ELSE NULL END AS card_title
      FROM trello_create_attempts a JOIN trello_connections tc ON tc.id=a.connection_id JOIN cards c ON c.id=a.orbit_card_id JOIN lists l ON l.id=c.list_id
      WHERE tc.id=$1 AND tc.board_id=$2 ORDER BY a.created_at`,[id,boardId]);
  }
  async reconcileCreate(boardId:string,userId:string,id:string,body:Record<string,unknown>){
    await this.authorizeBoard(boardId,userId,true);
    if(typeof body.card_id!=='string')fail('Cartão inválido.');
    const client=await this.db.pool.connect();
    try{
      await client.query('SELECT pg_advisory_lock(hashtext($1))',[connectionLock(id)]);
      const connection=(await client.query<Connection>('SELECT * FROM trello_connections WHERE id=$1 AND board_id=$2 AND enabled',[id,boardId])).rows[0];
      if(!connection)return fail('Conexão Trello não encontrada.',404);
      await this.authorizeBoard(boardId,connection.created_by,true);
      const attempt=(await client.query<CreateAttempt&{trello_list_id:string}>(`SELECT a.orbit_card_id,a.orbit_updated_at::text,a.remote_card_id,a.remote_activity_at,lm.trello_list_id FROM trello_create_attempts a
        JOIN cards c ON c.id=a.orbit_card_id JOIN lists l ON l.id=c.list_id JOIN trello_list_mappings lm ON lm.connection_id=a.connection_id AND lm.orbit_list_id=l.id
        WHERE a.connection_id=$1 AND a.orbit_card_id=$2 AND l.board_id=$3 AND ${eligibleCard}`,[id,body.card_id,boardId])).rows[0];
      if(!attempt)return fail('Criação pendente não encontrada.',404);
      if(body.confirm_not_created===true&&body.trello_card_id===undefined){
        if(attempt.remote_card_id)fail('Já existe cartão Trello confirmado para esta criação.',409);
        await client.query('DELETE FROM trello_create_attempts WHERE connection_id=$1 AND orbit_card_id=$2',[id,attempt.orbit_card_id]);
        return {ok:true,status:'retry_authorized'};
      }
      const remoteId=trelloId(body.trello_card_id,'Cartão do Trello');
      if(attempt.remote_card_id&&attempt.remote_card_id!==remoteId)fail('O identificador diverge da criação confirmada.',409);
      const remote=await this.client.request<TrelloCard>(`cards/${remoteId}`,'GET',{fields:'idList,dateLastActivity'});
      if(remote.id!==remoteId||remote.idList!==attempt.trello_list_id)fail('O cartão Trello não pertence à lista vinculada.',409);
      await this.finalizeCreate(client,connection,{...attempt,remote_card_id:remoteId,remote_activity_at:activity(remote.dateLastActivity)});
      return {ok:true,status:'linked'};
    }finally{
      await client.query('SELECT pg_advisory_unlock(hashtext($1))',[connectionLock(id)]).catch(()=>undefined);
      client.release();
    }
  }
  async sync(id:string){
    if(!this.plugins.isEnabled('trello'))return {id,status:'disabled'};
    if(this.syncing.has(id))return {id,status:'running'};
    if(this.syncing.size>=2)return {id,status:'busy'};
    this.syncing.add(id);
    let client:PoolClient|undefined,locked=false;
    try{
      client=await this.db.pool.connect();
      locked=Boolean((await client.query<{locked:boolean}>('SELECT pg_try_advisory_lock(hashtext($1)) AS locked',[connectionLock(id)])).rows[0]?.locked);
      if(!locked)return {id,status:'running'};
      const connection=(await client.query<Connection>('SELECT * FROM trello_connections WHERE id=$1 AND enabled',[id])).rows[0];
      if(!connection)return {id,status:'disabled'};
      await this.authorizeBoard(connection.board_id,connection.created_by,true);
      const pushed=await this.pushPending(client,connection);
      const mappings=(await client.query<{trello_list_id:string;orbit_list_id:string}>(`SELECT m.trello_list_id,m.orbit_list_id FROM trello_list_mappings m JOIN lists l ON l.id=m.orbit_list_id WHERE m.connection_id=$1 AND l.board_id=$2 AND l.archived_at IS NULL`,[id,connection.board_id])).rows;
      const labelIds=mappings.length?await this.labels(client,connection.board_id,connection.trello_board_name):[];
      if(labelIds.length)await client.query(`INSERT INTO card_labels(card_id,label_id)
        SELECT m.orbit_card_id,u.label_id FROM trello_card_mappings m JOIN cards c ON c.id=m.orbit_card_id JOIN lists l ON l.id=c.list_id
        CROSS JOIN unnest($3::uuid[]) AS u(label_id) WHERE m.connection_id=$1 AND l.board_id=$2 AND ${eligibleCard} ON CONFLICT DO NOTHING`,[id,connection.board_id,labelIds]);
      let cardCount=0,changed=false;
      for(const mapping of mappings){
        await this.authorizeBoard(connection.board_id,connection.created_by,true);
        const remoteCards=await this.client.request<TrelloCard[]>(`lists/${trelloId(mapping.trello_list_id,'Lista do Trello')}/cards`,'GET',{fields:'name,desc,due,closed,dateLastActivity,pos',filter:'all'});
        for(let index=0;index<remoteCards.length;index++)if(await this.pullCard(client,connection,mapping.orbit_list_id,remoteCards[index],index,labelIds))changed=true;
        cardCount+=remoteCards.length;
      }
      await client.query('UPDATE trello_connections SET last_synced_at=now(),last_error=NULL WHERE id=$1',[id]);
      if(changed||pushed)this.events.boardChanged(connection.board_id,changed?'trello':'orbit');
      return {id,status:'ok',lists:mappings.length,cards:cardCount};
    }catch(error){
      const message=error instanceof HttpException?error.message:'Falha local na sincronização Trello.';
      if(locked)await client?.query('UPDATE trello_connections SET last_error=$2 WHERE id=$1',[id,message.slice(0,1000)]).catch(()=>undefined);
      throw error;
    }finally{
      if(locked)await client?.query('SELECT pg_advisory_unlock(hashtext($1))',[connectionLock(id)]).catch(()=>undefined);
      client?.release();this.syncing.delete(id);
    }
  }
  async tick(){
    if(this.tickActive||!this.plugins.isEnabled('trello')||!this.client.configured())return;
    this.tickActive=true;
    try{
      const rows=await this.db.query<{id:string}>('SELECT id FROM trello_connections WHERE enabled ORDER BY id');
      for(const row of rows)await this.sync(row.id).catch(()=>undefined);
    }finally{this.tickActive=false;}
  }
  async connectDefault(){
    const board=process.env.TRELLO_DEFAULT_ORBIT_BOARD_ID,source=process.env.TRELLO_DEFAULT_BOARD_ID;
    if(!this.plugins.isEnabled('trello')||!board||!source||!this.client.configured())return;
    const target=await this.db.one<{owner_id:string}>('SELECT owner_id FROM boards WHERE id=$1',[board]);
    if(target)await this.connect(board,target.owner_id,source);
  }
}
