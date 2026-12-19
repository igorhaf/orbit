# Diagramas arquiteturais do Órbita

Gerados de `tools/orbit/architecture/registry.mjs`. O estado dos nós indica cobertura de implementação, não saúde operacional em tempo real. `partial` e `planned` não comprovam execução.

## Ecossistema integral

```mermaid
flowchart LR
  core["Orbit Core\n(implemented)"]
  scaffold["Core Scaffold\n(implemented)"]
  products["Product Registry\n(implemented)"]
  workspace["Workspace\n(implemented)"]
  plugin_sdk["Plugin SDK / Registry\n(implemented)"]
  plugins["Plugins\n(implemented)"]
  gastro["Gastro Oceânica\n(implemented)"]
  rumo["Rumo\n(implemented)"]
  ui["Orbit UI\n(implemented)"]
  cli["Orbit CLI\n(implemented)"]
  forge["Forge\n(implemented)"]
  validation["Core Validation\n(implemented)"]
  core --> scaffold
  scaffold --> products
  products --> workspace
  core --> plugin_sdk
  plugin_sdk --> plugins
  plugins --> gastro
  plugins --> rumo
  ui --> workspace
  cli --> forge
  forge --> validation
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class core implemented
  class scaffold implemented
  class products implemented
  class workspace implemented
  class plugin_sdk implemented
  class plugins implemented
  class gastro implemented
  class rumo implemented
  class ui implemented
  class cli implemented
  class forge implemented
  class validation implemented
```

## Core, UI, CLI, Forge e Workspace

```mermaid
flowchart LR
  core["Orbit Core\n(implemented)"]
  scaffold["Core Scaffold\n(implemented)"]
  validation["Core Validation\n(implemented)"]
  plugin_sdk["Plugin SDK / Registry\n(implemented)"]
  forge["Forge\n(implemented)"]
  workspace["Workspace\n(implemented)"]
  ui["Orbit UI\n(implemented)"]
  cli["Orbit CLI\n(implemented)"]
  core --> scaffold
  scaffold --> validation
  core --> plugin_sdk
  plugin_sdk --> forge
  forge --> workspace
  ui --> workspace
  cli --> forge
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class core implemented
  class scaffold implemented
  class validation implemented
  class plugin_sdk implemented
  class forge implemented
  class workspace implemented
  class ui implemented
  class cli implemented
```

## Ambientes, runtimes e isolamento

```mermaid
flowchart LR
  dev["DEV\n(implemented)"]
  forge["Forge\n(implemented)"]
  postgres["PostgreSQL\n(implemented)"]
  prod["PROD\n(implemented)"]
  workspace["Workspace\n(implemented)"]
  control["Controle administrativo (Workspace)\n(implemented)"]
  products["Product Registry\n(implemented)"]
  rumo["Rumo\n(implemented)"]
  gastro["Gastro Oceânica\n(implemented)"]
  dev --> forge
  forge --> postgres
  prod --> workspace
  workspace --> postgres
  workspace --> control
  products --> rumo
  products --> gastro
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class dev implemented
  class forge implemented
  class postgres implemented
  class prod implemented
  class workspace implemented
  class control implemented
  class products implemented
  class rumo implemented
  class gastro implemented
```

## Ecossistema de plugins

```mermaid
flowchart LR
  core["Orbit Core\n(implemented)"]
  plugin_sdk["Plugin SDK / Registry\n(implemented)"]
  plugins["Plugins\n(implemented)"]
  cards["Cards Base\n(implemented)"]
  workspace_cards["Workspace Cards\n(implemented)"]
  task_cards["Rumo Tasks Cards\n(implemented)"]
  market_cards["Rumo Marketplace Cards\n(implemented)"]
  record_cards["Record Cards\n(implemented)"]
  olx["Rumo OLX\n(partial)"]
  core --> plugin_sdk
  plugin_sdk --> plugins
  plugins --> cards
  cards --> workspace_cards
  cards --> task_cards
  cards --> market_cards
  cards --> record_cards
  plugins --> olx
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class core implemented
  class plugin_sdk implemented
  class plugins implemented
  class cards implemented
  class workspace_cards implemented
  class task_cards implemented
  class market_cards implemented
  class record_cards implemented
  class olx partial
```

## Governança, Cards e versionamento

```mermaid
flowchart LR
  cards["Cards Base\n(implemented)"]
  workspace_cards["Workspace Cards\n(implemented)"]
  cvm["Card Version Manager\n(partial)"]
  card_succession["Sucessão de demandas\n(partial)"]
  task_cards["Rumo Tasks Cards\n(implemented)"]
  market_cards["Rumo Marketplace Cards\n(implemented)"]
  record_cards["Record Cards\n(implemented)"]
  cards --> workspace_cards
  workspace_cards --> cvm
  cvm --> card_succession
  cards --> task_cards
  task_cards --> cvm
  cards --> market_cards
  market_cards --> cvm
  cards --> record_cards
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class cards implemented
  class workspace_cards implemented
  class cvm partial
  class card_succession partial
  class task_cards implemented
  class market_cards implemented
  class record_cards implemented
```

