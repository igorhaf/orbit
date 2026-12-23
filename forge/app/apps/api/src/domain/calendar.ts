import type { CalendarMutation } from '../calendar/types';
export class CalendarError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export function bad(message: string, status = 400): never {
  throw new CalendarError(message, status);
}
export const uid = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value))
    return bad('ID inválido.');
  return value;
};
export const instant = (value: unknown, label: string): Date => {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return bad(`${label} inválido.`);
  return new Date(value);
};
export function mutation(body: Record<string, unknown>, partial = false): Partial<CalendarMutation> {
  const result: Record<string, unknown> = {};
  if (!partial || body.title !== undefined) {
    const title = body.title;
    if (typeof title !== 'string' || !title.trim() || title.length > 500) return bad('Título inválido.');
    result.title = title.trim();
  }
  for (const key of ['description', 'location', 'timeZone'])
    if (body[key] !== undefined) {
      if (body[key] !== null && typeof body[key] !== 'string') return bad('Texto inválido.');
      result[key] = body[key];
    }
  for (const key of ['start', 'end'])
    if (body[key] !== undefined) result[key] = body[key] === null ? null : instant(body[key], key).toISOString();
  if (!partial && !result.start) return bad('Início obrigatório.');
  if (body.allDay !== undefined) {
    if (typeof body.allDay !== 'boolean') return bad('All-day inválido.');
    result.allDay = body.allDay;
  }
  if (body.attendees !== undefined) {
    if (
      !Array.isArray(body.attendees) ||
      body.attendees.some((x) => !x || typeof x !== 'object' || typeof (x as { email?: unknown }).email !== 'string')
    )
      return bad('Convidados inválidos.');
    result.attendees = body.attendees;
  }
  if (body.recurrence !== undefined) {
    if (!Array.isArray(body.recurrence) || body.recurrence.some((x) => typeof x !== 'string'))
      return bad('Recorrência inválida.');
    result.recurrence = body.recurrence;
  }
  if (body.conference !== undefined) result.conference = Boolean(body.conference);
  return result;
}

export type MirrorSettings = {
  auto_create_cards: boolean;
  target_board_id: string | null;
  target_list_id: string | null;
  update_linked_cards: boolean;
  archive_cancelled_cards: boolean;
  recurring_strategy: 'series' | 'occurrence';
};
export function sourcePatch(body: Record<string, unknown>) {
  for (const key of ['selected', 'visible', 'is_default'])
    if (body[key] !== undefined && typeof body[key] !== 'boolean') bad('Configuração inválida.');
  const settingKeys = ['auto_create_cards', 'update_linked_cards', 'archive_cancelled_cards'];
  for (const key of settingKeys)
    if (body[key] !== undefined && typeof body[key] !== 'boolean') bad('Configuração de espelho inválida.');
  const board =
    body.target_board_id === null ? null : body.target_board_id === undefined ? undefined : uid(body.target_board_id);
  const list =
    body.target_list_id === null ? null : body.target_list_id === undefined ? undefined : uid(body.target_list_id);

  if (
    body.recurring_strategy !== undefined &&
    body.recurring_strategy !== 'series' &&
    body.recurring_strategy !== 'occurrence'
  )
    bad('Estratégia de recorrência inválida.');
  const settings =
    settingKeys.some((k) => body[k] !== undefined) ||
    board !== undefined ||
    list !== undefined ||
    body.recurring_strategy !== undefined;
  return {
    board,
    list,
    settings,
    selected: body.selected as boolean | undefined,
    visible: body.visible as boolean | undefined,
    isDefault: body.is_default as boolean | undefined,
    auto: body.auto_create_cards as boolean | undefined,
    update: body.update_linked_cards as boolean | undefined,
    archive: body.archive_cancelled_cards as boolean | undefined,
    strategy: body.recurring_strategy as MirrorSettings['recurring_strategy'] | undefined,
  };
}
export function mergeSettings(
  previous: MirrorSettings | undefined,
  patch: ReturnType<typeof sourcePatch>,
): MirrorSettings {
  const merged = {
    auto_create_cards: patch.auto ?? previous?.auto_create_cards ?? false,
    target_board_id: patch.board === undefined ? (previous?.target_board_id ?? null) : patch.board,
    target_list_id: patch.list === undefined ? (previous?.target_list_id ?? null) : patch.list,
    update_linked_cards: patch.update ?? previous?.update_linked_cards ?? false,
    archive_cancelled_cards: patch.archive ?? previous?.archive_cancelled_cards ?? false,
    recurring_strategy: patch.strategy ?? previous?.recurring_strategy ?? ('series' as const),
  };
  if (merged.auto_create_cards && (!merged.target_board_id || !merged.target_list_id))
    bad('Selecione o quadro e a lista para criar Cards automaticamente.');
  return merged;
}
