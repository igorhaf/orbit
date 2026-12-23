import {request} from 'node:https';
import {HttpException} from '@nestjs/common';
import {pinnedHttpsAgent,resolvePublicHttpsTarget,unsafeHttpsAddress} from '../secure-https-target';
import {beginIntegrationObservation,type IntegrationObserver} from '../plugins/integration-observation';
export {unsafeHttpsAddress as unsafeWebhookAddress};

export async function validatePublicHttpsTarget(raw: string) {
  try { return await resolvePublicHttpsTarget(raw); }
  catch { throw new HttpException("O destino deve ser HTTPS público na porta padrão.", 400); }
}
export async function postSecureHttpsJson(endpoint: string, body: string, headers: Record<string, string> = {}, observer?: IntegrationObserver, attempt = 1, deliveryId?:string) {
  const target=await validatePublicHttpsTarget(endpoint),agent=pinnedHttpsAgent(target);
  const bodyBytes=Buffer.byteLength(body);
  const finish=beginIntegrationObservation(observer,"webhooks","POST",bodyBytes,attempt,deliveryId);
  let statusCode:number|null=null,responseBytes:number|null=null,failed=true;
  try {
    await new Promise<void>((resolve,reject)=>{
      const req=request(target.url,{method:"POST",headers:{"content-type":"application/json","content-length":bodyBytes,"user-agent":"Orbita-Webhooks/1.0",...headers},timeout:8000,agent},res=>{
        statusCode=res.statusCode??null;
        let received=0;
        res.on("data",chunk=>{received+=Buffer.byteLength(chunk);if(received>8192)res.destroy(new Error("RESPONSE_TOO_LARGE"))});
        res.on("end",()=>{
          responseBytes=received;
          if(res.statusCode&&res.statusCode>=200&&res.statusCode<300)resolve();
          else reject(new Error(`HTTP_${res.statusCode||0}`));
        });
        res.on("error",reject);
      });
      req.on("timeout",()=>req.destroy(new Error("TIMEOUT")));req.on("error",reject);req.end(body);
    });
    failed=false;
  } finally {
    agent.destroy();
    finish(statusCode,responseBytes,failed);
  }
}