## PSR, PCE e DSR

```mermaid
flowchart LR
  workspace_cards["Workspace Cards\n(implemented)"]
  cvm["Card Version Manager\n(partial)"]
  psr["Project State Registry\n(implemented)"]
  pce["Project Consistency Engine\n(partial)"]
  dsr["Desired State Reconciler\n(implemented)"]
  workspace["Workspace\n(implemented)"]
  forge["Forge\n(implemented)"]
  projection["Source Projection\n(implemented)"]
  cards["Cards Base\n(implemented)"]
  card_dependencies["Cards Dependency Store\n(partial)"]
  dependency_snapshot["Snapshot transitivo de dependências\n(implemented)"]
  orchestrator["Execution Orchestrator\n(partial)"]
  card_succession["Sucessão de demandas\n(partial)"]
  context_graph["Context Graph\n(implemented)"]
  knowledge_impact["Impacto de fontes de conhecimento\n(implemented)"]
  pcr["Project Context Registry\n(partial)"]
  diff["Diff Analyzer\n(partial)"]
  knowledge_records["Registros versionados de conhecimento\n(implemented)"]
  gate["Integration Gate\n(partial)"]
  manifest["Context Manifest\n(implemented)"]
  workspace_cards --> cvm
  cvm --> psr
  psr --> pce
  pce --> dsr
  dsr --> workspace
  workspace --> forge
  dsr --> projection
  cards --> card_dependencies
  card_dependencies --> pce
  card_dependencies --> dependency_snapshot
  dependency_snapshot --> orchestrator
  cvm --> card_succession
  card_succession --> pce
  context_graph --> knowledge_impact
  context_graph --> pce
  card_dependencies --> pcr
  pcr --> context_graph
  diff --> pce
  knowledge_records --> pce
  pce --> gate
  manifest --> pce
  pce --> cvm
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class workspace_cards implemented
  class cvm partial
  class psr implemented
  class pce partial
  class dsr implemented
  class workspace implemented
  class forge implemented
  class projection implemented
  class cards implemented
  class card_dependencies partial
  class dependency_snapshot implemented
  class orchestrator partial
  class card_succession partial
  class context_graph implemented
  class knowledge_impact implemented
  class pcr partial
  class diff partial
  class knowledge_records implemented
  class gate partial
  class manifest implemented
```

## PCR, CE, CC e Memory Engine

```mermaid
flowchart LR
  pcr["Project Context Registry\n(partial)"]
  ce["Context Engine\n(partial)"]
  cc["Context Compiler\n(implemented)"]
  manifest["Context Manifest\n(implemented)"]
  bridge["Context Bridge\n(implemented)"]
  memory["Memory Engine\n(implemented)"]
  historical_manifest["Manifestos de revisões anteriores\n(implemented)"]
  oke["Orbita Knowledge Engine\n(partial)"]
  knowledge_records["Registros versionados de conhecimento\n(implemented)"]
  knowledge_record_host["Recuperação de registros no contexto\n(implemented)"]
  context_retention["Knowledge Retention\n(implemented)"]
  semantic["Semantic Retrieval\n(implemented)"]
  discovery_journal["Discovery Journal\n(implemented)"]
  discovery_review["Discovery Review\n(implemented)"]
  pcr --> ce
  ce --> cc
  cc --> manifest
  manifest --> bridge
  memory --> ce
  historical_manifest --> memory
  oke --> ce
  knowledge_records --> knowledge_record_host
  knowledge_record_host --> ce
  context_retention --> memory
  context_retention --> historical_manifest
  context_retention --> knowledge_records
  context_retention --> semantic
  manifest --> discovery_journal
  discovery_journal --> discovery_review
  discovery_review --> oke
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class pcr partial
  class ce partial
  class cc implemented
  class manifest implemented
  class bridge implemented
  class memory implemented
  class historical_manifest implemented
  class oke partial
  class knowledge_records implemented
  class knowledge_record_host implemented
  class context_retention implemented
  class semantic implemented
  class discovery_journal implemented
  class discovery_review implemented
```

## Hybrid RAG, Versioned RAG e GraphRAG

