import {containsSecretText as containsSecret,redactContext as redactMaterial} from '../domain/execution-resource-policy';

export function containsSecretText(value:string){return containsSecret(value,process.env)}
export function redactContext(value:string){return redactMaterial(value,process.env)}
export function redact(value:string){return redactContext(value).slice(0,64000)}
export function redactFileChanges<T extends {diff:string}>(changes:T[]):T[]{return changes.map(change=>({...change,diff:redact(change.diff)}))}
export function scrub(value:unknown):unknown {
  if(typeof value==='string')return redact(value);
  if(Array.isArray(value))return value.map(scrub);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,/(?:password|secret|token|credential|api[_-]?key)/i.test(key)?'[REDACTED]':scrub(item)]));
  return value;
}
