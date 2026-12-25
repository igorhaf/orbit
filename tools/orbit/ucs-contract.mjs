import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const forge = createRequire(new URL('../../forge/app/package.json', import.meta.url));
const Ajv = forge('ajv');
const {require:loadTS} = forge('tsx/cjs/api');
const core = file => loadTS(fileURLToPath(new URL('../../packages/orbit-core/src/execution/'+file, import.meta.url)), import.meta.url);
export const {canonicalContextJson:canonical, hashContextValue:digest, hashContextText:hashText} = core('context-manifest.ts');
export const {compileContext,defaultContextCompilerPolicy} = core('context-compiler.ts');

const knowledgeContract = forge('../../packages/orbit-core/src/execution/knowledge-record-contract.js');
const knowledge = knowledgeContract.createKnowledgeRecordContract(value=>hashText(JSON.stringify(value)));
const ajv = new Ajv({allErrors:false, ownProperties:true, strictKeywords:true});
const id = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$'};
const hash = {type:'string',pattern:'^[0-9a-f]{64}$'};
const revision = {type:'integer',minimum:1,maximum:2147483647};
const timestamp = {type:'string',format:'date-time',pattern:'^[0-9]{4}-.*Z$',maxLength:30};
const text = {type:'string',minLength:1,maxLength:16384};
const list = (items,maxItems=32) => ({type:'array',items,maxItems,uniqueItems:true});
const fields = properties => ({type:'object',properties,additionalProperties:false,required:Object.keys(properties)});
const ref = fields({id,version:revision,hash});
const blob = fields({hash,bytes:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER},key:id});
const gitObject = {type:'string',pattern:'^(?:[0-9a-f]{40}|[0-9a-f]{64})$'};
const cardIdentity = fields({id,version:revision});
const referenceFields = {authority:list(ref),dependencies:list(ref)};
const definitions = {
  card: {title:text,description:text},
  execution: {card:ref,status:id,executor:id},
  conversation: {thread:id,role:{enum:['operator','assistant','tool']},message:text},
  tool: {name:id,operation:id,argumentsHash:hash},
  result: {execution:ref,status:id,summary:text},
  diff: {base:id,head:id,paths:list(text),blob},
  test: {command:text,outcome:{enum:['pass','fail','skip']},evidence:ref},
  rule: {statement:text,mandatory:{const:true}},
  decision: {question:text,resolution:text},
  contract: {name:id,apiVersion:id,definition:blob},
  component: {name:id,layer:id,interfaces:list(id)},
  model: {provider:id,model:id,capacity:revision},
  profile: {role:id,capabilities:list(id)},
  evidence: {criterion:id,summary:text,essential:{type:'boolean'},blob},
  memory: {eligibility:{const:'reviewed'},summary:text},
  artifact: {mediaType:text,blob},
  'cards.snapshot': {card:cardIdentity,sourceHash:hash,blob},
  'cards.evr': {card:cardIdentity,executionId:id,attempt:revision,baseline:gitObject,tree:gitObject,
    status:{enum:['completed','failed','canceled','transferred','interrupted']},changed:{type:'boolean'},
    diffComplete:{type:'boolean'},snapshotHash:hash,contextHash:hash,blob},
  'domain.inventory': {sku:id,quantity:{type:'integer',minimum:0,maximum:2147483647}},
};
export const types = Object.freeze(Object.keys(definitions));
export const consumers = Object.freeze(['PCR','CE','CC','RAG','DA','PCE','DSR','ARP','MPR','OKE']);
const audience = list({enum:consumers});
const scope = fields({runtimeId:id,projectId:id,repositoryId:id,environment:id,workspaceId:{anyOf:[id,{type:'null'}]}});
const common = {
  schemaVersion:{const:1},id,scope,origin:fields({producer:id,source:id}),
  version:revision,approval:{enum:['pending','approved','rejected']},...referenceFields,
  observedAt:timestamp,expiresAt:timestamp,visibility:fields({actors:list(id),products:list(id),consumers:audience}),
};
const exampleHash='a'.repeat(64);
const exampleOf = schema => {
  if (schema.enum) return schema.enum[0];
  if (schema.const!==undefined) return schema.const;
  if (schema.type==='object') return Object.fromEntries(Object.entries(schema.properties).map(([name,item])=>[name,exampleOf(item)]));
  if (schema.type==='array')return [];
  if (schema.type==='boolean')return true;
  if (schema.type==='integer')return 1;
  return schema===hash || schema===gitObject ? exampleHash : 'example';
};
const registry=new Map();
for (const [kind,payload] of Object.entries(definitions)) {
  const schema={$schema:'http://json-schema.org/draft-07/schema#',$id:'urn:orbit:ucs:'+kind+':1',
    ...fields({...common,type:{const:kind},payload:fields(payload),hash})};
  registry.set(kind,{schema,valid:ajv.compile(schema),maxBytes:65536,example:exampleOf(fields(payload))});
}