```mermaid
flowchart LR
  index["Indexing Engine\n(partial)"]
  lexical["Lexical Retrieval\n(implemented)"]
  hybrid["Hybrid RAG\n(implemented)"]
  ce["Context Engine\n(partial)"]
  semantic["Semantic Retrieval\n(implemented)"]
  manifest["Context Manifest\n(implemented)"]
  versioned["Versioned RAG\n(implemented)"]
  context_graph["Context Graph\n(implemented)"]
  graph["GraphRAG\n(implemented)"]
  card_dependencies["Cards Dependency Store\n(partial)"]
  pcr["Project Context Registry\n(partial)"]
  knowledge_records["Registros versionados de conhecimento\n(implemented)"]
  plugins["Plugins\n(implemented)"]
  index --> lexical
  lexical --> hybrid
  hybrid --> ce
  index --> semantic
  semantic --> hybrid
  manifest --> versioned
  versioned --> ce
  context_graph --> graph
  graph --> hybrid
  semantic --> graph
  graph --> ce
  card_dependencies --> pcr
  pcr --> context_graph
  knowledge_records --> context_graph
  plugins --> context_graph
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class index partial
  class lexical implemented
  class hybrid implemented
  class ce partial
  class semantic implemented
  class manifest implemented
  class versioned implemented
  class context_graph implemented
  class graph implemented
  class card_dependencies partial
  class pcr partial
  class knowledge_records implemented
  class plugins implemented
```

## Agent Registry e resolução

```mermaid
flowchart LR
  workspace_cards["Workspace Cards\n(implemented)"]
  arp["Agent Resolution Pipeline\n(partial)"]
  agent_registry["Agent Registry\n(partial)"]
  orchestrator["Execution Orchestrator\n(partial)"]
  pcr["Project Context Registry\n(partial)"]
  knowledge_records["Registros versionados de conhecimento\n(implemented)"]
  knowledge_record_host["Recuperação de registros no contexto\n(implemented)"]
  workspace["Workspace\n(implemented)"]
  operational_agents["Agentes operacionais\n(implemented)"]
  forge["Forge\n(implemented)"]
  rumo["Rumo\n(implemented)"]
  workspace_cards --> arp
  arp --> agent_registry
  agent_registry --> orchestrator
  pcr --> arp
  knowledge_records --> knowledge_record_host
  knowledge_record_host --> arp
  workspace --> operational_agents
  forge --> operational_agents
  rumo --> operational_agents
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class workspace_cards implemented
  class arp partial
  class agent_registry partial
  class orchestrator partial
  class pcr partial
  class knowledge_records implemented
  class knowledge_record_host implemented
  class workspace implemented
  class operational_agents implemented
  class forge implemented
  class rumo implemented
```

## Router, orçamento e compactação

```mermaid
flowchart LR
  arp["Agent Resolution Pipeline\n(partial)"]
  router["Model Router\n(partial)"]
  budget["Token Budget Manager\n(implemented)"]
  compactor["Context Compactor\n(partial)"]
  orchestrator["Execution Orchestrator\n(partial)"]
  evals["Evals de agentes, modelos e contexto\n(partial)"]
  arp --> router
  router --> budget
  budget --> compactor
  compactor --> orchestrator
  evals --> router
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class arp partial
  class router partial
  class budget implemented
  class compactor partial
  class orchestrator partial
  class evals partial
```

## Orquestração e Codex Bridge

```mermaid
flowchart LR
  workspace_cards["Workspace Cards\n(implemented)"]
  workspace["Workspace\n(implemented)"]
  forge["Forge\n(implemented)"]
  orchestrator["Execution Orchestrator\n(partial)"]
  codex["Codex Bridge\n(implemented)"]
  tools["Local Tool Executor\n(implemented)"]
  card_dependencies["Cards Dependency Store\n(partial)"]
  dependency_snapshot["Snapshot transitivo de dependências\n(implemented)"]
  workspace_cards --> workspace
  workspace --> forge
  forge --> orchestrator
  orchestrator --> codex
  codex --> tools
  card_dependencies --> dependency_snapshot
  dependency_snapshot --> orchestrator
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class workspace_cards implemented
  class workspace implemented
  class forge implemented
  class orchestrator partial
  class codex implemented
  class tools implemented
  class card_dependencies partial
  class dependency_snapshot implemented
```

## Ferramentas, adapters e MCP

```mermaid
flowchart LR
  orchestrator["Execution Orchestrator\n(partial)"]
  tools["Local Tool Executor\n(implemented)"]
  external["Serviços externos\n(implemented)"]
  cc["Context Compiler\n(implemented)"]
  manifest["Context Manifest\n(implemented)"]
  bridge["Context Bridge\n(implemented)"]
  mcp["MCP Adapter\n(partial)"]
  codex["Codex Bridge\n(implemented)"]
  orchestrator --> tools
  tools --> external
  cc --> manifest
  manifest --> bridge
  bridge --> mcp
  mcp --> codex
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class orchestrator partial
  class tools implemented
  class external implemented
  class cc implemented
  class manifest implemented
  class bridge implemented
  class mcp partial
  class codex implemented
```

