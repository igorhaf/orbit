import {currentSource,stableRoots} from '../stable-sources.mjs';
import {readFileSync,statSync} from 'node:fs';
import {componentMetadata,contractReferences,validationGroups,telemetryBindings,fundamentalRules} from './component-metadata.mjs';

// Structural inventory for the Orbita architecture. A node is "implemented" only
// when its evidence points at a concrete source file; diagrams are not runtime health.
const entries = [
  ['core','Orbit Core','implemented','packages/orbit-core/src'],
  ['ui','Orbit UI','implemented','packages/orbit-ui/src'],
  ['cli','Orbit CLI','implemented','tools/orbit/cli.mjs'],
  ['forge','Forge','implemented','forge/app/apps/api/src/main.ts'],
  ['workspace','Workspace','implemented','workspace/app/apps/api/src/main.ts'],
  ['scaffold','Core Scaffold','implemented','packages/orbit-core/scaffold'],
  ['validation','Core Validation','implemented','tools/orbit/core-environment.mjs'],
  ['evals','Evals de agentes, modelos e contexto','partial','tools/orbit/evals.mjs'],
  ['control','Controle administrativo (Workspace)','implemented','workspace/app/apps/api/src/plugins/environment-management'],
  ['products','Product Registry','implemented','workspace/app/apps/api/src/plugins/environment-management'],
  ['projection','Source Projection','implemented','tools/orbit/shared.mjs'],
  ['api_supervisor','Supervisor de APIs de desenvolvimento','implemented','packages/orbit-core/src/dev-watch-core.mjs'],
  ['dev','DEV','implemented','forge/app'],['prod','PROD','implemented','workspace/app'],
  ['plugin_sdk','Plugin SDK / Registry','implemented','packages/orbit-core/src/plugins'],
  ['plugins','Plugins','implemented','packages'],
  ['cards','Cards Base','implemented','packages/orbit-cards/src/cards.plugin.ts'],
  ['workspace_cards','Workspace Cards','implemented','packages/orbit-cards/src/workspace-cards.plugin.ts'],
  ['task_cards','Rumo Tasks Cards','implemented','products/rumo/app/apps/api/src/plugins/rumo-task-cards.ts'],
  ['market_cards','Rumo Marketplace Cards','implemented','products/rumo/app/apps/api/src/plugins/rumo-marketplace-cards.ts'],
  ['record_cards','Record Cards','implemented','packages/orbit-core/src/plugins/record-cards/record-cards.plugin.ts'],
  ['cvm','Card Version Manager','partial','forge/app/apps/api/src/card-versions.ts'],
  ['psr','Project State Registry','implemented','tools/orbit/preflight.mjs'],['pce','Project Consistency Engine','partial','packages/orbit-cards/src/card-dependency-graph.ts'],['dsr','Desired State Reconciler','implemented','tools/orbit/desired-state.mjs'],
  ['card_dependencies','Cards Dependency Store','partial','packages/orbit-cards/src/cards-dependencies.ts'],
  ['dependency_snapshot','Snapshot transitivo de dependências','implemented','packages/orbit-cards/src/cards-dependencies.ts'],
  ['card_succession','Sucessão de demandas','partial','packages/orbit-cards/src/cards-succession.ts'],
  ['pcr','Project Context Registry','partial','packages/orbit-core/src/execution/project-registry.ts'],
  ['ce','Context Engine','partial','forge/app/apps/api/src/execution/context-builder.ts'],
  ['cc','Context Compiler','implemented','forge/app/apps/api/src/execution/context-compiler.ts'],
  ['memory','Memory Engine','implemented','packages/orbit-core/src/application/operational-memory.ts'],
  ['context_retention','Knowledge Retention','implemented','packages/orbit-core/src/execution/context-retention.ts'],
  ['discovery_journal','Discovery Journal','implemented','packages/orbit-core/src/execution/discovery-journal-host.ts'],
  ['discovery_review','Discovery Review','implemented','packages/orbit-core/src/execution/discovery-review-runtime.ts'],
  ['historical_manifest','Manifestos de revisões anteriores','implemented','packages/orbit-core/sql/migrations/160_context_manifests.sql'],
  ['lexical','Lexical Retrieval','implemented','packages/orbit-core/src/application/knowledge-retrieval.ts'],
  ['semantic','Semantic Retrieval','implemented','packages/orbit-core/src/plugins/ai/knowledge-retrieval.ts'],
  ['hybrid','Hybrid RAG','implemented','packages/orbit-core/src/application/knowledge-retrieval.ts'],
  ['versioned','Versioned RAG','implemented','packages/orbit-core/src/execution/knowledge-record-host.ts'],
  ['graph','GraphRAG','implemented','packages/orbit-core/src/execution/knowledge-graph.ts'],['context_graph','Context Graph','implemented','packages/orbit-core/src/execution/knowledge-host.ts'],['knowledge_impact','Impacto de fontes de conhecimento','implemented','packages/orbit-core/src/execution/knowledge-graph.ts'],['index','Indexing Engine','partial','packages/orbit-core/src/application/knowledge-retrieval.ts'],
  ['manifest','Context Manifest','implemented','forge/app/apps/api/src/execution/context-manifest.ts'],
  ['bridge','Context Bridge','implemented','forge/app/apps/api/src/execution/context-bridge.ts'],
  ['mcp','MCP Adapter','partial','packages/orbit-core/src/execution/codex-context-bridge.ts'],
  ['agent_registry','Agent Registry','partial','packages/orbit-core/src/execution/project-registry.ts'],
  ['arp','Agent Resolution Pipeline','partial','packages/orbit-core/src/execution/agent-resolution.ts'],
  ['router','Model Router','partial','packages/orbit-core/src/execution/model-router.ts'],
  ['budget','Token Budget Manager','implemented','packages/orbit-core/src/execution/token-budget.ts'],
  ['compactor','Context Compactor','implemented','packages/orbit-core/src/application/context-compactor.ts'],
  ['orchestrator','Execution Orchestrator','partial','packages/orbit-core/src/execution/execution.service.ts'],
  ['prompt_engine','Prompt Engine','partial','forge/app/apps/api/src/plugins/ai/prompt-sessions.ts'],
  ['registered_collaboration','Colaboração registrada','implemented','packages/orbit-prompts/src/card-prompt-collaboration.ts'],
  ['delivery','Delivery Pipeline','partial','packages/orbit-core/src/application/delivery-run.ts'],
  ['codex','Codex Bridge','implemented','forge/app/apps/api/src/plugins/codex-ide'],
  ['tools','Local Tool Executor','implemented','packages/orbit-core/src/execution/local-tool-executor.ts'],
  ['mdd','Model-Driven Development','implemented','tools/orbit/domain-model.mjs'],
  ['diff','Diff Analyzer','partial','tools/orbit/diff-analysis.mjs'],
  ['gate','Integration Gate','partial','packages/orbit-core/src/git/integration-gate.ts'],
  ['git','Git / Releases','implemented','packages/orbit-core/src/git/git.plugin.ts'],
  ['kr','Knowledge Reconciliation','partial','tools/orbit/knowledge-reconciliation.mjs'],
  ['knowledge_records','Registros versionados de conhecimento','implemented','tools/orbit/knowledge-reconciliation.mjs'],
  ['knowledge_record_host','Recuperação de registros no contexto','implemented','packages/orbit-core/src/execution/knowledge-record-host.ts'],
  ['oke','Orbita Knowledge Engine','partial','tools/orbit/knowledge.mjs'],
  ['architecture','Architecture Registry','partial','tools/orbit/architecture/registry.mjs'],
  ['telemetry','Telemetry Engine','partial','forge/app/apps/api/src/architecture-observability.ts'],
  ['integration_collector','Coletor de integrações','implemented','packages/orbit-observability/src/integration-observation-collector.ts'],
  ['google_calendar','Google Calendar','implemented','packages/orbit-core/src/calendar/google-calendar.plugin.ts'],
  ['google_authorization','Autorização Google','implemented','packages/orbit-core/src/google/credentials.ts'],
  ['microsoft_graph','Microsoft Graph','implemented','packages/orbit-core/src/calendar/microsoft-graph.ts'],
  ['dropbox','Dropbox','implemented','packages/orbit-core/src/dropbox/dropbox.client.ts'],
  ['github','GitHub','implemented','packages/orbit-core/src/github/github.client.ts'],
  ['gmail','Gmail','implemented','packages/orbit-core/src/mail/connection-client.ts'],
  ['outlook_mail','Outlook Mail','implemented','packages/orbit-core/src/mail/connection-client.ts'],
  ['webhooks','Webhooks','implemented','packages/orbit-core/src/application/webhook-delivery.ts'],
  ['google_drive','Google Drive','implemented','packages/orbit-core/src/google/drive-backup.plugin.ts'],
  ['github_actions','GitHub Actions','implemented','packages/orbit-core/src/git/pipeline.ts'],
  ['gitlab_ci','GitLab CI','implemented','packages/orbit-core/src/git/pipeline.ts'],
  ['bamboo','Bamboo','implemented','packages/orbit-core/src/git/pipeline.ts'],
  ['alexa_certificate','Certificados Alexa','implemented','packages/orbit-core/src/alexa-orbit/security.ts'],
  ['meta_whatsapp','Meta WhatsApp','implemented','products/rumo/app/apps/api/src/plugins/meta-whatsapp-assistant/meta-whatsapp-assistant.plugin.ts'],
  ['usda_fooddata','USDA FoodData Central','implemented','products/rumo/app/apps/api/src/infrastructure/rumo-nutrition.ts'],
  ['embedding_local','Embeddings locais','implemented','packages/orbit-core/src/plugins/ai/embeddings.ts'],
  ['embedding_openai','Embeddings OpenAI','implemented','packages/orbit-core/src/plugins/ai/embeddings.ts'],
  ['forge_gateway','Gateway de execução Forge','implemented','packages/orbit-core/src/execution/forge-run-service-client.ts'],
  ['workspace_gateway','Gateway de execução Workspace','implemented','packages/orbit-core/src/execution/forge-run-service-client.ts'],
  ['cloudflare_ready','Disponibilidade Cloudflared','implemented','packages/orbit-core/src/cloudflare-tunnel/cloudflared-adapter.ts'],
  ['workspace_remote_runs','Execuções remotas do Workspace','partial','forge/app/apps/api/src/execution/workspace-run-repository.ts'],
  ['workspace_native_runs','Execuções locais do Workspace','partial','workspace/app/apps/api/src/workspace-native-observability.ts'],
  ['rumo_native_runs','Execuções locais do Rumo','partial','products/rumo/app/apps/api/src/product-native-observability.ts'],
  ['gastro_native_runs','Execuções locais do Gastro','partial','products/gastro-oceanica/app/apps/api/src/product-native-observability.ts'],
  ['oam','Orbita Architecture Monitor','partial','workspace/app/apps/web/plugins/environment-management/ArchitectureMapPage.tsx'],
  ['dashboard','Dashboard','implemented','packages/orbit-ui/src/components/product-operations-panel.tsx'],
  ['gastro','Gastro Oceânica','implemented','products/gastro-oceanica/app'],
  ['rumo','Rumo','implemented','products/rumo/app'],
  ['trello','Trello','implemented','packages/orbit-core/src/plugins/trello'],
  ['olx','Rumo OLX','partial','products/rumo/app/apps/api/src/plugins/rumo-olx'],
  ['postgres','PostgreSQL','implemented','forge/app/apps/api/sql/migrations'],
  ['external','Serviços externos','implemented','forge/app/apps/api/src/plugins'],
  ['presentation','Apresentação Next.js / React','partial','workspace/app/apps/web/app'],
  ['api_layer','API NestJS','implemented','workspace/app/apps/api/src/main.ts'],
  ['use_cases','Aplicação / casos de uso','partial','workspace/app/apps/api/src'],
  ['domain','Domínio / regras de negócio','partial','products/gastro-oceanica/app/apps/api/src'],
  ['ports','Portas e contratos públicos','partial','packages/orbit-core/src/plugins/contract.ts'],
  ['adapters','Adaptadores','partial','forge/app/apps/api/src'],
  ['infrastructure','Infraestrutura','partial','forge/app/apps/api/src/db.ts'],
  ['manual','Seleção manual','partial','packages/orbit-core/src/execution/agent-resolution.ts'],
  ['deterministic','Regras determinísticas','partial','packages/orbit-core/src/execution/agent-resolution-policy.ts'],
  ['semantic_suggestion','Sugestão semântica','partial','packages/orbit-core/src/plugins/ai/agent-suggestion.ts'],
  ['prior_agent','Agente da versão anterior','partial','packages/orbit-core/src/execution/execution.service.ts'],
  ['default_agent','Padrão da plataforma / quadro','partial','packages/orbit-core/src/execution/agent-resolution-policy.ts'],
  ['agent_authorization','Agente cadastrado e autorizado','partial','packages/orbit-core/src/execution/agent-resolution.ts'],
  ['fallback','Fallback ou intervenção','partial','packages/orbit-core/src/execution/execution-recovery.ts'],
  ['independent_validation','Validação independente','partial','tools/orbit/verify.mjs'],
  ['controlled_recovery','Recuperação controlada','implemented','packages/orbit-core/src/execution/execution-recovery.ts'],
  ['acceptance','Card e critérios de aceite','partial','packages/orbit-core/src/card-versions.ts'],
  ['tests_evidence','Testes e evidências','implemented','tools/orbit/verify.mjs'],
  ['knowledge_bank','Banco de conhecimento OKE','implemented','tools/orbit/knowledge-bank.mjs'],
  ['core_events','Contratos de eventos do Core','partial','packages/orbit-core/src/plugins/contract.ts'],
  ['monitored_components','Componentes monitorados','partial','forge/app/apps/api/src'],
  ['metrics','Agregação de métricas','partial','forge/app/apps/api/src/architecture-observability.ts'],
  ['structural_view','Visão estrutural','partial','workspace/app/apps/web/plugins/environment-management/ArchitectureRegistryPanel.tsx'],
  ['operational_view','Visão operacional','partial','workspace/app/apps/web/plugins/environment-management/ArchitectureMapPage.tsx'],
  ['vault','Vault','implemented','packages/orbit-core/src/plugins/vault/vault.plugin.ts'],
  ['settings','Settings','implemented','packages/orbit-core/src/plugins/settings.ts'],
  ['notifications','Notifications','implemented','packages/orbit-core/src/application/notification-delivery.ts'],
  ['spider','External Project Spider','partial','forge/app/apps/api/src/plugins/external-project-spider'],
  ['rumo_calendar','Calendário Rumo','implemented','products/rumo/app/apps/api/src/calendar/calendar.service.ts'],
  ['rumo_notebooks','Cadernos Rumo','implemented','products/rumo/app/apps/api/src/plugins/notebooks.ts'],
  ['rumo_planner','Planejador Rumo','partial','products/rumo/app/apps/api/src/planner/planner.plugin.ts'],
  ['rumo_tasks','Tasks Rumo','implemented','products/rumo/app/apps/api/src/plugins/rumo-task-cards.ts'],
  ['rumo_marketplace','Marketplace Rumo','implemented','products/rumo/app/apps/api/src/plugins/rumo-marketplace-cards.ts'],
  ['operational_agents','Agentes operacionais','implemented','packages/orbit-prompts/src/operational-agents.ts'],
  ['rumo_nutrition','Agente nutricional','partial','products/rumo/app/apps/api/src/plugins/rumo-nutrition.ts'],
  ['rumo_finance','Pluggy / finanças','partial','products/rumo/app/apps/api/src/plugins/pluggy-client.ts'],
  ['olx_controller','Rumo OLX Controller','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/rumo-olx.controller.ts'],
  ['olx_ledger','Operation Ledger','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts'],
  ['olx_worker','OLX Worker','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/worker.ts'],
  ['olx_browser','Browser Adapter','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/browser-adapter.ts'],
  ['olx_session','Sessão cifrada','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.ts'],
  ['olx_https','Spider HTTPS','partial','forge/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts'],
  ['olx_snapshot','Snapshot externo','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts'],
  ['olx_chat','Chat Service','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/chat-service.ts'],
  ['olx_oauth','OAuth OLX','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/api-connection.ts'],
  ['olx_webhook','Webhook OLX','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/chat-service.ts'],
  ['olx_official','API oficial OLX','partial','products/rumo/app/apps/api/src/plugins/rumo-olx/olx-client.ts'],
];

