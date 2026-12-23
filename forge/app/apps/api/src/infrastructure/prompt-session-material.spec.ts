import test from 'node:test';
import assert from 'node:assert/strict';
import type { DatabasePort } from '../database-port';
import { configuration, scope, checklists, conversation, images } from './prompt-session-material';

test('one consistent row per traced capture, independent projections and fresh revalidation', async () => {
  const skillConfig = { skills: ['review'], agent: null };
  const configured = { context: { write_scope: ['src'] }, permissions: ['process.execute'] };
  const rows = [
    { ...skillConfig, ...configured, privateField: 42 },
    { ...skillConfig, ...configured, permissions: [] },
  ];
  let reads = 0;
  const db = {
    one: async (sql: string, args: unknown[]) => {
      assert.match(sql, /^SELECT skills,agent,context,permissions FROM card_execution_configs WHERE card_id=\$1$/);
      assert.deepEqual(args, ['card']);
      return rows[reads++] ?? null;
    },
  } as Pick<DatabasePort, 'one'>;
  assert.deepEqual(await configuration(db, 'card'), { skillConfig, configured });
  assert.equal(reads, 1);
  assert.deepEqual(await configuration(db, 'card'), { skillConfig, configured: { ...configured, permissions: [] } });
  assert.deepEqual(await configuration(db, 'card'), { skillConfig: null, configured: null });
  assert.equal(reads, 3);
});
test('scope alone does not fetch skills', async () => {
  const db = {
    one: async (sql: string, args: unknown[]) => {
      assert.match(sql, /^SELECT context,permissions FROM card_execution_configs WHERE card_id=\$1$/);
      assert.deepEqual(args, ['card']);
      return null;
    },
  };
  assert.equal(await scope(db, 'card'), null);
});
test('material preserves ordering, card and comment boundaries and image limit', async () => {
  const calls: [string, unknown[]][] = [];
  const data = Buffer.from('sample');
  const db = {
    query: async (sql: string, args: unknown[]) => {
      calls.push([sql, args]);
      return sql.includes('comment_attachments') ? [{ name: 'a', mime_type: 'image/png', data }] : [];
    },
  } as Pick<DatabasePort, 'query'>;
  await checklists(db, 'card');
  await conversation(db, 'card');
  assert.deepEqual(await images(db, 'reply'), [{ name: 'a', mimeType: 'image/png', data }]);
  assert.deepEqual(
    calls.map((x) => x[1]),
    [['card'], ['card'], ['reply']],
  );
  assert.match(calls[0][0], /cl.card_id=\$1 ORDER BY cl.position,cl.id,ci.position,ci.id/);
  assert.match(calls[1][0], /c.card_id=\$1 ORDER BY c.created_at ASC,c.id ASC/);
  assert.match(
    calls[2][0],
    /comment_id=\$1 AND kind='file' AND mime_type IN .* AND data IS NOT NULL ORDER BY created_at,id LIMIT 10$/,
  );
});
