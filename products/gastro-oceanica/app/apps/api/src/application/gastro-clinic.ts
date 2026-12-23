import type { RecordValidationContext } from '../plugins/contract';
import {
  issue,
  overlaps,
  validateAppointmentWindow,
  validateProfessionalSchedule,
  validateClinicalTemplate,
} from '../domain/gastro-clinic';

export const patientRecordAccess = async (
  actor: string,
  action: string,
  _state: string,
  _payload: Record<string, unknown>,
  context: RecordValidationContext,
) => {
  const recordId = context.recordId;
  if (!recordId) return false;
  const owner = (await context.isRecordOwner?.(recordId, actor)) === true;
  const permissions =
    action === 'read'
      ? ['plugin.gastro-clinic.read', 'plugin.gastro-clinic.patient.write', 'plugin.gastro-clinic.write']
      : ['plugin.gastro-clinic.patient.write', 'plugin.gastro-clinic.write'];
  for (const permission of permissions) {
    if (
      owner &&
      ((await context.hasPermission?.(permission)) ||
        (await context.hasWorkspacePermission?.(permission)) ||
        (await context.hasGlobalPermission?.(permission)))
    )
      return true;
    if (await context.hasPermissionOnResource?.(permission, recordId)) return true;
  }
  return false;
};

async function linked(context: RecordValidationContext, id: unknown, kind: string) {
  if (typeof id !== 'string' || !context.resolveLatestRecord) return null;
  const record = await context.resolveLatestRecord(id);
  return record?.pluginId === 'gastro-clinic' && record.kind === kind ? record : null;
}

const agendaAppointmentStates = ['scheduled', 'confirmed', 'waiting'] as const;
const agendaRecordLimit = 1000;

async function agendaConflict(
  payload: Record<string, unknown>,
  context: RecordValidationContext,
  kind: 'appointment' | 'schedule_block',
) {
  if (typeof payload.professional_id !== 'string') return [];
  const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
  const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
  if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) return [];

  let intervalUnchanged = false;
  if (context.recordId && context.resolveLatestRecord) {
    const current = await context.resolveLatestRecord(context.recordId);
    intervalUnchanged = Boolean(
      current?.pluginId === 'gastro-clinic' &&
        current.kind === kind &&
        current.payload.professional_id === payload.professional_id &&
        Date.parse(String(current.payload.starts_at)) === starts &&
        Date.parse(String(current.payload.ends_at)) === ends,
    );
  }

  const lockScope = `gastro-clinic:agenda:${payload.professional_id}`;
  const list = context.listLatestRecords;
  if (!list)
    return [
      issue(
        'agenda_conflict_check_unavailable',
        '/starts_at',
        'Não foi possível verificar a agenda deste profissional.',
      ),
    ];

  if (kind === 'appointment') {
    const schedules = await list(
      'gastro-clinic',
      'professional_schedule',
      { professional_id: payload.professional_id },
      'active',
      2,
      lockScope,
    );
    if (!schedules || schedules.length > 1)
      return [
        issue(
          'professional_schedule_check_unavailable',
          '/professional_id',
          'Não foi possível verificar a disponibilidade configurada deste profissional.',
        ),
      ];
    const schedule = schedules[0];
    if (schedule) {
      const issues = validateAppointmentWindow(schedule.payload, starts, ends);
      if (issues.length) return issues;
    }
  }

  if (intervalUnchanged) return [];

  for (const state of agendaAppointmentStates) {
    const records = await list(
      'gastro-clinic',
      'appointment',
      { professional_id: payload.professional_id },
      state,
      agendaRecordLimit,
      lockScope,
    );
    if (!records || records.length >= agendaRecordLimit)
      return [
        issue(
          'agenda_conflict_check_unavailable',
          '/starts_at',
          'Não foi possível verificar com segurança todos os horários deste profissional.',
        ),
      ];
    if (records.some((record) => record.id !== context.recordId && overlaps(payload, record.payload)))
      return [
        issue(
          kind === 'appointment' ? 'appointment_schedule_conflict' : 'schedule_block_appointment_conflict',
          '/starts_at',
          kind === 'appointment'
            ? 'Este profissional já possui um agendamento neste intervalo.'
            : 'Há um agendamento ativo neste intervalo para o profissional.',
        ),
      ];
  }

  if (kind === 'appointment') {
    const blocks = await list(
      'gastro-clinic',
      'schedule_block',
      { professional_id: payload.professional_id },
      'active',
      agendaRecordLimit,
      lockScope,
    );
    if (!blocks || blocks.length >= agendaRecordLimit)
      return [
        issue(
          'agenda_conflict_check_unavailable',
          '/starts_at',
          'Não foi possível verificar com segurança todos os bloqueios deste profissional.',
        ),
      ];
    if (blocks.some((record) => overlaps(payload, record.payload)))
      return [
        issue(
          'appointment_schedule_block_conflict',
          '/starts_at',
          'Este profissional possui um bloqueio de agenda neste intervalo.',
        ),
      ];
  }

  return [];
}

