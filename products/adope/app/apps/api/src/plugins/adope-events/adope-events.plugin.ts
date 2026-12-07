import {Body,Controller,Delete,Get,HttpException,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {Db} from '../../db';
import type {PluginDefinition} from '../contract';

type ActorRequest=Request&{orbitActor?:string};
type EventStatus='draft'|'published'|'archived';
type EventInput={
 title?:unknown;category?:unknown;eventDate?:unknown;eventTime?:unknown;endDate?:unknown;endTime?:unknown;
 allDay?:unknown;place?:unknown;displayStatus?:unknown;description?:unknown;sourceUrl?:unknown;
 publicationStatus?:unknown;position?:unknown;
};

const fail=(message:string,status=400):never=>{throw new HttpException({message},status)};
const textValue=(value:unknown,label:string,max:number,required=false)=>{
 if(typeof value!=='string')return required?fail(`${label} inválido.`):'';
 const result=value.trim();
 if((required&&!result)||result.length>max)fail(`${label} inválido.`);
 return result;
};
const validDate=(value:unknown,label:string,required=false)=>{
 const result=textValue(value,label,10,required);
 if(!result)return '';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(result))return fail(`${label} inválida.`);
 const parsed=new Date(`${result}T00:00:00.000Z`);
 if(Number.isNaN(parsed.valueOf())||parsed.toISOString().slice(0,10)!==result)return fail(`${label} inválida.`);
 return result;
};
const validTime=(value:unknown,label:string)=>{
 const result=textValue(value,label,8);
 if(!result)return '';
 const match=/^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(result);
 if(!match||Number(match[1])>23||Number(match[2])>59||Number(match[3]||0)>59)return fail(`${label} inválido.`);
 return `${match[1]}:${match[2]}:${match[3]||'00'}`;
};
const eventId=(value:string)=>{
 if(!/^[0-9a-f-]{36}$/i.test(value))return fail('ID do evento inválido.');
 return value;
};
const statusValue=(value:unknown):EventStatus=>{
 if(value==='draft'||value==='published'||value==='archived')return value;
 return fail('Estado de publicação inválido.');
};
const sourceUrl=(value:unknown)=>{
 const result=textValue(value,'Link de referência',2000);
 if(!result)return '';
 try{const parsed=new URL(result);if(!['http:','https:'].includes(parsed.protocol))return fail('Use um link HTTP ou HTTPS.');}
 catch{return fail('Link de referência inválido.');}
 return result;
};
const uuidActor=(request:ActorRequest)=>{
 if(!request.orbitActor)return fail('Autenticação necessária.',401);
 return request.orbitActor;
};

function normalize(input:EventInput){
 const title=textValue(input.title,'Título',180,true);
 const category=textValue(input.category,'Categoria',80);
 const eventDate=validDate(input.eventDate,'Data do evento',true);
 const allDay=input.allDay===true;
 const eventTime=allDay?'':validTime(input.eventTime,'Horário do evento');
 const endDate=validDate(input.endDate,'Data final');
 const endTime=allDay?'':validTime(input.endTime,'Horário final');
 if(endDate&&endDate<eventDate)return fail('A data final não pode ser anterior à data do evento.');
 if(endDate===eventDate&&eventTime&&endTime&&endTime<eventTime)return fail('O horário final não pode ser anterior ao horário do evento.');
 const publicationStatus=statusValue(input.publicationStatus);
 const position=Number.isInteger(input.position)?Number(input.position):0;
 if(position<0||position>10000)return fail('Posição inválida.');
 return {
  title,category,eventDate,eventTime:eventTime||null,endDate:endDate||null,endTime:endTime||null,allDay,
  place:textValue(input.place,'Local',300),displayStatus:textValue(input.displayStatus,'Informação de status',100),
  description:textValue(input.description,'Descrição',5000),sourceUrl:sourceUrl(input.sourceUrl),publicationStatus,position
 };
}

