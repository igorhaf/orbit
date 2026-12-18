import {hashContextText} from './context-manifest';
import {DiscoveryReviewApplicationError,type DiscoveryReviewApplication} from './discovery-review-application';
import type {DiscoveryReviewOrigin} from './discovery-review-repository';
import type {ProjectKnowledgeCapture,ProjectKnowledgeProvider} from './project-registry';
import {redactContext} from './security';

/** Product composition owns the authenticated caller and the bounded discovery
 * inventory. The review application reauthorizes each publication and checks
 * active conditions before its body can enter the normal context corpus. */
export async function publishedDiscoveryKnowledge<Context>(
 application:DiscoveryReviewApplication<Context>,context:Context,
 scope:Parameters<ProjectKnowledgeProvider['capture']>[0]&{runtimeId:string},origins:readonly DiscoveryReviewOrigin[],skipInaccessible=false,
):Promise<ProjectKnowledgeCapture>{
 const sources:ProjectKnowledgeCapture['sources']=[];
 const unique=new Map(origins.map(origin=>[origin.queue+':'+origin.discoveryId,origin]));
 for(const origin of [...unique.values()].sort((a,b)=>a.discoveryId.localeCompare(b.discoveryId)).slice(0,scope.limit)){
  let publication;
  try{publication=await application.publicationForKnowledge(context,origin,scope);}
  catch(error){if(skipInaccessible&&error instanceof DiscoveryReviewApplicationError&&error.status===403)continue;throw error;}
  if(!publication)continue;
  const {record,contentHash:publicationHash}=publication;
  if(record.runtimeId!==scope.runtimeId||record.projectId!==scope.projectId||record.workspaceId!==scope.workspaceId)continue;
  const text=redactContext(JSON.stringify({
   category:record.category,statement:record.statement,discoveryId:record.discoveryId,
   cardId:record.cardId,cardRevision:record.cardRevision,runId:record.runId,manifestId:record.manifestId,
   reviewRevision:record.reviewRevision,decisionHash:record.decisionHash,publishedAt:record.publishedAt,
  }));
  sources.push({text,source:{
   id:'approved-discovery:'+record.discoveryId,type:'approved_discovery',resourceId:record.discoveryId,
   version:'review:'+record.reviewRevision+':'+publicationHash,contentHash:hashContextText(text),
   availability:'available',required:false,selectionReason:'approved_discovery_candidate',dependencies:[],trust:'observation',
  },provenance:{publicationHash,proposalHash:record.proposalHash,decisionHash:record.decisionHash,
   policyHash:record.policyReference.hash,evidenceHash:record.evidenceReference.hash,cardRevision:record.cardRevision}});
 }
 return {sources,relations:[]};
}
