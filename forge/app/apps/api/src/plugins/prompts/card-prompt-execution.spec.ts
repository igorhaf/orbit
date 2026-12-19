import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCardPromptStream } from './card-prompt-execution';

test('a burst of streamed fragments is emitted immediately and persisted once with worker fencing', async () => {
  const writes: unknown[][] = [], events: unknown[] = [];
  const db = {    
query: async (sql: string, parameters: unknown[]) => {
      assert.match(sql, /WHERE id=\$1 AND worker_id=\$2 AND status='running'/);
      writes.push(parameters); return [];
    }  
} as never;
  const stream = createCardPromptStream(db, 'run', 'worker', event => events.push(event));
  for (let index = 0; index < 101; index++)stream.progress('x', true);
  stream.progress('updated', false, false, { fileChanges: [{ path: 'app.ts', kind: 'update' }] });
  assert.equal(events.length, 102);
  await stream.flush();
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].slice(0, 3), ['run', 'worker', 'x'.repeat(101)]);
  assert.deepEqual(JSON.parse(String(writes[0][3])), [{ path: 'app.ts', kind: 'update', additions: 0, deletions: 0, diff: '' }]);
  assert.equal(writes[0][4], null);
});

test('events arriving during persistence coalesce into the next snapshot and preserve replacement semantics', async () => {
  let releaseFirst!: () => void;
  const blocked = new Promise<void>(resolve => { releaseFirst = resolve; });
  const writes: unknown[][] = [];
  const stream = createCardPromptStream({    
query: async (_sql: string, parameters: unknown[]) => {
      writes.push(parameters);
      if (writes.length === 1) await blocked;
      return [];
    }  
} as never, 'run', 'worker', () => undefined);
  stream.progress('first', true);
  await Promise.resolve();
  assert.equal(writes.length, 1);
  for (let index = 0; index < 100; index++)stream.progress('ignored', true);
  stream.progress('replacement', true, true);
  stream.progress('tool', false, false, { activity: { id: 'tool', kind: 'command', command: 'echo fixture', output: 'fixture', status: 'completed', exitCode: 0 } });
  releaseFirst();
  await stream.flush();
  assert.equal(writes.length, 2);
  assert.equal(writes[1][2], 'replacement');
  assert.equal(JSON.parse(String(writes[1][4]))[0].status, 'completed');
});
