import assert from "node:assert/strict";
import test from "node:test";
import { editableRecordKindIds, writableRecordKindIds } from "./record-write-access";

test("explicit record-kind permissions limit editable forms", () => {
  assert.deepEqual(writableRecordKindIds({ write: true, writeKinds: ["patient", "appointment"] }, ["patient", "appointment", "encounter"]), ["patient", "appointment"]);
});

test("older hosts retain their broad write behavior when kind permissions are absent", () => {
  assert.deepEqual(writableRecordKindIds({ write: true }, ["patient", "appointment"]), ["patient", "appointment"]);
  assert.deepEqual(writableRecordKindIds({ write: false }, ["patient", "appointment"]), []);
});

test("a filtered record page offers creation only for a writable kind", () => {
  const access = { write: true, writeKinds: ["patient"] };
  assert.deepEqual(editableRecordKindIds(access, ["patient", "appointment"], "appointment", false), []);
  assert.deepEqual(editableRecordKindIds(access, ["patient", "appointment"], "patient", false), ["patient"]);
  assert.deepEqual(editableRecordKindIds(access, ["patient", "appointment"], "", false), ["patient"]);
});

test("self-service creation remains limited to its filtered record kind", () => {
  assert.deepEqual(editableRecordKindIds({ write: false }, ["submission"], "submission", true), ["submission"]);
  assert.deepEqual(editableRecordKindIds({ write: false }, ["submission"], "", true), []);
});
