import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {copyFile, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {isolatedPostgres} from './pg16-fixture.mjs';

const api = fileURLToPath(new URL('../../workspace/app/apps/api/', import.meta.url));
const entry = join(api, 'package.json');
const {require: load} = createRequire(entry)('tsx/cjs/api');
const {applyVersionedMigrations} = load('./src/migrations.ts', entry);
const {createBoardFixture} = load('./src/test-support/board-fixture.ts', entry);
const {workspaceNativeSnapshot} = load('./src/workspace-native-observability.ts', entry);

test('R21 · Workspace OAM reads a pre-existing run after identity backfill and respects card scope', {timeout: 60000}, async t => {
  const pool = await isolatedPostgres(t);
  const client = await pool.connect();
  const query = async (sql, args) => (await client.query(sql, args)).rows;
  const one = async (sql, args) => (await query(sql, args))[0];
  const db = {query, one};
  const directory = await mkdtemp(join(tmpdir(), 'orbit-workspace-oam-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  try {
    for (const file of ['schema.sql', 'pre-022-compat.sql']) {
      await client.query(await readFile(join(api, 'sql', file), 'utf8'));
    }
    const migrations = join(api, 'sql/migrations');
    const stage = async (first, last) => {
      const names = (await readdir(migrations)).filter(file => {
        const version = Number(file.split('_')[0]);
        return file.endsWith('.sql') && version >= first && version <= last;
      });
      for (const file of names) await copyFile(join(migrations, file), join(directory, file));
      await client.query('BEGIN');
      try {
        await applyVersionedMigrations(client, directory);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    };
    await stage(0, 342);
    const snapshot = cardScope => workspaceNativeSnapshot(db, {hours: 1, component: 'orchestrator', cardScope});
    await assert.rejects(snapshot(null), {code: '42P01', message: /workspace_identities/});
    await stage(343, 346);
    await assert.rejects(snapshot(null), {code: '42P01', message: /workspace_identities/});

    const actor = await one("INSERT INTO users(name,email,password_hash) VALUES('Fixture','observer@example.invalid','x') RETURNING id");
    const board = await createBoardFixture({...db, pool}, 'OAM', actor.id);
    const list = await one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id", [board]);
    const card = await one("INSERT INTO cards(list_id,title) VALUES($1,'OAM') RETURNING id", [list.id]);
    const run = await one(`INSERT INTO card_runs(card_id,user_id,executor,action,status,input,request_key,finished_at,card_revision)
      VALUES($1,$2,'fixture','execute','success','{}','fixture-oam',now(),1) RETURNING id`, [card.id,actor.id]);
    await stage(347, 347);
    const {events} = await snapshot([card.id]);
    assert.equal(events.length, 1);
    assert.equal(events[0].card_id, card.id);
    assert.equal(events[0].run_id, run.id);
    assert.match(events[0].card_code, /CARD-\d+$/);
    assert.match(events[0].run_code, /RUN-\d+$/);
    assert.deepEqual((await snapshot([])).events, []);
  } finally {
    client.release();
  }
});
