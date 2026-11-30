import assert from 'node:assert/strict';
import test from 'node:test';
import { GastroClinicSidebarService } from './plugins/gastro-clinic-sidebar';

test('recent sidebar records only reads authorized units and orders by update time', async () => {
  const calls: string[] = [];
  const units = { async context(actor: string) { assert.equal(actor, 'actor'); return { units: [{ id: 'unit-a', name: 'Matriz' }, { id: 'unit-b', name: 'Filial' }] }; } };
  const records = { async list(plugin: string, unit: string, actor: string, _search: string, kind: string) {
    calls.push(`${plugin}:${unit}:${actor}:${kind}`);
    return unit === 'unit-a'
      ? [{ id: 'old', workspace_id: unit, title: 'Pessoa atendida', state: 'active', updated_at: '2026-01-01T00:00:00Z' }]
      : [{ id: 'new', workspace_id: unit, title: 'Pessoa atendida', state: 'inactive', updated_at: '2026-01-02T00:00:00Z' }];
  } };
  const service = new GastroClinicSidebarService(records as never, units as never);
  const rows = await service.recentRecords('actor', 1);
  assert.deepEqual(calls, ['gastro-clinic:unit-a:actor:patient', 'gastro-clinic:unit-b:actor:patient']);
  assert.deepEqual(rows.map(row => row.id), ['new']);
  assert.equal(rows[0].unitName, 'Filial');
});

test('upcoming sidebar keeps only scheduled items in the actor-visible units and 30-day window', async () => {
  let requestedWindow: [Date, Date] | undefined;
  const units = { async context() { return { units: [{ id: 'unit-a', name: 'Matriz' }] }; } };
  const records = { async calendarWindow(_plugin: string, _kind: string, _actor: string, start: Date, end: Date) {
    requestedWindow = [start, end];
    const when = (days: number) => new Date(start.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
    return [
      { id: 'inside', workspaceId: 'unit-a', start: when(1), end: when(1.02), state: 'scheduled' },
      { id: 'other-unit', workspaceId: 'unit-b', start: when(2), end: when(2.02), state: 'confirmed' },
      { id: 'completed', workspaceId: 'unit-a', start: when(3), end: when(3.02), state: 'completed' },
    ];
  } };
  const service = new GastroClinicSidebarService(records as never, units as never);
  const rows = await service.upcomingAppointments('actor', 8);
  assert.ok(requestedWindow);
  const [windowStart, windowEnd] = requestedWindow;
  assert.equal(windowEnd.getTime() - windowStart.getTime(), 30 * 24 * 60 * 60 * 1000);
  assert.deepEqual(rows.map(row => row.id), ['inside']);
  assert.equal(rows[0].unitName, 'Matriz');
});
