import assert from 'node:assert/strict';
import test from 'node:test';
import { CLAIM_WEBHOOK_DELIVERIES_SQL } from './webhook-delivery-claim';

test('webhook worker dead-letters crashed deliveries at eight attempts and caps claims', () => {
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /stale_exhausted AS \([\s\S]*status='dead_letter'[\s\S]*last_error='ATTEMPTS_EXHAUSTED'[\s\S]*attempt_count>=8/);
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /d\.status='pending'[\s\S]*d\.attempt_count<8[\s\S]*d\.status='sending'[\s\S]*d\.attempt_count<8/);
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /attempt_count=d\.attempt_count\+1/);
  assert.match(CLAIM_WEBHOOK_DELIVERIES_SQL, /FOR UPDATE OF d SKIP LOCKED/);
});

test('webhook transport observes only permitted HTTPS attempts, status and bounded body sizes', async t => {
  const { postSecureHttpsJson } = await import('./webhooks');
  const { EventEmitter } = await import('node:events');
  const https = (await import('node:https')).default;
  const observations: import('./integration-observation').IntegrationObservation[] = [];
  const deliveryId=(await import('node:crypto')).randomUUID();
  const statusCodes = [202, 503];
  const request = t.mock.method(https, 'request', (_url: unknown, _options: unknown, callback: (response: unknown) => void) => {
    const req = new EventEmitter() as InstanceType<typeof EventEmitter> & { end: (body: string) => void };
    req.end = () => {
      const res = Object.assign(new EventEmitter(), { statusCode: statusCodes.shift() });
      callback(res);
      res.emit('data', Buffer.from('fixture'));
      res.emit('end');
    };
    return req;
  });
  const observe = (item: import('./integration-observation').IntegrationObservation) => observations.push(item);
  await assert.rejects(postSecureHttpsJson('https://127.0.0.1/private', '{}', {}, observe));
  await postSecureHttpsJson('https://8.8.8.8/fixture', '{}', {}, observe, 2, deliveryId);
  await assert.rejects(postSecureHttpsJson('https://8.8.8.8/fixture', '{}', {}, observe, 3, deliveryId), /HTTP_503/);
  assert.equal(request.mock.callCount(), 2);
  assert.deepEqual(observations.map(o=>o.operationId),[deliveryId,deliveryId]);
  assert.deepEqual(observations.map(o => [o.component, o.attempt, o.statusCode, o.requestBytes, o.responseBytes, o.failed]), [
    ['webhooks', 2, 202, 2, 7, false], ['webhooks', 3, 503, 2, 7, true],
  ]);
  assert.doesNotMatch(JSON.stringify(observations), /fixture|8\.8\.8\.8/);
});

test('webhook application dispatch propagates attempts and retains retry and terminal policy through ports',async()=>{
  const {WebhookUseCases}=await import('../application/webhook-delivery');
  const item={id:'delivery',subscription_id:'subscription',endpoint:'https://example.invalid',secret_ciphertext:'cipher',event_id:'event',event_type:'record.created',event_version:0,workspace_id:'workspace',record_id:'record',plugin_id:'plugin',kind:'item',state:'ready',revision:1,occurred_at:'2026-12-20T00:00:00Z',attempt_count:1};
  const delivered:unknown[][]=[],failed:unknown[][]=[],attempts:unknown[][]=[];
  const due=[{...item,id:'success'},{...item,id:'retry',attempt_count:2},{...item,id:'permanent'},{...item,id:'exhausted',attempt_count:8}];
  const errors=[null,'HTTP_429','HTTP_404','TIMEOUT'];
  const store={claim:async()=>due,delivered:async(id:string,attempt:number)=>{delivered.push([id,attempt]);},failed:async(...args:unknown[])=>{failed.push(args);}};
  const host={enabled:()=>true,send:async(_endpoint:string,payload:string,_cipher:string,attempt:number,deliveryId:string)=>{assert(JSON.parse(payload).record.id==='record');attempts.push([deliveryId,attempt]);const error=errors.shift();if(error)throw new Error(error);},errorCode:(error:Error)=>error.message};
  await new WebhookUseCases(store as never,host as never).dispatch();
  assert.deepEqual(attempts,[['success',1],['retry',2],['permanent',1],['exhausted',8]]);assert.deepEqual(delivered,[['success',1]]);
  assert.deepEqual(failed,[['retry',2,'pending',30,'HTTP_429'],['permanent',1,'dead_letter',15,'HTTP_404'],['exhausted',8,'dead_letter',1920,'TIMEOUT']]);
});
