import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {execFileSync} from 'node:child_process';
import { safePath } from './shared.mjs';
import {knowledgeContract as contractModule} from './core-knowledge.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const contract = contractModule.createKnowledgeRecordContract(value => digest(JSON.stringify(value)));
const {verifyKnowledgeRecord,verifyKnowledgeHistory,buildKnowledgeRecord}=contract;
const recordRoot='.orbit/knowledge/wiki/records';
function recordDirectory(runtime,key){
  contract.recordDirectory(runtime,key);
  return recordRoot+'/'+runtime+'/'+key;
}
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

// Only explicit history readers open Git objects from the pre-archive commit.
// Neither the normal index nor the history reader scans the external backup.
function migration(root){
  const path=safePath(root,'control/knowledge-history.json');
  if(!existsSync(path))return null;
  const data=JSON.parse(readFileSync(path,'utf8'));
  if(!/^[0-9a-f]{40}$/.test(data.commit)||!data.tips)throw Error('Invalid knowledge cutover');
  return data;
}

function activeHistory(root,runtime,key,cutover){
  const directory=recordDirectory(runtime,key);
  const history=directoryEntries(root,directory).filter(e=>/^[a-f0-9]{64}\.json$/.test(e.name))
    .map(e=>readRecord(root,directory+'/'+e.name,runtime,key)).sort((a,b)=>a.record.revision-b.record.revision);
  const pin=cutover?.tips[runtime+'/'+key];
  if(!pin)verifyKnowledgeHistory(history.map(item=>item.record));
  else{
    if(typeof pin.retained!=='boolean'||!Number.isSafeInteger(pin.revision)||pin.revision<1||!sha.test(pin.digest))
      throw Error('Invalid knowledge history anchor');
    if(pin.retained&&(history[0]?.record.digest!==pin.digest||history[0].record.revision!==pin.revision))
      throw Error('Missing retained knowledge receipt');
    let previous=pin;
    for(const {record} of history.slice(pin.retained?1:0)){
      if(record.revision!==previous.revision+1||record.previousDigest!==previous.digest)
        throw Error('Interrupted knowledge history');
      previous=record;
    }
  }
  return history;
}

