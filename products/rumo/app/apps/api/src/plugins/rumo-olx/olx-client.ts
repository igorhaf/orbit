import {secureWebRequest, type SecureWebRequest, type SecureWebResponse} from '../external-project-spider/secure-web-request';
import {beginIntegrationObservation,type IntegrationObserver} from '../integration-observation';

/** Official OLX API. All methods are inert until explicitly called by an authorized host. */
export type OlxTransport=(request:SecureWebRequest)=>Promise<SecureWebResponse>;
export type OlxImportAd={id:string;operation:'insert';category:number;Subject:string;Body:string;Phone:string;type:'s'|'u';price:number;zipcode:string;phone_hidden?:boolean;images:string[];params?:Record<string,unknown>[]}|{id:string;operation:'delete'};
export type ImportResult={state:'awaiting_confirmation';importToken:string}|{state:'rejected';code:number}|{state:'inconclusive';reason:'network'|'unexpected_response'|'external_error'};
export type ImportStatus={state:'awaiting_confirmation'|'published'|'deleted'|'rejected'|'inconclusive';externalId?:string;url?:string};
export class OlxClientError extends Error {constructor(public readonly code:'invalid_input'|'authentication_required'|'rate_limited'|'external_unavailable'|'unexpected_response'|'network'){super(code);this.name='OlxClientError'}}
const adId=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_{}-]{1,19}$/.test(value);
const opaque=(value:unknown,max=2048):value is string=>typeof value==='string'&&value.length>0&&value.length<=max&&!value.split('').some(char=>{const code=char.charCodeAt(0);return code<=32||code===127});
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const requireSecret=(s:string)=>{if(!opaque(s,8192))throw new OlxClientError('invalid_input')};
const readJson=(response:SecureWebResponse):unknown=>{try{return JSON.parse(response.body.toString('utf8')) as unknown}catch{throw new OlxClientError('unexpected_response')}};
function requireOk(response:SecureWebResponse){if(response.status>=200&&response.status<300)return;if(response.status===401||response.status===403)throw new OlxClientError('authentication_required');if(response.status===429)throw new OlxClientError('rate_limited');if(response.status>=500)throw new OlxClientError('external_unavailable');throw new OlxClientError('unexpected_response')}
function validatedUrl(raw:string){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash}catch{return false}}
function json(value:unknown){return Buffer.from(JSON.stringify(value),'utf8')}
function validateAd(ad:OlxImportAd){
 if(!object(ad)||!adId(ad.id)||!['insert','delete'].includes(ad.operation))throw new OlxClientError('invalid_input');
 if(ad.operation==='delete'){if(Object.keys(ad).some(k=>!['id','operation'].includes(k)))throw new OlxClientError('invalid_input');return}
 const fields=['id','operation','category','Subject','Body','Phone','type','price','zipcode','phone_hidden','images','params'];
 if(Object.keys(ad).some(k=>!fields.includes(k))||!Number.isSafeInteger(ad.category)||ad.category<=0||typeof ad.Subject!=='string'||ad.Subject.trim().length<2||ad.Subject.length>90||typeof ad.Body!=='string'||ad.Body.trim().length<2||ad.Body.length>6000||typeof ad.Phone!=='string'||!/^\d{10,11}$/.test(ad.Phone)||!['s','u'].includes(ad.type)||!Number.isSafeInteger(ad.price)||ad.price<=0||!/^\d{8}$/.test(ad.zipcode)||!Array.isArray(ad.images)||ad.images.length<1||ad.images.length>20||new Set(ad.images).size!==ad.images.length||ad.images.some(i=>typeof i!=='string'||i.length>2048||!validatedUrl(i))||ad.phone_hidden!==undefined&&typeof ad.phone_hidden!=='boolean'||ad.params!==undefined&&(!Array.isArray(ad.params)||ad.params.length>100||ad.params.some(p=>!object(p))))throw new OlxClientError('invalid_input');
}
export class OlxClient {
 constructor(private readonly transport:OlxTransport=secureWebRequest,private readonly observer?:IntegrationObserver){}
 private async call(request:SecureWebRequest){
  // The official API can embed credentials in request bodies and result tokens.
  const sensitive=request.allowedHostname==='auth.olx.com.br'||request.url.startsWith('https://apps.olx.com.br/autoupload/import');
  const finish=beginIntegrationObservation(this.observer,'olx_official',request.method,sensitive?null:request.body?.length??0);
  try{const response=await this.transport(request);finish(response.status,sensitive?null:response.body.length,response.status<200||response.status>=300);return response;}
  catch{finish(null,null,true);throw new OlxClientError('network')}
 }
 authorizationUrl(input:{clientId:string;redirectUri:string;state:string;scopes:('autoupload'|'chat'|'basic_user_info'|'autoservice')[]}):string{
  if(!opaque(input.clientId,256)||!opaque(input.state,256)||!validatedUrl(input.redirectUri)||!Array.isArray(input.scopes)||!input.scopes.length||input.scopes.some(s=>!['autoupload','chat','basic_user_info','autoservice'].includes(s)))throw new OlxClientError('invalid_input');
  const url=new URL('https://auth.olx.com.br/oauth');url.search=new URLSearchParams({client_id:input.clientId,redirect_uri:input.redirectUri,response_type:'code',scope:[...new Set(input.scopes)].join(' '),state:input.state}).toString();return url.toString();
 }
 async exchangeCode(input:{clientId:string;clientSecret:string;redirectUri:string;code:string},signal?:AbortSignal):Promise<{accessToken:string;tokenType:'Bearer'}>{
  requireSecret(input.clientId);requireSecret(input.clientSecret);requireSecret(input.code);if(!validatedUrl(input.redirectUri))throw new OlxClientError('invalid_input');
  const body=Buffer.from(new URLSearchParams({client_id:input.clientId,client_secret:input.clientSecret,redirect_uri:input.redirectUri,code:input.code,grant_type:'authorization_code'}).toString());
  const response=await this.call({url:'https://auth.olx.com.br/oauth/token',allowedHostname:'auth.olx.com.br',method:'POST',contentType:'application/x-www-form-urlencoded',body,signal});requireOk(response);const data=readJson(response);
  if(!object(data)||!opaque(data.access_token,8192)||typeof data.token_type!=='string'||data.token_type.toLowerCase()!=='bearer')throw new OlxClientError('unexpected_response');return {accessToken:data.access_token,tokenType:'Bearer'};
 }
 async submitAd(accessToken:string,ad:OlxImportAd,signal?:AbortSignal):Promise<ImportResult>{
  requireSecret(accessToken);validateAd(ad);let body:Buffer;try{body=json({access_token:accessToken,ad_list:[ad]})}catch{throw new OlxClientError('invalid_input')}if(body.length>1_048_576)throw new OlxClientError('invalid_input');
  let response:SecureWebResponse;try{response=await this.call({url:'https://apps.olx.com.br/autoupload/import',allowedHostname:'apps.olx.com.br',method:'PUT',contentType:'application/json',body,signal})}catch{return {state:'inconclusive',reason:'network'}}
  if(response.status<200||response.status>=300)return {state:'inconclusive',reason:'external_error'};
  let data:unknown;try{data=readJson(response)}catch{return {state:'inconclusive',reason:'unexpected_response'}}
  if(!object(data)||typeof data.statusCode!=='number'||!Number.isInteger(data.statusCode))return {state:'inconclusive',reason:'unexpected_response'};
  if(data.statusCode===0&&opaque(data.token,256))return {state:'awaiting_confirmation',importToken:data.token};
  // -8 is partial success and -1 is unspecified; neither safely proves no effect.
  if([-2,-3,-4,-5,-6,-7].includes(data.statusCode))return {state:'rejected',code:data.statusCode};
  return {state:'inconclusive',reason:'unexpected_response'};
 }
 async importStatus(accessToken:string,importToken:string,id:string,signal?:AbortSignal):Promise<ImportStatus>{
  requireSecret(accessToken);if(!opaque(importToken,256)||!/^[A-Za-z0-9_-]+$/.test(importToken)||!adId(id))throw new OlxClientError('invalid_input');
  const response=await this.call({url:`https://apps.olx.com.br/autoupload/import/${encodeURIComponent(importToken)}`,allowedHostname:'apps.olx.com.br',method:'POST',contentType:'application/json',body:json({access_token:accessToken}),signal});requireOk(response);const data=readJson(response);
  if(!object(data)||!object(data.ads)||!object(data.ads[id])||!['done','pending'].includes(String(data.autoupload_status)))return {state:'inconclusive'};
  const ad=data.ads[id];if(ad.status==='pending'||ad.status==='queued')return {state:'awaiting_confirmation'};
  if(ad.status==='error'||ad.status==='refused')return {state:'rejected'};
  if(data.autoupload_status!=='done'||ad.status!=='accepted'||!['insert','edit','delete'].includes(String(ad.operation)))return {state:'inconclusive'};
  if(ad.operation==='delete')return {state:'deleted'};
  const result:ImportStatus={state:'published'};if(typeof ad.list_id==='string'&&/^\d+$/.test(ad.list_id))result.externalId=ad.list_id;
  if(typeof ad.url==='string'){try{const u=new URL(ad.url);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&(u.hostname==='olx.com.br'||u.hostname.endsWith('.olx.com.br')))result.url=u.toString()}catch{/* ignore untrusted URL */}}
  return result;
 }
 async publishedStatus(accessToken:string,listId:string,signal?:AbortSignal):Promise<{state:'published'|'pending'|'deleted'|'rejected'|'inconclusive'}>{
  requireSecret(accessToken);if(!/^\d{1,32}$/.test(listId))throw new OlxClientError('invalid_input');
  const response=await this.call({url:`https://apps.olx.com.br/autoupload/ads/${listId}`,allowedHostname:'apps.olx.com.br',method:'GET',authorization:`Bearer ${accessToken}`,signal});requireOk(response);const data=readJson(response);
  if(!object(data))return {state:'inconclusive'};return {state:data.status==='accepted'?'published':data.status==='pending'?'pending':data.status==='deleted'?'deleted':data.status==='refused'?'rejected':'inconclusive'};
 }
 async sendMessage(accessToken:string,input:{chatId:string;messageId:string;textMessage:string},signal?:AbortSignal):Promise<{state:'sent'|'inconclusive'}>{
  requireSecret(accessToken);if(!opaque(input.chatId,256)||!opaque(input.messageId,256)||typeof input.textMessage!=='string'||!input.textMessage.trim()||input.textMessage.length>10000)throw new OlxClientError('invalid_input');
  let response:SecureWebResponse;try{response=await this.call({url:'https://apps.olx.com.br/autoservice/v1/chat/send',allowedHostname:'apps.olx.com.br',method:'POST',authorization:`Bearer ${accessToken}`,contentType:'application/json',body:json(input),signal})}catch{return {state:'inconclusive'}}
  // OLX documents 200 as send confirmation; all other results require reconciliation.
  return {state:response.status===200?'sent':'inconclusive'};
 }
 async configureChatWebhook(accessToken:string,webhook:string|null,signal?:AbortSignal):Promise<{configured:boolean}>{
  requireSecret(accessToken);if(webhook!==null){let parsed:URL;try{parsed=new URL(webhook)}catch{throw new OlxClientError('invalid_input')}if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.hash||webhook.length>100)throw new OlxClientError('invalid_input')}
  let response:SecureWebResponse;try{response=await this.call({url:'https://apps.olx.com.br/autoservice/v1/chat',allowedHostname:'apps.olx.com.br',method:webhook?'POST':'DELETE',authorization:`Bearer ${accessToken}`,...(webhook?{contentType:'application/json',body:json({webhook})}:{}),signal})}catch{return {configured:false}}
  return {configured:webhook?response.status===200||response.status===201:response.status===200};
 }
}
