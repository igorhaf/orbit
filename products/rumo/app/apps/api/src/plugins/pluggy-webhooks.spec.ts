import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { verifyPluggyWebhookSignature } from "./pluggy-webhooks";

test("Pluggy webhook signature requires matching raw bytes and a fresh timestamp",()=>{
  const secret="local-test-secret",timestamp="1799999990",raw=Buffer.from('{"eventId":"evt-1"}');
  const digest=createHmac("sha256",secret).update(timestamp+".").update(raw).digest("hex");
  const signature=`t=${timestamp},v1=${digest}`;
  assert.equal(verifyPluggyWebhookSignature(raw,signature,secret,1_800_000_000_000),true);
  assert.equal(verifyPluggyWebhookSignature(Buffer.from('{"eventId":"evt-2"}'),signature,secret,1_800_000_000_000),false);
  assert.equal(verifyPluggyWebhookSignature(raw,signature,secret,1_800_400_000_000),false);
  assert.equal(verifyPluggyWebhookSignature(raw,signature,"",1_800_000_000_000),false);
});
