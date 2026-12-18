'use strict';

const recordRoot = 'Data Doc/Knowledge Records';
const functionalCatalogRoot = 'Data Doc/Functional Catalog';
const identifier = /^[a-z0-9][a-z0-9_-]{0,79}$/;
const sha = /^[a-f0-9]{64}$/;
const categories = new Set(['demand', 'functional', 'architectural', 'engineering']);

/** The reserved catalog namespace is product-scoped, including absolute paths.
 * Undefined denotes an ordinary path; null denotes a malformed reserved path. */
function functionalCatalogScope(path) {
  if (typeof path !== 'string') return undefined;
  const match = /(?:^|\/)Data Doc\/Functional Catalog(?:\/|$)/.exec(path.replaceAll('\\','/'));
  if (!match) return undefined;
  const [runtime, ...segments] = path.replaceAll('\\','/').slice(match.index + match[0].length).split('/');
  return identifier.test(runtime) && runtime !== 'shared' && segments.length && segments.every(part => part && part !== '.' && part !== '..') ? runtime : null;
}

function functionalCatalogDirectory(runtime) {
  if (typeof runtime !== 'string' || !identifier.test(runtime) || runtime === 'shared') throw new Error('Invalid functional catalog runtime.');
  return `${functionalCatalogRoot}/${runtime}`;
}

function recordDirectory(runtime, key) {
  if (typeof runtime !== 'string' || typeof key !== 'string' || !identifier.test(runtime) || !identifier.test(key)) {
    throw new Error('Invalid knowledge runtime or key.');
  }
  return `${recordRoot}/${runtime}/${key}`;
}

function recordContent(record) {
  return { category: record.category, delivery: record.delivery, baseline: record.baseline,
    sources: record.sources, context: record.context, statements: record.statements };
}

function verifyKnowledgeRecord(record, runtime, key, expectedDigest, hashValue) {
  recordDirectory(runtime, key);
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Invalid knowledge record integrity.');
  const { digest, ...body } = record;
  const validReference = item => item && typeof item.path === 'string' && typeof item.hash === 'string' && sha.test(item.hash);
  if (record.schemaVersion !== 1 || record.kind !== 'orbit-knowledge-reconciliation' ||
      record.runtime !== runtime || record.key !== key || !categories.has(record.category) ||
      !Number.isSafeInteger(record.revision) || record.revision < 1 ||
      record.authority !== 'delivery-review-receipt' || hashValue(recordContent(record)) !== record.contentHash ||
      typeof digest !== 'string' || !sha.test(digest) || digest !== expectedDigest || hashValue(body) !== digest ||
      !Array.isArray(record.sources) || !record.sources.length || !Array.isArray(record.context) ||
      record.sources.length + record.context.length > 100 || ![...record.sources, ...record.context].every(validReference) ||
      !Array.isArray(record.statements) || !record.statements.length || record.statements.length > 16 ||
      !record.statements.every(text => typeof text === 'string' && text.length <= 4096)) {
    throw new Error('Invalid knowledge record integrity.');
  }
  return record;
}

function verifyKnowledgeHistory(records) {
  for (let index = 0; index < records.length; index++) {
    const record = records[index];
    if (record.revision !== index + 1 || record.previousDigest !== (records[index - 1]?.digest ?? null)) {
      throw new Error('Knowledge history has a missing revision or conflicting predecessor.');
    }
  }
}

function buildKnowledgeRecord({ runtime, key, category, delivery, baseline, sources, context, statements }, previous, capturedAt, hashValue) {
  recordDirectory(runtime, key);
  if (!categories.has(category)) throw new Error('Unknown knowledge category.');
  const content = { category, delivery, baseline, sources, context, statements };
  const contentHash = hashValue(content);
  if (previous?.contentHash === contentHash) return previous;
  const body = {
    schemaVersion: 1, kind: 'orbit-knowledge-reconciliation', runtime, key,
    revision: (previous?.revision ?? 0) + 1, previousDigest: previous?.digest ?? null,
    authority: 'delivery-review-receipt', capturedAt, contentHash, ...content,
  };
  return { ...body, digest: hashValue(body) };
}

function createKnowledgeRecordContract(hashValue) {
  if (typeof hashValue !== 'function') throw new Error('Knowledge record hash function is required.');
  return {
    recordRoot, recordDirectory, verifyKnowledgeHistory,
    verifyKnowledgeRecord: (record, runtime, key, digest) => verifyKnowledgeRecord(record, runtime, key, digest, hashValue),
    buildKnowledgeRecord: (input, previous, capturedAt) => buildKnowledgeRecord(input, previous, capturedAt, hashValue),
  };
}

module.exports = { createKnowledgeRecordContract, functionalCatalogRoot, functionalCatalogScope, functionalCatalogDirectory };
