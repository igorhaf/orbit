import assert from 'node:assert/strict';
import {test} from 'node:test';
import {simulatedDemoContext} from './profile-simulation-core';

test('Core supplies a synthetic read-only context for any current or future role',()=>{
 const role={id:'future-plugin-reviewer',name:'Revisor de extensão futura',permissions:['boards.read']};
 const context=simulatedDemoContext(role,role.permissions,'Gastro Oceânica');
 assert.equal(context.mode,'read_only_demo');
 assert.equal(context.product,'Gastro Oceânica');
 assert.equal(context.role.id,role.id);
 assert.match(context.persona.email,/@demo\.invalid$/);
 assert.ok(context.records.length>0);
 assert.ok(context.records.every(record=>record.is_demo));
 assert.equal(context.flows.find(flow=>flow.id==='boards.write')?.available,false);
});

test('Core hides generic board examples when effective permissions lack boards.read',()=>{
 const context=simulatedDemoContext({id:'observer',name:'Observador',permissions:['access.audit.read']},['access.audit.read'],'Forge');
 assert.deepEqual(context.records,[]);
 assert.equal(context.flows.find(flow=>flow.id==='access.audit.read')?.available,true);
});

test('Rumo keeps domain-shaped generic examples behind effective board read',()=>{
 const context=simulatedDemoContext({id:'member',name:'Membro',permissions:['boards.read']},['boards.read'],'Rumo');
 assert.equal(context.workspace.name.includes('Espaço de projetos'),true);
 assert.deepEqual(context.records.map(record=>record.type),['board','card','card']);
});
