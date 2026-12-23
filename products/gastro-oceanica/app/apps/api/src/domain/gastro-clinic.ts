export const issue = (code: string, path: string, message: string) => ({
  severity: 'error' as const,
  code,
  path,
  message,
});
export const clinicalTemplateFieldTypes = [
  'text',
  'long_text',
  'number',
  'bmi_calculation',
  'boolean',
  'single_choice',
  'multiple_choice',
  'date',
  'table_lookup',
  'budget',
  'dpp_ig',
  'growth_curve',
  'optical_prescription',
  'odontogram',
] as const;
export const communicationTemplateTokens = {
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
    for (const token of tokens)
      if (!Object.hasOwn(communicationTemplateTokens, token))
        issues.push(
          issue(
            'communication_placeholder_unknown',
            `/${field}`,
            `O marcador ${token} não está disponível na prévia demonstrativa.`,
          ),
        );
  }
  return issues;
}

export function validateCommunicationSettingDraft(payload: Record<string, unknown>) {
  const issues: Array<{ severity: 'error'; code: string; path: string; message: string }> = [];
  if (payload.channel === 'birthday_email') {
    if (typeof payload.subject !== 'string' || !payload.subject.trim())
      issues.push(
        issue('communication_draft_subject_required', '/subject', 'Informe o assunto do rascunho de aniversário.'),
      );
    if (typeof payload.content !== 'string' || !payload.content.trim())
      issues.push(
        issue('communication_draft_content_required', '/content', 'Informe o conteúdo do rascunho de aniversário.'),
      );
  }
  for (const field of ['custom_msg', 'custom_email', 'subject', 'content']) {
    if (typeof payload[field] !== 'string') continue;
    const tokens = String(payload[field]).match(/#[a-z_]+#/gi) || [];
    for (const token of tokens)
      if (!Object.hasOwn(communicationTemplateTokens, token))
        issues.push(
          issue(
            'communication_draft_placeholder_unknown',
            `/${field}`,
            `O marcador ${token} não está disponível na prévia demonstrativa.`,
          ),
        );
  }
  return issues;
}

export function overlaps(first: Record<string, unknown>, second: Record<string, unknown>) {
  const firstStart = typeof first.starts_at === 'string' ? Date.parse(first.starts_at) : NaN;
  const firstEnd = typeof first.ends_at === 'string' ? Date.parse(first.ends_at) : NaN;
  const secondStart = typeof second.starts_at === 'string' ? Date.parse(second.starts_at) : NaN;
  const secondEnd = typeof second.ends_at === 'string' ? Date.parse(second.ends_at) : NaN;
  return (
    Number.isFinite(firstStart) &&
    Number.isFinite(firstEnd) &&
    firstEnd > firstStart &&
    Number.isFinite(secondStart) &&
    Number.isFinite(secondEnd) &&
    secondEnd > secondStart &&
    firstStart < secondEnd &&
    firstEnd > secondStart
  );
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
  if (serviceDays.length === 0 || serviceDays.some((day) => !weekdays.includes(String(day))))
    issues.push(
      issue('professional_schedule_days_required', '/service_days', 'Selecione ao menos um dia de atendimento válido.'),
    );
  if (
    !['America/Noronha', 'America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco'].includes(
      String(payload.time_zone || ''),
    )
  )
    issues.push(
      issue('professional_schedule_timezone_invalid', '/time_zone', 'Selecione um fuso horário brasileiro válido.'),
    );
  const validateInterval = (startField: string, endField: string, label: string, required: boolean) => {
    const start = payload[startField];
    const end = payload[endField];
    if (required && (start === undefined || start === '' || end === undefined || end === '')) {
      issues.push(
        issue('professional_schedule_interval_required', `/${startField}`, `Informe início e fim de ${label}.`),
      );
      return;
    }
    if (start === undefined && end === undefined) return;
    const startMinutes = parseClockTime(start);
    const endMinutes = parseClockTime(end);
    if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes)
      issues.push(
        issue(
          'professional_schedule_interval_invalid',
          `/${startField}`,
          `Informe horários válidos, com início anterior ao fim de ${label}.`,
        ),
      );
  };

  validateInterval('start_service', 'end_service', 'atendimento', true);
  const hasLunch = payload.has_lunch === true;
  validateInterval('lunch_start', 'lunch_end', 'intervalo', hasLunch);
  if (!hasLunch && (payload.lunch_start !== undefined || payload.lunch_end !== undefined))
    issues.push(
      issue(
        'professional_schedule_lunch_disabled',
        '/has_lunch',
        'Remova os horários do intervalo ou marque que há intervalo.',
      ),
    );

  const start = parseClockTime(payload.start_service);
  const end = parseClockTime(payload.end_service);
  const lunchStart = parseClockTime(payload.lunch_start);
  const lunchEnd = parseClockTime(payload.lunch_end);
  if (
    hasLunch &&
    start !== null &&
    end !== null &&
    lunchStart !== null &&
    lunchEnd !== null &&
    (lunchStart < start || lunchEnd > end)
  )
    issues.push(
      issue(
        'professional_schedule_lunch_outside_service',
        '/lunch_start',
        'O intervalo precisa ficar dentro do horário de atendimento configurado.',
      ),
    );
  return issues;
}

