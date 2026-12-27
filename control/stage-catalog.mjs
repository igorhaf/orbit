// The isolated Workspace reads its own registry when validating POST /boards.
// Keep the four required compatibility unit names inert and scoped to this stage.
import {join} from 'node:path';
import {lstatSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {check,privateDirectory} from './stage-layout.mjs';

export const projectNames=new Map([['orbit','Workspace'],['orbit-dev','Forge'],['core','Core'],
  ['gastro-oceanica','Gastro Oceânica'],['rumo','Rumo']]);
export function stageCatalog(stage,entries){
  check(stage==='dev'||stage==='hom','invalid-catalog-stage');
  const applications=entries.filter(p=>p.stage===stage).map(p=>{
    const {component,webPort,apiPort}=p;
    const id=component==='workspace'?'orbit':component==='forge'?'orbit-dev':component;
    check(projectNames.has(id)&&id!=='core'&&p.slot===component+'-'+stage,'invalid-catalog-product');
    return {id,name:projectNames.get(id),path:p.app,webPort,apiPort,
      webUrl:'http://127.0.0.1:'+webPort,apiUrl:'http://127.0.0.1:'+apiPort+'/health',
      family:'orbit',nativeReady:false,monitoringOnly:true,
      components:['web','api'].map(kind=>({kind,unit:'native-'+id+'-'+kind+'.service',envFile:''}))};
  });
  check(applications.length===4&&new Set(applications.map(a=>a.id)).size===4,'incomplete-stage-catalog');
  return {phase:'native',applications};
}

export function ensureStageCatalog(data,stage,entries){
  const content=JSON.stringify(stageCatalog(stage,entries),null,2)+'\n';
  privateDirectory(data);
  let dir=data;
  for(const part of ['workspace','app','apps','api','config']){
    dir=join(dir,part);
    if(!lstatSync(dir,{throwIfNoEntry:false}))mkdirSync(dir,{mode:0o700});
    privateDirectory(dir);
  }
  const file=join(dir,'environment-catalog.json');
  const info=lstatSync(file,{throwIfNoEntry:false});
  if(info)check(info.isFile()&&info.nlink===1&&info.uid===process.getuid()&&!(info.mode&0o077)&&
    readFileSync(file,'utf8')===content,'stage-catalog-conflict');
  else writeFileSync(file,content,{mode:0o600,flag:'wx',flush:true});
}