const view = (id,title,paths)=>({id,title,paths:paths.map(path=>path.split('>'))});
export const views = [
 view('ecosystem','Ecossistema integral',['core>scaffold>products>workspace','core>plugin_sdk>plugins>gastro','core>plugin_sdk>plugins>rumo','ui>workspace','cli>forge>validation']),
 view('foundation','Core, UI, CLI, Forge e Workspace',['core>scaffold>validation','core>plugin_sdk>forge>workspace','ui>workspace','cli>forge']),
 view('environments','Ambientes, runtimes e isolamento',['dev>forge>postgres','prod>workspace>postgres','prod>workspace>control','products>rumo','products>gastro']),
 view('plugins','Ecossistema de plugins',['core>plugin_sdk>plugins>cards>workspace_cards','cards>task_cards','cards>market_cards','cards>record_cards','plugins>olx','plugins>trello>external','forge>trello','rumo>trello']),
 view('cards','Governança, Cards e versionamento',['cards>workspace_cards>cvm>card_succession','cards>task_cards>cvm','cards>market_cards>cvm','cards>record_cards']),
 view('consistency','PSR, PCE e DSR',['workspace_cards>cvm>psr>pce>dsr>workspace>forge','dsr>projection','cards>card_dependencies>pce','card_dependencies>dependency_snapshot>orchestrator','cvm>card_succession>pce','context_graph>knowledge_impact','context_graph>pce','card_dependencies>pcr>context_graph','diff>pce','knowledge_records>pce','pce>gate','manifest>pce>cvm']),
 view('context','PCR, CE, CC e Memory Engine',['pcr>ce>cc>manifest>bridge','memory>ce','historical_manifest>memory','oke>ce','knowledge_records>knowledge_record_host>ce','context_retention>memory','context_retention>historical_manifest','context_retention>knowledge_records','context_retention>semantic','manifest>discovery_journal>discovery_review>oke']),
 view('rag','Hybrid RAG, Versioned RAG e GraphRAG',['index>lexical>hybrid>ce','index>semantic>hybrid','manifest>versioned>ce','context_graph>graph>hybrid>ce','semantic>graph>ce','card_dependencies>pcr>context_graph','knowledge_records>context_graph','plugins>context_graph']),
 view('agents','Agent Registry e resolução',['workspace_cards>arp>agent_registry>orchestrator','pcr>arp','knowledge_records>knowledge_record_host>arp','workspace>operational_agents','forge>operational_agents','rumo>operational_agents','agent_registry>registered_collaboration','prompt_engine>registered_collaboration>budget']),
 view('model_budget','Router, orçamento e compactação',['arp>router>budget>compactor>orchestrator','evals>router']),
 view('execution','Orquestração e Codex Bridge',['workspace_cards>workspace>forge>orchestrator>codex>tools','card_dependencies>dependency_snapshot>orchestrator','orchestrator>registered_collaboration>manifest','registered_collaboration>codex']),
 view('tools_mcp','Ferramentas, adapters e MCP',['orchestrator>tools>external','cc>manifest>bridge>mcp>codex']),
 view('code','MDD, Diff Analyzer e conciliação',['workspace_cards>forge>tools>mdd>diff>gate','plugin_sdk>projection>diff']),
 view('integration','Validação, gate, Git e releases',['diff>validation>gate>git>projection>products','validation>evals','projection>api_supervisor>dev','api_supervisor>prod']),
 view('knowledge','KR, OKE e Architecture Registry',['workspace_cards>kr>knowledge_records>oke>architecture','knowledge_records>knowledge_record_host>ce','git>kr','manifest>oke','tests_evidence>kr','card_dependencies>pcr>context_graph>ce','discovery_journal>discovery_review>oke>pcr','knowledge_records>scaffold','knowledge_records>diff>validation','knowledge_records>gate','knowledge_records>architecture']),
 view('observability','OAM e telemetria',['core>forge>telemetry>oam>workspace','workspace_remote_runs>telemetry','workspace_native_runs>telemetry','rumo_native_runs>telemetry','gastro_native_runs>telemetry','orchestrator>telemetry','controlled_recovery>telemetry','prompt_engine>telemetry','registered_collaboration>telemetry','delivery>telemetry','card_dependencies>telemetry','card_succession>telemetry','bridge>telemetry','cc>telemetry','memory>telemetry','discovery_journal>telemetry','discovery_review>telemetry','dsr>telemetry','semantic>telemetry','psr>telemetry','kr>telemetry','oke>telemetry','diff>telemetry','trello>telemetry','olx_official>telemetry','rumo_finance>telemetry','google_calendar>integration_collector>telemetry','google_authorization>integration_collector','microsoft_graph>integration_collector','dropbox>integration_collector','github>integration_collector','gmail>integration_collector','outlook_mail>integration_collector','webhooks>integration_collector','google_drive>integration_collector','github_actions>integration_collector','gitlab_ci>integration_collector','bamboo>integration_collector','alexa_certificate>integration_collector','meta_whatsapp>integration_collector','usda_fooddata>integration_collector','embedding_local>integration_collector','embedding_openai>integration_collector','forge_gateway>integration_collector','workspace_gateway>integration_collector','cloudflare_ready>integration_collector','spider>integration_collector','olx_https>integration_collector','olx_browser>integration_collector','olx_session>integration_collector','architecture>oam>dashboard','forge>dashboard','rumo>dashboard','workspace>dashboard','gastro>dashboard']),
 view('integrated','Demanda ao conhecimento',['workspace_cards>cvm>psr>pce>dsr>pcr>ce>hybrid>cc>arp>router>budget>orchestrator>tools>codex>diff>validation>gate>git>kr>oke>architecture>oam>workspace','cc>orchestrator>tools>validation>kr','card_dependencies>dependency_snapshot>orchestrator','card_dependencies>pcr>context_graph>graph']),
 view('attached_layers','Fluxo anexo 1 · Camadas',['presentation>api_layer>use_cases>domain>ports>adapters>infrastructure>postgres','infrastructure>external']),
 view('attached_context','Fluxo anexo 2 · OKE e contexto',['git>oke>memory>ce>cc>manifest>bridge>mcp>agent_registry','oke>index>lexical>ce','oke>versioned>ce','oke>context_graph>graph>ce','oke>pcr>cc','knowledge_records>knowledge_record_host>ce','card_dependencies>pcr>context_graph','discovery_review>oke']),
 view('attached_agents','Fluxo anexo 3 · Resolução e execução',['acceptance>arp>agent_authorization>orchestrator>router>budget>compactor>independent_validation','manual>arp','deterministic>arp','semantic_suggestion>arp','prior_agent>arp','default_agent>arp','agent_authorization>fallback','independent_validation>controlled_recovery>orchestrator','controlled_recovery>router','controlled_recovery>agent_registry','agent_registry>registered_collaboration','orchestrator>registered_collaboration>budget','registered_collaboration>manifest']),
 view('attached_knowledge','Fluxo anexo 4 · Reconciliação de conhecimento',['acceptance>kr>knowledge_records>oke>architecture','diff>kr','tests_evidence>kr','git>kr','oke>knowledge_bank','oke>rumo','oke>gastro']),
 view('attached_oam','Fluxo anexo 5 · OAM',['core_events>monitored_components>telemetry>metrics>oam>structural_view>workspace','arp>telemetry','operational_agents>telemetry','integration_collector>telemetry','workspace_remote_runs>telemetry','workspace_native_runs>telemetry','rumo_native_runs>telemetry','gastro_native_runs>telemetry','architecture>oam>operational_view>workspace']),
 view('attached_plugins','Fluxo anexo 6 · Plugins',['core>plugin_sdk>plugins>cards>workspace_cards','cards>task_cards','cards>market_cards>olx','cards>record_cards','plugins>vault','plugins>settings','plugins>spider>olx','plugins>notifications','plugins>trello>external']),
 view('attached_rumo','Fluxo anexo 7 · Rumo',['rumo>rumo_calendar','rumo>rumo_notebooks','rumo>rumo_planner','rumo>rumo_tasks>task_cards','rumo>rumo_marketplace>market_cards>olx','rumo>operational_agents>rumo_nutrition','rumo>operational_agents>rumo_finance','rumo>operational_agents>rumo_tasks','rumo>operational_agents>rumo_marketplace']),
 view('attached_olx','Fluxo anexo 8 · OLX',['rumo_marketplace>olx_controller>olx_ledger>olx_worker>olx_browser>olx_session','olx_worker>olx_https>olx_snapshot>notifications','olx_controller>olx_chat>olx_webhook>olx_official','olx_controller>olx_oauth>olx_official']),
];

