import test from 'node:test';
import assert from 'node:assert/strict';
import {workspacePreview} from './ocl-dev.mjs';
import {workspacePath} from './ocl-workspace.mjs';

const parse=(html,operation)=>{
  const forms=[...html.matchAll(/<form method="post"[^>]*>([\s\S]*?)<\/form>/g)];
  for(const [_,body] of forms){
    const hidden=Object.fromEntries([...body.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)">/g)]
      .map(match=>[match[1],match[2]]));
    if(hidden.operation===operation)return hidden;
  }
  assert.fail('missing operation: '+operation);
};

test('T29/T30 - authenticated Workspace, real signed changes and protected history in a loopback session',async t=>{
  const w=await workspacePreview();
  t.after(w.close);
  const {lab,origin,session}=w;
  const url=origin+workspacePath;
  const submit=(uri,form,cookie='',source=origin)=>fetch(uri,{method:'POST',redirect:'manual',
    headers:{origin:source,'content-type':'application/x-www-form-urlencoded',cookie},
    body:new URLSearchParams(form)});
  assert.equal((await fetch(url)).status,403);
  const login=await submit(origin+'/workspace',{code:w.access});
  assert.equal(login.status,303);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const get=async(path='')=>{
    const reply=await fetch(url+path,{headers:{cookie}});
    assert.equal(reply.status,200);
    assert.match(reply.headers.get('cache-control'),/no-store/);
    assert.match(reply.headers.get('content-security-policy'),/form-action 'self'/);
    return reply.text();
  };
  const calls=lab.calls.length;
  const initial=await get('?by=layer&days=1');
  for(const required of ['Política efetiva','Economia 1','Selecionado','Controle','codex','claude','IC 95%',
    '8/8','pinned-v1','OpenAI Models','estimado','Observado','9 execuções','Camada','Checkpoint','Versão',
    'Ajuste vigente','Teste','0.0300 USD','0.0220 USD','última','cobertura']){
    assert.ok(initial.toLowerCase().includes(required.toLowerCase()),'missing '+required);
  }
  assert.doesNotMatch(initial,/\bundefined\b|NaN|Infinity|sessionId|fixture-validator|contextHash|connectionId|Keep the required|api[_-]?key|synthetic-secret/);
  const config={...parse(initial,'configure'),mode:'codex',selector:'1',route:'strong',fallback:'0',tokens:'12000',
    output:'900',money:'600000',attempts:'3',retries:'1',elapsedMs:'24000'};
  assert.equal((await submit(url,config,cookie,'https://foreign.invalid')).status,403);
  assert.equal((await submit(url,{...config,expected:'1'.repeat(64)},cookie)).status,403);
  assert.equal((await submit(url,{...config,paid:'other'},cookie)).status,422);
  assert.equal((await submit(url,{...config,tokens:'999999'},cookie)).status,422);
  assert.equal((await submit(url,{...config,selector:'0'},cookie)).status,422);
  assert.equal((await submit(url,config,cookie)).status,303);
  const second=await get('?by=card&days=7');
  assert.match(second,/Somente Codex/);
  assert.match(second,/12000 tokens/);
  assert.match(second,/600000/);
  const plan=lab.cycle.preview(session.job);
  assert.equal(plan.policy.fallback,false);
  assert.equal(plan.selected.provider,'codex');
  assert.equal(plan.policy.selector,1);
  assert.equal((await submit(url,config,cookie)).status,409);
  const restore=parse(second,'rollback');
  session.canChange=false;
  assert.equal((await submit(url,restore,cookie)).status,403);
  assert.doesNotMatch(await get(),/method="post"/);
  session.canChange=true;
  assert.equal((await submit(url,restore,cookie)).status,303);
  assert.equal(lab.cycle.preview(session.job).policy.selector,100);
  assert.equal(lab.cycle.inspect(session.job).history.length,3);
  assert.equal(lab.calls.length,calls);
  assert.equal(calls,9);
  session.canRead=false;
  assert.equal((await fetch(url,{headers:{cookie}})).status,403);
  session.canRead=true;
  session.product='other';
  assert.equal((await fetch(url,{headers:{cookie}})).status,403);
  t.diagnostic('Workspace DEV · HTTP assinado · 9 observações · 3 versões · 0 chamadas durante inspeção e mudanças');
});
