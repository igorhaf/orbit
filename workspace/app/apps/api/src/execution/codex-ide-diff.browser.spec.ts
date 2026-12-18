import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import jwt from 'jsonwebtoken';
import {Db} from '../db';

// Credentials must be supplied to this process by the isolated Workspace test environment.
test('Codex run evidence and logs remain accessible together', {timeout: 90000}, async()=>{
  const api=(process.env.API_ORIGIN || 'http://127.0.0.1:4000').replace(/\/$/,''), web=(process.env.WEB_ORIGIN || 'http://127.0.0.1:3000').replace(/\/$/,'');
  for(const origin of [api,web]) {const url=new URL(origin);assert.ok(['http:','https:'].includes(url.protocol) && ['localhost','127.0.0.1','[::1]'].includes(url.hostname) && !url.username && !url.password && url.pathname==='/' && !url.search && !url.hash,'Browser fixture requires loopback HTTP origins');}
  assert.ok(process.env.DATABASE_URL && process.env.JWT_SECRET,'Workspace DATABASE_URL and JWT_SECRET must be injected into the test process');
  const database=new URL(process.env.DATABASE_URL);
  assert.ok(['postgres:','postgresql:'].includes(database.protocol) && ['localhost','127.0.0.1','[::1]'].includes(database.hostname),'Browser fixture requires a loopback Workspace database');
  const db=new Db();
  let root:{id:string;email:string;session_version:number}|null;
  try {root=await db.one('SELECT id,email,session_version FROM users WHERE is_root=true AND disabled=false ORDER BY created_at,id LIMIT 1');}
  finally {await db.onModuleDestroy();}
  assert.ok(root,'Workspace requires an active ROOT');
  const token=jwt.sign({sub:root.id,email:root.email,version:root.session_version},process.env.JWT_SECRET,{expiresIn:'10m'});
  const me=await fetch(`${api}/auth/me`,{headers:{authorization:`Bearer ${token}`}});
  assert.equal(me.status,200,'Authenticated Workspace endpoint must accept the test session');
  const user=await me.json() as {is_root?:boolean};
  assert.equal(user.is_root,true,'The browser fixture requires ROOT');
  const session={token,user};
  const browser=await chromium.launch({headless:true});
  try {
    const context=await browser.newContext({viewport:{width:1280,height:900}});
    await context.addInitScript(({token,user})=>{localStorage.setItem('orbit_token',token);localStorage.setItem('orbit_user',JSON.stringify(user));},session);
    const page=await context.newPage(), errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    let run=0, postRuns=0, getRuns=0;
    const postResults=new Map<string,unknown>();
    const history:Array<Record<string,unknown>>=[];
    await page.route('**/api/**',async(route)=>{
      const request=route.request(), path=new URL(request.url()).pathname.replace(/^\/api/,'');
      const json=(body:unknown)=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
      if(path==='/codex-ide/catalog') return json({environments:[{id:'test-env',name:'Teste',boardId:'board',boardTitle:'Quadro',planningAvailable:false}]});
      if(path==='/codex-ide/reconciliations') return json({reconciliations:history});
      if(path==='/codex-ide/reconcile-cards') {const id=`reconciliation-${history.length+1}`;const result={id,reconciliationId:id,requestKey:`request-${history.length+1}`,prompt:'Demanda de teste',executeRequested:true,status:'completed',environment:{id:'test-env',name:'Teste'},boardId:'board',boardTitle:'Quadro',summary:'Demanda reconciliada',truncated:false,reconciliationStatus:'completed',cards:[{id:'card',title:'Card de teste',state:'changed',reason:'Teste',href:'#',version:{from:1,to:1},facetVersion:{facet:'development',from:0,to:1}}],runs:[]};history.push(result);return json(result);}
      if(path==='/cards/card/facets') return json({management:{revision:1,content:{}},development:{revision:1,content:{objective:'Executar tarefa',expected_result:'Resultado confirmado',acceptance_criteria:['Critério confirmado']}}});
      if(path==='/cards/card/execution') return json({execution:{enabled:true}});
      if(path==='/cards/card/runs' && request.method()==='POST') {const id=`run-${++run}`;history[history.length-1]!.runs=[{runId:id,cardId:'card',status:run===3?'failed':'success',stage:'done'}];return json({id,status:'queued'});}
      if(path.startsWith('/codex-ide/reconcile-run/') && request.method()==='GET') {getRuns++;const id=path.split('/').pop()!;return postResults.has(id)?json(postResults.get(id)):route.fulfill({status:404,contentType:'application/json',body:'{}'});}
      if(path==='/codex-ide/reconcile-run' && request.method()==='POST') {postRuns++;const {runId}=request.postDataJSON() as {runId:string};const result={state:'complete',cards:[{id:'after',title:`Card pós-run ${runId}`,state:'changed',reason:'Atualizado',href:'#after',version:{from:1,to:2},excerpt:{before:'Antes do run',after:'Depois do run'}}]};postResults.set(runId,result);return json(result);}
      if(path.startsWith('/execution/runs/run-')) {
        const runNumber=Number(path.match(/run-(\d+)/)?.[1]);
        const evidence=runNumber===1?{version:1,status:'available',truncated:true,files:[{path:'src/example.ts',status:'modified',before:{sha256:'before-hash'},after:{sha256:'after-hash'},content_status:'available',content:{before:'antes [REDACTED]',after:'depois [REDACTED]',redacted:true}},{path:'large.txt',status:'new',before:null,after:{sha256:'large-hash'},content_status:'truncated'}]}:runNumber===2?{version:1,status:'unavailable',reason:'capture_failed'}:null;
        return json({status:runNumber===3?'failed':'success',stage:'done',logs:[{stage:'forge',message:`log de teste ${runNumber}`}],output:evidence?{fileScopeEvidence:evidence}:null});
      }
      return route.continue();
    });
    await page.goto(`${web}/`);
    await page.getByRole('button',{name:'Abrir atividade de IA'}).click();
    await page.getByRole('button',{name:'Reconciliar demandas com Codex'}).click();
    await page.getByLabel('Atualizar cartões e executar a demanda no Forge').check();
    const submit=async()=>{await page.getByLabel('Contexto para reconciliar nas demandas').fill('Demanda de teste');await page.getByRole('button',{name:'Reconciliar demandas',exact:true}).click();};
    await submit();
    const review=page.getByRole('button',{name:'Revisar diff'});
    await review.waitFor();
    const postRun=page.getByLabel('Reconciliação pós-run').filter({hasText:'Card pós-run run-1'});
    await postRun.waitFor();
    assert.match(await postRun.innerText(),/v1 → v2/);
    assert.match(await postRun.innerText(),/Antes do run/);
    assert.equal(await page.locator('.ci-console-execution').first().evaluate(element=>{const root=element as unknown as {querySelector:(selector:string)=>{compareDocumentPosition:(other:unknown)=>number}|null};const log=root.querySelector('.ci-console-run-log'),balloons=root.querySelector('[aria-label="Reconciliação pós-run"]');return Boolean(log&&balloons&&(log.compareDocumentPosition(balloons)&4));}),true);

    assert.match(await page.locator('.ci-console-run-log').first().innerText(),/log de teste 1/);
    await review.focus(); await page.keyboard.press('Enter');
    const dialog=page.getByRole('dialog',{name:'Revisar diff da execução'});
    await dialog.waitFor();
    assert.match(await dialog.innerText(),/checkout compartilhado/);
    assert.match(await dialog.innerText(),/Captura truncada/);
    await dialog.getByText('src/example.ts',{exact:true}).click();
    await dialog.getByText('before-hash',{exact:false}).waitFor();
    await dialog.getByText('after-hash',{exact:false}).waitFor();
    await dialog.getByText('Trechos sensíveis foram redigidos',{exact:false}).waitFor();
    await dialog.getByText('antes [REDACTED]',{exact:false}).waitFor();
    await dialog.getByText('depois [REDACTED]',{exact:false}).waitFor();
    assert.match(await dialog.innerText(),/before-hash/);
    assert.match(await dialog.innerText(),/after-hash/);
    assert.match(await dialog.innerText(),/Trechos sensíveis foram redigidos/);
    assert.match(await dialog.innerText(),/antes \[REDACTED\]/);
    assert.match(await dialog.innerText(),/depois \[REDACTED\]/);
    await dialog.getByText('large.txt',{exact:true}).click();
    await dialog.getByText('Conteúdo omitido por limite',{exact:false}).waitFor();
    assert.match(await dialog.innerText(),/Conteúdo omitido por limite/);
    await page.keyboard.press('Escape'); await dialog.waitFor({state:'hidden'});
    const reviewButton=await review.elementHandle();
    assert.ok(reviewButton);
    await page.waitForFunction(element=>(element as unknown as {ownerDocument:{activeElement:unknown}}).ownerDocument.activeElement===element,reviewButton);
    assert.equal(await review.evaluate(element=>element===(element as unknown as {ownerDocument:{activeElement:unknown}}).ownerDocument.activeElement),true,'focus returns to the review button');
    await review.click(); await dialog.getByRole('button',{name:'Fechar'}).click(); await dialog.waitFor({state:'hidden'});
    await page.waitForFunction(element=>(element as unknown as {ownerDocument:{activeElement:unknown}}).ownerDocument.activeElement===element,reviewButton);
    assert.equal(await review.evaluate(element=>element===(element as unknown as {ownerDocument:{activeElement:unknown}}).ownerDocument.activeElement),true,'focus returns to the review button after clicking Fechar');
    const runPanel=(number:number)=>page.locator('.ci-console-execution').filter({has:page.locator('.ci-console-run-log',{hasText:`log de teste ${number}`})});
    await submit(); await runPanel(2).getByText('Diff indisponível: falha na captura.').waitFor();
    await submit(); await runPanel(3).getByText('Diff indisponível: execução legada ou sem artefato de captura.').waitFor();
    assert.match(await runPanel(3).locator('.ci-console-run-log').innerText(),/log de teste 3/);
    await page.getByLabel('Reconciliação pós-run').filter({hasText:'Card pós-run run-2'}).waitFor();
    assert.equal(postRuns,2,'failed run must not start reconciliation');
    const getsBeforeReload=getRuns;
    await page.reload();
    await page.getByRole('button',{name:'Abrir atividade de IA'}).click();
    await page.getByRole('button',{name:'Reconciliar demandas com Codex'}).click();
    await page.getByText('Card de teste',{exact:true}).first().waitFor();
    await runPanel(3).getByText('Diff indisponível: execução legada ou sem artefato de captura.').waitFor();
    await runPanel(2).getByText('Diff indisponível: falha na captura.').waitFor();
    const restoredReview=runPanel(1).getByRole('button',{name:'Revisar diff'});
    await restoredReview.waitFor();
    await page.getByLabel('Reconciliação pós-run').filter({hasText:'Card pós-run run-1'}).waitFor();
    assert.ok(getRuns>getsBeforeReload);assert.equal(postRuns,2,'reload must not repeat POST');
    assert.match(await runPanel(1).locator('.ci-console-run-log').innerText(),/log de teste 1/);
    await restoredReview.focus();await page.keyboard.press('Enter');
    await dialog.getByText('src/example.ts',{exact:true}).waitFor();
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    await context.close();
  } finally {await browser.close();}
});

