import type {AccessReject} from '../ports/access-engine';
import type {PluginDefinition} from '../plugins/contract';

export function accessText(value:unknown,max:number,bad:AccessReject){
  if(typeof value!=='string'||!value.trim()||value.trim().length>max)return bad('Valor inválido.',400);
  return value.trim();
}
export function accessId(value:unknown,bad:AccessReject){
  const result=accessText(value,36,bad);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result))return bad('ID inválido.',400);
  return result;
}
export function actionPermissions(plugin:PluginDefinition|undefined,action:NonNullable<PluginDefinition['actions']>[number]){
  return [...new Set([...(action.permissions||[]),...(plugin?.capabilities||[]).filter(cap=>(action.requiredCapabilities||[]).includes(cap.id)).flatMap(cap=>cap.permissions||[])])];
}
export function pluginPermissionDecision(plugin:PluginDefinition|undefined,pluginId:string,mode:string,path:string,granted:string[],explicitDenied:readonly string[]){
  if(mode==='manage')return granted.includes(`plugin.${pluginId}.manage`);
  const declared=[...new Set([...(plugin?.capabilities||[]).flatMap(cap=>cap.permissions||[]),...(plugin?.actions||[]).flatMap(action=>action.permissions||[])])];
  const kind=declared.filter(permission=>mode==='read'?permission.endsWith('.read'):!permission.endsWith('.read'));
  const normalize=(value:string)=>value.toLowerCase().replace(/ies$/,'y').replace(/s$/,'').replace(/[._-]/g,'');
  const segments=path.split('/').map(normalize),action=plugin?.actions?.find(action=>segments.includes(normalize(action.id)));
  const required=action?actionPermissions(plugin,action):kind.filter(permission=>segments.includes(normalize(permission.split('.')[0])));
  if(required.some(permission=>explicitDenied.includes(permission)))return false;
  if(granted.includes(`plugin.${pluginId}.${mode}`))return true;
  return required.length>0?required.every(permission=>granted.includes(permission)):kind.some(permission=>granted.includes(permission));
}
