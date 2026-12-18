import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execute } from './evals.mjs';

const hash = contents => createHash('sha256').update(contents).digest('hex');
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'orbit-evals-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'Data Doc'));
  const save = (name, value) => {
    const path = `Data Doc/${name}.json`, text = JSON.stringify(value);
    writeFileSync(join(root, path), text);
    return { path, sha256: hash(text) };
  };
  const suite = save('suite', { schemaVersion: 1, id: 'fixture', version: 1, cases: [{ id: 'answer', operation: 'prompt synthesis', criteria: [
    { id: 'correct', pointer: '/output', operator: 'equals', expected: 'expected' },
    { id: 'provenance', pointer: '/manifest', operator: 'sha256' },
    { id: 'cost', pointer: '/receipt/observed/total', operator: 'atMost', expected: 500 },
  ] }] });
  const observation = (name, overrides = {}, provenance = 'real-provider') => {
    const evidence = save(name, { runId: name, output: 'expected', manifest: 'a'.repeat(64), input: 'b'.repeat(64), config: 'c'.repeat(64), model: name, agent: 'qa', effort: 'low',
      receipt: { unit: 'provider_tokens', status: 'observed', observed: { input: 90, output: 10, cachedInput: 12, total: 100 } }, ...overrides });
    return { caseId: 'answer', evidence, provenance, inputFingerprintPointer: '/input', configurationFingerprintPointer: '/config', runIdPointer: '/runId', modelPointer: '/model', agentPointer: '/agent', effortPointer: '/effort', usagePointer: '/receipt' };
  };
  const run = candidates => {
    const observations = save('observations', { schemaVersion: 1, suiteSha256: suite.sha256, baseline: candidates[0].id, candidates });
    return execute('evals', ['compare', '--suite', suite.path, '--observations', observations.path], { root });
  };
  const candidate = (id, ...cases) => ({ id, cases });
  return { root, save, suite, observation, run, candidate };
}

test('compares matched real model results, detects regression and uses only measured token savings', async t => {
  const f = fixture(t), base = f.observation('base'), regression = f.observation('regression', { output: 'wrong' });
  const better = f.observation('better', { receipt: { unit: 'provider_tokens', status: 'observed', observed: { input: 40, output: 10, cachedInput: 0, total: 50 } } });
  const result = await f.run([f.candidate('baseline', base), f.candidate('worse', regression), f.candidate('better', better)]);
  assert.equal(result.ok, false);
  assert.deepEqual(result.candidates.map(c => c.counts), [{ passed: 1, failed: 0, unverified: 0 }, { passed: 0, failed: 1, unverified: 0 }, { passed: 1, failed: 0, unverified: 0 }]);
  assert.equal(result.comparisons[0].cases[0].status, 'regressed');
  assert.equal(result.comparisons[0].cases[0].modelGuidance, 'retain_baseline_for_case');
  assert.equal(result.comparisons[1].cases[0].observedTokenDelta, -50);
  assert.equal(result.comparisons[1].cases[0].modelGuidance, 'review_candidate_lower_observed_tokens');
  assert.equal(result.promotionAuthorized, false);
  assert.doesNotMatch(JSON.stringify(result), /"output":"wrong"/);
});

test('does not compare changed inputs, config, mixed provenance, missing or reused observations', async t => {
  const f = fixture(t), base = f.observation('base');
  const observations = [f.observation('changed-input', { input: 'd'.repeat(64) }), f.observation('changed-config', { config: 'e'.repeat(64) }), f.observation('synthetic', {}, 'synthetic-provider'), f.observation('missing', { manifest: undefined }), base];
  const result = await f.run([f.candidate('baseline', base), ...observations.map((o, i) => f.candidate(`candidate-${i}`, o)), f.candidate('not-run')]);
  assert.deepEqual(result.comparisons.map(c => c.cases[0].reason), ['different_or_unverified_input', 'different_or_unverified_configuration', 'different_provenance', 'insufficient_evidence', 'same_observation', 'insufficient_evidence']);
  assert.ok(result.comparisons.every(c => c.cases.every(item => !item.modelGuidance)));
});

test('rejects stale evidence, duplicate cases and suite mismatch without exposing evidence contents', async t => {
  const f = fixture(t), observation = f.observation('base');
  f.save('base', { private: 'must not be reported' });
  await assert.rejects(() => f.run([f.candidate('baseline', observation)]), /Evidência alterada/);
  await assert.rejects(() => f.run([f.candidate('baseline', observation, observation)]), /Quantidade de observações inválida/);
  const wrong = f.save('wrong', { schemaVersion: 1, suiteSha256: 'f'.repeat(64), candidates: [f.candidate('baseline', observation)] });
  await assert.rejects(() => execute('evals', ['compare', '--suite', f.suite.path, '--observations', wrong.path], { root: f.root }), /versão exata/);
  const bad = f.save('bad', { schemaVersion: 1, id: 'bad', version: 1, cases: [{ id: 'answer', operation: 'test', criteria: [{ id: 'bad', pointer: '/__proto__/token', operator: 'nonempty' }] }] });
  const matching = f.save('matching', { schemaVersion: 1, suiteSha256: bad.sha256, candidates: [f.candidate('baseline')] });
  await assert.rejects(() => execute('evals', ['compare', '--suite', bad.path, '--observations', matching.path], { root: f.root }), /Referência JSON proibida/);
});
