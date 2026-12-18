import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';

const ttl = 30_000;
const used = new Map<string, number>();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const runtimePattern = /^[a-z][a-z0-9-]{0,79}$/;
const payload = (audience:string, timestamp:string, nonce:string) => `GET\n/plugins\n${audience}\n${timestamp}\n${nonce}`;
export function inventoryHeaders(runtime:string, secret:string|undefined, now=Date.now()):Record<string,string> {
 if (!secret || secret.trim().length < 32) throw new Error('ORBIT_RUNTIME_INVENTORY_SECRET ausente ou inválido; configure um segredo de pelo menos 32 caracteres.');
 if (!runtimePattern.test(runtime)) throw new Error('Identidade do ambiente inválida.');
 const audience=`orbit-runtime-plugin-inventory:${runtime}`, timestamp=String(now), nonce=randomUUID();
 return {'x-orbit-inventory-audience':audience,'x-orbit-inventory-timestamp':timestamp,'x-orbit-inventory-nonce':nonce,'x-orbit-inventory-signature':createHmac('sha256',secret).update(payload(audience,timestamp,nonce)).digest('hex')};
}
export function isInventoryRoute(method:string,path:string){return method==='GET'&&path==='/plugins'}
export function verifyInventoryRequest(input:{method:string;path:string;remoteAddress:string|undefined;headers:Record<string,unknown>;runtime:string;secret:string|undefined;now?:number}):boolean {
 const {method,path,remoteAddress,headers,runtime,secret}=input, now=input.now??Date.now();
 if(!isInventoryRoute(method,path)||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remoteAddress||'')||!secret||secret.trim().length<32||!runtimePattern.test(runtime))return false;
 if(headers.authorization!==undefined||headers.cookie!==undefined||headers['x-orbit-profile-simulation']!==undefined||headers['x-orbit-act-as']!==undefined)return false;
 const audience=headers['x-orbit-inventory-audience'], timestamp=headers['x-orbit-inventory-timestamp'], nonce=headers['x-orbit-inventory-nonce'], signature=headers['x-orbit-inventory-signature'];
 if(audience!==`orbit-runtime-plugin-inventory:${runtime}`||typeof timestamp!=='string'||!/^\d{13}$/.test(timestamp)||Math.abs(now-Number(timestamp))>ttl||typeof nonce!=='string'||!uuid.test(nonce)||typeof signature!=='string'||!/^[a-f0-9]{64}$/.test(signature))return false;
 const expected=createHmac('sha256',secret).update(payload(audience,timestamp,nonce)).digest(), supplied=Buffer.from(signature,'hex');
 if(!timingSafeEqual(expected,supplied))return false;
 for(const [key,expires] of used)if(expires<now)used.delete(key);
 const key=`${audience}:${nonce}`; if(used.has(key)||used.size>=10000)return false;
 used.set(key,Number(timestamp)+ttl); return true;
}
