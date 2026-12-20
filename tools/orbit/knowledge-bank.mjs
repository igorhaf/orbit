import knowledgeContract from '../../packages/orbit-core/src/execution/knowledge-record-contract.js';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadWorkspaceConfig } from './workspace-config.mjs';
import { createRequire } from 'node:module';
import lexical from '../../packages/orbit-core/src/execution/knowledge-lexical.js';

const { lexicalWords, rankLexicalFrequencies, lexicalAlgorithm } = lexical;
const require = createRequire(import.meta.url);
const schemaVersion = 2;
const digest = text => createHash('sha256').update(text).digest('hex');

export function knowledgeIndexStamp(path) {
  const info = statSync(path, { bigint: true });
  return [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs].map(String).join(':');
}

function frequencies(text) {
  const tokens = lexicalWords(text), terms = new Map();
  for (const token of tokens) terms.set(token, (terms.get(token) ?? 0) + 1);
  return { length: tokens.length, terms };
}

function openDatabase(path, readOnly = false) {
  if (!readOnly && !existsSync(path)) {
    mkdirSync(dirname(path), { recursive: true });
    // SQLite otherwise applies the process umask when it creates the cache.
    closeSync(openSync(path, 'wx', 0o600));
  }
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Knowledge bank must be a regular local file.');
  if (stat.mode & 0o077) throw new Error('Knowledge bank permissions must restrict access to its owner.');
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(path, { readOnly });
  db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
  return db;
}

