import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const postgresBin = process.env.ORBIT_TEST_PG_BIN || '/usr/lib/postgresql/16/bin';
const require = createRequire(join(process.cwd(), 'forge/app/package.json'));
const { Pool } = require('pg');

test('migration 218 preserves direct, inherited, Inbox and protected-board access rules', {
  timeout: 60_000,
  skip: !existsSync(join(postgresBin, 'initdb')) || !existsSync(join(postgresBin, 'pg_ctl'))
    ? 'native PostgreSQL 16 is unavailable; product DATABASE_URL is never a fallback'
    : false,
}, async () => {
  const root = await mkdtemp(join(tmpdir(), 'orbit-board-membership-'));
  const data = join(root, 'data');
  const port = 55461;
  const user = userInfo().username;
  const run = (name: string, args: string[]) => execFileSync(join(postgresBin, name), args, {
    env: { PATH: '/usr/bin:/bin', LANG: 'C' }, stdio: 'pipe', timeout: 12_000,
  });
  let started = false;
  let pool: InstanceType<typeof Pool> | undefined;

  try {
    run('initdb', ['-D', data, '-U', user, '-A', 'trust', '--encoding=UTF8', '--locale=C', '--no-instructions']);
    run('pg_ctl', ['-D', data, '-l', join(root, 'postgres.log'), '-w', '-t', '12', '-o',
      `-k ${root} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700 -c fsync=off`, 'start']);
    started = true;
    pool = new Pool({ host: root, port, user, database: 'postgres', connectionTimeoutMillis: 3_000,
      options: '-c statement_timeout=5000 -c lock_timeout=2000' });

    await pool.query(`
      CREATE TABLE users(id uuid PRIMARY KEY,is_root boolean NOT NULL DEFAULT false,disabled boolean NOT NULL DEFAULT false);
      CREATE TABLE boards(id uuid PRIMARY KEY,owner_id uuid NOT NULL,workspace_id uuid,is_collection boolean NOT NULL DEFAULT false,is_inbox boolean NOT NULL DEFAULT false,closed_at timestamptz);
      CREATE TABLE board_members(board_id uuid NOT NULL,user_id uuid NOT NULL,role text NOT NULL,PRIMARY KEY(board_id,user_id));
      CREATE TABLE record_card_links(board_id uuid NOT NULL);
      CREATE TABLE workspaces(id uuid PRIMARY KEY,archived_at timestamptz);
      CREATE TABLE workspace_members(workspace_id uuid NOT NULL,user_id uuid NOT NULL);
      CREATE TABLE plugin_settings(plugin_id text PRIMARY KEY,enabled boolean NOT NULL);
      CREATE TABLE access_permission_settings(permission_id text PRIMARY KEY,enabled boolean NOT NULL);
      CREATE TABLE access_user_exceptions(user_id uuid NOT NULL,permission_id text NOT NULL,effect text NOT NULL);
      CREATE TABLE access_grants(user_id uuid NOT NULL,role_id uuid NOT NULL,scope_type text NOT NULL,scope_id text NOT NULL);
      CREATE TABLE access_roles(id uuid PRIMARY KEY,permissions text[] NOT NULL);
      CREATE TABLE access_group_members(user_id uuid NOT NULL,group_id uuid NOT NULL);
      CREATE TABLE access_groups(id uuid PRIMARY KEY,permissions text[] NOT NULL);
      CREATE VIEW authorized_board_members AS
        SELECT b.id AS board_id,u.id AS user_id,COALESCE(m.role,'member') AS role
        FROM boards b CROSS JOIN users u LEFT JOIN board_members m ON m.board_id=b.id AND m.user_id=u.id WHERE false;
    `);
    await pool.query(await readFile('packages/orbit-core/sql/migrations/218_board_specific_membership.sql', 'utf8'));

    const [owner, direct, inherited, inboxOwner, recordMember, collectionMember, workspace,
      privateBoard, inbox, workspaceDirect, workspaceInherited, recordBoard, collection] = [
      '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004',
      '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000006',
      '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003',
      '20000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000005',
      '20000000-0000-4000-8000-000000000006',
    ];
    await pool.query('INSERT INTO users(id) SELECT unnest($1::uuid[])', [[owner, direct, inherited, inboxOwner, recordMember, collectionMember]]);
    await pool.query('INSERT INTO workspaces(id) VALUES($1)', [workspace]);
    await pool.query("INSERT INTO plugin_settings VALUES('workspaces',true),('collections',true)");
    await pool.query(`INSERT INTO boards(id,owner_id,workspace_id,is_inbox,is_collection) VALUES
      ($1,$2,NULL,false,false),($3,$4,NULL,true,false),($5,$2,$7,false,false),
      ($6,$2,$7,false,false),($8,$2,NULL,false,false),($9,$2,NULL,false,true)`,
    [privateBoard, owner, inbox, inboxOwner, workspaceDirect, workspaceInherited, workspace, recordBoard, collection]);
    await pool.query(`INSERT INTO board_members VALUES
      ($1,$2,'member'),($3,$4,'member'),($5,$6,'member'),($7,$8,'member'),($9,$10,'member'),($11,$12,'member')`,
    [privateBoard, direct, inbox, direct, inbox, inboxOwner, workspaceDirect, direct, recordBoard, recordMember, collection, collectionMember]);
    await pool.query('INSERT INTO workspace_members VALUES($1,$2)', [workspace, inherited]);
    await pool.query('INSERT INTO record_card_links VALUES($1)', [recordBoard]);
    await pool.query("INSERT INTO access_user_exceptions VALUES($1,'plugin.collections.read','allow')", [collectionMember]);

    const members = async (boardId: string) => (await pool!.query(
      'SELECT user_id FROM authorized_board_members WHERE board_id=$1 ORDER BY user_id', [boardId],
    )).rows.map(row => row.user_id);
    assert.deepEqual(await members(privateBoard), [direct]);
    assert.deepEqual(await members(inbox), [inboxOwner]);
    assert.deepEqual(await members(workspaceDirect), [direct, inherited]);
    assert.deepEqual(await members(workspaceInherited), [inherited]);
    assert.deepEqual(await members(recordBoard), []);
    assert.deepEqual(await members(collection), [collectionMember]);
    await pool.query("UPDATE plugin_settings SET enabled=false WHERE plugin_id='workspaces'");
    assert.deepEqual(await members(workspaceDirect), []);
    assert.deepEqual(await members(workspaceInherited), []);
  } finally {
    if (pool) await pool.end();
    try {
      if (started) run('pg_ctl', ['-D', data, '-m', 'immediate', '-w', '-t', '12', 'stop']);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});
