import {
  groupFields,
  appointmentStates,
  reportRanges,
  ageAtDateOfBirth,
  ageBand,
  type ReportRecord,
  type GroupBy,
  type ReportGroup,
} from '../domain/gastro-reports';
import type { ReportStore, ReportAccess } from '../ports/gastro-reports';
export class ReportUseCases {
  private readonly ranges: ReturnType<typeof reportRanges>;
  constructor(
    private readonly store: ReportStore,
    private readonly access: ReportAccess,
  ) {
    this.ranges = reportRanges(access.fail);
  }
  completedAppointments(
    workspaceId: string,
    user: string,
    from: unknown,
    through: unknown,
    groupBy: unknown,
    subgroupBy?: unknown,
    periodMode?: unknown,
  ) {
    return this.aggregateAppointments(
      workspaceId,
      user,
      from,
      through,
      groupBy,
      subgroupBy,
      periodMode,
      'completed',
      'completed',
    );
  }

  patientAbsences(workspaceId: string, user: string, from: unknown, through: unknown, periodMode?: unknown) {
    return this.aggregateAppointments(
      workspaceId,
      user,
      from,
      through,
      'patient',
      undefined,
      periodMode,
      'no_show',
      'patient_absences',
    );
  }

  async birthdays(workspaceId: string, user: string, day: unknown) {
    this.access.id(workspaceId);
    if (!this.access.enabled()) this.access.fail('O plugin de relatórios ou uma dependência está desativado.', 409);
    const dayValue =
      typeof day === 'string' ? day : this.access.fail('Informe uma data válida para consultar os aniversariantes.');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dayValue) ||
      !Number.isFinite(Date.parse(`${dayValue}T00:00:00.000Z`)) ||
      new Date(`${dayValue}T00:00:00.000Z`).toISOString().slice(0, 10) !== dayValue
    )
      this.access.fail('Informe uma data válida para consultar os aniversariantes.');
    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    await this.access.require(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId);
    if (!(await this.store.active(workspaceId))) this.access.fail('Workspace não encontrado ou arquivado.', 404);

    // DOB is encrypted in the shared record store, so candidate records must be
    // opened through ExtensionRecords, which reauthorizes each record read.
    const maximumPatients = 5_000;
    const candidates = await this.store.patients(workspaceId, maximumPatients);
    if (candidates.length > maximumPatients)
      this.access.fail(
        'A consulta de aniversariantes excede 5.000 cadastros; refine o workspace antes de consultar.',
        413,
      );

    const [, month, date] = dayValue.split('-');
    const birthdays: Array<{ name: string; day: string }> = [];
    for (let offset = 0; offset < candidates.length; offset += 20) {
      const batch = await Promise.all(
        candidates.slice(offset, offset + 20).map(async (candidate) => {
          const patient = await this.readReferenceRecord(candidate.id, 'patient', workspaceId, user);
          if (!patient || patient.state !== 'active') return null;
          const birthDate =
            typeof patient.payload.birth_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(patient.payload.birth_date)
              ? patient.payload.birth_date
              : null;
          if (
            !birthDate ||
            !Number.isFinite(Date.parse(`${birthDate}T00:00:00.000Z`)) ||
            new Date(`${birthDate}T00:00:00.000Z`).toISOString().slice(0, 10) !== birthDate ||
            birthDate.slice(5) !== `${month}-${date}`
          )
            return null;
          return {
            name:
              typeof patient.payload.display_name === 'string' && patient.payload.display_name.trim()
                ? patient.payload.display_name.trim().slice(0, 120)
                : 'Pessoa atendida',
            day: birthDate.slice(5),
          };
        }),
      );
      birthdays.push(...batch.filter((item): item is NonNullable<typeof item> => item !== null));
    }
    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    await this.access.require(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId);
    birthdays.sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'));
    return { day, total: birthdays.length, birthdays, generated_at: new Date().toISOString() };
  }

  async patientsByIndication(workspaceId: string, user: string, from: unknown, through: unknown) {
    this.access.id(workspaceId);
    if (!this.access.enabled()) this.access.fail('O plugin de relatórios ou uma dependência está desativado.', 409);
    const period = this.ranges.reportPeriod(from, through, false);
    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    await this.access.require(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId);
    if (!(await this.store.active(workspaceId))) this.access.fail('Workspace não encontrado ou arquivado.', 404);

    const maximumPatients = 500;
    const candidates = await this.store.indicated(workspaceId, period, maximumPatients);
    if (candidates.length > maximumPatients)
      this.access.fail('O relatório excede 500 cadastros; escolha um período menor.', 413);

    const rows: Array<{
      registered_on: string;
      name: string;
      birth_date: string | null;
      indication: string;
      details: string | null;
      coverages: string[];
      recordId: string;
    }> = [];
    for (let offset = 0; offset < candidates.length; offset += 20) {
      const batch = await Promise.all(
        candidates.slice(offset, offset + 20).map(async (candidate) => {
          const record = await this.readReferenceRecord(candidate.id, 'patient', workspaceId, user);
          if (!record) return null;
          const indication = typeof record.payload.indication === 'string' ? record.payload.indication.trim() : '';
          if (!indication) return null;
          const birthDate =
            typeof record.payload.birth_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.payload.birth_date)
              ? record.payload.birth_date
              : null;
          return {
            recordId: candidate.id,
            registered_on: candidate.registered_on,
            name:
              typeof record.payload.display_name === 'string' && record.payload.display_name.trim()
                ? record.payload.display_name.trim()
                : 'Pessoa atendida',
            birth_date: birthDate,
            indication: indication.slice(0, 100),
            details:
              typeof record.payload.indication_observation === 'string'
                ? record.payload.indication_observation.slice(0, 300)
                : null,
            coverages: [] as string[],
          };
        }),
      );
      rows.push(...batch.filter((row): row is NonNullable<typeof row> => row !== null));
    }

    if (rows.length) {
      const patientIds = rows.map((row) => row.recordId);
      const coverageCandidates = await this.store.coverage(workspaceId, patientIds);
      if (coverageCandidates.length > 2_000)
        this.access.fail('Há vínculos de convênio demais para este relatório; reduza o período.', 413);
      const rowsByPatient = new Map(rows.map((row) => [row.recordId, row]));
      for (let offset = 0; offset < coverageCandidates.length; offset += 20) {
        const batch = await Promise.all(
          coverageCandidates.slice(offset, offset + 20).map(async (candidate) => {
            const patient = rowsByPatient.get(candidate.patient_id);
            if (!patient) return null;
            const coverage = await this.readReferenceRecord(candidate.id, 'patient_coverage', workspaceId, user);
            if (
              !coverage ||
              coverage.state !== 'active' ||
              coverage.payload.patient_id !== candidate.patient_id ||
              typeof coverage.payload.provider_id !== 'string'
            )
              return null;
            const provider = await this.readReferenceRecord(
              coverage.payload.provider_id,
              'insurance_provider',
              workspaceId,
              user,
            );
            if (!provider || provider.state !== 'active') return null;
            return { patient, label: provider.title };
          }),
        );
        for (const item of batch)
          if (item && !item.patient.coverages.includes(item.label)) item.patient.coverages.push(item.label);
      }
    }

    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    await this.access.require(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId);
    const resultRows = rows
      .sort(
        (left, right) =>
          right.registered_on.localeCompare(left.registered_on) || left.name.localeCompare(right.name, 'pt-BR'),
      )
      .map(({ registered_on, name, birth_date, indication, details, coverages }) => ({
        registered_on,
        name,
        birth_date,
        indication,
        details,
        coverages,
      }));
    return {
      report_type: 'patient_indications' as const,
      from: from as string,
      through: through as string,
      period_mode: 'range' as const,
      total: resultRows.length,
      rows: resultRows,
      criteria: {
        date_field: 'created_at',
        indication_field: 'indication',
        coverage_basis: 'current_active_links' as const,
      },
      generated_at: new Date().toISOString(),
    };
  }

  async agendaOverview(workspaceId: string, user: string, from: unknown, through: unknown, professionalId?: unknown) {
    this.access.id(workspaceId);
    if (!this.access.enabled()) this.access.fail('O plugin de relatórios ou uma dependência está desativado.', 409);
    const range = this.ranges.boundedInstantRange(from, through);
    const selectedProfessional =
      professionalId === undefined || professionalId === '' ? null : this.access.id(professionalId);
    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    if (!(await this.store.active(workspaceId))) this.access.fail('Workspace não encontrado ou arquivado.', 404);
    const canReadClinic = await this.access.has(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId);
    const ageAsOf = new Date();

    if (selectedProfessional) {
      const professional = await this.readReferenceRecord(selectedProfessional, 'professional', workspaceId, user);
      if (!professional || professional.state !== 'active' || professional.payload.active_for_agenda === false)
        this.access.fail('Profissional inexistente, inativo ou sem acesso neste workspace.', 404);
    }

    const maximumScanned = 5_000;
    const candidates = await this.store.agenda(workspaceId, range, selectedProfessional, maximumScanned);
    if (candidates.length > maximumScanned)
      this.access.fail('O painel excede 5.000 agendamentos; escolha outro dia ou profissional.', 413);

    const counts = Object.fromEntries(appointmentStates.map((state) => [state, 0])) as Record<
      (typeof appointmentStates)[number],
      number
    >;
    const patients = new Set<string>();
    const patientAges = new Map<string, number>();
    const serviceCounts = new Map<string, { label: string; count: number }>();
    const insuranceCounts = new Map<string, { label: string; count: number }>();
    const durations = new Map<number, number>();
    const referenceLabels = new Map<string, Promise<string | null>>();
    const referenceLabel = (recordId: unknown, kind: 'service_catalog' | 'insurance_provider') => {
      if (typeof recordId !== 'string' || !recordId) return Promise.resolve(null);
      const key = `${kind}:${recordId}`;
      let result = referenceLabels.get(key);
      if (!result) {
        result = this.readReferenceRecord(recordId, kind, workspaceId, user).then((record) => record?.title || null);
        referenceLabels.set(key, result);
      }
      return result;
    };
    const addDistribution = (target: Map<string, { label: string; count: number }>, key: string, label: string) => {
      const current = target.get(key) || { label, count: 0 };
      current.count += 1;
      target.set(key, current);
    };
    for (let offset = 0; offset < candidates.length; offset += 20) {
      const batch = await Promise.all(
        candidates.slice(offset, offset + 20).map(async (candidate) => {
          const appointment = await this.readAppointment(candidate.id, workspaceId, user);
          if (
            !appointment ||
            appointment.state !== candidate.state ||
            !appointmentStates.includes(appointment.state as (typeof appointmentStates)[number])
          )
            return null;
          const startsAt =
            typeof appointment.payload.starts_at === 'string' ? Date.parse(appointment.payload.starts_at) : NaN;
          if (!Number.isFinite(startsAt) || startsAt < Date.parse(range.start) || startsAt >= Date.parse(range.until))
            return null;
          if (selectedProfessional && appointment.payload.professional_id !== selectedProfessional) return null;
          const patientId = typeof appointment.payload.patient_id === 'string' ? appointment.payload.patient_id : null;
          const [patient, serviceLabel, insuranceLabel] = await Promise.all([
            patientId ? this.readReferenceRecord(patientId, 'patient', workspaceId, user) : null,
            referenceLabel(appointment.payload.service_id, 'service_catalog'),
            referenceLabel(appointment.payload.insurance_provider_id, 'insurance_provider'),
          ]);
          const start = Date.parse(appointment.payload.starts_at as string);
          const end = typeof appointment.payload.ends_at === 'string' ? Date.parse(appointment.payload.ends_at) : NaN;
          const duration = Number.isFinite(end) && end > start ? (end - start) / 60_000 : null;
          return {
            state: appointment.state as (typeof appointmentStates)[number],
            patientId: patient?.id ?? null,
            birthDate: canReadClinic ? patient?.payload.birth_date : null,
            service:
              serviceLabel === null
                ? null
                : {
                    key:
                      typeof appointment.payload.service_id === 'string' ? appointment.payload.service_id : 'missing',
                    label: serviceLabel,
                  },
            insurance:
              insuranceLabel === null
                ? null
                : {
                    key:
                      typeof appointment.payload.insurance_provider_id === 'string'
                        ? appointment.payload.insurance_provider_id
                        : 'missing',
                    label: insuranceLabel,
                  },
            duration,
          };
        }),
      );
      for (const item of batch) {
        if (!item) continue;
        counts[item.state] += 1;
        if (item.patientId) {
          patients.add(item.patientId);
          if (canReadClinic && !patientAges.has(item.patientId)) {
            const age = ageAtDateOfBirth(item.birthDate, ageAsOf);
            if (age !== null) patientAges.set(item.patientId, age);
          }
        }
        if (item.service) addDistribution(serviceCounts, item.service.key, item.service.label);
        else addDistribution(serviceCounts, 'unavailable', 'Não informado ou sem acesso');
        if (item.insurance) addDistribution(insuranceCounts, item.insurance.key, item.insurance.label);
        else addDistribution(insuranceCounts, 'unavailable', 'Não informado ou sem acesso');
        if (item.duration !== null) durations.set(item.duration, (durations.get(item.duration) || 0) + 1);
      }
    }

    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    const showAges =
      canReadClinic && (await this.access.has(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId));
    const ageBandCounts = new Map<string, number>();
    for (const age of patientAges.values()) {
      const band = ageBand(age);
      ageBandCounts.set(band, (ageBandCounts.get(band) || 0) + 1);
    }
    const ageBands = [...ageBandCounts.entries()]
      .filter(([, count]) => count >= 5)
      .sort((left, right) => Number.parseInt(left[0], 10) - Number.parseInt(right[0], 10))
      .map(([range, count]) => ({ range, count }));
    return {
      from: range.start,
      through: range.until,
      professional_id: selectedProfessional,
      patients: patients.size,
      total: appointmentStates.reduce((sum, state) => sum + counts[state], 0),
      counts: appointmentStates.map((state) => ({ state, count: counts[state] })),
      distributions: {
        services: [...serviceCounts.values()]
          .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, 'pt-BR'))
          .slice(0, 10),
        insurance_providers: [...insuranceCounts.values()]
          .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, 'pt-BR'))
          .slice(0, 10),
        duration_minutes: [...durations.entries()]
          .sort((left, right) => right[1] - left[1] || left[0] - right[0])
          .slice(0, 10)
          .map(([minutes, count]) => ({ minutes, count })),
        age_bands: showAges ? ageBands : null,
        suppressed_age_bands: showAges && ageBands.length < ageBandCounts.size,
        age_as_of_utc: showAges ? ageAsOf.toISOString().slice(0, 10) : null,
      },
      generated_at: new Date().toISOString(),
    };
  }

  async professionalOptions(workspaceId: string, user: string) {
    this.access.id(workspaceId);
    if (!this.access.enabled()) this.access.fail('O plugin de relatórios ou uma dependência está desativado.', 409);
    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    await this.access.require(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId);
    if (!(await this.store.active(workspaceId))) this.access.fail('Workspace não encontrado ou arquivado.', 404);
    const candidates = await this.store.professionals(workspaceId);
    if (candidates.length > 500)
      this.access.fail('Há mais de 500 profissionais; use a lista de profissionais para refinar o escopo.', 413);
    const options: Array<{ id: string; label: string }> = [];
    for (let offset = 0; offset < candidates.length; offset += 20) {
      const batch = await Promise.all(
        candidates.slice(offset, offset + 20).map(async (candidate) => {
          const record = await this.readReferenceRecord(candidate.id, 'professional', workspaceId, user);
          if (!record || record.state !== 'active' || record.payload.active_for_agenda === false) return null;
          return { id: record.id, label: record.title };
        }),
      );
      for (const item of batch) if (item) options.push(item);
    }
    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    await this.access.require(user, 'plugin.gastro-clinic.read', 'workspace', workspaceId);
    return options.sort((left, right) => left.label.localeCompare(right.label, 'pt-BR'));
  }

  private async aggregateAppointments(
    workspaceId: string,
    user: string,
    from: unknown,
    through: unknown,
    groupBy: unknown,
    subgroupBy: unknown,
    periodMode: unknown,
    appointmentState: 'completed' | 'no_show',
    reportType: 'completed' | 'patient_absences',
  ) {
    this.access.id(workspaceId);
    if (!this.access.enabled()) this.access.fail('O plugin de relatórios ou uma dependência está desativado.', 409);
    if (!Object.hasOwn(groupFields, String(groupBy))) this.access.fail('Agrupamento de relatório inválido.');
    const group = groupFields[groupBy as GroupBy];
    if (subgroupBy !== undefined && subgroupBy !== '' && !Object.hasOwn(groupFields, String(subgroupBy)))
      this.access.fail('Subagrupamento de relatório inválido.');
    const subgroupKey = subgroupBy === undefined || subgroupBy === '' ? null : (subgroupBy as GroupBy);
    if (subgroupKey === groupBy)
      this.access.fail('O agrupamento principal e o subagrupamento precisam ser diferentes.');
    const subgroup = subgroupKey ? groupFields[subgroupKey] : null;
    if (periodMode !== undefined && periodMode !== 'all' && periodMode !== 'range')
      this.access.fail('Tipo de período inválido.');
    const allPeriod = periodMode === 'all';
    const period = this.ranges.reportPeriod(from, through, allPeriod);
    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    if (!(await this.store.active(workspaceId))) this.access.fail('Workspace não encontrado ou arquivado.', 404);

    const maximumScanned = 5_000;
    const candidates = await this.store.appointments(workspaceId, period, appointmentState, maximumScanned);
    if (candidates.length > maximumScanned)
      this.access.fail('O relatório excede 5.000 atendimentos; selecione um período menor.', 413);

    const authorizedAppointments: ReportRecord[] = [];
    const authorizationBatchSize = 20;
    for (let offset = 0; offset < candidates.length; offset += authorizationBatchSize) {
      const batch = await Promise.all(
        candidates.slice(offset, offset + authorizationBatchSize).map(async (candidate) => {
          const record = await this.readAppointment(candidate.id, workspaceId, user);
          if (!record || record.state !== appointmentState) return null;
          const startsAt = typeof record.payload.starts_at === 'string' ? Date.parse(record.payload.starts_at) : NaN;
          const start = Date.parse(period.start);
          const until = Date.parse(period.until);
          return Number.isFinite(startsAt) && startsAt >= start && startsAt < until ? record : null;
        }),
      );
      authorizedAppointments.push(...batch.filter((record): record is ReportRecord => record !== null));
    }

    const labels = new Map<string, string | null>();
    const counts = new Map<
      string,
      { label: string; count: number; subgroups: Map<string, { label: string; count: number }> }
    >();
    const resolveBucket = async (appointment: ReportRecord, field: (typeof groupFields)[GroupBy]) => {
      const value = appointment.payload[field.field];
      if (typeof value !== 'string' || !value) return { key: `${field.kind}:missing`, label: 'Não informado' };
      const cacheKey = `${field.kind}:${value}`;
      if (!labels.has(cacheKey))
        labels.set(cacheKey, await this.readReferenceLabel(value, field.kind, workspaceId, user));
      const label = labels.get(cacheKey) ?? null;
      return label === null
        ? { key: `${field.kind}:unavailable`, label: 'Referência sem acesso' }
        : { key: cacheKey, label };
    };
    for (const appointment of authorizedAppointments) {
      const primary = await resolveBucket(appointment, group);
      const current = counts.get(primary.key) || { label: primary.label, count: 0, subgroups: new Map() };
      current.count += 1;
      if (subgroup) {
        const secondary = await resolveBucket(appointment, subgroup);
        const child = current.subgroups.get(secondary.key) || { label: secondary.label, count: 0 };
        child.count += 1;
        current.subgroups.set(secondary.key, child);
      }
      counts.set(primary.key, current);
    }

    await this.access.require(user, 'plugin.gastro-reports.read', 'workspace', workspaceId);
    const groups: ReportGroup[] = [...counts.values()]
      .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, 'pt-BR'))
      .map(({ label, count, subgroups }) => ({
        label,
        count,
        ...(subgroup
          ? {
              subgroups: [...subgroups.values()].sort(
                (left, right) => right.count - left.count || left.label.localeCompare(right.label, 'pt-BR'),
              ),
            }
          : {}),
      }));
    return {
      report_type: reportType,
      from: allPeriod ? null : (from as string),
      through: through as string,
      period_mode: allPeriod ? 'all' : 'range',
      group_by: groupBy as GroupBy,
      subgroup_by: subgroupKey,
      total: groups.reduce((sum, group) => sum + group.count, 0),
      groups,
      generated_at: new Date().toISOString(),
    };
  }

  private readAppointment(recordId: string, workspaceId: string, user: string) {
    return this.readReferenceRecord(recordId, 'appointment', workspaceId, user);
  }
  private async readReferenceRecord(
    recordId: string,
    kind: string,
    workspaceId: string,
    user: string,
  ): Promise<ReportRecord | null> {
    const record = await this.access.read(recordId, user);
    return record?.workspace_id === workspaceId && record.kind === kind ? record : null;
  }
  private async readReferenceLabel(recordId: string, kind: string, workspaceId: string, user: string) {
    const record = await this.readReferenceRecord(recordId, kind, workspaceId, user);
    return typeof record?.title === 'string' ? record.title : null;
  }
}
