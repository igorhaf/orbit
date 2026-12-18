import { createHmac, timingSafeEqual } from "node:crypto";

/** Verifies Pluggy's timestamped HMAC-SHA256 signature against the untouched request bytes. */
export function verifyPluggyWebhookSignature(rawBody: Buffer, signature: string, secret: string, nowMs = Date.now()) {
  const match=/^t=(\d+),v1=([a-f0-9]{64})$/i.exec(signature||"");
  if(!match||!secret)return false;
  const seconds=Number(match[1]);
  if(!Number.isSafeInteger(seconds)||Math.abs(nowMs/1000-seconds)>300)return false;
  const expected=createHmac("sha256",secret).update(match[1]+".").update(rawBody).digest();
  let actual:Buffer;
  try{actual=Buffer.from(match[2],"hex");}catch{return false;}
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
