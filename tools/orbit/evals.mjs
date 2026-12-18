import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { safePath } from './shared.mjs';

const sha256 = value => createHash('sha256').update(value).digest('hex');
const digestPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/;
const providerIdPattern = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const has = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const provenances = ['real-provider', 'synthetic-provider', 'deterministic'];
const operators = ['equals', 'includes', 'atLeast', 'atMost', 'nonempty', 'sha256'];
const missing = Symbol('missing');

function requireCondition(condition, message) {
  if (!condition) throw new Error(`Avaliação inválida. ${message}`);
}

function validatePointer(pointer) {
  requireCondition(typeof pointer === 'string' && pointer.length <= 500 && (pointer === '' || pointer.startsWith('/')) && !/~(?![01])/u.test(pointer), 'Referência JSON inválida.');
  const parts = pointer === '' ? [] : pointer.slice(1).split('/').map(part => part.replaceAll('~1', '/').replaceAll('~0', '~'));
  requireCondition(parts.length <= 32 && !parts.some(part => ['__proto__', 'prototype', 'constructor'].includes(part)), 'Referência JSON proibida.');
  return parts;
}

function select(value, pointer) {
  for (const part of validatePointer(pointer)) {
    if (value === null || typeof value !== 'object' || !has(value, part) || (Array.isArray(value) && !/^(0|[1-9][0-9]*)$/.test(part))) return missing;
    value = value[part];
  }
  return value;
}

function readDocument(root, path, expectedHash) {
  requireCondition(typeof path === 'string' && path.startsWith('Data Doc/') && path.endsWith('.json'), 'Use um arquivo JSON em Data Doc.');
  const file = safePath(root, path), metadata = lstatSync(file);
  requireCondition(metadata.isFile() && metadata.size <= 16 * 1024 * 1024, 'Documento ausente ou acima do limite de leitura.');
  const bytes = readFileSync(file), hash = sha256(bytes);
  if (expectedHash !== undefined) requireCondition(digestPattern.test(expectedHash) && hash === expectedHash, `Evidência alterada (${path}).`);
  let data;
  try { data = JSON.parse(bytes.toString('utf8')); }
  catch { throw new Error(`JSON inválido em ${path}.`); }
  return { data, hash };
}

function uniqueIds(items, label, max) {
  requireCondition(Array.isArray(items) && items.length > 0 && items.length <= max, `${label} deve conter 1–${max} registros.`);
  const ids = new Set();
  for (const item of items) {
    requireCondition(isObject(item) && idPattern.test(item.id ?? '') && !ids.has(item.id), `Identificador inválido ou duplicado em ${label}.`);
    ids.add(item.id);
  }
  return ids;
}

/** Criteria are frozen independently of the observed outcome. Missing evidence
 * is unevaluated, rather than being credited as an objective failure or success. */
export function validateSuite(suite) {
  requireCondition(isObject(suite) && suite.schemaVersion === 1 && idPattern.test(suite.id ?? '') && Number.isSafeInteger(suite.version) && suite.version >= 1, 'Identidade da suíte inválida.');
  const caseIds = uniqueIds(suite.cases, 'casos', 200);
  for (const item of suite.cases) {
    requireCondition(typeof item.operation === 'string' && item.operation.length > 0 && item.operation.length <= 160, 'Operação do caso inválida.');
    uniqueIds(item.criteria, 'critérios', 32);
    for (const criterion of item.criteria) {
      validatePointer(criterion.pointer);
      requireCondition(operators.includes(criterion.operator), 'Operador não suportado.');
      if (['equals', 'includes'].includes(criterion.operator)) requireCondition(has(criterion, 'expected'), 'Valor esperado obrigatório.');
      if (['atLeast', 'atMost'].includes(criterion.operator)) requireCondition(Number.isFinite(criterion.expected), 'Limite numérico inválido.');
    }
  }
  return caseIds;
}

