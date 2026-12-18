import type {Db} from '../db';
import {fail,value,uuid,type Payload} from '../request-validation';
import {notebookHtmlToMarkdown} from '../notebook-markdown';

export async function copyNotebookToCard(db:Db,id:string,userId:string,body:Payload,authorizeList:(listId:string,userId:string)=>Promise<string>) {
  uuid(id);
  const listId=uuid(value(body.list_id,'Lista',36));
  const boardId=await authorizeList(listId,userId);
  const notebook=await db.one<{title:string;content_html:string}>('SELECT title,content_html FROM notebooks WHERE id=$1 AND owner_id=$2',[id,userId]);
  if(!notebook)fail('Caderno não encontrado.',404);
  const source=notebook as {title:string;content_html:string};
  const description=notebookHtmlToMarkdown(source.content_html);
  const card=await db.one<{id:string;url_token:string}>(`INSERT INTO cards(list_id,title,description,position,kind)
    VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1 AND archived_at IS NULL),0),'normal')
    RETURNING id,url_token`,[listId,source.title,description]);
  return {card_id:card!.id,board_id:boardId,url_token:card!.url_token};
}
