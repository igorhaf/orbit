import {createHash,createHmac,randomUUID} from 'node:crypto';

export function forgeGatewayUrl(origin:string,allowLoopbackHttp:boolean):URL {
  const url=new URL(origin);
  const loopback=/^http:\/\/(?:127\.0\.0\.1|\[::1\])(?::[0-9]+)?\/?$/.test(origin);
  if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||
    (url.protocol!=='https:'&&!(allowLoopbackHttp&&loopback))){
    throw new Error('Origem privada do Forge inválida.');
  }
  return new URL('/internal/workspace/codex',url);
}

export function forgeGatewayRequest(
  origin:string,allowLoopbackHttp:boolean,secret:string,payload:Record<string,unknown>,timeoutMs=35_000,
){
  if(secret.length<32)throw new Error('Chave do gateway indisponível.');
  const url=forgeGatewayUrl(origin,allowLoopbackHttp);
  const method='POST',body=JSON.stringify(payload);
  if(Buffer.byteLength(body,'utf8')>1024*1024)throw new Error('Solicitação de execução excede o limite do gateway.');
  const boundedTimeout=Math.max(1_000,Math.min(115_000,timeoutMs));
  const audience='orbit-forge-codex',expires=String(Date.now()+Math.min(120_000,boundedTimeout+5_000));
  const nonce=randomUUID(),requestId=randomUUID();
  const digest=createHash('sha256').update(body).digest('hex');
  const signature=createHmac('sha256',secret)
    .update(['orbit-service-v1',method,url.pathname,audience,expires,nonce,requestId,digest].join('\n'))
    .digest('hex');
  return new Request(url,{
    method,body,redirect:'error',signal:AbortSignal.timeout(boundedTimeout),
    headers:{
      'content-type':'application/json',
      'x-orbit-audience':audience,
      'x-orbit-expires':expires,
      'x-orbit-nonce':nonce,
      'x-orbit-request-id':requestId,
      'x-orbit-signature':signature,
    },
  });
}
