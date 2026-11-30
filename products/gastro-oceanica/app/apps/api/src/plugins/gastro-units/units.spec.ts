import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpException } from '@nestjs/common';
import { GastroUnitsService } from './units-api';
import type { AccessService } from '../../access/access';
import type { Db } from '../../db';

const unitId = '00000000-0000-4000-8000-000000000201';

test('a sole active unit suppresses the selector and resolves only for authorized actors', async () => {
  const unit = { id: unitId, name: 'Matriz', owner_id: 'owner', is_matrix: true, is_enabled: true, archived_at: null, created_at: new Date(), board_count: 0 };
  const db = {
    async one(sql: string, values: unknown[] = []) {
      if (sql.includes('active_unit_count')) return { active_unit_count: 1 };
      if (sql.includes('owner_id=$2')) return values[1] === 'owner' ? { id: unitId } : null;
      if (sql.includes('SELECT id FROM workspaces')) return { id: unitId };
      return null;
    },
    async query(sql: string) { return sql.includes('SELECT w.id,w.name') ? [unit] : [{ id: unitId }]; },
  };
  const access = { async isRootForAuthorization() { return false; } };
  const service = new GastroUnitsService(db as never as Db, access as never as AccessService);
  const context = await service.context('owner');
  assert.equal(context.activeUnitCount, 1);
  assert.equal(context.showUnitSelector, false);
  assert.equal(context.soleActiveUnitId, unitId);
  assert.equal(await service.resolveSoleActiveUnit('owner'), unitId);
  await assert.rejects(() => service.resolveSoleActiveUnit('outsider'), (error: unknown) => error instanceof HttpException && error.getStatus() === 404);
});

test('ROOT cannot disable the matrix or the last enabled unit', async () => {
  async function serviceFor(current: Record<string, unknown>, activeCount: number) {
    const queries: string[] = [];
    const client = {
      async query(sql: string) {
        queries.push(sql);
        if (sql.includes('SELECT id,name,owner_id,is_matrix')) return { rows: [current] };
        if (sql.includes('SELECT count(*)::int AS count')) return { rows: [{ count: activeCount }] };
        return { rows: [] };
      },
      release() {},
    };
    const db = { pool: { async connect() { return client; } } };
    const access = { async isRootForAuthorization() { return true; }, async audit() {} };
    return { service: new GastroUnitsService(db as never as Db, access as never as AccessService), queries };
  }
  const matrix = await serviceFor({ id: unitId, name: 'Matriz', owner_id: 'root', is_matrix: true, is_enabled: true, archived_at: null, created_at: new Date() }, 1);
  await assert.rejects(() => matrix.service.update('root', unitId, { is_enabled: false }), (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
  assert.equal(matrix.queries.some(sql => sql.startsWith('UPDATE workspaces')), false);

  const onlyBranch = await serviceFor({ id: unitId, name: 'Filial', owner_id: 'root', is_matrix: false, is_enabled: true, archived_at: null, created_at: new Date() }, 1);
  await assert.rejects(() => onlyBranch.service.update('root', unitId, { is_enabled: false }), (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
  assert.equal(onlyBranch.queries.some(sql => sql.startsWith('UPDATE workspaces')), false);
});
