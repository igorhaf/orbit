/** Product-independent rules for configured card types. Host authorization and
 * persistence are supplied by the runtime adapter. */
export type CardTypeDeclaration={id:string;name:string;description?:string;pluginId:string;enabled:boolean};
export type CardTypeSetting={type_id:string;scope_key:string;enabled:boolean};
export type CardTypeOptions={types:Pick<CardTypeDeclaration,'id'|'name'|'description'|'pluginId'>[];configuredCount:number;requiresSelection:boolean};

export class CardTypePolicyError extends Error{
  constructor(message:string,readonly status=400){super(message);}
}
export function uniqueCardTypes(rows:CardTypeDeclaration[]){
  const ids=new Set<string>();
  for(const row of rows){if(ids.has(row.id))throw new Error(`Identificador de tipo de cartão duplicado: ${row.id}`);ids.add(row.id);}
  return rows;
}
export function configuredCardTypes(rows:CardTypeDeclaration[],settings:CardTypeSetting[],boardId:string){
  const global=new Map(settings.filter(row=>row.scope_key==='*').map(row=>[row.type_id,row.enabled]));
  const scoped=new Map(settings.filter(row=>row.scope_key===boardId).map(row=>[row.type_id,row.enabled]));
  return rows.filter(type=>type.enabled&&(scoped.get(type.id)??global.get(type.id)??false));
}
export function cardTypeOptions(authorized:CardTypeDeclaration[],configuredCount:number):CardTypeOptions{
  return {types:authorized.map(({id,name,description,pluginId})=>({id,name,description,pluginId})),requiresSelection:authorized.length>1,configuredCount};
}
export function resolveRequestedCardType(options:CardTypeOptions,requested:unknown):string|null{
  const specified=requested!==undefined&&requested!==null&&requested!=='';
  if(!options.types.length){
    if(options.configuredCount>0)throw new CardTypePolicyError('Você não tem permissão para os tipos de cartão habilitados neste quadro.',403);
    if(specified)throw new CardTypePolicyError('Este quadro não possui tipos de cartão habilitados.',409);
    return null;
  }
  if(options.types.length===1){
    const only=options.types[0];if(!only)return null;
    if(specified&&requested!==only.id)throw new CardTypePolicyError('O tipo de cartão não corresponde à configuração deste quadro.',409);
    return only.id;
  }
  if(typeof requested!=='string'||!requested)throw new CardTypePolicyError('Escolha um tipo de cartão permitido para este quadro.',400);
  if(!options.types.some(type=>type.id===requested))throw new CardTypePolicyError('Você não tem acesso a este tipo de cartão neste quadro.',403);
  return requested;
}
export function cardTypePlugins(pluginIds:string[],previousPlugin:string|undefined,nextPlugin:string){
  const next=[...pluginIds];
  if(previousPlugin&&previousPlugin!==nextPlugin){const index=next.indexOf(previousPlugin);if(index>=0)next.splice(index,1);}
  return next;
}
export function validateCardTypeConfig(body:Record<string,unknown>,types:()=>CardTypeDeclaration[]){
  if(Object.keys(body).some(key=>!['typeId','boardId','enabled'].includes(key))||typeof body.typeId!=='string'||!types().some(type=>type.id===body.typeId))throw new CardTypePolicyError('Configuração de tipo inválida.');
  if(body.boardId!==undefined&&body.boardId!==null&&(typeof body.boardId!=='string'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(body.boardId)))throw new CardTypePolicyError('Quadro inválido.');
  return {typeId:body.typeId,scope:body.boardId==null?'*':body.boardId as string};
}
export function validateCardTypeSetting(scope:string,enabled:unknown):boolean|null{
  if(enabled===null){if(scope==='*')throw new CardTypePolicyError('A configuração global precisa estar definida.');return null;}
  if(typeof enabled!=='boolean')throw new CardTypePolicyError('Estado do tipo inválido.');
  return enabled;
}
