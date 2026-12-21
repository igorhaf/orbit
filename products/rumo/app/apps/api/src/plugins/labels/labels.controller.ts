import {Body,Controller,Delete,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {LabelsManagerService,rejectLabel as fail} from './labels.service';
import {labelUuid,type LabelPayload as Payload} from '../../domain/label-policy';
type ActorRequest=Request&{orbitActor?:string};
const routeId=(value:string|undefined)=>{if(!value)return fail('ID inválido.');return labelUuid(value,fail)};

@Controller()
export class LabelsManagerController{
 constructor(@Inject(LabelsManagerService)private labels:LabelsManagerService){}
 private user(req:ActorRequest){const actor=req.orbitActor;if(!actor)return fail('Autenticação necessária.',401);return actor}
 @Post('boards/:id/labels')create(@Req()req:ActorRequest,@Param('id')id:string|undefined,@Body()body:Payload){return this.labels.create(routeId(id),this.user(req),body)}
 @Patch('boards/:id/labels/:labelId')update(@Req()req:ActorRequest,@Param('id')id:string|undefined,@Param('labelId')labelId:string|undefined,@Body()body:Payload){return this.labels.update(routeId(id),routeId(labelId),this.user(req),body)}
 @Delete('boards/:id/labels/:labelId')delete(@Req()req:ActorRequest,@Param('id')id:string|undefined,@Param('labelId')labelId:string|undefined){return this.labels.delete(routeId(id),routeId(labelId),this.user(req))}
 @Post('cards/:cardId/labels/:labelId/toggle')toggle(@Req()req:ActorRequest,@Param('cardId')cardId:string|undefined,@Param('labelId')labelId:string|undefined){return this.labels.toggle(routeId(cardId),routeId(labelId),this.user(req))}
}