function checkCriterion(criterion, evidence) {
  const value = select(evidence, criterion.pointer);
  const result = { id: criterion.id, status: 'unverified' };
  if (value === missing) return { ...result, reason: 'evidence_missing' };
  const expected = criterion.expected;
  let passed;
  switch (criterion.operator) {
    case 'equals': passed = isDeepStrictEqual(value, expected); break;
    case 'includes': passed = typeof value === 'string' && typeof expected === 'string' ? value.includes(expected) : Array.isArray(value) && value.some(item => isDeepStrictEqual(item, expected)); break;
    case 'atLeast': passed = typeof value === 'number' && Number.isFinite(value) && value >= expected; break;
    case 'atMost': passed = typeof value === 'number' && Number.isFinite(value) && value <= expected; break;
    case 'nonempty': passed = typeof value === 'string' ? value.trim().length > 0 : Array.isArray(value) ? value.length > 0 : isObject(value) && Object.keys(value).length > 0; break;
    case 'sha256': passed = typeof value === 'string' && digestPattern.test(value); break;
  }
  return { id: criterion.id, status: passed ? 'passed' : 'failed', ...(passed ? {} : { reason: 'criterion_not_met' }) };
}

function providerIdentity(evidence, pointer) {
  const value = pointer === undefined ? missing : select(evidence, pointer);
  return typeof value === 'string' && providerIdPattern.test(value) ? value : null;
}

function usage(evidence, pointer) {
  const receipt = pointer === undefined ? missing : select(evidence, pointer);
  if (!isObject(receipt) || receipt.status !== 'observed' || receipt.unit !== 'provider_tokens') return null;
  const counts = receipt.observed;
  if (!isObject(counts) || !['input', 'output', 'cachedInput', 'total'].every(key => Number.isSafeInteger(counts[key]) && counts[key] >= 0) || counts.cachedInput > counts.input || counts.input + counts.output !== counts.total) return null;
  return { input: counts.input, output: counts.output, cachedInput: counts.cachedInput, total: counts.total };
}

function evaluateCase(item, observation, root) {
  if (!observation) return { caseId: item.id, operation: item.operation, status: 'unverified', reason: 'observation_missing', criteria: item.criteria.map(criterion => ({ id: criterion.id, status: 'unverified' })) };
  requireCondition(provenances.includes(observation.provenance) && isObject(observation.evidence) && digestPattern.test(observation.evidence.sha256 ?? ''), `Proveniência ou hash ausente para ${item.id}.`);
  const document = readDocument(root, observation.evidence.path, observation.evidence.sha256);
  const evidence = select(document.data, observation.evidence.pointer ?? '');
  const results = item.criteria.map(criterion => checkCriterion(criterion, evidence));
  const status = results.some(result => result.status === 'failed') ? 'failed' : results.every(result => result.status === 'passed') ? 'passed' : 'unverified';
  const input = observation.inputFingerprintPointer === undefined ? missing : select(evidence, observation.inputFingerprintPointer);
  const config = observation.configurationFingerprintPointer === undefined ? missing : select(evidence, observation.configurationFingerprintPointer);
  const runId = observation.runIdPointer === undefined ? missing : select(evidence, observation.runIdPointer);
  return { caseId: item.id, operation: item.operation, status, criteria: results, provenance: observation.provenance,
    evidence: { path: observation.evidence.path, sha256: document.hash, pointer: observation.evidence.pointer ?? '' },
    inputFingerprint: typeof input === 'string' && digestPattern.test(input) ? input : null,
    configurationFingerprint: typeof config === 'string' && digestPattern.test(config) ? config : null,
    runId: typeof runId === 'string' && idPattern.test(runId) ? runId : null,
    effort: providerIdentity(evidence, observation.effortPointer),
    agent: providerIdentity(evidence, observation.agentPointer), model: providerIdentity(evidence, observation.modelPointer),
    usage: usage(evidence, observation.usagePointer) };
}

