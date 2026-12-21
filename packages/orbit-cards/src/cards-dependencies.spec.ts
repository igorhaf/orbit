import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpException } from '../../../forge/app/node_modules/@nestjs/common';
import { CardDependenciesService } from '../../../forge/app/apps/api/src/plugins/cards-dependencies';

const a = '11111111-1111-4111-8111-111111111111';
const b = '22222222-2222-4222-8222-222222222222';
const c = '33333333-3333-4333-8333-333333333333';
const actor = '44444444-4444-4444-8444-444444444444';

test('rejects a blocking cycle atomically before deleting persisted links', async () => {
  const calls: string[] = [], audits: string[] = [];
  const stored = [{ card_id: b, depends_on_card_id: a, kind: 'mandatory', captured_revision: 1 }];
  const client = {
    async query(sql: string) {
      calls.push(sql);
      if (sql.includes('FROM cards WHERE id=$1 FOR UPDATE')) return { rows: [{ id: a, card_revision: 1 }] };
      if (sql.includes('FROM card_dependency_sets WHERE card_id=$1 FOR UPDATE')) return { rows: [] };
      if (sql.includes('FROM cards WHERE id=ANY')) return { rows: [{ id: b, card_revision: 1 }] };
      if (sql.includes('FROM card_dependencies WHERE card_id=$1')) return { rows: [] };
      if (sql === 'SELECT id,card_revision FROM cards') return { rows: [{ id: a, card_revision: 1 }, { id: b, card_revision: 1 }] };
      if (sql === 'SELECT card_id,depends_on_card_id,kind,captured_revision FROM card_dependencies') return { rows: stored };
      return { rows: [] };
    }, release() {},
  };
  const db = { query: async () => [], pool: { connect: async () => client } };
  const features = { cardBoard: async () => 'board-1' };
  const access = { boardPermission: async () => true, audit: async (_: string, event: string) => { audits.push(event); } };
  const service = new CardDependenciesService(db as never, features as never, access as never, { boardChanged() {} } as never);
  await assert.rejects(service.replace(a, actor, { expectedCardRevision: 1, expectedDependencyRevision: 0,
    dependencies: [{ cardId: b, kind: 'mandatory' }] }), (error: unknown) =>
    Boolean(error && typeof error === 'object' && 'getStatus' in error && (error as { getStatus(): number }).getStatus() === 409));
  assert.ok(calls.includes('ROLLBACK'));
  assert.ok(!calls.some(sql => sql.startsWith('DELETE FROM card_dependencies')));
  assert.ok(calls.findIndex(sql => sql.includes('FROM cards WHERE id=$1 FOR UPDATE')) <
    calls.findIndex(sql => sql.includes("pg_advisory_xact_lock(hashtext('orbit-card-dependencies'))")));
  assert.deepEqual(audits, []);
});

test('identical links are a no-op and preserve the dependency revision', async () => {
  const calls: string[] = [], audits: string[] = [], events: string[] = [];
  const link = { depends_on_card_id: b, kind: 'contextual', captured_revision: 1 };
  const client = {
    async query(sql: string) {
      calls.push(sql);
      if (sql.includes('FROM cards WHERE id=$1 FOR UPDATE')) return { rows: [{ id: a, card_revision: 1 }] };
      if (sql.includes('FROM card_dependency_sets WHERE card_id=$1 FOR UPDATE')) return { rows: [{ revision: 2 }] };
      if (sql.includes('FROM cards WHERE id=ANY')) return { rows: [{ id: b, card_revision: 1 }] };
      if (sql.includes('FROM card_dependencies WHERE card_id=$1')) return { rows: [link] };
      return { rows: [] };
    }, release() {},
  };
  const db = { query: async () => [{ depends_on_card_id: b }], pool: { connect: async () => client } };
  const features = { cardBoard: async () => 'board-1' };
  const access = { boardPermission: async () => true, audit: async (_: string, event: string) => { audits.push(event); } };
  const service = new CardDependenciesService(db as never, features as never, access as never,
    { boardChanged: (_: string, event: string) => { events.push(event); } } as never);
  service.list = async () => ({ cardId: a, cardRevision: 1, dependencyRevision: 2, dependencies: [] });
  const result = await service.replace(a, actor, { expectedCardRevision: 1, expectedDependencyRevision: 2,
    dependencies: [{ cardId: b, kind: 'contextual' }] });
  assert.equal(result.dependencyRevision, 2);
  assert.ok(calls.includes('COMMIT'));
  assert.ok(!calls.some(sql => sql.startsWith('DELETE FROM card_dependencies') || sql.startsWith('UPDATE card_dependency_sets')));
  assert.deepEqual(audits, []);
  assert.deepEqual(events, []);
});

