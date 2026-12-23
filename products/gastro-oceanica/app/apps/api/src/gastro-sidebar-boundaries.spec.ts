import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClinicSidebar } from './application/gastro-sidebar';
import { clinicDay } from './domain/gastro-sidebar';

test('clinic day changes at midnight in Recife over a year boundary', () => {
  const before = clinicDay(new Date('2027-01-01T02:59:59Z'));
  assert.equal(before.today, '2026-12-31');
  assert.equal(before.start.toISOString(), '2026-12-31T03:00:00.000Z');
  assert.equal(before.end.toISOString(), '2027-01-01T03:00:00.000Z');
  assert.equal(clinicDay(before.end).today, '2027-01-01');
});
test('actor without units does not load appointments or patients', async () => {
  const denied = async () => assert.fail('Unexpected record query');
  const sidebar = new ClinicSidebar(
    { units: async () => [], appointments: denied, patients: denied },
    (message, status) => Object.assign(new Error(message), { status }),
  );
  assert.deepEqual(await sidebar.upcomingAppointments('actor', 8), []);
  assert.equal((await sidebar.arrivalQueue('actor', 8, 0)).total, 0);
  assert.deepEqual(await sidebar.recentRecords('actor', 8), []);
  await assert.rejects(sidebar.recentRecords('actor', 8, 'unit'), { status: 403 });
});
test('mismatched records cannot contribute to patient matches or recent records', async () => {
  const sidebar = new ClinicSidebar(
    {
      units: async () => [{ id: 'a', name: 'A' }],
      appointments: async () => [],
      patients: async () => [
        { id: 'id', workspace_id: 'b', title: 'Example', state: 'active', payload: { cpf: '98765432100' } },
      ],
    },
    (message) => new Error(message),
  );
  assert.deepEqual(await sidebar.recentRecords('actor', 8), []);
  assert.deepEqual(await sidebar.possiblePatientDuplicates('actor', 'a', '98765432100'), {
    matches: [],
    truncated: false,
  });
});
