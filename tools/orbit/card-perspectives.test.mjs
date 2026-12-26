import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import {featureLaboratory} from './feature-laboratory.mjs';
import {installCardPerspectives} from './card-perspectives.mjs';

test('Workspace DEV · perspectivas do Card',async t=>{
  const lab=await featureLaboratory(t);
  const {pool,ids,state}=lab;
  const api=await installCardPerspectives(lab);
  const input={title:'Validar cadastro',description:'Ao informar o nome'};
  const id=await api.create(input);
  const read=()=>api.read(id);
  await t.test('U01 · cadastro mínimo, sem duplicar o documento ou impor facetas',async()=>{
    const one=await read();
    assert.equal(one.id,id);
    assert.equal(one.revision,1);
    assert.equal(one.refinement.ready,true);
    assert.equal(one.business.description,input.description);
    assert.equal(one.execution.status,'idle');
    assert.deepEqual(one.development,{links:[],diff:null});
    assert.equal((await pool.query('SELECT count(*) FROM card_facets')).rows[0].count,'0');
    await assert.rejects(api.create({...input,title:' '}),/invalid-demand/);
    await assert.rejects(api.create({...input,ai_model:'manual'}),/invalid-field/);
  });
  await t.test('U08 · complexidade, política, revisão humana e estados independentes',async()=>{
    const initial=await read();
    const stamp=await api.edit(id,initial.stamp,'management',{complexity:'complex',nature:'engineering'});
    assert.equal((await read()).refinement.stage,'business');
    await assert.rejects(api.edit(id,stamp,'review',true),/review-unavailable/);
    const shared={objective:'Corrigir cadastro',expected_result:'Nome salvo',acceptance_criteria:'Ler após salvar'};
    const second=await api.edit(id,stamp,'management',shared);
    assert.equal((await read()).refinement.stage,'specification');
    const third=await api.edit(id,second,'development',{...shared,specification:'Verificar tipo',components:'API',tests:'Integração'});
    assert.equal((await read()).refinement.stage,'acceptance');
    const fourth=await api.edit(id,third,'review',true);
    assert.equal((await read()).refinement.ready,true);
    const results=await Promise.allSettled(['Um','Dois'].map(risks=>api.edit(id,fourth,'development',{risks})));
    assert.equal(results.filter(item=>item.status==='fulfilled').length,1);
    assert.match(results.find(item=>item.status==='rejected').reason.message,/stale-card/);
    const after=await read();
    assert.deepEqual(after.kanban,initial.kanban);
    assert.equal(after.execution.status,'idle');
    assert.equal(after.refinement.ready,false);
    assert.equal(after.audit.history.some(v=>v.decision!=null),true);
    assert.equal(after.revision,1);
    assert.equal(after.audit.history.length,6);
    await assert.rejects(api.edit(id,after.stamp,'development',{cost:'zero'}),/invalid-field/);
  });
  await t.test('U10 · preservar texto, metadados e revisões do Card legado',async()=>{
    const old=ids.N;
    await pool.query("INSERT INTO card_facets(card_id,facet,content,origin,request_key) VALUES($1,'management',$2,'migration','import')",
      [old,{title:'Histórico',unknown:['stored'],objective:'Antigo'}]);
    const before=await api.read(old);
    assert.equal(before.business.title,lab.titles.N);
    const token=await api.edit(old,before.stamp,'management',{objective:'Atual'});
    await api.edit(old,token,'base',{title:'Impressão'});
    const after=await api.read(old);
    assert.equal(after.revision,2);
    assert.equal(after.business.description,before.business.description);
    assert.equal(after.audit.history.find(v=>v.facet==='base'&&v.revision===2).diff[0].from,lab.titles.N);
    assert.equal(after.audit.history.find(v=>v.facet==='management'&&v.revision===2).diff[0].from,'Antigo');
    const {rows:[row]}=await pool.query('SELECT content FROM card_facets WHERE card_id=$1',[old]);
    assert.deepEqual(row.content,{title:'Histórico',unknown:['stored'],objective:'Atual'});
    await assert.rejects(api.edit(old,token,'base',{title:'Perdido'}),/stale-card/);
  });
  await t.test('U11 · histórico EVR e contexto vinculados à versão, invalidação da jornada',async()=>{
    const goal=await lab.approve();
    await lab.next(goal);
    const card=await api.read(ids.C);
    const result=card.execution.current;
    assert.equal(result.status,'completed');
    assert.equal(result.changes.length,1);
    assert.equal(result.changes[0].path,'evidence-C.txt');
    assert.equal(result.changes[0].category,'other');
    assert.match(result.knowledge,/^[0-9a-f]{64}$/);
    assert.equal(result.route.provider,'deterministic');
    assert.equal(result.validations.length,3);
    assert.equal(result.commit,state.history.get(result.executionId).commit);
    assert.equal(card.audit.snapshots[0].hash,result.snapshotHash);
    assert.equal(result.contextHash,(await lab.runner.read(result.executionId)).identity.objective);
    assert.equal(card.kanban.completed,false);
    assert.equal(card.execution.metrics,null);
    assert.equal(card.audit.release,null);
    await api.edit(ids.C,card.stamp,'development',{risks:'Revisar permissão'});
    const later=await api.read(ids.C);
    assert.equal(later.revision,card.revision);
    assert.equal(later.execution.status,'historical');
    assert.deepEqual(later.audit.attempts,[result]);
    state.revoked.add(result.executionId);
    await assert.rejects(api.read(ids.C),/forbidden/);
    state.revoked.clear();
    await api.edit(ids.C,later.stamp,'management',{complexity:'complex'});
    await assert.rejects(lab.approve(),/card-not-ready/);
  });
  await t.test('U14 · autorização no acesso e escrita, limites de quadro e de projeto',async()=>{
    const token=(await read()).stamp;
    state.writable=false;
    await read();
    await assert.rejects(api.edit(id,token,'base',{title:'Alterado'}),/forbidden/);
    await assert.rejects(api.create(input),/forbidden/);
    state.writable=true;
    state.deny.add(id);
    await assert.rejects(read(),/forbidden/);
    await assert.rejects(api.edit(id,token,'base',{title:'Alterado'}),/forbidden/);
    assert.equal((await api.list()).some(c=>c.id===id),false);
    state.deny.clear();
    state.deny.add(ids.C);
    assert.deepEqual((await api.read(ids.A)).business.links,[]);
    state.deny.clear();
    await pool.query('UPDATE cards SET list_id=$1 WHERE id=$2',[randomUUID(),id]);
    await assert.rejects(read(),/forbidden/);
    await pool.query('UPDATE cards SET list_id=$1,ai_project_id=$2 WHERE id=$3',[lab.listId,randomUUID(),id]);
    await assert.rejects(read(),/forbidden/);
  });
});

