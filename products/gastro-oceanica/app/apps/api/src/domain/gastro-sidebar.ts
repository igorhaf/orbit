export type SidebarRecord = {
  id: string;
  workspace_id: string;
  title: string;
  state: string;
  created_at?: string;
  updated_at?: string;
  payload?: Record<string, unknown>;
};

const clinicTimezone = 'America/Recife';
const clinicDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: clinicTimezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function clinicDateParts(value: Date) {
  return Object.fromEntries(clinicDateFormatter.formatToParts(value).map((part) => [part.type, part.value]));
}

function clinicLocalMidnight(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const desired = Date.UTC(year!, month! - 1, day!);
  let instant = desired;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = clinicDateParts(new Date(instant));
    const represented = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    instant += desired - represented;
  }
  return new Date(instant);
}

function shiftClinicDate(date: string, days: number) {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year!, month! - 1, day! + days));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
}

export function validCpf(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!/^\d{11}$/.test(digits) || /^([0-9])\1{10}$/.test(digits)) return false;
  const checkDigit = (base: string, weight: number) => {
    const sum = [...base].reduce((total, digit, index) => total + Number(digit) * (weight - index), 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return (
    checkDigit(digits.slice(0, 9), 10) === Number(digits[9]) &&
    checkDigit(digits.slice(0, 10), 11) === Number(digits[10])
  );
}

export function clinicDay(now: Date) {
  const parts = clinicDateParts(now);
  const today = [parts.year, parts.month, parts.day].join('-');
  return { today, start: clinicLocalMidnight(today), end: clinicLocalMidnight(shiftClinicDate(today, 1)) };
}
export function patientTitle(record: SidebarRecord) {
  const name = record.payload?.display_name;
  return typeof name === 'string' && name.trim() ? name : record.title;
}
