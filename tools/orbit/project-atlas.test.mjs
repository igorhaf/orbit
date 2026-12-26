import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {atlasPreview,atlasPath} from './atlas-workspace.mjs';
import {atlasReader,drilldown,difference} from './atlas-evidence.mjs';
import {currentSource,flowTypes} from './project-atlas.mjs';
import {digest} from './ucs-contract.mjs';

const {chromium}=createRequire(new URL('../../workspace/app/package.json',import.meta.url))('playwright');
const selectNode=(view,id)=>view.nodes.find(row=>row.id===id);
const count=(view,kind)=>view.nodes.filter(item=>item.kind===kind).length;

test('T31 · OPA, histórico, versões e destinos',{timeout:120000},async t=>{
  const host=await atlasPreview();
  t.after(host.close);
  const {reader,archive,start,finish,homolog,prod}=host.atlas;
  const before=start.id,after=finish.id;
  const {origin}=host;
  const route=origin+atlasPath;
  const revision=currentSource();
  const {input}=revision;
  const part=finish.nodes.find(node=>node.kind==='repository'&&node.files?.length);
  const card=finish.nodes.find(node=>node.kind==='card');
  const goal=selectNode(finish,card.parent);
  const run=selectNode(finish,card.children[0]);
  const delivery=finish.nodes.find(row=>row.kind==='delivery');
  const delta=reader.compare(before,after);
  const changed=delta.nodes.find(row=>row.id===card.id);

  await t.test('Preserva todos os níveis, mapas e relações da matriz original',()=>{
    const links=new Map(finish.edges.map(row=>[row.id,row]));
    for(const row of input.nodes){
      const item=selectNode(finish,row.id);
      assert.equal(item.label,row.label);
      assert.equal(item.parent,row.parent??'stage-dev');
      assert.ok(item.inputs.length&&item.outputs.length&&item.responsibility);
      if(item.observed.commit)assert.equal(item.observed.commit,revision.revisions.get(row.evidence).commit);
    }
    for(const edge of input.relations)assert.ok(links.get(edge.from+'>'+edge.to+'#flow').sources.includes(edge.id));
    for(const view of input.views)assert.deepEqual(finish.views.find(row=>row.id===view.id).paths,view.paths);
    assert.ok(Object.keys(flowTypes).every(kind=>finish.edges.some(edge=>edge.kind===kind)));
    console.log('Registro',input.nodes.length,input.relations.length,input.views.length,'Atlas',finish.nodes.length,finish.edges.length,finish.views.length);
  });
  await t.test('Consulta por descendentes, sigla, commit real, tag, produto, área e retorno à raiz',()=>{
    const detail=drilldown(finish,run.children[0]);
    assert.deepEqual(detail.path.slice(-4).map(row=>row.kind),['feature','card','execution','evidence']);
    assert.equal(detail.path[0].id,'ecosystem');
    assert.equal(drilldown(finish,'journey',{folded:['journey']}).hits.length,1);
    assert.ok(drilldown(finish,'ecosystem',{area:'journey_dev',search:'execucao'}).hits.some(row=>row.id===run.id));
    const hits=drilldown(finish,'ecosystem',{project:'workspace',repository:part.repository,branch:part.branch,
      commit:part.observed.commit,release:part.observed.tag}).hits;
    assert.deepEqual(hits.map(row=>row.id),[part.id]);
    assert.equal(drilldown(finish,'ecosystem',{search:'sem correspondência xy999'}).hits.length,0);
    assert.throws(()=>drilldown(finish,'desconhecido'));
    assert.throws(()=>drilldown(finish,goal.id,{area:'inexistente'}));
    assert.ok(drilldown(finish,run.id,{relation:'data'}).edges.every(row=>row.kind==='data'));
  });
  await t.test('Prova do Card, EVR e delta do repositório pertencem à composição local',async()=>{
    const record=await reader.read({snapshot:after,id:card.id,kind:'revision'});
    assert.ok(record.history.length);
    assert.equal(record.reference,card.contract);
    assert.ok(selectNode(finish,run.children[0]).reference);
    assert.ok(finish.edges.some(edge=>edge.from===run.id&&edge.to==='evr'));
    assert.equal(count(finish,'card'),4);
    assert.equal(count(finish,'execution'),4);
    assert.equal(count(start,'execution'),0);
    assert.equal(part.deltas.length,part.files.length);
    assert.ok(part.deltas.every(row=>row.from!==row.to&&row.path.startsWith('lab/')));
    assert.match(part.observed.commit,/^[0-9a-f]{40}$/);
    assert.ok(part.observed.tag&&part.observed.commit!==part.expected.commit);
    assert.ok(finish.nodes.some(row=>row.observation?.lab&&row.fitness?.operationalAuthority===false));
    assert.ok(finish.nodes.some(row=>row.kind==='reference'));
    assert.ok(finish.nodes.filter(row=>row.lab).every(row=>!row.installed.commit));
  });
  await t.test('Compara nós, vínculos, revisões e arquivos em fontes Git fixadas',()=>{
    assert.ok(delta.nodes.some(row=>row.id===part.id));
    assert.ok(changed.cards.includes(card.card));
    assert.ok(delta.edges.some(row=>row.op==='added'));
    assert.ok(reader.compare(after,before).edges.some(row=>row.op==='removed'));
    assert.equal(reader.compare(after,after).nodes.length,0);
    assert.notEqual(archive.source.commit,finish.source.commit);
    assert.equal(reader.ledger().length,5);
    const other=structuredClone(finish);
    const item=selectNode(other,part.id);
    item.contract=digest('changed-input');
    item.observed.commit='a'.repeat(40);
    item.signature='changed';
    const result=difference(finish,other);
    assert.ok(result.nodes[0].reasons.includes('contract'));
    assert.ok(result.nodes[0].reasons.includes('version'));
    assert.throws(()=>difference(finish,{...other,key:digest('other')}));
  });
  await t.test('Ambientes da mesma composição Git separam topologia, operação e instalação',async()=>{
    assert.equal(homolog.source.commit,prod.source.commit);
    assert.equal(homolog.source.registry,finish.source.registry);
    for(const snapshot of [homolog,prod]){
      assert.equal(count(snapshot,'delivery'),6);
      assert.equal(count(snapshot,'card'),0);
      assert.ok(snapshot.nodes.every(row=>row.installed.commit===null));
      assert.ok(snapshot.nodes.filter(row=>row.kind==='delivery').every(row=>row.observed.commit===null));
    }
    assert.equal(selectNode(finish,'atlas').observed.commit,revision.revisions.get('tools/orbit/project-atlas.mjs')?.commit??null);
    assert.throws(()=>{finish.nodes[0].observed.commit=revision.commit},TypeError);
    assert.throws(()=>reader.get(digest('unknown')));
    await assert.rejects(reader.read({snapshot:prod.id,id:run.id,kind:'evidence'}));
    await assert.rejects(reader.read({snapshot:after,id:run.id,kind:'secret'}));
    assert.throws(()=>currentSource('main'));
  });

  await t.test('Recibo ativo depende do ambiente, da autorização, do tempo e da origem',async()=>{
    const actor='reviewer';
    const scope={project:'workspace',board:'one',acl:digest('scope')};
    const target={id:delivery.deploymentScope,component:delivery.id.slice('deployment-'.length),repository:delivery.repository,
      stage:'dev',branch:delivery.branch,policy:'test',desired:revision.commit};
    const at=Date.now(),observedAt=new Date(at-2400).toISOString();
    const release={target:target.id,stage:'dev',active:true,commit:archive.source.commit,manifest:digest('deployment'),
      tag:'v1.2.3',version:'1.2.3'};
    const event={stage:'dev',node:delivery.id,target:target.id,repository:target.repository,observedAt,
      source:revision.commit,status:'operational',proof:digest('reading'),calls:0,usageType:'measured',release};
    let access=true,clock=at,verified=true;
    const store=atlasReader({scope,actor,clock:()=>clock,targets:[target],verify:()=>verified,permitted:()=>access,
      allow:({operation})=>access&&operation!=='linked-demand',readBinding:async()=>{access=false;return 'hidden'}});
    const capture=(events=[event])=>store.store({revision,stage:'dev',runtime:events});
    const snapshot=await capture(),row=selectNode(snapshot,delivery.id);
    assert.equal(row.runtime,'operacional');
    assert.equal(row.monitor.calls,0);
    assert.equal(row.divergence,'divergente');
    assert.equal(row.installed.commit,archive.source.commit);
    assert.equal(row.installed.release,release.manifest);
    assert.equal(row.observed.commit,revision.commit);
    const stale=selectNode(await capture([{...event,observedAt:new Date(at-86400000).toISOString()}]),delivery.id);
    assert.equal(stale.runtime,'desconhecido');
    assert.equal(stale.installed.commit,null);
    assert.equal(stale.monitor.fresh,false);
    await assert.rejects(capture([{...event,release:{...release,stage:'prod'}}]),/invalid-deployment/);
    await assert.rejects(capture([{...event,observedAt:new Date(at+1).toISOString()}]));
    await assert.rejects(capture([{...event,repository:'other'}]));
    verified=false;
    await assert.rejects(capture(),/invalid-binding/);
    await assert.rejects(store.store({revision,stage:'dev',demand:{goal:'another'}}));
    assert.equal(store.ledger().length,2);
    await assert.rejects(store.read({snapshot:snapshot.id,id:delivery.id,kind:'file'}));
    assert.equal(store.ledger().length,0);
    assert.throws(()=>store.get(snapshot.id));
    assert.throws(()=>store.compare(snapshot.id,snapshot.id));
  });
  await t.test('Navegação autenticada, busca, recorte, zoom, versões, comparação e 360px',async t=>{
    assert.equal((await fetch(route)).status,403);
    const browser=await chromium.launch({headless:true,args:['--disable-background-networking','--disable-dev-shm-usage',
      '--disable-extensions','--renderer-process-limit=1','--disable-gpu']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width:1170,height:826}});
    page.setDefaultTimeout(5600);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.name));
    await page.route('**/*',req=>{
      if(new URL(req.request().url()).origin===origin)return req.continue();
      errors.push('external');return req.abort();
    });
    const input=name=>page.locator('input[name="'+name+'"]');
    const button=name=>page.locator('button[name="'+name+'"]').first();
    const choose=(name,id)=>page.locator('select[name="'+name+'"]').selectOption(id);
    const html=()=>page.locator('body').innerText();
    async function submit(button){
      const next=page.waitForResponse(res=>res.request().isNavigationRequest());
      await button.click();
      const result=await next;
      await page.waitForLoadState('domcontentloaded');
      assert.equal(result.status(),200);
    }
    await page.goto(origin+'/workspace');
    await input('code').fill(host.access);
    await page.getByRole('button',{name:'Entrar'}).click();
    await page.locator('a[href="'+atlasPath+'"]').click();
    await page.waitForURL(route);
    await choose('area','trace');
    await submit(button('apply'));
    assert.ok(await page.locator('svg .box').count()>4);
    await submit(page.locator('button[name="zoom"]').last());
    assert.match(await html(),/120%/);
    await submit(page.locator('svg button[value="journey"]').first());
    assert.equal(await input('selected').inputValue(),'journey');
    await submit(button('toggle'));
    assert.match(await html(),/Expandir/);
    await submit(button('toggle'));
    await submit(page.locator('button[value="'+goal.id+'"]').first());
    await submit(page.locator('button[value="'+card.id+'"]').first());
    await submit(button('detail'));
    assert.match(await html(),new RegExp(card.contract));
    await submit(page.locator('button[value="ecosystem"]').first());
    await choose('against',before);
    await choose('release',part.observed.tag);
    await submit(button('apply'));
    assert.match(await html(),/Comparação histórica/);
    await submit(page.locator('.cards button[value="'+part.id+'"]'));
    assert.match(await html(),new RegExp(part.observed.commit));
    assert.match(await html(),/Arquivos e diferenças/);
    await choose('snapshot',prod.id);
    await choose('against','');
    await submit(button('apply'));
    assert.doesNotMatch(await html(),new RegExp(part.observed.tag));
    await page.setViewportSize({width:360,height:754});
    await choose('area','trace');
    await submit(button('apply'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
  });
});
