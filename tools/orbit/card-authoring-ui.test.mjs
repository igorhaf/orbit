import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import test from 'node:test';
import {libraryPath} from './agent-library-workspace.mjs';
import {cardPath,cardPreview} from './card-workspace.mjs';

const {chromium}=createRequire(new URL('../../workspace/app/package.json',import.meta.url))('playwright');

test('U04 U05 U06 U12 N20 · WCX, aprovação e validações da mesma revisão no Forge DEV',{timeout:90000},async t=>{
  const host=await cardPreview({team:true});
  t.after(host.close);
  const {origin,lab,cardHost:{service}}=host;
  const browser=await chromium.launch({headless:true,args:['--disable-background-networking','--disable-dev-shm-usage',
    '--disable-extensions','--renderer-process-limit=1','--disable-gpu']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1100,height:814}});
  page.setDefaultTimeout(6000);
  const issues=[];
  await page.route('**/*',route=>{
    if(new URL(route.request().url()).origin===origin)return route.continue();
    issues.push('external-request');
    return route.abort();
  });
  page.on('pageerror',error=>issues.push(error.name));
  const capture=async name=>{
    const dir=process.env.ORBIT_TEST_CAPTURE_DIR;
    if(dir)await page.screenshot({path:join(dir,name+'.png'),fullPage:true});
  };
  const submit=async (button,status=200)=>{
    const response=page.waitForResponse(res=>res.request().isNavigationRequest());
    await button.click();
    assert.equal((await response).status(),status);
    await page.waitForLoadState('domcontentloaded');
  };
  const action=value=>page.locator('button[value="'+value+'"]');
  const perspective=name=>page.getByRole('navigation',{name:'Perspectivas do Card'}).getByRole('button',{name,exact:true});
  const id=lab.ids.C;
  const read=()=>service.read(id);
  await service.edit(id,(await read()).stamp,'base',{description:[
    'Problema: o formulário não indica o campo inválido.',
    'Objetivo: Corrigir o foco do cadastro',
    'Resultado esperado: A primeira pendência recebe foco',
    'Regra: Preservar os dados preenchidos',
    'Escopo: Somente a confirmação'
  ].join('\n')});
  await page.goto(origin+'/workspace');
  await page.locator('[name="code"]').fill(host.access);
  await submit(page.getByRole('button',{name:'Entrar'}),303);
  await page.goto(origin+libraryPath);
  await page.locator('input[name="tag"]').fill('acessibilidade');
  await submit(action('browse'));
  const count=await page.locator('article').count();
  assert.ok(count>0&&count<8);
  await submit(action('automatic'));
  await page.locator('input[name="confirm"]').check();
  await submit(action('confirm'));
  await page.goto(origin+cardPath);
  await submit(page.locator('form:has(input[name="id"][value="'+id+'"]) button.thumbnail'));
  await submit(perspective('Negócio'));
  const request=async kind=>{
    await page.locator('.authors summary').click();
    await submit(page.locator('form:has(input[name="kind"][value="'+kind+'"]) button[name="request"]'));
    const fields=page.locator('input[name^="include."]');
    assert.ok(await fields.count()>0);
    for(const field of await fields.all())await field.check();
    await page.locator('input[name="confirm"]').check();
    await submit(action('accept-patch'));
    await page.getByText(/Campos aprovados salvos/).first().waitFor();
  };
  await request('structure');
  await request('criteria');
  await page.locator('.authors summary').click();
  await page.locator('.authors input[name="confirm"]').check();
  await submit(action('business-contract'));
  assert.equal((await read()).businessSigned,true);
  await submit(perspective('Desenvolvimento'));
  for(const kind of ['specification','scenarios','gaps','design'])await request(kind);
  await submit(action('review'));
  const approved=await read();
  assert.equal(approved.refinement.ready,true);
  assert.equal(approved.audit.authorship.length,6);
  assert.equal(lab.state.sent.length,0);
  await capture('G33_WCX');
  // The fixture coordinates the stale dependency before handing off to its local runner.
  await assert.rejects(lab.approve(),/card-not-ready/);
  await lab.pool.query('UPDATE card_dependencies SET captured_revision=$2 WHERE depends_on_card_id=$1',[id,approved.revision]);
  const run=await lab.next(await lab.approve());
  const execution=run.runs[id];
  assert.equal(execution.state,'verified');
  assert.equal(lab.state.sent.length,1);
  const card=await read();
  assert.equal(card.audit.attempts.length,1);
  const [attempt]=card.audit.attempts;
  assert.equal(attempt.revision,approved.revision);
  assert.equal(attempt.contextHash,execution.contextHash);
  assert.deepEqual(new Set(attempt.validations.map(row=>row.kind)),new Set(['implementation','functional','compatibility']));
  await submit(perspective('Execução'));
  const text=await page.locator('.wcx').innerText();
  assert.ok(text.includes(attempt.executionId));
  for(const row of attempt.validations){
    assert.equal(row.result,'pass');
    assert.ok(text.includes([row.criterion,row.kind,row.result].join(' · ')));
  }
  await capture('G33_VALIDACAO');
  await submit(perspective('Histórico'));
  assert.ok((await page.locator('.wcx').innerText()).includes(attempt.contextHash));
  assert.equal(service.authors.summary().externalCalls,0);
  assert.deepEqual(issues,[]);
  t.diagnostic(JSON.stringify({revision:approved.revision,execution:attempt.executionId,context:attempt.contextHash,
    validations:attempt.validations,authorship:approved.audit.authorship.length,externalCalls:0}));
});
