import { Body, Controller, Get, HttpException, Inject, Injectable, Param, Patch, Req } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Request } from 'express';
import type { PoolClient } from 'pg';
import { AccessService } from '../access/access';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { OrbitEvents } from '../orbit-events';
import { analyzeCardDependencies, type CardDependencyEdge, type CardDependencyKind } from './card-dependency-graph';

type LinkInput = { cardId: string; kind: CardDependencyKind };
type LinkRow = { card_id: string; depends_on_card_id: string; kind: CardDependencyKind; captured_revision: number; current_revision: number };
type SetRow = { revision: number };
type CardRow = { id: string; card_revision: number };
type ScopedCardRow = CardRow & { board_id: string };
type HistoryRow = { revision: number; card_revision: number; links: (LinkInput & { capturedRevision: number })[]; updated_by: string | null; created_at: string };
type DirectExecutionSnapshot = { revision: number; dependencyCount: number; contentHash: string };
type ExecutionSnapshot = DirectExecutionSnapshot & { schemaVersion: 2; transitiveCount: number; transitiveHash: string };
type LegacyExecutionSnapshot = DirectExecutionSnapshot & { schemaVersion: 1 };
type ExecutionDependencyRow = {
  card_id: string; depends_on_card_id: string; kind: CardDependencyKind;
  captured_revision: number; current_revision: number;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds = new Set<CardDependencyKind>(['mandatory', 'contextual', 'informative', 'execution']);
const fail = (message: string, status = 400): never => { throw new HttpException({ message }, status); };
const graphLimit = (error: unknown): never => {
  if (error instanceof Error && error.message === 'Card dependency graph exceeds analysis limits.') return fail('O grafo excede os limites de análise.', 413);
  throw error;
};

function parseReplacement(body: unknown): { expectedCardRevision: number; expectedDependencyRevision: number; dependencies: LinkInput[] } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Vínculos inválidos.');
  const value = body as Record<string, unknown>;
  if (Object.keys(value).some(key => !['expectedCardRevision', 'expectedDependencyRevision', 'dependencies'].includes(key)) ||
      !Number.isSafeInteger(value.expectedCardRevision) || Number(value.expectedCardRevision) < 1 ||
      !Number.isSafeInteger(value.expectedDependencyRevision) || Number(value.expectedDependencyRevision) < 0 ||
      !Array.isArray(value.dependencies) || value.dependencies.length > 100) return fail('Vínculos inválidos.');
  const seen = new Set<string>();
  const dependencies: LinkInput[] = [];
  for (const item of value.dependencies) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return fail('Vínculo inválido.');
    const entry = item as Record<string, unknown>;
    if (Object.keys(entry).some(key => !['cardId', 'kind'].includes(key)) || typeof entry.cardId !== 'string' ||
        !uuid.test(entry.cardId) || !kinds.has(entry.kind as CardDependencyKind) || seen.has(entry.cardId)) return fail('Vínculo inválido.');
    seen.add(entry.cardId);
    dependencies.push({ cardId: entry.cardId, kind: entry.kind as CardDependencyKind });
  }
  return { expectedCardRevision: value.expectedCardRevision as number,
    expectedDependencyRevision: value.expectedDependencyRevision as number, dependencies };
}

/** Cards-owned persistence; the host supplies identity, board authorization and audit. */
@Injectable()
export class CardDependenciesService {
  constructor(@Inject(Db) private db: Db, @Inject(FeaturesService) private features: FeaturesService,
    @Inject(AccessService) private access: AccessService, @Inject(OrbitEvents) private events: OrbitEvents) {}

  executionSnapshotContributor() {
    return { id: 'card_dependencies', capture: (client: PoolClient, cardId: string) => this.captureForExecution(client, cardId),
      verify: (cardId: string, snapshot: unknown) => this.verifyExecutionSnapshot(cardId, snapshot) };
  }

