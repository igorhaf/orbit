/** Host-normalized fields for the generic Cards update pipeline. */
export type CardsUpdateFields = {
  id: string;
  title: string;
  description: string;
  startDate: Date | null;
  dueDate: Date | null;
  reminderMinutes: number | null;
  recurrence: string | null;
  listId: string;
  position: number;
  kind: string;
  targetBoardId: unknown;
  linkUrl: unknown;
  scheduleStart: Date | null;
  scheduleEnd: Date | null;
  scheduleAllDay: boolean;
  scheduleTimeZone: string | null;
  expectedRevision: number | null;
  restoreArchived?: boolean;
};

/** Host-provided parsing and policy values keep generic scheduling independent of HTTP and product behavior. */
export type CardsSchedulePolicy = {
  fail(message:string):never;
  value(value:unknown,name:string,max:number):string;
  optionalText(value:unknown,max:number):string;
  optionalDate(value:unknown):Date|null;
  dueDateFromTitle(title:string):Date|null;
  recurrenceOptions:ReadonlySet<string>;
  reminderOptions:ReadonlySet<number>;
};

export function normalizeCardsScheduleUpdate(original:Record<string,unknown>,body:Record<string,unknown>,title:string,kind:string,policy:CardsSchedulePolicy){
  const {fail,value,optionalText,optionalDate,dueDateFromTitle,recurrenceOptions,reminderOptions}=policy;
    let scheduleStart=original.schedule_start_at as Date|null;
    let scheduleEnd=original.schedule_end_at as Date|null;
    let scheduleAllDay=original.schedule_all_day as boolean;
    let scheduleTimeZone=original.schedule_time_zone as string|null;
    if(body.schedule!==undefined){
      if(body.schedule===null){scheduleStart=null;scheduleEnd=null;scheduleAllDay=false;scheduleTimeZone=null}
      else{
        if(typeof body.schedule!=='object'||Array.isArray(body.schedule))fail('Agendamento inválido.');
        const schedule=body.schedule as Record<string,unknown>;
        scheduleStart=optionalDate(schedule.startAt);
        if(!scheduleStart)fail('Informe o início do agendamento.');
        const requiredStart=scheduleStart as Date;
        scheduleEnd=optionalDate(schedule.endAt);
        if(scheduleEnd&&scheduleEnd<requiredStart)fail('O fim do agendamento deve ser posterior ao início.');
        if(schedule.allDay!==undefined&&typeof schedule.allDay!=='boolean')fail('Tipo de agendamento inválido.');
        scheduleAllDay=schedule.allDay===true;
        scheduleTimeZone=schedule.timeZone===undefined||schedule.timeZone===null||schedule.timeZone===''?null:value(schedule.timeZone,'Fuso horário',100);
        if(scheduleTimeZone){try{Intl.DateTimeFormat('pt-BR',{timeZone:scheduleTimeZone})}catch{fail('Fuso horário inválido.')}}
      }
    }
    let dueDate: Date | null=body.due_date===undefined?original.due_date as Date | null:optionalDate(body.due_date);
    const startDate: Date | null=body.start_date===undefined?original.start_date as Date | null:optionalDate(body.start_date);
    if(body.schedule_start_at!==undefined)scheduleStart=optionalDate(body.schedule_start_at);
    if(body.schedule_end_at!==undefined)scheduleEnd=optionalDate(body.schedule_end_at);
    if(body.schedule_all_day!==undefined){if(typeof body.schedule_all_day!=='boolean')fail('Configuração all-day inválida.');scheduleAllDay=body.schedule_all_day as boolean}
    if(body.schedule_time_zone!==undefined)scheduleTimeZone=body.schedule_time_zone===null||body.schedule_time_zone===''?null:optionalText(body.schedule_time_zone,100);
    const scheduleAssigned=body.schedule_start_at!==undefined||(body.schedule!==undefined&&body.schedule!==null);
    if(scheduleAssigned&&scheduleStart&&(body.due_date===undefined||body.due_date===null||body.due_date===''))dueDate=new Date(scheduleStart);
    if(scheduleStart&&scheduleEnd&&scheduleEnd<scheduleStart)fail('O fim do agendamento deve ser posterior ao início.');
    if(scheduleTimeZone)try{new Intl.DateTimeFormat('pt-BR',{timeZone:scheduleTimeZone}).format()}catch{fail('Fuso horário inválido.');}
    if (body.title!==undefined && body.due_date===undefined && !dueDate && kind==='normal') dueDate=dueDateFromTitle(title);
    const recurrence=body.recurrence===undefined?original.recurrence as string | null:body.recurrence===null||body.recurrence===''?null:value(body.recurrence,'Recorrência',16);
    if (recurrence && !recurrenceOptions.has(recurrence)) fail('Recorrência inválida.');
    let reminder=body.reminder_minutes===undefined?original.reminder_minutes as number | null:body.reminder_minutes;
    if (reminder!==null && !reminderOptions.has(reminder as number)) fail('Lembrete inválido.');
    if (!dueDate) { reminder=null; if (recurrence) fail('Defina um vencimento para repetir o cartão.'); }
    if (startDate && dueDate && startDate>dueDate) fail('A data inicial deve preceder o vencimento.');
  return {scheduleStart,scheduleEnd,scheduleAllDay,scheduleTimeZone,dueDate,startDate,scheduleAssigned,recurrence,reminder:reminder as number|null};
}

