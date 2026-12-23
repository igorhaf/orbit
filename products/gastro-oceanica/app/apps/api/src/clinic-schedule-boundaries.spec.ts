import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextFreeSlot } from './domain/clinic-schedule';
const schedule = {
  service_days: ['sunday'],
  time_zone: 'America/New_York',
  start_service: '00:00',
  end_service: '12:00',
};
test('unordered, overlapping and subminute blocks advance to a real minute across the spring offset change', () => {
  const start = Date.parse('2026-03-08T06:00Z');
  const busy = [
    { start: start + 1200000, end: start + 3600001 },
    { start, end: start + 1800000 },
  ];
  const prior = structuredClone(busy);
  assert.equal(nextFreeSlot(schedule, 30, busy, new Date(start))?.starts_at, '2026-03-08T07:01:00.000Z');
  assert.deepEqual(busy, prior);
});
test('a slot ending exactly at a block stays available in the repeated autumn hour', () => {
  const start = Date.parse('2026-11-01T05:45Z');
  assert.equal(
    nextFreeSlot(schedule, 30, [{ start: start + 1800000, end: start + 3600000 }], new Date(start))?.starts_at,
    new Date(start).toISOString(),
  );
});
test('invalid busy boundaries and a fully occupied horizon have no suggestion', () => {
  const start = Date.parse('2026-11-01T06:00Z');
  assert.equal(nextFreeSlot(schedule, 30, [{ start, end: NaN }], new Date(start)), null);
  const busy = Array.from({ length: 5000 }, (_, index) => ({
    start: start + index * 540000,
    end: start + (index + 1) * 540000,
  })).reverse();
  assert.equal(nextFreeSlot(schedule, 30, busy, new Date(start)), null);
});