const root = new URL('../../../', import.meta.url);
const readJson = path => JSON.parse(readFileSync(new URL(path,root),'utf8'));
const workspace = readJson('orbit.workspace.json');
const sources=stableRoots(workspace);
const inventoryReference='Data Doc/GOAL_001_CURRENT_ARCHITECTURE_INVENTORY.json';
const codeDependencies = readJson(inventoryReference);
const metadata = new Map(componentMetadata.map(([id,parent,responsibility,input,output])=>[id,{parent,responsibility,interface:{input,output}}]));
function rulesFor(id){
 const rules=[],visited=new Set();
 for(let current=id;current;current=metadata.get(current)?.parent){
  if(visited.has(current))throw new Error('Ciclo de hierarquia no componente '+current);
  visited.add(current);
  rules.push(...(fundamentalRules[current]||[]));
 }
 return [...new Set(rules)];
}

const acronyms={cli:'CLI',ui:'UI',cvm:'CVM',psr:'PSR',pce:'PCE',dsr:'DSR',pcr:'PCR',ce:'CE',cc:'CC',memory:'ME',hybrid:'RAG',graph:'GraphRAG',arp:'ARP',router:'MR',budget:'TBM',compactor:'CP',codex:'CB',tools:'LTE',mdd:'MDD',diff:'DA',gate:'IG',kr:'KR',oke:'OKE',oam:'OAM',mcp:'MCP'};
const knownDependencies = {
 trello:['cards','external'],
 memory:['manifest','context_retention'], context_retention:[], semantic:['context_retention'], knowledge_record_host:['knowledge_records'], discovery_journal:['manifest','context_retention'], discovery_review:['discovery_journal'],
 graph:['context_graph'], cc:['manifest'], dependency_snapshot:['card_dependencies'],
 arp:['knowledge_record_host'], registered_collaboration:['agent_registry','budget','router','manifest','codex'], scaffold:['knowledge_records'], mdd:['plugin_sdk','tools'], diff:['knowledge_records'], validation:['diff'], gate:['pce','knowledge_records'], architecture:['knowledge_records'],
 pce:['card_dependencies','diff','knowledge_records','manifest'], dsr:['psr','pce','projection'], oam:['architecture','telemetry'],
 structural_view:['architecture'], operational_view:['telemetry'],
 metrics:['telemetry'], knowledge_bank:[],
};