test('impact analysis reveals affected cards only on readable boards', async () => {
  const db = { query: async (sql: string) => {
    if (sql.includes('JOIN lists')) return [
      { id: a, card_revision: 1, board_id: 'source' },
      { id: b, card_revision: 1, board_id: 'visible' },
      { id: c, card_revision: 1, board_id: 'hidden' },
    ];
    if (sql.startsWith('SELECT card_id,depends_on_card_id,kind,captured_revision')) return [
      { card_id: b, depends_on_card_id: a, kind: 'mandatory', captured_revision: 2 },
      { card_id: c, depends_on_card_id: a, kind: 'informative', captured_revision: 1 },
    ];
    return [];
  } };
  const features = { cardBoard: async () => 'source' };
  const access = { boardPermission: async (board: string) => board !== 'hidden' };
  const service = new CardDependenciesService(db as never, features as never, access as never, {} as never);
  const result = await service.impact(a, actor);
  assert.deepEqual(result.affected.map(item => item.cardId), [b]);
  assert.equal(result.issueCount, 1);
  assert.deepEqual(result.issues.map(item => item.code), ['stale-reference']);
});

test('impact does not traverse a hidden intermediate card to a visible dependent', async () => {
  const db = { query: async (sql: string) => {
    if (sql.includes('JOIN lists')) return [
      { id: a, card_revision: 1, board_id: 'source' },
      { id: b, card_revision: 1, board_id: 'hidden' },
      { id: c, card_revision: 1, board_id: 'visible' },
    ];
    if (sql.startsWith('SELECT card_id,depends_on_card_id,kind,captured_revision')) return [
      { card_id: b, depends_on_card_id: a, kind: 'mandatory', captured_revision: 1 },
      { card_id: c, depends_on_card_id: b, kind: 'mandatory', captured_revision: 1 },
    ];
    return [];
  } };
  const service = new CardDependenciesService(db as never, { cardBoard: async () => 'source' } as never,
    { boardPermission: async (board: string) => board !== 'hidden' } as never, {} as never);
  assert.deepEqual((await service.impact(a, actor)).affected, []);
});

test('refuses to replace links when a persisted target is no longer visible', async () => {
  let connected = false;
  const db = { query: async () => [{ depends_on_card_id: b }], pool: { connect: async () => { connected = true; throw new Error('unexpected transaction'); } } };
  const features = { cardBoard: async (id: string) => {
    if (id === b) throw new HttpException('hidden', 404);
    return 'board-1';
  } };
  const service = new CardDependenciesService(db as never, features as never,
    { boardPermission: async () => true } as never, {} as never);
  await assert.rejects(service.replace(a, actor, { expectedCardRevision: 1, expectedDependencyRevision: 0, dependencies: [] }),
    (error: unknown) => Boolean(error && typeof error === 'object' && 'getStatus' in error &&
      (error as { getStatus(): number }).getStatus() === 409));
  assert.equal(connected, false);
});

