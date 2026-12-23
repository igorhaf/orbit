import {createCipheriv,createDecipheriv,createHmac,randomBytes,createHash} from 'node:crypto';
import {HttpException} from '@nestjs/common';
import {postSecureHttpsJson} from './webhook-https';
import type {IntegrationObserver} from '../plugins/integration-observation';

const key = () => {
  const value = process.env.ORBIT_WEBHOOK_ENCRYPTION_KEY?.trim();
  if (!value || value.length < 32) throw new HttpException("Configure ORBIT_WEBHOOK_ENCRYPTION_KEY com pelo menos 32 caracteres.", 503);
  return createHash("sha256").update(value).digest();
};
function encrypt(value: string) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString("base64url")).join(".");
}
function decrypt(value: string) {
  const [iv, tag, body] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv); decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}
export function createWebhookSecret(){
  const secret=randomBytes(32).toString('base64url');key();
  return {secret,ciphertext:encrypt(secret)};
}
export async function deliverSignedWebhook(endpoint:string,payload:string,ciphertext:string,attempt:number,observer?:IntegrationObserver,deliveryId?:string){
  const signature=createHmac('sha256',decrypt(ciphertext)).update(payload).digest('hex');
  return postSecureHttpsJson(endpoint,payload,{"x-orbit-signature-256":`sha256=${signature}`},observer,attempt,deliveryId);
}
