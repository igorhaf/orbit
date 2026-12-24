import assert from 'node:assert/strict';
import test from 'node:test';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { projectHistory, proposeEvent } from './validator-blocks.mjs';

const kit = JSON.parse(readFileSync(new URL('../../data/cards/orbita/AUD-000/current.json',import.meta.url)));
const actions = new Map();
for (const goal of kit.goals) {
  actions.set(goal.id,{id:goal.id, dependsOn:goal.cards.map(c=>c.id)});
  for (const c of goal.cards) actions.set(c.id,{...c,goalId:goal.id,dependsOn:[...goal.dependsOn,...(c.dependsOn||[])]});
}
const start = {schema:'orbita.validator.history/1',project:kit.project,program:kit.id,events:[]};
const common = {actorRef:'fixture-ator',at:'2026-12-24T12:00:00Z',revision:'fixture-v1',runId:'fixture-run'};
const block = {...common,id:'e1',blockId:'b1',type:'bloqueio',origin:'AUD-020-C02',
  causes:['decisao-pendente','regra-de-negocio'],question:'Qual prazo usar?',reason:'Prazos diferentes',
  impact:'Entrega sem data',owner:'produto',nextAction:'Conciliar prazos',resumeWhen:'Decisão aprovada',checkpoint:'triagem'};
const pause = {...block,id:'e2',blockId:'b2',origin:'AUD-020',causes:['goal-interrompido']};
const fix = {...common,id:'e3',type:'resolucao',blockId:'b1',outcome:'Prazo conciliado',evidenceRef:'fixture-recibo'};
const resume = {...common,id:'e4',type:'retomada',blockId:'b1',authorizationRef:'fixture-aceite',
  validationRef:'fixture-check',resumeFrom:'triagem',runId:'fixture-retry'};
const append = (history,event)=>proposeEvent(kit,actions,history,event);
const state = (history,id)=>projectHistory(kit,actions,history).get(id);

test('interrupção de Goal alcança seus Cards e dependentes, preservando frentes independentes',()=>{
  const h=append(start,pause);
  assert.equal(state(h,'AUD-020-C01').blockers[0].inherited,true);
  assert.equal(state(h,'AUD-090-C02').blockState,'bloqueado');
  assert.equal(state(h,'AUD-010-C02').blockers.length,0);
  assert.equal(state(h,'AUD-030-C01').blockers.length,0);
});

test('uma decisão exige retomada e preserva outras causas e tentativas',()=>{
  const h=append(start,block);
  assert.equal(state(h,block.origin).blockers[0].inherited,false);
  assert.equal(state(h,'AUD-020-C03').blockers.length,0);
  assert.equal(state(append(h,fix),block.origin).blockState,'aguardando-retomada');
  const both=append(append(append(h,pause),fix),resume);
  const card=state(both,block.origin);
  assert.equal(card.blockState,'bloqueado');
  assert.deepEqual(card.blockers.map(b=>b.opening.blockId),['b2']);
  assert.deepEqual(card.events.map(e=>e.id),['e1','e2','e3','e4']);
  assert.equal(state(append(append(h,fix),resume),block.origin).blockers.length,0);
});

test('repetição idempotente, conflito, causa ausente e retomada inválida',()=>{
  const h=append(start,block);
  assert.equal(append(h,block),h);
  assert.throws(()=>append(h,{...block,reason:'Outro delta'}));
  assert.throws(()=>append(h,resume));
  assert.throws(()=>append(start,{...block,causes:[]}));
  assert.throws(()=>append(start,{...block,question:''}));
  assert.throws(()=>append(start,{...block,origin:'AUD-999'}));
  assert.throws(()=>append(append(h,fix),{...resume,authorizationRef:''}));
});

test('o kit persiste no checkout isolado, bloqueia o prompt e só retoma após revalidação', t=>{
  const root = mkdtempSync(join(tmpdir(),'orbita-aud-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const script = 'tools/orbit/validator-kit.mjs';
  function run(args=[], event, code=0) {
    const result = spawnSync(process.execPath,[script,...args],{cwd:root,encoding:'utf8',
      input:event && JSON.stringify(event),timeout:10000});
    assert.equal(result.status,code,result.stderr || result.stdout);
    return result.stdout ? JSON.parse(result.stdout) : null;
  }
  const manifest=JSON.parse(execFileSync(process.execPath,[new URL('./validator-kit.mjs',import.meta.url).pathname,'--manifest']));
  for (const file of Object.keys(manifest.sources)) {
    mkdirSync(dirname(join(root,file)),{recursive:true});
    copyFileSync(new URL('../../'+file,import.meta.url),join(root,file));
  }
  const yaml = createRequire(new URL('../../forge/app/apps/api/package.json',import.meta.url)).resolve('yaml');
  mkdirSync(join(root,'node_modules'));
  symlinkSync(dirname(dirname(yaml)),join(root,'node_modules/yaml'),'dir');
  const path=join(root,kit.historySource);
  writeFileSync(path,JSON.stringify(start));
  const first=run();
  const record=(base,event,code=0)=>run(['--expected',base.sha256,'--record-event',base.historySha256],event,code);
  const step=(base,id,code)=>run(['--expected',base.sha256,'--card',id,'--step',base.historySha256],undefined,code);
  const receipt=record(first,pause);
  const saved=JSON.parse(readFileSync(path));
  assert.equal(saved.cards[block.origin].active[0].origin,'AUD-020');
  assert.equal(saved.cards[block.origin].blockState,'bloqueado');
  assert.equal(step(receipt,block.origin,2).description,undefined);
  assert.equal(step(receipt,'AUD-010-C02',0).dispatchBlocked,false);
  assert.equal(record(receipt,pause).changed,false);
  record(first,block,1);
  assert.deepEqual(JSON.parse(readFileSync(path)),saved);
  const solved=record(receipt,{...fix,blockId:pause.blockId});
  assert.equal(step(solved,block.origin,2).blockState,'aguardando-retomada');
  const resumed=record(solved,{...resume,blockId:pause.blockId});
  assert.equal(step(resumed,block.origin,0).dispatchBlocked,false);
  assert.deepEqual(run(['--history','--card',block.origin]).events.map(e=>e.id),[pause.id,fix.id,resume.id]);
});
