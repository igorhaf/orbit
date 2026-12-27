import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium, type Page } from 'playwright';

type Selection = { model: string; effort: string };
type Submission = Partial<Selection> & { environmentId: string; prompt: string; execute: boolean; requestKey: string };

test('Sidebar uses Forge reconciliation options while keeping direct execution opt-in', { timeout: 20000 }, async t => {
  const bundle = await build({
    absWorkingDir: fileURLToPath(new URL('../../', import.meta.url)),
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client';
        import { CodexIdeSidebar } from './plugins/codex-ide/Sidebar';
        createRoot(document.getElementById('root')).render(<CodexIdeSidebar />);
      `,
      resolveDir: fileURLToPath(new URL('../../', import.meta.url)),
      loader: 'tsx',
    },
    tsconfig: 'tsconfig.json',
    bundle: true,
    jsx: 'automatic',
    outdir: 'sidebar-test',
    write: false,
    define: { 'process.env.NEXT_PUBLIC_API_URL': '"/api"', 'process.env': '{}' },
  });
  const script = bundle.outputFiles.find(file => file.path.endsWith('.js'))!.text;
  const css = bundle.outputFiles.find(file => file.path.endsWith('.css'))!.text;
  const browser = await chromium.launch({ executablePath: process.env.ORBIT_TEST_CHROME || '/usr/bin/google-chrome' });
  t.after(() => browser.close());

  const preferences = new Map<string, Selection>();
  const submissions: Submission[] = [];
  const dispatches: unknown[] = [];
  const unexpected: string[] = [];
  t.after(() => assert.deepEqual(unexpected, []));
  const models = [{ id: 'forge-fixture', label: 'Modelo do catálogo de teste', efforts: ['medium', 'high'], defaultEffort: 'medium', isDefault: true }];
  let respondingWithConflict = true;
  let runReads=0;
  const conflict = 'Modelo ou esforço indisponível. Atualize as opções do Forge e selecione outra combinação.';
  const origin = 'http://localhost';
  const openSidebar = async (actor: string) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    page.setDefaultTimeout(4000);
    page.on('pageerror', error => unexpected.push(error.message));
    await page.addInitScript(token => localStorage.setItem('orbit_token', token), actor);
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      if (url.origin !== origin) {
        unexpected.push(url.href);
        return route.abort();
      }
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' });
      if (path === '/favicon.ico') return route.fulfill({ status: 204 });
      if (path === '/socket.io/') return route.abort();
      if (request.headers().authorization !== `Bearer ${actor}`) {
        unexpected.push(`Unauthenticated ${path}`);
        return route.abort();
      }
      const environment = url.searchParams.get('environmentId');
      const key = `${actor}:${environment}`;
      if (path === '/api/plugins') return route.fulfill({ json: { plugins: [{ id: 'codex-ide', enabled: true },{id:'platform-operations',enabled:true}] } });
      if (path === '/api/auth/me') return route.fulfill({ json: { id: actor, permissions: ['codex.ide.read', 'codex.ide.write','environments.read','monitoring.read'] } });
      if (path === '/api/codex-ide/activity') return route.fulfill({ json: [] });
      if (path === '/api/codex-ide/catalog') return route.fulfill({ json: { environments: ['forge', 'workspace'].map(id => ({ id, name: id, boardId: id, boardTitle: id, planningAvailable: false })) } });
      if (path === '/api/codex-ide/reconciliations') return route.fulfill({ json: { reconciliations: environment === 'forge' ? [{
        id: 'no-change', requestKey: 'previous-run', prompt: 'Reconciliação pós-execução sem alterações.',
        executeRequested: false, status: 'completed', state: 'complete', impact: 'no-impact', boardId: 'forge', cards: [], runs: [],
      }] : [] } });
      if (path === '/api/codex-ide/reconciliation-models') {
        if (request.method() === 'PUT') {
          const selection = request.postDataJSON() as Partial<Selection>;
          assert.deepEqual(Object.keys(selection).sort(), selection.model ? ['effort', 'model'] : []);
          if (selection.model && selection.effort) preferences.set(key, { model: selection.model, effort: selection.effort });
          else preferences.delete(key);
          return route.fulfill({ json: { selection: preferences.get(key) ?? null } });
        }
        return route.fulfill({ json: { models, selection: preferences.get(key) ?? null } });
      }
      if (path === '/api/codex-ide/reconcile-cards') {
        const submission = request.postDataJSON() as Submission;
        submissions.push(submission);
        if (respondingWithConflict) return route.fulfill({ status: 409, json: { message: conflict } });
        return route.fulfill({ json: {
          reconciliationId: submission.execute ? 'direct-reconciliation' : 'reconciliation', reconciliationStatus: 'completed', summary: 'Cartão atualizado',
          environment: { id: submission.environmentId, name: submission.environmentId }, boardTitle: 'Quadro',
          cards: [{ id: 'card', title: 'Demanda de teste', state: 'changed', href: '/cards/card', reason: 'Atualizada', version: { from: 2, to: 3 }, facetVersion: {facet: 'development', from: 0, to: 1} }],
        } });
      }
      if (path === '/api/cards/card/facets') return route.fulfill({ json: { management: { revision: 1, content: {} }, development: { revision: 1, content: { objective: 'Executar tarefa', expected_result: 'Resultado confirmado', acceptance_criteria: ['Critério confirmado'] } } } });
      if (path === '/api/cards/card/execution') return route.fulfill({ json: { execution: { enabled: true } } });
      if (path === '/api/cards/card/runs') {
        dispatches.push(request.postDataJSON());
        return route.fulfill({ json: { id: 'run', status: 'queued' } });
      }
      if(path==='/api/architecture-observability'){
        assert.equal(url.searchParams.get('cardId'),'card');assert.equal(url.searchParams.get('runId'),'run');assert.equal(url.searchParams.get('hours'),'720');
        return route.fulfill({json:{status:'partial',cardId:'card',runId:'run',events:[{id:'event',product:'forge',component:'orchestrator',phase:'validation',status:'failed',card_id:'card',run_id:'run',observed_at:'2026-12-18T07:00:00Z'},{id:'other',product:'forge',component:'unrelated',phase:'other',status:'success',card_id:'other',run_id:'other',observed_at:'2026-12-18T07:00:00Z'}]}});
      }
      if (path === '/api/execution/runs/run') {
        if(++runReads===1)return route.fulfill({status:503,json:{message:'Gateway indisponível temporariamente'}});
        return route.fulfill({json:{status:'failed',stage:'validation',logs:[],input:{execution_decision:{schemaVersion:1,cardRevision:3,developmentFacet:{revision:1},principalAgent:{id:'agent-fixture',status:'selected',strategy:'manual'},executor:'codex',action:'develop',context:{manifestId:'manifest-fixture'},sources:[{availability:'available'}],model:{id:'forge-fixture',status:'selected_for_codex_cli'}}},output:{aiUsage:{status:'observed',observed:{total:1234,input:1000,output:234,cachedInput:0},budgetStatus:'within_limit'}}}});
      }
      unexpected.push(path);
      return route.abort();
    });
    await page.goto(origin);
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    await page.getByRole('button', { name: 'Abrir atividade de IA' }).click().catch(error => {
      assert.deepEqual(unexpected, []);
      throw error;
    });
    await page.getByRole('button', { name: 'Reconciliar demandas com Codex' }).click();
    return page;
  };
  const model = (page: Page) => page.getByRole('combobox', { name: 'Modelo', exact: true });
  const effort = (page: Page) => page.getByRole('combobox', { name: 'Esforço', exact: true });
  const direct = (page: Page) => page.getByRole('checkbox', { name: /executar a demanda no Forge/ });
  const page = await openSidebar('actor-a');
  await page.getByText('Execução concluída sem alterações nos arquivos.', { exact: true }).waitFor();
  assert.equal(await page.locator('.ci-card-balloons').count(), 0);
  await model(page).getByRole('option', { name: models[0].label }).waitFor({ state: 'attached' });
  assert.deepEqual(await model(page).locator('option').allTextContents(), ['Padrão do Forge', models[0].label]);

  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    for (const field of [model(page), effort(page)]) {
      const bounds = await field.boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= 740);
    }
  }

  assert.equal(await direct(page).isChecked(), false);
  await model(page).selectOption('forge-fixture');
  await effort(page).selectOption('high');
  assert.equal(await direct(page).isChecked(), false);
  const environment = page.getByRole('combobox', { name: 'Ambiente das demandas' });
  await environment.selectOption('workspace');
  await model(page).getByRole('option', { name: models[0].label }).waitFor({ state: 'attached' });
  assert.equal(await model(page).inputValue(), '');
  await environment.selectOption('forge');
  await page.waitForFunction(() => document.querySelector<HTMLSelectElement>('.ci-reconciliation-options select')?.value === 'forge-fixture');
  assert.equal(await effort(page).inputValue(), 'high');

  const otherActor = await openSidebar('actor-b');
  await model(otherActor).getByRole('option', { name: models[0].label }).waitFor({ state: 'attached' });
  assert.equal(await model(otherActor).inputValue(), '');
  await otherActor.close();

  const prompt = page.getByRole('textbox', { name: 'Contexto para reconciliar nas demandas' });
  const submit = page.getByRole('button', { name: 'Reconciliar demandas', exact: true });
  await prompt.fill('Atualize a agenda');
  await submit.click();
  await page.getByRole('alert').getByText(conflict).waitFor();
  assert.equal(await prompt.inputValue(), 'Atualize a agenda');
  assert.deepEqual(dispatches, []);

  await submit.click();
  await page.getByRole('alert').getByText(conflict).waitFor();
  assert.ok(submissions[0]?.requestKey);
  assert.deepEqual(submissions[1], submissions[0]);
  assert.deepEqual(
    [submissions[1].environmentId, submissions[1].model, submissions[1].effort, submissions[1].execute],
    ['forge', 'forge-fixture', 'high', false],
  );
  assert.deepEqual(dispatches, []);

  await effort(page).selectOption('medium');
  assert.equal(await direct(page).isChecked(), false);
  respondingWithConflict = false;
  await submit.click();
  await page.getByRole('link', { name: /Demanda de teste.*v2 → v3/ }).waitFor();
  assert.notEqual(submissions[2]?.requestKey, submissions[1].requestKey);
  assert.equal(submissions[2]?.prompt, submissions[1].prompt);
  assert.equal(submissions[2]?.effort, 'medium');
  assert.deepEqual(dispatches, []);

  await direct(page).check();
  await prompt.fill('Execute a mudança de agenda');
  await submit.click();
  await page.getByRole('button',{name:'Retomar acompanhamento'}).waitFor();
  assert.equal(await page.getByText('Falha na execução',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Retomar acompanhamento'}).click();
  await page.getByText('Falha na execução', { exact: true }).waitFor();
  await page.getByText('agent-fixture (manual)',{exact:true}).waitFor();
  await page.getByText(/Tokens observados: 1.234/).waitFor();
  assert.equal(await page.getByRole('link',{name:'Ver trajetória na observabilidade'}).getAttribute('href'),'/architecture?cardId=card&runId=run&view=execution');
  await page.getByText('Eventos da execução',{exact:true}).click();
  await page.getByText('Telemetria parcial',{exact:true}).waitFor();
  await page.getByText(/forge · orchestrator · validation · failed/).waitFor();
  assert.equal(await page.getByText(/unrelated/).count(),0);
  assert.equal(submissions[3]?.execute, true);
  assert.deepEqual([submissions[3]?.model, submissions[3]?.effort], ['forge-fixture', 'medium']);
  assert.deepEqual(dispatches, [{request_key:'codex-console:direct-reconciliation:card',expected_card_revision:3,expected_development_facet_revision:1}]);

  models[0].efforts = ['high'];
  await page.getByRole('button', { name: 'Atualizar opções' }).click();
  await page.getByText(/A preferência salva está indisponível/).waitFor();
  await prompt.fill('Preserve este pedido');
  assert.equal(await submit.isDisabled(), true);
  assert.equal(submissions.length, 4);
  await model(page).selectOption('');
  await effort(page).getByRole('option', { name: 'Padrão do Forge' }).waitFor({ state: 'attached' });
  assert.equal(preferences.has('actor-a:forge'), false);
  assert.equal(await prompt.inputValue(), 'Preserve este pedido');
  assert.deepEqual(unexpected, []);
});
