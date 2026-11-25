import test from "node:test";
import assert from "node:assert/strict";
import type { RecordKindContribution } from "../contract";
import { assertRelatedRecordAllowed, resolveRecordTitle, validate } from "./rules";

test("textarea is a presentation annotation while JSON Schema still validates the value type", () => {
  const schema = { type: "string", maxLength: 40, format: "textarea" };
  assert.doesNotThrow(() => validate(schema, "synthetic multi-line\ntext"));
  assert.throws(() => validate(schema, 42), /Conteúdo inválido/);
  assert.throws(() => validate(schema, "x".repeat(41)), /Conteúdo inválido/);
});

test("fixed record titles ignore submitted sensitive values and only expose declared string display fields", () => {
  const definition = { schema: { type: "object", properties: { name: { type: "string" }, count: { type: "integer" } } },
    titlePolicy: { mode: "fixed" as const, value: "Contato auxiliar", displayField: "name" } } as RecordKindContribution;
  assert.equal(resolveRecordTitle(definition, "Pessoa sensível"), "Contato auxiliar");
  assert.throws(() => resolveRecordTitle({ ...definition, titlePolicy: { ...definition.titlePolicy, displayField: "count" } }, ""), /Invalid titlePolicy/);
  assert.throws(() => resolveRecordTitle({ ...definition, titlePolicy: { ...definition.titlePolicy, value: " " } }, ""), /Invalid titlePolicy/);
});

test("document relation allowlists match the exact plugin and record kind", () => {
  const definition = { relatedRecordKinds: [{ pluginId: "gastro-clinic", kind: "patient", label: "Pessoa atendida" }] } as RecordKindContribution;
  assert.doesNotThrow(() => assertRelatedRecordAllowed(definition, "gastro-clinic", "patient"));
  assert.throws(() => assertRelatedRecordAllowed(definition, "gastro-clinic", "encounter"), /não permite vínculo/);
  assert.throws(() => assertRelatedRecordAllowed(definition, "other-plugin", "patient"), /não permite vínculo/);
  assert.doesNotThrow(() => assertRelatedRecordAllowed({} as RecordKindContribution, "other-plugin", "record"));
});
