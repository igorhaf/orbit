import { createHash } from 'node:crypto';
export type MigrationRow = {
  id: string;
  title: string;
  description: string;
  revision: number;
  card_type_id: string | null;
  board_id: string;
  board_title: string;
  board_description: string;
  environment_id: string | null;
  environment_name: string | null;
  is_inbox: boolean;
  is_collection: boolean;
};
export type AuditRow = {
  id: string;
  card_id: string;
  card_revision: string | number;
  board_id: string;
  context_hash: string;
  current_type_id: string | null;
  event: string;
  status: string;
  suggested_type_id: string | null;
  reason: string;
};
export const contextHash = (row: { environment_id: string | null; board_title: string; board_description: string }) =>
  createHash('sha256')
    .update(JSON.stringify([row.environment_id, row.board_title, row.board_description]))
    .digest('hex');

export type Classification = { id: string; status: string; suggestedTypeId: string | null; reason: string };
export class MigrationError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly formatted = false,
  ) {
    super(message);
  }
}
export function reject(message: string, status = 400): never {
  throw new MigrationError(message, status, true);
}
function migrationDecision(row: MigrationRow): {
  typeId: string | null;
  reason: string;
  state: 'preserved' | 'classified' | 'mixed' | 'uncertain';
} {
  if (row.card_type_id)
    return { typeId: row.card_type_id, reason: 'Tipo existente preservado', state: 'preserved' as const };
  return { typeId: null, reason: 'Revisão humana necessária para classificar o cartão', state: 'uncertain' as const };
}

export function snapshot(rows: MigrationRow[], boardId: string | null, events: AuditRow[], enabled: Set<string>) {
  const byId = new Map(events.map((event) => [event.card_id, event]));
  const decisions = rows.map((row) => {
    const base = migrationDecision(row),
      event = byId.get(row.id);
    let status = 'unaudited',
      reason = 'Sem auditoria semântica',
      suggestedTypeId: string | null = null;
    if (event) {
      const valid =
        event.board_id === row.board_id &&
        Number(event.card_revision) === Number(row.revision) &&
        event.context_hash === contextHash(row) &&
        event.current_type_id === row.card_type_id;
      const known =
        (event.event === 'resolved' &&
          event.status === 'resolved' &&
          !!row.card_type_id &&
          event.suggested_type_id === row.card_type_id) ||
        (event.event === 'audited' &&
          ['consistent', 'mismatch', 'mixed', 'uncertain'].includes(event.status) &&
          ((event.status === 'consistent' &&
            (event.suggested_type_id === null || event.suggested_type_id === row.card_type_id)) ||
            (event.status === 'mismatch' &&
              !!event.suggested_type_id &&
              ['business-management', 'software-development'].includes(event.suggested_type_id) &&
              event.suggested_type_id !== row.card_type_id) ||
            (['mixed', 'uncertain'].includes(event.status) && event.suggested_type_id === null)));
      status = valid && known ? event.status : 'stale';
      reason = status === 'stale' ? 'Auditoria desatualizada ou incompatível' : event.reason;
      if (status === 'mismatch' && event.suggested_type_id && enabled.has(event.suggested_type_id))
        suggestedTypeId = event.suggested_type_id;
    }
    return { row, ...base, semantic: { status, reason, suggestedTypeId }, event };
  });
  const previewHash = createHash('sha256')
    .update(
      JSON.stringify([
        boardId,
        decisions.map((item) => [
          item.row.id,
          item.row.revision,
          item.row.board_id,
          item.row.board_title,
          item.row.board_description,
          item.row.environment_id,
          item.row.card_type_id,
          item.typeId,
          item.state,
          item.semantic,
          item.event || null,
        ]),
      ]),
    )
    .digest('hex');
  return { decisions, previewHash };
}

