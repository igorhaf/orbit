import test from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionRecords } from './plugins/records/records.service';
import { PluginRegistry } from './execution/registries';
import { DocumentScanner } from './plugins/records/documents';
import { clinicalTemplateFieldTypes, gastroClinicPlugin, professionalAppointmentDefaults, validateClinicalTemplate, validateCommunicationSettingDraft, validateCommunicationTemplate, validateProfessionalSchedule } from './gastro-clinic.plugin';
import { profileSimulationPluginExamples } from './access/profile-simulation-plugins';
import { isProtectedFieldEnvelope, protectRecordPayload, unprotectRecordPayload } from './data-protector';
import type { RecordValidationContext } from './plugins/contract';

test('Gastro clinic contribution declares patient, professional and appointment records under Orbita contracts', () => {
  assert.deepEqual(Object.keys(gastroClinicPlugin.contributions?.recordKinds || {}).sort(), ['appointment', 'appointment_waitlist', 'clinical_template', 'communication_setting_draft', 'communication_template', 'contact', 'encounter', 'insurance_plan', 'insurance_provider', 'patient', 'patient_coverage', 'professional', 'professional_schedule', 'schedule_block', 'service_catalog', 'specialty', 'team_catalog']);
  assert.deepEqual(gastroClinicPlugin.dependencies, ['versioned-records', 'workspaces']);
  assert.equal(gastroClinicPlugin.parentPlugin, 'versioned-records');
  assert.deepEqual(gastroClinicPlugin.contributions?.calendarSources, [{ providerId: 'gastro-clinic', label: 'Agenda clínica' }]);
  assert.ok(gastroClinicPlugin.contributions?.navigation?.some(item => item.id === 'gastro-agenda' && item.href === '/calendar'));
  assert.ok(gastroClinicPlugin.contributions?.navigation?.some(item => item.id === 'gastro-appointments' && item.href === '/extensions/gastro-clinic?kind=appointment'));
  assert.ok(gastroClinicPlugin.contributions?.navigation?.some(item => item.id === 'gastro-schedule-blocks' && item.href === '/extensions/gastro-clinic?kind=schedule_block'));
  assert.ok(gastroClinicPlugin.contributions?.navigation?.some(item => item.id === 'gastro-form-templates' && item.href === '/gastro-templates'));
  const profileExamples = gastroClinicPlugin.contributions?.profileSimulationExamples;
  assert.ok(profileExamples?.({ roleId: 'clinic-reader', roleName: 'Leitura', permissions: ['plugin.gastro-clinic.read'] }).some(example => example.type === 'team_catalog' && example.is_demo));
  assert.ok(profileExamples?.({ roleId: 'clinic-reader', roleName: 'Leitura', permissions: ['plugin.gastro-clinic.read'] }).some(example => example.type === 'clinical_template' && example.is_demo));
  assert.ok(!profileExamples?.({ roleId: 'clinic-writer', roleName: 'Escrita', permissions: ['plugin.gastro-clinic.write'] }).some(example => example.type === 'clinical_template'));
  assert.ok(gastroClinicPlugin.contributions?.navigation?.some(item => item.id === 'gastro-patients' && item.href === '/extensions/gastro-clinic?kind=patient'));
  for (const [id, kind] of [['gastro-professionals', 'professional'], ['gastro-teams', 'team_catalog'], ['gastro-specialties', 'specialty'], ['gastro-services', 'service_catalog'], ['gastro-insurance', 'insurance_provider'], ['gastro-coverage', 'patient_coverage']])
    assert.ok(gastroClinicPlugin.contributions?.navigation?.some(item => item.id === id && item.href === `/extensions/gastro-clinic?kind=${kind}`), `${id} points to its filtered administrative catalog`);
  const navigation = gastroClinicPlugin.contributions?.navigation || [];
  assert.equal(navigation.find(item => item.id === 'gastro-agenda')?.group?.id, 'gastro-care');
  assert.equal(navigation.find(item => item.id === 'gastro-services')?.group?.id, 'gastro-catalogs');
  assert.equal(gastroClinicPlugin.contributions?.recordKinds?.appointment.schema.properties instanceof Object, true);
  for (const [kind, permission] of [
    ['patient', 'plugin.gastro-clinic.patient.write'], ['appointment', 'plugin.gastro-clinic.appointment.write'],
    ['appointment_waitlist', 'plugin.gastro-clinic.appointment_waitlist.write'], ['schedule_block', 'plugin.gastro-clinic.schedule_block.write'],
    ['team_catalog', 'plugin.gastro-clinic.team_catalog.write'],
  ] as const) {
    assert.deepEqual(gastroClinicPlugin.contributions!.recordKinds![kind].managePermissions, [permission]);
    assert.ok(gastroClinicPlugin.capabilities?.some(capability => capability.permissions?.includes(permission)));
  }
  assert.doesNotThrow(() => new PluginRegistry().register({ ...gastroClinicPlugin, parentPlugin: undefined, dependencies: [] }));
  assert.equal((gastroClinicPlugin.contributions?.recordKinds?.appointment.schema.properties as Record<string, Record<string, unknown>>).patient_id.recordKind, 'patient');
  assert.equal((gastroClinicPlugin.contributions?.recordKinds?.appointment.schema.properties as Record<string, Record<string, unknown>>).professional_id.recordKind, 'professional');
  const appointment = gastroClinicPlugin.contributions!.recordKinds!.appointment;
  assert.deepEqual(appointment.stateLabels, {
    scheduled: 'Agendado', confirmed: 'Confirmado', waiting: 'Aguardando atendimento', no_show: 'Não compareceu', completed: 'Paciente atendido', cancelled: 'Cancelado',
  });
  assert.deepEqual(appointment.hiddenTransitions, ['cancelled']);
  const cancelAppointment = appointment.detailActions?.find(action => action.id === 'cancel-appointment');
  assert.deepEqual(cancelAppointment?.transition?.reasonChoices?.map(option => option.label), [
    'Desmarcado pela clínica', 'Desmarcado pelo paciente', 'Paciente não compareceu', 'Outro motivo', 'Não excluir',
  ]);
  assert.equal(cancelAppointment?.transition?.noOpValue, 'Não excluir');
  assert.doesNotThrow(() => new PluginRegistry().register({
    id: 'gastro-appointment-contract', name: 'Gastro appointment contract', version: '1.0.0',
    capabilities: [{ id: 'manage', name: 'Manage appointments', permissions: ['plugin.gastro-clinic.appointment.write'] }],
    contributions: { recordKinds: { appointment } },
  }));
  const encounter = gastroClinicPlugin.contributions!.recordKinds!.encounter;
  assert.equal(encounter.initial, 'in_progress');
  assert.deepEqual(encounter.transitions, { in_progress: ['completed'], completed: [] });
  assert.deepEqual(encounter.immutable, ['completed']);
  assert.deepEqual(Object.keys(encounter.schema.properties || {}).sort(), ['appointment_id', 'note', 'patient_id', 'professional_id']);
  assert.ok(gastroClinicPlugin.contributions?.recordKinds?.patient.sensitiveFields?.includes('display_name'));
  assert.ok(gastroClinicPlugin.contributions?.recordKinds?.patient.sensitiveFields?.includes('birth_date'));
  assert.ok(gastroClinicPlugin.contributions?.recordKinds?.patient.sensitiveFields?.includes('mobile_phone'));
  assert.deepEqual(gastroClinicPlugin.contributions?.recordKinds?.patient.fieldAccess, Object.fromEntries(
    ['clinical_background', 'surgical_background', 'family_background', 'habits', 'tags'].map(field => [field, {
      read: 'plugin.gastro-clinic.clinical.read', write: 'plugin.gastro-clinic.clinical.write',
    }]),
  ));
  assert.ok(gastroClinicPlugin.capabilities?.some(capability => capability.permissions?.includes('plugin.gastro-clinic.clinical.read')));
  assert.ok(gastroClinicPlugin.capabilities?.some(capability => capability.permissions?.includes('plugin.gastro-clinic.clinical.write')));
  assert.deepEqual(gastroClinicPlugin.contributions?.recordKinds?.patient.titlePolicy, { mode: 'fixed', value: 'Pessoa atendida', displayField: 'display_name' });
  const template = gastroClinicPlugin.contributions!.recordKinds!.clinical_template;
  assert.equal(template.initial, 'draft');
  assert.deepEqual(template.transitions, { draft: [] });
  assert.equal(template.managePermission, 'plugin.gastro-clinic.write');
  assert.equal(template.resourceScoped, true);
  assert.equal((gastroClinicPlugin.contributions?.recordKinds?.patient.schema.properties as Record<string, Record<string, unknown>>).email.format, 'email');
  const patientSchema = gastroClinicPlugin.contributions!.recordKinds!.patient.schema as Record<string, unknown>;
  const fieldGroups = patientSchema['x-orbit-field-groups'] as Array<{ id: string; fields: string[] }>;
  assert.deepEqual(fieldGroups.map(group => group.id), ['personal', 'care-team', 'complementary', 'chart-tags']);
  assert.deepEqual([...new Set(fieldGroups.flatMap(group => group.fields))].sort(), Object.keys(patientSchema.properties as Record<string, unknown>).sort());
});

