export type CardContextReference = { id:string; title:string; description:string; url_token:string; card_revision?:number; workspace_id?:string; inherited?:boolean };

export interface CardContextReader {
  linked(cardId:string,userId:string,authorizedBoardId?:string|null):Promise<CardContextReference[]>;
  configured(cardId:string,userId:string):Promise<CardContextReference|null>;
  revalidate(cardId:string,userId:string):Promise<Pick<CardContextReference,'id'|'title'|'description'|'card_revision'>|null>;
}
