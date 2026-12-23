import type { ExtensionRecord } from '../ports/record-store';
import type { RecordKindContribution } from '../plugins/contract';
export function normalizeRecordSearch(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
}

export function matchesRecordSearch(
  record: ExtensionRecord,
  definition: RecordKindContribution,
  query: string,
  compactQuery: string,
) {
  const properties = (definition.schema.properties || {}) as Record<string, unknown>;
  const fields = definition.searchableFields || [];
  for (const field of fields) {
    const property = properties[field] as { type?: unknown } | undefined;
    if (!/^[a-z][a-z0-9_]{0,79}$/.test(field) || !property || property.type !== 'string')
      throw new Error('Invalid searchableFields definition for extension record kind.');
  }
  return [record.title, ...fields.map((field) => record.payload[field])]
    .filter((value): value is string => typeof value === 'string')
    .some((value) => {
      const normalized = normalizeRecordSearch(value);
      return (
        normalized.includes(query) ||
        (compactQuery.length >= 2 && normalized.replace(/[^\p{L}\p{N}]/gu, '').includes(compactQuery))
      );
    });
}

export function matchesRecordRelation(record: ExtensionRecord, field: string, values: string[]) {
  if (!values.length) return true;
  const value = record.payload[field];
  if (typeof value === 'string') return values.includes(value);
  return Array.isArray(value) && value.some((item) => typeof item === 'string' && values.includes(item));
}

export function kindManagePermissions(definition: RecordKindContribution) {
  return [
    ...new Set(
      [definition.managePermission, ...(definition.managePermissions || [])].filter(
        (permission): permission is string => Boolean(permission),
      ),
    ),
  ];
}
