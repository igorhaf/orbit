import type {CustomFieldInput,ExtensionPayload,ExtensionReject} from '../ports/card-extensions';

export function extensionId(value:string,bad:ExtensionReject){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))bad('ID inválido.');return value;}
export function extensionText(value:unknown,label:string,max:number,bad:ExtensionReject){if(typeof value!=='string'||!value.trim()||value.trim().length>max)bad(`${label} inválido.`);return (value as string).trim();}
export function extensionDate(value:unknown,bad:ExtensionReject){if(value===null||value==='')return null;if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))bad('Data inválida.');return new Date(value as string);}
export function checklistLines(value:unknown,bad:ExtensionReject){
  const raw=typeof value==='string'?value:'';
  if(raw.length>30000)bad('Texto muito longo.');
  const lines=raw.split(/\r?\n/).map(line=>line.replace(/\t/g,' ').trim()).filter(Boolean);
  if(!lines.length||lines.length>100||lines.some(line=>line.length>300))bad('Informe de 1 a 100 itens com até 300 caracteres.');
  return lines;
}
export function extensionPosition(value:unknown,length:number,allowEnd:boolean,bad:ExtensionReject){
  const index=Number(value);
  if(!Number.isInteger(index)||index<0||index>length-(allowEnd?0:1))bad('Posição inválida.');
  return index;
}
export function normalizedChecklistText(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
export function extensionContextIds(value:unknown,cardId:string,bad:ExtensionReject){
  if(!Array.isArray(value)||value.length>50||value.some(id=>typeof id!=='string'))return bad('Informe até 50 cartões de contexto.');
  const ids=[...new Set((value as string[]).map(id=>extensionId(id,bad)))];
  if(ids.includes(cardId))bad('Um cartão não pode ser seu próprio contexto.');
  return ids;
}
const types=new Set(['text','number','date','dropdown','checkbox']);
export function customFieldInput(body:ExtensionPayload,old:{name:string;type:string;options:unknown;show_on_card:boolean}|undefined,bad:ExtensionReject):CustomFieldInput{
  const name=body.name===undefined?old?.name:extensionText(body.name,'Nome',100,bad);
  const type=body.type===undefined?old?.type:extensionText(body.type,'Tipo',16,bad);
  if(!name||!type||!types.has(type))bad('Campo inválido.');
  const raw=body.options===undefined?old?.options??[]:body.options;
  if(!Array.isArray(raw)||raw.length>50||raw.some(option=>typeof option!=='string'||!option.trim()||option.trim().length>100))bad('Opções inválidas.');
  const options=(raw as string[]).map(option=>option.trim());
  if(type==='dropdown'&&(!options.length||new Set(options).size!==options.length))bad('Defina opções únicas para o dropdown.');
  if(type!=='dropdown'&&options.length)bad('Apenas dropdown aceita opções.');
  const show=body.show_on_card===undefined?old?.show_on_card??true:body.show_on_card;
  if(typeof show!=='boolean')bad('Visibilidade inválida.');
  return {name:name as string,type:type as string,options,show:show as boolean};
}
export function customFieldValue(field:{type:string;options:unknown},input:unknown,bad:ExtensionReject){
  if(field.type==='text')return extensionText(input,'Valor',1000,bad);
  if(field.type==='number'){if(typeof input!=='number'||!Number.isFinite(input))bad('Número inválido.');}
  else if(field.type==='date')return extensionDate(input,bad)?.toISOString();
  else if(field.type==='dropdown'){if(typeof input!=='string'||!(field.options as string[]).includes(input))bad('Opção inválida.');}
  else if(typeof input!=='boolean')bad('Valor booleano inválido.');
  return input;
}