import {cardPreview,cardPath} from './card-workspace.mjs';

test('WCX · HTTP local com sessão vinculada ao revisor',async t=>{
  const {origin,access,lab,close}=await cardPreview();
  t.after(close);
  const page=origin+cardPath;
  assert.equal((await fetch(page)).status,403);
  const login=await fetch(origin+'/workspace',{method:'POST',headers:{origin},body:new URLSearchParams({code:access}),redirect:'manual'});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const index=await (await fetch(page,{headers:{cookie}})).text();
  assert.match(index,/Criar Card/);
  assert.equal(index.includes('specification'),false);
  const token=index.match(/name="token" value="([^"]+)"/)[1];
  const submit=async(fields,status=200)=>{
    const response=await fetch(page,{headers:{origin,cookie},method:'POST',body:new URLSearchParams({token,...fields})});
    const markup=await response.text();
    assert.equal(response.status,status,markup.slice(-260));
    return markup;
  };
  await submit({op:'open',token:'invalid'},403);
  const card=await submit({op:'create',title:'<script>Cadastro</script>',description:'Nome completo'});
  assert.match(card,/&lt;script&gt;Cadastro/);
  const value=(source,key)=>source.match(new RegExp('name="'+key+'" value="([^"]+)"'))[1];
  const id=value(card,'id'),stamp=value(card,'stamp');
  const view=await submit({op:'management',id,stamp,complexity:'complex'});
  assert.match(view,/Refinamento de negócio/);
  await submit({op:'base',id,stamp,title:'Passado'},409);
  for(const [tab,marker] of [['business','Nome completo'],['development','Especificação'],
    ['execution','Sem tentativa vigente'],['audit','Versões e alterações']]){
    const page=await submit({op:'open',id,view:tab});
    assert.match(page,new RegExp(marker));
    assert.equal(value(page,'id'),id);
  }
  await lab.next(await lab.approve());
  const executed=await submit({op:'open',id:lab.ids.C,view:'audit'});
  assert.match(executed,/deterministic/);
  assert.match(executed,/evidence-C.txt/);
  assert.doesNotMatch(executed,/privateDetail|authorityReceipt|ndjson|undefined/);
  lab.state.deny.add(id);
  await submit({op:'open',id},403);
});
