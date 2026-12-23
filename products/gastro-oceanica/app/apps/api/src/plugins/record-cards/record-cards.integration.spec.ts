import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { integrationAdminUrl } from '../../integration-test-db';
import { Db } from '../../db';
import { AccessService } from '../../access/access';
import { PluginRegistry } from '../../execution/registries';
import { migrateVersions } from '../../migrations';
import { RecordCardsService, recordCardsPlugin } from './record-cards.plugin';
import type { ExtensionRecords } from '../records/records.service';
import { createBoardFixture } from '../../test-support/board-fixture';
import { boardCreationFields } from '../../runtime-identity';
test(
  'record scope is atomic and idempotent across concurrent opens and template retries',
  { timeout: 120000 },
  async () => {
    const target = new URL(process.env.DATABASE_URL!);
    target.hostname = process.env.ORBIT_TEST_DB_HOST || target.hostname;
    const adminUrl = integrationAdminUrl(target);
    const schema = 'record_cards_test_' + randomUUID().replaceAll('-', ''),
      admin = new Pool({ connectionString: adminUrl.toString() });
    const pool = new Pool({
      connectionString: target.toString(),
      options: `-c search_path=${schema}`,
    });
    const db = new Db();
    await db.pool.end();
    db.pool = pool;
    try {
      await admin.query(
        `CREATE SCHEMA ${schema} AUTHORIZATION "${decodeURIComponent(target.username).replaceAll('"', '""')}"`,
      );
      await pool.query(await readFile(resolve(__dirname, '../../../sql/schema.sql'), 'utf8'));
      await pool.query(await readFile(resolve(__dirname, '../../../sql/pre-022-compat.sql'), 'utf8'));
      await migrateVersions(pool);
      const owner = randomUUID(),
        workspace = randomUUID(),
        recordId = randomUUID(),
        plugin = 'sample-records';
      await db.query(
        "INSERT INTO users(id,name,email,password_hash,is_root) VALUES($1,'Example',$2,'not-a-login',true)",
        [owner, owner + '@example.test'],
      );
      await db.query("INSERT INTO workspaces(id,name,owner_id) VALUES($1,'Test record', $2)", [workspace, owner]);
      await db.query(
        "INSERT INTO extension_records(id,workspace_id,plugin_id,kind,title,payload,created_by,updated_by) VALUES($1,$2,$3,'case','Fixture','{}',$4,$4)",
        [recordId, workspace, plugin, owner],
      );
      const projectRequired = (boardCreationFields as readonly string[]).includes('project_environment_id');
      const environment = projectRequired
        ? (await db.one<{ project_environment_id: string }>('SELECT project_environment_id FROM boards WHERE id=$1', [
            await createBoardFixture(db, 'Initial board', owner),
          ]))!.project_environment_id
        : undefined;
      const registry = new PluginRegistry();
      for (const id of ['versioned-records', 'cards']) registry.register({ id, name: id, version: '1.0.0' });
      registry.register(recordCardsPlugin);
      const checklist = ['First', 'Second', 'First'];
      const model = { id: 'review', name: 'Review', phase: 'next', description: 'Test', checklist };
      registry.register({
        id: plugin,
        name: 'Fixture',
        version: '1.0.0',
        contributions: {
          recordKinds: {
            case: {
              label: 'Case',
              schema: { type: 'object' },
              initial: 'draft',
              transitions: { draft: ['next'], next: [] },
              example: {},
            },
          },
          recordCards: [
            {
              kind: 'case',
              label: 'Case',
              projectEnvironmentId: environment,
              board: {
                visible: true,
                fixedScope: true,
                phases: [
                  { id: 'next', label: 'Next' },
                  { id: 'draft', label: 'Draft' },
                ],
                templates: [model, { ...model, id: 'other' }],
              },
            },
          ],
        },
      });
      let revision = 1,
        write = true;
      const records = {
        cardProjection: async () => ({
          id: recordId,
          kind: 'case',
          title: 'Case',
          workspace_id: workspace,
          revision,
          state: 'draft',
          record_permissions: { write },
        }),
      } as unknown as ExtensionRecords;
      const access = { require: async () => undefined, has: async () => true } as unknown as AccessService;
      const service = new RecordCardsService(db, records, access, registry);
      const open = () => service.card(plugin, recordId, owner, true);
      const count = () => db.one('SELECT count(*)::int AS n FROM boards');
      const before = await count();
      await db.query("ALTER TABLE record_board_phases ADD CONSTRAINT reject_draft CHECK (phase_id <> 'draft')");
      await assert.rejects(open, /reject_draft/);
      assert.deepEqual(await count(), before);
      await db.query('ALTER TABLE record_board_phases DROP CONSTRAINT reject_draft');
      revision = 2;
      await assert.rejects(open, /Registro alterado/);
      revision = 1;
      const [first, second] = await Promise.all([open(), open()]);
      assert.equal(first.card_id, second.card_id);
      assert.equal((await count())?.n, before?.n + 1);
      if (projectRequired)
        assert.equal(
          (await db.one('SELECT project_environment_id FROM boards WHERE id=$1', [first.board_id]))
            ?.project_environment_id,
          environment,
        );
      const key = randomUUID(),
        apply = () => service.fromTemplate(first.board_id, 'review', owner, key);
      write = false;
      await assert.rejects(apply, /permissão/);
      write = true;
      await db.query("ALTER TABLE checklist_items ADD CONSTRAINT reject_second CHECK (text <> 'Second')");
      await assert.rejects(apply, /reject_second/);
      assert.equal((await service.visibleBoards(owner, 'active'))[0].card_count, 1);
      await db.query('ALTER TABLE checklist_items DROP CONSTRAINT reject_second');
      const [a, c] = await Promise.all([apply(), apply()]);
      assert.equal(a.id, c.id);
      await assert.rejects(service.fromTemplate(first.board_id, 'other', owner, key), /outro modelo/);
      assert.deepEqual(
        (await db.query('SELECT text FROM checklist_items WHERE card_id=$1 ORDER BY position', [a.id])).map(
          (r) => r.text,
        ),
        checklist,
      );
      assert.equal((await service.visibleBoards(owner, 'active'))[0].card_count, 2);
      await db.query('UPDATE cards SET schedule_start_at=now(),due_date=now(),reminder_minutes=5 WHERE id=$1', [
        first.card_id,
      ]);
      const mine = await service.mine(owner);
      assert.equal(mine.length, 1);
      assert.ok(!('description' in mine[0]));
      assert.equal(
        (await service.calendarItems(owner, 'test', new Date(0), new Date('2100-01-01')))[0].cardId,
        first.card_id,
      );
      await service.reminders(owner);
      assert.equal(
        (await db.query("SELECT id FROM notifications WHERE card_id=$1 AND kind='due'", [first.card_id])).length,
        1,
      );
      const foreign = await createBoardFixture(db, 'Other board', owner);
      const list = await db.one<{ id: string }>(
        "INSERT INTO lists(board_id,title,position) VALUES($1,'Foreign',0) RETURNING id",
        [foreign],
      );
      const changePhase = () =>
        db.query("UPDATE record_board_phases SET list_id=$1 WHERE board_id=$2 AND phase_id='next'", [
          list!.id,
          first.board_id,
        ]);
      const constraint = await db.one(
        "SELECT 1 FROM pg_constraint WHERE conrelid='record_board_phases'::regclass AND conname='record_board_phases_board_list_fk'",
      );
      if (constraint) {
        await assert.rejects(changePhase, { code: '23503', constraint: 'record_board_phases_board_list_fk' });
      } else {
        await changePhase();
        await assert.rejects(open, /Fase fora do quadro/);
        await assert.rejects(service.fromTemplate(first.board_id, 'review', owner, randomUUID()), /fase do modelo/);
      }
      assert.equal((await db.one('SELECT title FROM lists WHERE id=$1', [list!.id]))?.title, 'Foreign');
      assert.equal((await db.query('SELECT id FROM cards WHERE list_id=$1', [list!.id])).length, 0);
      registry.setEnabled(plugin, false);
      assert.deepEqual(await service.mine(owner), []);
    } finally {
      await pool.end();
      try {
        await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      } finally {
        await admin.end();
      }
    }
  },
);
