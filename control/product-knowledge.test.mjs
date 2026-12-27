import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync,statSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {partitionCards,publishCards,rankWiki} from './product-knowledge.mjs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';

const {components}=loadComposition();
const row={code:'DEV123-CARD-00001',environment:'orbit',revision:2,development:null};
const component=components.find(c=>c.projectEnvironmentId==='orbit');
const group=rows=>partitionCards(components,rows).get(component.id);
test('local wiki search returns only matching sections and accepts unaccented queries',()=>{
  const page='# Teste\n\n## Repositórios\n\nBranches.\n\n## Tarefas\n\nListas.';
  assert.deepEqual(rankWiki(page,'repositorios').map(row=>row.section),['## Repositórios\n\nBranches.']);
  assert.deepEqual(rankWiki(page,'ausente'),[]);
  for(const query of [' ','x'.repeat(513)])assert.throws(()=>rankWiki(page,query),/invalid-wiki-query/);
});
test('engineering references use the explicit board environment, without bodies or user data',()=>{
  const selected=group([{...row,description:'private',title:'test',email:'fixture@example.test'},
    {...row,code:'CARD-00002',environment:'orbit-dev'}]);
  assert.deepEqual(selected,[{...row,schema:'orbita.card-reference/1',product:'workspace'}]);
  assert.throws(()=>group([row,{...row,environment:'core'}]),/invalid-card-code/);
  for(const change of [{code:'../x'},{code:'CARD-001\n'},{environment:'unregistered'},{revision:0},{development:-1}])
    assert.throws(()=>group([{...row,...change}]));
});

function fixture(t){
  const base=mkdtempSync(join(tmpdir(),'orbit-product-cards-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  writeFileSync(join(base,'schema.json'),JSON.stringify({type:'object',properties:{product:{const:'workspace'}}}));
  return base;
}
test('the local index can be verified and refreshed without overwriting previous versions',t=>{
  const dir=fixture(t),local=join(dir,'local');
  const rows=group([row]);
  const save=(cards=rows,mode='--write')=>publishCards(dir,component,cards,mode);
  assert.equal(save(rows,'--plan').status,'planned');
  assert.deepEqual(readdirSync(dir),['schema.json']);
  assert.throws(()=>save([{...rows[0],prompt:'forbidden'}]),/unexpected/);
  assert.throws(()=>save([{...rows[0],product:'forge'}]),/unexpected/);
  const index=save();
  assert.deepEqual(save(),index);
  assert.deepEqual(save(rows,'--verify'),index);
  const current=join(local,'current.json');
  const prev=JSON.parse(readFileSync(current)).entries[0].sha256;
  assert.equal(statSync(local).mode&0o777,0o700);
  assert.equal(statSync(current).mode&0o777,0o400);
  const newer=group([{...row,development:3}]);
  assert.throws(()=>save(newer,'--verify'),/missing-or-changed/);
  assert.notEqual(save(newer).index,index.index);
  assert.deepEqual(JSON.parse(readFileSync(join(local,prev+'.json'))),rows[0]);
  assert.throws(()=>save(rows,'--verify'),/stale/);
  const file=join(local,JSON.parse(readFileSync(current)).entries[0].sha256+'.json');
  rmSync(file);
  symlinkSync(current,file);
  assert.throws(()=>save(),/unsafe-card-reference/);
});

test('a checkout cannot redirect card metadata to another product',t=>{
  const dir=fixture(t),other=fixture(t);
  symlinkSync(other,join(dir,'local'));
  assert.throws(()=>publishCards(dir,component,group([row]),'--write'),/unsafe-card-storage/);
  assert.deepEqual(readdirSync(other),['schema.json']);
});
