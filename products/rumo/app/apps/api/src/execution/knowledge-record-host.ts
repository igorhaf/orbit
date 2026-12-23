import {HistoricalKnowledgeUnavailable,type CurrentKnowledgeRecord,type KnowledgeRecordAccess} from '../ports/knowledge-record-access';
export {HistoricalKnowledgeUnavailable} from '../ports/knowledge-record-access';
import {compareNormativeKnowledge,unmatchedSemanticStatements} from './knowledge-semantics';
import { existsSync } from 'node:fs';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashContextText, hashContextValue, type ContextSource } from './context-manifest';
import { safePath, redactContext } from './security';
import type { KnowledgeRecord } from './knowledge-record-contract';
import { chunkLexical, rankLexical } from './knowledge-lexical-loader';
import { historicalKnowledgeRequest,type HistoricalKnowledgeRequest,type HistoricalKnowledgeResult } from './knowledge-history-contract';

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
export const functionalKnowledgeGraph = recordContractModule.functionalKnowledgeGraph;

export function assertFunctionalCatalogScope(path:string,runtime:string){
  const scope=recordContractModule.functionalCatalogScope(path);
  if(scope!==undefined&&scope!==runtime)throw new Error('Catálogo funcional de outro produto ou escopo inválido.');
}

export async function readScopedKnowledgeResource(root:string,path:string,runtime:string,maxFileBytes=64_000){
  assertFunctionalCatalogScope(path,runtime);
  const actual=await safePath(root,path,'file',maxFileBytes);
  assertFunctionalCatalogScope(actual,runtime);
  const text=await readFile(actual,'utf8');
  if(Buffer.byteLength(text)>maxFileBytes)throw new Error('Recurso excede o limite de leitura autorizado.');
  return text;
}

function recordIdentity(reference: string, runtime: string) {
  const parts = reference.split('/');
  if (parts.length !== 2 || (parts[0] !== 'shared' && parts[0] !== runtime)) throw new Error('Escopo de registro de conhecimento inválido.');
  return { scope: parts[0], key: parts[1], directory: recordDirectory(parts[0], parts[1]) };
}

export function assertKnowledgeRecordReference(reference: string, runtime: string) {
  recordIdentity(reference, runtime);
}

// Only digest-named history entries use the structured record limit.
const recordByteLimit=1_000_000;
async function physicalPath(root: string, path: string, kind: 'file' | 'directory') {
  const target = await safePath(root, path, kind, recordByteLimit);
  if (target !== resolve(await realpath(root), path)) throw new Error('Registro de conhecimento ou referência por link simbólico.');
  return target;
}

async function readKnowledgeReference(root: string, path: string, runtime:string) {
  assertFunctionalCatalogScope(path,runtime);
  if (!isKnowledgeReferencePath(path)) throw new Error('Referência de conhecimento reservada ou inválida.');
  // Match the CLI source size limit while retaining the ordinary context
  // resource limit for all agent-readable files.
  const expected = resolve(await realpath(root), path), actual = await realpath(expected);
  if (actual !== expected) throw new Error('Referência de conhecimento por link simbólico.');
  assertFunctionalCatalogScope(actual,runtime);
  const info = await stat(actual);
  if (!info.isFile() || info.size > 1_000_000) throw new Error('Referência de conhecimento excede o limite de leitura.');
  const raw = await readFile(actual, 'utf8');
  if (Buffer.byteLength(raw) > 1_000_000) throw new Error('Referência de conhecimento excede o limite de leitura.');
  return raw;
}

async function referenceHash(root:string,path:string,runtime:string){
  return hashContextText(await readKnowledgeReference(root,path,runtime));
}

/** The reviewed structured catalog can exceed 64 KB. Its body is consumed only
 * by the graph projection after exact scope and digest validation. */
export async function readReviewedFunctionalCatalog(root:string,runtime:string,expectedHash:string){
  const path=`${functionalCatalogDirectory(runtime)}/catalog.json`;
  const raw=await readKnowledgeReference(root,path,runtime);
  if(hashContextText(raw)!==expectedHash)throw new Error('O grafo funcional mudou durante a preparação.');
  return raw;
}

type VerifiedRecordFile = { record: KnowledgeRecord; path: string; raw: string };
/** Resolve the exact immutable chain once for either current or explicitly historical retrieval. */
async function readVerifiedHistory(root:string,reference:string,runtime:string):Promise<VerifiedRecordFile[]> {
  const {scope,key,directory}=recordIdentity(reference,runtime);
  const target=await physicalPath(root,directory,'directory');
  const entries=(await readdir(target)).filter(name=>/^[a-f0-9]{64}\.json$/.test(name));
  if(entries.length>4096)throw new Error('Histórico de conhecimento excede o limite de leitura.');
  const history:VerifiedRecordFile[]=[];
  let bytes=0;
  for(const name of entries.sort()){
    const path=`${directory}/${name}`,file=await physicalPath(root,path,'file');
    const info=await stat(file);
    if(info.size>recordByteLimit||bytes+info.size>16_000_000)throw new Error('Histórico de conhecimento excede o limite de leitura.');
    const raw=await readFile(file,'utf8'),rawBytes=Buffer.byteLength(raw);bytes+=rawBytes;
    if(rawBytes>recordByteLimit||bytes>16_000_000)throw new Error('Histórico de conhecimento excede o limite de leitura.');
    history.push({path,raw,record:verifyKnowledgeRecord(JSON.parse(raw),scope,key,name.slice(0,-5))});
  }
  history.sort((a,b)=>a.record.revision-b.record.revision);
  verifyKnowledgeHistory(history.map(item=>item.record));
  return history;
}