export function registeredSchemas(){
  return Array.from(registry,([type,{schema,maxBytes,example}])=>structuredClone({type,schema,maxBytes,example}));
}

export function validateEnvelope(value) {
  const entry=typeof value?.type==='string' && registry.get(value.type);
  if (!entry || !entry.valid(value)) throw new Error('UCS schema or payload rejected');
  const encoded=canonical(value);
  if (Buffer.byteLength(encoded)>entry.maxBytes || encoded.includes('\\u0000')) throw new Error('UCS storage limit');
  const {hash:claimed,...body}=value;
  if (claimed!==digest(body)) throw new Error('UCS integrity mismatch');
  if (![value.observedAt,value.expiresAt].every(date=>new Date(date).toISOString()===date) || !(Date.parse(value.observedAt)<Date.parse(value.expiresAt))) throw new Error('UCS invalid lifetime');
  if (!value.authority.length || !Object.values(value.visibility).every(items=>items.length)) throw new Error('UCS incomplete authority');
  if (value.approval!=='approved' && value.type==='memory') throw new Error('UCS memory requires approval');
  if (value.dependencies.some(dep=>dep.id===value.id) || new Set(value.dependencies.map(dep=>dep.id)).size!==value.dependencies.length)
    throw new Error('UCS ambiguous dependency');
  return value;
}

// Only trusted hosts supply metadata, never an inbound envelope authorizing itself.
export function envelope(metadata,type,payload) {
  const body=JSON.parse(canonical({...metadata,schemaVersion:1,type,payload}));
  return validateEnvelope({...body,hash:digest(body)});
}

// Legacy schema 0 was an unwrapped typed payload. Preserve its bytes at origin.
export function adaptLegacy(legacy,metadata) {
  if (legacy?.schemaVersion!==0 || Object.keys(legacy).sort().join()!=='data,kind,schemaVersion')
    throw new Error('Unsupported UCS adapter');
  return envelope(metadata,legacy.kind,legacy.data);
}

export function fromCardRevision(row,metadata) {
  if (!row?.card_id || row.card_id!==metadata.id || row.revision!==metadata.version)
    throw new Error('Inconsistent Card revision');
  const source=row.snapshot??row;
  if (row.snapshot && !/^[a-f0-9]{64}$/.test(row.content_hash)) throw new Error('Missing revision digest');
  return envelope(metadata,'card',{title:source.title,description:source.description});
}

export function fromContextSource(source,metadata,authorizedText) {
  if(!source?.scope || !Array.isArray(source.dependencies) || !['documental','observation','historical','result'].includes(source.trust) || !source.observedAt || source.observedAt!==metadata.observedAt ||
    source.origin!==metadata.origin.source || source.dependencies?.length!==metadata.dependencies.length ||
    source.dependencies.some(id=>!metadata.dependencies.some(dep=>dep.id===id))) throw new Error('Missing audited source provenance');
  const {actorId,runtimeId,projectId,workspaceId}=source.scope;
  if (source.schemaVersion!==1 || source.availability!=='available' || !source.contentHash || typeof authorizedText!=='string' || hashText(authorizedText)!==source.contentHash ||
    runtimeId!==metadata.scope.runtimeId || projectId!==metadata.scope.projectId || workspaceId!==metadata.scope.workspaceId ||
    metadata.visibility.actors.length!==1 || actorId!==metadata.visibility.actors[0] ||
    source.resourceId!==metadata.id || String(metadata.version)!==source.version)
    throw new Error('ContextSource binding mismatch');
  return envelope(metadata,'artifact',{mediaType:'application/octet-stream',blob:{key:source.resourceId,hash:source.contentHash,bytes:Buffer.byteLength(authorizedText)}});
}

// A pin must come from the trusted delivery receipt, not the record itself.
export function fromReviewedRecord(record,pin,metadata) {
  knowledge.verifyKnowledgeRecord(record,metadata.scope.runtimeId,metadata.id,pin.hash);
  if(pin.id!==record.key || pin.version!==record.revision || record.revision!==metadata.version ||
      metadata.approval!=='approved' || !metadata.authority.some(ref=>ref.hash===pin.hash && ref.id===pin.id && ref.version===pin.version))
    throw new Error('Unbound knowledge review');
  const bytes=Buffer.byteLength(JSON.stringify(record));
  return envelope(metadata,'artifact',{mediaType:'application/vnd.orbit.knowledge+json',
    blob:{key:record.key,hash:hashText(JSON.stringify(record)),bytes}});
}
