import { randomUUID } from 'node:crypto';
import type { PluginDefinition, RecordValidationContext } from './plugins/contract';
import { gastroCboOptions, gastroProfessionOptions } from './professional-profile-catalog';

const string = (maxLength: number) => ({ type: 'string', minLength: 1, maxLength });
const issue = (code: string, path: string, message: string) => ({ severity: 'error' as const, code, path, message });
const patientRecordAccess = async (actor: string, action: string, _state: string, _payload: Record<string, unknown>, context: RecordValidationContext) => {
  const recordId = context.recordId;
  if (!recordId) return false;
  const owner = await context.isRecordOwner?.(recordId, actor) === true;
  const permissions = action === 'read'
    ? ['plugin.gastro-clinic.read', 'plugin.gastro-clinic.patient.write', 'plugin.gastro-clinic.write']
    : ['plugin.gastro-clinic.patient.write', 'plugin.gastro-clinic.write'];
  for (const permission of permissions) {
    if (owner && (await context.hasPermission?.(permission) || await context.hasWorkspacePermission?.(permission) || await context.hasGlobalPermission?.(permission))) return true;
    if (await context.hasPermissionOnResource?.(permission, recordId)) return true;
  }
  return false;
};
const patientFieldGroups = [
  {
    id: 'personal', label: 'Dados pessoais',
    fields: ['code', 'display_name', 'civil_name', 'gender', 'social_gender', 'birth_date', 'cpf', 'rg', 'email', 'mobile_phone', 'home_phone', 'office_phone', 'indication', 'indication_observation', 'sms_reminders'],
  },
  { id: 'care-team', label: 'Profissionais responsáveis', fields: ['assigned_professional_ids'] },
  {
    id: 'complementary', label: 'Dados complementares',
    fields: ['summary', 'zip_code', 'address', 'number', 'complement', 'neighborhood', 'city', 'state', 'country', 'birth_place', 'birth_state', 'nationality', 'ethnicity', 'religion', 'marital_status', 'education', 'occupation', 'related_person_name', 'related_person_relationship', 'related_person_profession', 'health_card_number', 'administrative_note', 'status_note', 'clinical_background', 'surgical_background', 'family_background', 'habits'],
  },
  { id: 'chart-tags', label: 'Marcadores do prontuário', fields: ['tags'] },
];
const professionalFieldGroups = [
  { id: 'profile', label: 'Perfil profissional', fields: ['code', 'display_name', 'team', 'team_id', 'specialty_id', 'profession', 'cbo', 'active_for_agenda'] },
  { id: 'insurance-links', label: 'Vínculos administrativos', fields: ['insurance_provider_ids'] },
  { id: 'credentials', label: 'Contato e registros', fields: ['email', 'cpf', 'mobile_phone', 'council_number', 'rqe', 'cnes'] },
];
export const clinicalTemplateFieldTypes = ['text', 'long_text', 'number', 'bmi_calculation', 'boolean', 'single_choice', 'multiple_choice', 'date', 'table_lookup', 'budget', 'dpp_ig', 'growth_curve', 'optical_prescription', 'odontogram'] as const;
const communicationTemplateTokens = {
  '#nome_paciente#': 'Pessoa demonstrativa',
  '#pronome_tratamento#': 'Olá',
  '#nome_profissional#': 'Profissional demonstrativo',
  '#data#': '15/05/2026',
  '#horario#': '14:30',
};

