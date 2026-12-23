import assert from "node:assert/strict";
import { test } from "node:test";
import { HttpException } from "@nestjs/common";
import { RumoMarketplaceCardsService } from "./rumo-marketplace-cards";

const card = "11111111-1111-4111-8111-111111111111";
const listing = "22222222-2222-4222-8222-222222222222";

function fixture(options: { owned?: boolean; duplicate?: boolean; stale?: boolean; active?: boolean; imageCount?: number } = {}) {
  const calls: Array<{ sql: string; args: unknown[] }> = [];
  const history: Array<Record<string,unknown>> = [];
  let linked = false;
  let state = "draft";
  const listingData: Record<string,unknown> = { id: listing, product_id:"33333333-3333-4333-8333-333333333333",title:"Mesa",description:"Madeira",price_cents:1000,minimum_price_cents:null,effective_price_cents:null,external_category:"moveis",external_attributes:{},selected_image_ids:[],condition:"good",local_state:"draft",marketplace_state:state,external_state:null,sync_state:"unknown",external_id:null,external_url:null,last_sync:null,updated_at:new Date() };
  const db = {
    one: async (sql: string, args: unknown[]) => {
      calls.push({ sql, args });
      if (sql.includes("FROM rumo_sale_listings WHERE")) return options.owned === false ? null : { id: listing };
      if (sql.includes("UPDATE rumo_sale_listings")) {
        if (options.stale) return null;
        state = String(args[3]);
        listingData.marketplace_state=state;
        history.unshift({id:"history-state",event_type:"state_transition",from_state:args[2],to_state:args[3],amount_cents:null,message:"",created_at:new Date()});
        return { id: listing };
      }
      if (sql.includes("INSERT INTO rumo_marketplace_card_history")) {
        const row={id:"history-note",event_type:args[3],amount_cents:args[4],message:args[5],created_at:new Date()};history.unshift(row);return row;
      }
      if (sql.includes("INSERT INTO rumo_marketplace_card_links")) {
        if (options.duplicate) throw Object.assign(new Error("duplicate"), { code: "23505" });
        linked = true;
        return { card_id: card };
      }
      if (sql.includes("FROM rumo_marketplace_card_links")) return linked ? {...listingData,marketplace_state:state} : null;
      return null;
    },
    query: async (sql: string, args: unknown[] = []) => { calls.push({ sql, args }); return sql.includes("FROM rumo_marketplace_card_history")?history:[]; },
  };
  const host = {
    resolveCardBoard: async () => "board-1", boardPermission: async () => true,
    resolveCardType: async () => "rumo-marketplace-listing",
    boardChanged() {}, async record() {},
    async transaction<T>(operation:(client:{query: (sql:string,args?:unknown[])=>Promise<{rows:Record<string,unknown>[]}>})=>Promise<T>):Promise<T>{
      const client={query:async(sql:string,args:unknown[]=[]):Promise<{rows:Record<string,unknown>[]}>=>{
        calls.push({sql,args});
        if(sql.includes("INSERT INTO rumo_sale_listings"))return{rows:[{id:listing}]};
        if(sql.includes("INSERT INTO rumo_marketplace_card_links")){if(options.duplicate)throw Object.assign(new Error("duplicate"),{code:"23505"});linked=true;return{rows:[{card_id:card}]}}
        if(sql.includes("SELECT l.id,l.product_id"))return{rows:[{id:listing,product_id:String(listingData.product_id)}]};
        if(sql.includes("AS active"))return{rows:[{active:options.active===true}]};
        if(sql.includes("AS count FROM rumo_sale_images")){const ids=args[2] as string[];return{rows:[{count:options.imageCount??ids.length}]};}
        if(sql.includes("UPDATE rumo_sale_listings SET")){for(const key of ["title","description","price_cents","minimum_price_cents","effective_price_cents","external_category","external_attributes","selected_image_ids"]){if(sql.includes(`${key}=$`))listingData[key]=args[sql.match(new RegExp(`${key}=\\$(\\d+)`))?Number(sql.match(new RegExp(`${key}=\\$(\\d+)`))![1])-1:0]};return{rows:[]}}
        if(sql.includes("UPDATE rumo_sale_products")){listingData.condition=args[2];return{rows:[{id:"product"}]};}
        if(sql.includes("INSERT INTO rumo_marketplace_card_history")&&sql.includes("listing_updated")){const row={id:"history-edit",event_type:"listing_updated",changes:JSON.parse(String(args[3])),created_at:new Date()};history.unshift(row);return{rows:[row]}}
        return{rows:[]};
      }};
      return operation(client);
    },
  };
  const service = new RumoMarketplaceCardsService(db as never, host as never);
  return { service, calls, listingData, history };
}

test("marketplace card links only a listing owned by the authenticated user", async () => {
  const { service, calls } = fixture({ owned: false });
  await assert.rejects(() => service.link(card, "owner-1", listing), (error: unknown) => error instanceof HttpException && error.getStatus() === 404);
  assert.equal(calls.some((call) => call.sql.includes("INSERT INTO rumo_marketplace_card_links")), false);
});

