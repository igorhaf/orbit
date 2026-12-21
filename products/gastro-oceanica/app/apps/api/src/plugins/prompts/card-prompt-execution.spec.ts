import {CardPromptRunRepository} from './card-prompt-run-repository';
import {redact} from '../../execution/security';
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
  const stream = createCardPromptStream(new CardPromptRunRepository(db,'run','worker'),'run',event=>events.push(event),redact);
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
  const stream = createCardPromptStream(new CardPromptRunRepository({    
query: async (_sql: string, parameters: unknown[]) => {
      writes.push(parameters);
      if (writes.length === 1) await blocked;
      return [];
    }  
} as never,'run','worker'),'run',()=>undefined,redact);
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

test('terminal comment publication rolls back when the worker lost ownership', async () => {
  const { CardPromptRunRepository } = await import('./card-prompt-run-repository');
  const calls: string[] = [];
  let releases = 0;
  const repository = new CardPromptRunRepository({
    pool: { connect: async () => ({
      query: async (sql: string, params?: unknown[]) => {
        calls.push(sql.split(' ')[0]);
        if (sql.startsWith('UPDATE card_ai_runs')) {
          assert.match(sql, /worker_id=\$12 AND status='running'/);
          assert.equal(params?.[11], 'worker');
          return { rows: [] };
        }
        return { rows: [{ id: 'answer' }] };
      },
      release: () => { releases++; },
    }) },
  } as never, 'run', 'worker');
  await assert.rejects(() => repository.complete({
    output: 'output', summary: 'summary', sessionId: null,
    commit: { type: null, name: null, summary: null }, fileChanges: [], activities: [],
  }, { cardId: 'card', userId: 'user', authorLabel: 'Fixture', commentId: 'comment', body: 'summary' }),
  /deixou de pertencer/);
  assert.deepEqual(calls, ['BEGIN', 'INSERT', 'UPDATE', 'ROLLBACK']);
  assert.equal(releases, 1);
});

test('FIFO lock returns a connection before retry and retains it only for the head', async () => {
  const { CardPromptRunRepository } = await import('./card-prompt-run-repository');
  const trace: string[] = [];
  let head = 'other';
  const repository = new CardPromptRunRepository({
    pool: { connect: async () => ({
      on: () => trace.push('listen'),
      removeListener: () => trace.push('unlisten'),
      release: (discard: boolean) => trace.push(discard ? 'discard' : 'release'),
      query: async (sql: string) => {
        if (sql.includes('pg_try_advisory_lock')) { trace.push('lock'); return { rows: [{ locked: true }] }; }
        if (sql.includes('pg_advisory_unlock')) { trace.push('unlock'); return { rows: [{}] }; }
        if (sql.includes('ORDER BY created_at,id')) { trace.push('head'); return { rows: [{ id: head }] }; }
        return { rows: [{ status: 'queued' }] };
      },
    }) },
  } as never, 'run', 'worker');
  assert.deepEqual(await repository.tryCardLock('card', () => undefined), { status: 'retry' });
  assert.deepEqual(trace.splice(0), ['listen', 'lock', 'head', 'unlock', 'unlisten', 'release']);
  head = 'run';
  const claim = await repository.tryCardLock('card', () => undefined);
  assert.equal(claim.status, 'acquired');
  assert.deepEqual(trace.splice(0), ['listen', 'lock', 'head']);
  await claim.release();
  assert.deepEqual(trace, ['unlock', 'unlisten', 'discard']);
});
