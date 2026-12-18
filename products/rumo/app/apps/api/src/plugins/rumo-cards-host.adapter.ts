import type { CardsHostAdapter } from "./cards-host.contract";
import { createCardsHostAdapter, type CardsHostTransaction } from "./cards-host.contract";
import type { Db } from "../db";
import type { FeaturesService } from "../features";
import type { OrbitEvents } from "../orbit-events";

/** Adapts Rumo's shared host services to the reusable Cards plugin boundary. */
export function createRumoCardsHostAdapter(db:Db,features:FeaturesService,events:OrbitEvents):CardsHostAdapter{
 return createCardsHostAdapter({
  resolveCardBoard:(cardId,actorId)=>features.cardBoard(cardId,actorId),
  resolveCardType:async(cardId,actorId)=>{await features.cardBoard(cardId,actorId);const row=await db.one<{card_type_id:string|null}>("SELECT card_type_id FROM card_plugin_layouts WHERE card_id=$1",[cardId]);return row?.card_type_id||null},
  boardPermission:async(boardId,actorId,permission)=>Boolean(features.access&&await features.access.boardPermission(boardId,actorId,permission)),
  connect:async()=>{
   const client=await db.pool.connect();
   return{query:client.query.bind(client) as CardsHostTransaction["query"],release:()=>client.release()};
  },
  boardChanged:(boardId,event)=>events.boardChanged(boardId,event),
  record:(actorId,boardId,cardId,event,message)=>features.record(actorId,boardId,cardId,event,message),
 });
}
