import { existsSync } from 'node:fs';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashContextText, type ContextSource } from './context-manifest';
import { safePath, redactContext } from './security';
import type { KnowledgeRecord } from './knowledge-record-contract';

const asset = [resolve(__dirname, 'knowledge-record-contract.js'), resolve(__dirname, '../../src/execution/knowledge-record-contract.js')].find(existsSync);
if (!asset) throw new Error('Knowledge record contract asset unavailable.');
const recordContractModule = createRequire(__filename)(asset) as typeof import('./knowledge-record-contract');
export const knowledgeRecordContract = recordContractModule.createKnowledgeRecordContract(value => hashContextText(JSON.stringify(value)));
const { recordRoot, recordDirectory, verifyKnowledgeRecord, verifyKnowledgeHistory } = knowledgeRecordContract;
const forbidden = /(^|\/)(?:\.env(?:\..*)?|\.git|\.ssh|\.codex|\.next|data|backups?|sessions?|state|snapshots|dist|build|coverage|node_modules|cache|caches|logs?|\.cache|auth(?:\..*)?|credentials?(?:\..*)?|secrets?(?:\..*)?|[^/]*\.(?:pem|key|p12|pfx))(?:\/|$)/i;

export function isKnowledgeReferencePath(path: string) {
  return !/(?:^|\/)\.orbit\/(?:local|validations)(?:\/|$)/i.test(path) &&
    /\.(md|mdx|txt|rst|ts|tsx|js|jsx|mjs|cjs|json|yaml|yml|sql|css)$/i.test(path) &&
    !path.startsWith('/') && !path.includes('\\') && !path.split('/').some(part => part === '..' || part === '.' || !part) &&
    !forbidden.test(path) && !path.split('').some(character => '*?[]{}'.includes(character)) &&
    path !== recordRoot && !path.startsWith(`${recordRoot}/`);
}

export const functionalCatalogDirectory = recordContractModule.functionalCatalogDirectory;

export function assertFunctionalCatalogScope(path:string,runtime:string){
  const scope=recordContractModule.functionalCatalogScope(path);
  if(scope!==undefined&&scope!==runtime)throw new Error('Catálogo funcional de outro produto ou escopo inválido.');
}

export async function readScopedKnowledgeResource(root:string,path:string,runtime:string){
  assertFunctionalCatalogScope(path,runtime);
  const actual=await safePath(root,path);
  assertFunctionalCatalogScope(actual,runtime);
  return readFile(actual,'utf8');
}

function recordIdentity(reference: string, runtime: string) {
  const parts = reference.split('/');
  if (parts.length !== 2 || (parts[0] !== 'shared' && parts[0] !== runtime)) throw new Error('Escopo de registro de conhecimento inválido.');
  return { scope: parts[0], key: parts[1], directory: recordDirectory(parts[0], parts[1]) };
}

export function assertKnowledgeRecordReference(reference: string, runtime: string) {
  recordIdentity(reference, runtime);
}

async function physicalPath(root: string, path: string, kind: 'file' | 'directory') {
  const target = await safePath(root, path, kind);
  if (target !== resolve(await realpath(root), path)) throw new Error('Registro de conhecimento ou referência por link simbólico.');
  return target;
}

async function referenceHash(root: string, path: string, runtime:string) {
  assertFunctionalCatalogScope(path,runtime);
  if (!isKnowledgeReferencePath(path)) throw new Error('Referência de conhecimento reservada ou inválida.');
  // References contribute only a digest. Match the CLI's source size limit,
  // while record bodies themselves retain the existing context file limit.
  const expected = resolve(await realpath(root), path), actual = await realpath(expected);
  if (actual !== expected) throw new Error('Referência de conhecimento por link simbólico.');
  assertFunctionalCatalogScope(actual,runtime);
  const info = await stat(actual);
  if (!info.isFile() || info.size > 1_000_000) throw new Error('Referência de conhecimento excede o limite de leitura.');
  const raw = await readFile(actual, 'utf8');
  if (Buffer.byteLength(raw) > 1_000_000) throw new Error('Referência de conhecimento excede o limite de leitura.');
  return hashContextText(raw);
}

type CurrentKnowledgeRecord = { record: KnowledgeRecord; path: string; rawHash: string; text: string };

/** Resolve one explicitly configured key, preserving the project root boundary.
 * Missing or obsolete sources omit optional knowledge for new executions. */
export async function readCurrentKnowledgeRecord(root: string, reference: string, runtime: string): Promise<CurrentKnowledgeRecord | null> {
  const { scope, key, directory } = recordIdentity(reference, runtime);
  try {
    const target = await physicalPath(root, directory, 'directory');
    const entries = (await readdir(target)).filter(name => /^[a-f0-9]{64}\.json$/.test(name));
    if (entries.length > 4096) throw new Error('Histórico de conhecimento excede o limite de leitura.');
    const history: { record: KnowledgeRecord; path: string; raw: string }[] = [];
    let bytes = 0;
    for (const name of entries.sort()) {
      const path = `${directory}/${name}`, raw = await readFile(await physicalPath(root, path, 'file'), 'utf8');
      bytes += Buffer.byteLength(raw);
      if (bytes > 16_000_000) throw new Error('Histórico de conhecimento excede o limite de leitura.');
      history.push({ path, raw, record: verifyKnowledgeRecord(JSON.parse(raw), scope, key, name.slice(0, -5)) });
    }
    history.sort((a, b) => a.record.revision - b.record.revision);
    verifyKnowledgeHistory(history.map(item => item.record));
    const latest = history.at(-1);
    if (!latest) return null;
    for (const source of [...latest.record.sources, ...latest.record.context]) {
      if (await referenceHash(root, source.path,scope) !== source.hash) return null;
    }
    // Preserve logical file line positions while exposing only the reviewed statements.
    const lines = latest.raw.split('\n');
    const start = lines.findIndex(line => line === '  "statements": [');
    const end = lines.findIndex((line, index) => index > start && line === '  ],');
    if (start < 0 || end < 0) throw new Error('Formato de registro de conhecimento não suportado.');
    return { record: latest.record, path: latest.path, rawHash: hashContextText(latest.raw),
      text: redactContext(lines.map((line, index) => index > start && index < end ? line : '').join('\n')) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** Enforce current record identity on every reauthorized source read, including Bridge reads. */
export async function assertCurrentKnowledgeRecordSource(root: string, source: ContextSource) {
  const reference = source.provenance?.knowledgeRecordReference;
  const digest = source.provenance?.knowledgeRecordDigest;
  if (source.origin !== 'project_file' || typeof reference !== 'string' || typeof digest !== 'string') throw new Error('Identidade de registro de conhecimento inválida.');
  const current = await readCurrentKnowledgeRecord(root, reference, source.scope.runtimeId);
  const linkedOverview=source.type==='functional_catalog'&&source.logicalPath===`${functionalCatalogDirectory(source.scope.runtimeId)}/overview.md`;
  const expectedHash=linkedOverview?current?.record.context.find(item=>item.path===source.logicalPath)?.hash:current?.rawHash;
  if (!current || current.record.digest !== digest || (!linkedOverview&&current.path !== source.logicalPath) || !expectedHash || expectedHash !== source.provenance?.rawHash ||
      current.record.revision !== source.provenance?.knowledgeRecordRevision || current.record.authority !== source.provenance?.knowledgeRecordAuthority) {
    throw new Error('O registro de conhecimento mudou ou está obsoleto.');
  }
}
