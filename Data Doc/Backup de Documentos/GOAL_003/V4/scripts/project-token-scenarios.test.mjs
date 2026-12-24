import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { projectScenarios } from './project-token-scenarios.mjs';

const evidence = 'Data Doc/GOAL_001_PROJECT_TOKEN_EVIDENCE.json';
const { pairs } = JSON.parse(readFileSync(new URL('../Data%20Doc/GOAL_001_PROJECT_TOKEN_EVIDENCE.json', import.meta.url)));
test('reproduz a soma ponderada da coleta histórica independente de ordem', () => {
  const result = projectScenarios([...pairs].reverse(), evidence);
  const [sample] = result.measurements;
  assert.deepEqual([sample.before, sample.after], [122051, 16806]);
  assert.equal(new Set(result.tokenScenarios.map(x => x.id)).size, 9);
});
test('cobra nova leitura integral apenas dos recortes que omitem dependências', () => {
  const rows = pairs.map(p => ({ ...p, before: 100, after: 10 }));
  const { tokenScenarios } = projectScenarios(rows, evidence);
  const [quarter, half, all] = tokenScenarios.slice(-3);
  assert.equal(all.overheadPercent, 40 * (8 / 17));
  assert.equal(half.overheadPercent, all.overheadPercent / 2);
  assert.equal(quarter.overheadPercent, all.overheadPercent / 4);
});
test('recusa ausência, duplicação, corrupção ou truncamento inconsistente', () => {
  for (const rows of [pairs.slice(1), [...pairs, pairs[0]],
    [{ ...pairs[0], after: -1 }, ...pairs.slice(1)],
    [pairs[0], { ...pairs[1], includedIncoming: 99 }, ...pairs.slice(2)]]) {
    assert.throws(() => projectScenarios(rows, evidence));
  }
});
