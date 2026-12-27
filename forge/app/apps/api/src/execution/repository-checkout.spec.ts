import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import test from 'node:test';
import {verifiedRepositoryCheckout} from './repository-checkout';

const execFileAsync=promisify(execFile);
const target={componentId:'workspace' as const,projectEnvironmentId:'orbit',checkoutPath:'products/workspace',stage:'dev' as const,branch:'workspace-dev'};

test('checkout do produto exige raiz Git física e branch configurado',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-product-checkout-'));
  try{
    const checkout=join(root,target.checkoutPath);await mkdir(checkout,{recursive:true});
    await execFileAsync('git',['-C',checkout,'init','--initial-branch=workspace-dev'],{timeout:5000});
    assert.equal(await verifiedRepositoryCheckout(target,root),checkout);
    await assert.rejects(verifiedRepositoryCheckout({...target,branch:'workspace-hom'},root),/branch DEV autorizado/);
    await assert.rejects(verifiedRepositoryCheckout(target,join(root,'missing')),/ENOENT/);
  }finally{await rm(root,{recursive:true,force:true})}
});
