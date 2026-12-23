import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {HttpException} from '@nestjs/common';
import {RumoOlxService,validateListing,validateProduct} from './rumo-olx.service';
import {RumoOlxController,RumoOlxWebhookController} from './rumo-olx.controller';
const product='11111111-1111-4111-8111-111111111111';
test('validates input and rejects unknown fields, invalid price and injected state',()=>{
 assert.deepEqual(validateProduct({name:'  Mesa  ',asking_price_cents:100},true),{name:'Mesa',asking_price_cents:100});
 assert.throws(()=>validateProduct({name:'Mesa',asking_price_cents:-1},true));
 assert.throws(()=>validateProduct({name:'Mesa',owner_id:'other'},true));
 assert.throws(()=>validateListing({product_id:product,external_state:'published'},true));
 assert.throws(()=>validateListing({product_id:product,description:null},true));
});
test('scopes every listing create and read to owner',async()=>{
 const calls:Array<{sql:string;params:unknown[]}>=[];
 const db={query:async(sql:string,params:unknown[])=>{calls.push({sql,params});return []},one:async(sql:string,params:unknown[])=>{calls.push({sql,params});return null}};
 const svc=new RumoOlxService(db as never);
 await svc.listings('actor');await assert.rejects(()=>svc.createListing('actor',{product_id:product}),/Produto não encontrado/);
 assert.match(calls[0].sql,/owner_id=\$1/);assert.equal(calls[0].params[0],'actor');
 assert.match(calls[1].sql,/owner_id=\$1/);assert.equal(calls[1].params[0],'actor');
});
test('simulation fails closed before accessing product data',async()=>{
 let accessed=false;
 const ctrl=new RumoOlxController({products:()=>{accessed=true}} as never,{isProfileSimulation:()=>true} as never,{isEnabled:()=>true} as never,{} as never,{} as never,{} as never,{} as never);
 await assert.rejects(()=>ctrl.products({orbitActor:'actor',path:'/olx/products'} as never),/simulação/);assert.equal(accessed,false);
});
test('image retrieval is owner scoped and does not expose other owners',async()=>{
 const calls:Array<{sql:string;params:unknown[]}>=[];
 const svc=new RumoOlxService({one:async(sql:string,params:unknown[])=>{calls.push({sql,params});return null}} as never);
 await assert.rejects(()=>svc.image('owner',product),/Imagem não encontrada/);
 assert.match(calls[0].sql,/owner_id=\$1/);assert.deepEqual(calls[0].params,['owner',product]);
});
test('rejects forged images before opening a database connection',async()=>{
 let connected=false;const svc=new RumoOlxService({pool:{connect:async()=>{connected=true}}} as never);
 await assert.rejects(()=>svc.addProductImage('owner',product,{name:'x.png',mime_type:'image/png',base64:'aGVsbG8='}));
 assert.equal(connected,false);
});

test('public OLX webhook validates plugin, source IP, rate limit and secret before ingesting', async () => {
 const previous=process.env.RUMO_OLX_WEBHOOK_SOURCE_IPS;
 process.env.RUMO_OLX_WEBHOOK_SOURCE_IPS='198.51.100.24';
 let enabled=true,allowed=true,secretValid=true,verified=0,ingested=0;
 const webhook=new RumoOlxWebhookController(
  {async verifyWebhookSecret(){verified++;return secretValid?{owner_id:'owner'}:null}} as never,
  {async ingest(owner:string,body:unknown){ingested++;return {owner,body}}} as never,
  {isEnabled:()=>enabled} as never,
  {async consume(){return {allowed,retryAfterSeconds:60}}} as never,
 );
 const request=(ip:string)=>({ip,socket:{remoteAddress:ip}} as never);
 const expectStatus=(status:number)=>(error:unknown)=>error instanceof HttpException&&error.getStatus()===status;
 try {
  await assert.rejects(()=>webhook.inbound('a'.repeat(43),{},request('203.0.113.8')),expectStatus(404));
  assert.equal(verified,0);
  allowed=false;
  await assert.rejects(()=>webhook.inbound('a'.repeat(43),{},request('198.51.100.24')),expectStatus(429));
  assert.equal(verified,0);
  allowed=true;secretValid=false;
  await assert.rejects(()=>webhook.inbound('a'.repeat(43),{},request('198.51.100.24')),expectStatus(404));
  assert.equal(ingested,0);
  secretValid=true;
  assert.deepEqual(await webhook.inbound('a'.repeat(43),{event:'message'},request('198.51.100.24')),{owner:'owner',body:{event:'message'}});
  assert.equal(ingested,1);
  enabled=false;
  await assert.rejects(()=>webhook.inbound('a'.repeat(43),{},request('198.51.100.24')),expectStatus(404));
  assert.equal(ingested,1);
 } finally {if(previous===undefined)delete process.env.RUMO_OLX_WEBHOOK_SOURCE_IPS;else process.env.RUMO_OLX_WEBHOOK_SOURCE_IPS=previous}
});

test('rejects coerced availability and repeated image UUIDs before persistence', () => {
  const image = 'abcdefab-1234-4567-8abc-123456789abc';
  assert.throws(() => validateProduct({ availability: ['sold'] }, false), /Disponibilidade/);
  assert.throws(() => validateListing({ selected_image_ids: [image, image.toUpperCase()] }, false), /imagens/);
  assert.deepEqual(validateListing({ selected_image_ids: [image] }, false), { selected_image_ids: [image] });
});
