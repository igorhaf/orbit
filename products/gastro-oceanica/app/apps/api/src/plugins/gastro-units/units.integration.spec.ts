import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { integrationAdminUrl } from '../../integration-test-db';
import { Db } from '../../db';
import { migrateVersions } from '../../migrations';
import { GastroUnitsService } from './units-api';
import { suggestSlot } from '../../application/clinic-schedule';
import { ClinicScheduleRepository } from '../../infrastructure/clinic-schedule';
test(
  'isolated units enforce ownership and atomic assignments, and agenda reads only scoped active rows',
  { timeout: 120000 },
  async () => {
    const target = new URL(process.env.DATABASE_URL!);
    target.hostname = process.env.ORBIT_TEST_DB_HOST || target.hostname;
    const adminUrl = integrationAdminUrl(target);
    const schema = 'gastro_units_test_' + randomUUID().replaceAll('-', ''),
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
        member = randomUUID(),
        matrix = randomUUID();
      for (const actor of [owner, member])
        await db.query(
          "INSERT INTO users(id,name,email,password_hash,is_root) VALUES($1,'Fixture',$2,'not-a-login',$3)",
          [actor, actor + '@example.test', actor === owner],
        );
      await db.query("INSERT INTO workspaces(id,name,owner_id,is_matrix) VALUES($1,'Main',$2,true)", [matrix, owner]);
      const revoked: string[] = [];
      const service = new GastroUnitsService(db, {
        isRootForAuthorization: async (actor: string) => actor === owner,
        roles: async () => [],
        audit: async () => undefined,
        revoke: (actor: string) => revoked.push(actor),
      } as never);
      await assert.rejects(service.create(member, { name: 'Denied' }), /ROOT/);
      const unit = await service.create(owner, { name: 'Branch' });
      await assert.rejects(service.removeMember(owner, unit.id, owner.toUpperCase()), /proprietário/);
      await assert.rejects(service.addMember(owner, unit.id, owner, { role_id: 'reader' }), /ROOT/);
      await service.addMember(owner, unit.id.toUpperCase(), member, { role_ids: ['reader', 'editor', 'reader'] });
      const roleIds = async () =>
        (await service.members(owner, unit.id)).members.find((m) => m.user_id === member)?.role_ids;
      assert.deepEqual(await roleIds(), ['editor', 'reader']);
      assert.equal((await service.context(member)).soleActiveUnitId, unit.id);
      await db.query("ALTER TABLE access_grants ADD CONSTRAINT reject_reader CHECK(role_id!='reader') NOT VALID");
      await assert.rejects(service.addMember(owner, unit.id, member, { role_id: 'reader' }), /reject_reader/);
      assert.deepEqual(await roleIds(), ['editor', 'reader']);
      assert.deepEqual(revoked, [member]);
      await db.query('ALTER TABLE access_grants DROP CONSTRAINT reject_reader');
      await service.removeMember(owner, unit.id, member);
      assert.equal(await roleIds(), undefined);
      await assert.rejects(service.context(member), /autorizada/);
      assert.equal((await service.update(owner, unit.id, { name: 'Renamed' })).name, 'Renamed');
      await db.query('INSERT INTO workspace_members(workspace_id,user_id,can_manage) VALUES($1,$2,true)', [
        matrix,
        owner,
      ]);
      await assert.rejects(service.replaceMatrix(owner, unit.id), /vinculados/);
      await db.query('DELETE FROM workspace_members WHERE workspace_id=$1', [matrix]);
      const replaced = await service.replaceMatrix(owner, unit.id);
      assert.equal(replaced.retired_unit_id, matrix);
      assert.equal((await service.list(owner)).find((u) => u.id === unit.id)?.is_matrix, true);
      const add = async (kind: string, payload: object, state = 'active', workspace = unit.id) =>
        (await db.one<{ id: string }>(
          "INSERT INTO extension_records(workspace_id,plugin_id,kind,title,payload,state,created_by,updated_by) VALUES($1,'gastro-clinic',$2,'Fixture',$3,$4,$5,$5) RETURNING id",
          [workspace, kind, payload, state, owner],
        ))!.id;
      const patient = await add('patient', {}),
        professional = await add('professional', {}),
        catalog = await add('service_catalog', { duration_minutes: 25 });
      await add('professional_schedule', {
        professional_id: professional,
        service_days: ['monday'],
        time_zone: 'America/Recife',
        start_service: '08:00',
        end_service: '18:00',
        procedure_duration_minutes: 30,
      });
      const interval = {
        professional_id: professional,
        starts_at: '2026-12-21T11:00:00Z',
        ends_at: '2026-12-21T11:30:01Z',
      };
      await add('appointment', interval, 'waiting');
      await add('schedule_block', { ...interval, starts_at: interval.ends_at, ends_at: '2026-12-21T12:00:01Z' });
      await add('appointment', { ...interval, ends_at: '2026-12-21T16:00:00Z' }, 'confirmed', matrix);
      const find = () =>
        suggestSlot(
          new ClinicScheduleRepository(db),
          (message) => {
            throw new Error(message);
          },
          unit.id,
          patient,
          professional,
          catalog,
          () => new Date('2026-12-21T10:59:55Z'),
        );
      assert.deepEqual(await find(), {
        starts_at: '2026-12-21T12:01:00.000Z',
        ends_at: '2026-12-21T12:31:00.000Z',
        duration_minutes: 30,
      });
      await add('schedule_block', { ...interval, ends_at: 'invalid' });
      await assert.rejects(find, /intervalo de agenda inválido/);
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