## MDD, Diff Analyzer e conciliação

```mermaid
flowchart LR
  workspace_cards["Workspace Cards\n(implemented)"]
  forge["Forge\n(implemented)"]
  tools["Local Tool Executor\n(implemented)"]
  mdd["Model-Driven Development\n(implemented)"]
  diff["Diff Analyzer\n(partial)"]
  gate["Integration Gate\n(partial)"]
  plugin_sdk["Plugin SDK / Registry\n(implemented)"]
  projection["Source Projection\n(implemented)"]
  workspace_cards --> forge
  forge --> tools
  tools --> mdd
  mdd --> diff
  diff --> gate
  plugin_sdk --> projection
  projection --> diff
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class workspace_cards implemented
  class forge implemented
  class tools implemented
  class mdd implemented
  class diff partial
  class gate partial
  class plugin_sdk implemented
  class projection implemented
```

## Validação, gate, Git e releases

```mermaid
flowchart LR
  diff["Diff Analyzer\n(partial)"]
  validation["Core Validation\n(implemented)"]
  gate["Integration Gate\n(partial)"]
  git["Git / Releases\n(implemented)"]
  projection["Source Projection\n(implemented)"]
  products["Product Registry\n(implemented)"]
  evals["Evals de agentes, modelos e contexto\n(partial)"]
  api_supervisor["Supervisor de APIs de desenvolvimento\n(implemented)"]
  dev["DEV\n(implemented)"]
  prod["PROD\n(implemented)"]
  diff --> validation
  validation --> gate
  gate --> git
  git --> projection
  projection --> products
  validation --> evals
  projection --> api_supervisor
  api_supervisor --> dev
  api_supervisor --> prod
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class diff partial
  class validation implemented
  class gate partial
  class git implemented
  class projection implemented
  class products implemented
  class evals partial
  class api_supervisor implemented
  class dev implemented
  class prod implemented
```

## KR, OKE e Architecture Registry

```mermaid
flowchart LR
  workspace_cards["Workspace Cards\n(implemented)"]
  kr["Knowledge Reconciliation\n(partial)"]
  knowledge_records["Registros versionados de conhecimento\n(implemented)"]
  oke["Orbita Knowledge Engine\n(partial)"]
  architecture["Architecture Registry\n(partial)"]
  knowledge_record_host["Recuperação de registros no contexto\n(implemented)"]
  ce["Context Engine\n(partial)"]
  git["Git / Releases\n(implemented)"]
  manifest["Context Manifest\n(implemented)"]
  tests_evidence["Testes e evidências\n(implemented)"]
  card_dependencies["Cards Dependency Store\n(partial)"]
  pcr["Project Context Registry\n(partial)"]
  context_graph["Context Graph\n(implemented)"]
  discovery_journal["Discovery Journal\n(implemented)"]
  discovery_review["Discovery Review\n(implemented)"]
  scaffold["Core Scaffold\n(implemented)"]
  diff["Diff Analyzer\n(partial)"]
  validation["Core Validation\n(implemented)"]
  gate["Integration Gate\n(partial)"]
  workspace_cards --> kr
  kr --> knowledge_records
  knowledge_records --> oke
  oke --> architecture
  knowledge_records --> knowledge_record_host
  knowledge_record_host --> ce
  git --> kr
  manifest --> oke
  tests_evidence --> kr
  card_dependencies --> pcr
  pcr --> context_graph
  context_graph --> ce
  discovery_journal --> discovery_review
  discovery_review --> oke
  oke --> pcr
  knowledge_records --> scaffold
  knowledge_records --> diff
  diff --> validation
  knowledge_records --> gate
  knowledge_records --> architecture
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class workspace_cards implemented
  class kr partial
  class knowledge_records implemented
  class oke partial
  class architecture partial
  class knowledge_record_host implemented
  class ce partial
  class git implemented
  class manifest implemented
  class tests_evidence implemented
  class card_dependencies partial
  class pcr partial
  class context_graph implemented
  class discovery_journal implemented
  class discovery_review implemented
  class scaffold implemented
  class diff partial
  class validation implemented
  class gate partial
```

## OAM e telemetria

