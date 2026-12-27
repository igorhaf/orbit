// Logical runtime IDs survive the move. Only the complete stable layout is
// selectable. A missing source must never redirect a supervisor to DEV or HOM.
import {readFileSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {safePath} from './shared.mjs';

export const originalRoots=Object.freeze({workspace:'workspace/app',forge:'forge/app',core:'packages/orbit-core',
  rumo:'products/rumo','gastro-oceanica':'products/gastro-oceanica'});
const separateRoots=Object.freeze(Object.fromEntries(Object.keys(originalRoots).map(id=>[id,'products/'+id])));
const hosts={workspace:'prod',forge:'dev',rumo:'rumo','gastro-oceanica':'gastro-oceanica'};

export function stableRoots(config){
  for(const roots of [originalRoots,separateRoots]){
    const cores=config.sharedPackages.filter(pkg=>pkg.id==='@orbit/core-source');
    if(cores.length!==1||cores[0].path!==roots.core||config.runtimes.some(r=>r.id==='core'))continue;
    if(Object.entries(hosts).every(([component,id])=>{
      const matches=config.runtimes.filter(r=>r.id===id);
      const suffix=['workspace','forge'].includes(component)?'':'/app';
      return matches.length===1&&matches[0].app===roots[component]+suffix;
    }))return roots;
  }
  throw Error('invalid-stable-layout');
}

// Rebase live paths only. Historical receipt contents remain untouched.
export function currentSource(path,roots){
  for(const [id,prefix] of Object.entries(originalRoots)){
    if(path===prefix||path.startsWith(prefix+'/'))return roots[id]+path.slice(prefix.length);
  }
  return path;
}

export function readStableRoots(root){
  const paths=stableRoots(JSON.parse(readFileSync(safePath(root,'orbit.workspace.json'))));
  for(const dir of Object.values(paths)){
    const target=safePath(root,dir);
    if(realpathSync(target)!==target||!lstatSync(target).isDirectory())throw Error('invalid-stable-source');
  }
  return paths;
}

// Normal generated products keep their app under a product directory.
// Workspace and Forge can be the stable worktree itself.
export function productDirectory(runtime){
  const component=runtime.id==='dev'?'forge':runtime.id==='prod'?'workspace':null;
  if(component&&runtime.app===separateRoots[component])return runtime.app;
  if(runtime.app.startsWith('products/')&&
    (!/^products\/[a-z][a-z0-9-]*\/app$/.test(runtime.app)||runtime.app!=='products/'+runtime.id+'/app'||
      ['dev','hom','prod','core','workspace','forge'].includes(runtime.id)))throw Error('unexpected-stable-host');
  return dirname(runtime.app);
}

export const supervisor=resolve(import.meta.dirname,'../..');
