import { Body, Controller, Get, HttpException, Inject, Param, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { Db } from "../db";
import { AccessService } from "../access/access";
import { nextOccurrence, recurrenceOptions } from "../card-rules";
import { CARDS_HOST_ADAPTER, type CardsHostAdapter, type CardsHostTransaction } from "./cards-host.contract";
import { resolvePromptPeriod } from "./prompts/assistant-engine";
import { enqueueOperationalDomainEvent } from "./prompts/operational-agent-events";

const uuid=(value:unknown):value is string=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
type TaskRow={id:string;card_revision:number;list_id:string;board_id:string;title:string;description:string;due_date:Date|null;start_date:Date|null;reminder_minutes:number|null;recurrence:string|null;task_status:string;card_type_id:string|null;position:number};

/** Completion is an explicit Rumo task action. Repeating work is created once per source revision. */
export class RumoTaskCardsService {
  constructor(
    @Inject(Db) private readonly db:Db,
    @Inject(CARDS_HOST_ADAPTER) private readonly host:CardsHostAdapter,
  ){}

  private async task(cardId:string,ownerId:string,write=false):Promise<TaskRow>{
    if(!uuid(cardId))throw new HttpException("Cartão inválido.",400);
    const board=await this.host.resolveCardBoard(cardId,ownerId);
    if(!await this.host.boardPermission(board,ownerId,write?"boards.write":"boards.read"))throw new HttpException("Você não tem acesso a esta tarefa.",404);
    const row=await this.db.one<TaskRow>(`SELECT c.id,c.card_revision,c.list_id,l.board_id,c.title,c.description,c.due_date,c.start_date,c.reminder_minutes,c.recurrence,c.position,
      COALESCE(layout.data->'rumo-tasks-cards'->>'status','open') AS task_status,layout.card_type_id
      FROM cards c JOIN lists l ON l.id=c.list_id LEFT JOIN card_plugin_layouts layout ON layout.card_id=c.id
      WHERE c.id=$1 AND c.archived_at IS NULL`,[cardId]);
    if(!row||row.card_type_id!=="rumo-task")throw new HttpException("Cartão de tarefa não encontrado.",404);
    return row;
  }

  async get(cardId:string,ownerId:string){
    const task=await this.task(cardId,ownerId);
    const occurrence=await this.db.one<{generated_card_id:string|null;next_due_at:Date}>("SELECT generated_card_id,next_due_at FROM rumo_task_occurrences WHERE source_card_id=$1 AND source_card_revision=$2",[cardId,task.card_revision]);
    return {card_id:cardId,status:task.task_status,recurrence:task.recurrence,due_date:task.due_date,next_occurrence:occurrence||null};
  }

  async listForAssistant(ownerId:string,question:string){
    const period=resolvePromptPeriod(question);
    const candidates=await this.db.query<TaskRow>(`SELECT c.id,c.card_revision,c.list_id,l.board_id,c.title,c.description,c.due_date,c.start_date,c.reminder_minutes,c.recurrence,c.position,
      COALESCE(layout.data->'rumo-tasks-cards'->>'status','open') AS task_status,layout.card_type_id
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts layout ON layout.card_id=c.id
      WHERE c.archived_at IS NULL AND layout.card_type_id='rumo-task' AND COALESCE(layout.data->'rumo-tasks-cards'->>'status','open')='open'
        AND c.due_date IS NOT NULL AND c.due_date<$1::timestamptz
        AND c.due_date>=($2::timestamptz-interval '90 days')
      ORDER BY c.due_date,c.position,c.id LIMIT 100`,[period.end.toISOString(),period.start.toISOString()]);
    const allowed=await Promise.all(candidates.map(task=>this.host.boardPermission(task.board_id,ownerId,"boards.read")));
    return {period:period.label,tasks:candidates.filter((_task,index)=>allowed[index]).slice(0,50).map(task=>({id:task.id,title:task.title,status:task.task_status,due_date:task.due_date,recurrence:task.recurrence,overdue:Boolean(task.due_date&&new Date(task.due_date)<period.start)}))};
  }

  async completedEvent(cardId:string,ownerId:string,sourceRevision:number){
    const task=await this.task(cardId,ownerId);
    const completed=await this.db.one<{generated_card_id:string|null;next_due_at:Date|null}>("SELECT generated_card_id,next_due_at FROM rumo_task_occurrences WHERE source_card_id=$1 AND source_card_revision=$2",[cardId,sourceRevision]);
    if(!completed)throw new HttpException("Evento de conclusão não encontrado.",404);
    return {cardId,sourceRevision,currentRevision:task.card_revision,currentTitle:task.title,currentStatus:task.task_status,nextCardId:completed.generated_card_id,nextDueAt:completed.next_due_at};
  }
  async complete(cardId:string,ownerId:string,body:unknown){
    if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(key=>key!=="expected_card_revision")||!Number.isSafeInteger((body as Record<string,unknown>).expected_card_revision)||Number((body as Record<string,unknown>).expected_card_revision)<1)
      throw new HttpException("Informe somente a revisão atual do cartão.",400);
    const expected=Number((body as Record<string,unknown>).expected_card_revision);
    const task=await this.task(cardId,ownerId,true);
    let nextId:string|null=null;let nextDue:Date|null=null;
    const result=await this.host.transaction(async(client:CardsHostTransaction)=>{
      const locked=(await client.query<TaskRow>(`SELECT c.id,c.card_revision,c.list_id,l.board_id,c.title,c.description,c.due_date,c.start_date,c.reminder_minutes,c.recurrence,c.position,
        COALESCE(layout.data->'rumo-tasks-cards'->>'status','open') AS task_status,layout.card_type_id
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts layout ON layout.card_id=c.id
        WHERE c.id=$1 AND c.archived_at IS NULL FOR UPDATE OF c`,[cardId])).rows[0];
      if(!locked||locked.card_type_id!=="rumo-task")throw new HttpException("Cartão de tarefa não encontrado.",404);
      if(Number(locked.card_revision)!==expected)throw new HttpException("A tarefa mudou. Atualize o cartão antes de concluir.",409);
      const prior=(await client.query<{generated_card_id:string|null;next_due_at:Date}>("SELECT generated_card_id,next_due_at FROM rumo_task_occurrences WHERE source_card_id=$1 AND source_card_revision=$2",[cardId,expected])).rows[0];
      if(prior){nextId=prior.generated_card_id;nextDue=prior.next_due_at;return {card_id:cardId,status:"completed" as const,next_card_id:nextId,next_due_at:nextDue,idempotent:true};}
      if(locked.task_status==="completed")throw new HttpException("Esta tarefa já foi concluída.",409);
      await client.query(`UPDATE card_plugin_layouts SET data=jsonb_set(data,'{rumo-tasks-cards,status}','"completed"'::jsonb,true),updated_at=now() WHERE card_id=$1`,[cardId]);
      if(locked.recurrence){
        if(!recurrenceOptions.has(locked.recurrence)||!locked.due_date)throw new HttpException("Configure uma recorrência e vencimento válidos antes de concluir.",409);
        nextDue=nextOccurrence(new Date(locked.due_date),locked.recurrence);
        const inserted=(await client.query<{id:string}>(`INSERT INTO cards(list_id,title,description,position,due_date,reminder_minutes,recurrence,completed,kind)
          SELECT $1,$2,$3,COALESCE(MAX(position)+1,0),$4,$5,$6,false,'normal' FROM cards WHERE list_id=$1 AND archived_at IS NULL RETURNING id`,
          [locked.list_id,locked.title,locked.description,nextDue,locked.reminder_minutes,locked.recurrence])).rows[0];
        if(!inserted)throw new Error("Não foi possível criar a próxima ocorrência da tarefa.");
        nextId=inserted.id;
        await client.query(`INSERT INTO card_plugin_layouts(card_id,plugin_ids,data,card_type_id)
          SELECT $1,plugin_ids,jsonb_set(data,'{rumo-tasks-cards,status}','"open"'::jsonb,true),card_type_id
          FROM card_plugin_layouts WHERE card_id=$2`,[nextId,cardId]);
        await client.query("INSERT INTO card_assignees(card_id,user_id) SELECT $1,user_id FROM card_assignees WHERE card_id=$2 ON CONFLICT DO NOTHING",[nextId,cardId]);
        await client.query("INSERT INTO card_labels(card_id,label_id) SELECT $1,label_id FROM card_labels WHERE card_id=$2 ON CONFLICT DO NOTHING",[nextId,cardId]);
        const groups=(await client.query<{id:string;title:string;position:number}>("SELECT id,title,position FROM checklists WHERE card_id=$1 ORDER BY position",[cardId])).rows;
        for(const group of groups){
          const copy=(await client.query<{id:string}>("INSERT INTO checklists(card_id,title,position) VALUES($1,$2,$3) RETURNING id",[nextId,group.title,group.position])).rows[0];
          if(copy)await client.query(`INSERT INTO checklist_items(card_id,checklist_id,text,completed,position,due_date)
            SELECT $1,$2,text,false,position,due_date FROM checklist_items WHERE checklist_id=$3 ORDER BY position,id`,[nextId,copy.id,group.id]);
        }
      }
      await client.query("INSERT INTO rumo_task_occurrences(source_card_id,source_card_revision,next_due_at,generated_card_id) VALUES($1,$2,$3,$4)",[cardId,expected,nextDue,nextId]);
      await enqueueOperationalDomainEvent(client,{ownerId,namespace:'rumo-assistant',eventType:'rumo.task.completed',eventKey:`${cardId}:${expected}`,resourceId:cardId,resourceRevision:expected});
      return {card_id:cardId,status:"completed" as const,next_card_id:nextId,next_due_at:nextDue,idempotent:false};
    });
    if(result.idempotent)return result;
    this.host.boardChanged(task.board_id,"rumo-task-completed");
    await this.host.record(ownerId,task.board_id,cardId,"card_updated","concluiu uma tarefa");
    if(nextId)await this.host.record(ownerId,task.board_id,nextId,"card_updated","criou a próxima ocorrência da tarefa");
    return result;
  }
}

@Controller("cards/:cardId/tasks")
export class RumoTaskCardsController{
  constructor(@Inject(RumoTaskCardsService) private readonly service:RumoTaskCardsService,@Inject(AccessService) private readonly access:AccessService){}
  private async owner(req:Request){const token=String(req.headers.authorization||"").replace(/^Bearer /,"");return(await this.access.authenticate(token)).id}
  @Get() async get(@Req() req:Request,@Param("cardId") card:string){return this.service.get(card,await this.owner(req))}
  @Post("complete") async complete(@Req() req:Request,@Param("cardId") card:string,@Body() body:unknown){return this.service.complete(card,await this.owner(req),body)}
}