const historyBoard=process.env.ORBIT_BROWSER_HISTORY_BOARD_ID;
const historyCard=process.env.ORBIT_BROWSER_HISTORY_CARD_ID;
const historyRun=process.env.ORBIT_BROWSER_HISTORY_RUN_ID;
test('real card history opens the requested sealed run diff', {timeout:90000,skip:!(historyBoard && historyCard && historyRun)}, async()=>{
  assert.ok(historyBoard && historyCard && historyRun);
  const api=(process.env.API_ORIGIN || 'http://127.0.0.1:4000').replace(/\/$/,''), web=(process.env.WEB_ORIGIN || 'http://127.0.0.1:3000').replace(/\/$/,'');
  for(const origin of [api,web]) {const url=new URL(origin);assert.ok(['http:','https:'].includes(url.protocol) && ['localhost','127.0.0.1','[::1]'].includes(url.hostname) && !url.username && !url.password && url.pathname==='/' && !url.search && !url.hash,'Browser fixture requires loopback HTTP origins');}
  assert.ok(process.env.DATABASE_URL && process.env.JWT_SECRET,'Workspace DATABASE_URL and JWT_SECRET must be injected into the test process');
  const database=new URL(process.env.DATABASE_URL);
  assert.ok(['postgres:','postgresql:'].includes(database.protocol) && ['localhost','127.0.0.1','[::1]'].includes(database.hostname),'Browser fixture requires a loopback Workspace database');
  const db=new Db();
  let root:{id:string;email:string;session_version:number}|null;
  try {root=await db.one('SELECT id,email,session_version FROM users WHERE is_root=true AND disabled=false ORDER BY created_at,id LIMIT 1');}
  finally {await db.onModuleDestroy();}
  assert.ok(root,'Workspace requires an active ROOT');
  const token=jwt.sign({sub:root.id,email:root.email,version:root.session_version},process.env.JWT_SECRET,{expiresIn:'10m'});
  const me=await fetch(`${api}/auth/me`,{headers:{authorization:`Bearer ${token}`}});
  assert.equal(me.status,200);
  const user=await me.json() as {is_root?:boolean};
  assert.equal(user.is_root,true);
  const browser=await chromium.launch({headless:true});
  try {
    const context=await browser.newContext({viewport:{width:1280,height:900}});
    await context.addInitScript(({token,user})=>{localStorage.setItem('orbit_token',token);localStorage.setItem('orbit_user',JSON.stringify(user));},{token,user});
    const page=await context.newPage(), errors:string[]=[];
    page.on('pageerror',error=>errors.push(error.message));
    const historyResponse=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith(`/cards/${historyCard}/execution`) && response.request().method()==='GET' && response.status()===200);
    await page.goto(`${web}/board/${encodeURIComponent(historyBoard)}?archivedCard=${encodeURIComponent(historyCard)}`);
    await page.getByText('Demanda arquivada',{exact:true}).waitFor();
    const history=await (await historyResponse).json() as {runs:Array<{id:string}>};
    const index=history.runs.findIndex(run=>run.id===historyRun);
    assert.notEqual(index,-1,'Requested run must be present in the authorized card history');
    const evidenceResponse=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith(`/execution/runs/${historyRun}`) && response.request().method()==='GET');
    const section=page.locator('section').filter({has:page.getByRole('heading',{name:'Histórico de desenvolvimento'})});
    await section.getByRole('button',{name:'Revisar diff'}).nth(index).click();
    const response=await evidenceResponse;
    assert.equal(response.status(),200);
    const result=await response.json() as {output?:{fileScopeEvidenceHash?:string;fileScopeEvidence?:{status:string;files?:Array<{path:string}>}}};
    const hash=result.output?.fileScopeEvidenceHash, evidence=result.output?.fileScopeEvidence;
    assert.match(hash||'',/^[a-f0-9]{64}$/i,'Run must have a SHA-256 evidence seal');
    assert.equal(evidence?.status,'available','Real diff must be available');
    assert.ok(evidence.files?.[0]?.path,'Real diff must contain a file path');
    const dialog=page.getByRole('dialog',{name:'Revisar diff da execução'});
    await dialog.waitFor();
    assert.match(await dialog.innerText(),new RegExp(`Run ${historyRun} ·`));
    await dialog.getByText(`Hash SHA-256 da evidência: ${hash}`,{exact:true}).waitFor();
    await dialog.locator('summary').filter({hasText:evidence.files[0].path}).first().waitFor();
    assert.doesNotMatch(await dialog.innerText(),/Diff indisponível/);
    assert.deepEqual(errors,[]);
    await context.close();
  } finally {await browser.close();}
});
