export const groupFields = {
  patient: { field: 'patient_id', kind: 'patient' },
  insurance: { field: 'insurance_provider_id', kind: 'insurance_provider' },
  service: { field: 'service_id', kind: 'service_catalog' },
  professional: { field: 'professional_id', kind: 'professional' },
} as const;
export type GroupBy = keyof typeof groupFields;
export type ReportGroup = { label: string; count: number; subgroups?: Array<{ label: string; count: number }> };
export type ReportRecord = {
  id: string;
  workspace_id: string;
  kind: string;
  state: string;
  payload: Record<string, unknown>;
  title: string;
};
export const appointmentStates = ['scheduled', 'confirmed', 'waiting', 'completed', 'no_show', 'cancelled'] as const;

export function reportRanges(fail: (message: string, status?: number) => never) {
  function boundedInstantRange(from: unknown, through: unknown) {
    const parse = (value: unknown) => {
      if (typeof value !== 'string' || value.length > 40) return null;
      const timestamp = Date.parse(value);
      if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== value) return null;
      return timestamp;
    };
    const start = parse(from);
    const until = parse(through);
    if (
      start === null ||
      until === null ||
      until <= start ||
      until - start < 20 * 60 * 60 * 1000 ||
      until - start > 32 * 24 * 60 * 60 * 1000
    )
      return fail('Informe um intervalo local válido de até 31 dias.');
    return { start: new Date(start).toISOString(), until: new Date(until).toISOString() };
  }

  function reportPeriod(from: unknown, through: unknown, allPeriod: boolean) {
    const date = (value: unknown) => {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
      const parsed = Date.parse(`${value}T00:00:00.000Z`);
      return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value ? parsed : null;
    };
    const start = date(from);
    const lastDay = date(through);
    if (start === null || lastDay === null)
      return fail('Informe um período válido com início anterior ou igual ao fim.');
    if (lastDay < start) return fail('Informe um período válido com início anterior ou igual ao fim.');
    if (allPeriod && from !== '0001-01-01')
      return fail('O período Todos precisa usar o início de histórico permitido.');
    const until = lastDay + 24 * 60 * 60 * 1000;
    if (!allPeriod && until - start > 366 * 24 * 60 * 60 * 1000)
      fail('O relatório aceita períodos personalizados de até 366 dias.');
    return { start: new Date(start).toISOString(), until: new Date(until).toISOString() };
  }

  return { boundedInstantRange, reportPeriod };
}

export function ageAtDateOfBirth(value: unknown, asOf: Date) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return null;
  const [year, month, day] = value.split('-').map(Number);
  let age = asOf.getUTCFullYear() - year!;
  const monthNow = asOf.getUTCMonth() + 1;
  const dayNow = asOf.getUTCDate();
  if (monthNow < month! || (monthNow === month && dayNow < day!)) age -= 1;
  return age >= 0 && age <= 120 ? age : null;
}

export function ageBand(age: number) {
  const start = Math.floor(age / 10) * 10;
  return start >= 100 ? '100+' : `${start}–${start + 9}`;
}
