import {
  RecordConflict,
  planPhases,
  type CardLink,
  type RecordIdentity,
  type Phase,
  type Model,
} from '../domain/record-cards';
import type { RecordTransactions } from '../ports/record-cards';
export function openCard(
  store: RecordTransactions,
  plugin: string,
  record: RecordIdentity,
  title: string,
  projection: { label: string; description?: string; projectEnvironmentId?: string; board?: { phases: Phase[] } },
) {
  return store.transaction(async (tx) => {
    const owner = await tx.lock(plugin, record);
    const link =
      (await tx.link(record.id)) ??
      (await tx.create(
        record.id,
        owner,
        title,
        projection.label,
        projection.description,
        projection.projectEnvironmentId,
      ));
    const primary = await tx.primary(link);
    if (projection.board) {
      const plan = planPhases(record.state, projection.board.phases, await tx.phases(link.board_id), primary);
      for (const p of plan) {
        const list = await tx.bind(link.board_id, p.id, p.label, p.position, p.bind, p.list);
        if (p.active && list !== primary) await tx.move(link.card_id, list);
      }
    }
    return link;
  });
}
export function applyTemplate(
  store: RecordTransactions,
  plugin: string,
  record: RecordIdentity,
  map: CardLink,
  model: Model,
  key: string,
  user: string,
  structured: boolean,
) {
  return store.transaction(async (tx) => {
    await tx.lock(plugin, record);
    const link = await tx.link(record.id);
    if (!link || link.board_id !== map.board_id || link.card_id !== map.card_id)
      throw new RecordConflict('Vínculo do registro alterado.');
    await tx.primary(link);
    const previous = await tx.previous(link.board_id, key);
    if (previous) {
      if (previous.template_id !== model.id) throw new RecordConflict('Operação já utilizada por outro modelo.');
      return previous;
    }
    return tx.instantiate(link, model, key, user, structured);
  });
}