export function readRecordHistory(root,runtime,key){
  const cutover=migration(root),active=activeHistory(root,runtime,key,cutover);
  const pin=cutover?.tips[runtime+'/'+key];
  if(!pin)return active;
  const directory=contract.recordDirectory(runtime,key);
  const git=(args,input)=>execFileSync('/usr/bin/git',args,{cwd:root,stdio:'pipe',input,encoding:'utf8',
    env:{PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1'},
    maxBuffer:32*1024*1024,timeout:20000});
  const files=git(['ls-tree','-r','--name-only','-z',cutover.commit,'--',directory]).split('\0').filter(Boolean);
  if(files.length!==pin.revision||files.some(path=>!path.startsWith(directory+'/')||!/^[a-f0-9]{64}\.json$/.test(path.slice(directory.length+1))))
    throw Error('Incomplete archived knowledge history');
  const blobs=Buffer.from(git(['cat-file','--batch'],files.map(path=>cutover.commit+':'+path+'\n').join('')));
  let offset=0;
  const history=files.map(path=>{
    const end=blobs.indexOf(10,offset);
    const match=/^[a-f0-9]{40} blob ([0-9]+)$/.exec(blobs.toString('ascii',offset,end));
    if(!match||Number(match[1])>1_000_000)throw Error('Invalid archived knowledge blob');
    offset=end+1+Number(match[1])+1;
    const raw=blobs.toString('utf8',end+1,offset-1);
    const record=verifyKnowledgeRecord(JSON.parse(raw),runtime,key,path.slice(-69,-5));
    const item={path,hash:digest(raw),record,archived:true};
    Object.defineProperty(item,'raw',{value:raw});
    return item;
  }).sort((a,b)=>a.record.revision-b.record.revision);
  if(history.at(-1)?.record.digest!==pin.digest)throw Error('Archived knowledge tip mismatch');
  if(pin.retained)history.pop();
  history.push(...active);
  verifyKnowledgeHistory(history.map(item=>item.record));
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

/** Reviewed OKE records constrain a known scaffold input by hash. Their prose
 * remains reference data and is never interpolated into generated files. */
export function reviewedSharedKnowledge(root, requiredPaths, requestedReference, defaultReference) {
  const reference = requestedReference || defaultReference;
  if (!/^shared\/[a-z0-9][a-z0-9_-]{0,79}$/.test(reference)) throw new Error('Registro OKE revisado precisa ter escopo shared e uma chave válida.');
  const [, key] = reference.split('/');
  const directory = recordDirectory('shared',key);
  if (!existsSync(safePath(root, directory))) {
    if (requestedReference) throw new Error(`Registro OKE solicitado indisponível: ${reference}.`);
    return { status: 'unavailable', reference, reason: 'record-missing' };
  }
  const history = activeHistory(root,'shared',key,migration(root));
  const item = history.at(-1);
  if (!item) {
    if (requestedReference) throw new Error(`Registro OKE solicitado indisponível: ${reference}.`);
    return { status: 'unavailable', reference, reason: 'record-missing' };
  }
  const sources = [...item.record.sources, ...item.record.context];
  const required = requiredPaths.map(path => sources.find(source => source.path === path));
  if (required.some(source => !source)) {
    if (requestedReference) throw new Error(`Registro OKE não referencia as fontes requeridas: ${requiredPaths.filter((_, index) => !required[index]).join(', ')}.`);
    return { status: 'unavailable', reference, reason: 'catalog-not-reviewed' };
  }
  const stale = [];
  for (const source of sources) {
    if (!/^(?:packages\/|tools\/orbit\/|Data Doc\/)/.test(source.path) || contractModule.functionalCatalogScope(source.path)!==undefined || source.path.startsWith(recordRoot+'/') || /(^|\/)(?:data|backups?|sessions?|credentials?|secrets?|\.env(?:\.|$)|\.git)(?:\/|$)/i.test(source.path)) throw new Error(`Referência OKE fora do escopo compartilhado: ${source.path}.`);
    const target = safePath(root, source.path);
    if (!existsSync(target) || !lstatSync(target).isFile() || lstatSync(target).size > 1_000_000 || digest(readFileSync(target)) !== source.hash) stale.push(source.path);
  }
  if (stale.length) {
    if (requestedReference) throw new Error(`Registro OKE solicitado obsoleto: ${reference}; fontes: ${stale.join(', ')}.`);
    return { status: 'unavailable', reference, reason: 'stale-sources', staleSources: stale };
  }
  return { status: 'current', reference, revision: item.record.revision, digest: item.record.digest, recordHash: item.hash, sources: required.map(source => ({ path: source.path, sha256: source.hash })), authority: item.record.authority };
}

export function collectKnowledgeRecords(root, runtimes, observeSource, includeHistory = false) {
  const records = [],cutover=migration(root);
  for (const runtime of [...new Set(runtimes)].sort()) {
    if (!identifier.test(runtime)) throw new Error('Invalid knowledge runtime.');
    const keys=new Set(directoryEntries(root,recordRoot+'/'+runtime).filter(e=>e.isDirectory()&&identifier.test(e.name)).map(e=>e.name));
    for(const ref of Object.keys(cutover?.tips??{})){
      const [scope,key]=ref.split('/');
      if(scope===runtime&&(includeHistory||cutover.tips[ref].retained))keys.add(key);
    }
    for(const key of [...keys].sort()){
      const history=includeHistory?readRecordHistory(root,runtime,key):activeHistory(root,runtime,key,cutover);
      for (const item of includeHistory ? history : history.slice(-1)) {
        const latest = !item.archived && item === history.at(-1);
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

/** Group stale sources by both revisions so records can share one evidence review. */
export function planKnowledgeReview(records,limit=100){
  if(!Number.isSafeInteger(limit)||limit<1||limit>1000)throw new Error('Knowledge review limit must be between 1 and 1000.');
  const groups=new Map(),pending=[];
  let sourceReferences=0,current=0;
  for(const item of records){
    if(item.status==='current'){current++;continue;}
    if(item.status!=='stale')continue;
    const {runtime,key,revision,digest:recordDigest}=item.record,reference=`${runtime}/${key}`,ids=new Set();
    const changes=item.sourceObservations.filter(source=>source.status!=='current');
    for(const source of changes){
      const identity=JSON.stringify([source.path,source.expectedHash,source.observedHash??null,source.status]);
      const group=groups.get(identity)??{id:digest(identity),path:source.path,expectedHash:source.expectedHash,observedHash:source.observedHash??null,status:source.status,records:new Set()};
      if(!group.records.has(reference))sourceReferences++;
      group.records.add(reference);groups.set(identity,group);ids.add(group.id);
    }
    pending.push({reference,revision,digest:recordDigest,path:item.path,groups:[...ids].sort()});
  }
  const ordered=[...groups.values()].map(group=>({...group,records:[...group.records].sort()})).sort((a,b)=>b.records.length-a.records.length||a.path.localeCompare(b.path)||a.id.localeCompare(b.id));
  pending.sort((a,b)=>a.reference.localeCompare(b.reference));
  return {schemaVersion:1,operation:'knowledge-review-plan',readOnly:true,summary:{current,stale:pending.length,sourceReferences,uniqueReviewGroups:ordered.length,avoidedRepeatedSourceReviews:sourceReferences-ordered.length,unavailableGroups:ordered.filter(group=>group.status==='unavailable').length},groups:ordered.slice(0,limit),records:pending.slice(0,limit),groupsTruncated:ordered.length>limit,recordsTruncated:pending.length>limit,limitations:['groups identify equivalent source changes; each affected knowledge record still requires review','missing or unavailable sources do not authorize reconciliation']};
}
