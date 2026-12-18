import type {Db} from '../db';
import {fail,value,uuid,type Payload} from '../request-validation';
import {sanitizeNotebookHtml} from '../notebook-sanitizer';

export function listNotebooks(db:Db,userId:string,shared:readonly string[],root:boolean){
  return db.query('SELECT id,title,content_html,created_at,updated_at FROM notebooks WHERE owner_id=$1 OR id=ANY($2::uuid[]) OR $3 ORDER BY updated_at DESC',[userId,shared,root]);
}

export async function createNotebook(db:Db,userId:string,body:Payload) {
  const title=body.title===undefined?'Nova anotação':value(body.title,'Título',160);
  return db.one('INSERT INTO notebooks(owner_id,title) VALUES($1,$2) RETURNING id,title,content_html,created_at,updated_at',[userId,title]);
}
export async function updateNotebook(db:Db,id:string,userId:string,body:Payload) {
  uuid(id);
  if(body.title===undefined&&body.content_html===undefined) fail('Nada para atualizar.');
  const title=body.title===undefined?null:value(body.title,'Título',160);
  const content=body.content_html===undefined?null:sanitizeNotebookHtml(body.content_html);
  const row=await db.one('UPDATE notebooks SET title=COALESCE($3,title),content_html=COALESCE($4,content_html),updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING id,title,content_html,created_at,updated_at',[id,userId,title,content]);
  if(!row) fail('Anotação não encontrada.',404);
  return row;
}
export async function deleteNotebook(db:Db,id:string,userId:string) {
  uuid(id); const row=await db.one('DELETE FROM notebooks WHERE id=$1 AND owner_id=$2 RETURNING id',[id,userId]);
  if(!row) fail('Anotação não encontrada.',404); return {ok:true};
}
