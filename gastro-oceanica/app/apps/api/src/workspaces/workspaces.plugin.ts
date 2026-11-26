import {Body,Controller,Delete,Get,HttpException,Inject,Injectable,OnModuleInit,Param,Patch,Post,Req} from '@nestjs/common';
import {Db} from '../db';
import {AccessRequest,AccessService,id,text} from '../access/access';
import type {PluginDefinition} from '../plugins/contract';

export const workspacesPlugin:PluginDefinition={id:'workspaces',name:'Grupos',version:'1.0.0',scope:'workspace',configurable:true,description:'Escopos internos das unidades, quadros e permissões do RBAC central.',capabilities:[{id:'workspaces.read',name:'Visualizar escopos internos',permissions:['workspaces.read']},{id:'workspaces.write',name:'Criar escopos internos',permissions:['workspaces.write']},{id:'workspaces.manage',name:'Administrar compartilhamento',permissions:['workspaces.manage']}]};
@Injectable()
export class WorkspacesService implements OnModuleInit {
 constructor(@Inject(Db) private db:Db,@Inject(AccessService) private access:AccessService){}
 onModuleInit(){this.access.registerMembership('workspace',async(user,scope)=>Boolean(await this.db.one('SELECT w.id FROM workspaces w WHERE w.id=$1 AND (w.owner_id=$2 OR EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=w.id AND m.user_id=$2))',[scope,user])));this.access.registerResources({list:(user,type)=>this.visibleResources(user,type),authorize:(user,type,key,write)=>this.resourceAccess(user,type,key,write)});this.access.registerPermissions(['workspaces.read','workspaces.write','workspaces.manage'],'workspaces');this.access.registerRoutes('/workspaces');this.access.registerScope('workspace',async(scope)=>Boolean(await this.db.one('SELECT w.id FROM workspaces w WHERE w.id=$1 AND w.archived_at IS NULL AND w.is_enabled AND NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id=$2 AND NOT enabled)',[scope,'workspaces'])))}
 async list(_user:string){throw new HttpException('Use o contexto de unidades da Gastro Oceânica.',410)}
 async detail(_user:string,_workspace:string){throw new HttpException('Use o contexto de unidades da Gastro Oceânica.',410)}
 async visibleResources(user:string,type:string){if(!this.access.resourceAvailable(type))return [];return (await this.db.query<{resource_id:string}>(`SELECT r.resource_id FROM workspace_resources r JOIN workspaces w ON w.id=r.workspace_id JOIN workspace_members m ON m.workspace_id=w.id AND m.user_id=$1 WHERE r.resource_type=$2 AND w.archived_at IS NULL AND w.is_enabled AND NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id='workspaces' AND NOT enabled)`,[user,type])).map(row=>row.resource_id)}
 async resourceAccess(user:string,type:string,key:string,write:boolean){if(!this.access.resourceAvailable(type))return false;return Boolean(await this.db.one(`SELECT r.resource_id FROM workspace_resources r JOIN workspaces w ON w.id=r.workspace_id JOIN workspace_members m ON m.workspace_id=w.id AND m.user_id=$1 WHERE r.resource_type=$2 AND r.resource_id=$3 AND (NOT $4::boolean OR r.can_edit) AND w.archived_at IS NULL AND w.is_enabled AND NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id='workspaces' AND NOT enabled)`,[user,type,key,write]))}
 async resourceOptions(_user:string,_workspace:string){throw new HttpException('Compartilhamento genérico de grupo não está disponível na Gastro Oceânica.',410)}
 async sharedList(_user:string,_workspace:string){throw new HttpException('Compartilhamento genérico de grupo não está disponível na Gastro Oceânica.',410)}
 async shareResource(_user:string,_workspace:string,_body:Record<string,unknown>){throw new HttpException('Compartilhamento genérico de grupo não está disponível na Gastro Oceânica.',410)}
 async unshare(_user:string,_workspace:string,_type:string,_key:string){throw new HttpException('Compartilhamento genérico de grupo não está disponível na Gastro Oceânica.',410)}