function compareCases(baseline, candidate) {
  const common = { caseId: baseline.caseId, baselineStatus: baseline.status, candidateStatus: candidate.status };
  if (!baseline.evidence || !candidate.evidence || baseline.status === 'unverified' || candidate.status === 'unverified') return { ...common, status: 'incomparable', reason: 'insufficient_evidence' };
  if (!baseline.inputFingerprint || baseline.inputFingerprint !== candidate.inputFingerprint) return { ...common, status: 'incomparable', reason: 'different_or_unverified_input' };
  if (!baseline.configurationFingerprint || baseline.configurationFingerprint !== candidate.configurationFingerprint || baseline.agent !== candidate.agent || baseline.effort !== candidate.effort) return { ...common, status: 'incomparable', reason: 'different_or_unverified_configuration' };
  if (baseline.provenance !== candidate.provenance) return { ...common, status: 'incomparable', reason: 'different_provenance' };
  if ((baseline.evidence.sha256 === candidate.evidence.sha256 && baseline.evidence.pointer === candidate.evidence.pointer) || (baseline.runId !== null && baseline.runId === candidate.runId)) return { ...common, status: 'incomparable', reason: 'same_observation' };
  const status = baseline.status === candidate.status ? 'unchanged' : candidate.status === 'passed' ? 'improved' : 'regressed';
  const sameModel = baseline.model === candidate.model;
  const tokenDelta = baseline.usage && candidate.usage ? candidate.usage.total - baseline.usage.total : null;
  const comparison = { ...common, status, baselineModel: baseline.model, candidateModel: candidate.model, observedTokenDelta: tokenDelta };
  if (baseline.provenance !== 'real-provider' || !baseline.model || !candidate.model || sameModel || !baseline.runId || !candidate.runId || !baseline.effort) return comparison;
  // A single matched case supplies guidance for that case, never a global
  // promotion or router override. Unknown costs/usage do not imply savings.
  if (status === 'regressed') return { ...comparison, modelGuidance: 'retain_baseline_for_case' };
  if (status === 'improved') return { ...comparison, modelGuidance: 'review_candidate_for_case' };
  if (candidate.status === 'passed' && tokenDelta !== null && tokenDelta !== 0) return { ...comparison, modelGuidance: tokenDelta < 0 ? 'review_candidate_lower_observed_tokens' : 'review_baseline_lower_observed_tokens' };
  return comparison;
}

export function evaluate({ root, suite, suiteHash, observations, observationsHash }) {
  const caseIds = validateSuite(suite);
  requireCondition(isObject(observations) && observations.schemaVersion === 1 && observations.suiteSha256 === suiteHash, 'Observações devem apontar para a versão exata da suíte.');
  const candidateIds = uniqueIds(observations.candidates, 'candidatos', 32);
  if (observations.baseline !== undefined) requireCondition(candidateIds.has(observations.baseline), 'Baseline não encontrada.');
  const candidates = observations.candidates.map(candidate => {
    requireCondition(Array.isArray(candidate.cases) && candidate.cases.length <= caseIds.size, 'Quantidade de observações inválida.');
    const byCase = new Map();
    for (const observation of candidate.cases) {
      requireCondition(isObject(observation) && caseIds.has(observation.caseId) && !byCase.has(observation.caseId), 'Caso ausente da suíte ou repetido.');
      byCase.set(observation.caseId, observation);
    }
    const cases = suite.cases.map(item => evaluateCase(item, byCase.get(item.id), root));
    const counts = { passed: 0, failed: 0, unverified: 0 };
    const byProvenance = {};
    for (const result of cases) {
      counts[result.status]++;
      const key = result.provenance ?? 'unknown';
      byProvenance[key] ??= { passed: 0, failed: 0, unverified: 0 };
      byProvenance[key][result.status]++;
    }
    return { id: candidate.id, counts, byProvenance, cases };
  });
  const baseline = candidates.find(candidate => candidate.id === observations.baseline);
  const comparisons = baseline ? candidates.filter(candidate => candidate !== baseline).map(candidate => ({ baseline: baseline.id, candidate: candidate.id, cases: baseline.cases.map((item, index) => compareCases(item, candidate.cases[index])) })) : [];
  return { schemaVersion: 1, ok: candidates.every(candidate => !candidate.counts.failed && !candidate.counts.unverified), suite: { id: suite.id, version: suite.version, sha256: suiteHash }, observationsSha256: observationsHash,
    mode: 'deterministic-evidence-evaluation', candidates, comparisons, comparisonStatus: !baseline ? 'baseline_not_selected' : !comparisons.length ? 'no_second_candidate' : comparisons.some(pair => pair.cases.some(item => item.status !== 'incomparable')) ? 'matched_cases_available' : 'no_matched_cases', modelGuidanceScope: 'matched_input_and_real_provider_only', promotionAuthorized: false };
}

export async function execute(command, args, { root }) {
  requireCondition(args[0] === 'compare' && args.length === 5, 'Use evals compare --suite caminho.json --observations caminho.json.');
  const options = new Map([[args[1], args[2]], [args[3], args[4]]]);
  requireCondition(options.size === 2 && options.has('--suite') && options.has('--observations'), 'Informe suíte e observações.');
  const suite = readDocument(root, options.get('--suite'));
  const observations = readDocument(root, options.get('--observations'));
  return evaluate({ root, suite: suite.data, suiteHash: suite.hash, observations: observations.data, observationsHash: observations.hash });
}