test('patient chart markers are local, versioned, encrypted and protected by clinical permissions', () => {
  assert.equal(gastroClinicPlugin.version, '1.4.1');
  const patient = gastroClinicPlugin.contributions!.recordKinds!.patient;
  const tags = (patient.schema.properties as Record<string, unknown>).tags;
  assert.deepEqual(tags, {
    type: 'array', title: 'Marcadores locais do prontuário',
    description: 'Rótulos vinculados somente a esta pessoa. Não existe catálogo compartilhado nem efeito em outros módulos.',
    maxItems: 40, uniqueItems: true, items: { type: 'string', minLength: 1, maxLength: 80, title: 'Marcador' },
  });
  assert.deepEqual(patient.fieldAccess?.tags, {
    read: 'plugin.gastro-clinic.clinical.read', write: 'plugin.gastro-clinic.clinical.write',
  });
  assert.ok(patient.sensitiveFields?.includes('tags'));
  const groups = patient.schema['x-orbit-field-groups'] as Array<{ id: string; fields: string[] }>;
  assert.ok(groups.some(group => group.id === 'chart-tags' && group.fields.includes('tags')));
});

test('patient records remain private to their creator or an explicit resource grant', async () => {
  const authorize = gastroClinicPlugin.contributions!.recordKinds!.patient.authorizeRecord!;
  const recordId = '00000000-0000-4000-8000-000000000121';
  const makeContext = (owner: boolean, granted: boolean): RecordValidationContext => ({
    actorId: owner ? 'owner' : 'administrator', recordId,
    isRecordOwner: async () => owner,
    resolveRecord: async () => null,
    hasPermission: async () => true,
    hasGlobalPermission: async () => true,
    hasWorkspacePermission: async () => true,
    hasPermissionOnResource: async () => granted,
  });

  assert.equal(await authorize('owner', 'read', 'active', {}, makeContext(true, false)), true);
  assert.equal(await authorize('owner', 'write', 'active', {}, makeContext(true, false)), true);
  assert.equal(await authorize('administrator', 'read', 'active', {}, makeContext(false, false)), false,
    'global administrative permissions do not share another profile’s patient records');
  assert.equal(await authorize('administrator', 'write', 'active', {}, makeContext(false, false)), false);
  assert.equal(await authorize('administrator', 'read', 'active', {}, makeContext(false, true)), true,
    'a separately authorized record grant permits access');
});

test('clinical form templates accept only bounded generic fields and remain draft configuration', () => {
  const valid = { code: 'GO-MOD-001', name: 'Cadastro fictício', sections: [{ id: 'identificacao', title: 'Identificação', fields: [
    { id: 'nome', label: 'Nome demonstrativo', type: 'text', required: false },
    { id: 'peso', label: 'Valor demonstrativo', type: 'number', required: false, unit: 'kg', decimal_places: 2 },
    { id: 'preferencia', label: 'Opção de exemplo', type: 'multiple_choice', required: false, options: ['Opção A', 'Opção B'] },
  ] }] };
  assert.deepEqual(validateClinicalTemplate(valid), []);
  assert.equal(clinicalTemplateFieldTypes.length, 14);
  const configuredTypes = clinicalTemplateFieldTypes.map((type, index) => ({
    id: `field_${index}`, label: `Campo ${index}`, type, required: false,
    ...(type === 'number' ? { unit: 'kg', decimal_places: 2 } : {}),
    ...(type === 'single_choice' ? { options: ['Uma opção'] } : {}),
    ...(type === 'multiple_choice' ? { options: ['Opção A', 'Opção B'] } : {}),
    ...(type === 'table_lookup' ? { source_label: 'CID-10' } : {}),
    ...(type === 'budget' ? { price_table_label: 'TUSS' } : {}),
  }));
  assert.deepEqual(validateClinicalTemplate({ code: 'GO-MOD-ALL', name: 'Tipos observados', sections: [{ id: 'tipos', title: 'Tipos', fields: configuredTypes }] }), []);
  assert.equal(gastroClinicPlugin.contributions!.recordKinds!.clinical_template.initial, 'draft');
  assert.deepEqual(validateClinicalTemplate({ ...valid, sections: [{ ...valid.sections[0], fields: [
    { id: 'choice', label: 'Opção', type: 'multiple_choice', required: false, options: ['Sim', 'sim'] },
  ] }] }).map(issue => issue.code), ['clinical_template_choices']);
  assert.deepEqual(validateClinicalTemplate({ ...valid, sections: [{ ...valid.sections[0], fields: [
    { id: 'text', label: 'Texto', type: 'text', required: false, unit: 'kg' },
  ] }] }).map(issue => issue.code), ['clinical_template_numeric_options']);
  assert.ok(validateClinicalTemplate({ ...valid, sections: [valid.sections[0], { ...valid.sections[0] }] }).some(issue => issue.code === 'clinical_template_section_duplicate'));
});

