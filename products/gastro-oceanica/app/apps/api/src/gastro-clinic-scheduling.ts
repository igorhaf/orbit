import { Controller, Get, HttpException, Inject, Injectable, Param, Query, Req } from '@nestjs/common';
import type { AccessRequest } from './access/access';
import { AccessService, id } from './access/access';
import { Db } from './db';
import { PluginRegistry } from './execution/registries';

const fail = (message: string, status = 400): never => { throw new HttpException(message, status); };
const busyStates = ['scheduled', 'confirmed', 'waiting'];
const dayNames: Record<string, string> = {
  Mon: 'monday', Tue: 'tuesday', Wed: 'wednesday', Thu: 'thursday',
  Fri: 'friday', Sat: 'saturday', Sun: 'sunday',
};

type Schedule = {
  service_days?: unknown;
  time_zone?: unknown;
  default_procedure_id?: unknown;
  start_service?: unknown;
  end_service?: unknown;
  has_lunch?: unknown;
  lunch_start?: unknown;
  lunch_end?: unknown;
  procedure_duration_minutes?: unknown;
};
type BusyInterval = { start: number; end: number };

function clockMinutes(value: unknown) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

/** Finds an actual UTC minute inside the configured local schedule. It never reserves the slot. */
export function nextFreeSlot(schedule: Schedule, duration: number, busy: BusyInterval[], after = new Date(), horizonDays = 31) {
  if (!Array.isArray(schedule.service_days) || !schedule.service_days.length
    || !schedule.service_days.every(day => typeof day === 'string' && Object.values(dayNames).includes(day)))
    return null;
  if (typeof schedule.time_zone !== 'string') return null;
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone: schedule.time_zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch { return null; }
  const start = clockMinutes(schedule.start_service);
  const end = clockMinutes(schedule.end_service);
  if (start === null || end === null || end <= start || !Number.isInteger(duration) || duration < 1 || duration > 1440) return null;
  if (schedule.has_lunch !== undefined && typeof schedule.has_lunch !== 'boolean') return null;
  const lunchStart = schedule.has_lunch === true ? clockMinutes(schedule.lunch_start) : null;
  const lunchEnd = schedule.has_lunch === true ? clockMinutes(schedule.lunch_end) : null;
  if (schedule.has_lunch === true && (lunchStart === null || lunchEnd === null || lunchStart >= lunchEnd)) return null;
  if (schedule.has_lunch !== true && (schedule.lunch_start !== undefined && schedule.lunch_start !== ''
    || schedule.lunch_end !== undefined && schedule.lunch_end !== '')) return null;

  const earliest = Math.ceil(after.getTime() / 60_000) * 60_000;
  const until = earliest + horizonDays * 24 * 60 * 60_000;
  for (let candidate = earliest; candidate + duration * 60_000 <= until; candidate += 60_000) {
    const parts = formatter.formatToParts(new Date(candidate));
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const weekday = dayNames[values.weekday];
    const minuteOfDay = Number(values.hour) * 60 + Number(values.minute);
    const candidateEnd = candidate + duration * 60_000;
    if (!weekday || !schedule.service_days.includes(weekday) || minuteOfDay < start || minuteOfDay + duration > end) continue;
    if (lunchStart !== null && lunchEnd !== null && minuteOfDay < lunchEnd && minuteOfDay + duration > lunchStart) continue;
    if (busy.some(interval => candidate < interval.end && candidateEnd > interval.start)) continue;
    return { starts_at: new Date(candidate).toISOString(), ends_at: new Date(candidateEnd).toISOString(), duration_minutes: duration };
  }
  return null;
}

