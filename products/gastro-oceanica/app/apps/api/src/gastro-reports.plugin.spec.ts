import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpException } from '@nestjs/common';
import { GastroReportsService, gastroReportsPlugin } from './gastro-reports.plugin';

const workspace = '00000000-0000-4000-8000-000000000010';
const record = (id: string, kind: string, title: string, payload: Record<string, unknown>, state = 'active', workspaceId = workspace) =>
  ({ id, workspace_id: workspaceId, kind, title, payload, state });

type FixtureRow = { id: string; appointment_at?: string; state?: string; registered_on?: string; patient_id?: string };
function fixture(options: { rows?: FixtureRow[]; queryResults?: FixtureRow[][]; details?: Record<string, ReturnType<typeof record>>; denied?: string[]; enabled?: boolean; permissionDeniedAt?: number; clinicRead?: boolean; checkClinic?: () => boolean } = {}) {
  const calls: Array<{ sql: string; values: unknown[] }> = [];
  const permissions: unknown[][] = [];
  const db = {
    one: async () => ({ id: workspace }),
    query: async (sql: string, values: unknown[]) => { const index = calls.length; calls.push({ sql, values }); return options.queryResults?.[index] || options.rows || []; },
  };
  let checks = 0;
  const access = { require: async (...args: unknown[]) => { permissions.push(args); checks += 1; if (options.permissionDeniedAt === checks) throw new HttpException('denied', 403); }, has: async () => options.checkClinic?.() ?? (options.clinicRead !== false) };
  const plugins = { isEnabled: () => options.enabled !== false };
  const records = { detail: async (_plugin: string, id: string) => {
    if (options.denied?.includes(id)) throw new HttpException('denied', 403);
    const found = options.details?.[id];
    if (!found) throw new HttpException('missing', 404);
    return found;
  } };
  return { service: new GastroReportsService(db as never, access as never, plugins as never, records as never), calls, permissions, checks };
}

test('gastro reports is a child read capability with a read-only demonstration fixture', () => {
  assert.equal(gastroReportsPlugin.version, '1.3.0');
  assert.equal(gastroReportsPlugin.parentPlugin, 'gastro-clinic');
  assert.deepEqual(gastroReportsPlugin.dependencies, ['gastro-clinic']);
  assert.ok(gastroReportsPlugin.handlesRoute?.('/gastro-reports/workspaces/x/completed-appointments'));
  assert.ok(gastroReportsPlugin.handlesRoute?.('/gastro-reports/workspaces/x/patients-by-indication'));
  assert.ok(gastroReportsPlugin.handlesRoute?.('/gastro-reports/workspaces/x/birthdays'));
  const examples = gastroReportsPlugin.contributions?.profileSimulationExamples?.({ permissions: ['plugin.gastro-reports.read'] } as never) || [];
  assert.equal(examples.length, 1);
  assert.equal(examples[0]?.is_demo, true);
  const clinicalExamples = gastroReportsPlugin.contributions?.profileSimulationExamples?.({ permissions: ['plugin.gastro-reports.read', 'plugin.gastro-clinic.read'] } as never) || [];
  assert.equal(clinicalExamples.length, 3);
  assert.equal(clinicalExamples[1]?.type, 'indicador demográfico');
  assert.equal(clinicalExamples[2]?.title, 'Aniversariantes do dia');
});