test('Gastro professional records expose observed administrative identifiers without account credentials', () => {
  const professional = gastroClinicPlugin.contributions!.recordKinds!.professional;
  const properties = professional.schema.properties as Record<string, Record<string, unknown>>;
  assert.deepEqual(professional.schema.required, ['code', 'display_name', 'team']);
  for (const field of ['email', 'cpf', 'mobile_phone', 'council_number', 'rqe', 'cnes', 'cbo']) assert.ok(properties[field]);
  assert.equal(properties.email.format, 'email');
  assert.equal(properties.cbo.title, 'CBO');
  assert.match(String(properties.cbo.description), /não é validação de habilitação profissional/);
  assert.ok(!('password' in properties) && !('confirmPassword' in properties));
  for (const field of ['display_name', 'email', 'cpf', 'mobile_phone', 'council_number', 'rqe', 'cnes', 'cbo'])
    assert.ok(professional.sensitiveFields?.includes(field), `${field} is protected before storage`);
  const fieldGroups = professional.schema['x-orbit-field-groups'] as Array<{ id: string; fields: string[] }>;
  assert.deepEqual(fieldGroups.map(group => group.id), ['profile', 'insurance-links', 'credentials']);
  assert.deepEqual([...new Set(fieldGroups.flatMap(group => group.fields))].sort(), Object.keys(properties).sort());
});

test('professional insurance links accept only active providers from the same workspace', async () => {
  const professional = gastroClinicPlugin.contributions!.recordKinds!.professional;
  const properties = professional.schema.properties as Record<string, Record<string, unknown>>;
  assert.deepEqual(properties.insurance_provider_ids.items, { type: 'string', format: 'uuid', recordKind: 'insurance_provider' });
  const validate = professional.validate!;
  const context = {
    resolveLatestRecord: async (id: string) => id === 'active-provider'
      ? { id, pluginId: 'gastro-clinic', kind: 'insurance_provider', state: 'active', revision: 1, payload: {} }
      : id === 'inactive-provider'
        ? { id, pluginId: 'gastro-clinic', kind: 'insurance_provider', state: 'inactive', revision: 1, payload: {} }
        : { id, pluginId: 'another-product', kind: 'insurance_provider', state: 'active', revision: 1, payload: {} },
  };
  const payload = { code: 'GO-DEMO-P01', display_name: 'Profissional demonstrativo', team: 'Equipe demonstrativa', insurance_provider_ids: ['active-provider', 'inactive-provider', 'external-provider'] };
  const issues = await validate(payload, context as never);
  assert.deepEqual(issues.map(item => item.code), ['professional_insurance_provider_reference', 'professional_insurance_provider_reference']);
  assert.deepEqual(await validate({ ...payload, insurance_provider_ids: ['active-provider'] }, context as never), []);
});

test('professional team catalog links are optional, same-product and active without granting access', async () => {
  assert.equal(gastroClinicPlugin.version, '1.4.1');
  const teams = gastroClinicPlugin.contributions!.recordKinds!.team_catalog;
  const professional = gastroClinicPlugin.contributions!.recordKinds!.professional;
  const properties = professional.schema.properties as Record<string, Record<string, unknown>>;
  assert.deepEqual(teams.managePermissions, ['plugin.gastro-clinic.team_catalog.write']);
  assert.deepEqual(teams.searchableFields, ['code', 'name']);
  assert.equal(teams.resourceScoped, true);
  assert.deepEqual(properties.team_id, {
    type: 'string', format: 'uuid', title: 'Equipe cadastrada',
    description: 'Vínculo organizacional opcional. Não concede permissões de usuário.', recordKind: 'team_catalog',
  });
  const validate = professional.validate!;
  const context = { resolveLatestRecord: async (id: string) => id === 'active-team'
    ? { id, pluginId: 'gastro-clinic', kind: 'team_catalog', state: 'active', revision: 1, payload: {} }
    : id === 'inactive-team'
      ? { id, pluginId: 'gastro-clinic', kind: 'team_catalog', state: 'inactive', revision: 1, payload: {} }
      : { id, pluginId: 'another-product', kind: 'team_catalog', state: 'active', revision: 1, payload: {} },
  };
  const base = { code: 'GO-DEMO-P03', display_name: 'Profissional sintético', team: 'Equipe legada' };
  assert.deepEqual(await validate({ ...base, team_id: 'active-team' }, context as never), []);
  assert.deepEqual(await validate(base, context as never), []);
  assert.deepEqual((await validate({ ...base, team_id: 'inactive-team' }, context as never)).map(item => item.code), ['professional_team_reference']);
  assert.deepEqual((await validate({ ...base, team_id: 'external-team' }, context as never)).map(item => item.code), ['professional_team_reference']);
});

test('appointment creation applies professional service and duration defaults without overriding explicit input', async () => {
  const scopes: string[] = [];
  const context = {
    listLatestRecords: async (_plugin: string, kind: string, _match: Record<string, string>, state: string | undefined, _limit: number, scope: string) => {
      scopes.push(scope);
      return kind === 'professional_schedule' && state === 'active' ? [{
        id: 'schedule', pluginId: 'gastro-clinic', kind, state: 'active', revision: 1,
        payload: { professional_id: 'professional', default_procedure_id: 'service', procedure_duration_minutes: 45 },
      }] : [];
    },
    resolveLatestRecord: async (id: string) => id === 'service'
      ? { id, pluginId: 'gastro-clinic', kind: 'service_catalog', state: 'active', revision: 1, payload: { duration_minutes: 30 } }
      : null,
  };
  const input = { professional_id: 'professional', starts_at: '2026-12-01T14:00:00.000Z' };
  assert.deepEqual(await professionalAppointmentDefaults(input, context as never), {
    service_id: 'service', ends_at: '2026-12-01T14:45:00.000Z',
  });
  assert.ok(scopes.every(scope => scope === 'gastro-clinic:agenda:professional'));
  assert.deepEqual(await professionalAppointmentDefaults({ ...input, service_id: 'chosen', ends_at: '2026-12-01T15:00:00.000Z' }, context as never), {});
  const serviceDurationOnly = {
    ...context,
    listLatestRecords: async () => [{ id: 'schedule', pluginId: 'gastro-clinic', kind: 'professional_schedule', state: 'active', revision: 1, payload: { default_procedure_id: 'service' } }],
  };
  assert.deepEqual(await professionalAppointmentDefaults(input, serviceDurationOnly as never), {
    service_id: 'service', ends_at: '2026-12-01T14:30:00.000Z',
  });
});

