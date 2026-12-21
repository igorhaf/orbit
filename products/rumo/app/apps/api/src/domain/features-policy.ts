import type {FeatureReject} from '../ports/features';
export const featureId=(id:string,bad:FeatureReject)=>{
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))bad('ID inválido.');
  return id;
};
export const featureText=(value:unknown,label:string,max:number,bad:FeatureReject)=>{
  if(typeof value!=='string'||!value.trim()||value.trim().length>max)bad(`${label} inválido.`);
  return (value as string).trim();
};
export const securityActivityLabels:Readonly<Record<string,string>>={
  'account.profile.updated':'Perfil atualizado',
  'account.password.set':'Senha definida',
  'account.password.admin_changed':'Senha redefinida pela administração',
  'account.access.admin_changed':'Acesso atualizado pela administração',
  'account.password.changed':'Senha alterada',
  'account.email_change.requested':'Alteração de e-mail solicitada',
  'account.email_change.completed':'E-mail alterado',
  'account.mfa.enabled':'Verificação em duas etapas ativada',
  'account.mfa.disabled':'Verificação em duas etapas desativada',
  'account.social_identity.linked':'Login social vinculado',
};
export function featureProfile(body:Record<string,unknown>,bad:FeatureReject){
  const name=body.name===undefined?null:featureText(body.name,'Nome',120,bad);
  let avatar:string|null|undefined;
  if(body.avatar_url!==undefined){
    if(body.avatar_url===null||body.avatar_url==='')avatar=null;
    else if(typeof body.avatar_url==='string'&&body.avatar_url.length<=350000&&(/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(body.avatar_url)||/^https:\/\//i.test(body.avatar_url)))avatar=body.avatar_url;
    else bad('Imagem de perfil inválida. Use PNG, JPEG, WebP ou uma URL HTTPS.');
  }
  return {name,avatar};
}
export function featurePreferences(body:Record<string,unknown>,bad:FeatureReject){
  const changes:Record<string,unknown>={};
  for(const key of ['theme','notifications','emailNotifications','browserNotifications','shortcuts','compactCards']){
    if(body[key]===undefined)continue;
    if(key==='theme'){if(!['light','dark','terroso'].includes(String(body[key])))bad('Tema inválido.');}
    else if(typeof body[key]!=='boolean')bad(`Preferência ${key} inválida.`);
    changes[key]=body[key];
  }
  return changes;
}
export function vaultCategoryOrder(value:unknown,bad:FeatureReject):string[]{
  if(!Array.isArray(value)||value.some(id=>typeof id!=='string')||new Set(value).size!==value.length)return bad('Ordem das categorias do cofre inválida.');
  return value;
}
export function validateVaultCategoryOrder(order:string[],custom:{id:string}[],bad:FeatureReject){
  const valid=new Set(['site','api','ssh','bank_test','license','custom',...custom.map(category=>category.id)]);
  if(order.some(id=>!valid.has(id)))bad('Ordem das categorias do cofre inválida.');
}
export function favoriteOrder(ids:unknown,bad:FeatureReject):string[]{
  if(!Array.isArray(ids)||ids.length>100||ids.some(x=>typeof x!=='string'||!/^[0-9a-f-]{36}$/i.test(x))||new Set(ids.map(id=>id.toLowerCase())).size!==ids.length)return bad('Ordem inválida.');
  return ids.map(id=>id.toLowerCase());
}
export function inboxCardIds(body:Record<string,unknown>,bad:FeatureReject){
  if(!body||Array.isArray(body)||Object.keys(body).some(key=>key!=='card_ids')||!Array.isArray(body.card_ids)||!body.card_ids.length||body.card_ids.length>20||body.card_ids.some(key=>typeof key!=='string'))return bad('Selecione de 1 a 20 cartões para seu Inbox.');
  return [...new Set((body.card_ids as string[]).map(id=>featureId(id,bad).toLowerCase()))];
}
export function scheduledCardInput(body:Record<string,unknown>,bad:FeatureReject){
  const title=featureText(body.title,'Título',300,bad),start=new Date(featureText(body.starts_at,'Início',40,bad));
  const end=body.ends_at===undefined?new Date(start.getTime()+60*60_000):new Date(featureText(body.ends_at,'Fim',40,bad));
  if(Number.isNaN(+start)||Number.isNaN(+end)||end<=start)bad('Intervalo inválido.');
  const description=body.description===undefined?'':featureText(body.description,'Descrição',4000,bad);
  const board=body.board_id===undefined||body.board_id===null||body.board_id===''?null:typeof body.board_id==='string'?featureId(body.board_id,bad):bad('Quadro inválido.');
  return {title,start,end,description,board};
}