function ownership(path){
 if(path==='packages')return {module:'Pacotes Órbita',source:path,version:`manifesto v${workspace.schemaVersion}`,runtime:null,projectedTo:workspace.runtimes.map(item=>item.id),packageVersions:workspace.sharedPackages.map(pkg=>({id:pkg.id,version:pkg.version}))};
 const pkg=workspace.sharedPackages.find(item=>path===item.path||path.startsWith(`${item.path}/`));
 const runtime=workspace.runtimes.find(item=>path===item.app||path.startsWith(`${item.app}/`));
 if(pkg) return {module:pkg.id,source:path,version:pkg.version,runtime:null,projectedTo:workspace.runtimes.filter(item=>pkg.files.some(file=>!file.runtimes||file.runtimes.includes(item.id))).map(item=>item.id)};
 if(runtime){
  const relative=path.slice(runtime.app.length+1);
  const projected=workspace.sharedPackages.flatMap(item=>item.files.filter(file=>file.target===relative&&(!file.runtimes||file.runtimes.includes(runtime.id))).map(file=>({item,file})))[0];
  if(projected) return {module:projected.item.id,source:`${projected.item.path}/${projected.file.source}`,version:projected.item.version,runtime:runtime.id,projectedTo:workspace.runtimes.filter(item=>!projected.file.runtimes||projected.file.runtimes.includes(item.id)).map(item=>item.id)};
  const surface=relative.startsWith('apps/web/')?'web':'api';
  return {module:`${runtime.id}/${surface}`,source:path,version:readJson(`${runtime.app}/apps/${surface}/package.json`).version||null,runtime:runtime.id,projectedTo:[]};
 }
 return {module:path.startsWith('tools/orbit')?'Orbit CLI':'Ecossistema Órbita',source:path,version:path.startsWith('tools/orbit')?readJson('package.json').version:null,runtime:null,projectedTo:[]};
}

