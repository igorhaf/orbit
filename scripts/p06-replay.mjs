// Use the exact P06 program twice. Its original sources and inputs are pinned
// by the historical receipt. Do not rewrite historical line numbers.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {replaySnapshot} from '../tools/orbit/p06-snapshot.mjs';
import {supervisor} from '../tools/orbit/stable-sources.mjs';
import {layout,repositoryMatrix,verifyDispatchInputs} from '../control/inventory.mjs';

const flags=process.argv.slice(2);
assert.ok(flags.length===new Set(flags).size&&flags.every(flag=>['--dev','--print'].includes(flag)));
const dev=flags.includes('--dev');
let matrix,roots;
if(dev){
  matrix=repositoryMatrix(supervisor);
  verifyDispatchInputs(supervisor,matrix);
  roots=Object.fromEntries(layout(supervisor).composition.components.map(c=>[c.id,c.devCheckout]));
}
const {historical,current,moved}=replaySnapshot(roots);
assert.equal(historical,readFileSync(join(supervisor,'Data Doc/GOAL_003_CONSOLIDADO/P06_REPRODUCAO.json'),'utf8'));
if(dev)verifyDispatchInputs(supervisor,matrix);
const result=JSON.parse(current);
if(flags.includes('--print'))process.stdout.write(current);
else console.log('R10 OK | '+result.groups+' grupos | '+result.candidates+' candidatos | '+
  Object.keys(result.bindings).length+' módulos | '+result.referenceHash+' | '+(dev?'DEV':'estável')+
  ' | posições alteradas '+moved);