test('records a dependency snapshot in the same transaction as a changed link set', async () => {
  const calls: string[] = [];
  const client = {
    async query(sql: string) {
      calls.push(sql);
      if (sql.includes('FROM cards WHERE id=$1 FOR UPDATE')) return { rows: [{ id: a, card_revision: 3 }] };
      if (sql.includes('FROM card_dependency_sets WHERE card_id=$1 FOR UPDATE')) return { rows: [] };
      if (sql.includes('FROM cards WHERE id=ANY')) return { rows: [{ id: b, card_revision: 2 }] };
      if (sql === 'SELECT id,card_revision FROM cards') return { rows: [{ id: a, card_revision: 3 }, { id: b, card_revision: 2 }] };
      if (sql.includes('FROM card_dependencies')) return { rows: [] };
      return { rows: [] };
    }, release() {},
  };
  const db = { query: async () => [], pool: { connect: async () => client } };
  const service = new CardDependenciesService(db as never, { cardBoard: async () => 'board-1' } as never,
    { boardPermission: async () => true, audit: async () => undefined } as never, { boardChanged() {} } as never);
  service.list = async () => ({ cardId: a, cardRevision: 3, dependencyRevision: 1, dependencies: [] });
  await service.replace(a, actor, { expectedCardRevision: 3, expectedDependencyRevision: 0,
    dependencies: [{ cardId: b, kind: 'mandatory' }] });
  const historyIndex = calls.findIndex(sql => sql.startsWith('INSERT INTO card_dependency_history'));
  assert.ok(historyIndex > calls.findIndex(sql => sql.startsWith('UPDATE card_dependency_sets')));
  assert.ok(historyIndex < calls.indexOf('COMMIT'));
});

test('history hides targets the reader cannot access, including deleted targets', async () => {
  const db = { query: async () => [{ revision: 1, card_revision: 3, updated_by: actor, created_at: '2026-12-17T00:00:00Z',
    links: [{ cardId: b, kind: 'mandatory', capturedRevision: 2 }, { cardId: c, kind: 'contextual', capturedRevision: 1 }] }] };
  const features = { cardBoard: async (id: string) => {
    if (id === c) throw new HttpException('missing', 404);
    return 'board-1';
  } };
  const service = new CardDependenciesService(db as never, features as never, {} as never, {} as never);
  const result = await service.history(a, actor);
  assert.deepEqual(result.history[0].dependencies, [{ cardId: b, kind: 'mandatory', capturedRevision: 2 }]);
  assert.equal(result.history[0].redactedCount, 1);
  assert.ok(!JSON.stringify(result).includes(c));
});

test('execution contribution captures the committed dependency revision without leaking links into the run', async () => {
  const calls: string[] = [];
  const client = { async query(sql: string) {
    calls.push(sql);
    if (sql.startsWith('SELECT revision FROM card_dependency_sets')) return { rows: [{ revision: 2 }] };
    if (sql.includes('JOIN cards c')) return { rows: [{ depends_on_card_id: b, kind: 'execution', captured_revision: 3, current_revision: 3 }] };
    if (sql.startsWith('SELECT links FROM card_dependency_history')) return { rows: [{ links: [{ cardId: b, kind: 'execution', capturedRevision: 3 }] }] };
    return { rows: [] };
  } };
  const service = new CardDependenciesService({} as never, {} as never, {} as never, {} as never);
  const snapshot = await service.captureForExecution(client as never, a);
  assert.equal(snapshot.revision, 2);
  assert.equal(snapshot.dependencyCount, 1);
  assert.match(snapshot.contentHash, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(snapshot).includes(b));
  assert.ok(calls[0].includes('pg_advisory_xact_lock'));
});