function reviewedStatements(item:VerifiedRecordFile):CurrentKnowledgeRecord {
  const {lines,start,end}=recordContractModule.reviewedStatementLines(item.raw,item.record);
  return {record:item.record,path:item.path,rawHash:hashContextText(item.raw),text:redactContext(lines.map((line,index)=>index>start&&index<end?line:'').join('\n'))};
}

/** Resolve one explicitly configured key, preserving the project root boundary.
 * Missing or obsolete sources omit optional knowledge for new executions. */
export async function readCurrentKnowledgeRecord(root: string, reference: string, runtime: string, baselineDigest?: string, includeSemanticCandidates=false): Promise<CurrentKnowledgeRecord | null> {
  const { scope } = recordIdentity(reference, runtime);
  try {
    const history=await readVerifiedHistory(root,reference,runtime);
    const latest = history.at(-1);
    if (!latest) return null;
    for (const source of [...latest.record.sources, ...latest.record.context]) {
      if (await referenceHash(root, source.path,scope) !== source.hash) return null;
    }
    const result = reviewedStatements(latest);
    if (baselineDigest && baselineDigest !== latest.record.digest) {
      const baseline = history.find(item => item.record.digest === baselineDigest)?.record;
      if (baseline) {
        // Keep authoritative statements, their order, and every evidence reference.
        // Delivery identity and baseline receipt metadata are independent of this material.
        const knowledgeContentHash = (record: KnowledgeRecord) => hashContextValue({category:record.category,authority:record.authority,statements:record.statements,sources:record.sources,context:record.context});
        result.comparison = {reference,baselineDigest,observedDigest:latest.record.digest,baselineContentHash:knowledgeContentHash(baseline),observedContentHash:knowledgeContentHash(latest.record)};
        if(result.comparison.baselineContentHash!==result.comparison.observedContentHash){
          const semantic=compareNormativeKnowledge(baseline,latest.record);
          result.comparison.semantic=semantic;
          if(includeSemanticCandidates&&semantic.unresolvedStatements>0&&!semantic.conflicts.length){
            const unmatched=unmatchedSemanticStatements(baseline,latest.record);
            if(unmatched.baseline.length&&unmatched.observed.length)result.semanticCandidates={reference,baselineDigest,observedDigest:latest.record.digest,...unmatched};
          }
        }
      }
    }
    return result;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** Historical statements never pass current-authority checks or return original source bodies. */
export async function searchHistoricalKnowledgeRecord(root:string,runtime:string,request:HistoricalKnowledgeRequest):Promise<HistoricalKnowledgeResult> {
  if(!historicalKnowledgeRequest(request))throw new Error('Consulta histórica inválida.');
  const {reference,query,limit}=request;
  let history:VerifiedRecordFile[];
  try{history=await readVerifiedHistory(root,reference,runtime)}catch(error){
    if((error as NodeJS.ErrnoException).code==='ENOENT')throw new HistoricalKnowledgeUnavailable('Versão histórica indisponível.');throw error;
  }
  const selected=history.find(item=>'revision' in request?item.record.revision===request.revision:item.record.digest===request.digest);
  if(!selected)throw new HistoricalKnowledgeUnavailable('Versão histórica indisponível.');
  const scope=recordIdentity(reference,runtime).scope;
  for(const item of [...selected.record.sources,...selected.record.context]){
    if(!isKnowledgeReferencePath(item.path))throw new Error('Referência histórica reservada ou inválida.');
    assertFunctionalCatalogScope(item.path,scope);
  }
  const {record,rawHash,text}=reviewedStatements(selected);
  const chunks=chunkLexical(text,{maxBytes:1200,maxChunks:64}).chunks;
  const ranked=rankLexical(query,chunks.map(chunk=>({...chunk,id:`${record.digest}:${chunk.startLine}`})),{tieBreak:(a,b)=>a.startLine-b.startLine});
  const baseline=record.baseline as Record<string,unknown>|null,delivery=record.delivery as Record<string,unknown>|null;
  const baselineCommit=typeof baseline?.commit==='string'&&/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(baseline.commit)?baseline.commit:null;
  const reviewFingerprint=typeof delivery?.reviewFingerprint==='string'&&/^[a-f0-9]{64}$/.test(delivery.reviewFingerprint)?delivery.reviewFingerprint:null;
  return {schemaVersion:1 as const,mode:'historical-reference-only' as const,trust:'historical' as const,validity:'not-revalidated' as const,
    reference,revision:record.revision,digest:record.digest,recordHash:rawHash,baselineCommit,reviewFingerprint,
    found:ranked.length,results:ranked.slice(0,limit).map(({document,score})=>({startLine:document.startLine,endLine:document.endLine,text:document.text,bodyHash:hashContextText(document.text),score}))};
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

/** Immutable host adapter shared by all product composition roots. */
export const knowledgeRecordAccess:KnowledgeRecordAccess=Object.freeze({
  isKnowledgeReferencePath,assertFunctionalCatalogScope,assertKnowledgeRecordReference,functionalCatalogDirectory,functionalKnowledgeGraph,
  readScopedKnowledgeResource,readCurrentKnowledgeRecord,readReviewedFunctionalCatalog,searchHistoricalKnowledgeRecord,assertCurrentKnowledgeRecordSource,
});