test('Gastro professional identifiers are encrypted and restored with the Orbita record protection contract', () => {
  const professional = gastroClinicPlugin.contributions!.recordKinds!.professional;
  const payload = {
    code: 'GO-DEMO-P02', display_name: 'Profissional sintético', team: 'Equipe demonstrativa',
    email: 'professional@example.invalid', cpf: 'cpf-sentinel', mobile_phone: 'phone-sentinel',
    council_number: 'council-sentinel', rqe: 'rqe-sentinel', cnes: 'cnes-sentinel',
  };
  const context = { pluginId: 'gastro-clinic', kind: 'professional', recordId: 'fixture-professional', revision: 1 };
  const originalKey = process.env.ORBIT_DATA_ENCRYPTION_KEY;
  try {
    process.env.ORBIT_DATA_ENCRYPTION_KEY = 'synthetic-test-key-only';
    const stored = protectRecordPayload(payload, professional.sensitiveFields || [], context);
    for (const field of ['display_name', 'email', 'cpf', 'mobile_phone', 'council_number', 'rqe', 'cnes']) {
      assert.equal(isProtectedFieldEnvelope(stored[field]), true, `${field} is encrypted`);
      assert.equal(JSON.stringify(stored).includes(String(payload[field as keyof typeof payload])), false, `${field} is not stored in plaintext`);
    }
    assert.deepEqual(unprotectRecordPayload(stored, professional.sensitiveFields || [], context), payload);
  } finally {
    if (originalKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
    else process.env.ORBIT_DATA_ENCRYPTION_KEY = originalKey;
  }
});

test('Gastro auxiliary contacts follow the observed required-name and optional-email contract', () => {
  const contact = gastroClinicPlugin.contributions!.recordKinds!.contact;
  assert.ok(gastroClinicPlugin.contributions!.navigation!.some(item => item.id === 'gastro-contacts' && item.href === '/extensions/gastro-clinic?kind=contact' && item.group?.id === 'gastro-catalogs'));
  assert.deepEqual(contact.schema.required, ['name']);
  assert.equal((contact.schema.properties as Record<string, Record<string, unknown>>).email.format, 'email');
  assert.deepEqual(contact.titlePolicy, { mode: 'fixed', value: 'Contato auxiliar', displayField: 'name' });
  assert.deepEqual(contact.searchableFields, ['name', 'email', 'phone']);
  for (const field of ['name', 'email', 'phone', 'address']) assert.ok(contact.sensitiveFields?.includes(field));
  assert.deepEqual(contact.transitions, { active: ['inactive'], inactive: ['active'] });
});

test('Gastro communication templates are versioned drafts with a local preview and no delivery action', () => {
  const definition = gastroClinicPlugin.contributions!.recordKinds!.communication_template;
  assert.equal(definition.initial, 'draft');
  assert.deepEqual(definition.transitions, { draft: [] });
  assert.deepEqual(definition.schema.required, ['name', 'template_type', 'body']);
  assert.deepEqual(definition.titlePolicy, { mode: 'fixed', value: 'Modelo de comunicação', displayField: 'name' });
  assert.deepEqual(definition.templatePreview?.fields, ['subject', 'body']);
  assert.ok(!definition.detailActions?.some(action => action.id.includes('send')));
  assert.deepEqual(validateCommunicationTemplate({ template_type: 'birthday_email', subject: '', body: 'Olá' }).map(item => item.code), ['communication_subject_required']);
  assert.deepEqual(validateCommunicationTemplate({ template_type: 'sms_reminder', body: 'Olá #patient_phone#' }).map(item => item.code), ['communication_placeholder_unknown']);
  assert.deepEqual(validateCommunicationTemplate({ template_type: 'sms_reminder', body: 'Olá #nome_paciente#' }), []);
  const examples = gastroClinicPlugin.contributions!.profileSimulationExamples!({ actorId: 'root', profileId: 'root', permissions: ['plugin.gastro-clinic.read'] } as never);
  assert.ok(examples.some(example => example.type === 'communication_template' && example.is_demo));
});

test('professional communication settings are versioned workspace drafts and cannot activate delivery', () => {
  const definition = gastroClinicPlugin.contributions!.recordKinds!.communication_setting_draft;
  assert.equal(definition.initial, 'draft');
  assert.deepEqual(definition.transitions, { draft: [] });
  assert.deepEqual(definition.schema.required, ['name', 'channel']);
  assert.deepEqual(definition.titlePolicy, { mode: 'fixed', value: 'Configuração de comunicação', displayField: 'name' });
  assert.deepEqual(definition.templatePreview?.fields, ['subject', 'custom_msg', 'custom_email', 'content']);
  for (const field of ['custom_msg', 'custom_email', 'subject', 'content']) assert.ok(definition.sensitiveFields?.includes(field));
  assert.ok(!definition.detailActions?.some(action => /send|activate|publish/i.test(action.id)));
  assert.deepEqual(validateCommunicationSettingDraft({ channel: 'sms', name: 'Lembrete' }), []);
  assert.deepEqual(validateCommunicationSettingDraft({ channel: 'birthday_email', subject: '', content: '' }).map(item => item.code), ['communication_draft_subject_required', 'communication_draft_content_required']);
  assert.deepEqual(validateCommunicationSettingDraft({ channel: 'sms', custom_msg: 'Olá #patient_phone#' }).map(item => item.code), ['communication_draft_placeholder_unknown']);
  assert.deepEqual(validateCommunicationSettingDraft({ channel: 'sms', custom_msg: 'Olá #nome_paciente#' }), []);
  const examples = gastroClinicPlugin.contributions!.profileSimulationExamples!({ actorId: 'root', profileId: 'root', permissions: ['plugin.gastro-clinic.read'] } as never);
  assert.ok(examples.some(example => example.type === 'communication_setting_draft' && example.is_demo && example.state === 'draft'));
});

test('Gastro coverage links active same-workspace people, providers and plans without billing side effects', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.patient_coverage.validate!;
  const providerId = 'provider-a';
  const context = {
    resolveLatestRecord: async (id: string) => {
      if (id === 'patient') return { id, pluginId: 'gastro-clinic', kind: 'patient', state: 'active', revision: 1, payload: {} };
      if (id === providerId) return { id, pluginId: 'gastro-clinic', kind: 'insurance_provider', state: 'active', revision: 1, payload: {} };
      if (id === 'provider-b') return { id, pluginId: 'gastro-clinic', kind: 'insurance_provider', state: 'active', revision: 1, payload: {} };
      if (id === 'plan-a') return { id, pluginId: 'gastro-clinic', kind: 'insurance_plan', state: 'active', revision: 1, payload: { provider_id: providerId } };
      if (id === 'plan-b') return { id, pluginId: 'gastro-clinic', kind: 'insurance_plan', state: 'active', revision: 1, payload: { provider_id: 'provider-b' } };
      return null;
    },
  };
  assert.deepEqual(await validate({ patient_id: 'patient', provider_id: providerId, plan_id: 'plan-a' }, context as never), []);
  const issues = await validate({ patient_id: 'patient', provider_id: providerId, plan_id: 'plan-b' }, context as never);
  assert.deepEqual(issues.map(item => item.code), ['coverage_plan_reference']);
  assert.ok(gastroClinicPlugin.contributions!.recordKinds!.patient_coverage.sensitiveFields?.includes('member_number'));
});

