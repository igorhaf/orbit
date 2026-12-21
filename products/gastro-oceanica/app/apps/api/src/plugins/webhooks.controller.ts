import {Body,Controller,Delete,Get,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import type {AccessRequest} from '../access/access';
import {WebhooksService} from '../adapters/webhook-service';

@Controller('workspaces/:workspace/webhooks')
export class WebhooksController {
 constructor(@Inject(WebhooksService) private readonly service:WebhooksService){}
 @Get('event-types') eventTypes(@Req() req:AccessRequest,@Param('workspace') workspace:string){return this.service.eventTypes(req.orbitActor!,workspace)}
 @Get() list(@Req() req:AccessRequest,@Param('workspace') workspace:string){return this.service.list(req.orbitActor!,workspace)}
 @Post() create(@Req() req:AccessRequest,@Param('workspace') workspace:string,@Body() body:Record<string,unknown>){return this.service.create(req.orbitActor!,workspace,body)}
 @Patch(':id') update(@Req() req:AccessRequest,@Param('workspace') workspace:string,@Param('id') idValue:string,@Body() body:Record<string,unknown>){return this.service.update(req.orbitActor!,workspace,idValue,body)}
 @Delete(':id') remove(@Req() req:AccessRequest,@Param('workspace') workspace:string,@Param('id') idValue:string){return this.service.remove(req.orbitActor!,workspace,idValue)}
}
