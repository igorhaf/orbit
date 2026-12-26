import {createHash} from 'node:crypto';

export type CardCommitSnapshot={
  cardId:string;
  cardCode:string|null;
  title:string;
  revision:number;
  executionId?:string|null;
  projectId:string;
  repositoryId:string;
  componentIds?:string[];
  baseline:string;
  affected?:Array<{cardId:string;cardCode?:string|null;revision:number}>;
};

const clean=(value:unknown,label:string,max=180)=>{
  if(typeof value!=='string'||!value.trim()||value.length>max||Array.from(value).some(character=>{const code=character.charCodeAt(0);return code<32||code===127;}))throw new Error(`${label} inválido.`);
  return value.trim();
};
const hash=/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function publicNumber(code:string){
  const value=clean(code,'Código do Card',100);
  const number=value.replace(/^([A-Z0-9]+-)?CARD-/,'$1');
  if(!/^(?:[A-Z0-9]+-)?[0-9]{5,}$/.test(number))throw new Error('Código público do Card inválido.');
  return number;
}

export function cardCommitMessage(snapshot:CardCommitSnapshot,description=snapshot.title){
  if(!uuid.test(snapshot.cardId)||!uuid.test(snapshot.projectId)||!uuid.test(snapshot.repositoryId))throw new Error('Identidade Git do Card inválida.');
  if(!Number.isSafeInteger(snapshot.revision)||snapshot.revision<1)throw new Error('Revisão do Card inválida.');
  if(!hash.test(snapshot.baseline))throw new Error('Baseline Git inválida.');
  if(snapshot.executionId!=null&&!uuid.test(snapshot.executionId))throw new Error('Execução inválida.');
  const title=clean(description,'Descrição',100).replace(/\s+/g,' ').replace(/[.!?]$/,'');
  const number=snapshot.cardCode?publicNumber(snapshot.cardCode):null;
  const subject=number?`[CARD][${number}] - ${title}`:`${title}`;
  const affected=(snapshot.affected?.length?snapshot.affected:[{cardId:snapshot.cardId,cardCode:snapshot.cardCode,revision:snapshot.revision}])
    .map(card=>{
      if(!uuid.test(card.cardId)||!Number.isSafeInteger(card.revision)||card.revision<1)throw new Error('Card relacionado inválido.');
      const code=card.cardCode?publicNumber(card.cardCode):card.cardId;
      return `${code}@${card.revision}`;
    });
  const components=[...new Set((snapshot.componentIds??[]).map(value=>clean(value,'Componente',100)))].sort();
  const trailers=[
    `Card: ${number??snapshot.cardId}`,
    `Card-Id: ${snapshot.cardId}`,
    `Card-Version: ${snapshot.revision}`,
    `Execution: ${snapshot.executionId??'not-associated'}`,
    `Project: ${snapshot.projectId}`,
    `Repository: ${snapshot.repositoryId}`,
    `Component: ${components.length?components.join(', '):'unclassified'}`,
    `Baseline: ${snapshot.baseline.toLowerCase()}`,
    `Cards-Affected: ${[...new Set(affected)].sort().join(', ')}`,
  ];
  return {subject,body:trailers.join('\n')};
}

export function formalTagName(component:string,version:string){
  const scope=clean(component,'Namespace da tag',120),value=clean(version,'Versão da tag',120);
  if(!/^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)?$/.test(scope))throw new Error('Namespace da tag inválido.');
  if(!/^(?:v)?(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(value))throw new Error('Versão SemVer inválida.');
  return `${scope}/${value}`;
}

export function assertTagAvailable(tag:string,existingRefs:Iterable<string>){
  const refs=new Set(existingRefs);
  if(refs.has(tag)||refs.has(`refs/tags/${tag}`))throw new Error(`Tag imutável já existe: ${tag}`);
  return tag;
}

function canonical(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.keys(value as object).sort().map(key=>`${JSON.stringify(key)}:${canonical((value as Record<string,unknown>)[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

export function createVersionManifest(payload:Record<string,unknown>){
  if('manifestSha256' in payload||'manifest_sha256' in payload)throw new Error('O payload não pode conter seu próprio hash.');
  const canonicalPayload=canonical(payload),manifestSha256=createHash('sha256').update(canonicalPayload).digest('hex');
  return {payload:structuredClone(payload),manifestSha256};
}

export function formalVersionTagMessage(manifest:{payload:Record<string,unknown>;manifestSha256:string}){
  if(!verifyVersionManifest(manifest))throw new Error('Manifesto de versão inválido.');
  const payload=manifest.payload;
  return [
    `Component: ${clean(payload.component,'Componente',120)}`,
    `Version: ${clean(payload.version,'Versão',120)}`,
    `Commit: ${clean(payload.commit,'Commit',64)}`,
    `Branch: ${clean(payload.branch,'Branch',255)}`,
    `Repository: ${clean(payload.repositoryId,'Repositório',100)}`,
    `Manifest-SHA256: ${manifest.manifestSha256}`,
  ].join('\n');
}

export function verifyVersionManifest(manifest:{payload:Record<string,unknown>;manifestSha256:string}){
  if(!manifest||typeof manifest!=='object'||!manifest.payload||!/^[a-f0-9]{64}$/.test(manifest.manifestSha256))return false;
  if('manifestSha256' in manifest.payload||'manifest_sha256' in manifest.payload)return false;
  return createHash('sha256').update(canonical(manifest.payload)).digest('hex')===manifest.manifestSha256;
}