test('Gastro coverage rejects inactive or inaccessible patient, provider and plan references', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.patient_coverage.validate!;
  const states: Record<string, { kind: string; state: string; payload?: Record<string, unknown> }> = {
    'patient-active': { kind: 'patient', state: 'active' },
    patient: { kind: 'patient', state: 'inactive' },
    provider: { kind: 'insurance_provider', state: 'active' },
    plan: { kind: 'insurance_plan', state: 'active', payload: { provider_id: 'provider' } },
    'foreign-plan': { kind: 'insurance_plan', state: 'active', payload: { provider_id: 'other-provider' } },
    'inactive-provider': { kind: 'insurance_provider', state: 'inactive' },
    'inactive-plan': { kind: 'insurance_plan', state: 'inactive', payload: { provider_id: 'provider' } },
  };
  const context = {
    resolveLatestRecord: async (id: string) => {
      const entry = states[id];
      return entry ? { id, pluginId: 'gastro-clinic', ...entry, revision: 1, payload: entry.payload || {} } : null;
    },
  };
  const valid = { patient_id: 'patient-active', provider_id: 'provider', plan_id: 'plan' };
  const inactivePatient = await validate({ ...valid, patient_id: 'patient' }, context as never);
  assert.deepEqual(inactivePatient.map(item => item.code), ['coverage_patient_reference']);
  const inactiveProvider = await validate({ ...valid, provider_id: 'inactive-provider' }, context as never);
  assert.deepEqual(inactiveProvider.map(item => item.code), ['coverage_provider_reference', 'coverage_plan_reference']);
  const invalidPlan = await validate({ ...valid, plan_id: 'foreign-plan' }, context as never);
  assert.deepEqual(invalidPlan.map(item => item.code), ['coverage_plan_reference']);
  const inactivePlan = await validate({ ...valid, plan_id: 'inactive-plan' }, context as never);
  assert.deepEqual(inactivePlan.map(item => item.code), ['coverage_plan_reference']);
  const inaccessiblePatient = await validate({ ...valid, patient_id: 'unavailable' }, context as never);
  assert.deepEqual(inaccessiblePatient.map(item => item.code), ['coverage_patient_reference']);
});

test('Gastro waitlist validates a scheduled conversion and creates an appointment with a system link', async () => {
  const definition = gastroClinicPlugin.contributions!.recordKinds!.appointment_waitlist;
  assert.equal(definition.initial, 'waiting');
  assert.deepEqual(definition.transitions, { waiting: ['scheduled', 'removed'], scheduled: [], removed: [] });
  assert.deepEqual(definition.immutable, ['scheduled', 'removed']);
  const validate = definition.validate!;
  const references: Record<string, { kind: string; state: string; payload?: Record<string, unknown> }> = {
    active: { kind: 'patient', state: 'active' },
    inactive: { kind: 'patient', state: 'inactive' },
    foreign: { kind: 'patient', state: 'active', payload: { pluginId: 'other-product' } },
    professional: { kind: 'professional', state: 'active', payload: { active_for_agenda: true } },
    service: { kind: 'service_catalog', state: 'active' },
    provider: { kind: 'insurance_provider', state: 'active' },
  };
  const context = {
    transition: { from: 'waiting', to: 'scheduled' },
    resolveLatestRecord: async (id: string) => {
      const entry = references[id];
      return entry ? { id, pluginId: entry.payload?.pluginId === 'other-product' ? 'other-product' : 'gastro-clinic', ...entry, revision: 1, payload: entry.payload || {} } : null;
    },
  };
  const scheduling = {
    patient_id: 'active', professional_id: 'professional',
    starts_at: '2026-12-01T13:00:00.000Z', ends_at: '2026-12-01T13:30:00.000Z',
    purpose: 'Consulta administrativa', service_id: 'service', insurance_provider_id: 'provider',
  };
  const prepared = await definition.prepareTransition!('waiting', 'scheduled', scheduling, context as never);
  assert.match(String(prepared.appointment_id), /^[0-9a-f-]{36}$/i);
  assert.deepEqual(await validate(prepared, context as never), []);
  const effects = await definition.transitionCreates!('waiting', 'scheduled', prepared, context as never);
  assert.deepEqual(effects, [{
    recordId: prepared.appointment_id, kind: 'appointment', title: 'Agendamento',
    payload: {
      patient_id: 'active', professional_id: 'professional', starts_at: scheduling.starts_at,
      ends_at: scheduling.ends_at, purpose: scheduling.purpose, service_id: 'service', insurance_provider_id: 'provider',
    },
    reason: 'Agendamento criado a partir da lista de espera.', linkRelation: 'Agendamento criado',
  }]);
  assert.deepEqual((await validate({ patient_id: 'active' }, context as never)).map(item => item.code), [
    'waitlist_appointment_id_required', 'waitlist_professional_reference', 'waitlist_appointment_time', 'waitlist_appointment_purpose',
  ]);
  for (const patient_id of ['inactive', 'foreign', 'missing']) {
    const issues = await validate({ patient_id }, context as never);
    assert.ok(issues.some(item => item.code === 'waitlist_patient_reference'));
  }
  const unmanaged = await validate({ ...prepared, appointment_id: 'forged' }, { ...context, transition: undefined } as never);
  assert.ok(unmanaged.some(item => item.code === 'waitlist_appointment_id_managed'));
});

test('Gastro ROOT simulation offers a read-only synthetic waitlist example only with read permission', () => {
  const examples = gastroClinicPlugin.contributions!.profileSimulationExamples!;
  assert.ok(examples({ permissions: ['plugin.gastro-clinic.read'] } as never).some(example => example.id === 'lista-espera-demo' && example.is_demo));
  assert.ok(examples({ permissions: ['plugin.gastro-clinic.read'] } as never).some(example => example.id === 'disponibilidade-demo' && example.type === 'professional_schedule' && example.is_demo));
  const boundedExamples = profileSimulationPluginExamples([gastroClinicPlugin], {
    roleId: 'clinic-reader', roleName: 'Leitura clínica', permissions: ['plugin.gastro-clinic.read'],
  });
  assert.ok(boundedExamples.some(example => example.id === 'gastro-clinic:disponibilidade-demo' && example.is_demo));
  assert.deepEqual(profileSimulationPluginExamples([gastroClinicPlugin], {
    roleId: 'unprivileged', roleName: 'Sem acesso clínico', permissions: [],
  }), []);
  for (const id of ['especialidade-demo', 'profissional-demo', 'servico-demo'])
    assert.ok(examples({ permissions: ['plugin.gastro-clinic.read'] } as never).some(example => example.id === id && example.is_demo));
  assert.deepEqual(examples({ permissions: [] } as never), []);
});

test('Gastro encounter only accepts active same-product patient and professional references', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.encounter.validate!;
  const validContext = {
    resolveLatestRecord: async (id: string) => id === 'patient'
      ? { id, pluginId: 'gastro-clinic', kind: 'patient', state: 'active', revision: 1, payload: {} }
      : { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: { active_for_agenda: true } },
  };
  assert.deepEqual(await validate({ patient_id: 'patient', professional_id: 'professional' }, validContext as never), []);

  const invalidContext = {
    resolveLatestRecord: async (id: string) => id === 'patient'
      ? { id, pluginId: 'other-product', kind: 'patient', state: 'active', revision: 1, payload: {} }
      : { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'inactive', revision: 1, payload: {} },
  };
  const issues = await validate({ patient_id: 'patient', professional_id: 'professional' }, invalidContext as never);
  assert.deepEqual(issues.map(item => item.code).sort(), ['encounter_patient_reference', 'encounter_professional_reference']);
});

