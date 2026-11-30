import assert from "node:assert/strict";
import test from "node:test";
import { encounterElapsedMs, formatEncounterElapsed } from "./encounter-timer";

const versions = [
  { revision: 2, state: "completed", created_at: "2026-11-22T10:05:00.000Z" },
  { revision: 1, state: "in_progress", created_at: "2026-11-22T10:00:00.000Z" },
];

test("active encounter duration advances from the persisted initial version", () => {
  assert.equal(encounterElapsedMs(versions, "in_progress", Date.parse("2026-11-22T10:03:12.000Z")), 192_000);
});

test("completed encounter duration freezes at the completion version", () => {
  assert.equal(encounterElapsedMs(versions, "completed", Date.parse("2026-11-22T11:00:00.000Z")), 300_000);
});

test("missing or inconsistent timestamps fail closed", () => {
  assert.equal(encounterElapsedMs([], "in_progress", Date.parse("2026-11-22T10:03:12.000Z")), null);
  assert.equal(encounterElapsedMs([versions[1]!], "completed"), null);
  assert.equal(encounterElapsedMs([{ ...versions[1]!, created_at: "invalid" }], "in_progress"), null);
});

test("duration formatting supports hours and never emits negative values", () => {
  assert.equal(formatEncounterElapsed(3_726_999), "01:02:06");
  assert.equal(formatEncounterElapsed(-1), "00:00:00");
});