```mermaid
flowchart LR
  core["Orbit Core\n(implemented)"]
  forge["Forge\n(implemented)"]
  telemetry["Telemetry Engine\n(partial)"]
  oam["Orbita Architecture Monitor\n(partial)"]
  workspace["Workspace\n(implemented)"]
  workspace_remote_runs["Execuções remotas do Workspace\n(partial)"]
  workspace_native_runs["Execuções locais do Workspace\n(partial)"]
  rumo_native_runs["Execuções locais do Rumo\n(partial)"]
  gastro_native_runs["Execuções locais do Gastro\n(partial)"]
  orchestrator["Execution Orchestrator\n(partial)"]
  controlled_recovery["Recuperação controlada\n(implemented)"]
  prompt_engine["Prompt Engine\n(partial)"]
  delivery["Delivery Pipeline\n(partial)"]
  card_dependencies["Cards Dependency Store\n(partial)"]
  card_succession["Sucessão de demandas\n(partial)"]
  bridge["Context Bridge\n(implemented)"]
  cc["Context Compiler\n(implemented)"]
  memory["Memory Engine\n(implemented)"]
  discovery_journal["Discovery Journal\n(implemented)"]
  discovery_review["Discovery Review\n(implemented)"]
  dsr["Desired State Reconciler\n(implemented)"]
  semantic["Semantic Retrieval\n(implemented)"]
  psr["Project State Registry\n(implemented)"]
  kr["Knowledge Reconciliation\n(partial)"]
  oke["Orbita Knowledge Engine\n(partial)"]
  diff["Diff Analyzer\n(partial)"]
  architecture["Architecture Registry\n(partial)"]
  dashboard["Dashboard\n(implemented)"]
  rumo["Rumo\n(implemented)"]
  gastro["Gastro Oceânica\n(implemented)"]
  core --> forge
  forge --> telemetry
  telemetry --> oam
  oam --> workspace
  workspace_remote_runs --> telemetry
  workspace_native_runs --> telemetry
  rumo_native_runs --> telemetry
  gastro_native_runs --> telemetry
  orchestrator --> telemetry
  controlled_recovery --> telemetry
  prompt_engine --> telemetry
  delivery --> telemetry
  card_dependencies --> telemetry
  card_succession --> telemetry
  bridge --> telemetry
  cc --> telemetry
  memory --> telemetry
  discovery_journal --> telemetry
  discovery_review --> telemetry
  dsr --> telemetry
  semantic --> telemetry
  psr --> telemetry
  kr --> telemetry
  oke --> telemetry
  diff --> telemetry
  architecture --> oam
  oam --> dashboard
  forge --> dashboard
  rumo --> dashboard
  workspace --> dashboard
  gastro --> dashboard
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class core implemented
  class forge implemented
  class telemetry partial
  class oam partial
  class workspace implemented
  class workspace_remote_runs partial
  class workspace_native_runs partial
  class rumo_native_runs partial
  class gastro_native_runs partial
  class orchestrator partial
  class controlled_recovery implemented
  class prompt_engine partial
  class delivery partial
  class card_dependencies partial
  class card_succession partial
  class bridge implemented
  class cc implemented
  class memory implemented
  class discovery_journal implemented
  class discovery_review implemented
  class dsr implemented
  class semantic implemented
  class psr implemented
  class kr partial
  class oke partial
  class diff partial
  class architecture partial
  class dashboard implemented
  class rumo implemented
  class gastro implemented
```

## Demanda ao conhecimento

```mermaid
flowchart LR
  workspace_cards["Workspace Cards\n(implemented)"]
  cvm["Card Version Manager\n(partial)"]
  psr["Project State Registry\n(implemented)"]
  pce["Project Consistency Engine\n(partial)"]
  dsr["Desired State Reconciler\n(implemented)"]
  pcr["Project Context Registry\n(partial)"]
  ce["Context Engine\n(partial)"]
  hybrid["Hybrid RAG\n(implemented)"]
  cc["Context Compiler\n(implemented)"]
  arp["Agent Resolution Pipeline\n(partial)"]
  router["Model Router\n(partial)"]
  budget["Token Budget Manager\n(implemented)"]
  orchestrator["Execution Orchestrator\n(partial)"]
  tools["Local Tool Executor\n(implemented)"]
  codex["Codex Bridge\n(implemented)"]
  diff["Diff Analyzer\n(partial)"]
  validation["Core Validation\n(implemented)"]
  gate["Integration Gate\n(partial)"]
  git["Git / Releases\n(implemented)"]
  kr["Knowledge Reconciliation\n(partial)"]
  oke["Orbita Knowledge Engine\n(partial)"]
  architecture["Architecture Registry\n(partial)"]
  oam["Orbita Architecture Monitor\n(partial)"]
  workspace["Workspace\n(implemented)"]
  card_dependencies["Cards Dependency Store\n(partial)"]
  dependency_snapshot["Snapshot transitivo de dependências\n(implemented)"]
  context_graph["Context Graph\n(implemented)"]
  graph["GraphRAG\n(implemented)"]
  workspace_cards --> cvm
  cvm --> psr
  psr --> pce
  pce --> dsr
  dsr --> pcr
  pcr --> ce
  ce --> hybrid
  hybrid --> cc
  cc --> arp
  arp --> router
  router --> budget
  budget --> orchestrator
  orchestrator --> tools
  tools --> codex
  codex --> diff
  diff --> validation
  validation --> gate
  gate --> git
  git --> kr
  kr --> oke
  oke --> architecture
  architecture --> oam
  oam --> workspace
  cc --> orchestrator
  tools --> validation
  validation --> kr
  card_dependencies --> dependency_snapshot
  dependency_snapshot --> orchestrator
  card_dependencies --> pcr
  pcr --> context_graph
  context_graph --> graph
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class workspace_cards implemented
  class cvm partial
  class psr implemented
  class pce partial
  class dsr implemented
  class pcr partial
  class ce partial
  class hybrid implemented
  class cc implemented
  class arp partial
  class router partial
  class budget implemented
  class orchestrator partial
  class tools implemented
  class codex implemented
  class diff partial
  class validation implemented
  class gate partial
  class git implemented
  class kr partial
  class oke partial
  class architecture partial
  class oam partial
  class workspace implemented
  class card_dependencies partial
  class dependency_snapshot implemented
  class context_graph implemented
  class graph implemented
```

