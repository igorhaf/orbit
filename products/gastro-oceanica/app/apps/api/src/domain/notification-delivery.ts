import type {NotificationDelivery,PushSubscription} from '../ports/notification-delivery';
export function validPushSubscription(input:unknown):input is PushSubscription{
  if(!input||typeof input!=='object'||Array.isArray(input))return false;
  const value=input as Partial<PushSubscription>,keys=value.keys;
  return typeof value.endpoint==='string'&&value.endpoint.length<=2048&&!!keys&&typeof keys.p256dh==='string'&&typeof keys.auth==='string'&&
    keys.p256dh.length>=20&&keys.p256dh.length<=200&&keys.auth.length>=8&&keys.auth.length<=100&&/^[A-Za-z0-9_-]+$/.test(keys.p256dh)&&/^[A-Za-z0-9_-]+$/.test(keys.auth);
}
export function validPushKeys(keys:PushSubscription['keys']){return Buffer.from(keys.p256dh,'base64url').length===65&&Buffer.from(keys.auth,'base64url').length===16;}
function truncateUtf8(value:string,limit:number){return Buffer.from(value,'utf8').subarray(0,limit).toString('utf8').replace(/\uFFFD$/,'');}
function notificationTarget(target:string|null,fallback:string){return target&&target.startsWith('/')&&!target.startsWith('//')?target.slice(0,600):fallback;}
export function pushPayload(delivery:NotificationDelivery,origin:string){
  const payload=JSON.stringify({title:truncateUtf8(delivery.title,240),body:truncateUtf8(delivery.body,1500),url:truncateUtf8(`${origin}${notificationTarget(delivery.target_url,'/')}`,1200)});
  if(Buffer.byteLength(payload,'utf8')>3500)throw new Error('Push payload limit exceeded');
  return payload;
}
export function emailPayload(delivery:NotificationDelivery,accountName:string,origin:string){
  const title=delivery.title.replace(/[\r\n]+/g,' ').replace(/\s+/g,' ').slice(0,250);
  const subject=`Orbita: ${title}`.slice(0,250);
  const destination=`${origin}${notificationTarget(delivery.target_url,'/profile')}`;
  const lines=[accountName?`Olá, ${accountName}.`:'Olá.','',delivery.title,delivery.body||'','',`Abrir Orbita: ${destination}`,`Gerenciar notificações por e-mail: ${origin}/profile`];
  return {subject,body:lines.join('\n')};
}
export function notificationRetry(attempt:number,retryable=true):{state:'pending'|'failed';delay:number}{
  return {state:!retryable||attempt>=5?'failed':'pending',delay:Math.min(3600,60*2**Math.max(0,attempt-1))};
}
