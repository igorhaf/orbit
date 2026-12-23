import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSuggestions, scheduleWindows } from '../domain/planner';
import { PlannerApplication } from '../application/planner';
import type { PlannerStore, PlannerAccess } from '../ports/planner';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).toISOString();
test('planning windows merge busy periods, clip overnight blocks and exclude gaps under 30 minutes', () => {
  const blocks = [
    { starts_at: at(2, 14), ends_at: at(3, 10) },
    { starts_at: at(2, 10, 30), ends_at: at(2, 13, 45) },
    { starts_at: at(2, 10), ends_at: at(2, 11) },
    { starts_at: at(1, 20), ends_at: at(2, 9, 30) },
  ];
  const windows = scheduleWindows(blocks, new Date(at(2, 8)));
  assert.equal(windows.length, 7);
  assert.deepEqual(windows.slice(0, 2), [
    { start: at(2, 9, 30), end: at(2, 10) },
    { start: at(3, 10), end: at(3, 18) },
  ]);
  assert.equal(windows[6].end, at(8, 18));
});
test('a planning window cannot start before now and never includes an eighth day', () => {
  assert.equal(scheduleWindows([], new Date(at(2, 17, 25)))[0].start, at(2, 17, 25));
  assert.equal(scheduleWindows([], new Date(at(2, 17, 31))).length, 6);
});
test('AI proposals must reference known cards and fit a free interval', () => {
  const lines = [
    'a|' + at(2, 10) + '|15|ok',
    'b|' + at(2, 10) + '|15|unknown',
    'a|' + at(2, 10, 50) + '|15|late',
    'a|' + at(2, 10) + '|14|short',
    'a|bad|20|bad',
  ];
  const accepted = parseSuggestions(lines.join('\n'), new Set(['a']), [{ start: at(2, 10), end: at(2, 11) }]);
  assert.deepEqual(
    accepted.map((a) => a.reason),
    ['ok'],
  );
  assert.equal(
    parseSuggestions(Array(40).fill(lines[0]).join('\n'), new Set(['a']), [{ start: at(2, 10), end: at(2, 11) }])
      .length,
    30,
  );
});
test('daily planning remains optional and an individual failure does not stop subsequent users', async () => {
  let reads = 0,
    errors = 0;
  const store = {
    dailyUsers: async () => {
      reads++;
      return [{ user_id: 'first' }, { user_id: 'second' }];
    },
  } as PlannerStore;
  const visited: string[] = [];
  const ports = [
    store,
    {} as PlannerAccess,
    () => {
      throw new Error('invalid');
    },
    () => {
      errors++;
    },
  ] as const;
  await new PlannerApplication(...ports).prepareDailySchedules();
  assert.equal(reads, 0);
  const app = new PlannerApplication(...ports, { complete: async () => '' });
  app.aiSchedule = async (id) => {
    visited.push(id);
    if (id === 'first') throw new Error('test');
    return { mode: 'daily_schedule', output: '', suggestions: [] };
  };
  await app.prepareDailySchedules();
  assert.deepEqual(visited, ['first', 'second']);
  assert.equal(reads, 1);
  assert.equal(errors, 1);
});
