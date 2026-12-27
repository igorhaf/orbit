import {execFile} from 'node:child_process';
import {realpath} from 'node:fs/promises';
import {relative,resolve} from 'node:path';
import {promisify} from 'node:util';
import type {ForgeRunDispatch} from './forge-run-contract';

const execFileAsync=promisify(execFile);

export async function verifiedRepositoryCheckout(target:NonNullable<ForgeRunDispatch['repositoryTarget']>,configuredRoot=process.env.ORBIT_REPOSITORY_ROOT):Promise<string>{
  if(!configuredRoot)throw new Error('A raiz de composição para checkouts de produto não está configurada.');
  const root=await realpath(resolve(configuredRoot)),expected=resolve(root,target.checkoutPath),checkout=await realpath(expected);
  if(checkout!==expected||relative(root,checkout).startsWith('..'))throw new Error('O checkout de produto não está no caminho físico autorizado.');
  const [topLevel,branch]=await Promise.all([
    execFileAsync('git',['-C',checkout,'rev-parse','--show-toplevel'],{timeout:5000,maxBuffer:16_384}),
    execFileAsync('git',['-C',checkout,'branch','--show-current'],{timeout:5000,maxBuffer:16_384}),
  ]);
  if(resolve(topLevel.stdout.trim())!==checkout||branch.stdout.trim()!==target.branch)throw new Error('O checkout de produto não está no branch DEV autorizado.');
  return checkout;
}
