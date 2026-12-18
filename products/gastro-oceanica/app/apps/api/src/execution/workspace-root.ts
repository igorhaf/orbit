import {realpath,stat} from 'node:fs/promises';
import {dirname,join,relative} from 'node:path';

async function isFile(path:string){try{return (await stat(path)).isFile()}catch{return false}}
async function isOrbitRoot(path:string){return await isFile(join(path,'orbit.workspace.json'))&&await isFile(join(path,'tools/orbit/cli.mjs'))}

/** Locate the actual engineering checkout from the host root or an individual product. */
export async function findOrbitWorkspace(projectPath:string):Promise<string|null>{
  const project=await realpath(projectPath);
  let current=project;
  while(true){
    if(await isOrbitRoot(current))return current;
    const parent=dirname(current);
    if(parent===current)break;
    current=parent;
  }
  const configured=process.env.ORBIT_WORKSPACE_ROOT;
  if(configured){
    const root=await realpath(configured),child=relative(root,project);
    if(child!=='..'&&!child.startsWith('../')&&await isOrbitRoot(root))return root;
  }
  return null;
}
