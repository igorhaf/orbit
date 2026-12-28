import test from "node:test";
import assert from "node:assert/strict";
import { fieldAccessPayload, fieldAccessState, schemaFieldGroups, type Schema } from "./SchemaFields";

test("schema field groups preserve every visible field once and keep skipped fields hidden", () => {
  const schema: Schema = {
    properties: { name: {}, email: {}, address: {}, notes: {}, hidden: {}, system_link: { "x-orbit-system-managed": true } },
    "x-orbit-field-groups": [
      { id: "personal", label: "Dados pessoais", fields: ["name", "email", "email", "unknown"] },
      { id: "complementary", label: "Complementares", fields: ["address"] },
    ],
  };
  const groups = schemaFieldGroups(schema, ["hidden"]);
  assert.deepEqual(groups.map(({ id, fields }) => ({ id, fields })), [
    { id: "personal", fields: ["name", "email"] },
    { id: "complementary", fields: ["address"] },
    { id: "other", fields: ["notes"] },
  ]);
  const flattened = groups.flatMap((group) => group.fields);
  assert.equal(new Set(flattened).size, flattened.length);
  assert.ok(!flattened.includes("hidden"));
  assert.ok(!flattened.includes("system_link"));
});

test("schemas without grouping retain their ordinary field order", () => {
  assert.deepEqual(schemaFieldGroups({ properties: { first: {}, second: {} } }), [
    { id: "all", label: "", fields: ["first", "second"] },
  ]);
});

test("field access hides unreadable fields and marks readable fields without write access read-only", () => {
  const policy = {
    history: { read: "plugin.exampleB-clinic.clinical.read", write: "plugin.exampleB-clinic.clinical.write" },
    contact_note: { read: "plugin.exampleB-clinic.note.read", write: "plugin.exampleB-clinic.note.write" },
  };
  assert.deepEqual(fieldAccessState(policy, ["plugin.exampleB-clinic.clinical.read"]), {
    hiddenFields: ["contact_note"], readOnlyFields: ["history"], writableFields: [],
  });
  assert.deepEqual(fieldAccessState(policy, ["plugin.exampleB-clinic.clinical.read", "plugin.exampleB-clinic.clinical.write"]), {
    hiddenFields: ["contact_note"], readOnlyFields: [], writableFields: ["history"],
  });
  assert.deepEqual(fieldAccessState(policy, [], true), { hiddenFields: [], readOnlyFields: [], writableFields: ["history", "contact_note"] });
  assert.deepEqual(fieldAccessPayload({ name: "Visible", history: "visible", contact_note: "hidden" }, policy, ["plugin.exampleB-clinic.clinical.read"]), {
    name: "Visible",
  });
});
