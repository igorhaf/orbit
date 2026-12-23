import { nextFreeSlot, type BusyInterval } from '../domain/clinic-schedule';
import type { ClinicSchedulePort } from '../ports/clinic-schedule';
export async function suggestSlot(
  source: ClinicSchedulePort,
  fail: (message: string, status: number) => never,
  workspaceId: string,
  patientId: string,
  professionalId: string,
  serviceId: string,
  clock = () => new Date(),
) {
  if (!(await source.workspace(workspaceId))) fail('Workspace não encontrado ou arquivado.', 404);
  const patient = await source.patient(workspaceId, patientId);
  if (!patient) fail('Selecione uma pessoa atendida ativa deste mesmo espaço.', 422);

  const professionals = await source.professionals(workspaceId, professionalId);
  if (professionals.length !== 1 || professionals[0].payload.active_for_agenda === false)
    fail('Selecione um profissional ativo para agenda neste espaço.', 422);

  const schedules = await source.schedules(workspaceId, professionalId);
  if (schedules.length !== 1)
    fail('Configure uma única disponibilidade ativa para este profissional antes de sugerir horário.', 409);
  const schedule = schedules[0].payload;

  let duration = Number.isInteger(schedule.procedure_duration_minutes)
    ? Number(schedule.procedure_duration_minutes)
    : 0;
  const selectedService = serviceId;
  const service = selectedService ? await source.service(workspaceId, selectedService) : null;
  if (selectedService && !service) fail('Selecione um serviço ativo deste mesmo espaço.', 422);
  if (!(Number.isInteger(duration) && duration >= 1 && duration <= 1440) && service) {
    duration = Number(service?.payload.duration_minutes);
  }
  if (!(Number.isInteger(duration) && duration >= 1 && duration <= 1440))
    fail('Configure a duração do serviço ou a duração padrão da disponibilidade profissional.', 409);

  const now = clock();
  const until = new Date(Math.ceil(now.getTime() / 60000) * 60000 + 31 * 24 * 60 * 60_000);
  const invalidBusy = await source.invalidBusy(workspaceId, professionalId);
  if (invalidBusy) fail('Há um intervalo de agenda inválido; revise os registros antes de sugerir horário.', 409);

  const busyRows = await source.busy(workspaceId, professionalId, now, until);
  if (busyRows.length > 5000) fail('A agenda deste profissional excede o limite seguro para sugerir um horário.', 413);
  const busy: BusyInterval[] = [];
  for (const row of busyRows) {
    const start = Date.parse(row.starts_at);
    const end = Date.parse(row.ends_at);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      fail('Há um intervalo de agenda inválido; revise os registros antes de sugerir horário.', 409);
    busy.push({ start, end });
  }
  const slot = nextFreeSlot(schedule, duration, busy, now);
  if (!slot) fail('Nenhum horário foi encontrado nos próximos 31 dias conforme a disponibilidade configurada.', 404);
  return slot;
}
