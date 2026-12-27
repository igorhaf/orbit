import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,rm,writeFile,symlink,rename} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {verifiedRepositoryCheckout} from './repository-checkout';

const target={componentId:'workspace',projectEnvironmentId:'orbit',checkoutPath:'products/dev/workspace',stage:'dev' as const,branch:'workspace-dev'};
test('Forge prende o despacho ao projeto, ambiente, diretório Git e branch DEV',async()=>{
  const temp=await mkdtemp(join(tmpdir(),'orbit-product-checkout-'));
  try{
    const root=join(temp,'orbit'),checkout=join(root,target.checkoutPath),bare=join(temp,'orbit-repositories/workspace.git');
    const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8',timeout:5000,stdio:'pipe'}).trim();
    await mkdir(join(root,'products/dev'),{recursive:true});
    const component={id:'workspace',repository:'workspace',projectEnvironmentId:'orbit',devCheckout:target.checkoutPath,branches:{prod:'workspace',hom:'workspace-hom',dev:'workspace-dev'}};
    await writeFile(join(root,'orbit.composition.json'),JSON.stringify({schemaVersion:1,dispatch:{executor:'forge',targetStage:'dev'},components:[component]}));
    git('init','--bare','--initial-branch=workspace-dev',bare);
    git('-C',bare,'worktree','add','--orphan','-b',target.branch,checkout);
    git('-C',checkout,'-c','user.name=Orbit','-c','user.email=test@example.test','commit','--allow-empty','-m','fixture');
    assert.equal(await verifiedRepositoryCheckout(target,checkout,root),git('-C',checkout,'rev-parse','HEAD'));
    await assert.rejects(verifiedRepositoryCheckout({...target,projectEnvironmentId:'orbit-dev'},checkout,root),/composição/);
    await assert.rejects(verifiedRepositoryCheckout(target,root,root),/autorizada/);
    await assert.rejects(verifiedRepositoryCheckout({...target,branch:'workspace'},checkout,root),/inválido/);
    git('-C',checkout,'switch','-c','workspace-hom');
    await assert.rejects(verifiedRepositoryCheckout(target,checkout,root),/branch DEV/);
    await rename(checkout,checkout+'-other');
    await symlink(checkout+'-other',checkout);
    await assert.rejects(verifiedRepositoryCheckout(target,checkout,root),/autorizada/);
  }finally{await rm(temp,{recursive:true,force:true})}
});