## Fluxo anexo 1 · Camadas

```mermaid
flowchart LR
  presentation["Apresentação Next.js / React\n(partial)"]
  api_layer["API NestJS\n(implemented)"]
  use_cases["Aplicação / casos de uso\n(partial)"]
  domain["Domínio / regras de negócio\n(partial)"]
  ports["Portas e contratos públicos\n(partial)"]
  adapters["Adaptadores\n(partial)"]
  infrastructure["Infraestrutura\n(partial)"]
  postgres["PostgreSQL\n(implemented)"]
  external["Serviços externos\n(implemented)"]
  presentation --> api_layer
  api_layer --> use_cases
  use_cases --> domain
  domain --> ports
  ports --> adapters
  adapters --> infrastructure
  infrastructure --> postgres
  infrastructure --> external
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class presentation partial
  class api_layer implemented
  class use_cases partial
  class domain partial
  class ports partial
  class adapters partial
  class infrastructure partial
  class postgres implemented
  class external implemented
```

## Fluxo anexo 2 · OKE e contexto

```mermaid
flowchart LR
  git["Git / Releases\n(implemented)"]
  oke["Orbita Knowledge Engine\n(partial)"]
  memory["Memory Engine\n(implemented)"]
  ce["Context Engine\n(partial)"]
  cc["Context Compiler\n(implemented)"]
  manifest["Context Manifest\n(implemented)"]
  bridge["Context Bridge\n(implemented)"]
  mcp["MCP Adapter\n(partial)"]
  agent_registry["Agent Registry\n(partial)"]
  index["Indexing Engine\n(partial)"]
  lexical["Lexical Retrieval\n(implemented)"]
  versioned["Versioned RAG\n(implemented)"]
  context_graph["Context Graph\n(implemented)"]
  graph["GraphRAG\n(implemented)"]
  pcr["Project Context Registry\n(partial)"]
  knowledge_records["Registros versionados de conhecimento\n(implemented)"]
  knowledge_record_host["Recuperação de registros no contexto\n(implemented)"]
  card_dependencies["Cards Dependency Store\n(partial)"]
  discovery_review["Discovery Review\n(implemented)"]
  git --> oke
  oke --> memory
  memory --> ce
  ce --> cc
  cc --> manifest
  manifest --> bridge
  bridge --> mcp
  mcp --> agent_registry
  oke --> index
  index --> lexical
  lexical --> ce
  oke --> versioned
  versioned --> ce
  oke --> context_graph
  context_graph --> graph
  graph --> ce
  oke --> pcr
  pcr --> cc
  knowledge_records --> knowledge_record_host
  knowledge_record_host --> ce
  card_dependencies --> pcr
  pcr --> context_graph
  discovery_review --> oke
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class git implemented
  class oke partial
  class memory implemented
  class ce partial
  class cc implemented
  class manifest implemented
  class bridge implemented
  class mcp partial
  class agent_registry partial
  class index partial
  class lexical implemented
  class versioned implemented
  class context_graph implemented
  class graph implemented
  class pcr partial
  class knowledge_records implemented
  class knowledge_record_host implemented
  class card_dependencies partial
  class discovery_review implemented
```

## Fluxo anexo 3 · Resolução e execução

