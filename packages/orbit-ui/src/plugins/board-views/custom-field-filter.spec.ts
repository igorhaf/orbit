import assert from 'node:assert/strict';
import { test } from 'node:test';
import { customFieldFilterValue, matchesCustomFieldFilter, parseCustomFieldFilter } from './custom-field-filter';

const fieldId = '2ec6b598-34f1-4c12-9c07-6b2294cc2e4a';

test('checkbox filters distinguish unchecked and checked values', () => {
  const unchecked = customFieldFilterValue(fieldId, 'checkbox', 'false');
  const checked = customFieldFilterValue(fieldId, 'checkbox', 'true');
  assert.equal(matchesCustomFieldFilter([], unchecked), true);
  assert.equal(matchesCustomFieldFilter([{ field_id: fieldId, value: false, type: 'checkbox' }], unchecked), true);
  assert.equal(matchesCustomFieldFilter([{ field_id: fieldId, value: true, type: 'checkbox' }], unchecked), false);
  assert.equal(matchesCustomFieldFilter([{ field_id: fieldId, value: true, type: 'checkbox' }], checked), true);
});

test('checkbox filters reject malformed persisted values instead of coercing truthiness', () => {
  const unchecked = customFieldFilterValue(fieldId, 'checkbox', 'false');
  const checked = customFieldFilterValue(fieldId, 'checkbox', 'true');
  for (const value of ['false', 'true', 0, 1]) {
    const malformed = [{ field_id: fieldId, value, type: 'checkbox' }];
    assert.equal(matchesCustomFieldFilter(malformed, unchecked), false);
    assert.equal(matchesCustomFieldFilter(malformed, checked), false);
  }
});

test('dropdown filters round-trip accents, colons and boolean-looking labels', () => {
  for (const value of ['Média', 'Prioridade: alta', 'false']) {
    const filter = customFieldFilterValue(fieldId, 'dropdown', value);
    assert.deepEqual(parseCustomFieldFilter(filter), { fieldId, kind: 'dropdown', value });
    assert.equal(matchesCustomFieldFilter([{ field_id: fieldId, value, type: 'dropdown' }], filter), true);
  }
  assert.equal(matchesCustomFieldFilter([{ field_id: fieldId, value: false, type: 'checkbox' }], customFieldFilterValue(fieldId, 'dropdown', 'false')), false);
});

test('malformed filters fail closed and empty filters include all cards', () => {
  assert.equal(matchesCustomFieldFilter(undefined, ''), true);
  assert.equal(parseCustomFieldFilter(`${fieldId}:checkbox:maybe`), null);
  assert.equal(matchesCustomFieldFilter(undefined, `${fieldId}:dropdown:%E0%A4%A`), false);
});
