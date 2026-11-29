import {Body,Controller,Get,HttpException,Inject,Injectable,OnModuleInit,Param,Post,Query,Req} from '@nestjs/common';
import {writeFile,rename,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {AccessService,type AccessRequest} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {coreVersion,inheritedCoreCompatibility} from '../core-compatibility';

/** Publishes a private, secret-free compatibility inventory even in customer instances. */
@Injectable()
export class CoreCompatibilityReport implements OnModuleInit{
 constructor(@Inject(PluginRegistry)private registry:PluginRegistry){}
 report(){return {core:coreVersion,generatedAt:new Date().toISOString(),plugins:this.registry.list().map(p=>({id:p.id,version:p.version,dependencies:p.dependencies||[],coreCompatibility:p.coreCompatibility||inheritedCoreCompatibility}))}}
 async onModuleInit(){const path=process.env.ORBIT_COMPATIBILITY_REPORT||'/data/config/runtime-compatibility.json';try{await mkdir(dirname(path),{recursive:true});await writeFile(path+'.tmp',JSON.stringify(this.report(),null,2),{mode:0o600});await rename(path+'.tmp',path)}catch(error){if(process.env.ORBIT_ENV)throw error;console.warn('Relatório de compatibilidade não persistido neste processo local.',String(error))}}
}
@Injectable()
export class EnvironmentControl{
 constructor(@Inject(AccessService)private access:AccessService,@Inject(PluginRegistry)private plugins:PluginRegistry){}
 async request(user:string,path:string,body?:Record<string,unknown>){return this.forward(user,`/environment-management${path}`,body)}
 async requestSpider(user:string,path:string,body?:Record<string,unknown>){return this.forward(user,`/spider-operations${path}`,body)}
 private async forward(user:string,path:string,body?:Record<string,unknown>){
  if(!this.plugins.isEnabled('environment-management'))throw new HttpException('A gestão de ambientes está desativada.',409);
  await this.access.require(user,body?'environments.manage':'environments.read');
  const configured=process.env.ORBIT_ENVIRONMENT_CONTROL_URL,token=process.env.ORBIT_ENVIRONMENT_CONTROL_TOKEN;
  if(!configured||!token)throw new HttpException('Configure a conexão autenticada com o Control nas configurações do plugin.',409);
  let base:URL;try{base=new URL(configured)}catch{throw new HttpException('Endereço do Control inválido.',409)}
  if(!['http:','https:'].includes(base.protocol)||base.username||base.password||base.search||base.hash)throw new HttpException('Endereço do Control inválido.',409);
  const target=new URL(path,base.origin);
  let response:Response;try{response=await fetch(target,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000),redirect:'error'})}catch{throw new HttpException('O Control não respondeu. As operações já registradas continuam independentes da aplicação.',503)}
  let result:unknown;try{result=await response.json()}catch{result={message:'Resposta inválida do Control.'}}
  if(!response.ok)throw new HttpException(typeof result==='string'?result:result&&typeof result==='object'?result:{message:'Falha na solicitação ao Control.'},response.status);return result;
 }
}
@Controller('environment-management')
export class EnvironmentManagementController{
 constructor(@Inject(EnvironmentControl)private control:EnvironmentControl,@Inject(CoreCompatibilityReport)private report:CoreCompatibilityReport,@Inject(AccessService)private access:AccessService){}
 private user(req:AccessRequest){if(!req.orbitActor)throw new HttpException('Autenticação necessária.',401);return req.orbitActor}
 @Get()list(@Req()req:AccessRequest){return this.control.request(this.user(req),'/environments')}
 @Get('overview')overview(@Req()req:AccessRequest){return this.control.request(this.user(req),'/overview')}
 @Get('rag')rag(@Req()req:AccessRequest){return this.control.request(this.user(req),'/rag')}
 @Get('ai-metrics')aiMetrics(@Req()req:AccessRequest,@Query('days')days='30'){if(!['7','30','90'].includes(days))throw new HttpException('Período inválido; use 7, 30 ou 90 dias.',400);return this.control.request(this.user(req),`/ai-metrics?days=${days}`)}
 @Post('provision/environments')provisionEnvironment(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['id','name'].includes(key))||typeof body.id!=='string'||typeof body.name!=='string')throw new HttpException('Solicitação de ambiente inválida.',400);return this.control.request(this.user(req),'/provision/environments',body)}
 @Get('provision/workspaces')provisionWorkspaces(@Req()req:AccessRequest){return this.control.request(this.user(req),'/provision/workspaces')}
 @Post('provision/workspace-project')provisionWorkspaceProject(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['requestId','title','groupId','environmentId','lists','sourceJobId','demandIds'].includes(key))||typeof body.requestId!=='string'||typeof body.title!=='string'||typeof body.groupId!=='string'||typeof body.environmentId!=='string'||body.lists!==undefined&&!Array.isArray(body.lists)||body.demandIds!==undefined&&!Array.isArray(body.demandIds))throw new HttpException('Solicitação de projeto inválida.',400);return this.control.request(this.user(req),'/provision/workspace-project',body)}
 @Get('runtime')async runtime(@Req()req:AccessRequest){await this.access.require(this.user(req),'environments.read');return this.report.report()}
 @Post('plans')plan(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){if(Object.keys(body).some(k=>k!=='target')||typeof body.target!=='string')throw new HttpException('Destino inválido.',400);return this.control.request(this.user(req),'/plans',{target:body.target})}
 @Post('jobs')start(@Req()req:AccessRequest,@Body()body:Record<string,unknown>){if(Object.keys(body).some(k=>!['target','operation','planId'].includes(k))||!['check','update'].includes(String(body.operation))||typeof body.target!=='string')throw new HttpException('Operação inválida.',400);return this.control.request(this.user(req),'/jobs',body)}
 @Get('jobs/:id/log')log(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[0-9a-f-]{36}$/.test(id))throw new HttpException('ID inválido.',400);return this.control.request(this.user(req),'/jobs/'+id+'/log')}
 @Get('jobs/:id')job(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[0-9a-f-]{36}$/.test(id))throw new HttpException('ID inválido.',400);return this.control.request(this.user(req),'/jobs/'+id)}
 @Post('applications/:id/actions')applicationAction(@Req()req:AccessRequest,@Param('id')id:string,@Body()body:Record<string,unknown>){if(!/^[a-z][a-z0-9-]{0,79}$/.test(id)||!body||Object.keys(body).some(key=>key!=='action')||!['start','stop','restart'].includes(String(body.action)))throw new HttpException('Ação de ambiente inválida.',400);return this.control.request(this.user(req),`/applications/${encodeURIComponent(id)}/actions`,body)}
 @Post('docker/:id/stop')stopDocker(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(id))throw new HttpException('Identificador de container inválido.',400);return this.control.request(this.user(req),`/docker/${encodeURIComponent(id)}/stop`,{})}
}

