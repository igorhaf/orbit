import {orbitApiHeaders} from './session';

// Keep API calls on the same origin by default. Next.js proxies /api to Nest,
// which also makes the app work from another device on the local network.
const BASE = process.env.NEXT_PUBLIC_API_URL || '/api';
export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...orbitApiHeaders(),
        ...options.headers,
      },
      cache: 'no-store',
    });
  } catch (reason) {
    const detail = reason instanceof Error && reason.message ? ` (${reason.message})` : '';
    throw new Error(`Não foi possível conectar à API. Verifique se o servidor está rodando.${detail}`);
  }
  const raw = await response.text();
  let data: unknown = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { /* A resposta abaixo informa o código recebido. */ }
  if (!response.ok) {
    const body = data && typeof data === 'object' ? data as {message?:unknown;code?:unknown} : {};
    const message = typeof body.message === 'string'
      ? body.message
      : Array.isArray(body.message) ? body.message.filter((item): item is string => typeof item === 'string').join(' ')
      : `A API respondeu ${response.status}${response.statusText ? ` (${response.statusText})` : ''}.${raw ? ` ${raw.slice(0, 300)}` : ''}`;
    const error = new Error(message) as Error & { status:number; code?:string };
    error.status = response.status;
    if (typeof body.code === 'string') error.code = body.code;
    throw error;
  }
  return data as T;
}
export async function apiBlob(path: string): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      headers: orbitApiHeaders(),
      cache: 'no-store',
    });
  } catch (reason) {
    const detail = reason instanceof Error && reason.message ? ` (${reason.message})` : '';
    throw new Error(`Não foi possível conectar à API. Verifique se o servidor está rodando.${detail}`);
  }
  if (!response.ok) {
    const raw = await response.text();
    let message = `A API respondeu ${response.status}${response.statusText ? ` (${response.statusText})` : ''}.`;
    try {
      const data = JSON.parse(raw) as { message?: unknown };
      if (typeof data.message === 'string') message = data.message;
    } catch { /* mantém a mensagem de status */ }
    throw new Error(message);
  }
  return response.blob();
}
export const send = <T = unknown>(path: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body?: unknown) =>
  api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
export async function streamEvents<T extends {type:string}>(path:string,body:unknown,onEvent:(event:T)=>void):Promise<void>{
  let response:Response;
  try{response=await fetch(`${BASE}${path}`,{method:'POST',headers:{'Content-Type':'application/json',...orbitApiHeaders()},body:JSON.stringify(body),cache:'no-store'})}
  catch(reason){const detail=reason instanceof Error&&reason.message?` (${reason.message})`:'';throw new Error(`Não foi possível conectar à API.${detail}`)}
  if(!response.ok){
    const raw=await response.text();let message=`A API respondeu ${response.status}.`;
    try{const data=JSON.parse(raw) as {message?:unknown};if(typeof data.message==='string')message=data.message;else if(Array.isArray(data.message))message=data.message.filter((item):item is string=>typeof item==='string').join(' ')}catch{/* mantém status */}
    throw new Error(message);
  }
  if(!response.body)throw new Error('A API não iniciou o fluxo de resposta.');
  const reader=response.body.getReader(),decoder=new TextDecoder();let pending='';
  const dispatch=(frame:string)=>{const data=frame.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');if(data)onEvent(JSON.parse(data) as T)};
  try{
    while(true){const chunk=await reader.read();pending+=decoder.decode(chunk.value,{stream:!chunk.done});let split:number;while((split=pending.search(/\r?\n\r?\n/))>=0){const frame=pending.slice(0,split);const ending=pending.slice(split).match(/^\r?\n\r?\n/)?.[0].length||2;pending=pending.slice(split+ending);dispatch(frame)}if(chunk.done)break}
    if(pending.trim())dispatch(pending);
  }finally{reader.releaseLock()}
}
export async function commentAttachmentBlob(id:string):Promise<Blob>{
  const response=await fetch(`${BASE}/comment-attachments/${id}/content`,{headers:orbitApiHeaders()});
  if(!response.ok)throw new Error('Não foi possível abrir o anexo.');
  return response.blob();
}
export async function authenticatedBlob(path:string):Promise<Blob>{
  const response=await fetch(`${BASE}${path}`,{headers:orbitApiHeaders(),cache:'no-store'});
  if(!response.ok)throw new Error('Não foi possível baixar o arquivo autorizado.');
  return response.blob();
}
