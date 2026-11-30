import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpException } from '@nestjs/common';
import { GastroClinicSchedulingService, nextFreeSlot } from './gastro-clinic-scheduling';

const schedule = {
  service_days: ['monday'],
  time_zone: 'America/Sao_Paulo',
  start_service: '09:00',
  end_service: '12:00',
  has_lunch: false,
};

test('suggests the first configured slot after busy appointment intervals', () => {
  const slot = nextFreeSlot(schedule, 30, [
    { start: Date.parse('2026-11-30T12:00:00.000Z'), end: Date.parse('2026-11-30T12:30:00.000Z') },
  ], new Date('2026-11-30T11:30:00.000Z'));
  assert.deepEqual(slot, {
    starts_at: '2026-11-30T12:30:00.000Z',
    ends_at: '2026-11-30T13:00:00.000Z',
    duration_minutes: 30,
  });
});

test('does not suggest a slot during the configured lunch interval', () => {
  const slot = nextFreeSlot({ ...schedule, has_lunch: true, lunch_start: '09:30', lunch_end: '10:00' }, 30,
    [], new Date('2026-11-30T12:25:00.000Z'));
  assert.equal(slot?.starts_at, '2026-11-30T13:00:00.000Z');
});

test('fails closed when schedule or duration is invalid', () => {
  assert.equal(nextFreeSlot({ ...schedule, time_zone: 'invalid/zone' }, 30, [], new Date('2026-11-30T11:30:00.000Z')), null);
  assert.equal(nextFreeSlot(schedule, 0, [], new Date('2026-11-30T11:30:00.000Z')), null);
});

test('requires appointment-write access before reading workspace data', async () => {
  let reads = 0;
  const service = new GastroClinicSchedulingService(
    { one: async () => { reads++; return null; }, query: async () => { reads++; return []; } } as never,
    { require: async () => { throw new HttpException('forbidden', 403); } } as never,
    { isEnabled: () => true } as never,
  );
  await assert.rejects(
    () => service.nextFreeSlot('00000000-0000-4000-8000-000000000001', 'actor', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004'),
    error => error instanceof HttpException && error.getStatus() === 403,
  );
  assert.equal(reads, 0);
});

test('returns only the suggested interval after checking scoped active records', async () => {
  const workspace = '00000000-0000-4000-8000-000000000001';
  const patientId = '00000000-0000-4000-8000-000000000002';
  const professionalId = '00000000-0000-4000-8000-000000000003';
  const serviceId = '00000000-0000-4000-8000-000000000004';
  const permissionChecks: unknown[][] = [];
  const db = {
    one: async (sql: string) => {
      if (sql.includes("kind='appointment'")) return null;
      if (sql.includes('kind=\'service_catalog\'')) return { payload: { duration_minutes: 30 } };
      return { id: workspace };
    },
    query: async (sql: string) => {
      if (sql.includes("kind='professional'")) return [{ id: professionalId, payload: { active_for_agenda: true } }];
      if (sql.includes("kind='professional_schedule'")) return [{ payload: {
        service_days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        time_zone: 'UTC', start_service: '00:00', end_service: '23:59', has_lunch: false,
        procedure_duration_minutes: 30,
      } }];
      return [];
    },
  };
  const service = new GastroClinicSchedulingService(
    db as never,
    { require: async (...args: unknown[]) => { permissionChecks.push(args); } } as never,
    { isEnabled: () => true } as never,
  );
  const result = await service.nextFreeSlot('00000000-0000-4000-8000-000000000001', 'actor', patientId, professionalId, serviceId);
  assert.ok(result);
  assert.deepEqual(permissionChecks, [['actor', 'plugin.gastro-clinic.appointment.write', 'workspace', workspace]]);
  assert.deepEqual(Object.keys(result).sort(), ['duration_minutes', 'ends_at', 'starts_at']);
  assert.equal(Date.parse(result.ends_at) - Date.parse(result.starts_at), 30 * 60_000);
});