test('Gastro patient antecedents are optional protected fields and fail closed without the encryption key', () => {
  const definition = gastroClinicPlugin.contributions!.recordKinds!.patient;
  const fields = definition.sensitiveFields!;
  for (const field of ['display_name', 'civil_name', 'email', 'mobile_phone', 'birth_date', 'cpf', 'address', 'ethnicity', 'clinical_background'])
    assert.ok(fields.includes(field), `${field} is protected before storage`);
  const payload = {
    code: 'GO-DEMO-001', display_name: 'Pessoa sintética',
    birth_date: '1990-01-01', mobile_phone: 'phone-sentinel', email: 'patient@example.invalid', address: 'address-sentinel',
    clinical_background: 'marcador sintético', surgical_background: 'marcador sintético',
    family_background: 'marcador sintético', habits: 'marcador sintético',
  };
  const originalKey = process.env.ORBIT_DATA_ENCRYPTION_KEY;
  try {
    delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
    assert.throws(() => protectRecordPayload(payload, fields, {
      pluginId: 'gastro-clinic', kind: 'patient', recordId: 'fixture-1', revision: 1,
    }), /Conteúdo protegido indisponível/);

    process.env.ORBIT_DATA_ENCRYPTION_KEY = 'synthetic-test-key-only';
    const context = { pluginId: 'gastro-clinic', kind: 'patient', recordId: 'fixture-1', revision: 1 };
    const stored = protectRecordPayload(payload, fields, context);
    for (const field of ['display_name', 'birth_date', 'mobile_phone', 'email', 'address', 'clinical_background', 'surgical_background', 'family_background', 'habits']) {
      assert.equal(isProtectedFieldEnvelope(stored[field]), true, `${field} is encrypted before storage`);
      assert.equal(JSON.stringify(stored).includes(String(payload[field as keyof typeof payload])), false, `${field} does not remain in plaintext`);
    }
    assert.deepEqual(unprotectRecordPayload(stored, fields, context), payload);

    const coverageDefinition = gastroClinicPlugin.contributions!.recordKinds!.patient_coverage;
    const coveragePayload = { patient_id: 'patient-1', provider_id: 'provider-1', member_number: 'member-number-sentinel' };
    const coverageContext = { pluginId: 'gastro-clinic', kind: 'patient_coverage', recordId: 'coverage-1', revision: 1 };
    const storedCoverage = protectRecordPayload(coveragePayload, coverageDefinition.sensitiveFields || [], coverageContext);
    assert.equal(isProtectedFieldEnvelope(storedCoverage.member_number), true);
    assert.equal(JSON.stringify(storedCoverage).includes(coveragePayload.member_number), false);
    assert.deepEqual(unprotectRecordPayload(storedCoverage, coverageDefinition.sensitiveFields || [], coverageContext), coveragePayload);
  } finally {
    if (originalKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
    else process.env.ORBIT_DATA_ENCRYPTION_KEY = originalKey;
  }
});

test('Gastro patient registration requires a valid non-future birth date and at least one phone', async () => {
  const definition = gastroClinicPlugin.contributions!.recordKinds!.patient;
  assert.ok((definition.schema.required as string[] | undefined)?.includes('birth_date'));
  const validate = definition.validate!;
  for (const birth_date of ['1990-02-30', '2099-01-01']) {
    const issues = await validate({ birth_date, mobile_phone: '000000000' }, {} as never);
    assert.ok(issues.some(item => item.path === '/birth_date'));
  }
  const noPhone = await validate({ birth_date: '1990-01-01', mobile_phone: '   ', home_phone: '', office_phone: '' }, {} as never);
  assert.deepEqual(noPhone.map(item => item.code), ['patient_contact_required']);
  const valid = await validate({ birth_date: '1990-01-01', office_phone: '000000000' }, {} as never);
  assert.deepEqual(valid, []);
});

test('Gastro appointment validation fails closed for invalid time and references outside the product domain', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.appointment.validate!;
  const context = {
    resolveRecord: async () => null,
    resolveLatestRecord: async (id: string) => id === 'patient' ? { id, pluginId: 'gastro-clinic', kind: 'patient', state: 'inactive', revision: 1, payload: {} }
      : id === 'professional' ? { id, pluginId: 'other-product', kind: 'professional', state: 'active', revision: 1, payload: {} } : null,
  };
  const issues = await validate({ patient_id: 'patient', professional_id: 'professional', starts_at: '2026-12-01T13:30:00Z', ends_at: '2026-12-01T13:00:00Z', purpose: 'Demonstrativo' }, context as never);
  assert.deepEqual(issues.map(item => item.code).sort(), ['appointment_patient_reference', 'appointment_professional_reference', 'appointment_time_order'].sort());
});

test('Gastro appointment can reference active same-workspace service and insurance records without billing effects', async () => {
  const definition = gastroClinicPlugin.contributions!.recordKinds!.appointment;
  const properties = definition.schema.properties as Record<string, Record<string, unknown>>;
  assert.equal(properties.service_id.recordKind, 'service_catalog');
  assert.equal(properties.insurance_provider_id.recordKind, 'insurance_provider');
  const validate = definition.validate!;
  const context = {
    listLatestRecords: async () => [],
    resolveLatestRecord: async (id: string) => {
      const entries: Record<string, { id: string; kind: string; state: string; pluginId: string; revision: number; payload: Record<string, unknown> }> = {
        patient: { id, pluginId: 'gastro-clinic', kind: 'patient', state: 'active', revision: 1, payload: {} },
        professional: { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: { active_for_agenda: true } },
        service: { id, pluginId: 'gastro-clinic', kind: 'service_catalog', state: 'active', revision: 1, payload: {} },
        provider: { id, pluginId: 'gastro-clinic', kind: 'insurance_provider', state: 'active', revision: 1, payload: {} },
        inactive: { id, pluginId: 'gastro-clinic', kind: 'service_catalog', state: 'inactive', revision: 1, payload: {} },
        foreign: { id, pluginId: 'another-product', kind: 'insurance_provider', state: 'active', revision: 1, payload: {} },
      };
      return entries[id] || null;
    },
  };
  const base = { patient_id: 'patient', professional_id: 'professional', starts_at: '2026-12-01T13:00:00Z', ends_at: '2026-12-01T13:30:00Z', purpose: 'Demonstração administrativa' };
  assert.deepEqual(await validate(base, context as never), []);
  assert.deepEqual(await validate({ ...base, service_id: 'service', insurance_provider_id: 'provider' }, context as never), []);
  const issues = await validate({ ...base, service_id: 'inactive', insurance_provider_id: 'foreign' }, context as never);
  assert.deepEqual(issues.map(item => item.code).sort(), ['appointment_provider_reference', 'appointment_service_reference']);
});