async function validateSpecialtyReference(id: unknown, context: RecordValidationContext, path: string) {
  if (id === undefined || id === null || id === '') return [];
  const specialty = await linked(context, id, 'specialty');
  return specialty?.state === 'active'
    ? []
    : [issue('specialty_reference', path, 'Selecione uma especialidade ativa deste mesmo espaço.')];
}

async function validateProfessionalTeamReference(id: unknown, context: RecordValidationContext) {
  if (id === undefined || id === null || id === '') return [];
  const team = await linked(context, id, 'team_catalog');
  return team?.state === 'active'
    ? []
    : [issue('professional_team_reference', '/team_id', 'Selecione uma equipe ativa deste mesmo espaço.')];
}

export async function validateProfessionalScheduleReferences(
  payload: Record<string, unknown>,
  context: RecordValidationContext,
) {
  const issues = validateProfessionalSchedule(payload);
  const professional = await linked(context, payload.professional_id, 'professional');
  if (!professional || professional.state !== 'active')
    issues.push(
      issue(
        'professional_schedule_professional_reference',
        '/professional_id',
        'Selecione um profissional ativo deste mesmo espaço.',
      ),
    );
  if (professional && context.recordId && context.resolveLatestRecord) {
    const current = await context.resolveLatestRecord(context.recordId);
    if (
      current?.pluginId === 'gastro-clinic' &&
      current.kind === 'professional_schedule' &&
      current.payload.professional_id !== payload.professional_id
    )
      issues.push(
        issue(
          'professional_schedule_professional_immutable',
          '/professional_id',
          'A disponibilidade pertence a um profissional fixo; crie outra configuração para outro profissional.',
        ),
      );
  }
  if (professional?.state === 'active') {
    const lockScope = `gastro-clinic:agenda:${payload.professional_id}`;
    const lock = context.listLatestRecords
      ? await context.listLatestRecords(
          'gastro-clinic',
          'appointment',
          { professional_id: String(payload.professional_id) },
          undefined,
          1,
          lockScope,
        )
      : null;
    if (!lock)
      issues.push(
        issue(
          'professional_schedule_lock_unavailable',
          '/professional_id',
          'Não foi possível serializar a alteração com as gravações da agenda.',
        ),
      );
  }
  if (payload.default_procedure_id) {
    const service = await linked(context, payload.default_procedure_id, 'service_catalog');
    if (!service || service.state !== 'active')
      issues.push(
        issue(
          'professional_schedule_service_reference',
          '/default_procedure_id',
          'Selecione um procedimento/serviço ativo deste mesmo espaço.',
        ),
      );
  }
  return issues;
}

