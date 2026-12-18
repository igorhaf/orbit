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

/** Preserve source line positions while proving that the displayed lines are the
 * exact statements included in the verified record, even with duplicate JSON keys. */
function reviewedStatementLines(raw, record) {
  const lines=raw.split('\n');
  const start=lines.findIndex(line=>line==='  "statements": [');
  const end=lines.findIndex((line,index)=>index>start&&line==='  ],');
  if(start<0||end<0)throw new Error('Unsupported reviewed statement format.');
  const text=lines.slice(start+1,end).join('\n');
  if(JSON.stringify(JSON.parse(`[${text}]`))!==JSON.stringify(record.statements))throw new Error('Reviewed statement lines differ from record integrity.');
  return {lines,start,end,text};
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

/** Project only reviewed functional facts. The catalog's source hashes must also
 * be bound by the reviewed record, and entity prose never becomes a source body. */
function functionalKnowledgeGraph(catalog, runtime, anchorSourceId, references, relatedSources, hashText) {
  if (!catalog || catalog.schemaVersion !== 1 || catalog.runtime !== runtime || catalog.authority !== 'signed-runtime-catalog-and-source-declarations' ||
      !Array.isArray(catalog.plugins) || !Array.isArray(catalog.rules) || catalog.plugins.length + catalog.rules.length > 256) {
    throw new Error('Catálogo funcional revisado inválido para o grafo.');
  }
  const validId = value => typeof value === 'string' && value.length <= 128 && /^[a-z0-9][a-z0-9._-]*$/.test(value);
  const approved = new Map(references.map(ref => [ref.path, ref.hash]));
  const verifySource = source => {
    if (!source || typeof source.path !== 'string' || !sha.test(source.sha256) || approved.get(source.path) !== source.sha256) throw new Error('Fonte funcional não vinculada ao registro revisado.');
    return source.path;
  };
  const plugins = new Map(), rules = new Map(), entities = [], relations = [], pathEntities = new Map();
  const idFor = (kind, id) => `functional:${runtime}:${kind}:${id}`;
  const edge = (from,to,kind) => relations.push({from,to,kind,origin:'functional_catalog'});
  function register(kind, id, label, version, facts, paths) {
    const node = {id:idFor(kind,id),kind:kind==='plugin'?'functional_plugin':'functional_rule',label,version,contentHash:hashText(JSON.stringify(facts)),anchorSourceId};
    entities.push(node);edge(anchorSourceId,node.id,'documents');
    for (const path of paths) { const ids = pathEntities.get(path) || new Set(); ids.add(node.id); pathEntities.set(path,ids); }
    return node;
  }
  for (const plugin of catalog.plugins) {
    if (!plugin || !validId(plugin.id) || plugins.has(plugin.id) || typeof plugin.name !== 'string' || !plugin.name.trim() || plugin.name.length > 200 || typeof plugin.version !== 'string' || !plugin.version || plugin.version.length > 80 || typeof plugin.status !== 'string' || !plugin.status || plugin.status.length > 64 || !Array.isArray(plugin.dependencies) || plugin.dependencies.some(id=>!validId(id)) || plugin.parentPlugin != null && !validId(plugin.parentPlugin)) throw new Error('Plugin funcional inválido no grafo.');
    const dependencies = [...new Set([...plugin.dependencies,...(plugin.parentPlugin?[plugin.parentPlugin]:[])])].sort();
    const path = verifySource(plugin.source);
    const node = register('plugin',plugin.id,plugin.name,plugin.version,{id:plugin.id,version:plugin.version,status:plugin.status,dependencies,parentPlugin:plugin.parentPlugin??null,sourceHash:plugin.source.sha256},[path]);
    plugins.set(plugin.id,{node,dependencies});
  }
  for (const {node,dependencies} of plugins.values()) for (const dependency of dependencies) {
    const target=plugins.get(dependency)?.node;
    if (!target || node.id===target.id) throw new Error('Dependência funcional sem identidade válida.');
    edge(node.id,target.id,'depends_on');
  }
  for (const rule of catalog.rules) {
    if (!rule || !validId(rule.id) || rules.has(rule.id) || rule.status!=='current' || !Array.isArray(rule.pluginIds) || !rule.pluginIds.length || rule.pluginIds.some(id=>!plugins.has(id)) || typeof rule.statement!=='string' || !rule.statement.trim() || rule.statement.length>4096 || !Array.isArray(rule.sources) || !rule.sources.length) throw new Error('Regra funcional inválida ou obsoleta no grafo.');
    const pluginIds=[...new Set(rule.pluginIds)].sort(), paths=rule.sources.map(verifySource);
    const statementHash=hashText(rule.statement);
    const node=register('rule',rule.id,rule.id,`sha256:${statementHash}`,{id:rule.id,pluginIds,statementHash,sourceHashes:[...new Set(rule.sources.map(source=>source.sha256))].sort()},paths);
    rules.set(rule.id,node);
    for (const id of pluginIds) edge(node.id,plugins.get(id).node.id,'governs');
  }
  // Match actual authorized source paths in O(n + matched edges), without
  // scanning the checkout or accepting unreviewed source identifiers.
  for (const source of relatedSources) {
    if (source.id===anchorSourceId) continue;
    const matches=new Set(source.paths.flatMap(path=>[...(pathEntities.get(path)||[])]));
    for (const entityId of matches) edge(source.id,entityId,'documents');
  }
  const sortedEntities=entities.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const keys=new Map(relations.map(relation=>[`${relation.from}\0${relation.to}\0${relation.kind}`,relation]));
  return {entities:sortedEntities,relations:[...keys.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,relation])=>relation)};
}

module.exports = { createKnowledgeRecordContract, functionalCatalogRoot, functionalCatalogScope, functionalCatalogDirectory, reviewedStatementLines, functionalKnowledgeGraph };