  private async executionState(query: PoolClient['query'], cardId: string): Promise<{ snapshot: ExecutionSnapshot; staleBlocking: boolean }> {
    const set = await query<{ revision: number }>('SELECT revision FROM card_dependency_sets WHERE card_id=$1', [cardId]);
    const links = await query<{ depends_on_card_id: string; kind: CardDependencyKind; captured_revision: number; current_revision: number }>(
      `SELECT d.depends_on_card_id,d.kind,d.captured_revision,c.card_revision AS current_revision
       FROM card_dependencies d JOIN cards c ON c.id=d.depends_on_card_id WHERE d.card_id=$1 ORDER BY d.depends_on_card_id`, [cardId]);
    const encoded = links.rows.map(row => [row.depends_on_card_id, row.kind, row.captured_revision]);
    const revision = set.rows[0]?.revision ?? 0;
    if (revision === 0 && encoded.length) return fail('Histórico das dependências do cartão inconsistente.', 409);
    if (revision > 0) {
      const history = await query<{ links: (LinkInput & { capturedRevision: number })[] }>(
        'SELECT links FROM card_dependency_history WHERE card_id=$1 AND revision=$2', [cardId, revision]);
      const recorded = history.rows[0]?.links?.map(link => [link.cardId, link.kind, link.capturedRevision]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      if (!recorded || JSON.stringify(recorded) !== JSON.stringify(encoded)) return fail('Histórico das dependências do cartão inconsistente.', 409);
    }
    // The recursive UNION visits each Card once, even if contextual edges form a cycle.
    // Informative links never extend the execution dependency closure.
    const closure = links.rows.some(row => row.kind !== 'informative') ? (await query<ExecutionDependencyRow>(`WITH RECURSIVE reachable(card_id) AS (
      SELECT $1::uuid
      UNION
      SELECT d.depends_on_card_id FROM reachable r JOIN card_dependencies d ON d.card_id=r.card_id
      WHERE d.kind <> 'informative'
    )
    SELECT d.card_id,d.depends_on_card_id,d.kind,d.captured_revision,c.card_revision AS current_revision
    FROM reachable r JOIN card_dependencies d ON d.card_id=r.card_id
    JOIN cards c ON c.id=d.depends_on_card_id WHERE d.kind <> 'informative'
    ORDER BY d.card_id,d.depends_on_card_id LIMIT 250001`, [cardId])).rows : [];
    if (closure.length > 250_000) return fail('O grafo excede os limites de análise.', 413);
    const transitive = closure.map(row => [row.card_id, row.depends_on_card_id, row.kind, row.captured_revision, row.current_revision]);
    return { snapshot: { schemaVersion: 2, revision, dependencyCount: encoded.length,
      contentHash: createHash('sha256').update(JSON.stringify(encoded)).digest('hex'),
      transitiveCount: transitive.length, transitiveHash: createHash('sha256').update(JSON.stringify(transitive)).digest('hex') },
      staleBlocking: links.rows.some(row => row.kind !== 'informative' && row.captured_revision !== row.current_revision) ||
        closure.some(row => row.captured_revision !== row.current_revision) };
  }

  async captureForExecution(client: PoolClient, cardId: string): Promise<ExecutionSnapshot> {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('orbit-card-dependencies'))");
    const state = await this.executionState(client.query.bind(client) as PoolClient['query'], cardId);
    if (state.staleBlocking) return fail('Dependências do cartão mudaram; reconcilie antes da execução.', 409);
    return state.snapshot;
  }