 async create(_user:string,_body:Record<string,unknown>){throw new HttpException('Crie unidades pelo cadastro ROOT de unidades.',410)}
 async update(_user:string,_workspace:string,_body:Record<string,unknown>){throw new HttpException('Administre unidades pelo cadastro ROOT de unidades.',410)}
 async options(_user:string){throw new HttpException('A administração de unidades e acessos fica no cadastro ROOT de unidades.',410)}
 async canManage(user:string,workspace:string){if(await this.access.isRootForAuthorization(user))return true;if(!await this.access.has(user,'workspaces.manage'))return false;return Boolean(await this.db.one('SELECT user_id FROM workspace_members WHERE workspace_id=$1 AND user_id=$2 AND can_manage',[workspace,user]))}
 async shared(user:string,workspace:string,manage=false){if(!await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND is_enabled AND archived_at IS NULL',[workspace]))throw new HttpException('Unidade inexistente ou desativada.',404);if(manage){if(!await this.canManage(user,workspace))throw new HttpException('Compartilhamento não autorizado.',403);return}await this.access.require(user,'workspaces.read');if(!await this.access.isRootForAuthorization(user)&&!await this.db.one('SELECT user_id FROM workspace_members WHERE workspace_id=$1 AND user_id=$2',[workspace,user]))throw new HttpException('Grupo não compartilhado com este usuário.',403)}
 async member(_user:string,_workspace:string,_target:string,_role:unknown){throw new HttpException('Compartilhamento de usuários é administrado fora do produto Gastro Oceânica.',410)}

 async attach(_user:string,_workspace:string,_board:string){throw new HttpException('A movimentação entre unidades deve ocorrer pelos fluxos do produto.',410)}
}
@Controller('workspaces')
export class WorkspacesController {
 constructor(@Inject(WorkspacesService) private service:WorkspacesService){}
 @Get() list(@Req() req:AccessRequest){return this.service.list(req.orbitActor!)}
 @Get('options') options(@Req() req:AccessRequest){return this.service.options(req.orbitActor!)}
 @Post() create(@Req() req:AccessRequest,@Body() body:Record<string,unknown>){return this.service.create(req.orbitActor!,body)}
 @Get(':id') detail(@Req() req:AccessRequest,@Param('id') workspace:string){return this.service.detail(req.orbitActor!,workspace)}
 @Patch(':id') update(@Req() req:AccessRequest,@Param('id') workspace:string,@Body() body:Record<string,unknown>){return this.service.update(req.orbitActor!,workspace,body)}
 @Post(':id/members') member(@Req() req:AccessRequest,@Param('id') workspace:string,@Body() body:Record<string,unknown>){return this.service.member(req.orbitActor!,workspace,id(body.user_id),body.role_id)}
 @Delete(':id/members/:user') remove(@Req() req:AccessRequest,@Param('id') workspace:string,@Param('user') user:string){return this.service.member(req.orbitActor!,workspace,user,null)}
 @Get(':id/resources') resources(@Req() req:AccessRequest,@Param('id') workspace:string){return this.service.sharedList(req.orbitActor!,workspace)}
 @Get(':id/resource-options') resourceOptions(@Req() req:AccessRequest,@Param('id') workspace:string){return this.service.resourceOptions(req.orbitActor!,workspace)}
 @Post(':id/resources') share(@Req() req:AccessRequest,@Param('id') workspace:string,@Body() body:Record<string,unknown>){return this.service.shareResource(req.orbitActor!,workspace,body)}
 @Delete(':id/resources/:type/:resource') unshare(@Req() req:AccessRequest,@Param('id') workspace:string,@Param('type') type:string,@Param('resource') key:string){return this.service.unshare(req.orbitActor!,workspace,type,key)}
 @Post(':id/boards') attach(@Req() req:AccessRequest,@Param('id') workspace:string,@Body() body:Record<string,unknown>){return this.service.attach(req.orbitActor!,workspace,id(body.board_id))}
}
