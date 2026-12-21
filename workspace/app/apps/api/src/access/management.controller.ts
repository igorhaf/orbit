import {Body,Controller,Delete,Get,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import {AccessRequest,AccessService} from './access';
import {AccessManagement} from './management.service';

@Controller('access')
export class AccessManagementController {
 constructor(@Inject(AccessManagement) private service:AccessManagement,@Inject(AccessService) private access:AccessService){}
 @Get('privileges') privileges(){return this.access.privilegeCatalog()}
 @Patch('privileges') settings(@Req() req:AccessRequest,@Body() body:Record<string,unknown>){return this.service.settings(req.orbitActor!,body)}
 @Get('groups') groups(){return this.service.groups()}
 @Post('groups') create(@Req() req:AccessRequest,@Body() body:Record<string,unknown>){return this.service.group(req.orbitActor!,body)}
 @Patch('groups/:id') update(@Req() req:AccessRequest,@Param('id') key:string,@Body() body:Record<string,unknown>){return this.service.group(req.orbitActor!,body,key)}
 @Delete('groups/:id') delete(@Req() req:AccessRequest,@Param('id') key:string){return this.service.delete(req.orbitActor!,key)}
 @Get('users/:id/exceptions') exceptions(@Param('id') user:string){return this.service.exceptions(user)}
 @Patch('users/:id/exceptions') saveExceptions(@Req() req:AccessRequest,@Param('id') user:string,@Body() body:Record<string,unknown>){return this.service.saveExceptions(req.orbitActor!,user,body)}
}
