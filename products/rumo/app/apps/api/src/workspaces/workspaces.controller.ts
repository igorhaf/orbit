import {Body,Controller,Delete,Get,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import {id} from '../access/access';
import type {AccessRequest} from '../access/access';
import {WorkspacesService} from '../adapters/workspace-groups';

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