@Injectable()
export class GastroClinicSchedulingService {
  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(PluginRegistry) private readonly plugins: PluginRegistry,
  ) {}

  async nextFreeSlot(workspaceId: string, user: string, patientId: string, professionalId: string, serviceId: string) {
    id(workspaceId);
    id(patientId);
    id(professionalId);
    id(serviceId);
    if (!this.plugins.isEnabled('gastro-clinic')) fail('O plugin da agenda está desativado.', 409);
    await this.access.require(user, 'plugin.gastro-clinic.appointment.write', 'workspace', workspaceId);
    if (!await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL', [workspaceId])) fail('Workspace não encontrado ou arquivado.', 404);
    const patient = await this.db.one<{ id: string }>(`
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient' AND state='active' AND id=$2 LIMIT 1`, [workspaceId, patientId]);
    if (!patient) fail('Selecione uma pessoa atendida ativa deste mesmo espaço.', 422);

    const professionals = await this.db.query<{ id: string; payload: Record<string, unknown> }>(`
      SELECT id,payload FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='professional' AND state='active' AND id=$2 LIMIT 2`, [workspaceId, professionalId]);
    if (professionals.length !== 1 || professionals[0].payload.active_for_agenda === false) fail('Selecione um profissional ativo para agenda neste espaço.', 422);

    const schedules = await this.db.query<{ payload: Schedule }>(`
      SELECT payload FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='professional_schedule' AND state='active'
        AND payload->>'professional_id'=$2 LIMIT 2`, [workspaceId, professionalId]);
    if (schedules.length !== 1) fail('Configure uma única disponibilidade ativa para este profissional antes de sugerir horário.', 409);
    const schedule = schedules[0].payload;

    let duration = Number.isInteger(schedule.procedure_duration_minutes) ? Number(schedule.procedure_duration_minutes) : 0;
    const selectedService = serviceId;
    const service = selectedService ? await this.db.one<{ payload: Record<string, unknown> }>(`
        SELECT payload FROM extension_records
        WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='service_catalog' AND state='active' AND id=$2 LIMIT 1`, [workspaceId, selectedService]) : null;
    if (selectedService && !service) fail('Selecione um serviço ativo deste mesmo espaço.', 422);
    if (!(Number.isInteger(duration) && duration >= 1 && duration <= 1440) && service) {
      duration = Number(service?.payload.duration_minutes);
    }
    if (!(Number.isInteger(duration) && duration >= 1 && duration <= 1440)) fail('Configure a duração do serviço ou a duração padrão da disponibilidade profissional.', 409);

    const now = new Date();
    const until = new Date(now.getTime() + 31 * 24 * 60 * 60_000);
    const invalidBusy = await this.db.one<{ id: string }>(`
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='appointment' AND state=ANY($2::text[])
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone')
          AND pg_input_is_valid(payload->>'ends_at','timestamp with time zone')
          THEN (payload->>'ends_at')::timestamptz <= (payload->>'starts_at')::timestamptz ELSE true END
      UNION ALL
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='schedule_block' AND state='active'
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone')
          AND pg_input_is_valid(payload->>'ends_at','timestamp with time zone')
          THEN (payload->>'ends_at')::timestamptz <= (payload->>'starts_at')::timestamptz ELSE true END
      LIMIT 1`, [workspaceId, busyStates, professionalId]);
    if (invalidBusy) fail('Há um intervalo de agenda inválido; revise os registros antes de sugerir horário.', 409);

    const busyRows = await this.db.query<{ starts_at: string; ends_at: string }>(`
      SELECT payload->>'starts_at' AS starts_at,payload->>'ends_at' AS ends_at
      FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='appointment' AND state=ANY($2::text[])
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'ends_at','timestamp with time zone') THEN (payload->>'ends_at')::timestamptz > $4::timestamptz ELSE false END
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone') THEN (payload->>'starts_at')::timestamptz < $5::timestamptz ELSE false END
      UNION ALL
      SELECT payload->>'starts_at' AS starts_at,payload->>'ends_at' AS ends_at
      FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='schedule_block' AND state='active'
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'ends_at','timestamp with time zone') THEN (payload->>'ends_at')::timestamptz > $4::timestamptz ELSE false END
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone') THEN (payload->>'starts_at')::timestamptz < $5::timestamptz ELSE false END
      LIMIT 5001`, [workspaceId, busyStates, professionalId, now.toISOString(), until.toISOString()]);
    if (busyRows.length > 5000) fail('A agenda deste profissional excede o limite seguro para sugerir um horário.', 413);
    const busy: BusyInterval[] = [];
    for (const row of busyRows) {
      const start = Date.parse(row.starts_at);
      const end = Date.parse(row.ends_at);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) fail('Há um intervalo de agenda inválido; revise os registros antes de sugerir horário.', 409);
      busy.push({ start, end });
    }
    const slot = nextFreeSlot(schedule, duration, busy, now);
    if (!slot) fail('Nenhum horário foi encontrado nos próximos 31 dias conforme a disponibilidade configurada.', 404);
    return slot;
  }
}

@Controller('gastro-clinic')
export class GastroClinicSchedulingController {
  constructor(@Inject(GastroClinicSchedulingService) private readonly scheduling: GastroClinicSchedulingService) {}
  @Get('workspaces/:workspace/next-free-slot') nextFreeSlot(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('patient_id') patientId: string,
    @Query('professional_id') professionalId: string,
    @Query('service_id') serviceId: string,
  ) {
    if (!patientId || !professionalId || !serviceId) fail('Selecione uma pessoa atendida, um profissional e um procedimento/serviço antes de sugerir horário.');
    return this.scheduling.nextFreeSlot(workspace, String(req.orbitUser), patientId, professionalId, serviceId);
  }
}
