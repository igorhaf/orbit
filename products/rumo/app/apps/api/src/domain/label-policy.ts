import {labelColorOptions} from '../card-rules';
type Reject=(message:string,status?:number)=>never;
export type LabelPayload=Record<string,unknown>;
export type ExclusiveLabel={name:string;color:string};

export function labelUuid(value:string,reject:Reject){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))reject('ID inválido.');return value}
function text(value:unknown,name:string,max:number,reject:Reject):string{if(typeof value!=='string')return reject(`${name} inválido.`);if(value.length>max)return reject(`${name} inválido.`);return value}
function requiredText(value:unknown,name:string,max:number,reject:Reject):string{if(typeof value!=='string')return reject(`${name} inválido.`);const trimmed=value.trim();if(!trimmed||trimmed.length>max)return reject(`${name} inválido.`);return trimmed}
export function newLabel(body:LabelPayload,reject:Reject){
  const name=body.name===undefined?'':text(body.name,'Nome',100,reject).trim();
  const color=requiredText(body.color,'Cor',32,reject);
  if(!labelColorOptions.has(color))reject('Cor inválida.');
  return {name,color};
}
export function changedLabel(body:LabelPayload,reject:Reject){
  const name=body.name===undefined?null:text(body.name,'Nome',100,reject).trim();
  const color=body.color===undefined?null:requiredText(body.color,'Cor',32,reject);
  if(color&&!labelColorOptions.has(color))reject('Cor inválida.');
  return {name,color};
}
export function assertLabelCard(card:{closed_at:Date|null;archived_at:Date|null;list_archived:Date|null;kind:string},reject:Reject){
  if(card.closed_at)reject('Este quadro está fechado. Reabra-o para editar.',409);
  if(card.archived_at||card.list_archived)reject('Este cartão está arquivado.',409);
  if(!['normal','template'].includes(card.kind))reject('Este tipo de cartão não possui detalhes editáveis.',409);
}
export function validateExclusiveLabel(selected:ExclusiveLabel,names:readonly string[],reject:Reject){
  if(!selected||typeof selected.name!=='string'||!selected.name.trim()||selected.name.length>100||!labelColorOptions.has(selected.color)||!Array.isArray(names)||!names.includes(selected.name)||names.some(name=>typeof name!=='string'||!name.trim()||name.length>100))reject('Grupo de etiquetas inválido.');
}
