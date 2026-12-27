#!/usr/bin/env node
import {architectureProjection} from '../host-sources.mjs';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {registry,nodes} from './registry.mjs';
import {componentMetadata} from './component-metadata.mjs';
import {reviewedSharedKnowledge} from '../knowledge-reconciliation.mjs';

const root=resolve(fileURLToPath(new URL('../../../',import.meta.url)));
// Historical citations retain their original path in the registry. Only the
// four pinned reports may resolve from Git. Live sources must exist on disk.
const archive=JSON.parse(readFileSync(resolve(root,'control/knowledge-history.json')));
const verified=new Set();
function evidenceExists(path){
 if(existsSync(resolve(root,path)))return true;
 if(!Object.hasOwn(archive.evidence,path)||!/^Data Doc\/[A-Z0-9_.-]+\.md$/.test(path)||!/^[0-9a-f]{40}$/.test(archive.commit))return false;
 if(verified.has(path))return true;
 const bytes=execFileSync('/usr/bin/git',['show',archive.commit+':'+path],{cwd:root,maxBuffer:2_000_000,
   env:{PATH:'/usr/bin:/bin',GIT_NO_LAZY_FETCH:'1',GIT_NO_REPLACE_OBJECTS:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1'}});
 if(createHash('sha256').update(bytes).digest('hex')!==archive.evidence[path])return false;
 verified.add(path);
 return true;
}
const seen=new Set();
for(const node of registry.nodes){
 if(seen.has(node.id))throw new Error(`ID duplicado: ${node.id}`);
 seen.add(node.id);
 if(!node.responsibility||!node.interface?.input||!node.interface?.output||!node.ownership?.module)throw new Error(`Metadados incompletos: ${node.id}`);
 for(const reference of [node.ownership.source,...node.contracts,...node.validationEvidence])if(!evidenceExists(reference))throw new Error(`Referência ausente: ${node.id} -> ${reference}`);
 for(const reference of [...node.dependencies,...node.children,...(node.parent?[node.parent]:[])])if(!nodes[reference])throw new Error(`Componente referenciado não existe: ${node.id} -> ${reference}`);
 for(const child of node.children)if(nodes[child].parent!==node.id)throw new Error(`Hierarquia inconsistente: ${child}`);
 const ancestors=new Set([node.id]);let parent=node.parent;while(parent){if(ancestors.has(parent))throw new Error(`Ciclo na hierarquia: ${node.id}`);ancestors.add(parent);parent=nodes[parent].parent;}
 if(node.status!=='planned'&&(!node.evidence||!evidenceExists(node.evidence)))throw new Error(`Evidência ausente: ${node.id} -> ${node.evidence}`);
}
if(componentMetadata.length!==registry.nodes.length||new Set(componentMetadata.map(([id])=>id)).size!==registry.nodes.length)throw new Error('Metadados duplicados ou sem componente.');
for(const view of registry.views)for(const path of view.paths)for(const id of path)if(!nodes[id])throw new Error(`Nó inexistente em ${view.id}: ${id}`);

const serialized=JSON.stringify(registry,null,2)+'\n';
const print=content=>new Promise((ok,fail)=>process.stdout.write(content,error=>error?fail(error):ok()));
const review=process.argv.includes('--knowledge-review');
const requestedIndex=process.argv.indexOf('--knowledge-record');
if(requestedIndex>=0||review){
 const requested=requestedIndex>=0?process.argv[requestedIndex+1]:undefined;
 if(requestedIndex>=0&&(!requested||requested.startsWith('--')))throw new Error('Informe o registro OKE revisado.');
 const knowledge=reviewedSharedKnowledge(root,['tools/orbit/architecture/registry.mjs','tools/orbit/architecture/component-metadata.mjs'],requested,'shared/architecture-registry-and-scaffold');
 if(review){await print(JSON.stringify({schemaVersion:1,operation:'architecture-knowledge-review',knowledge,projectionHash:createHash('sha256').update(serialized).digest('hex'),components:registry.nodes.length,relations:registry.relations.length,views:registry.views.length},null,2)+'\n');process.exit(0);}
}
if(process.argv.includes('--check-projection')){
 const target=resolve(root,architectureProjection);
 if(!existsSync(target)||readFileSync(target,'utf8')!==serialized)throw new Error('Projeção do Architecture Registry divergente; gere com --json.');
 await print(`Architecture Registry: projeção sincronizada, ${registry.views.length} fluxos.\n`);
 process.exit(0);
}
if(process.argv.includes('--dictionary')){
 const label=id=>nodes[id]?.label||id;
 const lines=[];
 lines.push('# Dicionário arquitetural do Órbita\n\nGerado do Architecture Registry. Os contratos esperados estão separados das evidências de implementação, relações de fluxo e instrumentação disponível. Uma referência de entrega pode cobrir somente parte da responsabilidade. As métricas efetivas são consultadas no OAM em tempo de execução.\n\n');
 if(registry.dependencyAudit){const audit=registry.dependencyAudit;lines.push(`\n## Auditoria de dependências\n\n${audit.sourceCycles} ciclos de fonte, ${audit.eagerCycles} ciclos na emissão JavaScript e ${audit.layerViolations} vínculos entre camadas sujeitos a conciliação. ${audit.responsibilityCoverage.classified} fontes têm papel de camada declarado ou revisado e ${audit.responsibilityCoverage.unclassified} ainda requerem classificação.${audit.computedModuleReview?` ${audit.computedModuleReview.count} carregamentos calculados em ${audit.computedModuleReview.files} arquivos, ${audit.computedModuleReview.configuredSites??0} com candidatos declarados e ${audit.computedModuleReview.unresolvedSites??audit.computedModuleReview.count} ainda sujeitos a investigação.`:""} Evidência: [inventário de fontes](<${audit.evidence.replace('Data Doc/','')}>).\n`);}
 const render=(node,ancestors=[])=>{
  const indent='  '.repeat(ancestors.length);
  const title=[...ancestors,node.label].join(' / ');
  lines.push(`${indent}- **${node.label}${node.acronym?` (${node.acronym})`:''}** · \`${node.id}\` · ${node.status}\n`);
  const detail=`${indent}  `;
  lines.push(`${detail}- Responsabilidade: ${node.responsibility}\n${detail}- Entrada esperada: ${node.interface.input}\n${detail}- Saída esperada: ${node.interface.output}\n${detail}- Proprietário: \`${node.ownership.module}\`${node.ownership.version?` (${node.ownership.version})`:''}; runtime ${node.ownership.runtime||'fonte compartilhada ou conceito de engenharia'}.\n${detail}- Implementação: \`${node.ownership.source}\`\n`);
  lines.push(`${detail}- Caminho hierárquico: ${title}\n${detail}- Contratos referenciados: ${node.contracts.length?node.contracts.map(x=>`\`${x}\``).join(', '):'ainda sem mapeamento individual'}\n${detail}- Dependências mapeadas: ${node.dependencies.length?node.dependencies.map(label).join(', '):'sem dependências individuais registradas'} (${node.dependencyCoverage})\n${detail}- Relações de entrada: ${node.incoming.map(label).join(', ')||'ausentes no fluxo registrado'}\n${detail}- Relações de saída e consumidores previstos: ${node.outgoing.map(label).join(', ')||'ausentes no fluxo registrado'}\n${detail}- Evidências e histórico de entregas: ${node.validationEvidence.length?node.validationEvidence.map(x=>`[${x.split('/').at(-1)}](<${x.replace('Data Doc/','')}>)`).join(', '):'ainda sem referência individual'}\n${detail}- Componentes de telemetria: ${node.instrumentation.components.join(', ')||'sem vínculo direto mapeado'}\n`);
  const measuredRelations=registry.relations.filter(relation=>(relation.from===node.id||relation.to===node.id)&&relation.instrumentation?.mode==='receipt-window');
  for(const relation of measuredRelations)lines.push(`${detail}- Medição de \`${relation.id}\` por recibos persistidos. ${relation.instrumentation.measurement}\n`);
  lines.push(`${detail}- Composição: ${node.children.length?node.children.map(label).join(', '):'componente folha'}\n`);
  lines.push(`${detail}- Regras arquiteturais aprovadas: ${node.fundamentalRules.join(' ')}\n`);
  const code=node.codeDependencyEvidence;
  if(code){
    lines.push(`${detail}- Dependências de código observadas: ${code.files} arquivos no escopo, ${code.incoming} entradas, ${code.outgoing} saídas e ${code.internal} relações internas.\n`);
    for(const group of code.componentDependencies||[])lines.push(`${detail}  - ${group.componentIds.map(label).join(' / ')} (${group.kind}): ${group.count} referências${group.componentIds.length>1?' com mais de um componente possível':''}.\n`);
    lines.push(`${detail}  - Referências sem componente individual associado: ${code.unmappedDependencies??'indisponível'}.\n`);
    for(const edge of [...code.outgoingSample,...code.incomingSample])lines.push(`${detail}  - \`${edge.from}\` → \`${edge.to}\` (${edge.kind}).\n`);
    const contracts=code.publicContracts;
    if(contracts){
      lines.push(`${detail}- Declarações de fonte: ${contracts.declarations} símbolos, ${contracts.types} interfaces/tipos, ${contracts.routes} rotas declaradas, ${contracts.schemaDeclarations} declarações de schema e ${contracts.plugins} definições de plugin no escopo.\n`);
      for(const item of [...contracts.declarationSample,...contracts.routeSample,...contracts.schemaSample]){
        const label=item.kind==='route'?`${item.method} ${item.path??'caminho dinâmico'}`:`${item.kind} ${item.name}`;
        lines.push(`${detail}  - ${label} · \`${item.file}:${item.line}\`.\n`);
      }
      for(const plugin of contracts.pluginSample){
        lines.push(`${detail}  - Plugin \`${plugin.id}\` ${plugin.version} em ${plugin.runtime} · \`${plugin.path}\`.\n`);
        lines.push(`${detail}    - Dependências declaradas: ${plugin.dependencies?.join(', ')||'ausentes'}; permissões amostrais: ${plugin.permissions.join(', ')||'ausentes'}; capacidades: ${plugin.capabilities.join(', ')||'ausentes'}; ações: ${plugin.actions.map(action=>action.id).join(', ')||'ausentes'}; eventos: ${plugin.events.map(event=>event.type).join(', ')||'ausentes'}.\n`);
      }
      lines.push(`${detail}- Restrições observadas nas declarações: ${contracts.plugins?'As definições observadas registram dependências, permissões, schemas e eventos quando declarados; a disponibilidade efetiva usa o registry e as políticas do host.':'As interfaces, rotas e schemas acima representam as declarações encontradas; regras adicionais exigem investigação semântica.'}\n`);
    }
  }
  lines.push(`${detail}- Inventário de fontes: \`${node.history.find(item=>item.kind==='source-inventory')?.reference||'indisponível'}\`.\n`);
  lines.push(`${detail}- Métricas disponíveis: ${node.instrumentation.components.length?'OAM apresenta eventos por janela, falhas e durações quando persistidas para os componentes instrumentados.':'Sem vínculo de telemetria individual registrado.'}\n`);
  for(const child of node.children)render(nodes[child],[...ancestors,node.label]);
 };
 for(const node of registry.nodes.filter(item=>item.parent===null))render(node);
 await print(lines.join(''));
 process.exit(0);
}
if(process.argv.includes('--json')){await print(serialized);process.exit(0)}
process.stdout.write('# Diagramas arquiteturais do Órbita\n\nGerados de `tools/orbit/architecture/registry.mjs`. O estado dos nós indica cobertura de implementação, não saúde operacional em tempo real. `partial` e `planned` não comprovam execução.\n\n');
for(const view of registry.views){
 const ids=[...new Set(view.paths.flat())];
 const lines=['flowchart LR'];
 for(const id of ids){const node=nodes[id];lines.push(`  ${id}["${node.label.replaceAll('"','')}\\n(${node.status})"]`)}
 const edges=new Set();for(const path of view.paths)for(let index=1;index<path.length;index++)edges.add(`  ${path[index-1]} --> ${path[index]}`);
 lines.push(...edges);
 lines.push('  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d');
 lines.push('  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d');
 lines.push('  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d');
 for(const id of ids)lines.push(`  class ${id} ${nodes[id].status}`);
 process.stdout.write(`## ${view.title}\n\n\`\`\`mermaid\n${lines.join('\n')}\n\`\`\`\n\n`);
}