export function validateClinicalTemplate(payload: Record<string, unknown>) {
  const issues: Array<{ severity: 'error'; code: string; path: string; message: string }> = [];
  const sections = Array.isArray(payload.sections) ? (payload.sections as Array<Record<string, unknown>>) : [];
  const sectionIds = new Set<string>();
  const fieldIds = new Set<string>();
  for (const [sectionIndex, section] of sections.entries()) {
    const sectionId = String(section.id || '');
    if (sectionIds.has(sectionId))
      issues.push(
        issue(
          'clinical_template_section_duplicate',
          `/sections/${sectionIndex}/id`,
          'Cada seção precisa ter um identificador único.',
        ),
      );
    sectionIds.add(sectionId);
    const fields = Array.isArray(section.fields) ? (section.fields as Array<Record<string, unknown>>) : [];
    for (const [fieldIndex, field] of fields.entries()) {
      const path = `/sections/${sectionIndex}/fields/${fieldIndex}`;
      const fieldId = String(field.id || '');
      if (fieldIds.has(fieldId))
        issues.push(
          issue(
            'clinical_template_field_duplicate',
            `${path}/id`,
            'Cada campo precisa ter um identificador único no modelo.',
          ),
        );
      fieldIds.add(fieldId);
      const type = field.type;
      if (type !== 'number' && (field.unit !== undefined || field.decimal_places !== undefined))
        issues.push(
          issue(
            'clinical_template_numeric_options',
            path,
            'Unidade e casas decimais só podem ser definidas para campos numéricos.',
          ),
        );
      if (type === 'single_choice' || type === 'multiple_choice') {
        const options = Array.isArray(field.options)
          ? field.options.filter((value): value is string => typeof value === 'string').map((value) => value.trim())
          : [];
        const normalized = options.map((value) => value.normalize('NFKC').toLocaleLowerCase('pt-BR'));
        const minimum = type === 'multiple_choice' ? 2 : 1;
        if (options.length < minimum || options.some((value) => !value) || new Set(normalized).size !== options.length)
          issues.push(
            issue(
              'clinical_template_choices',
              `${path}/options`,
              type === 'multiple_choice'
                ? 'Múltipla escolha precisa ter ao menos duas alternativas preenchidas e sem duplicatas.'
                : 'Escolha de lista precisa ter alternativas preenchidas e sem duplicatas.',
            ),
          );
      } else if (field.options !== undefined) {
        issues.push(
          issue(
            'clinical_template_options_type',
            `${path}/options`,
            'Alternativas só podem ser definidas para campos de escolha.',
          ),
        );
      }
      if (type !== 'table_lookup' && field.source_label !== undefined)
        issues.push(
          issue(
            'clinical_template_source_type',
            `${path}/source_label`,
            'Tabela de referência só pode ser configurada no campo de busca em tabelas.',
          ),
        );
      if (type !== 'budget' && field.price_table_label !== undefined)
        issues.push(
          issue(
            'clinical_template_price_type',
            `${path}/price_table_label`,
            'Tabela de preço só pode ser configurada no campo de orçamento.',
          ),
        );
    }
  }
  return issues;
}

export function validateAppointmentWindow(scheduleData: Record<string, unknown>, starts: number, ends: number) {
  if (validateProfessionalSchedule(scheduleData).length)
    return [
      issue(
        'professional_schedule_invalid',
        '/professional_id',
        'A disponibilidade configurada está inválida; revise-a antes de agendar.',
      ),
    ];
  const startDate = new Date(starts);
  const endDate = new Date(ends);
  const timeZone = String(scheduleData.time_zone || '');
  let startParts: Record<string, string>;
  let endParts: Record<string, string>;
  try {
    const formatter = new Intl.DateTimeFormat('en', {
      timeZone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    const localParts = (date: Date) =>
      Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
    startParts = localParts(startDate);
    endParts = localParts(endDate);
  } catch {
    return [
      issue(
        'professional_schedule_timezone_invalid',
        '/professional_id',
        'O fuso horário da disponibilidade não é válido.',
      ),
    ];
  }
  const weekdays: Record<string, string> = {
    Mon: 'monday',
    Tue: 'tuesday',
    Wed: 'wednesday',
    Thu: 'thursday',
    Fri: 'friday',
    Sat: 'saturday',
    Sun: 'sunday',
  };
  const toMinutes = (parts: Record<string, string>) =>
    Number(parts.hour) * 60 + Number(parts.minute) + Number(parts.second || 0) / 60;
  const serviceDays = Array.isArray(scheduleData.service_days) ? scheduleData.service_days : [];
  const serviceStart = parseClockTime(scheduleData.start_service);
  const serviceEnd = parseClockTime(scheduleData.end_service);
  const appointmentStart = toMinutes(startParts);
  const appointmentEnd = toMinutes(endParts);
  const sameLocalDay =
    startParts.year === endParts.year && startParts.month === endParts.month && startParts.day === endParts.day;
  if (
    !sameLocalDay ||
    !serviceDays.includes(weekdays[startParts.weekday]) ||
    serviceStart === null ||
    serviceEnd === null ||
    appointmentStart < serviceStart ||
    appointmentEnd > serviceEnd
  )
    return [
      issue(
        'appointment_outside_professional_schedule',
        '/starts_at',
        'O horário está fora dos dias ou da jornada configurada para este profissional.',
      ),
    ];
  if (scheduleData.has_lunch === true) {
    const lunchStart = parseClockTime(scheduleData.lunch_start);
    const lunchEnd = parseClockTime(scheduleData.lunch_end);
    if (lunchStart === null || lunchEnd === null)
      return [
        issue(
          'professional_schedule_invalid',
          '/professional_id',
          'O intervalo configurado está inválido; revise-o antes de agendar.',
        ),
      ];
    if (appointmentStart < lunchEnd && appointmentEnd > lunchStart)
      return [
        issue(
          'appointment_overlaps_professional_lunch',
          '/starts_at',
          'O horário coincide com o intervalo configurado para este profissional.',
        ),
      ];
  }
  return [];
}
export function createWaitlistAppointment(from: string, to: string, payload: Record<string, unknown>) {
  if (from !== 'waiting' || to !== 'scheduled') return [];
  return [
    {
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
    },
  ];
}
