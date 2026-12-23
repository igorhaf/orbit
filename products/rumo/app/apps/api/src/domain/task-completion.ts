import { nextOccurrence, recurrenceOptions } from '../card-rules';
export const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export type TaskRow = {
  id: string;
  card_revision: number;
  list_id: string;
  board_id: string;
  title: string;
  description: string;
  due_date: Date | null;
  start_date: Date | null;
  reminder_minutes: number | null;
  recurrence: string | null;
  task_status: string;
  card_type_id: string | null;
  position: number;
};

export class TaskError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export function expectedRevision(body: unknown) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => key !== 'expected_card_revision') ||
    !Number.isSafeInteger((body as Record<string, unknown>).expected_card_revision) ||
    Number((body as Record<string, unknown>).expected_card_revision) < 1
  )
    throw new TaskError('Informe somente a revisão atual do cartão.', 400);
  const expected = Number((body as Record<string, unknown>).expected_card_revision);
  return expected;
}
export function nextTaskDate(locked: TaskRow) {
  if (!locked.recurrence) return null;
  if (!recurrenceOptions.has(locked.recurrence) || !locked.due_date)
    throw new TaskError('Configure uma recorrência e vencimento válidos antes de concluir.', 409);
  return nextOccurrence(new Date(locked.due_date), locked.recurrence);
}
