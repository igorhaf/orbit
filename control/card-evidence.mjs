// Generate a product-scoped inventory from committed DEV sources. Nothing from
// a board (including its existence) goes into the browser bundle.
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {root} from './stage-layout.mjs';

const {components}=loadComposition(root);
const api='apps/api/src/';
const clinic='app/'+api+'application/gastro-clinic.ts';
const domain='app/'+api+'domain/gastro-clinic.ts';
const runtime=api+'plugins/environment-management/runtime/';
const execution=[api+'execution/execution.service.ts','CardExecutionService','Execuções vinculadas ao cartão',['execução','execuções']];
const plugins=[api+'plugins/plugin-lifecycle.ts','restorePluginLifecycle','Restauração do estado dos plugins',['ciclo de vida dos plugins']];
const sources={
  'gastro-oceanica':[
    [clinic,'validateWaitlist','Validação da fila de espera',['fila de espera'],'agenda','gastro-clinic'],
    [clinic,'validateScheduleBlock','Validação de bloqueios de agenda',['bloqueio','bloqueios'],'agenda','gastro-clinic'],
    [clinic,'validateCoverageReferences','Vínculos de cobertura',['cobertura','coberturas','convênio','convênios'],'cadastros','gastro-clinic'],
    [clinic,'validateAppointment','Validação de agendamentos',[],'agenda','gastro-clinic'],
    [clinic,'patientRecordAccess','Controle de acesso ao prontuário',[],'prontuario','gastro-clinic'],
    [clinic,'validatePatient','Validação do cadastro de pacientes',[],'cadastros','gastro-clinic'],
    [clinic,'validateProfessional','Validação do cadastro de profissionais',[],'equipe','gastro-clinic'],
    [domain,'validateClinicalTemplate','Validação dos modelos clínicos',[],'modelos-documentais','gastro-clinic'],
    [domain,'validateCommunicationTemplate','Validação dos modelos de comunicação',[],'comunicacao','gastro-clinic'],
    ['app/'+api+'plugins/gastro-units/units-api.ts','GastroUnitsController','Administração de unidades',[],'unidades','gastro-units'],
    ['app/'+api+'application/gastro-finance.ts','GastroFinanceUseCases','Operações financeiras',[],'gestao-financeira','gastro-finance'],
    ['app/'+api+'application/gastro-reports.ts','ReportUseCases','Consultas para relatórios',[],'relatorios','gastro-reports'],
    ['app/'+api+'application/gastro-inventory.ts','InventoryUseCases','Movimentação de estoque',[],'estoque','gastro-inventory'],
  ],
  workspace:[
    execution,plugins,
    [runtime+'provisioning.ts','EnvironmentProvisioningService','Cadastro e preparação de ambientes',['criação de ambientes','provisionamento']],
    [runtime+'host-monitor.ts','PlatformHealthService','Saúde dos ambientes',['saúde','monitoramento']],
    [api+'plugins/card-types.ts','CardTypesService','Tipos de cartão',['tipos de cartão']],
    [api+'plugins/cards-board-get.ts','getBoardWithCardsPlugin','Carregamento do quadro e dos cartões',['quadro','quadros']],
    [api+'plugins/codex-ide/codex-ide.controller.ts','proposeCardFacets','Propostas para Gestão e Desenvolvimento',['facetas']],
    ['apps/web/plugins/codex-ide/Sidebar.tsx','CodexIdeSidebar','Conversa lateral do Codex',['codex ide','painel codex']],
    ['apps/web/components/card-dialog.tsx','CardDialog','Detalhes do cartão',['modal do cartão']],
    ['apps/web/plugins/workspace-help/FeatureHelp.tsx','FeatureHelp','Ajuda contextual da wiki',['ajuda contextual','ícone de ia']],
    ['apps/web/plugins/environment-management/StageVersions.tsx','StageVersions','Comparação de DEV, HOM e PROD',['comparar versões','versões e publicação']],
    [runtime+'rag-monitoring.ts','RagMonitoringService','Monitoramento de contexto e consumo',['rag','tokens']],
    [runtime+'product-repository-settings.ts','ProductRepositorySettingsService','Configuração dos repositórios',['repositórios']],
  ],
  forge:[execution,plugins,
    [api+'application/vault-items.ts','VaultItemsUseCases','Itens do cofre',['cofre']],
    [api+'plugins/codex-ide/forge-gateway.ts','authenticateForgeGateway','Autenticação do gateway privado',['gateway privado','hmac']],
    [api+'plugins/codex-ide/forge-run-gateway.ts','forgeRunGatewayHandler','Recebimento de execuções pelo Forge',['gateway forge']],
    [api+'plugins/codex-ide/codex-ide.controller.ts','CodexIdeService','Execução de comandos do Codex',['codex']]],
  core:[
    ['src/domain/card-revision.ts','assertCardRevision','Conferência da revisão de um cartão',['revisões','revisão do cartão']],
    ['src/plugins/card-facet-store.ts','readDevelopmentSnapshot','Leitura da revisão de Desenvolvimento',['facetas']],
    ['scaffold/api/src/plugin-registry.ts','PluginRegistry','Registro de plugins na base de produto',['scaffold','referência limpa']],
    ['src/application/plugin-registry.ts','PluginRegistryApplication','Contratos do registro de plugins',['validar plugins']],
    ['src/execution/context-compiler.ts','compileContext','Compilação do contexto',['context compiler','compilação de contexto']],
    ['src/execution/context-manifest.ts','createContextManifest','Registro das fontes de contexto',['manifesto']],
    ['src/execution/knowledge-retrieval.ts','ProjectKnowledgeRetriever','Busca no conhecimento do projeto',['rag','recuperação lexical']],
    ['src/card-rules.ts','cardKindFromTitle','Identificação do tipo pelo título',['tipo de cartão']],
  ],
  rumo:[
    ['app/'+api+'plugins/rumo-assistant.ts','RumoAssistantService','Assistência organizacional',['assistência organizacional']],
    ['app/'+api+'plugins/cards-board-get.ts','getBoardWithCardsPlugin','Quadros, listas e cartões',['quadro','quadros']],
    ['app/'+api+'plugins/rumo-cards.ts','rumoTasksCardsPlugin','Tarefas organizadas em cartões',['tarefa','tarefas']],
    ['app/'+api+'plugins/labels/labels.service.ts','LabelsManagerService','Gestão das etiquetas',['etiqueta','etiquetas']],
    ['app/'+api+'plugins/meta-whatsapp-assistant/meta-whatsapp-assistant.plugin.ts','metaWhatsAppAssistantPlugin','Assistente do WhatsApp',['whatsapp']],
    ['app/'+api+'plugins/rumo-finance.ts','RumoFinanceService','Operações financeiras pessoais',['finanças']],
  ],
};

