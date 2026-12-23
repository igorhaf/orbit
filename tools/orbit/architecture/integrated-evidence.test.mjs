import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { verifyRunBinding, verifyEventLinks } from '../architecture-run.mjs';
import { readIntegratedEvidence, verifyIntegratedEvidence } from './integrated-evidence.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const flow = JSON.parse(readFileSync(root + 'Data Doc/GOAL_001_COVERAGE_MATRIX.json', 'utf8')).integratedFlow;
const data = readIntegratedEvidence(root, flow);

test('historical run links survive reordering without mixing the Codex run', () => {
  const sample = structuredClone(data);
  sample.receipt.preRunLinks.reverse();
  const proof = verifyIntegratedEvidence(flow, sample);
  assert.equal(proof.linkedEvents, 7);
  assert.notEqual(proof.deterministicRunId, proof.assistedRunId);
  assert.equal(proof.liveBindingsVerified, false);
});

test('a duplicate link cannot satisfy another requested event', () => {
  const { binding, preRunLinks: links } = data.receipt;
  assert.throws(
    () =>
      verifyEventLinks(
        binding,
        links.map((x) => x.eventId),
        [links[0], links[0], links[2]],
      ),
    /duplicado/,
  );
});

for (const [name, change] of Object.entries({
  revision: (d) => d.receipt.cardRevision++,
  fingerprint: (d) => (d.receipt.context.integrityHash = '0'.repeat(64)),
  validation: (d) => (d.receipt.result.verificationMatches = false),
  relation: (d) => (d.receipt.preRunLinks[0].relation = 'after'),
  replay: (d) => (d.receipt.preRunLinks[0].replayed = 'false'),
  clock: (d) => (d.proof.postRunIndex.runLink.links[0].observedAt = 'invalid'),
  knowledge: (d) => (d.execution.runId = d.assisted.runId),
  query: (d) => (d.proof.postRunQuery.reviewedRecordRetrieved = false),
  substitution: (d) => (d.proof.postRunDsr.link.binding.cardId = d.assisted.card.id),
  timeline: (d) => (d.proof.browser.chronologicalEvents.find((x) => x.component === 'kr').id = 'other'),
  tool: (d) => (d.proof.browser.chronologicalEvents.find((x) => x.component === 'tools').observed_at = '2000-01-01'),
  workspace: (d) => (d.proof.browser.browser.eventsDisplayed = false),
  dispatch: (d) => (d.assisted.sourceReceipt.digest = '0'.repeat(64)),
  manifest: (d) => (d.assisted.context.bridge.history[0].manifestId = d.receipt.context.id),
  transport: (d) =>
    (d.assisted.context.bridge.history = d.assisted.context.bridge.history.filter(
      (x) => x.event.phase !== 'response_emitted',
    )),
})) {
  test('rejects mismatched evidence / ' + name, () => {
    const sample = structuredClone(data);
    change(sample);
    assert.throws(() => verifyIntegratedEvidence(flow, sample));
  });
}

test('Forge bindings keep analysis and review distinct from plugin execution',()=>{
 const binding=data.receipt.binding;
 for(const action of ['review-code','analyze','implement-feature']){
  assert.equal(verifyRunBinding({...binding,executor:'codex',action},binding.runId).action,action);
  assert.throws(()=>verifyRunBinding({...binding,executor:'plugin',action},binding.runId));
 }
 assert.throws(()=>verifyRunBinding({...binding,executor:'codex',action:'execute'},binding.runId));
 assert.throws(()=>verifyRunBinding({...binding,executor:'other',action:'analyze'},binding.runId));
});

for (const [field, mutate] of Object.entries({
  run: d => (d.review.observation.id = d.assisted.runId),
  budget: d => (d.review.inspection.assisted.budgetRecorded = false),
  routing: d => (d.review.inspection.assisted.modelReceiptMatched = false),
  authorization: d => (d.review.inspection.assisted.authorizedResponses = 0),
  delivery: d => (d.review.inspection.assisted.unverifiedDeliveries = 0),
  scope: d => (d.review.observation.run.files = 1),
  usage: d => d.review.observation.run.observed.total++,
})) {
  test('rejects inconsistent review evidence for ' + field, () => {
    const sample = structuredClone(data);
    mutate(sample);
    assert.throws(() => verifyIntegratedEvidence(flow, sample));
  });
}
