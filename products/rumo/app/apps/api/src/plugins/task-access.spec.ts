import assert from 'node:assert/strict';
import test from 'node:test';
import { RumoTaskCardsService } from './rumo-task-cards';
const card = '00000000-0000-4000-8000-000000000001';
test('assistant checks each board once per request without sharing authorization between owners', async () => {
  const rows = Array.from({ length: 100 }, (_, i) => ({ id: String(i), title: 'task', board_id: String(i % 2) }));
  const db = {
    query: async (sql: string) => {
      assert.doesNotMatch(sql, /description/);
      return rows;
    },
  };
  const checks: string[] = [];
  const host = {
    boardPermission: async (board: string, owner: string) => {
      checks.push(owner + board);
      return board === owner;
    },
  };
  const service = new RumoTaskCardsService(db as never, host as never);
  for (const owner of ['0', '1']) {
    const answer = await service.listForAssistant(owner, 'tarefas');
    assert.deepEqual(
      answer.tasks.map((t) => t.id),
      rows.filter((r) => r.board_id === owner).map((r) => r.id),
    );
  }
  assert.deepEqual(checks, ['00', '01', '10', '11']);
});
for (const move of ['before read', 'before lock']) {
  test('task moved to another board ' + move + ' is denied before writes', async () => {
    const row = { board_id: 'a', card_type_id: 'rumo-task', card_revision: 1 };
    const db = { one: async () => ({ ...row, board_id: move === 'before read' ? 'b' : 'a' }) };
    const sql: string[] = [];
    const host = {
      resolveCardBoard: async () => 'a',
      boardPermission: async () => true,
      transaction: async (run: (client: unknown) => Promise<unknown>) =>
        run({
          query: async (q: string) => {
            sql.push(q);
            return { rows: [{ ...row, board_id: 'b' }] };
          },
        }),
    };
    const service = new RumoTaskCardsService(db as never, host as never);
    await assert.rejects(service.complete(card, 'actor', { expected_card_revision: 1 }), { status: 404 });
    assert.equal(sql.length, move === 'before read' ? 0 : 1);
    assert.ok(sql.every((q) => q.startsWith('SELECT')));
  });
}