function schema(db) {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (![0,1,schemaVersion].includes(version)) throw new Error(`Unsupported knowledge bank schema: ${version}.`);
  // Version 1 used SHA-256 text in every posting. The bank is derived, so
  // rebuild the old projection transactionally using compact integer body IDs.
  if (version === 1) db.exec('DROP TABLE body_terms; DROP TABLE label_terms; DROP TABLE chunks; DROP TABLE documents; DROP TABLE bodies; DROP TABLE metadata;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS documents(
      path TEXT PRIMARY KEY, source_hash TEXT NOT NULL, runtime TEXT NOT NULL,
      label_length INTEGER NOT NULL, chunk_fingerprint TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS documents_scope ON documents(runtime, path);
    CREATE TABLE IF NOT EXISTS bodies(
      id INTEGER PRIMARY KEY, hash TEXT NOT NULL UNIQUE, text TEXT NOT NULL, token_length INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS chunks(
      path TEXT NOT NULL REFERENCES documents(path) ON DELETE CASCADE,
      start_line INTEGER NOT NULL, end_line INTEGER NOT NULL,
      body_id INTEGER NOT NULL REFERENCES bodies(id),
      PRIMARY KEY(path, start_line, end_line)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS chunks_body ON chunks(body_id);
    CREATE TABLE IF NOT EXISTS body_terms(
      body_id INTEGER NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
      term TEXT NOT NULL, frequency INTEGER NOT NULL,
      PRIMARY KEY(body_id, term)
    ) STRICT, WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS body_terms_lookup ON body_terms(term, body_id);
    CREATE TABLE IF NOT EXISTS label_terms(
      path TEXT NOT NULL REFERENCES documents(path) ON DELETE CASCADE,
      term TEXT NOT NULL, frequency INTEGER NOT NULL,
      PRIMARY KEY(path, term)
    ) STRICT, WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS label_terms_lookup ON label_terms(term, path);
    PRAGMA user_version=${schemaVersion};
  `);
  return version === 1;
}

function metadata(db) {
  return Object.fromEntries(db.prepare('SELECT key,value FROM metadata').all().map(row => [row.key, row.value]));
}

function counts(db) {
  return db.prepare(`SELECT
    (SELECT count(*) FROM documents) AS documents,
    (SELECT count(*) FROM chunks) AS chunks,
    (SELECT count(*) FROM bodies) AS uniqueBodies,
    (SELECT count(*) FROM body_terms) AS bodyPostings,
    (SELECT count(*) FROM label_terms) AS labelPostings`).get();
}

function scopeCounts(db) {
  return db.prepare(`SELECT d.runtime, count(DISTINCT d.path) AS documents, count(c.path) AS chunks
    FROM documents d LEFT JOIN chunks c ON c.path=d.path GROUP BY d.runtime ORDER BY d.runtime`).all();
}

/** Materialized local read model. The source index and reviewed JSON remain
 * authoritative; the bank is updated transactionally and is safe to rebuild. */
export function syncKnowledgeBank(path, sourceIndexPath, index, scopeSignature, priorGeneration = null) {
  const stamp = knowledgeIndexStamp(sourceIndexPath);
  const db = openDatabase(path);
  let inTransaction = false;
  try {
    // WAL permits queries to continue reading the last complete generation.
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; BEGIN IMMEDIATE;');
    inTransaction = true;
    const migrated = schema(db);
    const prior = priorGeneration && !migrated ? metadata(db) : null;
    const reusableGeneration = prior && prior.indexStamp === priorGeneration.stamp
      && prior.indexedAt === priorGeneration.indexedAt
      && prior.scopeSignature === scopeSignature && prior.algorithm === lexicalAlgorithm;
    const old = new Map(db.prepare('SELECT path, source_hash, runtime, chunk_fingerprint FROM documents').all().map(row => [row.path, row]));
    const insertDocument = db.prepare('INSERT INTO documents(path, source_hash, runtime, label_length, chunk_fingerprint) VALUES(?,?,?,?,?)');
    const updateDocument = db.prepare('UPDATE documents SET source_hash=?,runtime=?,chunk_fingerprint=? WHERE path=?');
    const insertLabel = db.prepare('INSERT INTO label_terms(path,term,frequency) VALUES(?,?,?)');
    const selectBody = db.prepare('SELECT id,text FROM bodies WHERE hash=?');
    const insertBody = db.prepare('INSERT INTO bodies(hash,text,token_length) VALUES(?,?,?)');
    const insertTerm = db.prepare('INSERT INTO body_terms(body_id,term,frequency) VALUES(?,?,?)');
    const insertChunk = db.prepare('INSERT INTO chunks(path,start_line,end_line,body_id) VALUES(?,?,?,?)');
    const clearChunks = db.prepare('DELETE FROM chunks WHERE path=?');
    let reused = 0, updated = 0, reclassified = 0, newBodies = 0, removed = 0;
    let hashedChunks = 0, reusedChunkHashes = 0;
    const knownBodies = new Map();
    for (const document of index.documents) {
      const previous = old.get(document.path);
      old.delete(document.path);
      // The CLI has rechecked the current source and reused the exact old document.
      // Reuse its postings only when this transaction sees that same index generation.
      if (reusableGeneration && priorGeneration.documents.get(document.path) === document
        && previous?.source_hash === document.hash && previous.runtime === document.runtime) {
        reused++;
        reusedChunkHashes += document.chunks.length;
        continue;
      }
      hashedChunks += document.chunks.length;
      const chunks = document.chunks.map(chunk => ({ ...chunk, bodyHash: digest(chunk.text) }));
      const fingerprint = digest(JSON.stringify(chunks.map(({ start, end, bodyHash }) => [start, end, bodyHash])));
      if (previous?.source_hash === document.hash && previous.chunk_fingerprint === fingerprint) {
        if (previous.runtime !== document.runtime) {
          updateDocument.run(document.hash, document.runtime, fingerprint, document.path);
          reclassified++;
        }
        reused++;
        continue;
      }
      if (previous) {
        clearChunks.run(document.path);
        updateDocument.run(document.hash, document.runtime, fingerprint, document.path);
      } else {
        const label = frequencies(document.path);
        insertDocument.run(document.path, document.hash, document.runtime, label.length, fingerprint);
        for (const [term, frequency] of label.terms) insertLabel.run(document.path, term, frequency);
      }
      for (const chunk of chunks) {
        if (chunk.path !== document.path) throw new Error('Invalid knowledge chunk path.');
        if (knownBodies.has(chunk.bodyHash) && knownBodies.get(chunk.bodyHash).text !== chunk.text) throw new Error('Knowledge chunk hash collision.');
        if (!knownBodies.has(chunk.bodyHash)) {
          const body = selectBody.get(chunk.bodyHash);
          if (body && body.text !== chunk.text) throw new Error('Knowledge chunk hash collision.');
          let id = body?.id;
          if (!body) {
            const vector = frequencies(chunk.text);
            id = Number(insertBody.run(chunk.bodyHash, chunk.text, vector.length).lastInsertRowid);
            for (const [term, frequency] of vector.terms) insertTerm.run(id, term, frequency);
            newBodies++;
          }
          knownBodies.set(chunk.bodyHash, {id,text:chunk.text});
        }
        insertChunk.run(document.path, chunk.start, chunk.end, knownBodies.get(chunk.bodyHash).id);
      }
      updated++;
    }
    const remove = db.prepare('DELETE FROM documents WHERE path=?');
    for (const path of old.keys()) { remove.run(path); removed++; }
    db.exec('DELETE FROM bodies WHERE NOT EXISTS(SELECT 1 FROM chunks WHERE chunks.body_id=bodies.id)');
    const upsert = db.prepare('INSERT INTO metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    if (knowledgeIndexStamp(sourceIndexPath) !== stamp) throw new Error('Source index changed while updating the knowledge bank.');
    for (const [key, value] of Object.entries({ indexStamp: stamp, scopeSignature, indexedAt: index.indexedAt, algorithm: lexicalAlgorithm })) upsert.run(key, value);
    const totals = counts(db);
    if (totals.documents !== index.documents.length || totals.chunks !== index.documents.reduce((sum, item) => sum + item.chunks.length, 0)) throw new Error('Knowledge bank inventory does not match the source index.');
    upsert.run('counts', JSON.stringify(totals));
    upsert.run('scopeCounts', JSON.stringify(scopeCounts(db)));
    db.exec('COMMIT');
    inTransaction = false;
    // Reclaim the old text-key pages once after a successful migration.
    let compacted = false;
    if (migrated) try { db.exec('VACUUM; PRAGMA wal_checkpoint(TRUNCATE);'); compacted = true; } catch { /* Readers can keep the old pages until a later maintenance window. */ }
    return { status: 'available', schemaVersion, ...totals, reused, updated, removed, reclassified, newBodies, migrated, compacted, hashedChunks, reusedChunkHashes };
  } catch (error) {
    if (inTransaction) try { db.exec('ROLLBACK'); } catch { /* Preserve the original database failure. */ }
    throw error;
  } finally { db.close(); }
}

export function openKnowledgeBank(path, sourceIndexPath, scopeSignature) {
  if (!existsSync(path)) return null;
  const db = openDatabase(path, true);
  try {
    db.exec('BEGIN');
    if (db.prepare('PRAGMA user_version').get().user_version !== schemaVersion) throw new Error('Knowledge bank schema requires reindexing.');
    const meta = metadata(db);
    if (meta.indexStamp !== knowledgeIndexStamp(sourceIndexPath) || meta.scopeSignature !== scopeSignature || meta.algorithm !== lexicalAlgorithm || typeof meta.indexedAt!=='string' || !Number.isFinite(Date.parse(meta.indexedAt))) {
      db.close();
      return null;
    }
    return {
      db, indexedAt: meta.indexedAt, counts: meta.counts ? JSON.parse(meta.counts) : null, scopes: meta.scopeCounts ? JSON.parse(meta.scopeCounts) : null,
      close: () => db.close(),
      text: bodyHash => {
        const row = db.prepare('SELECT text FROM bodies WHERE hash=?').get(bodyHash);
        if (!row) throw new Error('Indexed knowledge body is unavailable.');
        return row.text;
      },
    };
  } catch (error) { db.close(); throw error; }
}

export function knowledgeScopeSignature(config) {
  return digest(JSON.stringify({policy:'functional-catalog-scope/1',runtimes:config.runtimes.map(({ id, app, root }) => [id, app, root ?? null])}));
}

export function knowledgeBankStatus(path, sourceIndexPath, scopeSignature) {
  const bank = openKnowledgeBank(path, sourceIndexPath, scopeSignature);
  if (!bank) return { status: 'unavailable', reason: 'missing-or-stale-index' };
  try {
    const names = ['documents','chunks','uniqueBodies','bodyPostings','labelPostings'];
    const totals = bank.counts && names.every(name=>Number.isSafeInteger(bank.counts[name])&&bank.counts[name]>=0) ? bank.counts : counts(bank.db);
    const scopes = Array.isArray(bank.scopes)&&bank.scopes.every(item=>typeof item.runtime==='string'&&Number.isSafeInteger(item.documents)&&Number.isSafeInteger(item.chunks)&&item.documents>=0&&item.chunks>=0) ? bank.scopes : scopeCounts(bank.db);
    return { status: 'available', schemaVersion, indexedAt: bank.indexedAt, ...Object.fromEntries(names.map(name=>[name,totals[name]])), scopes: scopes.map(({runtime,documents,chunks})=>({runtime,documents,chunks})), databaseBytes: statSync(path).size };
  }
  finally { bank.close(); }
}

/** Repository read-only monitoring uses the same config discovery and scope seal as the CLI. */
export function inspectRepositoryKnowledgeBank(root) {
  const localPath = name => {
    let path = root;
    for (const part of ['.orbit','cache','knowledge',name]) {
      path = resolve(path,part);
      if (!existsSync(path)) return path;
      if (lstatSync(path).isSymbolicLink()) throw new Error('Knowledge bank cache contains a symbolic link.');
    }
    return path;
  };
  const index = localPath('index.json'), bank = localPath('bank.sqlite');
  if (!existsSync(index)||!existsSync(bank)) return {status:'unavailable',reason:'missing-or-stale-index'};
  const config=loadWorkspaceConfig(root),status=knowledgeBankStatus(bank,index,knowledgeScopeSignature(config));
  const allowed=new Set(['shared',...config.runtimes.map(runtime=>runtime.id)]);
  if(status.status==='available'&&status.scopes.some(scope=>!allowed.has(scope.runtime)))return {status:'unavailable',reason:'invalid-scope-inventory'};
  return status;
}

/** Inventory queries require identities and chunk counts, without reading the indexed bodies. */
export function knowledgeBankDocuments(bank, runtime, all) {
  const where = all ? '' : "WHERE d.runtime IN (?, 'shared')";
  return bank.db.prepare(`SELECT d.path,d.source_hash AS hash,d.runtime,count(c.path) AS chunkCount
    FROM documents d LEFT JOIN chunks c ON c.path=d.path ${where}
    GROUP BY d.path ORDER BY d.path`).all(...(all?[]:[runtime]));
}

function canonicalOrder(a, b) {
  return Number(b.path.startsWith('packages/')) - Number(a.path.startsWith('packages/')) || a.path.localeCompare(b.path) || a.start - b.start;
}

/** The same scoped aliases, term frequencies, corpus length and ranking as the
 * JSON reader. Bodies are fetched only as candidates enter the output budget. */
export function rankKnowledgeBank(bank, query, { runtime, all, pathPrefix, recordDocuments, functionalReviews=new Map() }) {
  const { db } = bank;
  const groups = new Map();
  const include = alias => {
    const group = groups.get(alias.bodyHash) ?? [];
    group.push(alias);
    groups.set(alias.bodyHash, group);
  };
  const clauses = [], params = [];
  if (!all) { clauses.push("d.runtime IN (?, 'shared')"); params.push(runtime); }
  if (pathPrefix) { clauses.push('(d.path=? OR instr(d.path,?)=1)'); params.push(pathPrefix, `${pathPrefix}/`); }
  const selected = db.prepare(`SELECT c.path,c.start_line AS start,c.end_line AS end,c.body_id AS bodyId,b.hash AS bodyHash,
      d.source_hash AS hash,d.runtime,d.label_length AS labelLength,b.token_length AS bodyLength
      FROM chunks c JOIN documents d ON d.path=c.path JOIN bodies b ON b.id=c.body_id
      ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''} ORDER BY c.path,c.start_line,c.end_line`).all(...params);
  selected.sort((a,b)=>(a.path<b.path?-1:a.path>b.path?1:0)||a.start-b.start||a.end-b.end);
  for (const alias of selected) if(knowledgeContract.functionalCatalogScope(alias.path)===undefined||functionalReviews.has(alias.path))include(alias);
  for (const document of recordDocuments) {
    if ((!all && document.runtime !== runtime && document.runtime !== 'shared') || (pathPrefix && document.path !== pathPrefix && !document.path.startsWith(`${pathPrefix}/`))) continue;
    const label = frequencies(document.path);
    for (const chunk of document.chunks) {
      const body = frequencies(chunk.text);
      include({ ...chunk, hash: document.hash, runtime: document.runtime, bodyHash: digest(chunk.text), labelLength: label.length, bodyLength: body.length, recordTerms: [label.terms, body.terms] });
    }
  }
  const entries = [], bodies = new Map(), labels = new Map();
  for (const group of groups.values()) {
    group.sort(canonicalOrder);
    const [canonical, ...aliases] = group;
    const { labelLength, bodyLength, bodyId, recordTerms, ...chunk } = canonical;
    const document = { id: `${chunk.path}:${chunk.start}:${chunk.end}`, chunk: { ...chunk, equivalentSources: aliases.map(({ path, start, end, hash, runtime }) => ({ path, start, end, hash, runtime })) } };
    const entry = { document, length: labelLength + bodyLength, frequencies: new Map() };
    if (recordTerms) {
      for (const terms of recordTerms) for (const [term, count] of terms) entry.frequencies.set(term, (entry.frequencies.get(term) ?? 0) + count);
    } else {
      bodies.set(bodyId, entry);
      const sameLabel = labels.get(chunk.path) ?? [];
      sameLabel.push(entry);
      labels.set(chunk.path, sameLabel);
    }
    entries.push(entry);
  }
  const bodyTerms = db.prepare('SELECT body_id,frequency FROM body_terms WHERE term=?');
  const labelTerms = db.prepare('SELECT path,frequency FROM label_terms WHERE term=?');
  const add = (entry, term, count) => entry.frequencies.set(term, (entry.frequencies.get(term) ?? 0) + count);
  for (const term of new Set(lexicalWords(query))) {
    for (const row of bodyTerms.iterate(term)) { const entry = bodies.get(row.body_id); if (entry) add(entry, term, row.frequency); }
    for (const row of labelTerms.iterate(term)) for (const entry of labels.get(row.path) ?? []) add(entry, term, row.frequency);
  }
  return rankLexicalFrequencies(query, entries, { tieBreak: (left, right) => left.chunk.path.localeCompare(right.chunk.path) || left.chunk.start - right.chunk.start })
    .map(({ document, score }) => ({ ...document.chunk, score }));
}
