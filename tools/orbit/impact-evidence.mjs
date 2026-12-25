import { createHash } from 'node:crypto';

// Hash the same paths, AST, projections and test plan before adding CLI telemetry.
export function impactEvidence(impact) {
  const { files, impactedFiles, dependencyTrace, projectedFiles, structural, modelImpact,
    testSelection, computedModuleReview, conservative, unknownFiles, checks } = impact;
  return { files, impactedFiles, dependencyTrace, projectedFiles, structural, modelImpact,
    testSelection, computedModuleReview, conservative, unknownFiles, checks };
}

export function impactDigest(impact) {
  return createHash('sha256').update(JSON.stringify(impactEvidence(impact))).digest('hex');
}

export function impactReviewReasons(impact) {
  const reasons = [];
  const { structural, computedModuleReview } = impact;
  if (structural?.status !== 'analyzed') reasons.push('structural-analysis-incomplete');
  if (structural?.boundary?.status === 'blocked') reasons.push('architecture-boundary');
  const targets = structural?.semanticReview?.moduleTargets;
  if (targets?.ambiguousSites || targets?.unresolvedAliases || targets?.limitedSites)
    reasons.push('module-target-review');
  if (computedModuleReview?.unresolvedAffectedSites)
    reasons.push('computed-module-review');
  return reasons;
}