export type CardsUpdateHost = {
  one<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    args?: unknown[],
  ): Promise<T | null>;
};

export type CardsUpdateHooks<T> = {
  /** Host-provided events, notifications, AI autorun or audit effects. */
  afterPersist?: (card: T) => Promise<void>;
};

export function getCardUpdateDiff(input: {
  previousListId: string;
  nextListId: string;
  title: string;
  titleProvided: boolean;
  descriptionProvided: boolean;
  dueDateProvided: boolean;
  startDateProvided: boolean;
  scheduleProvided: boolean;
  scheduleStartProvided: boolean;
  scheduleEndProvided: boolean;
  scheduleAssigned: boolean;
  previousRevision: unknown;
  nextRevision: unknown;
}) {
  const moved = input.previousListId !== input.nextListId;
  const hasActivity = input.titleProvided || input.descriptionProvided || input.dueDateProvided || input.startDateProvided ||
    input.scheduleProvided || input.scheduleStartProvided || input.scheduleEndProvided || moved;
  const action = moved ? 'moveu um cartão' : input.titleProvided ? `renomeou o cartão para ${input.title}` :
    input.dueDateProvided || input.scheduleAssigned ? 'alterou a data de um cartão' : 'atualizou um cartão';
  const revisionChanged = Number(input.nextRevision) !== Number(input.previousRevision);
  const contentEdited = input.titleProvided || input.descriptionProvided;
  return { moved, hasActivity, action, revisionChanged, shouldAutorun: contentEdited && revisionChanged };
}

/**
 * Persist a host-validated card update with the shared field mapping and
 * optimistic revision guard. Authorization, normalization and product effects
 * remain owned by the host.
 */
export async function updateCardWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsUpdateHost,
  fields: CardsUpdateFields,
  hooks: CardsUpdateHooks<T> = {},
): Promise<T | null> {
  const card = await host.one<T>(`UPDATE cards SET title=$2,description=$3,start_date=$4,due_date=$5,reminder_minutes=$6,
      recurrence=$7,completed=false,list_id=$8,position=$9,kind=$10,target_board_id=$11,link_url=$12,
      schedule_start_at=$13,schedule_end_at=$14,schedule_all_day=$15,schedule_time_zone=$16,
      archived_at=CASE WHEN $18::boolean THEN NULL ELSE archived_at END,updated_at=now()
      WHERE id=$1 AND ($17::integer IS NULL OR card_revision=$17) RETURNING *`,
  [fields.id,fields.title,fields.description,fields.startDate,fields.dueDate,fields.reminderMinutes,
    fields.recurrence,fields.listId,fields.position,fields.kind,fields.targetBoardId,fields.linkUrl,
    fields.scheduleStart,fields.scheduleEnd,fields.scheduleAllDay,fields.scheduleTimeZone,
    fields.expectedRevision,fields.restoreArchived===true]);
  if (card) await hooks.afterPersist?.(card);
  return card;
}

/** Persist mirror placement fields while the host retains membership and source-card policy. */
export async function updateMirrorCardWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsUpdateHost,
  input: { id: string; listId: string; position: number; expanded: boolean },
): Promise<T | null> {
  return host.one<T>('UPDATE cards SET list_id=$2,position=$3,mirror_expanded=$4,updated_at=now() WHERE id=$1 RETURNING *',
    [input.id,input.listId,input.position,input.expanded]);
}

type CardsEditRow=Record<string,unknown>&{mirror_source_id:string;position:number;mirror_expanded:boolean};
export type CardsEditHost=CardsSchedulePolicy&{
  fail(message:string,status?:number):never;
  uuid(value:string):string;
  validateFields(body:Record<string,unknown>):void;
  cardBoard(id:string,userId:string):Promise<string>;
  listBoard(id:string,userId:string):Promise<string>;
  classifyTitle(title:string,userId:string):Promise<{kind:string;targetBoardId:unknown;linkUrl:unknown}>;
  descriptionAfterTitleEdit(previousTitle:string,previousDescription:string,title:string,description?:string):string;
  assertCardTextSafe(text:string):void;
  activity(userId:string,boardId:string,cardId:string,action:string):Promise<void>;
  afterRevision?(id:string,userId:string,revision:number):Promise<unknown>;
};
export type CardsEditOptions={enqueueAutorun?:boolean;restoreArchived?:boolean};