test('Gastro schedule blocks validate a positive interval and an active same-product professional', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.schedule_block.validate!;
  const context = { listLatestRecords: async () => [], resolveLatestRecord: async (id: string) => id === 'professional'
    ? { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: { active_for_agenda: true } }
    : null };
  assert.deepEqual(await validate({ professional_id: 'professional', starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2026-12-02T00:00:00.000Z', all_day: true }, context as never), []);
  const invalid = await validate({ professional_id: 'missing', starts_at: '2026-12-02T00:00:00.000Z', ends_at: '2026-12-01T00:00:00.000Z' }, context as never);
  assert.deepEqual(invalid.map(item => item.code).sort(), ['schedule_block_professional_reference', 'schedule_block_time_order']);
  const definition = gastroClinicPlugin.contributions!.recordKinds!.schedule_block;
  assert.deepEqual(definition.transitions, { active: ['cancelled'], cancelled: [] });
  assert.deepEqual(definition.immutable, ['cancelled']);
});

test('Gastro agenda blocks overlapping appointments and respects half-open interval boundaries', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.appointment.validate!;
  const lockScopes: string[] = [];
  const context = {
    resolveLatestRecord: async (id: string) => id === 'patient'
      ? { id, pluginId: 'gastro-clinic', kind: 'patient', state: 'active', revision: 1, payload: {} }
      : id === 'professional'
        ? { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: { active_for_agenda: true } }
        : null,
    listLatestRecords: async (_plugin: string, kind: string, _match: Record<string, string>, state: string | undefined, _limit: number, lockScope: string) => {
      lockScopes.push(lockScope);
      if (kind !== 'appointment' || state !== 'scheduled') return [];
      return [{ id: 'existing', pluginId: 'gastro-clinic', kind, state, revision: 1, payload: {
        professional_id: 'professional', starts_at: '2026-12-01T12:30:00Z', ends_at: '2026-12-01T13:00:00Z',
      } }];
    },
  };
  const base = { patient_id: 'patient', professional_id: 'professional', starts_at: '2026-12-01T13:00:00Z', ends_at: '2026-12-01T13:30:00Z', purpose: 'Demonstração administrativa' };
  assert.deepEqual(await validate(base, context as never), []);
  const overlapping = await validate({ ...base, starts_at: '2026-12-01T12:45:00Z' }, context as never);
  assert.deepEqual(overlapping.map(item => item.code), ['appointment_schedule_conflict']);
  assert.ok(lockScopes.length > 0 && lockScopes.every(scope => scope === 'gastro-clinic:agenda:professional'));
  const unavailable = await validate(base, { ...context, listLatestRecords: async () => null } as never);
  assert.deepEqual(unavailable.map(item => item.code), ['professional_schedule_check_unavailable']);
});

test('Gastro appointments and schedule blocks cannot overlap active blocked or booked intervals', async () => {
  const appointmentValidate = gastroClinicPlugin.contributions!.recordKinds!.appointment.validate!;
  const blockValidate = gastroClinicPlugin.contributions!.recordKinds!.schedule_block.validate!;
  const base = { professional_id: 'professional', starts_at: '2026-12-01T13:00:00Z', ends_at: '2026-12-01T13:30:00Z' };
  const appointmentContext = {
    resolveLatestRecord: async (id: string) => id === 'patient'
      ? { id, pluginId: 'gastro-clinic', kind: 'patient', state: 'active', revision: 1, payload: {} }
      : id === 'professional'
        ? { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: { active_for_agenda: true } }
        : null,
    listLatestRecords: async (_plugin: string, kind: string) => kind === 'schedule_block' ? [{
      id: 'block', pluginId: 'gastro-clinic', kind, state: 'active', revision: 1,
      payload: { ...base, starts_at: '2026-12-01T12:00:00Z', ends_at: '2026-12-01T14:00:00Z' },
    }] : [],
  };
  const appointmentIssues = await appointmentValidate({ ...base, patient_id: 'patient', purpose: 'Demonstração' }, appointmentContext as never);
  assert.deepEqual(appointmentIssues.map(item => item.code), ['appointment_schedule_block_conflict']);

  const blockContext = {
    ...appointmentContext,
    listLatestRecords: async (_plugin: string, kind: string, _match: Record<string, string>, state: string | undefined) => kind === 'appointment' && state === 'confirmed' ? [{
      id: 'booked', pluginId: 'gastro-clinic', kind, state, revision: 1,
      payload: { ...base, starts_at: '2026-12-01T12:00:00Z', ends_at: '2026-12-01T14:00:00Z' },
    }] : [],
  };
  const blockIssues = await blockValidate({ ...base, all_day: false }, blockContext as never);
  assert.deepEqual(blockIssues.map(item => item.code), ['schedule_block_appointment_conflict']);
});

test('Gastro administrative catalog links only to active specialties from the same product', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.service_catalog.validate!;
  const issues = await validate({ code: 'GO-SRV-001', name: 'Serviço demonstrativo', specialty_id: 'external-id' }, {
    resolveLatestRecord: async () => ({ id: 'external-id', pluginId: 'other-product', kind: 'specialty', state: 'active', revision: 1, payload: {} }),
  } as never);
  assert.deepEqual(issues.map(item => item.code), ['specialty_reference']);
});

test('professional availability is scoped, versioned and has an explicit inactive state', async () => {
  const kind = gastroClinicPlugin.contributions!.recordKinds!.professional_schedule;
  assert.equal(gastroClinicPlugin.version, '1.4.1');
  assert.equal(kind.initial, 'active');
  assert.deepEqual(kind.transitions, { active: ['inactive'], inactive: ['active'] });
  assert.equal(kind.resourceScoped, true);
  assert.deepEqual(kind.managePermissions, ['plugin.gastro-clinic.professional_schedule.write']);
  assert.ok(gastroClinicPlugin.capabilities?.some(capability => capability.permissions?.includes('plugin.gastro-clinic.professional_schedule.write')));
  assert.ok(gastroClinicPlugin.contributions?.navigation?.some(item => item.href === '/extensions/gastro-clinic?kind=professional_schedule'));
  assert.deepEqual(validateProfessionalSchedule({ service_days: ['monday'], start_service: '09:00', end_service: '17:00', time_zone: 'America/Sao_Paulo', has_lunch: false }), []);
  assert.deepEqual(validateProfessionalSchedule({ service_days: ['monday'], start_service: '17:00', end_service: '09:00', time_zone: 'America/Sao_Paulo', has_lunch: true, lunch_start: '12:00', lunch_end: '13:00' }).map(item => item.code), ['professional_schedule_interval_invalid', 'professional_schedule_lunch_outside_service']);
  assert.deepEqual(validateProfessionalSchedule({ service_days: [], has_lunch: true }).map(item => item.code), ['professional_schedule_days_required', 'professional_schedule_timezone_invalid', 'professional_schedule_interval_required', 'professional_schedule_interval_required']);
});

