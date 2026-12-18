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
