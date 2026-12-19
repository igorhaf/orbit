import { readFileSync, statSync } from 'node:fs';
import { safePath } from './shared.mjs';

const finite = (value, label) => {
  if (!Number.isFinite(value) || value < 0) throw new Error(`${label} must be a nonnegative number.`);
  return value;
};
const prefix = path => path.replace(/\/+$/, '').replace(/\*.*$/, '');
const conflict = (left, right) => {
  const a = prefix(left), b = prefix(right);
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`) || (left.includes('*') && b.startsWith(a)) || (right.includes('*') && a.startsWith(b));
};

export function planDemand(spec) {
  if (!spec || !Array.isArray(spec.tasks) || !spec.tasks.length) throw new Error('A demand requires a nonempty tasks array.');
  const tasks = spec.tasks.map(task => {
    if (!task.id || typeof task.id !== 'string' || !Array.isArray(task.files) || !task.files.length) throw new Error('Each task requires id and explicit files.');
    for (const path of task.files) if (typeof path !== 'string' || !path || path.startsWith('/') || path.includes('\\') || path.split('/').includes('..')) throw new Error(`Invalid task scope: ${path}`);
    if (spec.writeScope && task.files.some(path => !spec.writeScope.includes(path))) throw new Error(`Task ${task.id} exceeds context.write_scope; use exact authorized file paths.`);
    return { ...task, dependsOn: task.dependsOn || [], minutes: finite(task.minutes, `${task.id}.minutes`), tokens: finite(task.tokens, `${task.id}.tokens`) };
  });
  const byId = new Map(tasks.map(task => [task.id, task]));
  if (byId.size !== tasks.length) throw new Error('Task identifiers must be unique.');
  for (const task of tasks) for (const dependency of task.dependsOn) if (!byId.has(dependency) || dependency === task.id) throw new Error(`Invalid dependency: ${task.id} -> ${dependency}`);
  const slots = spec.maxAgents ?? 3;
  if (!Number.isInteger(slots) || slots < 1 || slots > 32) throw new Error('maxAgents must be an integer from 1 to 32.');
  function schedule(limit) {
    const complete = new Set(), waves = [], collisions = [];
    while (complete.size < tasks.length) {
      const ready = tasks.filter(task => !complete.has(task.id) && task.dependsOn.every(id => complete.has(id)));
      if (!ready.length) throw new Error('Task dependency cycle.');
      const wave = [];
      for (const task of ready) {
        const blocking = wave.find(other => task.files.some(path => other.files.some(otherPath => conflict(path, otherPath))));
        if (blocking) collisions.push({ tasks: [blocking.id, task.id], reason: 'Overlapping write scopes require sequential integration.' });
        else if (wave.length < limit) wave.push(task);
      }
      wave.forEach(task => complete.add(task.id));
      waves.push(wave);
    }
    return { waves, collisions };
  }
  const sequentialMinutes = spec.singleAgentMinutes ?? tasks.reduce((sum, task) => sum + task.minutes, 0);
  const coordinationMinutes = finite(spec.coordinationMinutes ?? 0, 'coordinationMinutes');
  const coordinationTokens = finite(spec.coordinationTokens ?? 0, 'coordinationTokens');
  finite(sequentialMinutes, 'singleAgentMinutes');
  if (spec.singleAgentTokens !== undefined) finite(spec.singleAgentTokens, 'singleAgentTokens');
  const parallelTokens = tasks.reduce((sum, task) => sum + task.tokens, 0) + coordinationTokens;
  const enabled = spec.multipleAgents !== false;
  const tokenEvidence = spec.singleAgentTokens !== undefined;
  const candidates = Array.from({ length: slots }, (_, i) => schedule(i + 1));
  const elapsed = entry => entry.waves.reduce((sum, wave) => sum + Math.max(...wave.map(task => task.minutes)), 0) + coordinationMinutes;
  const selected = enabled && tokenEvidence && parallelTokens < spec.singleAgentTokens ? candidates.find(entry => entry.waves.some(wave => wave.length > 1) && elapsed(entry) < sequentialMinutes) : null;
  const { waves, collisions } = selected || candidates.at(-1);
  const parallelMinutes = elapsed(selected || candidates.at(-1));
  const qualifies = Boolean(selected);
  const reason = !enabled ? 'The card disabled multiple agents.' : !tokenEvidence ? 'Provide singleAgentTokens to assess total token savings before delegating.' : qualifies ? 'Independent scopes and supplied estimates predict lower elapsed time and fewer total tokens.' : 'The supplied estimates do not establish savings in both time and total tokens.';
  return {
    recommendation: qualifies ? 'multiple_agents' : 'single_agent', reason,
    estimates: { measured: false, sequentialMinutes, sequentialTokens: spec.singleAgentTokens ?? null, parallelMinutes, parallelTokens, coordinationMinutes, coordinationTokens },
    maxConcurrentWorkers: qualifies ? Math.max(...waves.map(wave => wave.length)) : 1,
    waves: qualifies ? waves.map(wave => wave.map(task => task.id)) : waves.flat().map(task => [task.id]), collisions,
    integrator: 'Responsible for the complete objective, contracts, integration, required checks and final review.',
    requiredChecks: spec.requiredChecks || [],
    functionalReview: 'Required at each delivery milestone; completed commands do not prove all acceptance criteria.',
    permissionPolicy: 'Delegation preserves card permissions, exact write_scope, checks, and budgets. Git and deployment require their own authorization.',
  };
}

const coverageStrategies = ['predominantly-deterministic', 'mixed', 'external-semantic'];
const completeStatuses = new Set(['VALIDADO', 'NÃO APLICÁVEL']);
const coverageStatuses = new Set([...completeStatuses, 'IMPLEMENTADO', 'PARCIAL', 'NÃO IMPLEMENTADO', 'BLOQUEADO', 'LEGADO']);

/** Queue reviewed classifications without treating a proposed strategy as acceptance evidence. */
export function planCoverage(matrix, classification, scope='sub') {
  if(!['main','sub'].includes(scope))throw new Error('Invalid coverage scope.');
  const requirements = scope==='main'?matrix?.requirements:matrix?.subRequirements??matrix?.requirements;
  const items=scope==='main'?classification?.mainItems:classification?.items;
  if (!Array.isArray(requirements) || !requirements.length || requirements.length > 1000 || !Array.isArray(items)) throw new Error('Coverage planning requires a bounded requirements matrix and explicit classifications.');
  const rows = new Map();
  for (const row of requirements) {
    if (!row || typeof row.id !== 'string' || !row.id || rows.has(row.id) || typeof row.title !== 'string' || !coverageStatuses.has(row.status) || row.remaining != null && typeof row.remaining !== 'string') throw new Error('Invalid or duplicate coverage requirement.');
    rows.set(row.id, row);
  }
  const strategies = new Map();
  for (const item of items) {
    if (!item || !rows.has(item.id) || strategies.has(item.id) || !coverageStrategies.includes(item.classification) || item.batch !== undefined && (typeof item.batch !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(item.batch))) throw new Error('Invalid, unknown or duplicate coverage classification.');
    strategies.set(item.id, item);
  }
  const pending = [], groups = new Map();
  for (const row of requirements) {
    if (completeStatuses.has(row.status)) continue;
    const strategy = strategies.get(row.id), classification = strategy?.classification ?? 'unclassified';
    const item = { id: row.id, title: row.title, status: row.status, remaining: row.remaining ?? null, classification };
    pending.push(item);
    if (classification === 'predominantly-deterministic') {
      const batch = strategy.batch ?? 'deterministic';
      const items = groups.get(batch) ?? [];
      items.push(item.id);
      groups.set(batch, items);
    }
  }
  const counts = Object.fromEntries([...coverageStrategies, 'unclassified'].map(strategy => [strategy, pending.filter(item => item.classification === strategy).length]));
  const complete = requirements.length - pending.length;
  const validated = requirements.filter(item => item.status === 'VALIDADO').length;
  const percent = (part, total) => total ? Math.round(1000 * part / total) / 10 : 0;
  return { schemaVersion: 1, operation: 'coverage-plan', readOnly: true, scope:scope==='main'||!matrix.subRequirements?'main':'sub', total: requirements.length, complete, pending: pending.length,
    classifications: counts, validatedPercent: percent(validated, requirements.length), completionPercent: percent(complete, requirements.length),
    deterministicPendingPercent: percent(counts['predominantly-deterministic'], pending.length),
    conditionalCoveragePercent: percent(complete + counts['predominantly-deterministic'], requirements.length),
    deterministicBatches: [...groups].map(([id, requirements]) => ({ id, requirements })),
    reviewQueue: pending.filter(item => item.classification !== 'predominantly-deterministic').map(({id,classification}) => ({id,classification})), pendingRequirements: pending,
    resolvedSinceClassification: [...strategies.keys()].filter(id => completeStatuses.has(rows.get(id).status)),
    measuredTokenSavings: null, limitations: ['Classifications are reviewed inputs, not inferred permissions or proof of completion.', 'Technical verification and acceptance remain required for each item.'] };
}

export async function execute(command, args, { root }) {
  if (args.includes('--coverage')) {
    const scopeIndex=args.indexOf('--scope'),scope=scopeIndex<0?'sub':args[scopeIndex+1];
    if (args.length !== (scopeIndex<0?4:6) || args.filter(arg => arg === '--coverage').length !== 1 || args.filter(arg => arg === '--classification').length !== 1 || args.filter(arg=>arg==='--scope').length>1 || !['main','sub'].includes(scope)) throw new Error('Use plan --coverage <matrix.json> --classification <classification.json> [--scope main|sub].');
    const coveragePath = args[args.indexOf('--coverage') + 1], classificationPath = args[args.indexOf('--classification') + 1];
    if (!coveragePath || !classificationPath || coveragePath.startsWith('--') || classificationPath.startsWith('--')) throw new Error('Both coverage and classification paths are required.');
    const read = path => {
      const file = safePath(root, path), stat = statSync(file);
      if (!stat.isFile() || stat.size > 4_000_000) throw new Error('Coverage planning requires regular JSON files of at most 4 MB.');
      return JSON.parse(readFileSync(file, 'utf8'));
    };
    const coverage = read(coveragePath);
    const classification = read(classificationPath);
    if (classification.matrix && safePath(root, classification.matrix) !== safePath(root, coveragePath)) throw new Error('Classification belongs to another coverage matrix.');
    return planCoverage(coverage, classification, scope);
  }
  const index = args.indexOf('--spec');
  if (index < 0 || !args[index + 1]) throw new Error('Use plan --spec <relative-demand.json>. Estimates are supplied data, not measurements.');
  return planDemand(JSON.parse(readFileSync(safePath(root, args[index + 1]), 'utf8')));
}
