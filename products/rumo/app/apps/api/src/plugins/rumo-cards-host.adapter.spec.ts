import assert from "node:assert/strict";
import {test} from "node:test";
import {createRumoCardsHostAdapter} from "./rumo-cards-host.adapter";

function fixture(){
 const statements:string[]=[];const released={value:false};const events:string[]=[];
 const db={one:async()=>({card_type_id:"rumo-marketplace-listing"}),pool:{connect:async()=>({query:async(sql:string)=>{statements.push(sql);return{rows:[]}},release:()=>{released.value=true}})}};
 const features={cardBoard:async(card:string,actor:string)=>`${card}:${actor}`,access:{boardPermission:async(_board:string,_actor:string,permission:string)=>permission==="boards.write"},record:async(_actor:string,_board:string,_card:string,_event:string,message:string)=>{events.push(message)}};
 const orbit={boardChanged:(board:string,event:string)=>events.push(`${board}:${event}`)};
 return{adapter:createRumoCardsHostAdapter(db as never,features as never,orbit as never),statements,released,events};
}

test("Cards host adapter delegates authorization, events and bounded transaction lifecycle",async()=>{
 const{adapter,statements,released,events}=fixture();
 assert.equal(await adapter.resolveCardBoard("card","actor"),"card:actor");
 assert.equal(await adapter.resolveCardType("card","actor"),"rumo-marketplace-listing");
 assert.equal(await adapter.boardPermission("board","actor","boards.write"),true);
 assert.equal(await adapter.boardPermission("board","actor","boards.read"),false);
 const value=await adapter.transaction(async client=>{await client.query("UPDATE cards SET title=$1",["title"]);return 7});
 assert.equal(value,7);assert.deepEqual(statements,["BEGIN","UPDATE cards SET title=$1","COMMIT"]);assert.equal(released.value,true);
 adapter.boardChanged("board","cards-change");await adapter.record("actor","board","card","card_updated","changed");assert.deepEqual(events,["board:cards-change","changed"]);
});

test("Cards host adapter rolls back failed plugin transactions",async()=>{
 const{adapter,statements,released}=fixture();
 await assert.rejects(()=>adapter.transaction(async()=>{throw new Error("fail")}),/fail/);
 assert.deepEqual(statements,["BEGIN","ROLLBACK"]);assert.equal(released.value,true);
});
