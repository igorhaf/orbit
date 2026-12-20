import {canonicalContextJson,type ContextJson,type StoredContextManifest} from './context-manifest';
import {containsSecretText} from './security';
import {DiscoveryJournalError,discoveryCategories,isDiscoveryReference,type DiscoveryCapturePolicy,type DiscoveryCategory,type DiscoveryJournalStore,type DiscoveryProposalEnvelope} from './discovery-journal-contract';
import {DiscoveryCapture} from '../application/discovery-capture';
export {DiscoveryJournalError} from './discovery-journal-contract';
export type {DiscoveryProposalEnvelope,DiscoveryJournalStore,DiscoveryCaptureAuthority,DiscoveryCaptureReceipt} from './discovery-journal-contract';

export const discoveryCapturePolicy:DiscoveryCapturePolicy={schemaVersion:1,id:'orbit-discovery-capture/1',retention:'explicit_admin_policy',textHandling:'review_required',maxProposals:8,maxStatementBytes:2048};
function fail(code:string):never{throw new DiscoveryJournalError(code)}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function strict(v:unknown,keys:string[]):asserts v is Record<string,unknown>{if(!object(v)||Object.keys(v).some(k=>!keys.includes(k)))fail('discovery_schema_invalid')}
function safeText(text:string){
 // This is a bounded rejection filter, not a universal PII/secret classifier.
 const hasControl=[...text].some(character=>{const code=character.charCodeAt(0);return code<=8||code===11||code===12||code>=14&&code<=31});
 if(containsSecretText(text)||hasControl||/(?:\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|(?:^|\s)\/(?:home|etc|root|var|tmp)\/)/.test(text))fail('discovery_sensitive_content');
}
export function validateDiscoveryEnvelope(value:unknown):DiscoveryProposalEnvelope{
 strict(value,['schemaVersion','kind','proposals']);if(value.schemaVersion!==1||value.kind!=='orbit.discovery.proposals'||!Array.isArray(value.proposals)||value.proposals.length>8||Buffer.byteLength(canonicalContextJson(value))>24000)fail('discovery_envelope_invalid');
 for(const row of value.proposals as unknown[]){strict(row,['category','statement','evidence']);if(!discoveryCategories.includes(row.category as DiscoveryCategory)||typeof row.statement!=='string'||!row.statement.trim()||Buffer.byteLength(row.statement)>2048||!Array.isArray(row.evidence)||row.evidence.length>8)fail('discovery_proposal_invalid');safeText(row.statement);
  for(const e of row.evidence as unknown[]){strict(e,['kind','reference','location']);if(!['manifest_source','artifact','declared_reference'].includes(String(e.kind))||typeof e.reference!=='string'||!isDiscoveryReference(e.reference)||/(?:^|[:/])(?:\.env|\.git|\.ssh|\.codex|credentials|auth\.json)(?:\/|$|\.)/i.test(e.reference))fail('discovery_evidence_invalid');safeText(e.reference);if(e.location!==undefined){strict(e.location,['startLine','endLine']);if(!Number.isSafeInteger(e.location.startLine)||!Number.isSafeInteger(e.location.endLine)||Number(e.location.startLine)<1||Number(e.location.endLine)<Number(e.location.startLine)||Number(e.location.endLine)>10000000)fail('discovery_location_invalid')}}
 }
 return JSON.parse(canonicalContextJson(value)) as DiscoveryProposalEnvelope;
}
/** Capture requires explicit host approval of quarantine/review policy per project.
 * This grants storage of proposals, never publication, approval or safe classification. */
export function discoveryPolicyFromHost(projectId:string,env:NodeJS.ProcessEnv=process.env):DiscoveryCapturePolicy|null{
 const flag=env.ORBIT_DISCOVERY_JOURNAL_ENABLED;if(flag===undefined||flag==='0')return null;if(flag!=='1')return fail('discovery_host_policy_invalid');
 if(env.ORBIT_DISCOVERY_JOURNAL_TEXT_POLICY!=='review_required')return fail('discovery_review_policy_required');
 const projects=(env.ORBIT_DISCOVERY_JOURNAL_PROJECTS||'').split(',').filter(Boolean);if(!projects.includes(projectId))return null;
 return {...discoveryCapturePolicy};
}
export function discoveryConfiguration(configuration:Record<string,ContextJson>,projectId:string,captured?:Pick<StoredContextManifest,'manifest'>|null){
 const policy=captured===undefined?discoveryPolicyFromHost(projectId):captured?.manifest.configuration.discoveryJournal;
 // An old manifest never gains a grant when the current host flag changes.
 if(policy&&canonicalContextJson(policy)!==canonicalContextJson(discoveryPolicyFromHost(projectId)))fail('discovery_host_policy_changed');
 return {...configuration,...(policy?{discoveryJournal:JSON.parse(canonicalContextJson(policy))}:{})};
}
export function discoveryIngestionReviewed(projectId:string,envelopeHash:string,env:NodeJS.ProcessEnv=process.env):boolean{
 const entries=(env.ORBIT_DISCOVERY_JOURNAL_REVIEWED_ENVELOPES||'').split(',').filter(Boolean);
 if(entries.length>256||entries.some(e=>!/^([0-9a-f-]{36}):[0-9a-f]{64}$/.test(e)))return false;
 return entries.includes(projectId+':'+envelopeHash);
}
export function discoveryPolicyForRecord(record:StoredContextManifest):DiscoveryCapturePolicy|null{
 const policy=record.manifest.configuration.discoveryJournal;if(!policy)return null;
 if(canonicalContextJson(policy)!==canonicalContextJson(discoveryCapturePolicy)||canonicalContextJson(discoveryPolicyFromHost(record.manifest.identity.projectId))!==canonicalContextJson(policy))return fail('discovery_host_policy_changed');
 return {...discoveryCapturePolicy};
}
/** Compatibility entry point composing the capture use case with the current host policy. */
export class DiscoveryJournal extends DiscoveryCapture{
 constructor(store:DiscoveryJournalStore){super(store,{policyForRecord:discoveryPolicyForRecord,ingestionReviewed:discoveryIngestionReviewed,validateEnvelope:validateDiscoveryEnvelope})}
}
/** Only a whole explicitly typed JSON document is eligible. Natural language,
 * fences and citations are not parsed as facts. No file is opened from output. */
export function discoveryArtifacts(queue:'card_runs'|'card_ai_runs',output:unknown):Array<{id:string;value:unknown}>{
 const parseEnvelope=(value:unknown):unknown=>{
  if(typeof value!=='string'||Buffer.byteLength(value)>24000||!value.trimStart().startsWith('{'))return null;
  try{const parsed=JSON.parse(value);return object(parsed)&&parsed.kind==='orbit.discovery.proposals'?parsed:null}catch{return null}
 };
 if(queue==='card_runs'){
  if(!Array.isArray(output))return [];
  return output.flatMap((o,index)=>{
   if(!object(o))return [];
   if(o.type==='orbit.discovery.proposals')return [{id:'output:'+index,value:o.value}];
   const envelope=o.type==='text'?parseEnvelope(o.value):null;
   return envelope?[{id:'output:'+index,value:envelope}]:[];
  });
 }
 const envelope=parseEnvelope(output);
 return envelope?[{id:'output:structured',value:envelope}]:[];
}
