import type { TaskRow } from '../domain/task-completion';
export type Candidate = Pick<TaskRow, 'id' | 'board_id' | 'title' | 'due_date' | 'recurrence' | 'task_status'>;
export type Occurrence = { generated_card_id: string | null; next_due_at: Date | null };
export interface TaskWrite {
  lock(cardId: string): Promise<TaskRow | undefined>;
  prior(cardId: string, revision: number): Promise<Occurrence | undefined>;
  complete(cardId: string): Promise<void>;
  repeat(locked: TaskRow, nextDue: Date): Promise<string>;
  save(cardId: string, ownerId: string, revision: number, nextDue: Date | null, nextId: string | null): Promise<void>;
}
export interface TaskStore {
  task(cardId: string): Promise<TaskRow | null>;
  candidates(period: { start: Date; end: Date }): Promise<Candidate[]>;
  occurrence(cardId: string, revision: number): Promise<Occurrence | null>;
  transaction<T>(op: (tx: TaskWrite) => Promise<T>): Promise<T>;
}
