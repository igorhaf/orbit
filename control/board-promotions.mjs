import {writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {layout,repositoryMatrix} from './inventory.mjs';

const root=resolve(import.meta.dirname,'..');
const native=['core','forge','workspace'];

// A native component must be able to advance independently. Otherwise the
// first native change in a coordinated release would wait on itself.
export function promotionStatus(matrix,id,to){
  if(!['hom','prod'].includes(to))throw Error('invalid-transition');
  const from=to==='hom'?'dev':'hom';
  const at=(component,stage)=>{
    const rows=matrix.filter(r=>r.component===component&&r.stage===stage);
    if(rows.length!==1||!(/^[a-f0-9]{40,64}$/).test(rows[0].commit))throw Error('missing-stage-'+component);
    return rows[0].commit;
  };
  const changed=component=>at(component,from)!==at(component,to);
  const waiting=native.includes(id)?[]:native.filter(changed);
  return {to,changed:changed(id),waiting};
}

export function requireNativeStages(matrix,id,to){
  const {waiting}=promotionStatus(matrix,id,to);
  if(waiting.length)throw Error('native-promotion-required-'+to+'-'+waiting.join('-'));
}

// Display only. Control rechecks the live matrix under its write lease.
export function publishBoardPromotions(){
  const {composition}=layout(root),matrix=repositoryMatrix(root);
  const boards=composition.components.map(({id,projectEnvironmentId})=>({
    environment:projectEnvironmentId,stages:['hom','prod'].map(to=>promotionStatus(matrix,id,to))
  }));
  const directory=join(root,'.orbit/local');
  mkdirSync(directory,{recursive:true,mode:0o700});
  const temp=join(directory,randomUUID()+'.tmp');
  writeFileSync(temp,JSON.stringify({checkedAt:new Date().toISOString(),boards})+'\n',{flag:'wx',mode:0o600});
  renameSync(temp,join(directory,'board-promotions.json'));
  return boards;
}

if(process.argv[1]===import.meta.filename&&process.argv[2]==='--write')console.log(JSON.stringify(publishBoardPromotions()));
