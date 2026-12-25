import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {assertPostgres16TestBin,pg16TestBin} from './pg16-test-bin.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const require = createRequire(join(root, 'forge/app/package.json'));
const { Pool } = require('pg');
const pgBin = pg16TestBin();
const quote = value => `'${value.replaceAll("'", "'\\''")}'`;

export async function isolatedPostgres(t) {
  assertPostgres16TestBin(pgBin);
  if (!existsSync(join(pgBin, 'initdb')) || !existsSync(join(pgBin, 'pg_ctl'))) throw new Error('Native PostgreSQL 16 binaries are required; never fall back to DATABASE_URL.');
  // pg reads PG* defaults lazily even when host/user/database are explicit.
  // This test file has its own Node process; restore inherited values at teardown.
  const inherited = Object.entries(process.env).filter(([key]) => key.startsWith('PG') || key === 'DATABASE_URL');
  for (const [key] of inherited) delete process.env[key];
  t.after(() => { for (const [key, value] of inherited) process.env[key] = value; });
  const directory = mkdtempSync(join(tmpdir(), 'orbit-ephemeral-pg-'));
  const data = join(directory, 'database'), socket = join(directory, 'socket');
  mkdirSync(socket, { mode: 0o700 });
  const env = { PATH: process.env.PATH || '/usr/bin:/bin', HOME: directory, LC_ALL: 'C', LANG: 'C', TZ: 'UTC' };
  const port = randomInt(20_000, 60_000);
  const pg = (binary, args) => execFileSync(join(pgBin, binary), args, { env, cwd: directory, encoding: 'utf8', timeout: 30_000, stdio: 'pipe' });
  let pool;
  t.after(async () => {
    try { if (pool) await pool.end(); }
    finally {
      // The path comes only from this test's mkdtemp, never from external configuration.
      if (existsSync(join(data, 'postmaster.pid'))) pg('pg_ctl', ['-D', data, '-m', 'immediate', '-w', '-t', '20', 'stop']);
      rmSync(directory, { recursive: true, force: true });
    }
  });
  pg('initdb', ['-D', data, '-U', 'orbit_fixture', '-A', 'trust', '--encoding=UTF8', '--locale=C', '--no-instructions', '--no-sync']);
  pg('pg_ctl', ['-D', data, '-l', join(directory, 'postgres.log'), '-w', '-t', '20', '-o', `-k ${quote(socket)} -p ${port} -c listen_addresses='' -c fsync=off`, 'start']);
  pool = new Pool({ host: socket, port, user: 'orbit_fixture', database: 'postgres', password: 'ephemeral-fixture-unused', ssl: false, max: 4, connectionTimeoutMillis: 3000, options: '-c statement_timeout=5000' });
  const identity = (await pool.query("SELECT current_setting('data_directory') AS data_directory,current_setting('listen_addresses') AS listen_addresses,inet_server_addr() AS inet,current_user AS actor")).rows[0];
  assert.equal(realpathSync(identity.data_directory), realpathSync(data));
  assert.equal(identity.listen_addresses, ''); assert.equal(identity.inet, null); assert.equal(identity.actor, 'orbit_fixture');
  return pool;
}

// Tables are intentionally synthetic. Only the new migration is applied, never runtime migrations.
export async function createCardFixture(pool) {
  await pool.query(`
    CREATE TABLE cards (
      id uuid PRIMARY KEY, title text NOT NULL, description text NOT NULL DEFAULT '',
      kind text NOT NULL DEFAULT 'normal', target_board_id uuid, link_url text,
      ai_project_id uuid, ai_model text, ai_effort text, ai_execution_mode text NOT NULL DEFAULT 'bypass',
      start_date timestamptz, due_date timestamptz, reminder_minutes integer, recurrence text,
      schedule_start_at timestamptz, schedule_end_at timestamptz, schedule_all_day boolean NOT NULL DEFAULT false,
      schedule_time_zone text, position double precision NOT NULL DEFAULT 0, list_id uuid, archived_at timestamptz,
      completed boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE card_runs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE, status text NOT NULL DEFAULT 'queued');
    CREATE TABLE card_ai_runs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE, status text NOT NULL DEFAULT 'queued');
  `);
}
