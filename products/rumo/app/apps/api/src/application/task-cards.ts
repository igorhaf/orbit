import { uuid, TaskError, expectedRevision, nextTaskDate, type TaskRow } from '../domain/task-completion';
import type { TaskStore } from '../ports/task-cards';
import type { CardsHostAdapter } from '../plugins/cards-host.contract';
export class TaskCards {
  constructor(
    private store: TaskStore,
    private host: Pick<CardsHostAdapter, 'resolveCardBoard' | 'boardPermission' | 'boardChanged' | 'record'>,
  ) {}
  private async task(cardId: string, ownerId: string, write = false): Promise<TaskRow> {
    if (!uuid(cardId)) throw new TaskError('Cartão inválido.', 400);
    const board = await this.host.resolveCardBoard(cardId, ownerId);
    if (!(await this.host.boardPermission(board, ownerId, write ? 'boards.write' : 'boards.read')))
      throw new TaskError('Você não tem acesso a esta tarefa.', 404);
    const row = await this.store.task(cardId);
    if (!row || row.board_id !== board || row.card_type_id !== 'rumo-task')
      throw new TaskError('Cartão de tarefa não encontrado.', 404);
    return row;
  }

  async get(cardId: string, ownerId: string) {
    const task = await this.task(cardId, ownerId);
    const occurrence = await this.store.occurrence(cardId, task.card_revision);
    return {
      card_id: cardId,
      status: task.task_status,
      recurrence: task.recurrence,
      due_date: task.due_date,
      next_occurrence: occurrence || null,
    };
  }

  async listForAssistant(ownerId: string, period: { label: string; start: Date; end: Date }) {
    const candidates = await this.store.candidates(period);
    const boards = [...new Set(candidates.map((task) => task.board_id))];
    const readable = new Set(
      (
        await Promise.all(
          boards.map(async (board) =>
            (await this.host.boardPermission(board, ownerId, 'boards.read')) ? board : null,
          ),
        )
      ).filter(Boolean),
    );
    return {
      period: period.label,
      tasks: candidates
        .filter((task) => readable.has(task.board_id))
        .slice(0, 50)
        .map((task) => ({
          id: task.id,
          title: task.title,
          status: task.task_status,
          due_date: task.due_date,
          recurrence: task.recurrence,
          overdue: Boolean(task.due_date && new Date(task.due_date) < period.start),
        })),
    };
  }

  async completedEvent(cardId: string, ownerId: string, sourceRevision: number) {
    const task = await this.task(cardId, ownerId);
    const completed = await this.store.occurrence(cardId, sourceRevision);
    if (!completed) throw new TaskError('Evento de conclusão não encontrado.', 404);
    return {
      cardId,
      sourceRevision,
      currentRevision: task.card_revision,
      currentTitle: task.title,
      currentStatus: task.task_status,
      nextCardId: completed.generated_card_id,
      nextDueAt: completed.next_due_at,
    };
  }
  async complete(cardId: string, ownerId: string, body: unknown) {
    const expected = expectedRevision(body);
    const task = await this.task(cardId, ownerId, true);
    const result = await this.store.transaction(async (tx) => {
      const locked = await tx.lock(cardId);
      if (!locked || locked.board_id !== task.board_id || locked.card_type_id !== 'rumo-task')
        throw new TaskError('Cartão de tarefa não encontrado.', 404);
      if (Number(locked.card_revision) !== expected)
        throw new TaskError('A tarefa mudou. Atualize o cartão antes de concluir.', 409);
      const prior = await tx.prior(cardId, expected);
      if (prior)
        return {
          card_id: cardId,
          status: 'completed' as const,
          next_card_id: prior.generated_card_id,
          next_due_at: prior.next_due_at,
          idempotent: true,
        };
      if (locked.task_status === 'completed') throw new TaskError('Esta tarefa já foi concluída.', 409);
      const nextDue = nextTaskDate(locked);
      await tx.complete(cardId);
      const nextId = nextDue ? await tx.repeat(locked, nextDue) : null;
      await tx.save(cardId, ownerId, expected, nextDue, nextId);
      return {
        card_id: cardId,
        status: 'completed' as const,
        next_card_id: nextId,
        next_due_at: nextDue,
        idempotent: false,
      };
    });
    if (result.idempotent) return result;
    this.host.boardChanged(task.board_id, 'rumo-task-completed');
    await this.host.record(ownerId, task.board_id, cardId, 'card_updated', 'concluiu uma tarefa');
    const nextId = result.next_card_id;
    if (nextId)
      await this.host.record(ownerId, task.board_id, nextId, 'card_updated', 'criou a próxima ocorrência da tarefa');
    return result;
  }
}
