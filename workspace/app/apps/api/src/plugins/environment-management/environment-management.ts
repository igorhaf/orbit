import {Body,Controller,Get,HttpException,Inject,Injectable,OnModuleInit,Param,Post,Query,Req} from '@nestjs/common';
import {writeFile,rename,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {AccessService,type AccessRequest} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {coreVersion,inheritedCoreCompatibility} from '../core-compatibility';
import {PlatformHealthService} from './runtime/host-monitor';
import {ReleaseOperationsService} from './runtime/release-operations';
import {RagMonitoringService} from './runtime/rag-monitoring';
import {EnvironmentProvisioningService} from './runtime/provisioning';
import {SpiderOperationsService} from './runtime/spider-operations';

@Injectable()
export class CoreCompatibilityReport implements OnModuleInit{
 constructor(@Inject(PluginRegistry)private registry:PluginRegistry){}
 report(){return {core:coreVersion,generatedAt:new Date().toISOString(),plugins:this.registry.list().map(p=>({id:p.id,name:p.name,parentPlugin:p.parentPlugin||null,version:p.version,enabled:this.registry.isEnabled(p.id),dependencies:p.dependencies||[],coreCompatibility:p.coreCompatibility||inheritedCoreCompatibility}))}}
 async onModuleInit(){const path=process.env.ORBIT_COMPATIBILITY_REPORT||'/data/config/runtime-compatibility.json';try{await mkdir(dirname(path),{recursive:true});await writeFile(path+'.tmp',JSON.stringify(this.report(),null,2),{mode:0o600});await rename(path+'.tmp',path)}catch(error){if(process.env.ORBIT_ENV)throw error;console.warn('Relatório de compatibilidade não persistido neste processo local.',String(error))}}
}

@Injectable()
export class EnvironmentOperations{
 constructor(@Inject(AccessService)private access:AccessService,@Inject(PluginRegistry)private plugins:PluginRegistry,@Inject(PlatformHealthService)private host:PlatformHealthService,@Inject(RagMonitoringService)private rag:RagMonitoringService,@Inject(ReleaseOperationsService)private legacy:ReleaseOperationsService,@Inject(EnvironmentProvisioningService)private provisioning:EnvironmentProvisioningService,@Inject(SpiderOperationsService)private spider:SpiderOperationsService){}
 private enabled(){if(!this.plugins.isEnabled('environment-management'))throw new HttpException('A gestão de ambientes está desativada.',409)}
 async request(user:string,path:string,body?:Record<string,unknown>,authorization=''){
  this.enabled();if(user!=='system')await this.access.require(user,body?'environments.manage':'environments.read');
  const [route,query='']=path.split('?');
  if(route==='/overview'&&!body)return this.host.overview();
  if(route==='/rag'&&!body)return this.rag.overview();
  if(route==='/ai-metrics'&&!body){const days=Number(new URLSearchParams(query).get('days')||30);if(![7,30,90].includes(days))throw new HttpException('Período inválido; use 7, 30 ou 90 dias.',400);return this.rag.aiEconomy(days)}
  if(route==='/environments'&&!body||route==='/jobs'&&!body||route==='/plans'&&body||route==='/jobs'&&body||/^\/jobs\/[0-9a-f-]{36}(?:\/log|\/recover)?$/i.test(route))return this.legacy.handle(path,body?'POST':'GET',user,body,authorization);
  const action=/^\/applications\/([a-z][a-z0-9-]{0,79})\/actions$/.exec(route);
  if(action&&body&&Object.keys(body).every(key=>key==='action'))return this.host.action(action[1],body.action as 'start'|'stop'|'restart');
  if(route==='/provision/environments'&&body)return this.provisioning.createEnvironment(body);
  if(route==='/provision/workspaces'&&!body)return this.provisioning.workspaceGroups(authorization);
  if(route==='/provision/options'&&!body)return this.provisioning.provisioningOptions(authorization);
  if(route==='/provision/workspace-project'&&body)return this.provisioning.createWorkspaceProject(body as never,authorization);
  throw new HttpException('Recurso de operações inexistente.',404);
 }
 async requestSpider(user:string,path:string,body?:Record<string,unknown>){
  this.enabled();if(user!=='system')await this.access.require(user,body?'environments.manage':'environments.read');
  if(!path)return this.spider.overview();
  const [route,query='']=path.split('?');
  let match=/^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/logs$/.exec(route);if(match)return this.spider.logs(match[1],new URLSearchParams(query).get('after')||undefined);
  match=/^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/demands$/.exec(route);if(match)return this.spider.demands(match[1]);
  match=/^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/demands\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/approve$/.exec(route);if(match&&body&&typeof body.reason==='string')return this.spider.approveDemand(match[1],match[2],body.reason);
  match=/^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/actions$/.exec(route);if(match&&body&&['retry','intervene'].includes(String(body.action))&&typeof body.reason==='string')return this.spider.action(match[1],body.action as 'retry'|'intervene',body.reason);
  throw new HttpException('Recurso de rastreio inexistente.',404);
 }
 async action(user:string,id:string,action:unknown){this.enabled();await this.access.require(user,'environments.manage');if(!['start','stop','restart'].includes(String(action)))throw new HttpException('Ação inválida.',400);return this.host.action(id,action as 'start'|'stop'|'restart')}
}

@Controller('environment-management')
export class EnvironmentManagementController{
 constructor(@Inject(EnvironmentOperations)private operations:EnvironmentOperations,@Inject(CoreCompatibilityReport)private report:CoreCompatibilityReport,@Inject(AccessService)private access:AccessService){}
 private user(req:AccessRequest){if(!req.orbitActor)throw new HttpException('Autenticação necessária.',401);return req.orbitActor}
 private authorization(req:AccessRequest){const value=req.headers?.authorization;return typeof value==='string'?value:''}
 @Get()list(@Req()req:AccessRequest){return this.operations.request(this.user(req),'/environments',undefined,this.authorization(req))}
 @Get('overview')overview(@Req()req:AccessRequest){return this.operations.request(this.user(req),'/overview')}
 @Get('rag')rag(@Req()req:AccessRequest){return this.operations.request(this.user(req),'/rag')}
 @Get('ai-metrics')aiMetrics(@Req()req:AccessRequest,@Query('days')days='30'){if(!['7','30','90'].includes(days))throw new HttpException('Período inválido; use 7, 30 ou 90 dias.',400);return this.operations.request(this.user(req),`/ai-metrics?days=${days}`)}
 @Get('runtime')async runtime(@Req()req:AccessRequest){await this.access.require(this.user(req),'environments.read');return this.report.report()}
 @Post('provision/environments')async createEnvironment(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){const user=this.user(req);await this.access.require(user,'environments.manage');if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['id','name'].includes(key))||typeof body.id!=='string'||typeof body.name!=='string')throw new HttpException('Solicitação inválida.',400);return this.operations.request(user,'/provision/environments',body)}
 @Get('provision/workspaces')provisionWorkspaces(@Req()req:AccessRequest){return this.operations.request(this.user(req),'/provision/workspaces',undefined,this.authorization(req))}
 @Get('provision/options')provisionOptions(@Req()req:AccessRequest){return this.operations.request(this.user(req),'/provision/options',undefined,this.authorization(req))}
 @Post('provision/workspace-project')createWorkspaceProject(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){const user=this.user(req);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['requestId','title','groupId','environmentId','lists','sourceJobId','demandIds'].includes(key))||typeof body.requestId!=='string'||typeof body.title!=='string'||typeof body.groupId!=='string'||typeof body.environmentId!=='string'||body.lists!==undefined&&!Array.isArray(body.lists)||body.demandIds!==undefined&&!Array.isArray(body.demandIds))throw new HttpException('Solicitação de projeto inválida.',400);return this.operations.request(user,'/provision/workspace-project',body,this.authorization(req))}
 @Post('plans')plan(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){const user=this.user(req);if(!body||Object.keys(body).some(k=>k!=='target')||typeof body.target!=='string')throw new HttpException('Destino inválido.',400);return this.operations.request(user,'/plans',body)}
 @Post('jobs')start(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){const user=this.user(req);if(!body||Object.keys(body).some(k=>!['target','operation','planId'].includes(k))||!['check','update'].includes(String(body.operation))||typeof body.target!=='string')throw new HttpException('Operação inválida.',400);return this.operations.request(user,'/jobs',body)}
 @Get('jobs/:id/log')log(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[0-9a-f-]{36}$/i.test(id))throw new HttpException('ID inválido.',400);return this.operations.request(this.user(req),'/jobs/'+id+'/log')}
 @Get('jobs/:id')job(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[0-9a-f-]{36}$/i.test(id))throw new HttpException('ID inválido.',400);return this.operations.request(this.user(req),'/jobs/'+id)}
 @Post('applications/:id/actions')action(@Req()req:AccessRequest,@Param('id')id:string,@Body()body:Record<string,unknown>){const user=this.user(req);if(!/^[a-z][a-z0-9-]{0,79}$/.test(id)||!body||Object.keys(body).some(k=>k!=='action'))throw new HttpException('Ação inválida.',400);return this.operations.action(user,id,body.action)}
}

