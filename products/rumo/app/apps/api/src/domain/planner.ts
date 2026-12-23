import type { PlannerFailure, ScheduledBlock } from '../ports/planner';
export function plannerValidation(fail: PlannerFailure) {
  const uuid = (value: unknown): string => {
    if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))
      fail('ID inválido.');
    return value as string;
  };
  const text = (value: unknown, label: string, max: number) => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(`${label} inválido.`);
    return (value as string).trim();
  };
  const date = (value: unknown) => {
    if (typeof value !== 'string' || !value.trim()) fail('Data inválida.');
    const result = new Date(value as string);
    if (!Number.isFinite(result.getTime())) fail('Data inválida.');
    return result;
  };

  return { uuid, text, date };
}
type FocusWindow = { start: string; end: string };

export function scheduleWindows(blocks: ScheduledBlock[], now = new Date()): FocusWindow[] {
  const windows: FocusWindow[] = [];
  const sorted = blocks
    .map((block) => ({ start: new Date(block.starts_at), end: new Date(block.ends_at) }))
    .filter((block) => Number.isFinite(block.start.getTime()) && Number.isFinite(block.end.getTime()))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  for (let day = 0; day < 7; day++) {
    const start = new Date(now);
    start.setDate(now.getDate() + day);
    start.setHours(9, 0, 0, 0);
    const end = new Date(start);
    end.setHours(18, 0, 0, 0);
    if (end <= now) continue;
    let cursor = new Date(Math.max(start.getTime(), now.getTime()));

    for (const { start: blockStart, end: blockEnd } of sorted) {
      if (blockStart >= end) break;
      if (blockEnd <= start) continue;
      if (blockStart > cursor)
        windows.push({
          start: cursor.toISOString(),
          end: new Date(Math.min(blockStart.getTime(), end.getTime())).toISOString(),
        });
      if (blockEnd > cursor) cursor = blockEnd;
    }
    if (cursor < end) windows.push({ start: cursor.toISOString(), end: end.toISOString() });
  }
  return windows.filter((window) => new Date(window.end).getTime() - new Date(window.start).getTime() >= 30 * 60_000);
}

export function parseSuggestions(output: string, ids: Set<string>, windows: FocusWindow[]) {
  const suggestions = [];
  const intervals = windows.map((w) => ({ start: new Date(w.start), end: new Date(w.end) }));
  for (const line of output
    .split(/\r?\n/)
    .map((item) => item.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter((item) => item.length > 0 && item.length <= 300)
    .slice(0, 30)) {
    const [cardId, start, duration, reason] = line.split('|').map((part) => part.trim());
    const minutes = Number(duration),
      starts = new Date(start),
      ends = new Date(starts.getTime() + minutes * 60_000);
    if (
      !ids.has(cardId) ||
      !Number.isFinite(starts.getTime()) ||
      !Number.isInteger(minutes) ||
      minutes < 15 ||
      minutes > 480 ||
      !intervals.some((window) => starts >= window.start && ends <= window.end)
    )
      continue;

    suggestions.push({ cardId, starts, ends, reason: reason || '' });
  }
  return suggestions;
}