test('patients by indication returns only authorized records, current authorized coverage labels and no IDs', async () => {
  const from = '2026-11-01';
  const through = '2026-11-30';
  const { service, calls, permissions } = fixture({
    queryResults: [
      [
        { id: 'patient-a', registered_on: '2026-11-20' },
        { id: 'patient-denied', registered_on: '2026-11-19' },
        { id: 'patient-no-indication', registered_on: '2026-11-18' },
        { id: 'patient-other-workspace', registered_on: '2026-11-17' },
      ],
      [{ id: 'coverage-a', patient_id: 'patient-a' }, { id: 'coverage-denied', patient_id: 'patient-a' }],
    ],
    denied: ['patient-denied', 'coverage-denied'],
    details: {
      'patient-a': record('patient-a', 'patient', 'Pessoa fixa', { display_name: 'Pessoa Sintética', birth_date: '1990-01-02', indication: 'Indicação de paciente', indication_observation: 'Observação sintética.' }),
      'patient-no-indication': record('patient-no-indication', 'patient', 'Pessoa sem origem', { display_name: 'Não incluir', birth_date: '1980-01-01' }),
      'patient-other-workspace': record('patient-other-workspace', 'patient', 'Não expor', { display_name: 'Pessoa de outro workspace', indication: 'Outro' }, 'active', '00000000-0000-4000-8000-000000000099'),
      'coverage-a': record('coverage-a', 'patient_coverage', 'Cobertura', { patient_id: 'patient-a', provider_id: 'provider-a' }),
      'provider-a': record('provider-a', 'insurance_provider', 'Convênio Sintético', {}),
    },
  });

  const result = await service.patientsByIndication(workspace, 'actor', from, through);
  const { generated_at, ...resultWithoutTimestamp } = result;
  assert.ok(Number.isFinite(Date.parse(generated_at)));
  assert.deepEqual(resultWithoutTimestamp, {
    report_type: 'patient_indications', from, through, period_mode: 'range', total: 1,
    rows: [{ registered_on: '2026-11-20', name: 'Pessoa Sintética', birth_date: '1990-01-02', indication: 'Indicação de paciente', details: 'Observação sintética.', coverages: ['Convênio Sintético'] }],
    criteria: { date_field: 'created_at', indication_field: 'indication', coverage_basis: 'current_active_links' },
  });
  assert.match(calls[0]!.sql, /created_at >= \$2/);
  assert.match(calls[0]!.sql, /kind='patient'/);
  assert.deepEqual(calls[0]!.values, [workspace, '2026-11-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', 501]);
  assert.match(calls[1]!.sql, /kind='patient_coverage'/);
  assert.ok(permissions.some(args => args[1] === 'plugin.gastro-reports.read'));
  assert.ok(permissions.some(args => args[1] === 'plugin.gastro-clinic.read'));
  const output = JSON.stringify(result);
  assert.equal(output.includes('patient-a'), false);
  assert.equal(output.includes('provider-a'), false);
  assert.equal(output.includes('patient-denied'), false);
  assert.equal(output.includes('Pessoa de outro workspace'), false);
});

test('patients by indication fails closed for disabled plugins, unauthorized actors, invalid periods and oversized sets', async () => {
  const disabled = fixture({ enabled: false });
  await assert.rejects(disabled.service.patientsByIndication(workspace, 'actor', '2026-11-01', '2026-11-30'), /plugin de relatórios/);
  assert.equal(disabled.calls.length, 0);

  const denied = fixture({ permissionDeniedAt: 1 });
  await assert.rejects(denied.service.patientsByIndication(workspace, 'actor', '2026-11-01', '2026-11-30'), /denied/);
  assert.equal(denied.calls.length, 0);

  const deniedClinicRead = fixture({ permissionDeniedAt: 2 });
  await assert.rejects(deniedClinicRead.service.patientsByIndication(workspace, 'actor', '2026-11-01', '2026-11-30'), /denied/);
  assert.equal(deniedClinicRead.calls.length, 0);

  const revokedBeforeReturn = fixture({ permissionDeniedAt: 3 });
  await assert.rejects(revokedBeforeReturn.service.patientsByIndication(workspace, 'actor', '2026-11-01', '2026-11-30'), /denied/);

  const invalid = fixture();
  await assert.rejects(invalid.service.patientsByIndication(workspace, 'actor', '2026-11-30', '2026-11-01'), /período válido/);
  assert.equal(invalid.calls.length, 0);

  const tooMany = fixture({ rows: Array.from({ length: 501 }, (_, index) => ({ id: `patient-${index}`, registered_on: '2026-11-20' })) });
  await assert.rejects(tooMany.service.patientsByIndication(workspace, 'actor', '2026-11-01', '2026-11-30'), error => error instanceof HttpException && error.getStatus() === 413);
});