export async function professionalAppointmentDefaults(
  payload: Record<string, unknown>,
  context: RecordValidationContext,
) {
  const professionalId = typeof payload.professional_id === 'string' ? payload.professional_id : '';
  const startsAt = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
  if (!professionalId || !Number.isFinite(startsAt) || !context.listLatestRecords) return {};
  const lockScope = `gastro-clinic:agenda:${professionalId}`;
  const schedules = await context.listLatestRecords(
    'gastro-clinic',
    'professional_schedule',
    { professional_id: professionalId },
    'active',
    2,
    lockScope,
  );
  if (!schedules || schedules.length !== 1) return {};
  const schedule = schedules[0].payload;
  const defaults: Record<string, unknown> = {};
  const serviceId =
    typeof payload.service_id === 'string' && payload.service_id
      ? payload.service_id
      : typeof schedule.default_procedure_id === 'string'
        ? schedule.default_procedure_id
        : '';
  if (!payload.service_id && serviceId) defaults.service_id = serviceId;
  if (payload.ends_at === undefined || payload.ends_at === null || payload.ends_at === '') {
    let duration = Number.isInteger(schedule.procedure_duration_minutes)
      ? Number(schedule.procedure_duration_minutes)
      : 0;
    if (!(duration >= 1 && duration <= 1440) && serviceId && context.resolveLatestRecord) {
      const service = await context.resolveLatestRecord(serviceId);
      const serviceDuration =
        service?.pluginId === 'gastro-clinic' && service.kind === 'service_catalog' && service.state === 'active'
          ? Number(service.payload.duration_minutes)
          : 0;
      if (Number.isInteger(serviceDuration) && serviceDuration >= 1 && serviceDuration <= 1440)
        duration = serviceDuration;
    }
    if (duration >= 1 && duration <= 1440) defaults.ends_at = new Date(startsAt + duration * 60_000).toISOString();
  }
  return defaults;
}

export async function validateCoverageReferences(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [];
  const patient = await linked(context, payload.patient_id, 'patient');
  const provider = await linked(context, payload.provider_id, 'insurance_provider');
  const plan = payload.plan_id ? await linked(context, payload.plan_id, 'insurance_plan') : null;
  if (!patient || patient.state !== 'active')
    issues.push(issue('coverage_patient_reference', '/patient_id', 'Selecione um cadastro ativo deste mesmo espaço.'));
  if (!provider || provider.state !== 'active')
    issues.push(
      issue('coverage_provider_reference', '/provider_id', 'Selecione um convênio ativo deste mesmo espaço.'),
    );
  if (payload.plan_id && (!plan || plan.state !== 'active' || plan.payload.provider_id !== payload.provider_id))
    issues.push(
      issue('coverage_plan_reference', '/plan_id', 'Selecione um plano ativo pertencente ao convênio escolhido.'),
    );
  return issues;
}

export async function validateClinicalTemplateReferences(
  payload: Record<string, unknown>,
  context: RecordValidationContext,
) {
  const issues = validateClinicalTemplate(payload);
  if (payload.specialty_id !== undefined && payload.specialty_id !== '') {
    const specialty = await linked(context, payload.specialty_id, 'specialty');
    if (!specialty || specialty.state !== 'active')
      issues.push(
        issue(
          'clinical_template_specialty_reference',
          '/specialty_id',
          'Selecione uma especialidade ativa desta mesma unidade.',
        ),
      );
  }
  return issues;
}

export async function validatePatient(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [];
  const assignedProfessionals = Array.isArray(payload.assigned_professional_ids)
    ? payload.assigned_professional_ids
    : [];
  for (const [index, professionalId] of assignedProfessionals.entries()) {
    const professional = await linked(context, professionalId, 'professional');
    if (!professional || professional.state !== 'active')
      issues.push(
        issue(
          'patient_professional_reference',
          `/assigned_professional_ids/${index}`,
          'Selecione profissionais ativos deste mesmo espaço.',
        ),
      );
  }
  const birthDate = typeof payload.birth_date === 'string' ? payload.birth_date : '';
  const parsedBirthDate = /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? new Date(`${birthDate}T00:00:00.000Z`) : null;
  const validBirthDate =
    parsedBirthDate &&
    !Number.isNaN(parsedBirthDate.valueOf()) &&
    parsedBirthDate.toISOString().slice(0, 10) === birthDate;
  if (birthDate && !validBirthDate)
    issues.push(issue('patient_birth_date_invalid', '/birth_date', 'Informe uma data de nascimento válida.'));
  if (validBirthDate && birthDate > new Date().toISOString().slice(0, 10))
    issues.push(issue('patient_birth_date_future', '/birth_date', 'A data de nascimento não pode estar no futuro.'));
  if (
    ![payload.mobile_phone, payload.home_phone, payload.office_phone].some(
      (value) => typeof value === 'string' && value.trim(),
    )
  )
    issues.push(issue('patient_contact_required', '/mobile_phone', 'Informe ao menos um telefone de contato.'));
  return issues;
}

