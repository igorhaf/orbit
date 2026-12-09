import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {batchKey,isComplete,nextBatch,retryEntry} from './facet-backfill.logic';
const cards=Array.from({length:10},(_,i)=>({id:String(i),revision:1,archived:i===0,source:'management' as const}));
test('lotes são limitados e retomam a mesma requisição antes de novos cartões',()=>{
 assert.equal(nextBatch(cards,{}).length,8);
 const progress={0:{status:'generating',requestKey:'key',attempt:0},1:{status:'generating',requestKey:'key',attempt:0},2:{status:'completed',requestKey:'old',attempt:0}};
 assert.deepEqual(nextBatch(cards,progress).map(card=>card.id),['0','1']);
});
test('retry explícito incrementa tentativa apenas para falha ou insuficiência',()=>{
 const entry={status:'failed',requestKey:'old',attempt:1};
 assert.deepEqual(retryEntry(entry),{status:'retry',requestKey:'',attempt:2});
 assert.equal(retryEntry({...entry,status:'insufficient'})?.attempt,2);
 assert.equal(retryEntry({...entry,status:'obsolete'}),null);
});
test('conclusão exige inventário vazio e nenhum estado pendente',()=>{
 const empty={counts:{total:0,archived:0},cards:[]};
 assert.equal(isComplete(empty,{}),true);
 for(const status of ['pending','failed','insufficient','obsolete','completed','generating'])assert.equal(isComplete(empty,{x:{status,requestKey:'k',attempt:0}}),false);
 assert.equal(isComplete(empty,{x:{status:'accepted',requestKey:'k',attempt:0}}),true);
 assert.equal(isComplete({counts:{total:1,archived:1},cards:[cards[0]]},{}),false);
});

test('chave de lote é estável no replay e muda na tentativa explícita',async()=>{
 const original=await batchKey('board',cards.slice(0,2),{});
 assert.equal(await batchKey('board',[cards[1],cards[0]],{}),original);
 assert.notEqual(await batchKey('board',cards.slice(0,2),{0:{status:'retry',requestKey:'',attempt:1}}),original);
});
