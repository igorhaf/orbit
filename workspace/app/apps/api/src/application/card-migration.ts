import type { Inventory, MigrationStore, MigrationHost } from '../ports/card-migration';
import {
  MigrationError,
  reject as bad,
  contextHash,
  snapshot,
  summarize,
  validateBatch,
  validated,
} from '../domain/card-migration';
export class CardMigration {
  constructor(
    private store: MigrationStore,
    private host: MigrationHost,
  ) {}
  private async observe(source: Inventory, boardId: string | null) {
    const rows = await source.rows(boardId);
    if (boardId && rows.some((row) => row.board_id !== boardId))
      bad('O quadro mudou desde a prévia. Gere uma nova prévia.', 409);
    const events = rows.length ? await source.events(rows.map((row) => row.id)) : [];
    return { rows, ...snapshot(rows, boardId, events, this.host.enabled()) };
  }
  async migrationPreview(actor: string, requestedBoardId?: unknown, requestedOffset?: unknown) {
    if (!(await this.host.root(actor))) bad('Somente ROOT pode revisar a migração de tipos de cartão.', 403);
    if (requestedBoardId !== undefined && requestedBoardId !== null && typeof requestedBoardId !== 'string')
      bad('Quadro da prévia inválido.');
    const sampleOffset =
      requestedOffset === undefined
        ? 0
        : typeof requestedOffset === 'string' && /^\d{1,7}$/.test(requestedOffset)
          ? Number(requestedOffset)
          : Number.NaN;
    if (!Number.isSafeInteger(sampleOffset) || sampleOffset < 0 || sampleOffset > 1_000_000)
      bad('Página da prévia inválida.');
    const boardId = typeof requestedBoardId === 'string' && requestedBoardId ? requestedBoardId : null;

    if (boardId && !(await this.store.board(boardId))) bad('Quadro não encontrado.', 404);
    const view = await this.observe(this.store, boardId);
    return summarize(view.rows, boardId, sampleOffset, view);
  }
  async auditTypes(actor: string, body: Record<string, unknown>) {
    if (!(await this.host.root(actor))) bad('Somente ROOT pode auditar tipos de cartão.', 403);
    if (
      Object.keys(body).some((key) => !['boardId', 'previewHash', 'offset', 'limit'].includes(key)) ||
      typeof body.boardId !== 'string' ||
      !/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(body.boardId) ||
      typeof body.previewHash !== 'string' ||
      !/^[0-9a-f]{64}$/.test(body.previewHash) ||
      !Number.isSafeInteger(body.offset) ||
      Number(body.offset) < 0 ||
      (body.limit !== undefined &&
        (!Number.isSafeInteger(body.limit) || Number(body.limit) < 1 || Number(body.limit) > 20))
    )
      bad('Solicitação de auditoria inválida.');
    const boardId = body.boardId as string,
      offset = Number(body.offset),
      limit = body.limit === undefined ? 20 : Number(body.limit);

    if (!(await this.store.board(boardId))) bad('Quadro não encontrado.', 404);
    const preview = await this.observe(this.store, boardId);
    if (preview.previewHash !== body.previewHash) bad('O quadro mudou desde a prévia. Gere uma nova prévia.', 409);

    const batch = preview.rows.slice(offset, offset + limit);
    if (!(await this.host.root(actor))) bad('Somente ROOT pode auditar tipos de cartão.', 403);
    const currentView = await this.observe(this.store, boardId);
    if (
      currentView.previewHash !== body.previewHash ||
      JSON.stringify(currentView.rows.slice(offset, offset + limit)) !== JSON.stringify(batch)
    )
      bad('O quadro mudou desde a prévia. Gere uma nova prévia.', 409);
    const first = validateBatch(batch),
      hash = contextHash(first);
    const hits = new Map(
      currentView.decisions.slice(offset, offset + limit).flatMap((item) => {
        const entry = item.event;
        if (!entry || item.semantic.status === 'stale' || !entry.reason?.trim() || entry.reason.length > 500) return [];
        return [
          [
            entry.card_id,
            { id: entry.card_id, status: entry.status, suggestedTypeId: entry.suggested_type_id, reason: entry.reason },
          ],
        ] as const;
      }),
    );
    const missing = batch.filter((row) => !hits.has(row.id));
    let result: unknown = { classifications: [] };
    if (missing.length)
      try {
        result = await this.host.gateway({
          actorId: actor,
          operation: 'audit_card_types',
          environmentId: first.environment_id,
          boardTitle: first.board_title,
          boardDescription: first.board_description,
          cards: missing.map((row) => ({
            id: row.id,
            revision: row.revision,
            title: row.title,
            description: row.description,
            currentTypeId: row.card_type_id,
          })),
        });
      } catch {
        throw new MigrationError('Não foi possível concluir a auditoria no Forge. Tente novamente.', 503);
      }

    const entries = validated(result, missing);
    try {
      await this.store.transaction(async (tx) => {
        if (!(await tx.board(boardId))) bad('O quadro mudou durante a auditoria. Gere uma nova prévia.', 409);
        const { rows: current, previewHash: currentHash } = await this.observe(tx, boardId);
        if (
          currentHash !== body.previewHash ||
          JSON.stringify(current.slice(offset, offset + limit)) !== JSON.stringify(batch)
        )
          bad('O quadro mudou durante a auditoria. Gere uma nova prévia.', 409);

        for (const entry of entries) {
          const row = missing.find((item) => item.id === entry.id)!;
          await tx.audited(row, hash, entry, actor);
          hits.set(entry.id, entry);
        }
      });
    } catch (error) {
      if ((error as { code?: string })?.code === '40001')
        bad('O quadro mudou durante a auditoria. Gere uma nova prévia.', 409);
      throw error;
    }
    return { previewHash: body.previewHash, offset, classifications: batch.map((row) => hits.get(row.id)!) };
  }
  async applyMigration(
    actor: string,
    previewHash: unknown,
    requestedBoardId?: unknown,
    requestedClassifications?: unknown,
  ) {
    if (!(await this.host.root(actor))) bad('Somente ROOT pode aplicar a migração de tipos de cartão.', 403);
    if (typeof previewHash !== 'string' || !/^[0-9a-f]{64}$/.test(previewHash)) bad('Fingerprint da prévia inválido.');
    if (requestedBoardId !== undefined && requestedBoardId !== null && typeof requestedBoardId !== 'string')
      bad('Quadro da migração inválido.');
    if (
      requestedClassifications !== undefined &&
      (!requestedClassifications ||
        typeof requestedClassifications !== 'object' ||
        Array.isArray(requestedClassifications))
    )
      bad('Classificações manuais inválidas.');
    const manualEntries = Object.entries((requestedClassifications || {}) as Record<string, unknown>);
    if (
      manualEntries.length > 500 ||
      manualEntries.some(
        ([id, type]) =>
          !/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id) ||
          !['software-development', 'business-management'].includes(String(type)),
      )
    )
      bad('Classificações manuais inválidas.');
    const manual = new Map(manualEntries as Array<[string, 'software-development' | 'business-management']>);
    const boardId = typeof requestedBoardId === 'string' && requestedBoardId ? requestedBoardId : null;