export async function validateProfessional(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [
    ...(await validateSpecialtyReference(payload.specialty_id, context, '/specialty_id')),
    ...(await validateProfessionalTeamReference(payload.team_id, context)),
  ];
  const providers = Array.isArray(payload.insurance_provider_ids) ? payload.insurance_provider_ids : [];
  for (const [index, providerId] of providers.entries()) {
    const provider = await linked(context, providerId, 'insurance_provider');
    if (!provider || provider.state !== 'active')
      issues.push(
        issue(
          'professional_insurance_provider_reference',
          `/insurance_provider_ids/${index}`,
          'Selecione convênios ativos deste mesmo espaço.',
        ),
      );
  }
  return issues;
}

export async function validateServiceCatalog(payload: Record<string, unknown>, context: RecordValidationContext) {
  return validateSpecialtyReference(payload.specialty_id, context, '/specialty_id');
}

export async function validateInsurancePlan(payload: Record<string, unknown>, context: RecordValidationContext) {
  const provider = await linked(context, payload.provider_id, 'insurance_provider');
  return provider?.state === 'active'
    ? []
    : [issue('plan_provider_reference', '/provider_id', 'Selecione um convênio ativo deste mesmo espaço.')];
}

export async function validateWaitlist(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [];
  const patient = await linked(context, payload.patient_id, 'patient');
  if (!patient || patient.state !== 'active')
    issues.push(
      issue('waitlist_patient_reference', '/patient_id', 'Selecione uma pessoa atendida ativa deste mesmo espaço.'),
    );
  const scheduling = context.transition?.from === 'waiting' && context.transition.to === 'scheduled';
  const current =
    !scheduling && context.recordId && payload.appointment_id !== undefined
      ? await context.resolveLatestRecord?.(context.recordId)
      : null;
  const scheduledRecord =
    current?.pluginId === 'gastro-clinic' && current.kind === 'appointment_waitlist' && current.state === 'scheduled';
  if (payload.appointment_id !== undefined && !scheduling && !scheduledRecord)
    issues.push(
      issue(
        'waitlist_appointment_id_managed',
        '/appointment_id',
        'O vínculo do agendamento é preenchido pelo sistema.',
      ),
    );
  if (scheduling) {
    if (typeof payload.appointment_id !== 'string')
      issues.push(
        issue(
          'waitlist_appointment_id_required',
          '/appointment_id',
          'O sistema precisa criar o vínculo do agendamento.',
        ),
      );
    const professional = await linked(context, payload.professional_id, 'professional');
    const service =
      payload.service_id === undefined ? null : await linked(context, payload.service_id, 'service_catalog');
    const provider =
      payload.insurance_provider_id === undefined
        ? null
        : await linked(context, payload.insurance_provider_id, 'insurance_provider');
    const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
    const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
    if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false)
      issues.push(
        issue(
          'waitlist_professional_reference',
          '/professional_id',
          'Selecione um profissional ativo para agenda neste mesmo espaço.',
        ),
      );
    if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts)
      issues.push(
        issue(
          'waitlist_appointment_time',
          '/ends_at',
          'Informe início e fim válidos; o horário final deve ser posterior ao inicial.',
        ),
      );
    if (typeof payload.purpose !== 'string' || !payload.purpose.trim())
      issues.push(
        issue('waitlist_appointment_purpose', '/purpose', 'Informe a finalidade administrativa do agendamento.'),
      );
    if (payload.service_id !== undefined && (!service || service.state !== 'active'))
      issues.push(issue('waitlist_service_reference', '/service_id', 'Selecione um serviço ativo deste mesmo espaço.'));
    if (payload.insurance_provider_id !== undefined && (!provider || provider.state !== 'active'))
      issues.push(
        issue(
          'waitlist_provider_reference',
          '/insurance_provider_id',
          'Selecione um convênio ativo deste mesmo espaço.',
        ),
      );
  }
  if (scheduledRecord && typeof payload.appointment_id === 'string') {
    const appointment = await linked(context, payload.appointment_id, 'appointment');
    if (!appointment)
      issues.push(
        issue(
          'waitlist_appointment_link',
          '/appointment_id',
          'O agendamento relacionado não está disponível neste espaço.',
        ),
      );
  }
  return issues;
}

