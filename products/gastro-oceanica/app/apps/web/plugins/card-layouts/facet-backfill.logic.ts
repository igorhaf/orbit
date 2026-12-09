export type Card={id:string;revision:number|string;archived:boolean;source:'management'|'development'};
export type ProgressEntry={status:string;requestKey:string;attempt:number;proposalId?:string};
export type Progress=Record<string,ProgressEntry>;
export type Inventory={counts:{total:number;archived:number};cards:Card[]};
export function nextBatch(cards:Card[],progress:Progress):Card[]{
 const pending=cards.filter(card=>progress[card.id]?.status==='generating');
 if(pending.length){const key=progress[pending[0].id].requestKey;return pending.filter(card=>progress[card.id].requestKey===key).slice(0,8)}
 return cards.filter(card=>!progress[card.id]).slice(0,8);
}
export function retryEntry(entry:ProgressEntry):ProgressEntry|null{return ['failed','insufficient'].includes(entry.status)?{status:'retry',requestKey:'',attempt:entry.attempt+1}:null}
export function isComplete(inventory:Inventory,progress:Progress):boolean{return inventory.counts.total===0&&!Object.values(progress).some(entry=>entry.status!=='accepted')}
export async function batchKey(board:string,cards:Card[],progress:Progress){
 const signature=cards.map(card=>`${card.id}:${card.revision}:${progress[card.id]?.attempt??0}`).sort().join('|');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${board}|${signature}`));
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}