```mermaid
flowchart LR
  acceptance["Card e critérios de aceite\n(partial)"]
  arp["Agent Resolution Pipeline\n(partial)"]
  agent_authorization["Agente cadastrado e autorizado\n(partial)"]
  orchestrator["Execution Orchestrator\n(partial)"]
  router["Model Router\n(partial)"]
  budget["Token Budget Manager\n(implemented)"]
  compactor["Context Compactor\n(partial)"]
  independent_validation["Validação independente\n(partial)"]
  manual["Seleção manual\n(partial)"]
  deterministic["Regras determinísticas\n(partial)"]
  semantic_suggestion["Sugestão semântica\n(partial)"]
  prior_agent["Agente da versão anterior\n(partial)"]
  default_agent["Padrão da plataforma / quadro\n(partial)"]
  fallback["Fallback ou intervenção\n(partial)"]
  controlled_recovery["Recuperação controlada\n(implemented)"]
  agent_registry["Agent Registry\n(partial)"]
  acceptance --> arp
  arp --> agent_authorization
  agent_authorization --> orchestrator
  orchestrator --> router
  router --> budget
  budget --> compactor
  compactor --> independent_validation
  manual --> arp
  deterministic --> arp
  semantic_suggestion --> arp
  prior_agent --> arp
  default_agent --> arp
  agent_authorization --> fallback
  independent_validation --> controlled_recovery
  controlled_recovery --> orchestrator
  controlled_recovery --> router
  controlled_recovery --> agent_registry
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class acceptance partial
  class arp partial
  class agent_authorization partial
  class orchestrator partial
  class router partial
  class budget implemented
  class compactor partial
  class independent_validation partial
  class manual partial
  class deterministic partial
  class semantic_suggestion partial
  class prior_agent partial
  class default_agent partial
  class fallback partial
  class controlled_recovery implemented
  class agent_registry partial
```

## Fluxo anexo 4 · Reconciliação de conhecimento

```mermaid
flowchart LR
  acceptance["Card e critérios de aceite\n(partial)"]
  kr["Knowledge Reconciliation\n(partial)"]
  knowledge_records["Registros versionados de conhecimento\n(implemented)"]
  oke["Orbita Knowledge Engine\n(partial)"]
  architecture["Architecture Registry\n(partial)"]
  diff["Diff Analyzer\n(partial)"]
  tests_evidence["Testes e evidências\n(implemented)"]
  git["Git / Releases\n(implemented)"]
  knowledge_bank["Banco de conhecimento OKE\n(implemented)"]
  rumo["Rumo\n(implemented)"]
  gastro["Gastro Oceânica\n(implemented)"]
  acceptance --> kr
  kr --> knowledge_records
  knowledge_records --> oke
  oke --> architecture
  diff --> kr
  tests_evidence --> kr
  git --> kr
  oke --> knowledge_bank
  oke --> rumo
  oke --> gastro
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class acceptance partial
  class kr partial
  class knowledge_records implemented
  class oke partial
  class architecture partial
  class diff partial
  class tests_evidence implemented
  class git implemented
  class knowledge_bank implemented
  class rumo implemented
  class gastro implemented
```

## Fluxo anexo 5 · OAM

```mermaid
flowchart LR
  core_events["Contratos de eventos do Core\n(partial)"]
  monitored_components["Componentes monitorados\n(partial)"]
  telemetry["Telemetry Engine\n(partial)"]
  metrics["Agregação de métricas\n(partial)"]
  oam["Orbita Architecture Monitor\n(partial)"]
  structural_view["Visão estrutural\n(partial)"]
  workspace["Workspace\n(implemented)"]
  arp["Agent Resolution Pipeline\n(partial)"]
  operational_agents["Agentes operacionais\n(implemented)"]
  workspace_remote_runs["Execuções remotas do Workspace\n(partial)"]
  workspace_native_runs["Execuções locais do Workspace\n(partial)"]
  rumo_native_runs["Execuções locais do Rumo\n(partial)"]
  gastro_native_runs["Execuções locais do Gastro\n(partial)"]
  architecture["Architecture Registry\n(partial)"]
  operational_view["Visão operacional\n(partial)"]
  core_events --> monitored_components
  monitored_components --> telemetry
  telemetry --> metrics
  metrics --> oam
  oam --> structural_view
  structural_view --> workspace
  arp --> telemetry
  operational_agents --> telemetry
  workspace_remote_runs --> telemetry
  workspace_native_runs --> telemetry
  rumo_native_runs --> telemetry
  gastro_native_runs --> telemetry
  architecture --> oam
  oam --> operational_view
  operational_view --> workspace
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class core_events partial
  class monitored_components partial
  class telemetry partial
  class metrics partial
  class oam partial
  class structural_view partial
  class workspace implemented
  class arp partial
  class operational_agents implemented
  class workspace_remote_runs partial
  class workspace_native_runs partial
  class rumo_native_runs partial
  class gastro_native_runs partial
  class architecture partial
  class operational_view partial
```

## Fluxo anexo 6 · Plugins

