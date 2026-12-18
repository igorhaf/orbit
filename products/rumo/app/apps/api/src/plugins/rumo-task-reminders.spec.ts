import assert from "node:assert/strict";
import { test } from "node:test";
import { dispatchDueRumoTaskReminders } from "./rumo-task-reminders";

test("Rumo Tasks reminder sweep is inert when Cards or Tasks is disabled", async () => {
  const calls: string[] = [];
  const db = { async query(sql: string) { calls.push(sql); return []; } };
  assert.equal(await dispatchDueRumoTaskReminders(db, false), 0);
  assert.deepEqual(calls, []);
});

test("Rumo Tasks reminder sweep uses due windows, opt-out, stale cleanup and idempotent notification keys", async () => {
  const calls: Array<{ sql: string; args?: unknown[] }> = [];
  const db = { async query(sql: string, args?: unknown[]) { calls.push({ sql, args }); return sql.includes("INSERT INTO notifications") ? [{ id: "n1" }] : []; } };
  const now = new Date("2026-12-16T12:00:00.000Z");
  assert.equal(await dispatchDueRumoTaskReminders(db, true, now), 1);
  assert.equal(calls.length, 2);
  assert.match(calls[0].sql, /DELETE FROM notifications/);
  assert.match(calls[0].sql, /layout\.card_type_id='rumo-task'/);
  assert.match(calls[1].sql, /authorized_board_members/);
  assert.match(calls[1].sql, /c\.due_date<=\$1\+c\.reminder_minutes\*interval '1 minute'/);
  assert.match(calls[1].sql, /COALESCE\(u\.preferences->'notifications','true'::jsonb\) <> 'false'::jsonb/);
  assert.match(calls[1].sql, /ON CONFLICT DO NOTHING RETURNING id/);
  assert.deepEqual(calls[1].args, [now], "the same injected clock drives due-window and overdue classification");
});