@Controller('spider-operations')
export class SpiderOperationsProxyController{
 constructor(@Inject(EnvironmentControl)private control:EnvironmentControl){}
 private user(req:AccessRequest){if(!req.orbitActor)throw new HttpException('Autenticação necessária.',401);return req.orbitActor}
 @Get()overview(@Req()req:AccessRequest){return this.control.requestSpider(this.user(req),'')}
 @Get('jobs/:id/logs')logs(@Req()req:AccessRequest,@Param('id')id:string,@Query('after')after?:string){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id))throw new HttpException('Identificador de rastreio inválido.',400);const suffix=after?`?after=${encodeURIComponent(after)}`:'';return this.control.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/logs${suffix}`)}
 @Get('jobs/:id/demands')demands(@Req()req:AccessRequest,@Param('id')id:string){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id))throw new HttpException('Identificador de rastreio inválido.',400);return this.control.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/demands`)}
 @Post('jobs/:id/demands/:demandId/approve')approve(@Req()req:AccessRequest,@Param('id')id:string,@Param('demandId')demandId:string,@Body()body:Record<string,unknown>){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id)||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(demandId)||!body||Object.keys(body).some(key=>key!=='reason')||typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>4000)throw new HttpException('Solicitação de aprovação inválida.',400);return this.control.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/demands/${encodeURIComponent(demandId)}/approve`,body)}
 @Post('jobs/:id/actions')action(@Req()req:AccessRequest,@Param('id')id:string,@Body()body:Record<string,unknown>){if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id)||!body||Object.keys(body).some(key=>!['action','reason'].includes(key))||!['retry','intervene'].includes(String(body.action))||typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>4000)throw new HttpException('Solicitação de intervenção inválida.',400);return this.control.requestSpider(this.user(req),`/jobs/${encodeURIComponent(id)}/actions`,body)}
}
