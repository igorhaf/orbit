import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { facetDraft, facetDraftContent, proposalDiff, proposalRequest } from './card-facets';
import type { CardFacets } from '../lib/api-contract';

const facets: CardFacets = {
  management: { facet: 'management', revision: 2, content: { objective: 'Atual' }, empty: false, legacy_pending: false },
  development: { facet: 'development', revision: 0, content: {}, empty: true, legacy_pending: true },
};
test('proposal requests retain the key and current revisions in either direction', () => {
  assert.deepEqual(proposalRequest('management', facets, 'retry'), { source: 'management', sourceRevision: 2, targetRevision: 0, request_key: 'retry' });
  const migrated = { ...facets, development: { ...facets.development, revision: 3 } };
  assert.deepEqual(proposalRequest('development', migrated, 'retry'), { source: 'development', sourceRevision: 3, targetRevision: 2, request_key: 'retry' });
});
test('field edits preserve custom keys and structured values without fabricating empty fields', () => {
  const draft = facetDraft({ title: 'Antes', custom: { nested: [1, true] }, count: 3 });
  draft.title.text = 'Depois';
  assert.deepEqual(facetDraftContent(draft), { title: 'Depois', custom: { nested: [1, true] }, count: 3 });
  assert.deepEqual(facetDraftContent(facetDraft({})), {});
  draft.custom.text = '{';
  assert.throws(() => facetDraftContent(draft));
});
test('comparison includes destination fields omitted by a partial proposal', () => {
  assert.deepEqual(proposalDiff({ kept: 'valor' }, { added: 'novo' }).map(row => [row.field, row.changed, row.added]), [['kept', false, false], ['added', true, true]]);
});
test('comparison identifies changed and new fields without modifying existing content', () => {
  const current = { objective: 'Atual', kept: 'igual' };
  assert.deepEqual(proposalDiff(current, { objective: 'Novo', kept: 'igual', added: 'novo' }).map(row => [row.field, row.changed]), [['objective', true], ['kept', false], ['added', true]]);
  assert.deepEqual(current, { objective: 'Atual', kept: 'igual' });
});
