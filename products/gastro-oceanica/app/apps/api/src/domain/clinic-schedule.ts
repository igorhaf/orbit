const dayNames: Record<string, string> = {
  Mon: 'monday',
  Tue: 'tuesday',
  Wed: 'wednesday',
  Thu: 'thursday',
  Fri: 'friday',
  Sat: 'saturday',
  Sun: 'sunday',
};

export type Schedule = {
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
export type BusyInterval = { start: number; end: number };

function clockMinutes(value: unknown) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

/** Finds an actual UTC minute inside the configured local schedule. It never reserves the slot. */
export function nextFreeSlot(
  schedule: Schedule,
  duration: number,
  busy: BusyInterval[],
  after = new Date(),
  horizonDays = 31,
) {
  if (
    !Array.isArray(schedule.service_days) ||
    !schedule.service_days.length ||
    !schedule.service_days.every((day) => typeof day === 'string' && Object.values(dayNames).includes(day))
  )
    return null;
  if (typeof schedule.time_zone !== 'string') return null;
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: schedule.time_zone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    return null;
  }
  const start = clockMinutes(schedule.start_service);
  const end = clockMinutes(schedule.end_service);
  if (start === null || end === null || end <= start || !Number.isInteger(duration) || duration < 1 || duration > 1440)
    return null;
  if (schedule.has_lunch !== undefined && typeof schedule.has_lunch !== 'boolean') return null;
  const lunchStart = schedule.has_lunch === true ? clockMinutes(schedule.lunch_start) : null;
  const lunchEnd = schedule.has_lunch === true ? clockMinutes(schedule.lunch_end) : null;
  if (schedule.has_lunch === true && (lunchStart === null || lunchEnd === null || lunchStart >= lunchEnd)) return null;
  if (
    schedule.has_lunch !== true &&
    ((schedule.lunch_start !== undefined && schedule.lunch_start !== '') ||
      (schedule.lunch_end !== undefined && schedule.lunch_end !== ''))
  )
    return null;

  if (!Number.isFinite(horizonDays) || !Number.isFinite(after.getTime())) return null;
  // Traverse a private sorted copy. Every later start before a conflicting
  // interval ends also conflicts, even across a time-zone offset change.
  if (busy.some((row) => !Number.isFinite(row.start) || !Number.isFinite(row.end) || row.end <= row.start)) return null;
  const ordered = busy.slice().sort((a, b) => a.start - b.start);
  let cursor = 0;
  const earliest = Math.ceil(after.getTime() / 60_000) * 60_000;
  const until = earliest + horizonDays * 24 * 60 * 60_000;
  for (let candidate = earliest; candidate + duration * 60_000 <= until; candidate += 60_000) {
    while (cursor < ordered.length && ordered[cursor].end <= candidate) cursor++;
    const conflict = ordered[cursor];
    if (conflict && conflict.start < candidate + duration * 60_000) {
      candidate = Math.ceil(conflict.end / 60_000) * 60_000 - 60_000;
      continue;
    }
    const parts = formatter.formatToParts(new Date(candidate));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const weekday = dayNames[values.weekday];
    const minuteOfDay = Number(values.hour) * 60 + Number(values.minute);
    const candidateEnd = candidate + duration * 60_000;
    if (!weekday || !schedule.service_days.includes(weekday) || minuteOfDay < start || minuteOfDay + duration > end)
      continue;
    if (lunchStart !== null && lunchEnd !== null && minuteOfDay < lunchEnd && minuteOfDay + duration > lunchStart)
      continue;
    return {
      starts_at: new Date(candidate).toISOString(),
      ends_at: new Date(candidateEnd).toISOString(),
      duration_minutes: duration,
    };
  }
  return null;
}
