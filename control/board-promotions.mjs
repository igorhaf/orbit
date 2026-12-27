import {writeFileSync,renameSync,mkdirSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {privateDirectory,stageBase} from './stage-layout.mjs';
import {stageVersions,checkSnapshot} from './stage-versions.mjs';
import {layout,repositoryMatrix} from './inventory.mjs';
import {nativeComponents as native} from '../tools/orbit/composition-manifest.mjs';

const root=resolve(import.meta.dirname,'..');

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
export function publishBoardPromotions(observation){
  const {composition,storage}=layout(root),matrix=repositoryMatrix(root);
  const boards=composition.components.map(({id,projectEnvironmentId})=>({
    environment:projectEnvironmentId,stages:['hom','prod'].map(to=>promotionStatus(matrix,id,to))
  }));
  const versions=stageVersions(root,storage,composition,matrix,observation);
  checkSnapshot(matrix,repositoryMatrix(root));
  const body=JSON.stringify({checkedAt:new Date().toISOString(),boards,versions})+'\n';
  writeProjection(root,body);
  const dev=join(stageBase,'workspace-dev');
  if(lstatSync(dev,{throwIfNoEntry:false})){
    for(const dir of [stageBase,dev,join(dev,'data')])privateDirectory(dir);
    writeProjection(join(dev,'data'),body);
  }
  return boards;
}

export function writeProjection(dataRoot,body){
  let directory=dataRoot;
  for(const part of ['.orbit','local']){
    directory=join(directory,part);
    if(!lstatSync(directory,{throwIfNoEntry:false}))mkdirSync(directory,{mode:0o700});
    if(dataRoot!==root)privateDirectory(directory);
    else if(!lstatSync(directory).isDirectory())throw Error('invalid-projection-directory');
  }
  const temp=join(directory,randomUUID()+'.tmp');
  writeFileSync(temp,body,{flag:'wx',mode:0o600});
  renameSync(temp,join(directory,'board-promotions.json'));
}

if(process.argv[1]===import.meta.filename&&process.argv[2]==='--write'){
  const {inspectStableRelease}=await import('./stable-release.mjs');
  const observation=await inspectStableRelease().catch(()=>{
    console.error('Versão ativa sem confirmação. Publicando somente referências Git e escuta das portas.');
    return null;
  });
  console.log(JSON.stringify(publishBoardPromotions(observation)));
}