/** The generic edit flow retains host authorization, validation and event effects. */
export async function editCardWithCardsPlugin(db:CardsUpdateHost,host:CardsEditHost,id:string,userId:string,body:Record<string,unknown>,options:CardsEditOptions={}):Promise<Record<string,unknown>|null>{
  const {fail,value,optionalText,optionalDate,uuid,descriptionAfterTitleEdit,dueDateFromTitle,recurrenceOptions,reminderOptions}=host;
    host.validateFields(body);
    const boardId = await host.cardBoard(id,userId);
    const original=await db.one<CardsEditRow>('SELECT * FROM cards WHERE id=$1',[id]);
    if (!original) return fail('Cartão não encontrado.',404);
    if(original.kind==='mirror'){
      const placementOnly=Object.keys(body).every(key=>['list_id','position','mirror_expanded'].includes(key));
      if(!placementOnly)return editCardWithCardsPlugin(db,host,original.mirror_source_id,userId,body);
      const listId=body.list_id===undefined?original.list_id as string:uuid(value(body.list_id,'Lista',36));
      if(listId!==original.list_id)await host.listBoard(listId,userId);
      const position=body.position===undefined?original.position:Number(body.position);
      if(!Number.isFinite(position)||position<0)fail('Posição inválida.');
      const expanded=body.mirror_expanded===undefined?original.mirror_expanded:body.mirror_expanded;
      if(typeof expanded!=='boolean')fail('Estado do espelho inválido.');
      return updateMirrorCardWithCardsPlugin(db,{id,listId,position,expanded:expanded as boolean});
    }
    const expectedRevision=body.expected_card_revision;
    if(expectedRevision!==undefined&&(!Number.isInteger(expectedRevision)||Number(expectedRevision)<1||Number(expectedRevision)>2147483647))fail('Revisão esperada inválida.');
    const title=body.title===undefined?original.title as string:value(body.title,'Título',300);
    host.assertCardTextSafe(title);
    const special=body.title===undefined||original.kind==='template'?null:await host.classifyTitle(title,userId);
    const kind=special?.kind||original.kind as string;
    if(['separator','board','link'].includes(kind)&&Object.keys(body).some(key=>!['title','list_id','position'].includes(key)))fail('Este tipo de cartão não possui detalhes editáveis.',409);
    if(['separator','board','link'].includes(kind)&&original.kind!==kind){
      const content=await db.one(`SELECT (c.description<>'' OR c.due_date IS NOT NULL OR c.start_date IS NOT NULL OR
        EXISTS(SELECT 1 FROM checklists WHERE card_id=c.id) OR
        EXISTS(SELECT 1 FROM card_labels WHERE card_id=c.id) OR EXISTS(SELECT 1 FROM card_assignees WHERE card_id=c.id) OR
        EXISTS(SELECT 1 FROM comments WHERE card_id=c.id)) AS has_content FROM cards c WHERE c.id=$1`,[id]);
      if(content?.has_content)fail('Crie um novo cartão para usar este tipo especial.',409);
    }
    const description=descriptionAfterTitleEdit(original.title as string,original.description as string,title,
      body.description===undefined?undefined:optionalText(body.description,1_000_000));
    host.assertCardTextSafe(description);
    const {scheduleStart,scheduleEnd,scheduleAllDay,scheduleTimeZone,dueDate,startDate,scheduleAssigned,recurrence,reminder}=normalizeCardsScheduleUpdate(original,body,title,kind,{fail,value,optionalText,optionalDate,dueDateFromTitle,recurrenceOptions,reminderOptions});
    const listId=body.list_id===undefined?original.list_id as string:uuid(value(body.list_id,'Lista',36));
    if (listId!==original.list_id && (await host.listBoard(listId,userId))!==boardId) fail('A lista pertence a outro quadro.');
    const position=body.position===undefined?original.position as number:Number(body.position);
    if (!Number.isFinite(position) || position<0) fail('Posição inválida.');
    const card=await updateCardWithCardsPlugin(db,{
      id,title,description,startDate,dueDate,reminderMinutes:reminder as number|null,recurrence,listId,position,kind,
      targetBoardId:special?special.targetBoardId:original.target_board_id,
      linkUrl:special?special.linkUrl:original.link_url,scheduleStart,scheduleEnd,scheduleAllDay,
      scheduleTimeZone,expectedRevision:expectedRevision===undefined?null:expectedRevision as number,restoreArchived:options.restoreArchived===true},{afterPersist:async card=>{
      const diff=getCardUpdateDiff({
        previousListId:String(original.list_id),nextListId:listId,title,
        titleProvided:body.title!==undefined,descriptionProvided:body.description!==undefined,
        dueDateProvided:body.due_date!==undefined,startDateProvided:body.start_date!==undefined,
        scheduleProvided:body.schedule!==undefined,scheduleStartProvided:body.schedule_start_at!==undefined,
        scheduleEndProvided:body.schedule_end_at!==undefined,scheduleAssigned,
        previousRevision:original.card_revision,nextRevision:card.card_revision,
      });
      if(diff.hasActivity){
        await host.activity(userId,boardId,id,diff.action);
      }
      if(options.enqueueAutorun!==false&&diff.shouldAutorun)await host.afterRevision?.(id,userId,Number(card.card_revision));
    }});
    if(!card)fail('O cartão mudou. Atualize antes de substituir a descrição.',409);
    return card;
}
