import { Body, Controller, Get, HttpException, Inject, Injectable, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccessService } from '../access/access';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { OrbitEvents } from '../orbit-events';

type SuccessionRow = { predecessor_id: string; successor_id: string; predecessor_revision: number;
  successor_revision: number; reason: string; created_at: string };
type CardRow = { id: string; card_revision: number };
type LinkInput = { successorCardId: string; expectedPredecessorRevision: number; expectedSuccessorRevision: number; reason: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (message: string, status = 400): never => { throw new HttpException({ message }, status); };

function parseInput(body: unknown): LinkInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Sucessão inválida.');
  const value = body as Record<string, unknown>;
  if (Object.keys(value).some(key => !['successorCardId', 'expectedPredecessorRevision', 'expectedSuccessorRevision', 'reason'].includes(key)) ||
    typeof value.successorCardId !== 'string' || !uuid.test(value.successorCardId) ||
    !Number.isSafeInteger(value.expectedPredecessorRevision) || Number(value.expectedPredecessorRevision) < 1 ||
    !Number.isSafeInteger(value.expectedSuccessorRevision) || Number(value.expectedSuccessorRevision) < 1 ||
    typeof value.reason !== 'string' || value.reason.trim().length < 1 || value.reason.trim().length > 4000)
    return fail('Sucessão inválida.');
  return { successorCardId: value.successorCardId as string,
    expectedPredecessorRevision: value.expectedPredecessorRevision as number,
    expectedSuccessorRevision: value.expectedSuccessorRevision as number, reason: (value.reason as string).trim() };
}

/** True when adding predecessor → successor would close a chain or reveal corrupted cyclic history. */
export function wouldCycleSuccessions(rows: readonly Pick<SuccessionRow, 'predecessor_id' | 'successor_id'>[], predecessor: string, successor: string): boolean {
  const next = new Map(rows.map(row => [row.predecessor_id, row.successor_id]));
  const seen = new Set<string>();
  let current: string | undefined = successor;
  while (current) {
    if (current === predecessor || seen.has(current)) return true;
    seen.add(current);
    if (seen.size > 100_000) return true;
    current = next.get(current);
  }
  return false;
}

/** Cards-owned, append-only lineage between two authorized demands. */
@Injectable()
export class CardSuccessionService {
  constructor(@Inject(Db) private db: Db, @Inject(FeaturesService) private features: FeaturesService,
    @Inject(AccessService) private access: AccessService, @Inject(OrbitEvents) private events: OrbitEvents) {}

  async detail(cardId: string, actor: string) {
    await this.features.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const card = await this.db.one<CardRow>('SELECT id,card_revision FROM cards WHERE id=$1', [cardId]);
    if (!card) return fail('Cartão não encontrado.', 404);
    const rows = await this.db.query<SuccessionRow>(`SELECT predecessor_id,successor_id,predecessor_revision,successor_revision,reason,created_at
      FROM card_successions WHERE predecessor_id=$1 OR successor_id=$1`, [cardId]);
    const describe = async (row: SuccessionRow, otherId: string, otherRevision: number) => {
      let boardId: string;
      try { boardId = await this.features.cardBoard(otherId, actor, { allowArchivedHistory: true }); }
      catch (error) {
        if (error instanceof HttpException && [403, 404, 409].includes(error.getStatus())) return { visible: false };
        throw error;
      }
      const target = await this.db.one<{ title: string; card_revision: number }>('SELECT title,card_revision FROM cards WHERE id=$1', [otherId]);
      if (!target) return { visible: false };
      return { visible: true, cardId: otherId, boardId, title: target.title, capturedRevision: otherRevision,
        currentRevision: target.card_revision, reason: row.reason, createdAt: row.created_at };
    };
    const predecessor = rows.find(row => row.successor_id === cardId);
    const successor = rows.find(row => row.predecessor_id === cardId);
    return { cardId, cardRevision: card.card_revision,
      predecessor: predecessor ? await describe(predecessor, predecessor.predecessor_id, predecessor.predecessor_revision) : null,
      successor: successor ? await describe(successor, successor.successor_id, successor.successor_revision) : null };
  }

  async link(predecessorId: string, actor: string, body: unknown) {
    const input = parseInput(body);
    if (!uuid.test(predecessorId) || predecessorId === input.successorCardId) return fail('Um cartão não pode suceder a si mesmo.');
    const predecessorBoard = await this.features.cardBoard(predecessorId, actor, { allowArchivedHistory: true });
    const successorBoard = await this.features.cardBoard(input.successorCardId, actor);
    if (!await this.access.boardPermission(predecessorBoard, actor, 'boards.write') ||
      !await this.access.boardPermission(successorBoard, actor, 'boards.write')) return fail('Sem permissão para vincular estes cartões.', 403);
    const client = await this.db.pool.connect();
    let changed = false;
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('orbit-card-succession'))");
      const cards = (await client.query<CardRow>('SELECT id,card_revision FROM cards WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
        [[predecessorId, input.successorCardId]])).rows;
      const revisions = new Map(cards.map(row => [row.id, row.card_revision]));
      if (revisions.get(predecessorId) !== input.expectedPredecessorRevision ||
        revisions.get(input.successorCardId) !== input.expectedSuccessorRevision)
        return fail('A revisão de um dos cartões mudou; atualize antes de criar a sucessão.', 409);
      const rows = (await client.query<SuccessionRow>('SELECT predecessor_id,successor_id,predecessor_revision,successor_revision,reason,created_at FROM card_successions')).rows;
      const existing = rows.find(row => row.predecessor_id === predecessorId);
      if (existing?.successor_id === input.successorCardId && existing.reason === input.reason) {
        await client.query('COMMIT');
      } else {
        if (existing || rows.some(row => row.successor_id === input.successorCardId))
          return fail('Um dos cartões já possui uma sucessão incompatível.', 409);
        if (wouldCycleSuccessions(rows, predecessorId, input.successorCardId)) return fail('A sucessão criaria um ciclo.', 409);
        await client.query(`INSERT INTO card_successions(predecessor_id,successor_id,predecessor_revision,successor_revision,reason,created_by)
          VALUES($1,$2,$3,$4,$5,$6)`, [predecessorId, input.successorCardId,
          input.expectedPredecessorRevision, input.expectedSuccessorRevision, input.reason, actor]);
        changed = true;
        await client.query('COMMIT');
      }
    } catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
    finally { client.release(); }
    if (changed) {
      for (const board of new Set([predecessorBoard, successorBoard])) this.events.boardChanged(board, 'card-succession-created');
      await this.access.audit(actor, 'card.succession.created', predecessorId);
    }
    return this.detail(predecessorId, actor);
  }
}

@Controller('cards/:id/succession')
export class CardSuccessionController {
  constructor(@Inject(CardSuccessionService) private service: CardSuccessionService, @Inject(AccessService) private access: AccessService) {}
  private async user(req: Request) { return (await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''))).id; }
  @Get() detail(@Req() req: Request, @Param('id') cardId: string) { return this.user(req).then(actor => this.service.detail(cardId, actor)); }
  @Post('successor') link(@Req() req: Request, @Param('id') cardId: string, @Body() body: unknown) {
    return this.user(req).then(actor => this.service.link(cardId, actor, body));
  }
}
