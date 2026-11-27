import {Body,Controller,Get,HttpException,Inject,Injectable,OnModuleInit,Param,Post,Query,Req} from '@nestjs/common';
import {writeFile,rename,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {AccessService,type AccessRequest} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {coreVersion,inheritedCoreCompatibility} from '../core-compatibility';
import {ControlService} from '../control-console/control.service';
import {LegacyControlService} from '../control-console/legacy-control';
import {RagMonitoringService} from '../control-console/rag-monitoring';
import {EnvironmentProvisioningService} from './provisioning';

/** Publishes a private, secret-free compatibility inventory even in customer instances. */
@Injectable()
export class CoreCompatibilityReport implements OnModuleInit{
 constructor(@Inject(PluginRegistry)private registry:PluginRegistry){}
 report(){return {core:coreVersion,generatedAt:new Date().toISOString(),plugins:this.registry.list().map(p=>({id:p.id,version:p.version,dependencies:p.dependencies||[],coreCompatibility:p.coreCompatibility||inheritedCoreCompatibility}))}}
 async onModuleInit(){const path=process.env.ORBIT_COMPATIBILITY_REPORT||'/data/config/runtime-compatibility.json';try{await mkdir(dirname(path),{recursive:true});await writeFile(path+'.tmp',JSON.stringify(this.report(),null,2),{mode:0o600});await rename(path+'.tmp',path)}catch(error){if(process.env.ORBIT_ENV)throw error;console.warn('Relatório de compatibilidade não persistido neste processo local.',String(error))}}
}
@Injectable()
export class EnvironmentControl{
 constructor(@Inject(AccessService)private access:AccessService,@Inject(PluginRegistry)private plugins:PluginRegistry,@Inject(ControlService)private host:ControlService,@Inject(RagMonitoringService)private rag:RagMonitoringService,@Inject(LegacyControlService)private legacy:LegacyControlService,@Inject(EnvironmentProvisioningService)private provisioning:EnvironmentProvisioningService){}
 async request(user:string,path:string,body?:Record<string,unknown>){
  if(!this.plugins.isEnabled('environment-management'))throw new HttpException('A gestão de ambientes está desativada.',409);
  if(user!=='system')await this.access.require(user,body?'environments.manage':'environments.read');
  const [route,query='']=path.split('?');
  if(route==='/overview'&&!body)return this.host.overview();
  if(route==='/rag'&&!body)return this.rag.overview();
  if(route==='/ai-metrics'&&!body){const days=Number(new URLSearchParams(query).get('days')||30);if(![7,30,90].includes(days))throw new HttpException('Período inválido; use 7, 30 ou 90 dias.',400);return this.rag.aiEconomy(days)}
  if(route==='/environments'&&!body||route==='/jobs'&&!body||route==='/plans'&&body||route==='/jobs'&&body||/^\/jobs\/[0-9a-f-]{36}(?:\/log|\/recover)?$/i.test(route))return this.legacy.handle(path,body?'POST':'GET',user,body);
  throw new HttpException('Recurso do Control inexistente.',404);
 }
 async action(user:string,id:string,action:unknown){if(!this.plugins.isEnabled('environment-management'))throw new HttpException('A gestão de ambientes está desativada.',409);await this.access.require(user,'environments.manage');if(!['start','stop','restart'].includes(String(action)))throw new HttpException('Ação inválida.',400);return this.host.action(id,action as 'start'|'stop'|'restart')}
 async stopDocker(user:string,id:string){if(!this.plugins.isEnabled('environment-management'))throw new HttpException('A gestão de ambientes está desativada.',409);await this.access.require(user,'environments.manage');return this.host.stopDocker(id)}
}
@Controller('environment-management')
export class EnvironmentManagementController{
 constructor(@Inject(EnvironmentControl)private control:EnvironmentControl,@Inject(CoreCompatibilityReport)private report:CoreCompatibilityReport,@Inject(AccessService)private access:AccessService,@Inject(EnvironmentProvisioningService)private provisioning:EnvironmentProvisioningService){}
 private user(req:AccessRequest){if(!req.orbitActor)throw new HttpException('Autenticação necessária.',401);return req.orbitActor}
 @Get()list(@Req()req:AccessRequest){return this.control.request(this.user(req),'/environments')}
 @Get('overview')overview(@Req()req:AccessRequest){return this.control.request(this.user(req),'/overview')}
 @Get('rag')rag(@Req()req:AccessRequest){return this.control.request(this.user(req),'/rag')}
 @Get('ai-metrics')aiMetrics(@Req()req:AccessRequest,@Query('days')days='30'){if(!['7','30','90'].includes(days))throw new HttpException('Período inválido; use 7, 30 ou 90 dias.',400);return this.control.request(this.user(req),`/ai-metrics?days=${days}`)}
 @Get('runtime')async runtime(@Req()req:AccessRequest){await this.access.require(this.user(req),'environments.read');return this.report.report()}
 @Post('plans')plan(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){if(Object.keys(body).some(k=>k!=='target')||typeof body.target!=='string')throw new HttpException('Destino inválido.',400);return this.control.request(this.user(req),'/plans',{target:body.target})}
 @Post('jobs')start(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){if(Object.keys(body).some(k=>!['target','operation','planId'].includes(k))||!['check','update'].includes(String(body.operation))||typeof body.target!=='string')throw new HttpException('Operação inválida.',400);return this.control.request(this.user(req),'/jobs',body)}
 @Post('jobs/:id/recover')recover(@Req()req:AccessRequest,@Param('id')id:string,@Body()body:Record<string,unknown>){if(!/^[0-9a-f-]{36}$/.test(id)||Object.keys(body).some(k=>k!=='acknowledgement')||typeof body.acknowledgement!=='string')throw new HttpException('Confirmação de recuperação inválida.',400);return this.control.request(this.user(req),'/jobs/'+id+'/recover',body)}
 @Get('jobs/:id/log')log(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[0-9a-f-]{36}$/.test(id))throw new HttpException('ID inválido.',400);return this.control.request(this.user(req),'/jobs/'+id+'/log')}
 @Get('jobs/:id')job(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[0-9a-f-]{36}$/.test(id))throw new HttpException('ID inválido.',400);return this.control.request(this.user(req),'/jobs/'+id)}
 @Post('applications/:id/actions')action(@Req()req:AccessRequest,@Param('id')id:string,@Body()body:Record<string,unknown>){if(!/^[a-z][a-z0-9-]{0,79}$/.test(id)||Object.keys(body).some(k=>k!=='action'))throw new HttpException('Ação inválida.',400);return this.control.action(this.user(req),id,body.action)}
 @Post('docker/:id/stop')stopDocker(@Req()req:AccessRequest,@Param('id')id:string){return this.control.stopDocker(this.user(req),id)}
 @Post('provision/environments')async createEnvironment(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){const user=this.user(req);await this.access.require(user,'environments.manage');if(!body||typeof body!=='object'||Array.isArray(body))throw new HttpException('Solicitação inválida.',400);return this.provisioning.createEnvironment(body)}
 @Get('provision/workspaces')async provisionWorkspaces(@Req()req:AccessRequest){const user=this.user(req);await this.access.require(user,'environments.read');return this.provisioning.workspaceGroups()}
 @Post('provision/workspace-project')async createWorkspaceProject(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){const user=this.user(req);await this.access.require(user,'environments.manage');if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['requestId','title','groupId','environmentId','lists','sourceJobId','demandIds'].includes(key))||body.environmentId!==undefined&&typeof body.environmentId!=='string'||body.demandIds!==undefined&&!Array.isArray(body.demandIds))throw new HttpException('Solicitação inválida.',400);return this.provisioning.createWorkspaceProject({requestId:String(body.requestId||''),title:String(body.title||''),groupId:String(body.groupId||''),environmentId:typeof body.environmentId==='string'?body.environmentId:undefined,lists:Array.isArray(body.lists)?body.lists.map(String):undefined,sourceJobId:typeof body.sourceJobId==='string'?body.sourceJobId:undefined,demandIds:Array.isArray(body.demandIds)?body.demandIds.map(String):undefined})}
}
