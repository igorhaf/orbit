import type {KnowledgeSemanticComparison} from './knowledge-semantics';
import { assertContextManifestIntegrity, hashContextValue, type ContextManifest, type ContextSource } from './context-manifest';

const sha256 = /^[a-f0-9]{64}$/;
const referencePattern = /^[a-z0-9][a-z0-9_-]{0,79}\/[a-z0-9][a-z0-9_-]{0,79}$/;
export type KnowledgeRevisionComparison = { reference: string; baselineDigest: string; observedDigest: string; baselineContentHash: string; observedContentHash: string; semantic?: KnowledgeSemanticComparison };
export type KnowledgeReviewRecord = { reference: string; capturedDigest: string; baselineDigest: string; observedDigest: string | null; status: 'current' | 'changed' | 'unavailable'; contentComparison?: KnowledgeRevisionComparison };
export type KnowledgeReview = {
  schemaVersion: 1; cardId: string; runId: string; manifestId: string; manifestHash: string;
  cardRevision: number; developmentFacetRevision: number; developmentFacetHash: string;
  status: 'current' | 'changed' | 'unavailable'; records: KnowledgeReviewRecord[]; observationHash: string;
};
export type KnowledgeReviewProvenance = {
  schemaVersion: 1; runId: string; manifestId: string; manifestHash: string;
  cardRevision: number; capturedFacetRevision: number; reviewedFacetRevision: number;
  developmentFacetHash: string; observationHash: string; records: { reference: string; digest: string; comparison?: KnowledgeRevisionComparison }[];
};

export function priorKnowledgeReview(value: unknown): KnowledgeReviewProvenance | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const review = value as KnowledgeReviewProvenance;
  if (review.schemaVersion !== 1 || typeof review.runId !== 'string' || typeof review.manifestId !== 'string' || !sha256.test(review.manifestHash || '') || !sha256.test(review.observationHash || '') || !sha256.test(review.developmentFacetHash || '') || ![review.cardRevision, review.capturedFacetRevision, review.reviewedFacetRevision].every(value => Number.isSafeInteger(value) && value >= 1) || !Array.isArray(review.records) || review.records.length > 30) return undefined;
  if (review.records.some(record => !record || typeof record.reference !== 'string' || !referencePattern.test(record.reference) || !sha256.test(record.digest || '')) || new Set(review.records.map(record => record.reference)).size !== review.records.length) return undefined;
  return review;
}

function recordIdentity(source: ContextSource) {
  const reference = source.provenance?.knowledgeRecordReference;
  const digest = source.provenance?.knowledgeRecordDigest;
  if (source.type !== 'knowledge_record' || source.origin !== 'project_file' || typeof reference !== 'string' || !referencePattern.test(reference) || typeof digest !== 'string' || !sha256.test(digest)) throw new Error('Registro selecionado sem identidade verificável.');
  return { reference, digest };
}

/** Identify only revisions actually associated with the captured demand. */
export function knowledgeComparisonBaselines(manifest: ContextManifest, previous?: KnowledgeReviewProvenance): Map<string, string> {
  const prior = previous?.runId === manifest.identity.runId && previous?.manifestHash === manifest.integrityHash ? new Map(previous.records.map(record => [record.reference, record.digest])) : new Map<string, string>();
  return new Map(manifest.sources.filter(source => source.type === 'knowledge_record').map(recordIdentity).map(({reference,digest}) => [reference,prior.get(reference) ?? digest]));
}

