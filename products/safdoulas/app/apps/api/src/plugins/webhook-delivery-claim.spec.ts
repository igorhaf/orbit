import assert from 'node:assert/strict';
import test from 'node:test';
import { CLAIM_WEBHOOK_DELIVERIES_SQL } from './webhook-delivery-claim';

test('webhook worker dead-letters crashed deliveries at eight attempts and caps claims', () => {
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /stale_exhausted AS \([\s\S]*status='dead_letter'[\s\S]*last_error='ATTEMPTS_EXHAUSTED'[\s\S]*attempt_count>=8/);
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /d\.status='pending'[\s\S]*d\.attempt_count<8[\s\S]*d\.status='sending'[\s\S]*d\.attempt_count<8/);
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /attempt_count=d\.attempt_count\+1/);
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /FOR UPDATE OF d SKIP LOCKED/);
});