test('professional availability accepts only active linked professionals and services', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.professional_schedule.validate!;
  const context = {
    resolveLatestRecord: async (id: string) => id === 'professional'
      ? { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: {} }
      : id === 'service'
        ? { id, pluginId: 'gastro-clinic', kind: 'service_catalog', state: 'inactive', revision: 1, payload: {} }
        : { id, pluginId: 'other-product', kind: 'professional', state: 'active', revision: 1, payload: {} },
    listLatestRecords: async () => [],
  };
  const issues = await validate({ professional_id: 'external', default_procedure_id: 'service', service_days: ['monday'], start_service: '09:00', end_service: '17:00', time_zone: 'America/Sao_Paulo' }, context as never);
  assert.deepEqual(issues.map(item => item.code), ['professional_schedule_professional_reference', 'professional_schedule_service_reference']);
  assert.deepEqual(await validate({ professional_id: 'professional', service_days: ['monday'], start_service: '09:00', end_service: '17:00', time_zone: 'America/Sao_Paulo' }, context as never), []);
});

test('professional availability writes share the appointment lock and cannot move between professionals', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.professional_schedule.validate!;
  const lockScopes: string[] = [];
  const payload = { professional_id: 'professional', service_days: ['monday'], start_service: '09:00', end_service: '17:00', time_zone: 'America/Sao_Paulo' };
  const context = {
    recordId: 'schedule',
    resolveLatestRecord: async (id: string) => id === 'schedule'
      ? { id, pluginId: 'gastro-clinic', kind: 'professional_schedule', state: 'active', revision: 1, payload }
      : { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: {} },
    listLatestRecords: async (_plugin: string, _kind: string, _match: Record<string, string>, _state: string | undefined, _limit: number, scope: string) => {
      lockScopes.push(scope);
      return [];
    },
  };
  assert.deepEqual(await validate(payload, context as never), []);
  assert.deepEqual(lockScopes, ['gastro-clinic:agenda:professional']);
  const moved = await validate({ ...payload, professional_id: 'another-professional' }, context as never);
  assert.ok(moved.some(item => item.code === 'professional_schedule_professional_immutable'));
  const unavailable = await validate(payload, { ...context, listLatestRecords: async () => null } as never);
  assert.ok(unavailable.some(item => item.code === 'professional_schedule_lock_unavailable'));
});

test('active professional availability constrains appointments in the configured local timezone', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.appointment.validate!;
  const schedule = {
    service_days: ['tuesday'], time_zone: 'America/Sao_Paulo', start_service: '09:00', end_service: '17:00',
    has_lunch: true, lunch_start: '12:00', lunch_end: '13:00',
  };
  const context = {
    resolveLatestRecord: async (id: string) => id === 'patient'
      ? { id, pluginId: 'gastro-clinic', kind: 'patient', state: 'active', revision: 1, payload: {} }
      : { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: { active_for_agenda: true } },
    listLatestRecords: async (_plugin: string, kind: string) => kind === 'professional_schedule'
      ? [{ id: 'schedule', pluginId: 'gastro-clinic', kind, state: 'active', revision: 1, payload: schedule }]
      : [],
  };
  const base = { patient_id: 'patient', professional_id: 'professional', purpose: 'Consulta administrativa demonstrativa' };
  const lunch = await validate({ ...base, starts_at: '2026-12-01T15:00:00.000Z', ends_at: '2026-12-01T15:30:00.000Z' }, context as never);
  assert.deepEqual(lunch.map(item => item.code), ['appointment_overlaps_professional_lunch']);
  const inside = await validate({ ...base, starts_at: '2026-12-01T14:00:00.000Z', ends_at: '2026-12-01T14:30:00.000Z' }, context as never);
  assert.deepEqual(inside, []);
  const wrongDay = await validate({ ...base, starts_at: '2026-12-02T14:00:00.000Z', ends_at: '2026-12-02T14:30:00.000Z' }, context as never);
  assert.deepEqual(wrongDay.map(item => item.code), ['appointment_outside_professional_schedule']);
});

test('patient professional assignments accept only active Gastro professionals from the same workspace', async () => {
  const validate = gastroClinicPlugin.contributions!.recordKinds!.patient.validate!;
  const context = {
    resolveLatestRecord: async (id: string) => id === 'active-professional'
      ? { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'active', revision: 1, payload: {} }
      : id === 'inactive-professional'
        ? { id, pluginId: 'gastro-clinic', kind: 'professional', state: 'inactive', revision: 1, payload: {} }
        : { id, pluginId: 'other-product', kind: 'professional', state: 'active', revision: 1, payload: {} },
  };
  const issues = await validate({ assigned_professional_ids: ['active-professional', 'inactive-professional', 'external-professional'], birth_date: '1990-01-01', mobile_phone: '555' }, context as never);
  assert.deepEqual(issues.map(item => item.code), ['patient_professional_reference', 'patient_professional_reference']);
});

test('Gastro home summary counts only records the current user can read', async () => {
  const workspaceId = '00000000-0000-4000-8000-000000000091';
  const rows = [
    { id: 'visible-patient', kind: 'patient', state: 'active' },
    { id: 'hidden-patient', kind: 'patient', state: 'active' },
    { id: 'visible-appointment', kind: 'appointment', state: 'scheduled' },
    { id: 'hidden-appointment', kind: 'appointment', state: 'scheduled' },
  ];
  const queryArgs: unknown[][] = [];
  const db = {
    async one() { return { id: workspaceId }; },
    async query(sql: string, args: unknown[]) {
      queryArgs.push(args);
      assert.match(sql, /WHERE workspace_id=\$1 AND plugin_id=\$2/);
      return rows;
    },
  };
  const access = { async has() { return false; } };
  const registry = new PluginRegistry();
  registry.register({ id: 'gastro-clinic', name: 'Gastro fixture', version: '1.0.0', contributions: { recordKinds: {
    patient: { label: 'Pessoa', schema: { type: 'object' }, initial: 'active', transitions: { active: [] }, example: {}, resourceScoped: true },
    appointment: { label: 'Agendamento', schema: { type: 'object' }, initial: 'scheduled', transitions: { scheduled: [] }, example: {}, resourceScoped: true },
  } } });
  const service = new ExtensionRecords(db as never, access as never, registry, new DocumentScanner());
  const readable = new Set(['visible-patient', 'visible-appointment']);
  Object.assign(service, { async canRecord(_user: string, _plugin: string, _kind: string, recordId: string) { return readable.has(recordId); } });

  const visible = await service.summary('gastro-clinic', workspaceId, 'fixture-user');
  assert.deepEqual(visible.counts, [
    { kind: 'patient', state: 'active', count: 1 },
    { kind: 'appointment', state: 'scheduled', count: 1 },
  ]);
  assert.deepEqual(queryArgs[0], [workspaceId, 'gastro-clinic', ['patient', 'appointment']]);

  readable.clear();
  assert.deepEqual(await service.summary('gastro-clinic', workspaceId, 'fixture-user'), { counts: [] });
});
