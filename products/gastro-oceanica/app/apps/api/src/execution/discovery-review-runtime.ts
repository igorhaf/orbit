import * as resourceSecurity from './security';
import {knowledgeRecordAccess} from './knowledge-record-host';
import {Body,Controller,Get,HttpException,Inject,Injectable,Param,Post,Req} from '@nestjs/common';
import {AccessService,type AccessRequest} from '../access/access-engine';
import {Db} from '../db';
import {orbitContextRuntime} from '../orbit-architecture';
import {ProjectRegistry,type ProjectKnowledgeProvider} from './project-registry';
import {DiscoveryReviewApplication,DiscoveryReviewApplicationError,discoveryReviewHttpError} from './discovery-review-application';
import {discoveryReviewAccessHost,type EditorialAuthenticatedIdentity} from './discovery-review-access-host';
import {DiscoveryEditorialPolicyStore,editorialPolicySourceId} from './discovery-editorial-policy-store';
import {DiscoveryEditorialEvidenceStore,createEditorialConditions} from './discovery-editorial-authority';
import {observeDiscoveryEvidence} from './discovery-editorial-observation';
import {EditorialSourceError,type EditorialSourceScope,type EditorialSourceReference} from './discovery-review-sources';
import type {DiscoveryReviewOrigin} from './discovery-review-store';
import {createDiscoveryReviewStore} from './discovery-review-repository';
import type {DiscoveryReviewPolicy} from './discovery-review';
import type {ContextQueryClient} from './context-manifest';
import {publishedDiscoveryKnowledge} from './discovery-publication-knowledge';

function invalid():never{throw new DiscoveryReviewApplicationError('review_request_invalid',400)}
function origin(queue:string,id:string):DiscoveryReviewOrigin{
 if(!['card_runs','card_ai_runs'].includes(queue)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))invalid();
 return {queue:queue as DiscoveryReviewOrigin['queue'],discoveryId:id.toLowerCase()};
}
function bodyObject(value:unknown,fields:readonly string[]):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!fields.includes(key)))invalid();
 return value as Record<string,unknown>;
}
function policyReference(value:unknown,discoveryId:string):EditorialSourceReference{
 const r=bodyObject(value,['sourceId','id','version','hash']);
 if(r.sourceId!==editorialPolicySourceId||r.id!==`discovery:${discoveryId}`||typeof r.version!=='string'||!/^[a-zA-Z0-9_.-]{1,80}$/.test(r.version)||typeof r.hash!=='string'||!/^[a-f0-9]{64}$/.test(r.hash))invalid();
 return r as EditorialSourceReference;
}