@Controller('spider-operations')
export class SpiderOperationsProxyController{
 constructor(@Inject(EnvironmentOperations)private operations:EnvironmentOperations){}
 private user(req:AccessRequest){if(!req.orbitActor)throw new HttpException('Autenticação necessária.',401);return req.orbitActor}
 @Get()overview(@Req()req:AccessRequest){return this.operations.requestSpider(this.user(req),'')}
 @Get('jobs/:id/logs')logs(@Req()req:AccessRequest,@Param('id')id:string,@Query('after')after?:string){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id))throw new HttpException('Identificador de rastreio inválido.',400);return this.operations.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/logs${after?`?after=${encodeURIComponent(after)}`:''}`)}
 @Get('jobs/:id/demands')demands(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id))throw new HttpException('Identificador de rastreio inválido.',400);return this.operations.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/demands`)}
 @Post('jobs/:id/demands/:demandId/approve')approve(@Req()req:AccessRequest,@Param('id')id:string,@Param('demandId')demandId:string,@Body()body:Record<string,unknown>){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id)||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(demandId)||!body||Object.keys(body).some(key=>key!=='reason')||typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>4000)throw new HttpException('Solicitação de aprovação inválida.',400);return this.operations.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/demands/${encodeURIComponent(demandId)}/approve`,body)}
 @Post('jobs/:id/actions')action(@Req()req:AccessRequest,@Param('id')id:string,@Body()body:Record<string,unknown>){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id)||!body||Object.keys(body).some(key=>!['action','reason'].includes(key))||!['retry','intervene'].includes(String(body.action))||typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>4000)throw new HttpException('Solicitação de intervenção inválida.',400);return this.operations.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/actions`,body)}
}
