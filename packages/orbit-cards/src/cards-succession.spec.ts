import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpException } from '../../../forge/app/node_modules/@nestjs/common';
import { CardSuccessionService, wouldCycleSuccessions } from '../../../forge/app/apps/api/src/plugins/cards-succession';

const a = '11111111-1111-4111-8111-111111111111';
const b = '22222222-2222-4222-8222-222222222222';
const c = '33333333-3333-4333-8333-333333333333';
const actor = '44444444-4444-4444-8444-444444444444';
const input = { successorCardId: b, expectedPredecessorRevision: 3, expectedSuccessorRevision: 2, reason: 'Demanda substituída após revisão de negócio.' };

test('successor chain rejects a cycle without treating a valid extension as a cycle', () => {
  const rows = [{ predecessor_id: a, successor_id: b }, { predecessor_id: b, successor_id: c }];
  assert.equal(wouldCycleSuccessions(rows, c, a), true);
  assert.equal(wouldCycleSuccessions(rows, c, '55555555-5555-4555-8555-555555555555'), false);
  assert.equal(wouldCycleSuccessions([{ predecessor_id: a, successor_id: b }, { predecessor_id: b, successor_id: a }], c, a), true);
});

test('link captures both Card revisions and commits one immutable lineage before notifying', async () => {
  const calls: { sql: string; args?: unknown[] }[] = [], notices: string[] = [], audits: string[] = [];
  const client = { async query(sql: string, args?: unknown[]) {
    calls.push({ sql, args });
    if (sql.includes('FROM cards WHERE id=ANY')) return { rows: [{ id: a, card_revision: 3 }, { id: b, card_revision: 2 }] };
    if (sql.includes('FROM card_successions')) return { rows: [] };
    return { rows: [] };
  }, release() {} };
  const service = new CardSuccessionService({ pool: { connect: async () => client } } as never,
    { cardBoard: async (id: string) => id === a ? 'board-a' : 'board-b' } as never,
    { boardPermission: async () => true, audit: async (_: string, name: string) => { audits.push(name); } } as never,
    { boardChanged: (_: string, name: string) => { notices.push(name); } } as never);
  service.detail = async () => ({ cardId: a }) as never;
  await service.link(a, actor, input);
  const inserted = calls.find(call => call.sql.startsWith('INSERT INTO card_successions'));
  assert.deepEqual(inserted?.args, [a, b, 3, 2, input.reason, actor]);
  assert.ok(calls.findIndex(call => call.sql.includes('pg_advisory_xact_lock')) < calls.findIndex(call => call.sql.includes('FROM cards WHERE id=ANY')));
  assert.ok(calls.findIndex(call => call.sql.startsWith('INSERT INTO card_successions')) < calls.findIndex(call => call.sql === 'COMMIT'));
  assert.deepEqual(notices, ['card-succession-created', 'card-succession-created']);
  assert.deepEqual(audits, ['card.succession.created']);
});

test('conflicting predecessor refuses mutation and rolls back', async () => {
  const calls: string[] = [];
  const client = { async query(sql: string) {
    calls.push(sql);
    if (sql.includes('FROM cards WHERE id=ANY')) return { rows: [{ id: a, card_revision: 3 }, { id: b, card_revision: 2 }] };
    if (sql.includes('FROM card_successions')) return { rows: [{ predecessor_id: a, successor_id: c, reason: 'old' }] };
    return { rows: [] };
  }, release() {} };
  const service = new CardSuccessionService({ pool: { connect: async () => client } } as never,
    { cardBoard: async () => 'board' } as never,
    { boardPermission: async () => true } as never, {} as never);
  await assert.rejects(service.link(a, actor, input), (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
  assert.ok(calls.includes('ROLLBACK'));
  assert.ok(!calls.some(sql => sql.startsWith('INSERT INTO card_successions')));
});

test('read hides the other Card and its reason after access is lost', async () => {
  const service = new CardSuccessionService({ one: async () => ({ id: a, card_revision: 4 }),
    query: async () => [{ predecessor_id: a, successor_id: b, predecessor_revision: 3, successor_revision: 2,
      reason: input.reason, created_at: '2026-12-17T00:00:00Z' }] } as never,
  { cardBoard: async (id: string) => { if (id === b) throw new HttpException('hidden', 404); return 'board'; } } as never,
  {} as never, {} as never);
  const result = await service.detail(a, actor);
  assert.deepEqual(result.successor, { visible: false });
  assert.ok(!JSON.stringify(result).includes(b));
  assert.ok(!JSON.stringify(result).includes(input.reason));
});

test('read returns only authorized successor metadata and captured revision', async () => {
  const service = new CardSuccessionService({ one: async (_sql: string, args: unknown[]) => args[0] === a
    ? { id: a, card_revision: 4 } : { title: 'Nova demanda', card_revision: 5 },
  query: async () => [{ predecessor_id: a, successor_id: b, predecessor_revision: 3, successor_revision: 2,
    reason: input.reason, created_at: '2026-12-17T00:00:00Z' }] } as never,
  { cardBoard: async (id: string) => id === a ? 'board-a' : 'board-b' } as never,
  {} as never, {} as never);
  const result = await service.detail(a, actor);
  assert.deepEqual(result.successor, { visible: true, cardId: b, boardId: 'board-b', title: 'Nova demanda',
    capturedRevision: 2, currentRevision: 5, reason: input.reason, createdAt: '2026-12-17T00:00:00Z' });
});

test('invalid successor payload fails before opening a database transaction', async () => {
  let connected = false;
  const service = new CardSuccessionService({ pool: { connect: async () => { connected = true; } } } as never,
    {} as never, {} as never, {} as never);
  await assert.rejects(service.link(a, actor, { ...input, arbitrary: true }),
    (error: unknown) => error instanceof HttpException && error.getStatus() === 400);
  assert.equal(connected, false);
});

test('a case variation of the predecessor cannot be its own successor', async () => {
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const service = new CardSuccessionService({} as never, {} as never, {} as never, {} as never);
  await assert.rejects(service.link(id.toUpperCase(), actor, { ...input, successorCardId: id }), { status: 400 });
});