@Injectable()
export class DiscoveryReviewRuntime {
 private readonly evidenceProjects:ProjectRegistry;
 constructor(@Inject(Db) private readonly db:Db,@Inject(AccessService) private readonly access:AccessService){
  // File/document evidence must be independent of contributed knowledge, avoiding a recursive provider.
  this.evidenceProjects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity);
 }
 identity(req:AccessRequest):EditorialAuthenticatedIdentity{
  if(!req.orbitActor||!req.orbitUser||!Number.isSafeInteger(req.orbitSessionVersion))throw new DiscoveryReviewApplicationError('review_unauthenticated',401);
  if(req.orbitActor!==req.orbitUser||this.access.isProfileSimulation(req.orbitActor))throw new DiscoveryReviewApplicationError('review_forbidden',403);
  return {actorId:req.orbitActor,subjectId:req.orbitUser,simulated:false,sessionVersion:req.orbitSessionVersion!};
 }
 private async scope(origin:DiscoveryReviewOrigin):Promise<EditorialSourceScope>{
  const row=await this.db.one('SELECT h.runtime_id,h.project_id FROM discovery_journal_entries e JOIN discovery_journal_captures h ON h.id=e.capture_id WHERE e.id=$1 AND h.queue=$2',[origin.discoveryId,origin.queue]);
  if(!row||row.runtime_id!==orbitContextRuntime)throw new DiscoveryReviewApplicationError('review_forbidden',403);
  return {...origin,runtimeId:orbitContextRuntime,projectId:String(row.project_id)};
 }
 private composition(identity:EditorialAuthenticatedIdentity){
  const host=discoveryReviewAccessHost(this.access,orbitContextRuntime,identity,undefined,'native');
  const authorize=async(db:ContextQueryClient,scope:EditorialSourceScope,permission:string)=>{
   try{
    const current=await host.authorizePermission(db,scope,permission);
    if(current.runtimeId!==scope.runtimeId||current.projectId!==scope.projectId)throw new DiscoveryReviewApplicationError('review_forbidden',403);
    host.assertLocalScopeBeforeCommit?.();
   }catch(error){if(error instanceof DiscoveryReviewApplicationError)throw new EditorialSourceError(error.code);throw error;}
  };
  const policies=new DiscoveryEditorialPolicyStore(this.db.pool,{authorize:async(db,scope)=>{
   await authorize(db,scope,'discovery_review.policy_manage');return identity.actorId;
  }});
  const evidence=new DiscoveryEditorialEvidenceStore(this.db.pool,{
   authorize:(db,scope)=>authorize(db,scope,'discovery_review.assess'),
   observe:(db,scope)=>observeDiscoveryEvidence(db,scope,this.evidenceProjects,new Date(Date.now()+900_000).toISOString(),async(transaction,owner)=>{
    try{await host.authorizeSourceOwner(transaction,scope,owner.actorId);}
    catch(error){if(error instanceof DiscoveryReviewApplicationError)throw new EditorialSourceError(error.code);throw error;}
   }),
  });
  const bound=discoveryReviewAccessHost(this.access,orbitContextRuntime,identity,createEditorialConditions(policies,evidence),'native');
  return {policies,evidence,application:new DiscoveryReviewApplication(createDiscoveryReviewStore(this.db.pool),bound)};
 }
 application(identity:EditorialAuthenticatedIdentity){return this.composition(identity).application}
 async registerPolicy(identity:EditorialAuthenticatedIdentity,requested:DiscoveryReviewOrigin,value:unknown){
  const body=bodyObject(value,['version','validFrom','validUntil','policy']);
  if(typeof body.version!=='string'||!/^[a-zA-Z0-9_.-]{1,80}$/.test(body.version)||typeof body.validFrom!=='string'||typeof body.validUntil!=='string')invalid();
  const scope=await this.scope(requested);
  return this.composition(identity).policies.register({id:`discovery:${requested.discoveryId}`,version:body.version,scope,policy:body.policy as DiscoveryReviewPolicy,validFrom:body.validFrom,validUntil:body.validUntil,provenance:{origin:'authenticated-editorial-policy',attributedActor:identity.actorId,reference:`discovery:${requested.discoveryId}`}});
 }
 async policyEvent(identity:EditorialAuthenticatedIdentity,requested:DiscoveryReviewOrigin,value:unknown){
  const body=bodyObject(value,['reference','action','reason']);
  const reference=policyReference(body.reference,requested.discoveryId);
  if(typeof body.reason!=='string'||!body.reason.trim()||Buffer.byteLength(body.reason)>2000)invalid();
  const scope=await this.scope(requested),policies=this.composition(identity).policies;
  switch(body.action){
   case 'content_validated':case 'revoked':await policies.event(reference,scope,body.action,identity.actorId,body.reason);return {action:body.action};
   case 'approved':await policies.approve(reference,scope,body.reason);return {action:body.action};
   case 'activated':return policies.activate(reference,scope,body.reason);
   default:return invalid();
  }
 }
 async assess(identity:EditorialAuthenticatedIdentity,requested:DiscoveryReviewOrigin){return this.composition(identity).evidence.assess(await this.scope(requested))}
 knowledgeProvider(base?:ProjectKnowledgeProvider):ProjectKnowledgeProvider{
  return {id:base?.id??'discovery-publications/1',capture:async scope=>{
   if(scope.limit===0)return {sources:[],relations:[]};
   // The actor is supplied by the authorized execution/ProjectRegistry, never by an editorial HTTP body.
   // An execution context has its own admission. Current account and exact resource ACLs are checked again per receipt.
   const rows=await this.db.query<{discovery_id:string;queue:DiscoveryReviewOrigin['queue']}>(`SELECT e.id AS discovery_id,h.queue
    FROM discovery_journal_captures h JOIN discovery_journal_entries e ON e.capture_id=h.id
    WHERE h.runtime_id=$1 AND h.project_id=$2 AND h.workspace_id IS NOT DISTINCT FROM $3::uuid
     AND EXISTS(SELECT 1 FROM discovery_review_publications p WHERE p.discovery_id=e.id)
    ORDER BY e.id LIMIT $4`,[orbitContextRuntime,scope.projectId,scope.workspaceId,base?Math.min(scope.limit,10):scope.limit]);
   const empty=()=>base?base.capture(scope):Promise.resolve({sources:[],relations:[]});
   if(!rows.length||this.access.isProfileSimulation(scope.actorId)||!await this.access.has(scope.actorId,'discovery_review.current'))return empty();
   const account=await this.access.account(scope.actorId);
   const identity={actorId:scope.actorId,subjectId:scope.actorId,simulated:false,sessionVersion:account.session_version};
   const published=await publishedDiscoveryKnowledge(this.application(identity),undefined,{...scope,runtimeId:orbitContextRuntime},rows.map(row=>({discoveryId:row.discovery_id,queue:row.queue})),true);
   if(!base)return published;
   const remaining=scope.limit-published.sources.length;
   if(!remaining)return published;
   const existing=await base.capture({...scope,limit:remaining});
   return {sources:[...existing.sources,...published.sources],relations:[...existing.relations,...published.relations]};
  }};
 }
}

