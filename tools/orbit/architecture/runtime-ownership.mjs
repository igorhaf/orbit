import {originalRoots,productDirectory} from '../stable-sources.mjs';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { safePath } from '../shared.mjs';

const sha = /^[a-f0-9]{64}$/;
const digest = value => createHash('sha256').update(value).digest('hex');
const validReason = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 1000;
const sortCopies = copies => [...copies].sort((a,b) => a.runtime.localeCompare(b.runtime));

/** Existing product lineage decisions apply only to the exact source/target pair reviewed. */
function productReviews(root, runtimes, nativeDev) {
  const byPath = new Map();
  const runtimeById = new Map(runtimes.map(runtime => [runtime.id, runtime]));
  for (const runtime of runtimes) {
    const component = runtime.id === 'dev' ? 'forge' : runtime.id === 'prod' ? 'workspace' : null;
    const directory = nativeDev && component && runtime.app === 'products/dev/' + component
      ? runtime.app : productDirectory(runtime);
    const manifestPath = `${directory}/generation.manifest.json`;
    const target = safePath(root, manifestPath);
    if (!existsSync(target)) continue;
    if (!lstatSync(target).isFile()) throw new Error(`Invalid lineage manifest for ${runtime.id}.`);
    const manifest = JSON.parse(readFileSync(target, 'utf8'));
    if (manifest.generator !== 'orbit.generate.product') throw new Error(`Unknown lineage generator for ${runtime.id}.`);
    const entries = manifest.intentionalDivergences || [];
    if (!Array.isArray(entries)) throw new Error(`Invalid lineage decisions for ${runtime.id}.`);
    for (const [index, event] of entries.entries()) {
      if (event.schemaVersion !== 1 || !Array.isArray(event.files) || !validReason(event.reason)) throw new Error(`Invalid lineage decision in ${manifestPath}.`);
      const fingerprint = digest(JSON.stringify(event.files.map(file => ({ path: file.path, sha256: file.sourceSha256 }))));
      if (fingerprint !== event.sourceSnapshotSha256) throw new Error(`Invalid lineage source snapshot in ${manifestPath}.`);
      const base = runtimeById.get(event.baseRuntime);
      if (!base) continue; // Preserved history for retired runtimes.
      // Historical records keep the original source identity. The exact
      // source/target checksums are still compared below for every file.
      const moved = (base.id === 'prod' && base.app === 'products/workspace' && event.sourceApp === originalRoots.workspace) ||
        (base.id === 'dev' && base.app === 'products/forge' && event.sourceApp === originalRoots.forge);
      if (base.id === runtime.id || (!moved && event.sourceApp !== base.app)) throw new Error(`Invalid lineage source identity in ${manifestPath}.`);
      for (const file of event.files) {
        if (typeof file.path !== 'string' || !sha.test(file.sourceSha256) || !sha.test(file.targetSha256)) throw new Error(`Invalid lineage file in ${manifestPath}.`);
        safePath(root, `${runtime.app}/${file.path}`);
        const reviews = byPath.get(file.path) || [];
        reviews.push({ kind: 'product-lineage', manifest: manifestPath, eventIndex: index, sourceRuntime: base.id, targetRuntime: runtime.id,
          sourceSha256: file.sourceSha256, targetSha256: file.targetSha256, reason: event.reason, recordedAt: event.recordedAt });
        byPath.set(file.path, reviews);
      }
    }
  }
  return byPath;
}

/** Explicit architectural ownership declarations cover all current copies of a role-specific path. */
export function architectureReviews(root, config, { nativeDev = false } = {}) {
  const byPath = new Map();
  const runtimes = new Set(config.runtimes.map(runtime => runtime.id));
  const reviews = config.runtimeOwnershipReviews || [];
  if (!Array.isArray(reviews)) throw new Error('Invalid runtime ownership reviews.');
  for (const review of reviews) {
    if (typeof review.path !== 'string' || !validReason(review.reason) || !Array.isArray(review.copies) ||
        !Array.isArray(review.evidence) || !review.evidence.length || !Number.isFinite(Date.parse(review.recordedAt)))
      throw new Error('Invalid architectural ownership review.');
    if (!review.path.startsWith('apps/') || new Set(review.copies.map(copy => copy.runtime)).size !== review.copies.length ||
        review.copies.length < 2 || review.copies.some(copy => !runtimes.has(copy.runtime) || !sha.test(copy.sha256) || !validReason(copy.role)))
      throw new Error(`Invalid reviewed runtime copies for ${review.path}.`);
    safePath(root, review.path);
    let evidenceCurrent = true;
    for (const reference of review.evidence) {
      if (typeof reference?.path !== 'string' || !sha.test(reference.sha256)) throw new Error(`Malformed runtime ownership evidence for ${review.path}.`);
      const evidence = safePath(root, reference.path);
      if (!existsSync(evidence) || !lstatSync(evidence).isFile() || digest(readFileSync(evidence)) !== reference.sha256) {
        evidenceCurrent = false;
      }
    }
    const history = byPath.get(review.path) || [];
    history.push({ ...review, evidenceCurrent });
    byPath.set(review.path, history);
  }
  return byPath;
}

export function classifyRuntimeOwnership(root, config, differences, { nativeDev = false } = {}) {
  const lineage = productReviews(root, config.runtimes, nativeDev);
  const architecture = architectureReviews(root, config, { nativeDev });
  return differences.map(entry => {
    const current = new Map(entry.copies.map(copy => [copy.runtime, copy.sha256]));
    const history = architecture.get(entry.path) || [];
    const explicit = history.findLast(review => review.evidenceCurrent && review.copies.length === current.size && review.copies.every(copy => current.get(copy.runtime) === copy.sha256));
    const exactReview = Boolean(explicit);
    const matching = (lineage.get(entry.path) || []).filter(review => current.get(review.sourceRuntime) === review.sourceSha256 && current.get(review.targetRuntime) === review.targetSha256);
    const hashes = new Set(current.values());
    // Each distinct content version must connect through a current, explicitly recorded pair.
    const reachable = new Set([hashes.values().next().value]);
    let changed = true;
    while (changed) {
      const before = reachable.size;
      for (const review of matching) {
        if (reachable.has(review.sourceSha256)) reachable.add(review.targetSha256);
        if (reachable.has(review.targetSha256)) reachable.add(review.sourceSha256);
      }
      changed = reachable.size !== before;
    }
    const lineageReviewed = reachable.size === hashes.size;
    return { ...entry, copies: sortCopies(entry.copies), ownership: {
      status: exactReview || lineageReviewed ? 'reviewed' : 'pending',
      basis: exactReview ? 'architecture-review' : lineageReviewed ? 'product-lineage' : null,
      architectureReview: exactReview ? explicit : null,
      staleArchitectureReview: history.length > 0 && !exactReview,
      lineageReviews: matching,
      distinctVersions: hashes.size, linkedVersions: reachable.size,
    } };
  });
}