    const updated = await this.store.transaction(async (tx) => {
      let updated = 0;
      if (boardId && !(await tx.board(boardId))) throw new MigrationError('Quadro não encontrado.', 404);
      const { decisions, rows, previewHash: currentHash } = await this.observe(tx, boardId);
      if (currentHash !== previewHash)
        throw new MigrationError(
          'O quadro mudou desde a prévia. Gere uma nova prévia antes de aplicar a classificação.',
          409,
        );
      const rowsById = new Map(rows.map((row) => [row.id, row]));
      for (const id of manual.keys())
        if (!rowsById.has(id)) throw new MigrationError('Um cartão escolhido não pertence à prévia atual.', 409);

      const enabledTypes = this.host.enabled();
      for (const item of decisions) {
        if (item.state !== 'classified' || !item.typeId || manual.has(item.row.id) || item.row.card_type_id) continue;
        if (!enabledTypes.has(item.typeId))
          throw new MigrationError(`O tipo ${item.typeId} não está disponível nesta instância.`, 409);
        await tx.classify(item.row.id, item.typeId, false);
        updated++;
      }
      for (const [id, typeId] of manual) {
        if (!enabledTypes.has(typeId))
          throw new MigrationError(`O tipo ${typeId} não está disponível nesta instância.`, 409);
        const row = rowsById.get(id)!;
        if (row.card_type_id !== typeId) {
          await tx.classify(id, typeId, true);
          updated++;
        }
        await tx.resolve(row, contextHash(row), typeId, actor);
      }
      return updated;
    });
    await this.host.audit(actor, `${boardId || 'instance'}:${updated}:manual=${manual.size}:${previewHash}`);
    return { ok: true, updated, ...(await this.migrationPreview(actor, boardId || undefined)) };
  }
}
