import type {Board, Card} from '../../lib/api-contract';

type Source = {path:string;line:number;symbol:string;label:string;terms:string[];area:string|null;plugin:string|null};
type Inventory = {environment:string;prefix:string;revision:string;entries:Source[]};
type Match = {source:Source;basis:'path'|'area'|'title'};
export type Evidence = {revision:string;matches:Match[];stale:boolean;review:boolean};

export async function cardEvidence(board:Board,card:Card,catalog:Inventory[]):Promise<Evidence|null>{
  const environment=board.project_environment_id;
  const product=catalog.find(row=>row.environment===environment);
  if(!product||board.is_collection||board.is_inbox||board.record_scope||card.managed_record||
    (card.kind&&card.kind!=='normal'))return null;

  const impact=card.change_impact;
  const origin=impact?.provenance;
  const list=board.lists?.find(row=>row.id===card.list_id);
  let stale=false;
  if(origin?.method==='gastro-list-contract-v1'){
    const input=[environment,board.id,card.id,card.list_id,list?.title,card.card_revision,card.title,card.description];
    const bytes=new TextEncoder().encode(JSON.stringify(input));
    const hash=globalThis.crypto?.subtle?await crypto.subtle.digest('SHA-256',bytes):null;
    stale=!hash||!list||origin.board_id!==board.id||origin.environment_id!==environment||
      origin.list_id!==card.list_id||origin.source_hash!==Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  }

  // Never treat a filename from another product or a partial path as a match.
  const paths=new Set((card.title+'\n'+card.description).match(/[\w./-]+\.tsx?\b/g));
  const title=' '+card.title.toLocaleLowerCase('pt-BR').replace(/[^\p{L}\d]+/gu,' ')+' ';
  const direct:Match[]=[],specific:Match[]=[],areas:Match[]=[],suggestions:Match[]=[];
  for(const source of product.entries){
    if(paths.has(source.path)||paths.has(product.prefix+'/'+source.path)){
      direct.push({source,basis:'path'});
      continue;
    }
    const topic=source.terms.some(term=>title.includes(' '+term+' '));
    if(source.area&&source.plugin){
      if(!stale&&impact?.component_ids.includes(source.area)&&impact.plugin_ids.includes(source.plugin)){
        if(!source.terms.length)areas.push({source,basis:'area'});
        else if(topic)specific.push({source,basis:'area'});
      }
    }else if(topic)suggestions.push({source,basis:'title'});
  }
  const matches=direct.length?direct:specific.length?specific:areas.length?areas:suggestions;
  return {revision:product.revision,matches,stale,review:stale||Boolean(impact?.review_required)||matches.some(m=>m.basis==='title')};
}
