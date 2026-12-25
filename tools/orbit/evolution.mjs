import {resolve,basename,dirname} from 'node:path';
import {inventory} from './generation-baseline.mjs';

export async function execute(command,args,{root}){
  if(command==='evolution' && args.length===1 && args[0]==='inventory'){
    const {inventoryPreview}=await import('./reconciliation-observation.mjs');
    return inventoryPreview(root);
  }
  if(command==='evolution' && args.length===1 && args[0]==='grg'){
    const {rehearse}=await import('./evolution-laboratory.mjs');
    const {publishSnapshot}=await import('./reconciliation-observation.mjs');
    return publishSnapshot(root,await rehearse());
  }
  if(command==='evolution' && args[0]==='inspect' && (args.length===1 ||
    (args.length===3 && args[1]==='--directory' && args[2]))){
    const directory=args[2]?resolve(root,args[2]):null;
    if(directory && (dirname(directory)!==dirname(root) || !/^orbit-g02-[a-z0-9][a-z0-9-]*$/.test(basename(directory))))
      throw new Error('Expected a sibling G02 checkout');
    return inventory(root,directory);
  }
  if(command==='evolution' && args.length===1 && args[0]==='demo'){
    const {rehearse}=await import('./evolution-laboratory.mjs');
    return rehearse();
  }
  throw new Error('Use evolution inspect [--directory path] | inventory | demo | grg');
}