export function validateCommunicationTemplate(payload: Record<string, unknown>) {
  const issues: Array<{ severity: 'error'; code: string; path: string; message: string }> = [];
  const type = payload.template_type;
  if (type === 'birthday_email' && (typeof payload.subject !== 'string' || !payload.subject.trim()))
    issues.push(issue('communication_subject_required', '/subject', 'Informe o assunto do modelo de aniversário.'));
  for (const field of ['subject', 'body']) {
    if (typeof payload[field] !== 'string') continue;
    const tokens = String(payload[field]).match(/#[a-z_]+#/gi) || [];
    for (const token of tokens) if (!Object.hasOwn(communicationTemplateTokens, token))
      issues.push(issue('communication_placeholder_unknown', `/${field}`, `O marcador ${token} não está disponível na prévia demonstrativa.`));
  }
  return issues;
}

export function validateCommunicationSettingDraft(payload: Record<string, unknown>) {
  const issues: Array<{ severity: 'error'; code: string; path: string; message: string }> = [];
  if (payload.channel === 'birthday_email') {
    if (typeof payload.subject !== 'string' || !payload.subject.trim())
      issues.push(issue('communication_draft_subject_required', '/subject', 'Informe o assunto do rascunho de aniversário.'));
    if (typeof payload.content !== 'string' || !payload.content.trim())
      issues.push(issue('communication_draft_content_required', '/content', 'Informe o conteúdo do rascunho de aniversário.'));
  }
  for (const field of ['custom_msg', 'custom_email', 'subject', 'content']) {
    if (typeof payload[field] !== 'string') continue;
    const tokens = String(payload[field]).match(/#[a-z_]+#/gi) || [];
    for (const token of tokens) if (!Object.hasOwn(communicationTemplateTokens, token))
      issues.push(issue('communication_draft_placeholder_unknown', `/${field}`, `O marcador ${token} não está disponível na prévia demonstrativa.`));
  }
  return issues;
}

async function linked(context: RecordValidationContext, id: unknown, kind: string) {
  if (typeof id !== 'string' || !context.resolveLatestRecord) return null;
  const record = await context.resolveLatestRecord(id);
  return record?.pluginId === 'gastro-clinic' && record.kind === kind ? record : null;
}

const agendaAppointmentStates = ['scheduled', 'confirmed', 'waiting'] as const;
const agendaRecordLimit = 1000;

function overlaps(first: Record<string, unknown>, second: Record<string, unknown>) {
  const firstStart = typeof first.starts_at === 'string' ? Date.parse(first.starts_at) : NaN;
  const firstEnd = typeof first.ends_at === 'string' ? Date.parse(first.ends_at) : NaN;
  const secondStart = typeof second.starts_at === 'string' ? Date.parse(second.starts_at) : NaN;
  const secondEnd = typeof second.ends_at === 'string' ? Date.parse(second.ends_at) : NaN;
  return Number.isFinite(firstStart) && Number.isFinite(firstEnd) && firstEnd > firstStart
    && Number.isFinite(secondStart) && Number.isFinite(secondEnd) && secondEnd > secondStart
    && firstStart < secondEnd && firstEnd > secondStart;
}

async function agendaConflict(payload: Record<string, unknown>, context: RecordValidationContext, kind: 'appointment' | 'schedule_block') {
  if (typeof payload.professional_id !== 'string') return [];
  const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
  const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
  if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) return [];

  let intervalUnchanged = false;
  if (context.recordId && context.resolveLatestRecord) {
    const current = await context.resolveLatestRecord(context.recordId);
    intervalUnchanged = Boolean(current?.pluginId === 'gastro-clinic' && current.kind === kind
      && current.payload.professional_id === payload.professional_id
      && Date.parse(String(current.payload.starts_at)) === starts
      && Date.parse(String(current.payload.ends_at)) === ends);
  }

  const lockScope = `gastro-clinic:agenda:${payload.professional_id}`;
  const list = context.listLatestRecords;
  if (!list) return [issue('agenda_conflict_check_unavailable', '/starts_at', 'Não foi possível verificar a agenda deste profissional.')];

  if (kind === 'appointment') {
    const schedules = await list('gastro-clinic', 'professional_schedule', { professional_id: payload.professional_id }, 'active', 2, lockScope);
    if (!schedules || schedules.length > 1)
      return [issue('professional_schedule_check_unavailable', '/professional_id', 'Não foi possível verificar a disponibilidade configurada deste profissional.')];
    const schedule = schedules[0];
    if (schedule) {
      const scheduleData = schedule.payload;
      if (validateProfessionalSchedule(scheduleData).length)
        return [issue('professional_schedule_invalid', '/professional_id', 'A disponibilidade configurada está inválida; revise-a antes de agendar.')];
      const startDate = new Date(starts);
      const endDate = new Date(ends);
      const timeZone = String(scheduleData.time_zone || '');
      let startParts: Record<string, string>;
      let endParts: Record<string, string>;
      try {
        const localParts = (date: Date) => Object.fromEntries(new Intl.DateTimeFormat('en', {
          timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
        }).formatToParts(date).map(part => [part.type, part.value]));
        startParts = localParts(startDate);
        endParts = localParts(endDate);
      } catch {
        return [issue('professional_schedule_timezone_invalid', '/professional_id', 'O fuso horário da disponibilidade não é válido.')];
      }
      const weekdays: Record<string, string> = { Mon: 'monday', Tue: 'tuesday', Wed: 'wednesday', Thu: 'thursday', Fri: 'friday', Sat: 'saturday', Sun: 'sunday' };
      const toMinutes = (parts: Record<string, string>) => Number(parts.hour) * 60 + Number(parts.minute) + Number(parts.second || 0) / 60;
      const serviceDays = Array.isArray(scheduleData.service_days) ? scheduleData.service_days : [];
      const serviceStart = parseClockTime(scheduleData.start_service);
      const serviceEnd = parseClockTime(scheduleData.end_service);
      const appointmentStart = toMinutes(startParts);
      const appointmentEnd = toMinutes(endParts);
      const sameLocalDay = startParts.year === endParts.year && startParts.month === endParts.month && startParts.day === endParts.day;
      if (!sameLocalDay || !serviceDays.includes(weekdays[startParts.weekday]) || serviceStart === null || serviceEnd === null
        || appointmentStart < serviceStart || appointmentEnd > serviceEnd)
        return [issue('appointment_outside_professional_schedule', '/starts_at', 'O horário está fora dos dias ou da jornada configurada para este profissional.')];
      if (scheduleData.has_lunch === true) {
        const lunchStart = parseClockTime(scheduleData.lunch_start);
        const lunchEnd = parseClockTime(scheduleData.lunch_end);
        if (lunchStart === null || lunchEnd === null)
          return [issue('professional_schedule_invalid', '/professional_id', 'O intervalo configurado está inválido; revise-o antes de agendar.')];
        if (appointmentStart < lunchEnd && appointmentEnd > lunchStart)
          return [issue('appointment_overlaps_professional_lunch', '/starts_at', 'O horário coincide com o intervalo configurado para este profissional.')];
      }
    }
  }

  if (intervalUnchanged) return [];

  for (const state of agendaAppointmentStates) {
    const records = await list('gastro-clinic', 'appointment', { professional_id: payload.professional_id }, state, agendaRecordLimit, lockScope);
    if (!records || records.length >= agendaRecordLimit)
      return [issue('agenda_conflict_check_unavailable', '/starts_at', 'Não foi possível verificar com segurança todos os horários deste profissional.')];
    if (records.some(record => record.id !== context.recordId && overlaps(payload, record.payload)))
      return [issue(kind === 'appointment' ? 'appointment_schedule_conflict' : 'schedule_block_appointment_conflict', '/starts_at',
        kind === 'appointment' ? 'Este profissional já possui um agendamento neste intervalo.' : 'Há um agendamento ativo neste intervalo para o profissional.')];
  }

  if (kind === 'appointment') {
    const blocks = await list('gastro-clinic', 'schedule_block', { professional_id: payload.professional_id }, 'active', agendaRecordLimit, lockScope);
    if (!blocks || blocks.length >= agendaRecordLimit)
      return [issue('agenda_conflict_check_unavailable', '/starts_at', 'Não foi possível verificar com segurança todos os bloqueios deste profissional.')];
    if (blocks.some(record => overlaps(payload, record.payload)))
      return [issue('appointment_schedule_block_conflict', '/starts_at', 'Este profissional possui um bloqueio de agenda neste intervalo.')];
  }

  return [];
}

async function validateSpecialtyReference(id: unknown, context: RecordValidationContext, path: string) {
  if (id === undefined || id === null || id === '') return [];
  const specialty = await linked(context, id, 'specialty');
  return specialty?.state === 'active' ? [] : [issue('specialty_reference', path, 'Selecione uma especialidade ativa deste mesmo espaço.')];
}

async function validateProfessionalTeamReference(id: unknown, context: RecordValidationContext) {
  if (id === undefined || id === null || id === '') return [];
  const team = await linked(context, id, 'team_catalog');
  return team?.state === 'active' ? [] : [issue('professional_team_reference', '/team_id', 'Selecione uma equipe ativa deste mesmo espaço.')];
}

function parseClockTime(value: unknown) {
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function validateProfessionalSchedule(payload: Record<string, unknown>) {
  const issues: Array<{ severity: 'error'; code: string; path: string; message: string }> = [];
  const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const serviceDays = Array.isArray(payload.service_days) ? payload.service_days : [];
  if (serviceDays.length === 0 || serviceDays.some(day => !weekdays.includes(String(day))))
    issues.push(issue('professional_schedule_days_required', '/service_days', 'Selecione ao menos um dia de atendimento válido.'));
  if (!['America/Noronha', 'America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco'].includes(String(payload.time_zone || '')))
    issues.push(issue('professional_schedule_timezone_invalid', '/time_zone', 'Selecione um fuso horário brasileiro válido.'));
  const validateInterval = (startField: string, endField: string, label: string, required: boolean) => {
    const start = payload[startField];
    const end = payload[endField];
    if (required && (start === undefined || start === '' || end === undefined || end === '')) {
      issues.push(issue('professional_schedule_interval_required', `/${startField}`, `Informe início e fim de ${label}.`));
      return;
    }
    if (start === undefined && end === undefined) return;
    const startMinutes = parseClockTime(start);
    const endMinutes = parseClockTime(end);
    if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes)
      issues.push(issue('professional_schedule_interval_invalid', `/${startField}`, `Informe horários válidos, com início anterior ao fim de ${label}.`));
  };

  validateInterval('start_service', 'end_service', 'atendimento', true);
  const hasLunch = payload.has_lunch === true;
  validateInterval('lunch_start', 'lunch_end', 'intervalo', hasLunch);
  if (!hasLunch && (payload.lunch_start !== undefined || payload.lunch_end !== undefined))
    issues.push(issue('professional_schedule_lunch_disabled', '/has_lunch', 'Remova os horários do intervalo ou marque que há intervalo.'));

  const start = parseClockTime(payload.start_service);
  const end = parseClockTime(payload.end_service);
  const lunchStart = parseClockTime(payload.lunch_start);
  const lunchEnd = parseClockTime(payload.lunch_end);
  if (hasLunch && start !== null && end !== null && lunchStart !== null && lunchEnd !== null
    && (lunchStart < start || lunchEnd > end))
    issues.push(issue('professional_schedule_lunch_outside_service', '/lunch_start', 'O intervalo precisa ficar dentro do horário de atendimento configurado.'));
  return issues;
}

async function validateProfessionalScheduleReferences(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = validateProfessionalSchedule(payload);
  const professional = await linked(context, payload.professional_id, 'professional');
  if (!professional || professional.state !== 'active')
    issues.push(issue('professional_schedule_professional_reference', '/professional_id', 'Selecione um profissional ativo deste mesmo espaço.'));
  if (professional && context.recordId && context.resolveLatestRecord) {
    const current = await context.resolveLatestRecord(context.recordId);
    if (current?.pluginId === 'gastro-clinic' && current.kind === 'professional_schedule'
      && current.payload.professional_id !== payload.professional_id)
      issues.push(issue('professional_schedule_professional_immutable', '/professional_id', 'A disponibilidade pertence a um profissional fixo; crie outra configuração para outro profissional.'));
  }
  if (professional?.state === 'active') {
    const lockScope = `gastro-clinic:agenda:${payload.professional_id}`;
    const lock = context.listLatestRecords
      ? await context.listLatestRecords('gastro-clinic', 'appointment', { professional_id: String(payload.professional_id) }, undefined, 1, lockScope)
      : null;
    if (!lock) issues.push(issue('professional_schedule_lock_unavailable', '/professional_id', 'Não foi possível serializar a alteração com as gravações da agenda.'));
  }
  if (payload.default_procedure_id) {
    const service = await linked(context, payload.default_procedure_id, 'service_catalog');
    if (!service || service.state !== 'active')
      issues.push(issue('professional_schedule_service_reference', '/default_procedure_id', 'Selecione um procedimento/serviço ativo deste mesmo espaço.'));
  }
  return issues;
}

export async function professionalAppointmentDefaults(payload: Record<string, unknown>, context: RecordValidationContext) {
  const professionalId = typeof payload.professional_id === 'string' ? payload.professional_id : '';
  const startsAt = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
  if (!professionalId || !Number.isFinite(startsAt) || !context.listLatestRecords) return {};
  const lockScope = `gastro-clinic:agenda:${professionalId}`;
  const schedules = await context.listLatestRecords('gastro-clinic', 'professional_schedule', { professional_id: professionalId }, 'active', 2, lockScope);
  if (!schedules || schedules.length !== 1) return {};
  const schedule = schedules[0].payload;
  const defaults: Record<string, unknown> = {};
  const serviceId = typeof payload.service_id === 'string' && payload.service_id
    ? payload.service_id
    : typeof schedule.default_procedure_id === 'string' ? schedule.default_procedure_id : '';
  if (!payload.service_id && serviceId) defaults.service_id = serviceId;
  if (payload.ends_at === undefined || payload.ends_at === null || payload.ends_at === '') {
    let duration = Number.isInteger(schedule.procedure_duration_minutes) ? Number(schedule.procedure_duration_minutes) : 0;
    if (!(duration >= 1 && duration <= 1440) && serviceId && context.resolveLatestRecord) {
      const service = await context.resolveLatestRecord(serviceId);
      const serviceDuration = service?.pluginId === 'gastro-clinic' && service.kind === 'service_catalog'
        && service.state === 'active' ? Number(service.payload.duration_minutes) : 0;
      if (Number.isInteger(serviceDuration) && serviceDuration >= 1 && serviceDuration <= 1440) duration = serviceDuration;
    }
    if (duration >= 1 && duration <= 1440) defaults.ends_at = new Date(startsAt + duration * 60_000).toISOString();
  }
  return defaults;
}

async function validateCoverageReferences(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [];
  const patient = await linked(context, payload.patient_id, 'patient');
  const provider = await linked(context, payload.provider_id, 'insurance_provider');
  const plan = payload.plan_id ? await linked(context, payload.plan_id, 'insurance_plan') : null;
  if (!patient || patient.state !== 'active') issues.push(issue('coverage_patient_reference', '/patient_id', 'Selecione um cadastro ativo deste mesmo espaço.'));
  if (!provider || provider.state !== 'active') issues.push(issue('coverage_provider_reference', '/provider_id', 'Selecione um convênio ativo deste mesmo espaço.'));
  if (payload.plan_id && (!plan || plan.state !== 'active' || plan.payload.provider_id !== payload.provider_id))
    issues.push(issue('coverage_plan_reference', '/plan_id', 'Selecione um plano ativo pertencente ao convênio escolhido.'));
  return issues;
}

export function validateClinicalTemplate(payload: Record<string, unknown>) {
  const issues: Array<{ severity: 'error'; code: string; path: string; message: string }> = [];
  const sections = Array.isArray(payload.sections) ? payload.sections as Array<Record<string, unknown>> : [];
  const sectionIds = new Set<string>();
  const fieldIds = new Set<string>();
  for (const [sectionIndex, section] of sections.entries()) {
    const sectionId = String(section.id || '');
    if (sectionIds.has(sectionId)) issues.push(issue('clinical_template_section_duplicate', `/sections/${sectionIndex}/id`, 'Cada seção precisa ter um identificador único.'));
    sectionIds.add(sectionId);
    const fields = Array.isArray(section.fields) ? section.fields as Array<Record<string, unknown>> : [];
    for (const [fieldIndex, field] of fields.entries()) {
      const path = `/sections/${sectionIndex}/fields/${fieldIndex}`;
      const fieldId = String(field.id || '');
      if (fieldIds.has(fieldId)) issues.push(issue('clinical_template_field_duplicate', `${path}/id`, 'Cada campo precisa ter um identificador único no modelo.'));
      fieldIds.add(fieldId);
      const type = field.type;
      if (type !== 'number' && (field.unit !== undefined || field.decimal_places !== undefined))
        issues.push(issue('clinical_template_numeric_options', path, 'Unidade e casas decimais só podem ser definidas para campos numéricos.'));
      if (type === 'single_choice' || type === 'multiple_choice') {
        const options = Array.isArray(field.options) ? field.options.filter((value): value is string => typeof value === 'string').map(value => value.trim()) : [];
        const normalized = options.map(value => value.normalize('NFKC').toLocaleLowerCase('pt-BR'));
        const minimum = type === 'multiple_choice' ? 2 : 1;
        if (options.length < minimum || options.some(value => !value) || new Set(normalized).size !== options.length)
          issues.push(issue('clinical_template_choices', `${path}/options`, type === 'multiple_choice' ? 'Múltipla escolha precisa ter ao menos duas alternativas preenchidas e sem duplicatas.' : 'Escolha de lista precisa ter alternativas preenchidas e sem duplicatas.'));
      } else if (field.options !== undefined) {
        issues.push(issue('clinical_template_options_type', `${path}/options`, 'Alternativas só podem ser definidas para campos de escolha.'));
      }
      if (type !== 'table_lookup' && field.source_label !== undefined)
        issues.push(issue('clinical_template_source_type', `${path}/source_label`, 'Tabela de referência só pode ser configurada no campo de busca em tabelas.'));
      if (type !== 'budget' && field.price_table_label !== undefined)
        issues.push(issue('clinical_template_price_type', `${path}/price_table_label`, 'Tabela de preço só pode ser configurada no campo de orçamento.'));
    }
  }
  return issues;
}

async function validateClinicalTemplateReferences(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = validateClinicalTemplate(payload);
  if (payload.specialty_id !== undefined && payload.specialty_id !== '') {
    const specialty = await linked(context, payload.specialty_id, 'specialty');
    if (!specialty || specialty.state !== 'active')
      issues.push(issue('clinical_template_specialty_reference', '/specialty_id', 'Selecione uma especialidade ativa desta mesma unidade.'));
  }
  return issues;
}

export const gastroClinicPlugin: PluginDefinition = {
  id: 'gastro-clinic',
  name: 'Gestão clínica administrativa',
  version: '1.4.1',
  parentPlugin: 'versioned-records',
  dependencies: ['versioned-records', 'workspaces'],
    description: 'Prontuário, histórico, antecedentes protegidos, atendimento, agenda e cadastros da Gastro Oceânica, conforme regras documentadas do produto.',
  capabilities: [
    { id: 'read', name: 'Consultar prontuários e cadastros clínicos', permissions: ['plugin.gastro-clinic.read'] },
    { id: 'write', name: 'Administrar cadastros e agenda', permissions: ['plugin.gastro-clinic.write'] },
    { id: 'clinical-read', name: 'Consultar antecedentes de saúde', permissions: ['plugin.gastro-clinic.clinical.read'] },
    { id: 'clinical-write', name: 'Editar antecedentes de saúde', permissions: ['plugin.gastro-clinic.clinical.write'] },
    { id: 'encounter-content-read', name: 'Consultar texto do atendimento', permissions: ['plugin.gastro-clinic.encounter_content.read'] },
    { id: 'encounter-content-write', name: 'Registrar texto no atendimento', permissions: ['plugin.gastro-clinic.encounter_content.write'] },
    { id: 'manage-patient-records', name: 'Administrar prontuários e cadastros vinculados', permissions: ['plugin.gastro-clinic.patient.write'] },
    { id: 'manage-appointments', name: 'Administrar agendamentos', permissions: ['plugin.gastro-clinic.appointment.write'] },
    { id: 'manage-encounters', name: 'Administrar ciclo administrativo de atendimentos', permissions: ['plugin.gastro-clinic.encounter.write'] },
    { id: 'manage-waitlist', name: 'Administrar lista de espera', permissions: ['plugin.gastro-clinic.appointment_waitlist.write'] },
    { id: 'manage-schedule-blocks', name: 'Administrar bloqueios de horário', permissions: ['plugin.gastro-clinic.schedule_block.write'] },
    { id: 'manage-specialties', name: 'Administrar especialidades', permissions: ['plugin.gastro-clinic.specialty.write'] },
    { id: 'manage-teams', name: 'Administrar equipes', permissions: ['plugin.gastro-clinic.team_catalog.write'] },
    { id: 'manage-contacts', name: 'Administrar contatos auxiliares', permissions: ['plugin.gastro-clinic.contact.write'] },
    { id: 'manage-communication-templates', name: 'Administrar modelos de comunicação', permissions: ['plugin.gastro-clinic.communication_template.write'] },
    { id: 'manage-communication-drafts', name: 'Administrar rascunhos de configuração de comunicação', permissions: ['plugin.gastro-clinic.communication_setting_draft.write'] },
    { id: 'manage-professionals', name: 'Administrar profissionais', permissions: ['plugin.gastro-clinic.professional.write'] },
    { id: 'manage-professional-schedule', name: 'Administrar disponibilidade profissional', permissions: ['plugin.gastro-clinic.professional_schedule.write'] },
    { id: 'manage-services', name: 'Administrar procedimentos e serviços', permissions: ['plugin.gastro-clinic.service_catalog.write'] },
    { id: 'manage-clinical-templates', name: 'Administrar modelos de formulário', permissions: ['plugin.gastro-clinic.clinical_template.write'] },
    { id: 'manage-insurance-providers', name: 'Administrar convênios', permissions: ['plugin.gastro-clinic.insurance_provider.write'] },
    { id: 'manage-insurance-plans', name: 'Administrar planos', permissions: ['plugin.gastro-clinic.insurance_plan.write'] },
    { id: 'manage-patient-coverage', name: 'Administrar coberturas', permissions: ['plugin.gastro-clinic.patient_coverage.write'] },
  ],
  contributions: {
    recordCards: [{
      kind: 'patient',
      label: 'Acompanhamento do prontuário',
      description: 'Atividades administrativas vinculadas ao prontuário. Não registre conteúdo clínico neste quadro.',
      href: '/extensions/gastro-clinic',
      recordParam: 'record',
      board: {
        visible: true,
        fixedScope: true,
        phases: [{ id: 'active', label: 'Ativo' }, { id: 'inactive', label: 'Inativo' }],
        templates: [{
          id: 'administrative-follow-up',
          name: 'Tarefa administrativa',
          phase: 'active',
          description: 'Acompanhamento administrativo vinculado ao prontuário, com acesso herdado do registro.',
          checklist: ['Definir responsável autorizado', 'Confirmar prazo administrativo'],
        }],
      },
    }],
    navigation: [
      { id: 'gastro-patient-directory', label: 'Pacientes', href: '/extensions/gastro-clinic?kind=patient&view=people', permission: 'plugin.gastro-clinic.read', order: 9, group: { id: 'gastro-care', label: 'Atendimento', order: 1 }, section: { id: 'records', label: 'Pessoas e prontuários', order: 0 } },
      { id: 'gastro-patients', label: 'Prontuários', href: '/extensions/gastro-clinic?kind=patient', permission: 'plugin.gastro-clinic.read', order: 10, group: { id: 'gastro-care', label: 'Atendimento', order: 1 }, section: { id: 'records', label: 'Pessoas e prontuários', order: 0 } },
      { id: 'gastro-agenda', label: 'Calendário', href: '/calendar', permission: 'plugin.gastro-clinic.read', order: 18, group: { id: 'gastro-care', label: 'Atendimento', order: 1 }, section: { id: 'appointments', label: 'Agenda e consultas', order: 1 } },
      { id: 'gastro-appointments', label: 'Agendamentos', href: '/extensions/gastro-clinic?kind=appointment', permission: 'plugin.gastro-clinic.read', order: 19, group: { id: 'gastro-care', label: 'Atendimento', order: 1 }, section: { id: 'appointments', label: 'Agenda e consultas', order: 1 } },
      { id: 'gastro-schedule-blocks', label: 'Bloqueios de horário', href: '/extensions/gastro-clinic?kind=schedule_block', permission: 'plugin.gastro-clinic.read', order: 20, group: { id: 'gastro-care', label: 'Atendimento', order: 1 }, section: { id: 'appointments', label: 'Agenda e consultas', order: 1 } },
      { id: 'gastro-professionals', label: 'Profissionais', href: '/extensions/gastro-clinic?kind=professional', permission: 'plugin.gastro-clinic.read', order: 22, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'team', label: 'Equipe', order: 0 } },
      { id: 'gastro-teams', label: 'Equipes', href: '/extensions/gastro-clinic?kind=team_catalog', permission: 'plugin.gastro-clinic.read', order: 23, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'team', label: 'Equipe', order: 0 } },
      { id: 'gastro-professional-schedule', label: 'Disponibilidade profissional', href: '/extensions/gastro-clinic?kind=professional_schedule', permission: 'plugin.gastro-clinic.read', order: 24, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'team', label: 'Equipe', order: 0 } },
      { id: 'gastro-contacts', label: 'Contatos auxiliares', href: '/extensions/gastro-clinic?kind=contact', permission: 'plugin.gastro-clinic.read', order: 25, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'team', label: 'Equipe', order: 0 } },
      { id: 'gastro-specialties', label: 'Especialidades', href: '/extensions/gastro-clinic?kind=specialty', permission: 'plugin.gastro-clinic.read', order: 24, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'administrative', label: 'Cadastros administrativos', order: 1 } },
      { id: 'gastro-services', label: 'Procedimentos e serviços', href: '/extensions/gastro-clinic?kind=service_catalog', permission: 'plugin.gastro-clinic.read', order: 25, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'administrative', label: 'Cadastros administrativos', order: 1 } },
      { id: 'gastro-insurance', label: 'Convênios e planos', href: '/extensions/gastro-clinic?kind=insurance_provider', permission: 'plugin.gastro-clinic.read', order: 26, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'administrative', label: 'Cadastros administrativos', order: 1 } },
      { id: 'gastro-coverage', label: 'Coberturas', href: '/extensions/gastro-clinic?kind=patient_coverage', permission: 'plugin.gastro-clinic.read', order: 27, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'administrative', label: 'Cadastros administrativos', order: 1 } },
      { id: 'gastro-form-templates', label: 'Modelos de formulário', href: '/gastro-templates', permission: 'plugin.gastro-clinic.read', order: 28, group: { id: 'gastro-care', label: 'Atendimento', order: 1 }, section: { id: 'templates', label: 'Modelos', order: 2 } },
      { id: 'gastro-communication-templates', label: 'Modelos de comunicação', href: '/extensions/gastro-clinic?kind=communication_template', permission: 'plugin.gastro-clinic.read', order: 29, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'communication', label: 'Comunicação', order: 2 } },
      { id: 'gastro-communication-drafts', label: 'Configurações de comunicação · rascunhos', href: '/extensions/gastro-clinic?kind=communication_setting_draft', permission: 'plugin.gastro-clinic.read', order: 30, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'communication', label: 'Comunicação', order: 2 } },
      { id: 'gastro-clinic', label: 'Todos os cadastros', href: '/extensions/gastro-clinic', permission: 'plugin.gastro-clinic.read', order: 31, group: { id: 'gastro-catalogs', label: 'Cadastros', order: 2 }, section: { id: 'administrative', label: 'Cadastros administrativos', order: 1 } },
    ],
    calendarSources: [{ providerId: 'gastro-clinic', label: 'Agenda clínica' }],
    profileSimulationExamples: context => context.permissions.includes('plugin.gastro-clinic.read') ? [
      { id: 'paciente-demo', title: 'Pessoa demonstrativa · GO-001', type: 'patient', state: 'active', description: 'Cadastro sintético sem dados de saúde ou contato.', is_demo: true },
      { id: 'profissional-demo', title: 'Profissional demonstrativo', type: 'professional', state: 'active', description: 'Perfil fictício sem credenciais ou identificadores pessoais.', is_demo: true },
      { id: 'equipe-demo', title: 'Equipe demonstrativa', type: 'team_catalog', state: 'active', description: 'Cadastro organizacional fictício; não concede permissões nem define protocolo clínico.', is_demo: true },
      { id: 'disponibilidade-demo', title: 'Disponibilidade profissional · demonstração', type: 'professional_schedule', state: 'active', description: 'Configuração fictícia de dias e horários; não corresponde a um profissional ou agendamento real.', is_demo: true },
      { id: 'agenda-demo', title: 'Agenda administrativa de exemplo', type: 'appointment', state: 'scheduled', description: 'Horário fictício para demonstração dos cadastros e da agenda.', is_demo: true },
      { id: 'schedule-block-demo', title: 'Bloqueio de agenda demonstrativo', type: 'schedule_block', state: 'active', description: 'Intervalo fictício de agenda, sem recorrência ou bloqueio de consultas relacionadas.', is_demo: true },
      { id: 'lista-espera-demo', title: 'Lista de espera demonstrativa', type: 'appointment_waitlist', state: 'waiting', description: 'Exemplo fictício; não cria agendamento nem envia comunicação.', is_demo: true },
      { id: 'atendimento-demo', title: 'Atendimento demonstrativo', type: 'encounter', state: 'in_progress', description: 'Ciclo administrativo fictício, sem anotação clínica ou assinatura.', is_demo: true },
      { id: 'servico-demo', title: 'Procedimento ou serviço demonstrativo', type: 'service_catalog', state: 'active', description: 'Rótulo administrativo fictício; não define preço, código TUSS, protocolo ou recomendação clínica.', is_demo: true },
      { id: 'especialidade-demo', title: 'Especialidade demonstrativa', type: 'specialty', state: 'active', description: 'Categoria administrativa fictícia; não determina conduta ou habilitação clínica.', is_demo: true },
      { id: 'convenio-demo', title: 'Convênio demonstrativo', type: 'insurance_provider', state: 'active', description: 'Cadastro fictício, sem integração de faturamento.', is_demo: true },
      { id: 'cobertura-demo', title: 'Cobertura demonstrativa', type: 'patient_coverage', state: 'active', description: 'Vínculo fictício sem número de beneficiário ou dados pessoais.', is_demo: true },
      { id: 'modelo-formulario-demo', title: 'Modelo demonstrativo · cadastro inicial', type: 'clinical_template', state: 'draft', description: 'Configuração fictícia em rascunho; não está vinculada a atendimentos nem coleta respostas.', is_demo: true },
      { id: 'contato-demo', title: 'Contato auxiliar demonstrativo', type: 'contact', state: 'active', description: 'Registro fictício, somente para visualizar o cadastro auxiliar.', is_demo: true },
      { id: 'comunicacao-modelo-demo', title: 'Modelo de comunicação demonstrativo', type: 'communication_template', state: 'draft', description: 'Configuração fictícia versionada; prévia local e sem envio.', is_demo: true },
      { id: 'comunicacao-config-demo', title: 'Configuração de comunicação · rascunho', type: 'communication_setting_draft', state: 'draft', description: 'Preferências fictícias em rascunho; não ativam agenda, envio ou integração.', is_demo: true },
    ] : [],
    recordKinds: {
      team_catalog: {
        label: 'Equipe', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativa', inactive: 'Inativa' }, uniqueFields: ['code'], searchableFields: ['code', 'name'], resourceScoped: true,
        managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.team_catalog.write'],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'name'], properties: {
          code: { ...string(32), pattern: '^GO-[A-Z0-9-]+$' }, name: { ...string(120), title: 'Nome da equipe' },
          description: { type: 'string', maxLength: 300, title: 'Descrição administrativa' },
        } },
        example: { code: 'GO-EQP-001', name: 'Equipe demonstrativa', description: 'Grupo organizacional fictício.' },
      },
      specialty: {
        label: 'Especialidade (cadastro)', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativa', inactive: 'Inativa' }, uniqueFields: ['code'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.specialty.write'],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'name'], properties: { code: { ...string(32), pattern: '^GO-[A-Z0-9-]+$' }, name: string(100), description: { type: 'string', maxLength: 300 } } },
        example: { code: 'GO-ESP-001', name: 'Especialidade demonstrativa', description: 'Rótulo administrativo configurado pela instituição.' },
      },
      patient: {
        label: 'Pessoa atendida', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativo', inactive: 'Inativo' }, uniqueFields: ['code'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.patient.write'],
        authorizeRecord: patientRecordAccess,
        titlePolicy: { mode: 'fixed', value: 'Pessoa atendida', displayField: 'display_name' },
        fieldAccess: Object.fromEntries(['clinical_background', 'surgical_background', 'family_background', 'habits', 'tags'].map(field => [field, {
          read: 'plugin.gastro-clinic.clinical.read', write: 'plugin.gastro-clinic.clinical.write',
        }])),
        searchableFields: ['code', 'display_name', 'mobile_phone', 'home_phone', 'office_phone', 'cpf'],
        sensitiveFields: [
          'display_name', 'civil_name', 'gender', 'social_gender', 'email', 'mobile_phone', 'home_phone', 'office_phone', 'sms_reminders',
          'birth_date', 'cpf', 'rg', 'summary', 'indication', 'indication_observation', 'zip_code', 'address',
          'number', 'complement', 'neighborhood', 'city', 'state', 'country', 'birth_place', 'birth_state',
          'nationality', 'ethnicity', 'religion', 'marital_status', 'education', 'occupation',
          'related_person_name', 'related_person_relationship', 'related_person_profession', 'health_card_number',
          'administrative_note', 'status_note', 'clinical_background', 'surgical_background', 'family_background', 'habits', 'tags', 'assigned_professional_ids',
        ],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'display_name', 'birth_date'], properties: {
          code: { ...string(32), pattern: '^GO-[A-Z0-9-]+$' }, display_name: { ...string(120), title: 'Nome completo' },
          assigned_professional_ids: { type: 'array', uniqueItems: true, maxItems: 100, items: { type: 'string', format: 'uuid', recordKind: 'professional' }, title: 'Profissionais responsáveis pelo prontuário', description: 'Selecione profissionais cadastrados nesta unidade. O vínculo organiza o acompanhamento e não concede acesso ao prontuário.' },
          civil_name: { type: 'string', maxLength: 120 },
          gender: { type: 'string', enum: ['Masculino', 'Feminino'], title: 'Sexo' },
          social_gender: { type: 'string', enum: ['Cisgênero', 'Transgênero', 'Não binário', 'Agênero'], title: 'Gênero social' },
          email: { type: 'string', maxLength: 254, format: 'email' },
          mobile_phone: { type: 'string', maxLength: 40, title: 'Celular' },
          home_phone: { type: 'string', maxLength: 40, title: 'Telefone residencial' },
          office_phone: { type: 'string', maxLength: 40, title: 'Telefone comercial' },
          birth_date: { type: 'string', format: 'date', pattern: '^\\d{4}-\\d{2}-\\d{2}$', title: 'Data de nascimento' },
          cpf: { type: 'string', maxLength: 20 }, rg: { type: 'string', maxLength: 32 },
          summary: { type: 'string', maxLength: 1000, title: 'Resumo administrativo', format: 'textarea' },
          indication: { type: 'string', enum: ['Encaminhamento médico', 'Guia médico', 'Hospital', 'Indicação de paciente', 'Internet', 'Outro'], title: 'Como conheceu?' },
          indication_observation: { type: 'string', maxLength: 300, title: 'Detalhe da indicação' },
          sms_reminders: { type: 'boolean', title: 'Autoriza lembretes por SMS', default: false },
          zip_code: { type: 'string', maxLength: 20, title: 'CEP' },
          address: { type: 'string', maxLength: 160, title: 'Endereço' },
          number: { type: 'string', maxLength: 30, title: 'Número' },
          complement: { type: 'string', maxLength: 100, title: 'Complemento' },
          neighborhood: { type: 'string', maxLength: 100, title: 'Bairro' },
          city: { type: 'string', maxLength: 100, title: 'Cidade' },
          state: { type: 'string', enum: ['Acre', 'Alagoas', 'Amapá', 'Amazonas', 'Bahia', 'Ceará', 'Distrito Federal', 'Espírito Santo', 'Goiás', 'Maranhão', 'Mato Grosso', 'Mato Grosso do Sul', 'Minas Gerais', 'Pará', 'Paraíba', 'Paraná', 'Pernambuco', 'Piauí', 'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul', 'Rondônia', 'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Tocantins'] },
          country: { type: 'string', maxLength: 80, title: 'País' },
          birth_place: { type: 'string', maxLength: 100, title: 'Naturalidade' },
          birth_state: { type: 'string', enum: ['Acre', 'Alagoas', 'Amapá', 'Amazonas', 'Bahia', 'Ceará', 'Distrito Federal', 'Espírito Santo', 'Goiás', 'Maranhão', 'Mato Grosso', 'Mato Grosso do Sul', 'Minas Gerais', 'Pará', 'Paraíba', 'Paraná', 'Pernambuco', 'Piauí', 'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul', 'Rondônia', 'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Tocantins'], title: 'Estado de nascimento' },
          nationality: { type: 'string', maxLength: 80 },
          ethnicity: { type: 'string', enum: ['Amarela', 'Branca', 'Negra', 'Parda', 'Indígenas e Quilombolas'], title: 'Etnia' },
          religion: { type: 'string', maxLength: 100 },
          marital_status: { type: 'string', enum: ['Solteiro', 'Casado', 'Separado', 'Divorciado', 'Viúvo', 'União estável'], title: 'Estado civil' },
          education: { type: 'string', enum: ['Nenhuma', 'Ensino fundamental', 'Ensino fundamental incompleto', 'Ensino médio', 'Ensino médio incompleto', 'Ensino superior', 'Ensino superior incompleto', 'Pós graduação', 'Mestrado', 'Doutorado'], title: 'Escolaridade' },
          occupation: { type: 'string', maxLength: 120, title: 'Ocupação' },
          related_person_name: { type: 'string', maxLength: 120, title: 'Pessoa relacionada' },
          related_person_relationship: { type: 'string', maxLength: 80, title: 'Parentesco' },
          related_person_profession: { type: 'string', maxLength: 120, title: 'Profissão da pessoa relacionada' },
          health_card_number: { type: 'string', maxLength: 40, title: 'Número do cartão de saúde' },
          administrative_note: { type: 'string', maxLength: 300 }, status_note: { type: 'string', maxLength: 300 },
          clinical_background: { type: 'string', maxLength: 10000, title: 'Antecedentes clínicos', format: 'textarea' },
          surgical_background: { type: 'string', maxLength: 10000, title: 'Antecedentes cirúrgicos', format: 'textarea' },
          family_background: { type: 'string', maxLength: 10000, title: 'Antecedentes familiares', format: 'textarea' },
          habits: { type: 'string', maxLength: 10000, title: 'Hábitos', format: 'textarea' },
          tags: { type: 'array', title: 'Marcadores locais do prontuário', description: 'Rótulos vinculados somente a esta pessoa. Não existe catálogo compartilhado nem efeito em outros módulos.', maxItems: 40, uniqueItems: true, items: { ...string(80), title: 'Marcador' } },
        }, 'x-orbit-field-groups': patientFieldGroups },
        example: { code: 'GO-DEMO-001', display_name: 'Pessoa demonstrativa', birth_date: '1990-01-01', mobile_phone: '000000000' },
        validate: async (payload, context) => {
          const issues = [];
          const assignedProfessionals = Array.isArray(payload.assigned_professional_ids) ? payload.assigned_professional_ids : [];
          for (const [index, professionalId] of assignedProfessionals.entries()) {
            const professional = await linked(context, professionalId, 'professional');
            if (!professional || professional.state !== 'active')
              issues.push(issue('patient_professional_reference', `/assigned_professional_ids/${index}`, 'Selecione profissionais ativos deste mesmo espaço.'));
          }
          const birthDate = typeof payload.birth_date === 'string' ? payload.birth_date : '';
          const parsedBirthDate = /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? new Date(`${birthDate}T00:00:00.000Z`) : null;
          const validBirthDate = parsedBirthDate && !Number.isNaN(parsedBirthDate.valueOf()) && parsedBirthDate.toISOString().slice(0, 10) === birthDate;
          if (birthDate && !validBirthDate) issues.push(issue('patient_birth_date_invalid', '/birth_date', 'Informe uma data de nascimento válida.'));
          if (validBirthDate && birthDate > new Date().toISOString().slice(0, 10)) issues.push(issue('patient_birth_date_future', '/birth_date', 'A data de nascimento não pode estar no futuro.'));
          if (![payload.mobile_phone, payload.home_phone, payload.office_phone].some(value => typeof value === 'string' && value.trim()))
            issues.push(issue('patient_contact_required', '/mobile_phone', 'Informe ao menos um telefone de contato.'));
          return issues;
        },
      },
      contact: {
        label: 'Contato auxiliar', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativo', inactive: 'Inativo' }, resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.contact.write'],
        titlePolicy: { mode: 'fixed', value: 'Contato auxiliar', displayField: 'name' }, searchableFields: ['name', 'email', 'phone'],
        sensitiveFields: ['name', 'email', 'phone', 'zip_code', 'address', 'number', 'complement', 'neighborhood', 'city', 'state', 'observation'],
        schema: { type: 'object', additionalProperties: false, required: ['name'], properties: {
          name: { ...string(120), title: 'Nome' },
          email: { type: 'string', maxLength: 254, format: 'email', title: 'E-mail' },
          phone: { type: 'string', maxLength: 40, title: 'Telefone' },
          zip_code: { type: 'string', maxLength: 20, title: 'CEP' },
          address: { type: 'string', maxLength: 160, title: 'Endereço' },
          number: { type: 'integer', title: 'Número' },
          complement: { type: 'string', maxLength: 100, title: 'Complemento' },
          neighborhood: { type: 'string', maxLength: 100, title: 'Bairro' },
          city: { type: 'string', maxLength: 100, title: 'Cidade' },
          state: { type: 'string', enum: ['Acre', 'Alagoas', 'Amapá', 'Amazonas', 'Bahia', 'Ceará', 'Distrito Federal', 'Espírito Santo', 'Goiás', 'Maranhão', 'Mato Grosso', 'Mato Grosso do Sul', 'Minas Gerais', 'Pará', 'Paraíba', 'Paraná', 'Pernambuco', 'Piauí', 'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul', 'Rondônia', 'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Tocantins'] },
          observation: { type: 'string', maxLength: 1000, format: 'textarea', title: 'Observação administrativa' },
        } },
        example: { name: 'Contato demonstrativo', email: 'contato@example.invalid' },
      },
      communication_template: {
        label: 'Modelo de comunicação', initial: 'draft', transitions: { draft: [] },
        titlePolicy: { mode: 'fixed', value: 'Modelo de comunicação', displayField: 'name' },
        templatePreview: { fields: ['subject', 'body'], tokens: communicationTemplateTokens },
        searchableFields: ['name'], sensitiveFields: ['name', 'subject', 'body'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.communication_template.write'],
        schema: { type: 'object', additionalProperties: false, required: ['name', 'template_type', 'body'], properties: {
          name: { ...string(100), title: 'Nome do modelo' },
          template_type: { type: 'string', enum: ['sms_reminder', 'email_reminder', 'birthday_email'], title: 'Tipo de modelo' },
          subject: { type: 'string', maxLength: 200, title: 'Assunto (para modelo de aniversário)' },
          body: { ...string(4000), title: 'Conteúdo do modelo', format: 'textarea' },
        } },
        validate: payload => validateCommunicationTemplate(payload),
        example: { name: 'Lembrete demonstrativo', template_type: 'sms_reminder', body: 'Olá #nome_paciente#, sua consulta está prevista para #data# às #horario#.' },
      },
      communication_setting_draft: {
        label: 'Configuração de comunicação · rascunho', initial: 'draft', transitions: { draft: [] },
        stateLabels: { draft: 'Rascunho · sem ativação' },
        titlePolicy: { mode: 'fixed', value: 'Configuração de comunicação', displayField: 'name' },
        templatePreview: { fields: ['subject', 'custom_msg', 'custom_email', 'content'], tokens: communicationTemplateTokens },
        searchableFields: ['name'],
        sensitiveFields: ['custom_msg', 'custom_email', 'subject', 'content'],
        resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.communication_setting_draft.write'],
        schema: { type: 'object', additionalProperties: false, required: ['name', 'channel'], properties: {
          name: { ...string(120), title: 'Nome do rascunho' },
          channel: { type: 'string', enum: ['sms', 'email', 'birthday_email'], title: 'Tela de configuração de referência' },
          send_sms: { type: 'boolean', title: 'Preferência observada: enviar SMS (rascunho)' },
          sms_send_time: { type: 'string', maxLength: 80, title: 'Horário selecionado · rótulo livre, sem agenda' },
          custom_msg: { type: 'string', maxLength: 2000, format: 'textarea', title: 'Mensagem SMS · rascunho' },
          send_email: { type: 'boolean', title: 'Preferência observada: enviar e-mail (rascunho)' },
          custom_email: { type: 'string', maxLength: 4000, format: 'textarea', title: 'Conteúdo de e-mail · rascunho' },
          receive_email: { type: 'boolean', title: 'Preferência observada: receber e-mail (rascunho)' },
          send_event_email: { type: 'boolean', title: 'Preferência observada: enviar e-mail de evento (rascunho)' },
          is_active: { type: 'boolean', title: 'Preferência observada: ativo (não ativa o rascunho)' },
          subject: { type: 'string', maxLength: 200, title: 'Assunto · rascunho' },
          content: { type: 'string', maxLength: 4000, format: 'textarea', title: 'Conteúdo de aniversário · rascunho' },
        } },
        validate: payload => validateCommunicationSettingDraft(payload),
        example: { name: 'Preferências demonstrativas', channel: 'sms', send_sms: false },
      },
      professional: {
        label: 'Profissional', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativo', inactive: 'Inativo' }, uniqueFields: ['code'], searchableFields: ['code', 'display_name', 'cbo'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.professional.write'],
        sensitiveFields: ['display_name', 'email', 'cpf', 'mobile_phone', 'council_number', 'rqe', 'cnes', 'cbo'],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'display_name', 'team'], properties: {
          code: { ...string(32), pattern: '^GO-[A-Z0-9-]+$' },
          display_name: { ...string(120), title: 'Nome profissional' },
          team: { ...string(80), title: 'Equipe' },
          team_id: { type: 'string', format: 'uuid', title: 'Equipe cadastrada', description: 'Vínculo organizacional opcional. Não concede permissões de usuário.', recordKind: 'team_catalog' },
          specialty_id: { type: 'string', format: 'uuid', title: 'Especialidade', recordKind: 'specialty' },
          profession: { type: 'string', enum: [...gastroProfessionOptions], title: 'Profissão', description: 'Seletor independente do CBO; combinações demonstrativas não atestam formação ou licença.' },
          cbo: { type: 'string', enum: [...gastroCboOptions], title: 'CBO', description: 'Especialidade conforme o catálogo de perfis mapeado; não é validação de habilitação profissional.' },
          insurance_provider_ids: { type: 'array', uniqueItems: true, maxItems: 100, title: 'Convênios associados · vínculo administrativo', items: { type: 'string', format: 'uuid', recordKind: 'insurance_provider' } },
          active_for_agenda: { type: 'boolean', title: 'Ativo para agenda' },
          email: { type: 'string', maxLength: 254, format: 'email', title: 'E-mail' },
          cpf: { type: 'string', maxLength: 20, title: 'CPF' },
          mobile_phone: { type: 'string', maxLength: 40, title: 'Celular' },
          council_number: { type: 'string', maxLength: 80, title: 'Número do conselho' },
          rqe: { type: 'string', maxLength: 80, title: 'RQE' },
          cnes: { type: 'string', maxLength: 80, title: 'CNES' },
        }, 'x-orbit-field-groups': professionalFieldGroups },
        example: { code: 'GO-DEMO-P01', display_name: 'Profissional demonstrativo', team: 'Equipe de exemplo', active_for_agenda: true },
        validate: async (payload, context) => {
          const issues = [
            ...await validateSpecialtyReference(payload.specialty_id, context, '/specialty_id'),
            ...await validateProfessionalTeamReference(payload.team_id, context),
          ];
          const providers = Array.isArray(payload.insurance_provider_ids) ? payload.insurance_provider_ids : [];
          for (const [index, providerId] of providers.entries()) {
            const provider = await linked(context, providerId, 'insurance_provider');
            if (!provider || provider.state !== 'active')
              issues.push(issue('professional_insurance_provider_reference', `/insurance_provider_ids/${index}`, 'Selecione convênios ativos deste mesmo espaço.'));
          }
          return issues;
        },
      },
      professional_schedule: {
        label: 'Disponibilidade profissional', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] }, stateLabels: { active: 'Ativa', inactive: 'Inativa' },
        uniqueFields: ['professional_id'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.professional_schedule.write'],
        schema: { type: 'object', additionalProperties: false, required: ['professional_id', 'service_days', 'start_service', 'end_service', 'time_zone'], properties: {
          professional_id: { type: 'string', format: 'uuid', title: 'Profissional', recordKind: 'professional' },
          service_days: { type: 'array', minItems: 1, uniqueItems: true, maxItems: 7, title: 'Dias de atendimento', items: { type: 'string', enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], enumLabels: { monday: 'Segunda-feira', tuesday: 'Terça-feira', wednesday: 'Quarta-feira', thursday: 'Quinta-feira', friday: 'Sexta-feira', saturday: 'Sábado', sunday: 'Domingo' } } },
          time_zone: { type: 'string', enum: ['America/Noronha', 'America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco'], enumLabels: { 'America/Noronha': 'Fernando de Noronha', 'America/Sao_Paulo': 'Brasília / Sul / Sudeste', 'America/Manaus': 'Amazonas', 'America/Rio_Branco': 'Acre' }, title: 'Fuso horário' },
          default_procedure_id: { type: 'string', format: 'uuid', title: 'Procedimento padrão (informativo)', recordKind: 'service_catalog' },
          procedure_duration_minutes: { type: 'integer', minimum: 1, maximum: 1440, title: 'Duração padrão em minutos (informativa)' },
          start_service: { type: 'string', maxLength: 5, pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$', title: 'Início de atendimento (HH:mm)' },
          end_service: { type: 'string', maxLength: 5, pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$', title: 'Fim de atendimento (HH:mm)' },
          has_lunch: { type: 'boolean', title: 'Possui intervalo · preferência registrada' },
          lunch_start: { type: 'string', maxLength: 5, pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$', title: 'Início do intervalo (HH:mm)' },
          lunch_end: { type: 'string', maxLength: 5, pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$', title: 'Fim do intervalo (HH:mm)' },
          enable_return: { type: 'boolean', title: 'Retorno habilitado (informativo)' },
          procedures_with_return: { type: 'boolean', title: 'Procedimentos com retorno (informativo)' },
          show_blocked_days: { type: 'boolean', title: 'Exibir dias bloqueados (informativo)' },
        } },
        example: { professional_id: '00000000-0000-4000-8000-000000000001', service_days: ['monday', 'wednesday', 'friday'], start_service: '09:00', end_service: '17:00', time_zone: 'America/Sao_Paulo', has_lunch: false },
        validate: validateProfessionalScheduleReferences,
      },
      service_catalog: {
        label: 'Serviço (catálogo administrativo)', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativo', inactive: 'Inativo' }, uniqueFields: ['code'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.service_catalog.write'],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'name'], properties: { code: { ...string(32), pattern: '^GO-[A-Z0-9-]+$' }, name: string(120), description: { type: 'string', maxLength: 500 }, specialty_id: { type: 'string', format: 'uuid', title: 'Especialidade', recordKind: 'specialty' }, duration_minutes: { type: 'integer', minimum: 1, maximum: 1440 } } },
        example: { code: 'GO-SRV-001', name: 'Serviço demonstrativo', description: 'Entrada administrativa; não representa protocolo ou recomendação clínica.' },
        validate: async (payload, context) => validateSpecialtyReference(payload.specialty_id, context, '/specialty_id'),
      },
      clinical_template: {
        label: 'Modelo de formulário (rascunho)', initial: 'draft', transitions: { draft: [] }, stateLabels: { draft: 'Rascunho' },
        uniqueFields: ['code'], searchableFields: ['code', 'name'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.clinical_template.write'],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'name', 'sections'], properties: {
          code: { type: 'string', minLength: 1, maxLength: 32, pattern: '^GO-MOD-[A-Z0-9-]+$' },
          name: { type: 'string', minLength: 1, maxLength: 120 },
          description: { type: 'string', maxLength: 500 },
          specialty_id: { type: 'string', format: 'uuid', title: 'Especialidade', recordKind: 'specialty' },
          sections: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', additionalProperties: false, required: ['id', 'title', 'fields'], properties: {
            id: { type: 'string', minLength: 1, maxLength: 40, pattern: '^[a-z][a-z0-9_-]*$' },
            title: { type: 'string', minLength: 1, maxLength: 120 },
            fields: { type: 'array', minItems: 1, maxItems: 40, items: { type: 'object', additionalProperties: false, required: ['id', 'label', 'type', 'required'], properties: {
              id: { type: 'string', minLength: 1, maxLength: 40, pattern: '^[a-z][a-z0-9_]*$' },
              label: { type: 'string', minLength: 1, maxLength: 120 },
              type: { type: 'string', enum: [...clinicalTemplateFieldTypes] },
              required: { type: 'boolean' }, unit: { type: 'string', maxLength: 24 },
              decimal_places: { type: 'integer', minimum: 0, maximum: 6 },
              options: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'string', minLength: 1, maxLength: 120 } },
              source_label: { type: 'string', enum: ['CID-10'] }, price_table_label: { type: 'string', enum: ['TUSS'] },
            } } },
          } } },
        } },
        example: { code: 'GO-MOD-DEMO', name: 'Modelo fictício em rascunho', description: 'Não contém conduta nem protocolo clínico.', sections: [{ id: 'section_1', title: 'Dados demonstrativos', fields: [{ id: 'field_1', label: 'Campo de exemplo', type: 'text', required: false }] }] },
        validate: validateClinicalTemplateReferences,
      },
      insurance_provider: {
        label: 'Convênio', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativo', inactive: 'Inativo' }, uniqueFields: ['code'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.insurance_provider.write'],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'name'], properties: {
          code: { ...string(32), pattern: '^GO-[A-Z0-9-]+$' }, name: string(120),
          description: { type: 'string', maxLength: 300 },
        } },
        example: { code: 'GO-CONV-001', name: 'Convênio demonstrativo' },
      },
      insurance_plan: {
        label: 'Plano de convênio', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativo', inactive: 'Inativo' }, uniqueFields: ['code'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.insurance_plan.write'],
        schema: { type: 'object', additionalProperties: false, required: ['code', 'name', 'provider_id'], properties: {
          code: { ...string(32), pattern: '^GO-[A-Z0-9-]+$' }, name: string(120),
          provider_id: { type: 'string', format: 'uuid', title: 'Convênio', recordKind: 'insurance_provider' },
        } },
        example: { code: 'GO-PLANO-001', name: 'Plano demonstrativo', provider_id: '00000000-0000-4000-8000-000000000003' },
        validate: async (payload, context) => {
          const provider = await linked(context, payload.provider_id, 'insurance_provider');
          return provider?.state === 'active' ? [] : [issue('plan_provider_reference', '/provider_id', 'Selecione um convênio ativo deste mesmo espaço.')];
        },
      },
      patient_coverage: {
        label: 'Cobertura de convênio', initial: 'active', transitions: { active: ['inactive'], inactive: ['active'] },
        stateLabels: { active: 'Ativa', inactive: 'Inativa' }, resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.patient_coverage.write'],
        sensitiveFields: ['member_number'],
        schema: { type: 'object', additionalProperties: false, required: ['patient_id', 'provider_id'], properties: {
          patient_id: { type: 'string', format: 'uuid', title: 'Pessoa atendida', recordKind: 'patient' },
          provider_id: { type: 'string', format: 'uuid', title: 'Convênio', recordKind: 'insurance_provider' },
          plan_id: { type: 'string', format: 'uuid', title: 'Plano', recordKind: 'insurance_plan' },
          member_number: { type: 'string', maxLength: 80, title: 'Código do beneficiário' },
          expires_on: { type: 'string', format: 'date', title: 'Validade' },
          no_expiry: { type: 'boolean', title: 'Sem validade informada' },
          accommodation: { type: 'string', maxLength: 100, title: 'Acomodação' },
        } },
        example: { patient_id: '00000000-0000-4000-8000-000000000001', provider_id: '00000000-0000-4000-8000-000000000003' },
        validate: validateCoverageReferences,
      },
      appointment_waitlist: {
        label: 'Lista de espera', initial: 'waiting', transitions: { waiting: ['scheduled', 'removed'], scheduled: [], removed: [] },
        stateLabels: { waiting: 'Aguardando', scheduled: 'Agendado', removed: 'Removido' }, immutable: ['scheduled', 'removed'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.appointment_waitlist.write'],
        sensitiveFields: ['purpose'],
        schema: { type: 'object', additionalProperties: false, required: ['patient_id'], properties: {
          patient_id: { type: 'string', format: 'uuid', title: 'Pessoa atendida', recordKind: 'patient' },
          professional_id: { type: 'string', format: 'uuid', title: 'Profissional', recordKind: 'professional' },
          starts_at: { type: 'string', format: 'date-time', title: 'Início' },
          ends_at: { type: 'string', format: 'date-time', title: 'Fim' },
          purpose: string(160),
          service_id: { type: 'string', format: 'uuid', title: 'Procedimento/serviço', recordKind: 'service_catalog' },
          insurance_provider_id: { type: 'string', format: 'uuid', title: 'Convênio', recordKind: 'insurance_provider' },
          appointment_id: { type: 'string', format: 'uuid', title: 'Agendamento criado', recordKind: 'appointment', 'x-orbit-system-managed': true },
        }, 'x-orbit-field-groups': [
          { id: 'schedule', label: 'Dados para agendamento', fields: ['patient_id', 'professional_id', 'starts_at', 'ends_at', 'purpose', 'service_id', 'insurance_provider_id'] },
        ] },
        example: { patient_id: '00000000-0000-4000-8000-000000000001' },
        prepareTransition: (from, to, payload) => from === 'waiting' && to === 'scheduled'
          ? { ...payload, appointment_id: randomUUID() }
          : payload,
        transitionCreates: (from, to, payload) => {
          if (from !== 'waiting' || to !== 'scheduled') return [];
          return [{
            recordId: String(payload.appointment_id),
            kind: 'appointment',
            title: 'Agendamento',
            payload: {
              patient_id: payload.patient_id,
              professional_id: payload.professional_id,
              starts_at: payload.starts_at,
              ends_at: payload.ends_at,
              purpose: payload.purpose,
              ...(payload.service_id ? { service_id: payload.service_id } : {}),
              ...(payload.insurance_provider_id ? { insurance_provider_id: payload.insurance_provider_id } : {}),
            },
            reason: 'Agendamento criado a partir da lista de espera.',
            linkRelation: 'Agendamento criado',
          }];
        },
        validate: async (payload, context) => {
          const issues = [];
          const patient = await linked(context, payload.patient_id, 'patient');
          if (!patient || patient.state !== 'active') issues.push(issue('waitlist_patient_reference', '/patient_id', 'Selecione uma pessoa atendida ativa deste mesmo espaço.'));
          const scheduling = context.transition?.from === 'waiting' && context.transition.to === 'scheduled';
          const current = !scheduling && context.recordId && payload.appointment_id !== undefined
            ? await context.resolveLatestRecord?.(context.recordId)
            : null;
          const scheduledRecord = current?.pluginId === 'gastro-clinic' && current.kind === 'appointment_waitlist' && current.state === 'scheduled';
          if (payload.appointment_id !== undefined && !scheduling && !scheduledRecord)
            issues.push(issue('waitlist_appointment_id_managed', '/appointment_id', 'O vínculo do agendamento é preenchido pelo sistema.'));
          if (scheduling) {
            if (typeof payload.appointment_id !== 'string') issues.push(issue('waitlist_appointment_id_required', '/appointment_id', 'O sistema precisa criar o vínculo do agendamento.'));
            const professional = await linked(context, payload.professional_id, 'professional');
            const service = payload.service_id === undefined ? null : await linked(context, payload.service_id, 'service_catalog');
            const provider = payload.insurance_provider_id === undefined ? null : await linked(context, payload.insurance_provider_id, 'insurance_provider');
            const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
            const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
            if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false)
              issues.push(issue('waitlist_professional_reference', '/professional_id', 'Selecione um profissional ativo para agenda neste mesmo espaço.'));
            if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts)
              issues.push(issue('waitlist_appointment_time', '/ends_at', 'Informe início e fim válidos; o horário final deve ser posterior ao inicial.'));
            if (typeof payload.purpose !== 'string' || !payload.purpose.trim())
              issues.push(issue('waitlist_appointment_purpose', '/purpose', 'Informe a finalidade administrativa do agendamento.'));
            if (payload.service_id !== undefined && (!service || service.state !== 'active'))
              issues.push(issue('waitlist_service_reference', '/service_id', 'Selecione um serviço ativo deste mesmo espaço.'));
            if (payload.insurance_provider_id !== undefined && (!provider || provider.state !== 'active'))
              issues.push(issue('waitlist_provider_reference', '/insurance_provider_id', 'Selecione um convênio ativo deste mesmo espaço.'));
          }
          if (scheduledRecord && typeof payload.appointment_id === 'string') {
            const appointment = await linked(context, payload.appointment_id, 'appointment');
            if (!appointment) issues.push(issue('waitlist_appointment_link', '/appointment_id', 'O agendamento relacionado não está disponível neste espaço.'));
          }
          return issues;
        },
      },
      appointment: {
        label: 'Agendamento', initial: 'scheduled', transitions: {
          scheduled: ['confirmed', 'waiting', 'no_show', 'completed', 'cancelled'],
          confirmed: ['waiting', 'no_show', 'completed', 'cancelled'],
          waiting: ['no_show', 'completed', 'cancelled'], no_show: [], completed: [], cancelled: [],
        },
        stateLabels: { scheduled: 'Agendado', confirmed: 'Confirmado', waiting: 'Aguardando atendimento', no_show: 'Não compareceu', completed: 'Paciente atendido', cancelled: 'Cancelado' },
        hiddenTransitions: ['cancelled'], immutable: ['no_show', 'completed', 'cancelled'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.appointment.write'],
        detailActions: [{
          id: 'register-arrival', label: 'Registrar chegada', description: 'Marca administrativamente a chegada e altera a situação para Aguardando atendimento. Não registra horário nem posição na fila.',
          states: ['scheduled', 'confirmed'], permission: 'write',
          transition: { state: 'waiting', reason: 'Chegada registrada na recepção.', confirmation: 'Registrar a chegada desta pessoa?' },
        }, {
          id: 'cancel-appointment', label: 'Cancelar agendamento', description: 'O cancelamento mantém o registro e seu histórico; não exclui o agendamento.',
          states: ['scheduled', 'confirmed', 'waiting'], permission: 'write',
          transition: {
            state: 'cancelled', confirmation: 'Confirmar o cancelamento deste agendamento?',
            reasonChoices: [
              { value: 'Desmarcado pela clínica', label: 'Desmarcado pela clínica' },
              { value: 'Desmarcado pelo paciente', label: 'Desmarcado pelo paciente' },
              { value: 'Paciente não compareceu', label: 'Paciente não compareceu' },
              { value: 'Outro motivo', label: 'Outro motivo' },
              { value: 'Não excluir', label: 'Não excluir' },
            ],
            noOpValue: 'Não excluir', noOpLabel: 'Não excluir',
          },
        }],
        sensitiveFields: ['purpose'],
        defaultsForCreate: professionalAppointmentDefaults,
        schema: { type: 'object', additionalProperties: false, required: ['patient_id', 'professional_id', 'starts_at', 'purpose'], properties: {
          patient_id: { type: 'string', format: 'uuid', title: 'Pessoa atendida', recordKind: 'patient' },
          professional_id: { type: 'string', format: 'uuid', title: 'Profissional', recordKind: 'professional' },
          service_id: { type: 'string', format: 'uuid', title: 'Procedimento/serviço · usa o padrão do profissional quando vazio', recordKind: 'service_catalog' },
          insurance_provider_id: { type: 'string', format: 'uuid', title: 'Convênio', recordKind: 'insurance_provider' },
          starts_at: { type: 'string', format: 'date-time', title: 'Início' }, ends_at: { type: 'string', format: 'date-time', title: 'Fim · calculado pela duração padrão se vazio' }, purpose: string(160),
        } },
        example: { patient_id: '00000000-0000-4000-8000-000000000001', professional_id: '00000000-0000-4000-8000-000000000002', starts_at: '2026-12-01T13:00:00.000Z', ends_at: '2026-12-01T13:30:00.000Z', purpose: 'Atendimento administrativo demonstrativo' },
        validate: async (payload, context) => {
          const issues = [];
          const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
          const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
          if (!Number.isFinite(ends)) issues.push(issue('appointment_end_required', '/ends_at', 'Informe um horário final ou configure uma duração padrão para este profissional.'));
          else if (!Number.isFinite(starts) || ends <= starts) issues.push(issue('appointment_time_order', '/ends_at', 'O horário final deve ser posterior ao inicial.'));
          const patient = await linked(context, payload.patient_id, 'patient');
          const professional = await linked(context, payload.professional_id, 'professional');
          const service = payload.service_id === undefined ? null : await linked(context, payload.service_id, 'service_catalog');
          const provider = payload.insurance_provider_id === undefined ? null : await linked(context, payload.insurance_provider_id, 'insurance_provider');
          if (!patient || patient.state !== 'active') issues.push(issue('appointment_patient_reference', '/patient_id', 'Selecione um cadastro ativo deste mesmo espaço.'));
          if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false) issues.push(issue('appointment_professional_reference', '/professional_id', 'Selecione um profissional ativo para agenda neste mesmo espaço.'));
          if (payload.service_id !== undefined && (!service || service.state !== 'active')) issues.push(issue('appointment_service_reference', '/service_id', 'Selecione um procedimento/serviço ativo deste mesmo espaço.'));
          if (payload.insurance_provider_id !== undefined && (!provider || provider.state !== 'active')) issues.push(issue('appointment_provider_reference', '/insurance_provider_id', 'Selecione um convênio ativo deste mesmo espaço.'));
          issues.push(...await agendaConflict(payload, context, 'appointment'));
          return issues;
        },
      },
      schedule_block: {
        label: 'Bloqueio de horário', initial: 'active', transitions: { active: ['cancelled'], cancelled: [] },
        stateLabels: { active: 'Ativo', cancelled: 'Cancelado' }, immutable: ['cancelled'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.schedule_block.write'],
        sensitiveFields: ['description'],
        schema: { type: 'object', additionalProperties: false, required: ['professional_id', 'starts_at', 'ends_at'], properties: {
          professional_id: { type: 'string', format: 'uuid', title: 'Profissional', recordKind: 'professional' },
          starts_at: { type: 'string', format: 'date-time', title: 'Início' },
          ends_at: { type: 'string', format: 'date-time', title: 'Fim' },
          all_day: { type: 'boolean', title: 'Dia inteiro', default: false },
          description: { type: 'string', maxLength: 300, title: 'Descrição' },
        } },
        example: { professional_id: '00000000-0000-4000-8000-000000000002', starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2026-12-02T00:00:00.000Z', all_day: true, description: 'Bloqueio demonstrativo de dia inteiro' },
        validate: async (payload, context) => {
          const issues = [];
          const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
          const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
          if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) issues.push(issue('schedule_block_time_order', '/ends_at', 'O horário final deve ser posterior ao inicial.'));
          const professional = await linked(context, payload.professional_id, 'professional');
          if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false) issues.push(issue('schedule_block_professional_reference', '/professional_id', 'Selecione um profissional ativo para agenda neste mesmo espaço.'));
          issues.push(...await agendaConflict(payload, context, 'schedule_block'));
          return issues;
        },
      },
      encounter: {
        label: 'Atendimento', initial: 'in_progress', transitions: { in_progress: ['completed'], completed: [] },
        stateLabels: { in_progress: 'Em andamento', completed: 'Finalizado sem assinatura' }, immutable: ['completed'], resourceScoped: true, managePermission: 'plugin.gastro-clinic.write', managePermissions: ['plugin.gastro-clinic.encounter.write'],
        fieldAccess: { note: { read: 'plugin.gastro-clinic.encounter_content.read', write: 'plugin.gastro-clinic.encounter_content.write' } },
        sensitiveFields: ['note'],
        schema: { type: 'object', additionalProperties: false, required: ['patient_id', 'professional_id'], properties: {
          patient_id: { type: 'string', format: 'uuid', title: 'Pessoa atendida', recordKind: 'patient' },
          professional_id: { type: 'string', format: 'uuid', title: 'Profissional', recordKind: 'professional' },
          appointment_id: { type: 'string', format: 'uuid', title: 'Agendamento relacionado · opcional', description: 'Selecione um agendamento da mesma pessoa atendida e do mesmo profissional.', recordKind: 'appointment' },
          note: { type: 'string', maxLength: 20000, title: 'Evolução / nota do profissional · texto livre', description: 'Rascunho de texto escrito pelo profissional. Sem campos, protocolos, recomendações automáticas ou assinatura.' },
        } },
        example: { patient_id: '00000000-0000-4000-8000-000000000001', professional_id: '00000000-0000-4000-8000-000000000002' },
        validate: async (payload, context) => {
          const issues = [];
          const patient = await linked(context, payload.patient_id, 'patient');
          const professional = await linked(context, payload.professional_id, 'professional');
          const appointment = payload.appointment_id === undefined ? null : await linked(context, payload.appointment_id, 'appointment');
          if (!patient || patient.state !== 'active') issues.push(issue('encounter_patient_reference', '/patient_id', 'Selecione um cadastro ativo deste mesmo espaço.'));
          if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false) issues.push(issue('encounter_professional_reference', '/professional_id', 'Selecione um profissional ativo neste mesmo espaço.'));
          if (payload.appointment_id !== undefined && !appointment) issues.push(issue('encounter_appointment_reference', '/appointment_id', 'Selecione um agendamento disponível nesta unidade.'));
          else if (appointment && (appointment.payload.patient_id !== payload.patient_id || appointment.payload.professional_id !== payload.professional_id))
            issues.push(issue('encounter_appointment_party_mismatch', '/appointment_id', 'O agendamento precisa pertencer à mesma pessoa atendida e ao mesmo profissional.'));
          return issues;
        },
      },
    },
  },
};