```mermaid
flowchart LR
  core["Orbit Core\n(implemented)"]
  plugin_sdk["Plugin SDK / Registry\n(implemented)"]
  plugins["Plugins\n(implemented)"]
  cards["Cards Base\n(implemented)"]
  workspace_cards["Workspace Cards\n(implemented)"]
  task_cards["Rumo Tasks Cards\n(implemented)"]
  market_cards["Rumo Marketplace Cards\n(implemented)"]
  olx["Rumo OLX\n(partial)"]
  record_cards["Record Cards\n(implemented)"]
  vault["Vault\n(implemented)"]
  settings["Settings\n(implemented)"]
  spider["External Project Spider\n(partial)"]
  notifications["Notifications\n(implemented)"]
  core --> plugin_sdk
  plugin_sdk --> plugins
  plugins --> cards
  cards --> workspace_cards
  cards --> task_cards
  cards --> market_cards
  market_cards --> olx
  cards --> record_cards
  plugins --> vault
  plugins --> settings
  plugins --> spider
  spider --> olx
  plugins --> notifications
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class core implemented
  class plugin_sdk implemented
  class plugins implemented
  class cards implemented
  class workspace_cards implemented
  class task_cards implemented
  class market_cards implemented
  class olx partial
  class record_cards implemented
  class vault implemented
  class settings implemented
  class spider partial
  class notifications implemented
```

## Fluxo anexo 7 · Rumo

```mermaid
flowchart LR
  rumo["Rumo\n(implemented)"]
  rumo_calendar["Calendário Rumo\n(implemented)"]
  rumo_notebooks["Cadernos Rumo\n(implemented)"]
  rumo_planner["Planejador Rumo\n(partial)"]
  rumo_tasks["Tasks Rumo\n(implemented)"]
  task_cards["Rumo Tasks Cards\n(implemented)"]
  rumo_marketplace["Marketplace Rumo\n(implemented)"]
  market_cards["Rumo Marketplace Cards\n(implemented)"]
  olx["Rumo OLX\n(partial)"]
  operational_agents["Agentes operacionais\n(implemented)"]
  rumo_nutrition["Agente nutricional\n(partial)"]
  rumo_finance["Pluggy / finanças\n(partial)"]
  rumo --> rumo_calendar
  rumo --> rumo_notebooks
  rumo --> rumo_planner
  rumo --> rumo_tasks
  rumo_tasks --> task_cards
  rumo --> rumo_marketplace
  rumo_marketplace --> market_cards
  market_cards --> olx
  rumo --> operational_agents
  operational_agents --> rumo_nutrition
  operational_agents --> rumo_finance
  operational_agents --> rumo_tasks
  operational_agents --> rumo_marketplace
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class rumo implemented
  class rumo_calendar implemented
  class rumo_notebooks implemented
  class rumo_planner partial
  class rumo_tasks implemented
  class task_cards implemented
  class rumo_marketplace implemented
  class market_cards implemented
  class olx partial
  class operational_agents implemented
  class rumo_nutrition partial
  class rumo_finance partial
```

## Fluxo anexo 8 · OLX

```mermaid
flowchart LR
  rumo_marketplace["Marketplace Rumo\n(implemented)"]
  olx_controller["Rumo OLX Controller\n(partial)"]
  olx_ledger["Operation Ledger\n(partial)"]
  olx_worker["OLX Worker\n(partial)"]
  olx_browser["Browser Adapter\n(partial)"]
  olx_session["Sessão cifrada\n(partial)"]
  olx_https["Spider HTTPS\n(partial)"]
  olx_snapshot["Snapshot externo\n(partial)"]
  notifications["Notifications\n(implemented)"]
  olx_chat["Chat Service\n(partial)"]
  olx_webhook["Webhook OLX\n(partial)"]
  olx_official["API oficial OLX\n(partial)"]
  olx_oauth["OAuth OLX\n(partial)"]
  rumo_marketplace --> olx_controller
  olx_controller --> olx_ledger
  olx_ledger --> olx_worker
  olx_worker --> olx_browser
  olx_browser --> olx_session
  olx_worker --> olx_https
  olx_https --> olx_snapshot
  olx_snapshot --> notifications
  olx_controller --> olx_chat
  olx_chat --> olx_webhook
  olx_webhook --> olx_official
  olx_controller --> olx_oauth
  olx_oauth --> olx_official
  classDef implemented fill:#dcfff1,stroke:#22a06b,color:#172b4d
  classDef partial fill:#fff7d6,stroke:#f5cd47,color:#172b4d
  classDef planned fill:#f1f2f4,stroke:#8590a2,color:#172b4d
  class rumo_marketplace implemented
  class olx_controller partial
  class olx_ledger partial
  class olx_worker partial
  class olx_browser partial
  class olx_session partial
  class olx_https partial
  class olx_snapshot partial
  class notifications implemented
  class olx_chat partial
  class olx_webhook partial
  class olx_official partial
  class olx_oauth partial
```

