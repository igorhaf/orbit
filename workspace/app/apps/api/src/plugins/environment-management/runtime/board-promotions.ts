import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

type Stage={to:'hom'|'prod';changed:boolean;waiting:string[]};
type Snapshot={checkedAt:string;boards:{environment:string;stages:Stage[]}[]};

// Supervisor-owned projection, never an authorization for a deployment.
export async function boardPromotions(){
  const root=process.env.ORBIT_ROOT_DIR||resolve(process.cwd(),'../../../..');
  try{
    const data:Snapshot=JSON.parse(await readFile(resolve(root,'.orbit/local/board-promotions.json'),'utf8'));
    if(!Number.isFinite(Date.parse(data.checkedAt))||!Array.isArray(data.boards))throw Error();
    const result=new Map<string,{checkedAt:string;stages:Stage[]}>();
    for(const {environment,stages} of data.boards){
      if(typeof environment!=='string'||result.has(environment)||!Array.isArray(stages)||stages.length!==2||
        stages.some((s,i)=>s.to!==['hom','prod'][i]||typeof s.changed!=='boolean'||!Array.isArray(s.waiting)||
          s.waiting.some((name:string)=>!['core','forge','workspace'].includes(name))))throw Error();
      result.set(environment,{checkedAt:data.checkedAt,stages:stages.map(({to,changed,waiting})=>({to,changed,waiting}))});
    }
    return (environment:unknown)=>result.get(String(environment))??null;
  }catch{
    return ()=>null;
  }
}
