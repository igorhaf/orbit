import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {classifyRuntimeOwnership} from '../tools/orbit/architecture/runtime-ownership.mjs';

const root=resolve(import.meta.dirname,'..');
const read=path=>readFileSync(join(root,path),'utf8');
const config=JSON.parse(read('orbit.workspace.json'));
const {components}=JSON.parse(read('orbit.composition.json'));
const evidence='control/product-boundaries.test.mjs';
const reviewedPaths=new Set(config.runtimeOwnershipReviews
  .filter(r=>r.evidence.some(e=>e.path===evidence)).map(r=>r.path));

// Product worktrees exist on the supervisor. An isolated assembly contains
// just the four applications selected by its own orbit.workspace.json.
for(const stage of ['stable','dev','hom']){
  const apps=config.runtimes.map(runtime=>{
    const component=components.find(c=>c.runtime===runtime.id);
    const app=stage==='stable'?runtime.app:join(component[stage+'Checkout'],
      ['workspace','forge'].includes(component.id)?'':'app');
    return {...runtime,app,product:component.id};
  });
  if(stage!=='stable'&&!apps.some(r=>existsSync(join(root,r.app))))continue;
  const file=(product,path)=>read(join(apps.find(r=>r.product===product).app,path));
  const api=(id,path)=>file(id,'apps/api/src/'+path);
  const web=(id,path)=>file(id,'apps/web/'+path);

  test(stage+' distinguishes the execution host from the authenticated client',()=>{
    const transport='plugins/codex-ide/transport.ts';
    assert.match(api('forge',transport),/node:child_process/);
    assert.match(api('workspace',transport),/forgeGatewayRequest/);
    assert.doesNotMatch(api('workspace',transport),/child_process/);
    assert.match(api('workspace','architecture-observability.ts'),/callForgeCodex/);
    assert.match(api('forge','architecture-observability.ts'),/componentEvidence/);
    assert.match(api('forge','main.ts'),/forgeGatewayHandler/);
    assert.match(api('workspace','main.ts'),/CodexIdeController/);
    assert.match(api('example-b','main.ts'),/ExampleBClinicSchedulingController/);
    assert.match(api('fixture','main.ts'),/ExampleAMarketplaceCardsController/);
    for(const {product} of apps){
      for(const path of ['calendar/calendar.spec.ts','plugins/contract.spec.ts']){
        assert.equal(api(product,path).includes('trelloPluginDefinition'),['forge','fixture'].includes(product));
      }
    }
    assert.match(api('workspace','plugins/webhooks.spec.ts'),/subscription-inactive/);
  });

  test(stage+' binds each web application to its own API and product surface',()=>{
    for(const {product,apiPort} of apps){
      assert.ok(web(product,'next.config.ts').includes('127.0.0.1:'+apiPort));
    }
    assert.match(web('workspace','components/card-dialog.tsx'),/WorkspaceIdentity/);
    assert.match(web('workspace','plugins/workspaces/WorkspacesPage.tsx'),/ProjectEnvironment/);
    assert.match(web('workspace','plugins/codex-ide/Sidebar.tsx'),/ReconciliationExecutionTarget/);
    assert.match(web('fixture','components/board-list.tsx'),/TrelloListOption/);
    assert.match(web('fixture','components/card-dialog.tsx'),/ExampleACardPluginSlot/);
    assert.match(web('example-b','app/page.tsx'),/ExampleBOperationsOverview/);
    assert.match(web('example-b','app/board/[id]/page.tsx'),/ExampleBBoardDisabledPage/);
    assert.match(web('example-b','app/profile/page.tsx'),/ExampleBUnitsAdmin/);
  });

  test(stage+' matches the complete reviewed copy set and invalidates source drift',()=>{
    assert.ok(reviewedPaths.size>0);
    const entries=[...reviewedPaths].map(path=>({path,copies:apps.flatMap(({id,app})=>{
      if(!existsSync(join(root,app,path)))return [];
      return [{runtime:id,sha256:createHash('sha256').update(read(join(app,path))).digest('hex')}];
    })})).filter(e=>new Set(e.copies.map(c=>c.sha256)).size>1);
    const original=classifyRuntimeOwnership(root,config,entries);
    for(const {path,ownership} of original)assert.equal(ownership.status,'reviewed',path);
    for(const {copies} of entries)copies[0].sha256='0'.repeat(64);
    for(const {path,ownership} of classifyRuntimeOwnership(root,config,entries)){
      assert.equal(ownership.status,'pending',path);
    }
  });
}
