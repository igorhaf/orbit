import test from 'node:test';
import assert from 'node:assert/strict';
import {orbitProductName} from '../orbit-architecture';
import {simulatedDemoContext} from './profile-simulation-context';

test('runtime profile fixture preserves product examples and filters them by effective permission',()=>{
  const profile={id:'project-member',name:'Membro de projetos',permissions:['boards.read']};
  const context=simulatedDemoContext(profile,['boards.read']);
  const product=String(orbitProductName);
  assert.equal(context.mode,'read_only_demo');
  assert.equal(context.product,orbitProductName);
  assert.match(context.workspace.name,product==='Rumo'?/Espaço de projetos/:/Operação de exemplo/);
  const expected=product==='Rumo'
    ?[['board','active'],['card','in_progress'],['card','done']]
    :[['task','new'],['task','in_progress'],['task','done']];
  assert.deepEqual(context.records.map(({type,state})=>[type,state]),expected);
  assert.ok(context.records.every(record=>record.is_demo));
  assert.equal(context.flows.find(flow=>flow.id==='boards.read')?.available,true);
  assert.equal(context.flows.find(flow=>flow.id==='boards.write')?.available,false);
});

test('runtime profile fixture hides domain examples when the effective role cannot read boards',()=>{
  const context=simulatedDemoContext({id:'observer',name:'Observador',permissions:['access.audit.read']},['access.audit.read']);
  assert.deepEqual(context.records,[]);
  assert.equal(context.flows.find(flow=>flow.id==='boards.read')?.available,false);
  assert.equal(context.flows.find(flow=>flow.id==='access.audit.read')?.available,true);
});
