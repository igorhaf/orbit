import { createHash } from 'node:crypto';
import { analyzeImpact } from './catalog.mjs';
import { execute as knowledge } from './knowledge.mjs';

const identity = ({ runtime, key }) => `${runtime}/${key}`;

/** Join current, versioned knowledge evidence to the deterministic DA graph. */
export function consistencyReport(records, impact, targets = []) {
  const direct = new Set(impact?.files || []);
  const affected = new Set(impact?.impactedFiles || []);
  const requested = new Set(targets.map(identity));
  const findings = [];
  for (const item of records) {
    if (item.status === 'historical') continue;
    const { runtime, key, digest, revision } = item.record;
    const id = identity({ runtime, key });
    const sources = item.sourceObservations.map(source => ({ ...source,
      impact: direct.has(source.path) ? 'direct' : affected.has(source.path) ? 'dependency' : null }));
    if (!requested.has(id) && !sources.some(source => source.impact)) continue;
    findings.push({ runtime, key, digest, revision, path: item.path, status: item.status,
      selected: requested.has(id), sources,
      reviewRequired: item.status !== 'current' || sources.some(source => source.impact === 'dependency') });
    requested.delete(id);
  }
  for (const target of targets) if (requested.has(identity(target))) {
    findings.push({ ...target, status: 'missing', selected: true, sources: [], reviewRequired: true });
    requested.delete(identity(target));
  }
  const evidence = impact ? { files: impact.files, impactedFiles: impact.impactedFiles,
    dependencyTrace: impact.dependencyTrace, projectedFiles: impact.projectedFiles, structural: impact.structural } : null;
  return { schemaVersion: 1, operation: 'project-consistency', readOnly: true,
    impact: evidence, impactDigest: evidence ? createHash('sha256').update(JSON.stringify(evidence)).digest('hex') : null,
    knowledgeRecords: findings, summary: {
      selected: findings.filter(item => item.selected).length,
      current: findings.filter(item => item.status === 'current').length,
      stale: findings.filter(item => item.status === 'stale').length,
      missing: findings.filter(item => item.status === 'missing').length,
      requiresReview: findings.filter(item => item.reviewRequired).length,
    }, limitations: ['source-freshness-and-static-dependencies', 'semantic-conflicts-require-review', 'no-card-or-record-version-created'] };
}

export async function observeConsistency(context, { files, reference = 'HEAD', targets = [], impact } = {}) {
  const { records } = await knowledge('knowledge', ['records', '--runtime', 'shared', '--all'], context);
  if (impact) return consistencyReport(records, impact, targets);
  const expected = new Set(targets.map(identity));
  const changed = files ?? records.filter(item => expected.has(identity(item.record)))
    .flatMap(item => item.sourceObservations.filter(source => source.status === 'changed').map(source => source.path));
  const analysis = changed.length ? analyzeImpact(context.root, context.config, [...new Set(changed)], { reference }) : null;
  return consistencyReport(records, analysis, targets);
}

/** A bounded receipt for callers that already hold the deterministic impact graph. */
export function knowledgeImpactReceipt(report) {
  return { schemaVersion:1, status:'observed', impactDigest:report.impactDigest, summary:report.summary,
    records:report.knowledgeRecords.map(record=>({runtime:record.runtime,key:record.key,digest:record.digest??null,revision:record.revision??null,status:record.status,selected:record.selected,reviewRequired:record.reviewRequired,
      affectedSources:record.sources.filter(source=>source.impact).map(source=>({path:source.path,status:source.status,impact:source.impact}))})) };
}

export async function observeKnowledgeImpact(context, impact) {
  try { return knowledgeImpactReceipt(await observeConsistency(context,{impact})); }
  catch { return {schemaVersion:1,status:'unavailable',reason:'knowledge-inventory-unverified',summary:null,records:[]}; }
}

export async function execute(command, args, context) {
  if (command !== 'pce' || args[0] !== 'inspect') throw new Error('Use pce inspect --files path,... [--base ref].');
  let files, reference = 'HEAD';
  for (let index = 1; index < args.length; index++) {
    const option = args[index], value = args[++index];
    if (!value || value.startsWith('--')) throw new Error(`${option} requires a value.`);
    if (option === '--files') files = value.split(',').filter(Boolean);
    else if (option === '--base') reference = value;
    else throw new Error(`Unknown PCE option: ${option}`);
  }
  if (!files?.length) throw new Error('Select the source files to inspect with --files.');
  return observeConsistency(context, { files, reference });
}