  async verifyExecutionSnapshot(cardId: string, value: unknown) {
    const snapshot = value as ExecutionSnapshot | LegacyExecutionSnapshot | null;
    if (!snapshot || ![1, 2].includes(snapshot.schemaVersion) || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
      !Number.isSafeInteger(snapshot.dependencyCount) || snapshot.dependencyCount < 0 || !/^[0-9a-f]{64}$/.test(snapshot.contentHash) ||
      (snapshot.schemaVersion === 2 && (!Number.isSafeInteger(snapshot.transitiveCount) || snapshot.transitiveCount < 0 ||
        !/^[0-9a-f]{64}$/.test(snapshot.transitiveHash))))
      return fail('Snapshot de dependências inválido.', 409);
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('orbit-card-dependencies'))");
      const current = await this.executionState(client.query.bind(client) as PoolClient['query'], cardId);
      if (current.staleBlocking || current.snapshot.revision !== snapshot.revision ||
          current.snapshot.dependencyCount !== snapshot.dependencyCount || current.snapshot.contentHash !== snapshot.contentHash ||
          (snapshot.schemaVersion === 2 && (current.snapshot.transitiveCount !== snapshot.transitiveCount ||
            current.snapshot.transitiveHash !== snapshot.transitiveHash)))
        return fail('Dependências do cartão mudaram; reconcilie antes da execução.', 409);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
    finally { client.release(); }
  }

  async list(cardId: string, actor: string) {
    await this.features.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const source = await this.db.one<CardRow>('SELECT id,card_revision FROM cards WHERE id=$1', [cardId]);
    if (!source) return fail('Cartão não encontrado.', 404);
    const set = await this.db.one<SetRow>('SELECT revision FROM card_dependency_sets WHERE card_id=$1', [cardId]);
    const rows = await this.db.query<LinkRow>(`SELECT d.card_id,d.depends_on_card_id,d.kind,d.captured_revision,c.card_revision AS current_revision
      FROM card_dependencies d JOIN cards c ON c.id=d.depends_on_card_id WHERE d.card_id=$1 ORDER BY d.depends_on_card_id`, [cardId]);
    const dependencies = [];
    for (const row of rows) {
      try { await this.features.cardBoard(row.depends_on_card_id, actor, { allowArchivedHistory: true }); }
      catch (error) { if (error instanceof HttpException && [403, 404, 409].includes(error.getStatus())) continue; throw error; }
      dependencies.push({ cardId: row.depends_on_card_id, kind: row.kind, capturedRevision: row.captured_revision,
        currentRevision: row.current_revision, stale: row.captured_revision !== row.current_revision });
    }
    return { cardId, cardRevision: source.card_revision, dependencyRevision: set?.revision ?? 0, dependencies };
  }

  async impact(cardId: string, actor: string) {
    await this.features.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const cards = await this.db.query<ScopedCardRow>(`SELECT c.id,c.card_revision,l.board_id FROM cards c
      JOIN lists l ON l.id=c.list_id`);
    const readableBoards = new Map<string, boolean>();
    const boards = [...new Set(cards.map(item => item.board_id))];
    for (let index = 0; index < boards.length; index += 8) {
      const batch = await Promise.all(boards.slice(index, index + 8).map(async board =>
        [board, await this.access.boardPermission(board, actor, 'boards.read')] as const));
      for (const [board, readable] of batch) readableBoards.set(board, readable);
    }
    const visibleCards = cards.filter(item => readableBoards.get(item.board_id));
    const visibleIds = new Set(visibleCards.map(item => item.id));
    if (!visibleIds.has(cardId)) return fail('Cartão não encontrado.', 404);
    const stored = await this.db.query<{ card_id: string; depends_on_card_id: string; kind: CardDependencyKind; captured_revision: number }>(
      'SELECT card_id,depends_on_card_id,kind,captured_revision FROM card_dependencies');
    let analysis: ReturnType<typeof analyzeCardDependencies>;
    try { analysis = analyzeCardDependencies(visibleCards.map(item => ({ id: item.id, revision: item.card_revision })),
      stored.filter(item => visibleIds.has(item.card_id) && visibleIds.has(item.depends_on_card_id)).map(item => ({
        cardId: item.card_id, dependsOnCardId: item.depends_on_card_id, kind: item.kind,
        capturedRevision: item.captured_revision })), [cardId]); }
    catch (error) { return graphLimit(error); }
    const affectedIds = new Set(analysis.affected.map(item => item.cardId));
    const issues = analysis.issues.filter(issue => issue.cardId === cardId || affectedIds.has(issue.cardId));
    return { cardId, affected: analysis.affected, issueCount: issues.length, issues: issues.slice(0, 100),
      issuesTruncated: issues.length > 100 };
  }

  async history(cardId: string, actor: string) {
    await this.features.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const rows = await this.db.query<HistoryRow>(`SELECT revision,card_revision,links,updated_by,created_at
      FROM card_dependency_history WHERE card_id=$1 ORDER BY revision DESC LIMIT 100`, [cardId]);
    const targetIds = [...new Set(rows.flatMap(row => row.links.map(link => link.cardId)))];
    const visible = new Set<string>();
    for (let index = 0; index < targetIds.length; index += 8) {
      const batch = await Promise.all(targetIds.slice(index, index + 8).map(async id => {
        try { await this.features.cardBoard(id, actor, { allowArchivedHistory: true }); return id; }
        catch (error) { if (error instanceof HttpException && [403, 404, 409].includes(error.getStatus())) return null; throw error; }
      }));
      for (const id of batch) if (id) visible.add(id);
    }
    return { cardId, history: rows.map(row => ({ revision: row.revision, cardRevision: row.card_revision,
      updatedBy: row.updated_by, createdAt: row.created_at,
      dependencies: row.links.filter(link => visible.has(link.cardId)),
      redactedCount: row.links.filter(link => !visible.has(link.cardId)).length })) };
  }

  async replace(cardId: string, actor: string, body: unknown) {
    const input = parseReplacement(body);
    const board = await this.features.cardBoard(cardId, actor);
    if (!await this.access.boardPermission(board, actor, 'boards.write')) return fail('Sem permissão para editar o cartão.', 403);
    if (input.dependencies.some(item => item.cardId === cardId)) return fail('Um cartão não pode depender de si mesmo.');
    const existing = await this.db.query<{ depends_on_card_id: string }>('SELECT depends_on_card_id FROM card_dependencies WHERE card_id=$1', [cardId]);
    for (const targetId of new Set([...existing.map(row => row.depends_on_card_id), ...input.dependencies.map(item => item.cardId)])) {
      try { await this.features.cardBoard(targetId, actor, { allowArchivedHistory: true }); }
      catch (error) {
        if (error instanceof HttpException && [403, 404, 409].includes(error.getStatus())) return fail('Há vínculos inacessíveis; atualize as permissões antes de editar.', 409);
        throw error;
      }
    }
    const client = await this.db.pool.connect();
    let changed = false;
    try {
      await client.query('BEGIN');
      const source = (await client.query<CardRow>('SELECT id,card_revision FROM cards WHERE id=$1 FOR UPDATE', [cardId])).rows[0];
      await client.query("SELECT pg_advisory_xact_lock(hashtext('orbit-card-dependencies'))");
      if (!source || source.card_revision !== input.expectedCardRevision) return fail('O cartão mudou; atualize antes de editar vínculos.', 409);
      const set = (await client.query<SetRow>('SELECT revision FROM card_dependency_sets WHERE card_id=$1 FOR UPDATE', [cardId])).rows[0];
      const dependencyRevision = set?.revision ?? 0;
      if (dependencyRevision !== input.expectedDependencyRevision) return fail('Os vínculos mudaram; atualize antes de editar.', 409);
      const targets = input.dependencies.length ? (await client.query<CardRow>(
        'SELECT id,card_revision FROM cards WHERE id=ANY($1::uuid[])', [input.dependencies.map(item => item.cardId)])).rows : [];
      const current = new Map(targets.map(item => [item.id, item.card_revision]));
      if (current.size !== input.dependencies.length) return fail('Cartão relacionado não encontrado.', 409);
      const replacements: CardDependencyEdge[] = input.dependencies.map(item => ({ cardId, dependsOnCardId: item.cardId,
        kind: item.kind, capturedRevision: current.get(item.cardId) }));
      const previous = (await client.query<{ depends_on_card_id: string; kind: CardDependencyKind; captured_revision: number }>(
        'SELECT depends_on_card_id,kind,captured_revision FROM card_dependencies WHERE card_id=$1', [cardId])).rows;
      changed = previous.length !== replacements.length || replacements.some(edge => !previous.some(item =>
        item.depends_on_card_id === edge.dependsOnCardId && item.kind === edge.kind && item.captured_revision === edge.capturedRevision));
      if (changed) {
        const cards = (await client.query<CardRow>('SELECT id,card_revision FROM cards')).rows;
        const stored = (await client.query<{ card_id: string; depends_on_card_id: string; kind: CardDependencyKind; captured_revision: number }>(
          'SELECT card_id,depends_on_card_id,kind,captured_revision FROM card_dependencies')).rows;
        const edges: CardDependencyEdge[] = [...stored.filter(item => item.card_id !== cardId).map(item => ({
          cardId: item.card_id, dependsOnCardId: item.depends_on_card_id, kind: item.kind, capturedRevision: item.captured_revision,
        })), ...replacements];
        let analysis: ReturnType<typeof analyzeCardDependencies>;
        try { analysis = analyzeCardDependencies(cards.map(item => ({ id: item.id, revision: item.card_revision })), edges); }
        catch (error) { return graphLimit(error); }
        if (analysis.issues.some(issue => issue.code !== 'stale-reference')) return fail('Os vínculos formam um grafo inválido ou um ciclo de execução.', 409);
        await client.query('INSERT INTO card_dependency_sets(card_id) VALUES($1) ON CONFLICT DO NOTHING', [cardId]);
        await client.query('DELETE FROM card_dependencies WHERE card_id=$1', [cardId]);
        for (const edge of replacements) await client.query(`INSERT INTO card_dependencies(card_id,depends_on_card_id,kind,captured_revision)
          VALUES($1,$2,$3,$4)`, [cardId, edge.dependsOnCardId, edge.kind, edge.capturedRevision]);
        await client.query('UPDATE card_dependency_sets SET revision=$2,updated_by=$3,updated_at=now() WHERE card_id=$1', [cardId, dependencyRevision + 1, actor]);
        await client.query(`INSERT INTO card_dependency_history(card_id,revision,card_revision,links,updated_by)
          VALUES($1,$2,$3,$4::jsonb,$5)`, [cardId, dependencyRevision + 1, source.card_revision,
          JSON.stringify(replacements.map(edge => ({ cardId: edge.dependsOnCardId, kind: edge.kind,
            capturedRevision: edge.capturedRevision }))), actor]);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally { client.release(); }
    if (changed) {
      this.events.boardChanged(board, 'card-dependencies-updated');
      await this.access.audit(actor, 'card.dependencies.updated', cardId);
    }
    return this.list(cardId, actor);
  }
}

@Controller('cards/:id/dependencies')
export class CardDependenciesController {
  constructor(@Inject(CardDependenciesService) private service: CardDependenciesService, @Inject(AccessService) private access: AccessService) {}
  private async user(req: Request) { return (await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''))).id; }
  @Get() list(@Req() req: Request, @Param('id') cardId: string) { return this.user(req).then(actor => this.service.list(cardId, actor)); }
  @Get('impact') impact(@Req() req: Request, @Param('id') cardId: string) {
    return this.user(req).then(actor => this.service.impact(cardId, actor));
  }
  @Get('history') history(@Req() req: Request, @Param('id') cardId: string) {
    return this.user(req).then(actor => this.service.history(cardId, actor));
  }
  @Patch() replace(@Req() req: Request, @Param('id') cardId: string, @Body() body: unknown) {
    return this.user(req).then(actor => this.service.replace(cardId, actor, body));
  }
}