export const adopeEventsPlugin:PluginDefinition={
 id:'adope-events',name:'Agenda de eventos Adope',version:'1.0.0',parentPlugin:'adope-site',dependencies:['adope-site'],
 description:'Cadastro e publicação dos eventos exibidos na agenda pública da Adope, com datas próprias e estado editorial.',
 handlesRoute:path=>path==='/public/adope/events'||path==='/adope/events'||path.startsWith('/adope/events/'),
 routePermission:(path,method)=>path==='/public/adope/events'?null:`adope.events.${['GET','HEAD'].includes(method)?'read':'write'}`,
 capabilities:[
  {id:'events.read',name:'Consultar a agenda de eventos',permissions:['adope.events.read']},
  {id:'events.write',name:'Editar a agenda de eventos',permissions:['adope.events.write']}
 ],
 contributions:{navigation:[{id:'adope-events',label:'Agenda',href:'/site/events',permission:'adope.events.read',order:13}]}
};

@Controller()
export class AdopeEventsController{
 constructor(@Inject(Db) private db:Db){}

 @Get('public/adope/events') publicEvents(){
  return this.db.query(`SELECT id,title,category,event_date,event_time,end_date,end_time,all_day,place,display_status,description,source_url,position
   FROM adope_events WHERE publication_status='published'
   ORDER BY CASE WHEN event_date>=CURRENT_DATE THEN 0 ELSE 1 END,
    CASE WHEN event_date>=CURRENT_DATE THEN event_date END ASC NULLS LAST,
    CASE WHEN event_date<CURRENT_DATE THEN event_date END DESC NULLS LAST,
    event_time ASC NULLS LAST,position,title`);
 }

 @Get('adope/events') managementList(){
  return this.db.query(`SELECT id,title,category,event_date,event_time,end_date,end_time,all_day,place,display_status,description,source_url,publication_status,position,created_at,updated_at
   FROM adope_events WHERE publication_status<>'archived' ORDER BY event_date DESC,event_time DESC NULLS LAST,position,title`);
 }

 @Post('adope/events') async create(@Req()request:ActorRequest,@Body()body:EventInput){
  const actor=uuidActor(request),event=normalize(body);
  return this.db.one(`INSERT INTO adope_events(title,category,event_date,event_time,end_date,end_time,all_day,place,display_status,description,source_url,publication_status,position,created_by,updated_by)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14) RETURNING *`,
   [event.title,event.category,event.eventDate,event.eventTime,event.endDate,event.endTime,event.allDay,event.place,event.displayStatus,event.description,event.sourceUrl||null,event.publicationStatus,event.position,actor]);
 }

 @Patch('adope/events/:id') async update(@Req()request:ActorRequest,@Param('id')rawId:string,@Body()body:EventInput){
  const actor=uuidActor(request),id=eventId(rawId),event=normalize(body);
  const row=await this.db.one(`UPDATE adope_events SET title=$2,category=$3,event_date=$4,event_time=$5,end_date=$6,end_time=$7,all_day=$8,place=$9,display_status=$10,description=$11,source_url=$12,publication_status=$13,position=$14,updated_by=$15,updated_at=now()
   WHERE id=$1 RETURNING *`,
   [id,event.title,event.category,event.eventDate,event.eventTime,event.endDate,event.endTime,event.allDay,event.place,event.displayStatus,event.description,event.sourceUrl||null,event.publicationStatus,event.position,actor]);
  if(!row)return fail('Evento não encontrado.',404);
  return row;
 }

 @Delete('adope/events/:id') async archive(@Req()request:ActorRequest,@Param('id')rawId:string){
  const actor=uuidActor(request),row=await this.db.one(`UPDATE adope_events SET publication_status='archived',updated_by=$2,updated_at=now() WHERE id=$1 RETURNING id`,[eventId(rawId),actor]);
  if(!row)return fail('Evento não encontrado.',404);
  return {ok:true};
 }
}
