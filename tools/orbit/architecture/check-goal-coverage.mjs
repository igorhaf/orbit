#!/usr/bin/env node
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

import {readIntegratedEvidence,verifyIntegratedEvidence,verifyLiveBindings} from './integrated-evidence.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const matrix=JSON.parse(readFileSync(resolve(root,'Data Doc/GOAL_001_COVERAGE_MATRIX.json'),'utf8'));
const registry=JSON.parse(readFileSync(resolve(root,matrix.registry.source),'utf8'));
const statuses=new Set(['VALIDADO','IMPLEMENTADO','PARCIAL','NÃO IMPLEMENTADO','BLOQUEADO','LEGADO','NÃO APLICÁVEL']);
const nodes=new Set(registry.nodes.map(node=>node.id));
const required=new Set([...Array.from({length:57},(_,i)=>String(i+1)),...Array.from({length:10},(_,i)=>`3.${i+1}`)]);
const seen=new Set();
function validateRow(row,id){
 if(!statuses.has(row.status)||!row.scope||!row.evidence?.length)throw new Error(`Avaliação incompleta: ${id}`);
 if(row.status!=='VALIDADO'&&row.status!=='NÃO APLICÁVEL'&&!row.remaining)throw new Error(`Pendência sem justificativa: ${id}`);
 for(const path of row.evidence){if(!existsSync(resolve(root,path)))throw new Error(`Evidência não encontrada: ${id}: ${path}`);}
 for(const component of row.components||[])if(!nodes.has(component))throw new Error(`Componente inexistente: ${id}: ${component}`);
}
for(const row of matrix.requirements){if(seen.has(row.id))throw new Error(`Requisito duplicado: ${row.id}`);seen.add(row.id);required.delete(row.id);validateRow(row,row.id);}
if(required.size)throw new Error(`Requisitos ausentes: ${[...required].join(', ')}`);
const integrated=matrix.integratedFlow.steps;
if(integrated.length!==22||integrated.some((row,index)=>row.step!==index+1))throw new Error('O fluxo integrado deve registrar as 22 etapas em ordem.');
for(const row of integrated)validateRow(row,`52.${row.step}`);
const subRequirements=matrix.subRequirements||[];
for(const row of subRequirements){if(seen.has(row.id))throw new Error(`Sub-requisito duplicado: ${row.id}`);seen.add(row.id);validateRow(row,row.id);}
for(const [section,count] of [[5,8],[15,11],[16,7],[39,7],[44,4],[45,17],[50,18],[51,18],[54,14]])for(let item=1;item<=count;item++)if(!seen.has(`${section}.${item}`))throw new Error(`Sub-requisito ausente: ${section}.${item}`);
if(matrix.registry.nodeCount!==registry.nodes.length||matrix.registry.relationCount!==registry.relations.length||matrix.registry.viewCount!==registry.views.length)throw new Error('A referência ao Architecture Registry está desatualizada.');
const counts=rows=>Object.fromEntries([...statuses].map(status=>[status,rows.filter(row=>row.status===status).length]));
const data=readIntegratedEvidence(root,matrix.integratedFlow);
const proof=verifyIntegratedEvidence(matrix.integratedFlow,data);
if(process.argv.includes('--live-bindings'))proof.liveBindingsVerified=await verifyLiveBindings(root,data);
const summary={schemaVersion:1,proof,coverageMatrixValid:true,sections:matrix.requirements.length,sectionStatus:counts(matrix.requirements),subRequirements:subRequirements.length,subRequirementStatus:counts(subRequirements),integratedSteps:integrated.length,integratedStatus:counts(integrated),singleEndToEndProven:matrix.integratedFlow.singleEndToEndProven,goalComplete:[...matrix.requirements,...subRequirements].every(r=>r.status==='VALIDADO'||r.status==='NÃO APLICÁVEL')&&integrated.every(r=>r.status==='VALIDADO'||r.status==='NÃO APLICÁVEL')&&matrix.integratedFlow.singleEndToEndProven};
if(process.argv.includes('--markdown')){
 const escape=value=>String(value||'').replaceAll('|','\\|').replaceAll('\n',' ');
 const table=rows=>rows.map(row=>`| ${row.id||row.step} | ${escape(row.title)} | ${row.status} | ${escape(row.scope)} | ${escape(row.remaining||'—')} |`).join('\n');
 process.stdout.write(`# Matriz de cobertura do GOAL - 001\n\nArquivo estruturado canônico: \`Data Doc/GOAL_001_COVERAGE_MATRIX.json\`. ${matrix.assessmentRule}\n\n| Requisito | Responsabilidade | Situação | Escopo comprovado | Pendência |\n| --- | --- | --- | --- | --- |\n${table(matrix.requirements)}\n\n## Fluxo integrado (§52)\n\n| Etapa | Responsabilidade | Situação | Escopo comprovado | Pendência |\n| --- | --- | --- | --- | --- |\n${table(integrated)}\n`);
}else process.stdout.write(JSON.stringify(summary,null,2)+'\n');
