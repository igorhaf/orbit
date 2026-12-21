import {Body,Controller,Delete,Get,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {CardExtensionsService} from '../adapters/card-extensions';
import type {ExtensionPayload as Payload} from '../ports/card-extensions';

@Controller()
export class CardExtensionsController {
  constructor(@Inject(CardExtensionsService) private service:CardExtensionsService){}
  @Get('cards/:cardId/contexts') contexts(@Req() request:Request,@Param('cardId') cardId:string){return this.service.contexts(cardId,this.service.user(request))}
  @Patch('cards/:cardId/contexts') updateContexts(@Req() request:Request,@Param('cardId') cardId:string,@Body() body:Payload){return this.service.updateContexts(cardId,this.service.user(request),body)}
  @Get('cards/:cardId/extensions') details(@Req() request:Request,@Param('cardId') cardId:string){return this.service.details(cardId,this.service.user(request))}
  @Get('boards/:boardId/checklists/catalog') catalog(@Req() request:Request,@Param('boardId') boardId:string){return this.service.catalog(boardId,this.service.user(request))}
  @Post('cards/:cardId/checklists') createChecklist(@Req() request:Request,@Param('cardId') cardId:string,@Body() body:Payload){return this.service.createChecklist(cardId,this.service.user(request),body)}
  @Patch('checklists/:id') updateChecklist(@Req() request:Request,@Param('id') id:string,@Body() body:Payload){return this.service.updateChecklist(id,this.service.user(request),body)}
  @Delete('checklists/:id') deleteChecklist(@Req() request:Request,@Param('id') id:string){return this.service.deleteChecklist(id,this.service.user(request))}
  @Post('checklists/:id/items') addItems(@Req() request:Request,@Param('id') id:string,@Body() body:Payload){return this.service.addItems(id,this.service.user(request),body)}
  @Patch('checklist-items/:id') updateItem(@Req() request:Request,@Param('id') id:string,@Body() body:Payload){return this.service.updateItem(id,this.service.user(request),body)}
  @Delete('checklist-items/:id') deleteItem(@Req() request:Request,@Param('id') id:string){return this.service.deleteItem(id,this.service.user(request))}
  @Post('checklist-items/:id/convert') convertItem(@Req() request:Request,@Param('id') id:string,@Body() body:Payload){return this.service.convertItem(id,this.service.user(request),body)}
  @Get('boards/:boardId/custom-fields') fields(@Req() request:Request,@Param('boardId') boardId:string){return this.service.fields(boardId,this.service.user(request))}
  @Post('boards/:boardId/custom-fields') createField(@Req() request:Request,@Param('boardId') boardId:string,@Body() body:Payload){return this.service.createField(boardId,this.service.user(request),body)}
  @Patch('boards/:boardId/custom-fields/:id') updateField(@Req() request:Request,@Param('boardId') boardId:string,@Param('id') id:string,@Body() body:Payload){return this.service.updateField(boardId,id,this.service.user(request),body)}
  @Delete('boards/:boardId/custom-fields/:id') deleteField(@Req() request:Request,@Param('boardId') boardId:string,@Param('id') id:string){return this.service.deleteField(boardId,id,this.service.user(request))}
  @Post('cards/:cardId/custom-fields/:id') setValue(@Req() request:Request,@Param('cardId') cardId:string,@Param('id') id:string,@Body() body:Payload){return this.service.setValue(cardId,id,this.service.user(request),body)}
}
