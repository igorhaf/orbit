import {Body,Controller,Get,Inject,Param,Patch,Req} from '@nestjs/common';
import type {Request} from 'express';
import {AccessService} from '../access/access';
import {CardTypesService,cardTypeError} from './card-types-host';

@Controller()
export class CardTypesController {
 constructor(@Inject(CardTypesService) private service:CardTypesService,@Inject(AccessService) protected access:AccessService){}
 protected async user(req:Request){return (await this.access.authenticate(String(req.headers.authorization||'').replace(/^Bearer /,''))).id}
 @Get('boards/:id/card-types') async board(@Req() req:Request,@Param('id') boardId:string){return this.service.boardTypes(boardId,await this.user(req))}
 @Get('cards/:id/type') card(@Req() req:Request,@Param('id') cardId:string){return this.user(req).then(user=>this.service.cardType(cardId,user))}
 @Patch('cards/:id/type') async select(@Req() req:Request,@Param('id') cardId:string,@Body() body:Record<string,unknown>){if(Object.keys(body).some(key=>key!=='typeId'))cardTypeError('Campo inválido.');return this.service.select(cardId,await this.user(req),body.typeId)}
 @Get('card-types/config') config(@Req() req:Request){return this.user(req).then(user=>this.service.config(user))}
 @Patch('card-types/config') async setConfig(@Req() req:Request,@Body() body:Record<string,unknown>){return this.service.setConfig(await this.user(req),body)}
}
