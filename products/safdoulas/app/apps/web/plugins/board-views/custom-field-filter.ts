export type CustomFieldFilterKind = 'checkbox' | 'dropdown';
export type CustomFieldFilter = { fieldId: string; kind: CustomFieldFilterKind; value: string };

export function customFieldFilterValue(fieldId: string, kind: CustomFieldFilterKind, value: string) {
  const encoded = kind === 'dropdown' ? encodeURIComponent(value) : value;
  return `${fieldId}:${kind}:${encoded}`;
}

export function parseCustomFieldFilter(filter: string): CustomFieldFilter | null {
  if (!filter) return null;
  const first = filter.indexOf(':');
  const second = first < 0 ? -1 : filter.indexOf(':', first + 1);
  if (first <= 0 || second < 0) return null;
  const fieldId = filter.slice(0, first);
  const kind = filter.slice(first + 1, second);
  if (kind !== 'checkbox' && kind !== 'dropdown') return null;
  let value = filter.slice(second + 1);
  if (kind === 'dropdown') {
    try { value = decodeURIComponent(value); } catch { return null; }
  }
  if (kind === 'checkbox' && value !== 'true' && value !== 'false') return null;
  return { fieldId, kind, value };
}

export function matchesCustomFieldFilter(
  values: Array<{ field_id: string; value: string | number | boolean; type?: string }> | undefined,
  filter: string,
) {
  if (!filter) return true;
  const parsed = parseCustomFieldFilter(filter);
  if (!parsed) return false;
  const actual = values?.find(value => value.field_id === parsed.fieldId);
  if (parsed.kind === 'checkbox') {
    if (actual?.type && actual.type !== 'checkbox') return false;
    if (!actual) return parsed.value === 'false';
    if (typeof actual.value !== 'boolean') return false;
    return actual.value === (parsed.value === 'true');
  }
  return actual !== undefined && actual.type !== 'checkbox' && String(actual.value) === parsed.value;
}
