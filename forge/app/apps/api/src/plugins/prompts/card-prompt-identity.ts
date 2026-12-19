export type CardPromptEffort='low'|'medium'|'high'|'xhigh';
type RejectPrompt=(message:string,status?:number)=>never;

export const commentPromptKeyPrefix='orbit-comment:';
export const commentPromptRequestKey=(commentId:string)=>`${commentPromptKeyPrefix}${commentId}`;

export function cardPromptRequestKey(value:unknown,commentId:string|undefined,reject:RejectPrompt){
  const key=commentId?commentPromptRequestKey(commentId):value;
  if(key!==undefined&&(typeof key!=='string'||!key||key.length>150))return reject('Chave de execução inválida.');
  if(!commentId&&typeof key==='string'&&key.startsWith(commentPromptKeyPrefix))return reject('Chave reservada para comentários.');
  return key as string|undefined;
}
