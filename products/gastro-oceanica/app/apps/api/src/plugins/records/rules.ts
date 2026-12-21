import Ajv from "ajv";
import { HttpException } from "@nestjs/common";
import type { JsonSchema } from "../contract";
import * as rules from "../../domain/record-rules";
import type { Payload } from "../../domain/record-rules";

export type { Payload } from "../../domain/record-rules";
export { resolveRecordTitle } from "../../domain/record-rules";

export function invalid(message: string, status = 400): never {
  throw new HttpException({ message }, status);
}

/** Adapts reusable business failures to the Records HTTP contract. */
function asHttp<Args extends unknown[], Result>(rule: (...args: Args) => Result) {
  return (...args: Args): Result => {
    try { return rule(...args); }
    catch (error) {
      if (error instanceof rules.RecordRuleError) invalid(error.message, error.status);
      throw error;
    }
  };
}

export const assertSemanticValidation = asHttp(rules.assertSemanticValidation);
export const assertRelatedRecordAllowed = asHttp(rules.assertRelatedRecordAllowed);
export const assertPayloadFieldsImmutable = asHttp(rules.assertPayloadFieldsImmutable);
export const only = asHttp(rules.only);
export const deadlineDueAt = asHttp(rules.deadlineDueAt);
export const deadlineTransition = asHttp(rules.deadlineTransition);
export const nextWorkflowState = asHttp(rules.nextWorkflowState);
const validateRecordDefinition = asHttp(rules.validateRecordDefinition);

export function validate(schema: JsonSchema, payload: unknown) {
  const serialized = JSON.stringify(payload);
  if (serialized === undefined || serialized.length > 250000)
    invalid("Conteúdo ausente ou muito grande.");
  const ajv = new Ajv({ allErrors: true, jsonPointers: true });
  // `textarea` is Orbit's renderer hint, not a value-format assertion.
  ajv.addFormat("textarea", { type: "string", validate: () => true });
  if (!ajv.validate(schema, payload))
    invalid(
      "Conteúdo inválido: " + ajv.errorsText(ajv.errors, { separator: "; " }),
    );
}
export function validateFormSchema(schema: unknown) {
  const ajv = new Ajv({ allErrors: true });
  try {
    if (
      !schema ||
      typeof schema !== "object" ||
      Array.isArray(schema) ||
      (schema as Payload).type !== "object"
    )
      invalid("O formulário precisa definir um objeto JSON Schema.");
    if (
      JSON.stringify(schema).length > 50000 ||
      JSON.stringify(schema).includes('"$ref"')
    )
      invalid(
        "O formulário deve usar um schema local com até 50 mil caracteres, sem referências externas.",
      );
    ajv.compile(schema as JsonSchema);
  } catch {
    invalid("Schema de formulário inválido.");
  }
}
export function validateDefinition(plugin: string, kind: string, payload: Payload) {
  if (plugin === "forms" && kind === "form") validateFormSchema(payload.schema);
  validateRecordDefinition(plugin, kind, payload);
}
