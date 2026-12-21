import type {PluginDefinition} from '../plugins/contract';
import {PLUGIN_ID} from './configuration';
import type {CloudflareTunnelUseCases} from '../application/cloudflare-tunnel';

export function cloudflareTunnelPluginDefinition(plugin:CloudflareTunnelUseCases):PluginDefinition {
  return {id:PLUGIN_ID,name:'Cloudflare Tunnel',version:'1.0.0',scope:'account',description:'Administração opcional do binário oficial cloudflared.',capabilities:[{id:'tunnel.read',name:'Consultar tunnel'},{id:'tunnel.manage',name:'Administrar tunnel',permissions:['process.execute']}],actions:(['status','detect','validate','start','stop','restart'] as const).map(action=>({id:action,name:({status:'Consultar estado',detect:'Detectar cloudflared',validate:'Validar configuração',start:'Iniciar tunnel',stop:'Parar tunnel',restart:'Reiniciar tunnel'})[action],requiredCapabilities:[action==='status'?'tunnel.read':'tunnel.manage'],inputSchema:{type:'object',properties:{},additionalProperties:false},async execute(_input,context){if(!context.userId)throw new Error('Usuário obrigatório.');return {type:PLUGIN_ID,label:'Cloudflare Tunnel',value:action==='status'?await plugin.status(context.userId):await plugin.action(context.userId,action)};}})),contributions:{settings:[{id:PLUGIN_ID,label:'Cloudflare Tunnel',href:'/plugins?configure=cloudflare-tunnel'}]}};
}
