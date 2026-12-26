import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {portalPreview,portalPath} from './portal-workspace.mjs';
import {digest} from './ucs-contract.mjs';

const {chromium}=createRequire(new URL('../../workspace/app/package.json',import.meta.url))('playwright');
const readJson=payload=>JSON.parse(payload.download);
const withAnnotation=(doc,version,expected,body)=>({id:doc.id,version,base:doc.signature,expected,body});

test('T32 · Portal, OKE e registro de arquitetura sem IA remota',{timeout:150000},async t=>{
  const demo=await portalPreview();
  t.after(demo.close);
  const {portal,finish,checkpoint,archive,prod,homolog,prior,offline,event}=demo.portal;
  const reviewer=demo.lab.state;
  const article='oke-guide';
  const current=await portal.book(finish);
  await t.test('Reusa seções e altera unicamente o conjunto invalidado pelos vínculos OKE',async()=>{
    assert.deepEqual(event.affected.map(row=>row.subject),['checkout','guard','map','guide']);
    assert.equal(current.built,4);
    assert.ok(current.updatedSections>0&&current.updatedSections<12);
    assert.equal(current.records.size,prior.records.size);
    const comparison=await portal.compare(checkpoint,finish,article);
    assert.equal(comparison.delta.length,4);
    assert.deepEqual(comparison.comparisons.filter(block=>block.changed).map(({before,after})=>[before,after]),
      [['minimum = 2','minimum = 5']]);
    assert.equal((await portal.book(finish)).built,0);
    for(const [,doc] of current.records){
      const previous=prior.records.get(doc.id);
      assert.equal(doc.signature!==previous.signature,comparison.delta.some(change=>change.id===doc.id));
      assert.ok(doc.sections.every(block=>block.id===digest(['orbita-knowledge-portal/1',{title:block.title,body:block.body}])));
      assert.ok(doc.links.every(link=>current.records.has(link)));
    }
    assert.equal((await portal.read(checkpoint,article)).document.status,'desatualizado');
    t.diagnostic(JSON.stringify({pages:current.menu.length,built:current.built,updated:current.updatedSections,
      reused:current.menu.length-current.built,linked:event.affected.length}));
  });
  await t.test('Árvore de projeto, fontes de políticas, critérios, versão do ambiente e tags',async()=>{
    const list=current.menu;
    assert.ok(list.length>900);
    assert.equal(list.filter(row=>row.id.startsWith('guide-')).length,5);
    assert.ok(current.search({q:'rollback'}).some(row=>row.id==='guide-delivery'));
    assert.match(current.records.get('guide-delivery').source.blob,/^[a-f0-9]{40}$/);
    assert.doesNotMatch(JSON.stringify(current.records.get('guide-storage')),/private-marker|postgres:\/\//);
    assert.equal((await portal.read(prod,'guide-delivery')).notes.length,0);
    assert.equal(list.filter(row=>row.id.startsWith('agent-')&&row.domain==='Agentes e políticas').length,8);
    assert.ok(list.filter(row=>row.layer==='card').length===4);
    assert.ok(list.some(row=>row.layer==='execution'));
    assert.ok(list.some(row=>row.layer==='evidence'));
    assert.ok(list.some(row=>row.layer==='delivery'));
    const agents=list.filter(row=>row.id.startsWith('agent-'));
    assert.ok(agents.some(item=>current.records.get(item.id).sections.some(row=>row.title==='Ferramentas autorizadas')));
    assert.ok(current.search({q:'guia confirmacao',project:offline.scope.projectId,domain:'Negócio',tag:'guide'}).some(row=>row.id===article));
    const release=list.find(row=>row.versions.tag&&row.versions.commit);
    assert.ok(current.search({release:release.versions.tag}).some(row=>row.id===release.id));
    assert.ok(current.search({release:release.versions.commit}).some(row=>row.id===release.id));
    assert.ok(current.search({project:'other-project-denied'}).length===0);
    assert.deepEqual(portal.history().map(row=>row.id).slice(0,3),[archive,homolog,prod]);
    const historical=await portal.book(archive);
    assert.notEqual(historical.source.git,current.source.git);
    assert.ok(historical.menu.every(row=>row.layer!=='card'));
    await assert.rejects(portal.read(prod,article),/missing-document/);
    await assert.rejects(portal.read(finish,'../../access.json'));
  });
  await t.test('Versões editoriais imutáveis e sem dupla gravação em concorrência',async()=>{
    const note=current.records.get('guide-delivery');
    const update=body=>portal.annotate(withAnnotation(note,finish,0,body));
    const pair=await Promise.allSettled([update('Primeiro parecer'),update('Parecer concorrente')]);
    assert.equal(pair.filter(row=>row.status==='fulfilled').length,1);
    assert.equal(pair.find(row=>row.status==='rejected').reason.message,'stale-annotation');
    const saved=await portal.annotate(withAnnotation(note,finish,1,'Revisão do parecer'));
    assert.equal(saved.notes.length,2);
    assert.equal(saved.notes[1].author,offline.host.actorId);
    assert.equal(saved.document.signature,note.signature);
    assert.equal((await portal.read(prod,note.id)).notes.length,0);
    await assert.rejects(portal.annotate(withAnnotation(note,checkpoint,2,'trocar histórico')),/outdated-document/);
    assert.equal((await portal.read(checkpoint,note.id)).notes[0].body,saved.notes[0].body);
    await assert.rejects(portal.annotate({...withAnnotation(note,finish,2,'publicar'),base:digest('outro')}));
    await assert.rejects(portal.annotate(withAnnotation(note,finish,2,' ')));
  });
  await t.test('Exporta com vínculos verificáveis e reautoriza cada edição, lado e operação',async()=>{
    const result=readJson(await portal.exportPage(finish,article,'json'));
    const {checksum,...body}=result;
    assert.equal(checksum,digest(body));
    assert.ok(body.references.some(link=>link.id==='oke-map'));
    assert.equal(body.document.signature,current.records.get(article).signature);
    assert.ok(body.document.source.approval);
    const markdown=await portal.exportPage(finish,article,'md');
    assert.ok(markdown.download.includes(body.document.signature));
    assert.doesNotMatch(markdown.download,/private-marker|worktree|private-note|preparer|fixture-session/);
    await assert.rejects(portal.exportPage(finish,article,'html'));
    reviewer.writable=false;
    await assert.rejects(portal.exportPage(finish,article,'md'),/portal-forbidden/);
    await assert.rejects(portal.annotate(withAnnotation(body.document,finish,0,'sem permissão')));
    assert.equal((await portal.read(finish,article)).document.signature,body.document.signature);
    reviewer.writable=true;
    offline.state.access=false;
    assert.throws(()=>current.search({q:'confirmação'}),/portal-forbidden/);
    await assert.rejects(portal.compare(checkpoint,finish,article));
    await assert.rejects(portal.exportPage(finish,article,'json'));
    assert.throws(()=>portal.history());
    offline.state.access=true;
    offline.state.revoke.add(body.document.source.approval);
    await assert.rejects(portal.read(finish,article));
    offline.state.revoke.clear();
  });
  await t.test('Workspace por teclado, comparação, autoria, JSON, download e consulta a 360 px',async t=>{
    const {origin}=demo;
    const url=origin+portalPath;
    assert.equal((await fetch(url)).status,403);
    assert.equal((await fetch(url,{method:'POST',body:new URLSearchParams({download:'json'})})).status,403);
    const browser=await chromium.launch({headless:true,args:['--disable-background-networking','--disable-dev-shm-usage',
      '--disable-extensions','--renderer-process-limit=1','--disable-gpu']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width:1170,height:830}});
    page.setDefaultTimeout(9600);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.name));
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===origin)return route.continue();
      errors.push('external');return route.abort();
    });
    const body=()=>page.locator('body').innerText();
    const input=name=>page.locator('input[name="'+name+'"]');
    const button=name=>page.locator('button[name="'+name+'"]').first();
    const choose=(name,id)=>page.locator('select[name="'+name+'"]').selectOption(id);
    async function submit(locator){
      const next=page.waitForResponse(res=>res.request().isNavigationRequest());
      await locator.click();
      const result=await next;
      await page.waitForLoadState('domcontentloaded');
      assert.equal(result.status(),200);
    }
    await page.goto(origin+'/workspace');
    await input('code').fill(demo.access);
    await page.getByRole('button',{name:'Entrar'}).click();
    await page.locator('a[href="'+portalPath+'"]').press('Enter');
    await page.waitForURL(url);
    await page.locator('article h2').waitFor();
    assert.match(await body(),/minimum = 5/);
    assert.deepEqual(await page.locator('select').evaluateAll(nodes=>nodes.map(row=>row.name)),
      ['edition','compare','project','domain','layer','tag','status','release']);
    await input('q').fill('guia confirmacao');
    await choose('compare',checkpoint);
    await submit(button('apply'));
    assert.match(await body(),/4 documentos|Documentos alterados · 4/);
    assert.equal(await page.locator('.pair del').first().innerText(),'minimum = 2');
    assert.equal(await page.locator('.pair ins').first().innerText(),'minimum = 5');
    await submit(page.locator('article button[value="oke-map"]'));
    assert.equal(await input('selected').inputValue(),'oke-map');
    await page.locator('textarea').fill('<b>Revisar a origem do mínimo</b>');
    await submit(button('save'));
    assert.equal(await page.locator('.note b').count(),0);
    assert.match(await body(),/Revisar a origem do mínimo/);
    await page.getByText('Ver artefato JSON',{exact:true}).click();
    assert.match(await body(),/approval/);
    const saved=page.waitForEvent('download');
    await page.locator('[name="download"][value="json"]').click();
    const file=await saved;
    assert.equal(file.suggestedFilename(),'orbita.json');
    assert.equal(await file.failure(),null);
    await file.delete();
    await choose('edition',checkpoint);
    await choose('compare','');
    await submit(button('apply'));
    assert.equal(await page.locator('textarea').count(),0);
    assert.match(await body(),/desatualizado/);
    await page.setViewportSize({width:360,height:760});
    await input('q').fill('documento desconhecido abc888');
    await submit(button('apply'));
    assert.match(await body(),/Nenhum documento/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
  });
});