test('agenda overview counts only authorized appointments inside the selected interval and exposes no people data', async () => {
  const from = '2026-11-20T03:00:00.000Z';
  const through = '2026-11-21T03:00:00.000Z';
  const { service, calls, permissions } = fixture({
    rows: [
      { id: 'scheduled-a', state: 'scheduled', appointment_at: '2026-11-20T13:00:00.000Z' },
      { id: 'confirmed-a', state: 'confirmed', appointment_at: '2026-11-20T14:00:00.000Z' },
      { id: 'denied-a', state: 'completed', appointment_at: '2026-11-20T15:00:00.000Z' },
      { id: 'outside-a', state: 'no_show', appointment_at: '2026-11-21T03:00:00.000Z' },
    ],
    denied: ['denied-a'],
    details: {
      'scheduled-a': record('scheduled-a', 'appointment', 'Private title', { starts_at: '2026-11-20T13:00:00.000Z', ends_at: '2026-11-20T13:30:00.000Z', patient_id: 'private-person', service_id: 'service-a', insurance_provider_id: 'provider-a' }, 'scheduled'),
      'confirmed-a': record('confirmed-a', 'appointment', 'Private title', { starts_at: '2026-11-20T14:00:00.000Z', ends_at: '2026-11-20T14:45:00.000Z', patient_id: 'private-person', service_id: 'service-a', insurance_provider_id: 'provider-a' }, 'confirmed'),
      'denied-a': record('denied-a', 'appointment', 'Private title', { starts_at: '2026-11-20T15:00:00.000Z' }, 'completed'),
      'private-person': record('private-person', 'patient', 'Nome privado', {}),
      'service-a': record('service-a', 'service_catalog', 'Consulta administrativa', {}),
      'provider-a': record('provider-a', 'insurance_provider', 'Convênio demonstrativo', {}),
    },
  });
  const result = await service.agendaOverview(workspace, 'actor', from, through);
  const ageAsOf = result.distributions.age_as_of_utc;
  assert.match(ageAsOf || '', /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(result.total, 2);
  assert.equal(result.patients, 1);
  assert.deepEqual(result.distributions, {
    services: [{ label: 'Consulta administrativa', count: 2 }],
    insurance_providers: [{ label: 'Convênio demonstrativo', count: 2 }],
    duration_minutes: [{ minutes: 30, count: 1 }, { minutes: 45, count: 1 }],
    age_bands: [], suppressed_age_bands: false, age_as_of_utc: ageAsOf,
  });
  assert.deepEqual(result.counts.filter(item => item.count), [
    { state: 'scheduled', count: 1 }, { state: 'confirmed', count: 1 },
  ]);
  assert.equal(JSON.stringify(result).includes('private-person'), false);
  assert.equal(JSON.stringify(result).includes('Nome privado'), false);
  assert.equal(JSON.stringify(result).includes('Private title'), false);
  assert.match(calls[0]!.sql, /kind='appointment'/);
  assert.match(calls[0]!.sql, /professional_id/);
  assert.deepEqual(calls[0]!.values.slice(0, 3), [workspace, from, through]);
  assert.ok(permissions.length >= 2 && permissions.every(args => args[1] === 'plugin.gastro-reports.read'));
});

test('agenda overview returns only privacy-suppressed age bands for authorized distinct patients', async () => {
  const from = '2026-11-20T03:00:00.000Z';
  const through = '2026-11-21T03:00:00.000Z';
  const rows = Array.from({ length: 5 }, (_, index) => ({ id: `appointment-${index}`, state: 'completed', appointment_at: '2026-11-20T13:00:00.000Z' }));
  const details: Record<string, ReturnType<typeof record>> = {};
  for (let index = 0; index < 5; index += 1) {
    details[`appointment-${index}`] = record(`appointment-${index}`, 'appointment', `Privado ${index}`, {
      starts_at: '2026-11-20T13:00:00.000Z', patient_id: `patient-${index}`,
    }, 'completed');
    details[`patient-${index}`] = record(`patient-${index}`, 'patient', `Pessoa ${index}`, { birth_date: '1990-01-01' });
  }
  const { service } = fixture({ rows, details });
  const result = await service.agendaOverview(workspace, 'actor', from, through);
  assert.equal(result.distributions.age_bands?.length, 1);
  assert.match(result.distributions.age_bands?.[0]?.range || '', /^(?:\d{1,2}–\d{1,2}|100\+)$/);
  assert.equal(result.distributions.age_bands?.[0]?.count, 5);
  assert.equal(result.distributions.suppressed_age_bands, false);
  assert.equal(JSON.stringify(result).includes('Pessoa 0'), false);
  assert.equal(JSON.stringify(result).includes('patient-0'), false);
});

test('agenda overview validates a bounded local period, professional reference and workspace access', async () => {
  const from = '2026-11-20T03:00:00.000Z';
  const through = '2026-11-21T03:00:00.000Z';
  const professionalId = '00000000-0000-4000-8000-000000000022';
  const { service, calls, permissions } = fixture({ details: {
    [professionalId]: record(professionalId, 'professional', 'Profissional sintético', { active_for_agenda: true }),
  } });
  await service.agendaOverview(workspace, 'actor', from, through, professionalId);
  assert.equal(calls[0]?.values[3], professionalId);
  assert.ok(permissions.some(args => args[1] === 'plugin.gastro-reports.read'));
  const week = await service.agendaOverview(workspace, 'actor', from, '2026-11-27T03:00:00.000Z');
  assert.equal(week.through, '2026-11-27T03:00:00.000Z');
  await assert.rejects(service.agendaOverview(workspace, 'actor', '2026-11-20', through), /intervalo local válido/);
  await assert.rejects(service.agendaOverview(workspace, 'actor', from, '2026-12-23T03:00:00.000Z'), /intervalo local válido/);
  await assert.rejects(service.agendaOverview(workspace, 'actor', from, through, 'not-a-uuid'), /ID inválido/);
  await assert.rejects(service.agendaOverview(workspace, 'actor', from, through, '00000000-0000-4000-8000-000000000099'), /inexistente, inativo ou sem acesso/);
});

test('professional options return only active authorized labels and require both report and clinical read permissions', async () => {
  const activeId = '00000000-0000-4000-8000-000000000031';
  const inactiveId = '00000000-0000-4000-8000-000000000032';
  const fixtureData = fixture({
    rows: [{ id: activeId }, { id: inactiveId }, { id: 'denied-professional' }],
    denied: ['denied-professional'],
    details: {
      [activeId]: record(activeId, 'professional', 'Profissional sintético', { active_for_agenda: true }),
      [inactiveId]: record(inactiveId, 'professional', 'Inativo', { active_for_agenda: true }, 'inactive'),
    },
  });
  const result = await fixtureData.service.professionalOptions(workspace, 'actor');
  assert.deepEqual(result, [{ id: activeId, label: 'Profissional sintético' }]);
  assert.deepEqual(fixtureData.permissions.map(args => args[1]), [
    'plugin.gastro-reports.read', 'plugin.gastro-clinic.read', 'plugin.gastro-reports.read', 'plugin.gastro-clinic.read',
  ]);
  assert.equal(JSON.stringify(result).includes('cpf'), false);
});

test('completed appointments aggregate only authorized records and never return record ids or patient data', async () => {
  const date = '2026-11-20T13:00:00.000Z';
  const { service, calls, permissions } = fixture({
    rows: [{ id: 'appointment-a', appointment_at: date }, { id: 'appointment-denied', appointment_at: date }],
    denied: ['appointment-denied'],
    details: {
      'appointment-a': record('appointment-a', 'appointment', 'Private appointment title', { starts_at: date, professional_id: 'professional-a', service_id: 'service-a', insurance_provider_id: 'provider-a' }, 'completed'),
      'professional-a': record('professional-a', 'professional', 'Profissional sintético', {}),
      'service-a': record('service-a', 'service_catalog', 'Consulta demonstrativa', {}),
      'provider-a': record('provider-a', 'insurance_provider', 'Convênio demonstrativo', {}),
    },
  });
  const result = await service.completedAppointments(workspace, 'actor', '2026-11-01', '2026-11-30', 'service');
  assert.deepEqual(result.groups, [{ label: 'Consulta demonstrativa', count: 1 }]);
  assert.equal(result.total, 1);
  assert.equal(result.report_type, 'completed');
  assert.deepEqual(Object.keys(result).sort(), ['from', 'generated_at', 'group_by', 'groups', 'period_mode', 'report_type', 'subgroup_by', 'through', 'total']);
  assert.equal(JSON.stringify(result).includes('appointment-a'), false);
  assert.equal(JSON.stringify(result).includes('Private appointment title'), false);
  assert.equal(calls.length, 1);
  assert.match(calls[0]!.sql, /state=\$4/);
  assert.equal(calls[0]!.values[0], workspace);
  assert.equal(calls[0]!.values[1], '2026-11-01T00:00:00.000Z');
  assert.equal(calls[0]!.values[2], '2026-12-01T00:00:00.000Z');
  assert.equal(calls[0]!.values[3], 'completed');
  assert.equal(permissions.length, 2);
  assert.ok(permissions.every(args => args[1] === 'plugin.gastro-reports.read' && args[2] === 'workspace' && args[3] === workspace));
});

test('appointments and linked labels are constrained to the requested workspace and record kinds', async () => {
  const date = '2026-11-20T13:00:00.000Z';
  const { service } = fixture({
    rows: [{ id: 'appointment-a', appointment_at: date }],
    details: {
      'appointment-a': record('appointment-a', 'appointment', 'Demo', { starts_at: date, professional_id: 'foreign-professional' }, 'completed'),
      'foreign-professional': record('foreign-professional', 'professional', 'Nome de outro workspace', {}, 'active', '00000000-0000-4000-8000-000000000099'),
    },
  });
  const result = await service.completedAppointments(workspace, 'actor', '2026-11-20', '2026-11-20', 'professional');
  assert.deepEqual(result.groups, [{ label: 'Referência sem acesso', count: 1 }]);
  assert.equal(JSON.stringify(result).includes('Nome de outro workspace'), false);
});

test('all four primary groupers and their twelve distinct subgroups aggregate authorized references without exposing IDs', async () => {
  const date = '2026-11-20T13:00:00.000Z';
  const { service } = fixture({
    rows: [{ id: 'appointment-a', appointment_at: date }],
    details: {
      'appointment-a': record('appointment-a', 'appointment', 'Private title', {
        starts_at: date, patient_id: 'patient-a', insurance_provider_id: 'provider-a', service_id: 'service-a', professional_id: 'professional-a',
      }, 'completed'),
      'patient-a': record('patient-a', 'patient', 'Pessoa sintética', {}),
      'provider-a': record('provider-a', 'insurance_provider', 'Convênio sintético', {}),
      'service-a': record('service-a', 'service_catalog', 'Procedimento sintético', {}),
      'professional-a': record('professional-a', 'professional', 'Profissional sintético', {}),
    },
  });
  const categories = ['patient', 'insurance', 'service', 'professional'] as const;
  let combinations = 0;
  for (const primary of categories) for (const secondary of categories) {
    if (primary === secondary) continue;
    const result = await service.completedAppointments(workspace, 'actor', '2026-11-20', '2026-11-20', primary, secondary);
    assert.equal(result.group_by, primary);
    assert.equal(result.subgroup_by, secondary);
    assert.equal(result.total, 1);
    assert.equal(result.groups[0]?.count, 1);
    assert.equal(result.groups[0]?.subgroups?.[0]?.count, 1);
    assert.equal(JSON.stringify(result).includes('patient-a'), false);
    assert.equal(JSON.stringify(result).includes('appointment-a'), false);
    combinations += 1;
  }
  assert.equal(combinations, 12);
});

test('patient grouping reveals the patient title only after record-level authorization', async () => {
  const date = '2026-11-20T13:00:00.000Z';
  const unauthorized = fixture({
    rows: [{ id: 'appointment-a', appointment_at: date }],
    denied: ['patient-a'],
    details: {
      'appointment-a': record('appointment-a', 'appointment', 'Private title', { starts_at: date, patient_id: 'patient-a' }, 'completed'),
      'patient-a': record('patient-a', 'patient', 'Pessoa cujo acesso foi negado', {}),
    },
  });
  const result = await unauthorized.service.completedAppointments(workspace, 'actor', '2026-11-20', '2026-11-20', 'patient');
  assert.deepEqual(result.groups, [{ label: 'Referência sem acesso', count: 1 }]);
  assert.equal(JSON.stringify(result).includes('Pessoa cujo acesso foi negado'), false);
});

test('patient absence report includes only current no-show transitions and authorized patient labels', async () => {
  const date = '2026-11-20T13:00:00.000Z';
  const { service, calls } = fixture({
    rows: [{ id: 'absence-a', appointment_at: date }],
    details: {
      'absence-a': record('absence-a', 'appointment', 'Private appointment', { starts_at: date, patient_id: 'patient-a' }, 'no_show'),
      'patient-a': record('patient-a', 'patient', 'Pessoa sintética', {}),
    },
  });
  const result = await service.patientAbsences(workspace, 'actor', '2026-11-14', '2026-11-20');
  assert.equal(result.report_type, 'patient_absences');
  assert.equal(result.group_by, 'patient');
  assert.deepEqual(result.groups, [{ label: 'Pessoa sintética', count: 1 }]);
  assert.equal(calls[0]?.values[3], 'no_show');
  assert.equal(JSON.stringify(result).includes('patient-a'), false);
  assert.equal(JSON.stringify(result).includes('absence-a'), false);
});

test('period and group filters fail closed and disabled dependencies block the report', async () => {
  const { service } = fixture();
  await assert.rejects(service.completedAppointments(workspace, 'actor', '2026-02-30', '2026-03-01', 'service'), /período válido/);
  await assert.rejects(service.completedAppointments(workspace, 'actor', '2026-02-02', '2026-02-01', 'service'), /período válido/);
  await assert.rejects(service.completedAppointments(workspace, 'actor', '2025-01-01', '2026-01-02', 'service'), /366 dias/);
  const all = await service.completedAppointments(workspace, 'actor', '0001-01-01', '2026-11-30', 'service', undefined, 'all');
  assert.equal(all.from, null);
  assert.equal(all.period_mode, 'all');
  await assert.rejects(service.completedAppointments(workspace, 'actor', '1900-01-01', '2026-11-30', 'service', undefined, 'all'), /início de histórico/);
  await assert.rejects(service.completedAppointments(workspace, 'actor', '0001-01-01', '2026-11-30', 'service', undefined, 'weekly'), /Tipo de período/);
  await assert.rejects(service.completedAppointments(workspace, 'actor', '2026-11-01', '2026-11-30', 'cid'), /Agrupamento de relatório inválido/);
  await assert.rejects(service.completedAppointments(workspace, 'actor', '2026-11-01', '2026-11-30', 'patient', 'patient'), /precisam ser diferentes/);
  const disabled = fixture({ enabled: false });
  await assert.rejects(disabled.service.completedAppointments(workspace, 'actor', '2026-11-01', '2026-11-30', 'service'), /plugin de relatórios/);
  assert.equal(disabled.calls.length, 0);
});

test('full-range report fails instead of returning a partial result above the cap', async () => {
  const tooMany = fixture({ rows: Array.from({ length: 5_001 }, (_, index) => ({ id: `appointment-${index}`, appointment_at: '2026-11-20T13:00:00.000Z' })) });
  await assert.rejects(tooMany.service.completedAppointments(workspace, 'actor', '0001-01-01', '2026-11-30', 'service', undefined, 'all'), error => error instanceof HttpException && error.getStatus() === 413);
});

test('workspace report permission is required before querying and checked again before returning', async () => {
  const deniedBeforeRead = fixture({ permissionDeniedAt: 1 });
  await assert.rejects(deniedBeforeRead.service.completedAppointments(workspace, 'actor', '2026-11-01', '2026-11-30', 'service'), /denied/);
  assert.equal(deniedBeforeRead.calls.length, 0);

  const deniedBeforeReturn = fixture({
    permissionDeniedAt: 2,
    rows: [{ id: 'appointment-a', appointment_at: '2026-11-20T13:00:00.000Z' }],
    details: { 'appointment-a': record('appointment-a', 'appointment', 'Do not return', { starts_at: '2026-11-20T13:00:00.000Z', service_id: null }, 'completed') },
  });
  await assert.rejects(deniedBeforeReturn.service.completedAppointments(workspace, 'actor', '2026-11-01', '2026-11-30', 'service'), /denied/);
});

test('clinical fields require permission through the end of indication and agenda reads', async () => {
  const indication = fixture({ permissionDeniedAt: 4 });
  await assert.rejects(indication.service.patientsByIndication(workspace, 'actor', '2026-11-01', '2026-11-30'), /denied/);
  let checks = 0;
  const agenda = fixture({ checkClinic: () => ++checks === 1 });
  const result = await agenda.service.agendaOverview(workspace, 'actor', '2026-11-20T03:00:00.000Z', '2026-11-21T03:00:00.000Z');
  assert.equal(checks, 2);
  assert.equal(result.distributions.age_bands, null);
  assert.equal(result.distributions.age_as_of_utc, null);
  assert.equal(result.distributions.suppressed_age_bands, false);
});

test('professional lookup bounds concurrent detail reads and excludes foreign professionals', async () => {
  const rows = Array.from({ length: 45 }, (_, i) => ({ id: String(i) }));
  let active = 0;
  let maximum = 0;
  const records = { detail: async (_plugin: string, id: string) => {
    active++;
    maximum = Math.max(maximum, active);
    await new Promise<void>(resolve => setImmediate(resolve));
    active--;
    return record(id, 'professional', 'Nome ' + id, {}, 'active', id === '44' ? 'foreign' : workspace);
  } };
  const service = new GastroReportsService(
    { one: async () => ({ id: workspace }), query: async () => rows } as never,
    { require: async () => undefined } as never,
    { isEnabled: () => true } as never, records as never,
  );
  const options = await service.professionalOptions(workspace, 'actor');
  assert.equal(maximum, 20);
  assert.equal(options.length, 44);
  assert.ok(options.every(item => item.id !== '44'));
});
