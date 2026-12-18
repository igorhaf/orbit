import {Body,Controller,Get,Inject,Param,Patch,Post,Put,Query,Req} from '@nestjs/common';
import {Db} from '../db';
import {AccessService,deny,id,text,type AccessRequest} from './access-engine';
export * from './access-engine';

@Controller('access')
export class AccessController {
 constructor(@Inject(AccessService) private access:AccessService,@Inject(Db) private db:Db){}
 @Get('me') me(@Req() req:AccessRequest){return this.access.me(req.orbitActor!)}
 @Get('profile-simulation') profileSimulation(@Req() req:AccessRequest){return this.access.simulationRoles(req.orbitActor!)}
 @Get('profile-simulation-roles') async profileSimulationRolesForShell(@Req() req:AccessRequest){if(!(await this.access.account(req.orbitActor!)).is_root_actor)deny();return (await this.access.roles()).map(role=>({id:role.id,name:role.name}))}
 @Post('profile-simulation') recordProfileSimulation(@Req() req:AccessRequest){return this.access.recordSimulation(req.orbitActor!)}
 @Get('simulation/roles') simulationRoles(@Req() req:AccessRequest){return this.access.simulationRoles(req.orbitActor!).then(result=>result.roles)}
 @Get('simulation/context') simulationContext(@Req() req:AccessRequest){return this.access.simulationContext(req.orbitActor!)}
 @Get('profile-simulation/context') profileSimulationContext(@Req() req:AccessRequest){return this.access.simulationContext(req.orbitActor!)}
 @Get('users') users(){return this.access.users()}
 @Get('roles') roles(){return this.access.roles()}
 @Get('permissions') permissions(){return this.access.catalog()}
 @Get('scopes/:type/:scope/assignments') scopedAssignments(@Req() req:AccessRequest,@Param('type') type:string,@Param('scope') scope:string){return this.access.scopedAssignments(req.orbitActor!,type,scope)}
 @Put('scopes/:type/:scope/users/:user/roles') scopedRoles(@Req() req:AccessRequest,@Param('type') type:string,@Param('scope') scope:string,@Param('user') user:string,@Body() body:Record<string,unknown>){return this.access.assignScopedRoles(req.orbitActor!,user,type,scope,body.roles)}
 @Get('audit') async audit(@Req() req:AccessRequest,@Query('scope_type') scopeType?:string,@Query('scope_id') scopeId?:string){await this.access.require(req.orbitActor!,'access.audit.read');if(Boolean(scopeType)!==Boolean(scopeId))deny('Informe o tipo e o identificador do escopo juntos.',400);const type=scopeType?text(scopeType,80):null;const key=scopeId?id(scopeId):null;return this.db.query('SELECT a.*,u.name AS actor_name FROM access_audit a LEFT JOIN users u ON u.id=a.actor_id WHERE ($1::text IS NULL OR a.scope_type=$1) AND ($2::uuid IS NULL OR a.scope_id=$2) ORDER BY a.id DESC LIMIT 200',[type,key])}
 @Post('users') create(@Req() req:AccessRequest,@Body() body:Record<string,unknown>){return this.access.createUser(req.orbitActor!,body)}
 @Patch('users/:id') update(@Req() req:AccessRequest,@Param('id') user:string,@Body() body:Record<string,unknown>){return this.access.updateUser(req.orbitActor!,user,body)}
 @Post('roles/:id') role(@Req() req:AccessRequest,@Param('id') role:string,@Body() body:Record<string,unknown>){return this.access.saveRole(req.orbitActor!,role,body)}
}