export async function validateAppointment(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [];
  const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
  const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
  if (!Number.isFinite(ends))
    issues.push(
      issue(
        'appointment_end_required',
        '/ends_at',
        'Informe um horário final ou configure uma duração padrão para este profissional.',
      ),
    );
  else if (!Number.isFinite(starts) || ends <= starts)
    issues.push(issue('appointment_time_order', '/ends_at', 'O horário final deve ser posterior ao inicial.'));
  const patient = await linked(context, payload.patient_id, 'patient');
  const professional = await linked(context, payload.professional_id, 'professional');
  const service =
    payload.service_id === undefined ? null : await linked(context, payload.service_id, 'service_catalog');
  const provider =
    payload.insurance_provider_id === undefined
      ? null
      : await linked(context, payload.insurance_provider_id, 'insurance_provider');
  if (!patient || patient.state !== 'active')
    issues.push(
      issue('appointment_patient_reference', '/patient_id', 'Selecione um cadastro ativo deste mesmo espaço.'),
    );
  if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false)
    issues.push(
      issue(
        'appointment_professional_reference',
        '/professional_id',
        'Selecione um profissional ativo para agenda neste mesmo espaço.',
      ),
    );
  if (payload.service_id !== undefined && (!service || service.state !== 'active'))
    issues.push(
      issue(
        'appointment_service_reference',
        '/service_id',
        'Selecione um procedimento/serviço ativo deste mesmo espaço.',
      ),
    );
  if (payload.insurance_provider_id !== undefined && (!provider || provider.state !== 'active'))
    issues.push(
      issue(
        'appointment_provider_reference',
        '/insurance_provider_id',
        'Selecione um convênio ativo deste mesmo espaço.',
      ),
    );
  issues.push(...(await agendaConflict(payload, context, 'appointment')));
  return issues;
}

export async function validateScheduleBlock(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [];
  const starts = typeof payload.starts_at === 'string' ? Date.parse(payload.starts_at) : NaN;
  const ends = typeof payload.ends_at === 'string' ? Date.parse(payload.ends_at) : NaN;
  if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts)
    issues.push(issue('schedule_block_time_order', '/ends_at', 'O horário final deve ser posterior ao inicial.'));
  const professional = await linked(context, payload.professional_id, 'professional');
  if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false)
    issues.push(
      issue(
        'schedule_block_professional_reference',
        '/professional_id',
        'Selecione um profissional ativo para agenda neste mesmo espaço.',
      ),
    );
  issues.push(...(await agendaConflict(payload, context, 'schedule_block')));
  return issues;
}

export async function validateEncounter(payload: Record<string, unknown>, context: RecordValidationContext) {
  const issues = [];
  const patient = await linked(context, payload.patient_id, 'patient');
  const professional = await linked(context, payload.professional_id, 'professional');
  const appointment =
    payload.appointment_id === undefined ? null : await linked(context, payload.appointment_id, 'appointment');
  if (!patient || patient.state !== 'active')
    issues.push(issue('encounter_patient_reference', '/patient_id', 'Selecione um cadastro ativo deste mesmo espaço.'));
  if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false)
    issues.push(
      issue(
        'encounter_professional_reference',
        '/professional_id',
        'Selecione um profissional ativo neste mesmo espaço.',
      ),
    );
  if (payload.appointment_id !== undefined && !appointment)
    issues.push(
      issue('encounter_appointment_reference', '/appointment_id', 'Selecione um agendamento disponível nesta unidade.'),
    );
  else if (
    appointment &&
    (appointment.payload.patient_id !== payload.patient_id ||
      appointment.payload.professional_id !== payload.professional_id)
  )
    issues.push(
      issue(
        'encounter_appointment_party_mismatch',
        '/appointment_id',
        'O agendamento precisa pertencer à mesma pessoa atendida e ao mesmo profissional.',
      ),
    );
  return issues;
}