/** Compare the actual selection captured by a run, excluding unselected candidates. */
export function compareKnowledgeSelection(input: { manifest: ContextManifest; manifestId: string; cardRevision: number;
  developmentFacetRevision: number; developmentFacetHash: string; currentSources: ContextSource[]; previous?: KnowledgeReviewProvenance; comparisons?: KnowledgeRevisionComparison[] }): KnowledgeReview {
  const { manifest, manifestId, cardRevision, developmentFacetRevision, developmentFacetHash, previous } = input;
  assertContextManifestIntegrity(manifest);
  const { cardId, runId } = manifest.identity;
  const captured = manifest.sources.filter(source => source.type === 'knowledge_record').map(recordIdentity);
  const observed = new Map<string, string>();
  for (const source of input.currentSources.filter(source => source.type === 'knowledge_record' && source.availability === 'available')) {
    if (source.scope.runtimeId !== manifest.identity.runtimeId || source.scope.projectId !== manifest.identity.projectId || source.scope.workspaceId !== manifest.identity.workspaceId || source.scope.actorId !== manifest.identity.actorId || source.ownerId !== manifest.identity.actorId) throw new Error('Fonte de conhecimento fora do escopo autorizado.');
    const { reference, digest } = recordIdentity(source);
    if (observed.has(reference)) throw new Error('Catálogo de conhecimento ambíguo.');
    observed.set(reference, digest);
  }
  const baselines = knowledgeComparisonBaselines(manifest, previous);
  const comparisons = new Map((input.comparisons ?? []).map(comparison => [comparison.reference, comparison]));
  const references = new Set<string>();
  const records = captured.map(({ reference, digest }) => {
    if (references.has(reference)) throw new Error('Seleção de conhecimento ambígua.');
    references.add(reference);
    const baselineDigest = baselines.get(reference)!;
    const observedDigest = observed.get(reference) ?? null;
    const candidate = comparisons.get(reference);
    const comparison = candidate && candidate.baselineDigest === baselineDigest && candidate.observedDigest === observedDigest && sha256.test(candidate.baselineContentHash) && sha256.test(candidate.observedContentHash) ? candidate : undefined;
    const semantic=comparison?.semantic;
    const normativeEquivalent=semantic?.schemaVersion===1&&semantic.method==='controlled-normative-assertions'&&semantic.equivalentStatements>0&&semantic.unresolvedStatements===0&&semantic.conflicts.length===0&&sha256.test(semantic.baselineEvidenceHash)&&semantic.baselineEvidenceHash===semantic.observedEvidenceHash&&sha256.test(semantic.baselineCanonicalHash)&&semantic.baselineCanonicalHash===semantic.observedCanonicalHash;
    const equivalent = comparison && (comparison.baselineContentHash === comparison.observedContentHash||normativeEquivalent);
    const status: KnowledgeReviewRecord['status'] = observedDigest === null ? 'unavailable' : baselineDigest === observedDigest || equivalent ? 'current' : 'changed';
    return { reference, capturedDigest: digest, baselineDigest, observedDigest, status, ...(comparison ? {contentComparison: comparison} : {}) };
  }).sort((a, b) => a.reference.localeCompare(b.reference));
  const status: KnowledgeReview['status'] = records.some(record => record.status === 'unavailable') ? 'unavailable' : records.some(record => record.status === 'changed') ? 'changed' : 'current';
  const evidence = { schemaVersion: 1 as const, cardId, runId, manifestId, manifestHash: manifest.integrityHash,
    cardRevision, developmentFacetRevision, developmentFacetHash, status, records };
  return { ...evidence, observationHash: hashContextValue(evidence) };
}

export function reviewedKnowledgeProvenance(review: KnowledgeReview, capturedFacetRevision: number): KnowledgeReviewProvenance {
  if (review.status !== 'changed' || review.records.some(record => record.observedDigest === null)) throw new Error('A revisão exige alteração de conhecimento comprovada.');
  return { schemaVersion: 1, runId: review.runId, manifestId: review.manifestId, manifestHash: review.manifestHash,
    cardRevision: review.cardRevision, capturedFacetRevision, reviewedFacetRevision: review.developmentFacetRevision,
    developmentFacetHash: review.developmentFacetHash, observationHash: review.observationHash,
    records: review.records.map(record => ({ reference: record.reference, digest: record.observedDigest!, ...(record.contentComparison?.semantic?{comparison:record.contentComparison}:{}) })) };
}