test("a listing cannot be linked to more than one card", async () => {
  const { service } = fixture({ duplicate: true });
  await assert.rejects(() => service.link(card, "owner-1", listing), (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
});

test("linking validates the card identifier before touching listing data", async () => {
  const { service, calls } = fixture();
  await assert.rejects(() => service.link("invalid", "owner-1", listing), (error: unknown) => error instanceof HttpException && error.getStatus() === 400);
  assert.equal(calls.length, 0);
});

test("marketplace lifecycle validates each transition and preserves external sync state", async () => {
  const { service } = fixture();
  await service.link(card, "owner-1", listing);
  const pending = await service.transition(card, "owner-1", "draft", "publication_pending");
  assert.equal(pending.listing?.marketplace_state, "publication_pending");
  assert.equal(pending.listing?.external_state, null);
  assert.equal(pending.listing?.sync_state, "unknown");
  const published = await service.transition(card, "owner-1", "publication_pending", "published");
  assert.equal(published.listing?.marketplace_state, "published");
  await assert.rejects(() => service.transition(card, "owner-1", "published", "draft"), (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
});

test("marketplace lifecycle refuses stale state writes", async () => {
  const { service } = fixture({ stale: true });
  await service.link(card, "owner-1", listing);
  await assert.rejects(() => service.transition(card, "owner-1", "draft", "publication_pending"), (error: unknown) => error instanceof HttpException && error.getStatus() === 409);
});

test("marketplace state transitions write a local history event without changing OLX sync fields",async()=>{
 const {service,calls}=fixture();await service.link(card,"owner-1",listing);
 await service.transition(card,"owner-1","draft","publication_pending");
 const history=calls.find(call=>call.sql.includes("INSERT INTO rumo_marketplace_card_history"));
 assert.ok(history);assert.deepEqual(history.args,[card,"owner-1","draft","publication_pending",listing]);
 assert.match(history.sql,/WITH changed AS/);assert.match(history.sql,/marketplace_state=\$4/);
});

test("offers and negotiation notes are owner-scoped local records",async()=>{
 const {service,calls}=fixture();await service.link(card,"owner-1",listing);
 await service.addNegotiation(card,"owner-1",{kind:"offer",amount_cents:12500,message:"Retirada amanhã"});
 const row=calls.find(call=>call.sql.includes("INSERT INTO rumo_marketplace_card_history"));
 assert.deepEqual(row?.args,[listing,card,"owner-1","offer",12500,"Retirada amanhã"]);
 const entries=await service.history(card,"owner-1");assert.equal(entries.length,1);
 await assert.rejects(()=>service.addNegotiation(card,"owner-1",{kind:"offer",amount_cents:-1}), (error:unknown)=>error instanceof HttpException&&error.getStatus()===400);
});

test("a local Marketplace draft is created from an owned product without invoking OLX",async()=>{
 const product="33333333-3333-4333-8333-333333333333";const {service,calls}=fixture();
 const result=await service.createLocalListing(card,"owner-1",product);
 assert.equal(result.listing?.id,listing);assert.ok(calls.some(call=>call.sql.includes("FROM rumo_sale_products p WHERE p.id=$1 AND p.owner_id=$2")));
 assert.ok(calls.some(call=>call.sql.includes("INSERT INTO rumo_marketplace_card_links")));
 assert.equal(calls.some(call=>/https?:\/\//i.test(call.sql)),false);
});

test("Marketplace card edits listing fields and product condition atomically with a history snapshot",async()=>{
 const {service,calls,listingData,history}=fixture();await service.link(card,"owner-1",listing);
 const updated=await service.updateListing(card,"owner-1",{title:"Mesa de jantar",description:"Madeira maciça",price_cents:25000,minimum_price_cents:18000,effective_price_cents:null,condition:"very good",selected_image_ids:["44444444-4444-4444-8444-444444444444"],external_category:"home",external_attributes:{color:"oak"}});
 assert.equal(updated.listing?.title,"Mesa de jantar");assert.equal(listingData.condition,"very good");assert.equal(history[0].event_type,"listing_updated");
 assert.equal((history[0].changes as Record<string,unknown>).minimum_price_cents!==undefined,true);
 assert.ok(calls.some(call=>call.sql.includes("UPDATE rumo_sale_products SET condition=$3")));
 assert.ok(calls.some(call=>call.sql.includes("INSERT INTO rumo_marketplace_card_history")&&call.sql.includes("listing_updated")));
});

test("Marketplace edits reject unknown fields, invalid image IDs, and stale unowned image sets",async()=>{
 const {service}=fixture();await service.link(card,"owner-1",listing);
 await assert.rejects(()=>service.updateListing(card,"owner-1",{external_id:"manual"}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===400);
 await assert.rejects(()=>service.updateListing(card,"owner-1",{selected_image_ids:["invalid"]}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===400);
 const unowned=fixture({imageCount:0});await unowned.service.link(card,"owner-1",listing);
 await assert.rejects(()=>unowned.service.updateListing(card,"owner-1",{selected_image_ids:["44444444-4444-4444-8444-444444444444"]}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===400);
 const active=fixture({active:true});await active.service.link(card,"owner-1",listing);
 await assert.rejects(()=>active.service.updateListing(card,"owner-1",{title:"Novo"}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===409);
});
