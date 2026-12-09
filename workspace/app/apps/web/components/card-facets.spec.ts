import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { parseFacetContent } from './card-facets';

test('facet editor preserves structured content and rejects invalid objects', () => {
  assert.deepEqual(parseFacetContent('{"objective":"Teste","other":{"value":2}}'), { objective: 'Teste', other: { value: 2 } });
  for (const input of ['[]', 'null', '"text"', '{']) assert.throws(() => parseFacetContent(input));
  assert.throws(() => parseFacetContent(JSON.stringify({ text: 'á'.repeat(30001) })));
});
