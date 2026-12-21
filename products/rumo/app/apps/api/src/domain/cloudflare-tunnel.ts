import {parseConfiguration,type ProcessIdentity} from '../cloudflare-tunnel/configuration';
import type {TunnelReject} from '../ports/cloudflare-tunnel';

export function validTunnelIdentity(input:unknown):ProcessIdentity|null {
  if(!input||typeof input!=='object')return null;
  const value=input as ProcessIdentity;
  return Number.isInteger(value.pid)&&value.pid>1&&typeof value.executable==='string'&&value.executable.startsWith('/')&&typeof value.startTicks==='string'&&/^\d+$/.test(value.startTicks)&&typeof value.marker==='string'&&/^[0-9a-f-]{36}$/i.test(value.marker)&&Number.isInteger(value.metricsPort)&&value.metricsPort>0&&value.metricsPort<65536&&typeof value.startedAt==='string'&&Number.isFinite(Date.parse(value.startedAt))?value:null;
}
export function validateTunnelUpdate(input:Record<string,unknown>,running:boolean,reject:TunnelReject){
  if(Object.keys(input).some(key=>!['configuration','token','removeToken'].includes(key)))return reject('Campo desconhecido.',400);
  if(running)return reject('Pare o tunnel antes de alterar a configuração.',409);
  const configuration=parseConfiguration(input.configuration);
  if(input.removeToken!==undefined&&typeof input.removeToken!=='boolean')return reject('Opção de token inválida.',400);
  if(input.token!==undefined&&(typeof input.token!=='string'||input.token.length>16384||/\s/.test(input.token)))return reject('Tunnel Token inválido.',400);
  return configuration;
}
