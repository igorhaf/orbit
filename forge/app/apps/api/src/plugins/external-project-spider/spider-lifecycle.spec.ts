import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import { Db } from '../../db';
import { ExternalProjectSpiderService } from './spider.service';

const directory = process.env.ORBIT_REGRESSION_DATA_DIRECTORY;
test(
  'Spider lifecycle with isolated PostgreSQL and no network',
  { skip: !directory || !process.env.DATABASE_URL },
  async (t) => {
    const schema = 'spider_' + randomUUID().replaceAll('-', '');
    const admin = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = new Db();
    await db.pool.end();
    db.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      application_name: schema,
      options: '-c search_path=' + schema,
    });
    let created = false;
    try {
      assert.equal((await admin.query("SELECT current_setting('data_directory') dir")).rows[0].dir, directory);
      await admin.query('CREATE SCHEMA ' + schema);
      created = true;
      assert.equal((await db.one('SELECT current_schema() s'))?.s, schema);
      await db.query(
        'CREATE TABLE users(id uuid PRIMARY KEY); CREATE TABLE workspaces(id uuid PRIMARY KEY, archived_at timestamptz); CREATE TABLE plugin_settings(plugin_id text PRIMARY KEY,enabled boolean)',
      );
      await db.query(
        await readFile(join(__dirname, '../../../sql/migrations/225_external_project_spider.sql'), 'utf8'),
      );
      const actor = randomUUID(),
        group = randomUUID(),
        job = randomUUID(),
        older = randomUUID(),
        demand = randomUUID(),
        evidence = randomUUID();
      await db.query('INSERT INTO users VALUES($1)', [actor]);
      await db.query('INSERT INTO workspaces(id) VALUES($1)', [group]);
      await db.query(
        `INSERT INTO external_spider_jobs(id,workspace_id,saas_plugin_id,source_url,allowed_hostname,created_by,created_at)
SELECT id,$1,'iclinic-project-spider','https://fixture.invalid','fixture.invalid',$2,stamp FROM (VALUES
($3::uuid,'2026-01-01 00:00:00.000902Z'::timestamptz),($4::uuid,'2026-01-01 00:00:00.000901Z'::timestamptz)) v(id,stamp)`,
        [group, actor, job, older],
      );
      let revoke = false;
      const service = new ExternalProjectSpiderService(
        db,
        { require: async () => {}, audit: async () => {} } as never,
        { getById: () => ({ parentPlugin: 'external-project-spider' }), isEnabled: () => true } as never,
        {
          isAvailable: () => true,
          completeUntrustedText: async () => {
            if (revoke)
              await db.query("UPDATE external_spider_evidence SET review_state='rejected' WHERE id=$1", [evidence]);
            return JSON.stringify({
              demands: [
                null,
                ...['A', 'B'].map((title) => ({
                  title,
                  description: 'Descrição',
                  evidence_note: 'Nota',
                  category: 'estoque',
                  classification: 'observed',
                  source_evidence_ids: [evidence],
                })),
              ],
            });
          },
        } as never,
      );
      await t.test('job cursor preserves microseconds', async () => {
        const first = await service.operationsJobs(1, undefined);
        assert.equal(first.jobs[0].id, job);
        assert.equal((await service.operationsJobs(1, first.nextCursor)).jobs[0]?.id, older);
      });
      await t.test('log cursor preserves bigint precision and numeric ordering', async () => {
        await db.query(
          "INSERT INTO external_spider_job_events(id,job_id,stage,message) OVERRIDING SYSTEM VALUE VALUES(9007199254740993,$1,'test','a'),(9007199254740994,$1,'test','b')",
          [job],
        );
        const page = await service.operationsLogs(job, '9007199254740993');
        assert.deepEqual(
          page.entries.map((e) => e.message),
          ['b'],
        );
      });
      await db.query(
        "INSERT INTO external_spider_evidence(id,job_id,source_url,depth) VALUES($1,$2,'https://fixture.invalid',0)",
        [evidence, job],
      );
      await db.query(
        "INSERT INTO external_spider_demands(id,job_id,category,classification,title,description,source_evidence_ids,created_by) VALUES($1,$2,'test','observed','test','test',ARRAY[$3]::uuid[],$4)",
        [demand, job, evidence, actor],
      );
      await t.test('approval requires reviewed evidence within the same job', async () => {
        await assert.rejects(service.operationsApproveDemand(job, demand, { reason: 'Teste local' }), /Revise/);
        await assert.rejects(
          service.operationsApproveDemand(older, demand, { reason: 'Teste local' }),
          /não encontrada/,
        );
      });
      await t.test('concurrent approvals record a single decision', async () => {
        await service.reviewEvidence(actor, evidence, { review_state: 'approved_for_ai' });
        const blocker = await db.pool.connect();
        let waiting = 0;
        try {
          await blocker.query('BEGIN');
          await blocker.query('SELECT id FROM external_spider_demands WHERE id=$1 FOR UPDATE', [demand]);
          const pending = Promise.allSettled(
            Array.from({ length: 6 }, () => service.operationsApproveDemand(job, demand, { reason: 'Teste local' })),
          );
          const deadline = Date.now() + 5000;
          while (Date.now() < deadline) {
            waiting = Number(
              (
                await admin.query(
                  "SELECT count(*) FROM pg_stat_activity WHERE application_name=$1 AND wait_event_type='Lock'",
                  [schema],
                )
              ).rows[0].count,
            );
            if (waiting === 6) break;
            await new Promise((resolve) => setTimeout(resolve, 15));
          }
          await blocker.query('COMMIT');
          const results = await pending;
          assert.equal(waiting, 6);
          assert.ok(results.every((r) => r.status === 'fulfilled' && r.value.ok));
        } finally {
          await blocker.query('ROLLBACK');
          blocker.release();
        }
        assert.equal(
          (
            await db.query("SELECT id FROM external_spider_job_events WHERE job_id=$1 AND stage='demand_approved'", [
              job,
            ])
          ).length,
          1,
        );
      });
      await t.test('draft batch rechecks every source after generation', async () => {
        const result = await service.draftIclinicDemands(actor, job);
        assert.equal(result.created, 2);
        revoke = true;
        await assert.rejects(service.draftIclinicDemands(actor, job), /evidências mudaram/);
        assert.equal(
          (await db.query("SELECT id FROM external_spider_demands WHERE review_state='review_required'")).length,
          2,
        );
      });
      await t.test('bigint overflow and non-scalar review decisions fail before writing', async () => {
        await assert.rejects(service.operationsLogs(job, '9223372036854775808'), /Cursor operacional/);
        await assert.rejects(service.reviewDemand(actor, demand, { review_state: ['rejected'] }), /Estado de revisão/);
        await assert.rejects(
          service.reviewEvidence(actor, evidence, { review_state: ['approved_for_ai'] }),
          /Estado de revisão/,
        );
        assert.equal(
          (await db.one('SELECT review_state FROM external_spider_demands WHERE id=$1', [demand]))?.review_state,
          'approved',
        );
      });
      await t.test('operational actions cannot be coerced from arrays', async () => {
        await assert.rejects(service.operationsAction(job, { action: ['retry'], reason: 'Teste local' }), /inválida/);
      });
    } finally {
      await db.pool.end();
      try {
        if (created) await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      } finally {
        await admin.end();
      }
    }
  },
);
