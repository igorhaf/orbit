import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';

export const forgeRunGatewayPath='/internal/forge/workspace-run';
export const forgeRunGatewayAudience='orbit-workspace-forge-run';
const maxAgeMs=30_000;
const token=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const header=(req:IncomingMessage,name:string)=>{const value=req.headers[name];return typeof value==='string'?value:''};
const directLoopback=(address:string|undefined)=>address==='127.0.0.1'||address==='::ffff:127.0.0.1'||address==='::1';

function authenticate(input:{secret:string;method:string;path:string;expectedPath:string;rawBody:Buffer;audience:string;expectedAudience:string;expires:string;nonce:string;requestId:string;signature:string;now?:number}){
  const {secret,method,path,expectedPath,rawBody,audience,expectedAudience,expires,nonce,requestId,signature,now=Date.now()}=input;
  if(secret.length<32||method!=='POST'||path!==expectedPath||audience!==expectedAudience)return false;
  if(!/^\d{13}$/.test(expires)||Number(expires)<=now||Number(expires)>now+maxAgeMs||!token.test(nonce)||!token.test(requestId)||!/^[0-9a-f]{64}$/.test(signature))return false;
  const digest=createHash('sha256').update(rawBody).digest('hex');
  const expected=createHmac('sha256',secret).update(['orbit-service-v1',method,path,audience,expires,nonce,requestId,digest].join('\n')).digest();
  return timingSafeEqual(expected,Buffer.from(signature,'hex'));
}

export function forgeRunGatewayHandler(options:{secret?:string;path?:string;audience?:string;allowLoopbackHttp:boolean;consumeNonce:(nonce:string,expiryMs:number)=>Promise<boolean>;dispatch:(payload:Record<string,unknown>)=>Promise<unknown>}){
  return async(req:IncomingMessage,res:ServerResponse)=>{
    const reply=(status:number)=>{if(!res.headersSent)res.writeHead(status,{'Cache-Control':'no-store'});if(!res.writableEnded)res.end();req.resume()};
    const path=options.path||forgeRunGatewayPath,audience=options.audience||forgeRunGatewayAudience;
    if(req.method!=='POST'||req.url!==path){reply(404);return;}
    const tls='encrypted' in req.socket&&req.socket.encrypted===true;
    const loopback=options.allowLoopbackHttp&&directLoopback(req.socket.remoteAddress)&&!Object.keys(req.headers).some(name=>name==='forwarded'||name.startsWith('x-forwarded-'));
    if(req.headers.authorization!==undefined||req.headers.cookie!==undefined||req.headers['x-orbit-profile-simulation']!==undefined||req.headers['x-orbit-act-as']!==undefined||!tls&&!loopback){reply(403);return;}
    const secret=options.secret||'';if(secret.length<32){reply(503);return;}
    if(header(req,'content-type').split(';',1)[0].trim().toLowerCase()!=='application/json'||(req.headers['content-encoding']!==undefined&&header(req,'content-encoding')!=='identity')){reply(415);return;}
    const chunks:Buffer[]=[];let size=0;
    try{for await(const chunk of req.iterator({destroyOnReturn:false})){if(!Buffer.isBuffer(chunk)){reply(400);return;}size+=chunk.length;if(size>1024*1024){reply(413);return;}chunks.push(chunk)}}catch{if(!res.destroyed)reply(400);return;}
    const rawBody=Buffer.concat(chunks,size),nonce=header(req,'x-orbit-nonce'),expires=header(req,'x-orbit-expires');
    if(!authenticate({secret,method:req.method,path:req.url,expectedPath:path,rawBody,nonce,expires,audience:header(req,'x-orbit-audience'),expectedAudience:audience,requestId:header(req,'x-orbit-request-id'),signature:header(req,'x-orbit-signature')})){reply(401);return;}
    try{
      if(!await options.consumeNonce(nonce,Number(expires))){reply(409);return;}
      if(Number(expires)<=Date.now()){reply(401);return;}
      let payload:unknown;try{payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(rawBody))}catch{reply(400);return;}
      if(!payload||typeof payload!=='object'||Array.isArray(payload)){reply(400);return;}
      const result=await options.dispatch(payload as Record<string,unknown>);
      const response=JSON.stringify(result);
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(response);
    }catch(error){const code=error&&typeof error==='object'&&'getStatus' in error&&typeof error.getStatus==='function'?error.getStatus():503;reply([400,401,403,404,409,429].includes(code)?code:503)}
  };
}
