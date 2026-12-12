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

test('arrival queue uses Recife local day, filters to waiting appointments in the selected unit and paginates metadata only', async () => {
  let requested: { start: Date; end: Date; plugin: string; kind: string; actor: string } | undefined;
  const units = { async context() { return { units: [{ id: 'unit-a', name: 'Matriz' }, { id: 'unit-b', name: 'Filial' }] }; } };
  const records = { async calendarWindow(plugin: string, kind: string, actor: string, start: Date, end: Date) {
    requested = { start, end, plugin, kind, actor };
    const at = (hours: number) => new Date(start.getTime() + hours * 60 * 60 * 1000).toISOString();
    return [
      { id: 'first', workspaceId: 'unit-a', start: at(1), end: at(1.5), state: 'waiting' },
      { id: 'second', workspaceId: 'unit-a', start: at(2), end: at(2.5), state: 'waiting' },
      { id: 'scheduled', workspaceId: 'unit-a', start: at(3), end: at(3.5), state: 'scheduled' },
      { id: 'other-unit', workspaceId: 'unit-b', start: at(4), end: at(4.5), state: 'waiting' },
    ];
  } };
  const service = new GastroClinicSidebarService(records as never, units as never);
  const result = await service.arrivalQueue('actor', 1, 1, 'unit-a');
  assert.ok(requested);
  assert.equal(requested.plugin, 'gastro-clinic');
  assert.equal(requested.kind, 'appointment');
  assert.equal(requested.actor, 'actor');
  assert.equal(requested.end.getTime() - requested.start.getTime(), 24 * 60 * 60 * 1000);
  const localStart = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(requested.start);
  assert.equal(localStart, '00:00');
  assert.equal(result.date, new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()));
  assert.equal(result.total, 2);
  assert.deepEqual(result.rows.map(row => row.id), ['second']);
  assert.deepEqual(Object.keys(result.rows[0]!).sort(), ['endsAt', 'id', 'startsAt', 'state', 'unitName', 'workspaceId']);
});

test('possible patient duplicates requires valid CPF and returns exact authorized matches only', async () => {
  const listCalls: string[] = [];
  const units = { async context() { return { units: [{ id: 'unit-a', name: 'Matriz' }, { id: 'unit-b', name: 'Filial' }] }; } };
  const records = { async list(plugin: string, unit: string, actor: string, query: string, kind: string) {
    listCalls.push([plugin, unit, actor, query, kind].join(':'));
    return [
      { id: 'exact', workspace_id: unit, title: 'Pessoa sintética', state: 'active', payload: { cpf: '987.654.321-00', display_name: 'Pessoa sintética' } },
      { id: 'partial', workspace_id: unit, title: 'Outra pessoa', state: 'active', payload: { cpf: '987.654.321-09', display_name: 'Outra pessoa' } },
    ];
  } };
  const service = new GastroClinicSidebarService(records as never, units as never);
  const result = await service.possiblePatientDuplicates('actor', 'unit-a', '987.654.321-00');
  assert.deepEqual(listCalls, ['gastro-clinic:unit-a:actor:98765432100:patient']);
  assert.deepEqual(result, { matches: [{ recordId: 'exact', workspaceId: 'unit-a', title: 'Pessoa sintética' }], truncated: false });
  await assert.rejects(() => service.possiblePatientDuplicates('actor', 'unit-a', '000.000.000-00'), /CPF válido/);
});