const receiptConnections=readJson('Data Doc/GOAL_001_CONNECTION_OBSERVABILITY_EVIDENCE.json').instrumentedRelations;
const relationships=new Map();
for(const view of views)for(const path of view.paths)for(let index=1;index<path.length;index++){
 const from=path[index-1],to=path[index],id=`${from}>${to}`;
 if(!relationships.has(id))relationships.set(id,{id,from,to,type:'architectural-flow',views:[],instrumentation:Object.hasOwn(receiptConnections,id)?{mode:'receipt-window',measurement:receiptConnections[id]}:{mode:'not-directly-mapped',measurement:null}});
 const relation=relationships.get(id);if(!relation.views.includes(view.id))relation.views.push(view.id);
}
const relations=[...relationships.values()];

export const nodes=Object.fromEntries(entries.map(([id,label,status,original])=>{
 const evidence=currentSource(original,sources);
 const details=metadata.get(id);if(!details)throw new Error(`Metadados ausentes: ${id}`);
 const relatedEvidence=validationGroups.filter(([ids])=>ids.includes(id)).map(([,file])=>`Data Doc/${file}`);
 const incoming=relations.filter(item=>item.to===id).map(item=>item.from);
 const outgoing=relations.filter(item=>item.from===id).map(item=>item.to);
 const owner=ownership(evidence),observed=codeDependencies.components[id];
 const contracts=contractReferences[id]?.map(path=>currentSource(path,sources))||(statSync(new URL(owner.source,root)).isFile()?[owner.source]:[]);
 const dependencyCoverage=Object.hasOwn(knownDependencies,id)?'declared-and-observed':'observed-static';
 return [id,{id,label,acronym:acronyms[id]||null,status,evidence:evidence||null,...details,
  children:componentMetadata.filter(([,parent])=>parent===id).map(([child])=>child),
  ownership:owner,
  contracts,
  fundamentalRules:rulesFor(id),
  dependencyCoverage,dependencies:knownDependencies[id]||[],
  codeDependencyEvidence:observed ? {...observed,componentDependencies:(observed.componentDependencies||[]).map(({kind,componentIds,count})=>({kind,componentIds,count})),capturedAt:codeDependencies.capturedAt??null,sourceFingerprint:codeDependencies.sourceFingerprint} : null,
  incoming:[...new Set(incoming)],outgoing:[...new Set(outgoing)],
  validationEvidence:relatedEvidence,
  history:[{kind:'source-inventory',reference:inventoryReference},...relatedEvidence.map(reference=>({kind:'delivery-evidence',reference}))],
  instrumentation:{components:telemetryBindings[id]||[],mode:telemetryBindings[id]?'observed-events':'not-directly-mapped'},
 }];
}));

// Ownership hierarchy is an inventory relationship, not a runtime dependency.
const audit=codeDependencies.cycleAudit;
const dependencyAudit=audit?{sourceFingerprint:codeDependencies.sourceFingerprint,evidence:inventoryReference,sourceCycles:audit.sourceGraph.cycles,eagerCycles:audit.eagerGraph.cycles,layerViolations:audit.layerViolations.length,responsibilityCoverage:audit.responsibilityCoverage,computedModuleReview:codeDependencies.computedModuleReview??null}:null;
export const registry={schema:'orbit-architecture-registry/1',generatedFrom:'curated-source-evidence',nodes:Object.values(nodes),relations,views,dependencyAudit};
