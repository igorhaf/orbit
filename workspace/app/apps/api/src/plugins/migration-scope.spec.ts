import assert from 'node:assert/strict';
import test from 'node:test';
import { CardTypesService } from './card-types';
import { contextHash } from '../domain/card-migration';
const board = '00000000-0000-4000-8000-000000000001';
const row = {
  id: '00000000-0000-4000-8000-000000000002',
  title: 'Title',
  description: '',
  revision: 3,
  card_type_id: 'software-development',
  board_id: board,
  board_title: 'Board',
  board_description: '',
  environment_id: 'workspace',
  environment_name: 'Workspace',
  is_inbox: false,
  is_collection: false,
};
test('scoped SQL excludes vault entries and per-board conflict count includes preserved cards', async () => {
  const db = {
    one: async () => ({ id: board }),
    query: async (sql: string, args: string[]) => {
      if (sql.includes('card_type_audit_events'))
        return [
          {
            card_id: row.id,
            board_id: board,
            current_type_id: row.card_type_id,
            card_revision: 3,
            context_hash: contextHash(row),
            event: 'audited',
            status: 'mismatch',
            suggested_type_id: 'business-management',
            reason: 'Review',
          },
        ];
      assert.match(sql, /NOT EXISTS\(SELECT 1 FROM vault_items/);
      assert.match(sql, /b.id=\$1/);
      assert.deepEqual(args, [board]);
      return [row];
    },
  };
  const service = new CardTypesService(
    db as never,
    {} as never,
    { list: () => [] } as never,
    { isRootForAuthorization: async () => true } as never,
  );
  const preview = await service.migrationPreview('actor', board);
  assert.equal(preview.unresolved, 1);
  assert.equal(preview.byBoard[0].unresolved, 1);
  assert.equal(preview.byBoard[0].preserved, 1);
});
test('second capture detects changed text even when revision remained unchanged and blocks disclosure', async () => {
  let reads = 0,
    calls = 0;
  const db = {
    one: async () => ({ id: board }),
    query: async (sql: string) =>
      sql.includes('card_type_audit_events') ? [] : [{ ...row, title: ++reads === 3 ? 'changed' : row.title }],
  };
  const service = new CardTypesService(
    db as never,
    {} as never,
    { list: () => [] } as never,
    { isRootForAuthorization: async () => true } as never,
  );
  Object.assign(service, {
    auditGateway: async () => {
      calls++;
    },
  });
  const { previewHash } = await service.migrationPreview('actor', board);
  await assert.rejects(service.auditTypes('actor', { boardId: board, offset: 0, previewHash }), { status: 409 });
  assert.equal(calls, 0);
});
