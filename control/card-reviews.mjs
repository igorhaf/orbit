import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';

const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const states=new Set(['created','changed','archived','reconciled','kept','failed']);
function required(value){if(!value)throw Error('invalid-workspace-review');}

// Only project the information needed to locate each operation. Neither the
// conversation nor the Workspace credential belongs in Control or its receipts.
export function cardReviews(directory,connect,checkCurrent){
  const path=pin=>join(directory,'card-review-'+pin+'.json');
  const list=async()=>{
    const {owner,get}=await connect();
    const {environments}=await get('/codex-ide/catalog');
    required(uuid.test(owner)&&Array.isArray(environments));
    const items=[];
    for(const {id} of environments){
      required(typeof id==='string'&&/^[a-z][a-z0-9-]{0,99}$/.test(id));
      const {reconciliations}=await get('/codex-ide/reconciliations?environmentId='+encodeURIComponent(id));
      required(Array.isArray(reconciliations)&&reconciliations.length<=20);
      for(const row of reconciliations){
        if(!['partial','applying','failed'].includes(row.status))continue;
        required(uuid.test(row.id)&&uuid.test(row.boardId)&&Number.isFinite(Date.parse(row.updatedAt))&&Array.isArray(row.cards));
        const cards=row.cards.map(card=>{
          required(states.has(card.state));
          return {id:uuid.test(card.id)?card.id:null,state:card.state,title:String(card.title||'Cartão').slice(0,200)};
        });
        const pin=createHash('sha256').update(JSON.stringify([owner,id,row.id,row.boardId,row.updatedAt,row.status,cards])).digest('hex');
        let reviewedAt=null;
        try{
          const receipt=JSON.parse(readFileSync(path(pin),'utf8'));
          required(receipt.pin===pin&&Number.isFinite(Date.parse(receipt.reviewedAt)));
          reviewedAt=receipt.reviewedAt;
        }catch(error){if(error.code!=='ENOENT')throw error;}
        items.push({id:row.id,pin,boardId:row.boardId,boardTitle:String(row.boardTitle||id).slice(0,180),
          status:row.status,updatedAt:row.updatedAt,cards,reviewedAt,
          noChanges:row.status==='failed'&&!cards.length&&!row.runs?.length});
      }
    }
    return items.sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
  };
  return {list,async acknowledge(pin){
    const current=(await list()).find(row=>row.pin===pin);
    if(!current||current.status==='applying'||current.reviewedAt)return false;
    checkCurrent();
    try{
      writeFileSync(path(current.pin),JSON.stringify({pin:current.pin,reviewedAt:new Date().toISOString()}),{flag:'wx',mode:0o600});
      return true;
    }catch(error){if(error.code==='EEXIST')return false;throw error;}
  }};
}
