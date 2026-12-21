import {Body,Controller,Get,Patch,Param,Req,Inject} from '@nestjs/common';
import type {Request} from 'express';
import {AccessService} from '../../access/access';
import {BoardViewsService} from './board-views.service';

@Controller('boards/:id/views')
export class BoardViewsController {
  constructor(@Inject(BoardViewsService) private service:BoardViewsService,@Inject(AccessService) private access:AccessService){}
  private async user(req:Request){return (await this.access.authenticate(String(req.headers.authorization||'').replace(/^Bearer /,''))).id;}
  @Get() async list(@Req() req:Request,@Param('id') board:string){return this.service.available(board,await this.user(req));}
  @Patch() async save(@Req() req:Request,@Param('id') board:string,@Body() body:Record<string,unknown>){return this.service.save(board,await this.user(req),body);}
  @Patch('structured/cards/:cardId/parent') async parent(@Req() req:Request,@Param('id') board:string,@Param('cardId') card:string,@Body() body:Record<string,unknown>){return this.service.setParent(board,await this.user(req),card,body);}
  @Get(':viewId/relations') async relations(@Req() req:Request,@Param('id') board:string,@Param('viewId') view:string){return this.service.relations(board,await this.user(req),view);}
}