const catalog=components.map(component=>{
  const git=(...args)=>execFileSync('git',['-C',join(root,component.devCheckout),...args],{encoding:'utf8'}).trimEnd();
  if(git('branch','--show-current')!==component.branches.dev)throw Error('Unexpected DEV checkout: '+component.id);
  // The generated catalog belongs to Workspace. Pin the last source change
  // so publishing the catalog itself cannot invalidate its own revision.
  const paths=[...new Set(sources[component.id].map(([path])=>path))];
  const revision=git('log','-1','--format=%H','HEAD','--',...paths);
  if(!/^[0-9a-f]{40}$/.test(revision)||git('diff','--name-only',revision,'HEAD','--',...paths))
    throw Error('Unverified source revision: '+component.id);
  const files=new Map();
  const entries=sources[component.id].map(([path,symbol,label,terms,area=null,plugin=null])=>{
    if(!files.has(path))files.set(path,git('show',revision+':'+path).split('\n'));
    const declaration=new RegExp('^export (?:async )?(?:class|function|const) '+symbol+'\\b');
    const lines=files.get(path).flatMap((line,i)=>declaration.test(line)?[i+1]:[]);
    if(lines.length!==1)throw Error('Missing or ambiguous export: '+symbol);
    return {path,line:lines[0],symbol,label,terms,area,plugin};
  });
  return {environment:component.projectEnvironmentId,prefix:component.sourceRoots[0],revision,entries};
});
// The catalog ships with the Workspace that was tested. Never update the
// running shell just because a product changed in DEV.
const workspace=components.find(component=>component.id==='workspace');
const checkout=join(root,workspace.devCheckout);
const relative='apps/web/plugins/card-layouts/card-sources.json';
const target=join(checkout,relative);
const info=lstatSync(target);
if(realpathSync(target)!==target||!info.isFile()||info.nlink!==1)
  throw Error('Unsafe DEV catalog destination');
const json=JSON.stringify(catalog,null,2)+'\n';
if(readFileSync(target,'utf8')!==json){
  if(!process.argv.includes('--write'))throw Error('Stale card inventory');
  const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trimEnd();
  if(git('rev-parse','--show-toplevel')!==checkout||git('branch','--show-current')!==workspace.branches.dev||
     git('status','--porcelain','--',relative))throw Error('Review local DEV catalog before regeneration');
  writeFileSync(target,json);
}
console.log(catalog.map(c=>[c.environment,c.revision.slice(0,10),c.entries.length]));

if(process.argv.includes('--cards')){
  const {indexCards}=await import('./index-card-evidence.mjs');
  await indexCards(components,catalog,process.argv.includes('--write'));
}
