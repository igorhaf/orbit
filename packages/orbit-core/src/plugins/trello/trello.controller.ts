import {Body,Controller,Delete,Get,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {FeaturesService} from '../../features';
import {TrelloSyncService} from './trello-sync.service';

@Controller()
export class TrelloController {
  constructor(@Inject(TrelloSyncService) private trello:TrelloSyncService,@Inject(FeaturesService) private features:FeaturesService){}
  @Get('boards/:id/trello') connections(@Req() req:Request,@Param('id') boardId:string){return this.trello.connections(boardId,this.features.user(req))}
  @Get('boards/:id/trello/:connectionId/pending') pending(@Req() req:Request,@Param('id') boardId:string,@Param('connectionId') connectionId:string){return this.trello.pendingCreates(boardId,this.features.user(req),connectionId)}
  @Post('boards/:id/trello/:connectionId/reconcile') reconcile(@Req() req:Request,@Param('id') boardId:string,@Param('connectionId') connectionId:string,@Body() body:Record<string,unknown>){return this.trello.reconcileCreate(boardId,this.features.user(req),connectionId,body)}
  @Get('boards/:id/trello/available') available(@Req() req:Request,@Param('id') boardId:string){return this.trello.available(boardId,this.features.user(req))}
  @Post('boards/:id/trello') connect(@Req() req:Request,@Param('id') boardId:string,@Body() body:Record<string,unknown>){return this.trello.connect(boardId,this.features.user(req),body.trello_board_id)}
  @Post('boards/:id/trello/sync') sync(@Req() req:Request,@Param('id') boardId:string){return this.trello.syncBoard(boardId,this.features.user(req))}
  @Delete('boards/:id/trello/:connectionId') disconnect(@Req() req:Request,@Param('id') boardId:string,@Param('connectionId') connectionId:string){return this.trello.disconnect(boardId,this.features.user(req),connectionId)}
  @Get('lists/:id/trello') listOptions(@Req() req:Request,@Param('id') listId:string){return this.trello.listOptions(listId,this.features.user(req))}
  @Patch('lists/:id/trello') mapList(@Req() req:Request,@Param('id') listId:string,@Body() body:Record<string,unknown>){return this.trello.mapList(listId,this.features.user(req),body.connection_id,body.trello_list_id)}
}