@Controller('execution/discovery-review/:queue/:id')
export class DiscoveryReviewController {
 constructor(@Inject(DiscoveryReviewRuntime) private readonly runtime:DiscoveryReviewRuntime){}
 private async run<T>(req:AccessRequest,queue:string,id:string,operation:(actor:EditorialAuthenticatedIdentity,target:DiscoveryReviewOrigin)=>Promise<T>){
  try{return await operation(this.runtime.identity(req),origin(queue,id));}
  catch(error){const result=discoveryReviewHttpError(error);throw new HttpException({code:result.code},result.status);}
 }
 @Get() current(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string){return this.run(req,queue,id,(actor,target)=>this.runtime.application(actor).current(undefined,target))}
 @Get('history') history(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string){return this.run(req,queue,id,(actor,target)=>this.runtime.application(actor).history(undefined,target))}
 @Post('decisions') decide(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string,@Body() body:unknown){return this.run(req,queue,id,(actor,target)=>this.runtime.application(actor).decide(undefined,target,body))}
 @Post('policy') register(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string,@Body() body:unknown){return this.run(req,queue,id,(actor,target)=>this.runtime.registerPolicy(actor,target,body))}
 @Post('policy/events') event(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string,@Body() body:unknown){return this.run(req,queue,id,(actor,target)=>this.runtime.policyEvent(actor,target,body))}
 @Post('evidence') assess(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string){return this.run(req,queue,id,(actor,target)=>this.runtime.assess(actor,target))}
 @Post('publication') publish(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string,@Body() body:unknown){return this.run(req,queue,id,(actor,target)=>this.runtime.application(actor).publish(undefined,target,body))}
 @Get('publication') publication(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string){return this.run(req,queue,id,(actor,target)=>this.runtime.application(actor).publication(undefined,target))}
 @Get('publication/history') publicationHistory(@Req() req:AccessRequest,@Param('queue') queue:string,@Param('id') id:string){return this.run(req,queue,id,(actor,target)=>this.runtime.application(actor).publicationHistory(undefined,target))}
}
