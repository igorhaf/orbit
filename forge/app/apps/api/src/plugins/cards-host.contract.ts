/** Host boundary consumed by Cards and its product subplugins. */
export type CardsBoardPermission="boards.read"|"boards.write";
export type CardsHostTransaction={
  query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]):Promise<{rows:T[]}>;
};
export interface CardsHostAdapter {
  resolveCardBoard(cardId:string,actorId:string):Promise<string>;
  resolveCardType(cardId:string,actorId:string):Promise<string|null>;
  boardPermission(boardId:string,actorId:string,permission:CardsBoardPermission):Promise<boolean>;
  transaction<T>(operation:(client:CardsHostTransaction)=>Promise<T>):Promise<T>;
  boardChanged(boardId:string,event:string):void;
  record(actorId:string,boardId:string,cardId:string,event:string,message:string):Promise<void>;
}

export type CardsHostDependencies={
  resolveCardBoard:CardsHostAdapter["resolveCardBoard"];
  resolveCardType:CardsHostAdapter["resolveCardType"];
  boardPermission:CardsHostAdapter["boardPermission"];
  connect:()=>Promise<{query:CardsHostTransaction["query"];release:()=>void}>;
  boardChanged:CardsHostAdapter["boardChanged"];
  record:CardsHostAdapter["record"];
};

export const CARDS_HOST_ADAPTER=Symbol.for("orbit.cards.host-adapter");

/** Wraps a host database/access/event implementation in the stable Cards port. */
export function createCardsHostAdapter(dependencies:CardsHostDependencies):CardsHostAdapter{
 return{
  resolveCardBoard:dependencies.resolveCardBoard,
  resolveCardType:dependencies.resolveCardType,
  boardPermission:dependencies.boardPermission,
  boardChanged:dependencies.boardChanged,
  record:dependencies.record,
  async transaction<T>(operation:(client:CardsHostTransaction)=>Promise<T>):Promise<T>{
   const client=await dependencies.connect();
   try{await client.query("BEGIN");const result=await operation(client);await client.query("COMMIT");return result}
   catch(error){await client.query("ROLLBACK").catch(()=>undefined);throw error}
   finally{client.release()}
  },
 };
}
