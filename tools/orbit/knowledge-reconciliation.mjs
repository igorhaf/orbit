import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { safePath } from './shared.mjs';
import contractModule from '../../packages/orbit-core/src/execution/knowledge-record-contract.js';

const digest = value => createHash('sha256').update(value).digest('hex');
const contract = contractModule.createKnowledgeRecordContract(value => digest(JSON.stringify(value)));
const { recordRoot, recordDirectory, verifyKnowledgeRecord, verifyKnowledgeHistory, buildKnowledgeRecord } = contract;
export { recordRoot, recordDirectory, buildKnowledgeRecord };
const identifier = /^[a-z0-9][a-z0-9_-]{0,79}$/;
const sha = /^[a-f0-9]{64}$/;

function readRecord(root, path, runtime, key) {
  const target = safePath(root, path);
  const stat = lstatSync(target);
  if (!stat.isFile() || stat.size > 1_000_000) throw new Error('Invalid knowledge record file.');
  const raw = readFileSync(target, 'utf8');
  const expectedDigest = path.split('/').at(-1).slice(0, -5);
  const record = verifyKnowledgeRecord(JSON.parse(raw), runtime, key, expectedDigest);
  return { path, hash: digest(raw), record };
}

function directoryEntries(root, path) {
  const target = safePath(root, path);
  if (!existsSync(target)) return [];
  if (!lstatSync(target).isDirectory()) throw new Error('Invalid knowledge record directory.');
  return readdirSync(target, { withFileTypes: true });
}

export function readRecordHistory(root, runtime, key) {
  const directory = recordDirectory(runtime, key);
  const history = directoryEntries(root, directory)
    .filter(entry => /^[a-f0-9]{64}\.json$/.test(entry.name))
    .map(entry => readRecord(root, `${directory}/${entry.name}`, runtime, key))
    .sort((a, b) => a.record.revision - b.record.revision);
  verifyKnowledgeHistory(history.map(item => item.record));
  return history;
}

/** Call under the per-key lock so two revisions cannot have the same parent. */
export function persistKnowledgeRecord(root, record) {
  const path = `${recordDirectory(record.runtime, record.key)}/${record.digest}.json`;
  const target = safePath(root, path);
  if (existsSync(target)) {
    readRecord(root, path, record.runtime, record.key);
    return path;
  }
  mkdirSync(dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
    renameSync(temporary, target);
  } finally { if (existsSync(temporary)) rmSync(temporary); }
  return path;
}

export function collectKnowledgeRecords(root, runtimes, observeSource, includeHistory = false) {
  const records = [];
  for (const runtime of [...new Set(runtimes)].sort()) {
    if (!identifier.test(runtime)) throw new Error('Invalid knowledge runtime.');
    for (const entry of directoryEntries(root, `${recordRoot}/${runtime}`).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory() || !identifier.test(entry.name)) continue;
      const history = readRecordHistory(root, runtime, entry.name);
      for (const item of includeHistory ? history : history.slice(-1)) {
        const latest = item === history.at(-1);
        const sourceObservations = latest ? [...item.record.sources, ...item.record.context].map(source => {
          const observedHash = observeSource(source.path, runtime);
          return { path: source.path, expectedHash: source.hash, observedHash,
            status: !sha.test(observedHash || '') ? 'unavailable' : observedHash === source.hash ? 'current' : 'changed' };
        }) : [];
        const staleSources = sourceObservations.filter(source => source.status !== 'current').map(source => source.path);
        records.push({ ...item, status: !latest ? 'historical' : staleSources.length ? 'stale' : 'current', staleSources: [...new Set(staleSources)].sort(), sourceObservations });
      }
    }
  }
  return records;
}