test('execution capture rejects a stale blocking dependency', async () => {
  const client = { async query(sql: string) {
    if (sql.startsWith('SELECT revision FROM card_dependency_sets')) return { rows: [{ revision: 1 }] };
    if (sql.includes('JOIN cards c')) return { rows: [{ depends_on_card_id: b, kind: 'mandatory', captured_revision: 1, current_revision: 2 }] };
    if (sql.startsWith('SELECT links FROM card_dependency_history')) return { rows: [{ links: [{ cardId: b, kind: 'mandatory', capturedRevision: 1 }] }] };
    return { rows: [] };
  } };
  const service = new CardDependenciesService({} as never, {} as never, {} as never, {} as never);
  await assert.rejects(service.captureForExecution(client as never, a),
    (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
});

test('execution verification rejects a changed dependency revision and rolls back', async () => {
  const calls: string[] = [];
  const client = { async query(sql: string) {
    calls.push(sql);
    if (sql.startsWith('SELECT revision FROM card_dependency_sets')) return { rows: [{ revision: 2 }] };
    if (sql.includes('JOIN cards c')) return { rows: [] };
    if (sql.startsWith('SELECT links FROM card_dependency_history')) return { rows: [{ links: [] }] };
    return { rows: [] };
  }, release() {} };
  const service = new CardDependenciesService({ pool: { connect: async () => client } } as never, {} as never, {} as never, {} as never);
  const original = { schemaVersion: 1, revision: 1, dependencyCount: 0,
    contentHash: '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945' };
  await assert.rejects(service.verifyExecutionSnapshot(a, original),
    (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
  assert.ok(calls.includes('ROLLBACK'));
});

test('execution revalidates indirect dependency changes even when the direct revision is unchanged', async () => {
  let indirectRevision = 1;
  let capturedIndirectRevision = 1;
  const client = { async query(sql: string) {
    if (sql.startsWith('WITH RECURSIVE reachable')) return { rows: [
      { card_id: a, depends_on_card_id: b, kind: 'mandatory', captured_revision: 3, current_revision: 3 },
      { card_id: b, depends_on_card_id: c, kind: 'execution', captured_revision: capturedIndirectRevision, current_revision: indirectRevision },
    ] };
    if (sql.startsWith('SELECT revision FROM card_dependency_sets')) return { rows: [{ revision: 2 }] };
    if (sql.includes('JOIN cards c')) return { rows: [{ depends_on_card_id: b, kind: 'mandatory', captured_revision: 3, current_revision: 3 }] };
    if (sql.startsWith('SELECT links FROM card_dependency_history')) return { rows: [{ links: [{ cardId: b, kind: 'mandatory', capturedRevision: 3 }] }] };
    return { rows: [] };
  }, release() {} };
  const service = new CardDependenciesService({ pool: { connect: async () => client } } as never, {} as never, {} as never, {} as never);
  const snapshot = await service.captureForExecution(client as never, a);
  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(snapshot.transitiveCount, 2);
  assert.ok(!JSON.stringify(snapshot).includes(c));
  await service.verifyExecutionSnapshot(a, snapshot);
  indirectRevision = 2;
  await assert.rejects(service.verifyExecutionSnapshot(a, snapshot), { status: 409 });
  await assert.rejects(service.captureForExecution(client as never, a), { status: 409 });
  capturedIndirectRevision = 2;
  await assert.rejects(service.verifyExecutionSnapshot(a, snapshot), { status: 409 });
  const updated = await service.captureForExecution(client as never, a);
  assert.equal(updated.contentHash, snapshot.contentHash);
  assert.notEqual(updated.transitiveHash, snapshot.transitiveHash);
  await service.verifyExecutionSnapshot(a, updated);
  // Existing queued runs carry schema 1 snapshots and still receive the stale-closure check.
  await service.verifyExecutionSnapshot(a, { schemaVersion: 1, revision: snapshot.revision,
    dependencyCount: snapshot.dependencyCount, contentHash: snapshot.contentHash });
});

test('duplicate UUIDs with different casing are rejected before database access', async () => {
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const service = new CardDependenciesService({} as never, {} as never, {} as never, {} as never);
  await assert.rejects(service.replace(a, actor, { expectedCardRevision: 1, expectedDependencyRevision: 0,
    dependencies: [id, id.toUpperCase()].map(cardId => ({ cardId, kind: 'mandatory' })) }), { status: 400 });
});

test('a replacement inserts all links in one statement and archives the identical payload', async () => {
  const { PostgresLinkRepository } = await import('../../../forge/app/apps/api/src/plugins/infrastructure/card-links');
  const calls: { sql: string; args: unknown[] }[] = [];
  const tx = new PostgresLinkRepository({} as never).bind({
    async query(sql: string, args: unknown[]) { calls.push({ sql, args }); },
  } as never);
  await tx.replace(a, actor, 1, 2, [b, c].map(dependsOnCardId => ({ cardId: a, dependsOnCardId, kind: 'mandatory', capturedRevision: 3 })));
  const inserts = calls.filter(call => call.sql.startsWith('INSERT INTO card_dependencies('));
  assert.equal(inserts.length, 1);
  assert.deepEqual(JSON.parse(String(inserts[0].args[1])), [b,c].map(cardId => ({ cardId, kind: 'mandatory', capturedRevision: 3 })));
  assert.equal(calls.find(call => call.sql.startsWith('INSERT INTO card_dependency_history'))?.args[3], inserts[0].args[1]);
});
