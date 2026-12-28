// Private Forge input. Only supervisor-verified context publications and pairs
// belong here. The historical project map remains usable for reads.
import {randomUUID} from 'node:crypto';
import {lstatSync,readFileSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {join} from 'node:path';

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const predictiveOnly=id=>id==='core'||id==='forge';
const schema='orbit.dev-dispatch/1';
function ensure(ok){if(!ok)throw Error('invalid-dev-dispatch');}
function validate(document){
  const rows=document.bindings;
  ensure(document.schema===schema&&Array.isArray(rows)&&rows.length>0&&rows.length<=32);
  for(const key of ['sourceId','targetId','component'])ensure(new Set(rows.map(row=>row[key])).size===rows.length);
  for(const {component,branch,commit,sourceId,targetId} of rows){
    ensure(!predictiveOnly(component)&&/^[a-z][a-z0-9-]{0,63}$/.test(component)&&branch===component+'-dev'&&
      /^[a-f0-9]{40}$/.test(commit)&&uuid.test(sourceId)&&uuid.test(targetId));
  }
  return rows;
}
function read(storage){
  const info=lstatSync(storage);
  ensure(info.isDirectory()&&realpathSync(storage)===storage&&info.uid===process.getuid()&&!(info.mode&0o077));
  const file=join(storage,'dispatch.json');
  const stat=lstatSync(file,{throwIfNoEntry:false});
  if(!stat)return null;
  ensure(stat.isFile()&&stat.nlink===1&&stat.uid===process.getuid()&&!(stat.mode&0o277)&&stat.size<=16384);
  const document=JSON.parse(readFileSync(file,'utf8'));
  validate(document);
  return document;
}
export function currentBindings(storage,plans){
  const rows=read(storage)?.bindings??[];
  return plans.map(({id,dev,sourceId,targetId})=>rows.some(row=>row.component===id&&row.branch===dev.branch&&
    row.commit===dev.commit&&row.sourceId===sourceId&&row.targetId===targetId));
}
export function publishBindings(storage,plans,map,recheck){
  const bindings=plans.map(({id,dev,sourceId,targetId})=>{
    ensure(dev.component===id&&dev.stage==='dev'&&map[sourceId]===targetId);
    return {component:id,branch:dev.branch,commit:dev.commit,sourceId,targetId};
  });
  const next={schema,bindings};
  validate(next);
  const previous=read(storage);
  if(previous){
    ensure(previous.bindings.length===bindings.length&&previous.bindings.every(old=>bindings.some(row=>row.component===old.component)));
    for(const row of bindings){
      const old=previous.bindings.find(item=>item.sourceId===row.sourceId);
      if(old)ensure(isDeepStrictEqual(old,row));
    }
  }
  ensure(typeof recheck==='function');
  if(isDeepStrictEqual(next,previous)){ensure(recheck()===true);return false;}
  const temp=join(storage,'.dispatch-'+randomUUID()+'.tmp');
  writeFileSync(temp,JSON.stringify(next)+'\n',{flag:'wx',mode:0o400,flush:true});
  try{
    ensure(recheck()===true&&isDeepStrictEqual(read(storage),previous));
    renameSync(temp,join(storage,'dispatch.json'));
  }catch(error){unlinkSync(temp);throw error;}
  ensure(isDeepStrictEqual(read(storage),next));
  return true;
}
