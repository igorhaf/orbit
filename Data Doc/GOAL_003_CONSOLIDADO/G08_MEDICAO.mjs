// Execute como processo dedicado na raiz. A instrumentação cobre somente as leituras síncronas da API.
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {syncBuiltinESMExports} from 'node:module';
import {createHash} from 'node:crypto';
import {resolve,relative} from 'node:path';
const root=process.cwd(),{loadWorkspaceConfig}=await import(resolve(root,'tools/orbit/workspace-config.mjs'));
const {catalogRuntime}=await import(resolve(root,'tools/orbit/catalog.mjs'));
const raw=fs.readFileSync;
const api='forge/app/apps/api/src/';
const counts=new Map();
let bytes=0;
fs.readFileSync=function(file,...args){
 const result=raw.call(this,file,...args);
 if(typeof file==='string'&&relative(root,file).startsWith(api)){
  counts.set(file,(counts.get(file)??0)+1);
  bytes+=Buffer.byteLength(result);
 }
 return result;
};
syncBuiltinESMExports();
const runtime=loadWorkspaceConfig(root).runtimes.find(r=>r.id==='dev');
const start=performance.now();
const {cache,...receipt}=catalogRuntime(root,runtime,undefined,{cache:false});
const ms=performance.now()-start;
fs.readFileSync=raw;syncBuiltinESMExports();
console.log(JSON.stringify({name:'catalogRuntime(dev) cache:false',head:process.argv[2],node:process.version,files:counts.size,reads:[...counts.values()].reduce((a,b)=>a+b,0),bytes,seconds:Math.round(ms)/1000,rssKiB:process.resourceUsage().maxRSS,plugins:receipt.plugins.length,contracts:receipt.externalContracts.map(r=>r.id),errors:receipt.diagnostics.filter(r=>r.severity==='error').length,fingerprint:createHash('sha256').update(JSON.stringify(receipt)).digest('hex')}));