export function summarize(
  rows: MigrationRow[],
  boardId: string | null,
  sampleOffset: number,
  { decisions, previewHash }: ReturnType<typeof snapshot>,
) {
  const pending = decisions.filter((item) => item.state === 'classified'),
    unresolved = decisions.filter(
      (item) =>
        item.state === 'mixed' ||
        item.state === 'uncertain' ||
        ['mismatch', 'mixed', 'uncertain', 'stale'].includes(item.semantic.status),
    ),
    groups = new Map<
      string,
      {
        boardId: string;
        boardTitle: string;
        environment: string | null;
        business: number;
        development: number;
        preserved: number;
        unresolved: number;
      }
    >();
  for (const item of decisions) {
    const group = groups.get(item.row.board_id) || {
      boardId: item.row.board_id,
      boardTitle: item.row.board_title,
      environment: item.row.environment_name,
      business: 0,
      development: 0,
      preserved: 0,
      unresolved: 0,
    };
    if (item.state === 'preserved') group.preserved++;
    if (
      item.state === 'mixed' ||
      item.state === 'uncertain' ||
      ['mismatch', 'mixed', 'uncertain', 'stale'].includes(item.semantic.status)
    )
      group.unresolved++;
    else if (item.state === 'classified') {
      if (item.typeId === 'software-development') group.development++;
      else group.business++;
    }
    groups.set(item.row.board_id, group);
  }
  const semantic = { consistent: 0, resolved: 0, mismatch: 0, mixed: 0, uncertain: 0, stale: 0, unaudited: 0 };
  for (const item of decisions) semantic[item.semantic.status as keyof typeof semantic]++;
  const sampleLimit = 200;
  return {
    scope: boardId ? 'board' : 'instance',
    boardId,
    total: rows.length,
    alreadyClassified: decisions.filter((item) => item.state === 'preserved').length,
    toClassify: pending.length,
    unresolved: unresolved.length,
    semantic,
    byType: {
      business: pending.filter((item) => item.typeId === 'business-management').length,
      development: pending.filter((item) => item.typeId === 'software-development').length,
    },
    byBoard: [...groups.values()],
    previewHash,
    sampleOffset,
    sampleLimit,
    sample: decisions.slice(sampleOffset, sampleOffset + sampleLimit).map((item) => ({
      id: item.row.id,
      title: item.row.title,
      board: item.row.board_title,
      environment: item.row.environment_name,
      typeId: item.typeId,
      state: item.state,
      reason: item.reason,
      semantic: item.semantic,
    })),
    sampleTruncated: sampleOffset + sampleLimit < decisions.length,
    requiresHumanReview: pending.length > 0 || unresolved.length > 0,
  };
}

export function validateBatch(batch: MigrationRow[]) {
  if (!batch.length) reject('Lote de auditoria vazio.');
  const first = batch[0];
  if (
    !first.environment_id ||
    !first.environment_name ||
    first.is_inbox ||
    first.is_collection ||
    !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(first.environment_id) ||
    first.environment_id.length > 100 ||
    !first.board_title.trim() ||
    first.board_title.length > 160 ||
    typeof first.board_description !== 'string' ||
    first.board_description.length > 4000 ||
    batch.some(
      (row) =>
        row.environment_id !== first.environment_id ||
        row.board_title !== first.board_title ||
        row.board_description !== first.board_description ||
        !row.title.trim() ||
        row.title.length > 300 ||
        typeof row.description !== 'string' ||
        row.description.length > 20_000 ||
        !Number.isSafeInteger(row.revision) ||
        row.revision < 1 ||
        !(row.card_type_id === null || ['software-development', 'business-management'].includes(row.card_type_id)),
    )
  )
    reject('O lote ou o ambiente não atende aos limites da auditoria.', 409);
  return first;
}
export function validated(result: unknown, missing: MigrationRow[]) {
  const entries = (result as { classifications?: unknown })?.classifications;
  if (
    !result ||
    typeof result !== 'object' ||
    Array.isArray(result) ||
    Object.keys(result).length !== 1 ||
    !Array.isArray(entries) ||
    entries.length !== missing.length
  )
    reject('Resposta de auditoria inválida.', 502);
  const seen = new Set<string>();
  for (const entry of entries as Array<{
    id: string;
    status: string;
    suggestedTypeId: string | null;
    reason: string;
  }>) {
    const row = missing.find((item) => item.id === entry?.id);
    if (
      !entry ||
      typeof entry !== 'object' ||
      Array.isArray(entry) ||
      Object.keys(entry).length !== 4 ||
      Object.keys(entry).some((key) => !['id', 'status', 'suggestedTypeId', 'reason'].includes(key)) ||
      !row ||
      seen.has(entry.id) ||
      !['consistent', 'mismatch', 'mixed', 'uncertain'].includes(entry.status) ||
      typeof entry.reason !== 'string' ||
      !entry.reason.trim() ||
      entry.reason.length > 500 ||
      !(
        entry.suggestedTypeId === null ||
        ['software-development', 'business-management'].includes(entry.suggestedTypeId)
      ) ||
      (entry.status === 'mismatch' && (entry.suggestedTypeId === null || entry.suggestedTypeId === row.card_type_id)) ||
      (['mixed', 'uncertain'].includes(entry.status) && entry.suggestedTypeId !== null) ||
      (entry.status === 'consistent' && entry.suggestedTypeId !== null && entry.suggestedTypeId !== row.card_type_id)
    )
      reject('Resposta de auditoria inválida.', 502);
    seen.add(entry.id);
  }
  return entries as Classification[];
}
