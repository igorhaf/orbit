# Inventário do Core e dos plugins Orbita

**Snapshot do código:** 30 nov 2026
**Fonte:** catálogo estático Orbit, composições de `main.ts`, definições de plugins e `orbit.workspace.json`.
**Escopo:** catálogo funcional revisado após a migração das capacidades administrativas do Control para o Workspace; inclui os seis runtimes ativos listados em `orbit.workspace.json`.

**Versões dos plugins:** o catálogo declara `1.0.0` para a maioria. As exceções deste snapshot são `codex-ide 2.3.0`, `project-boards 1.1.0`, `gastro-clinic 1.4.0`, `gastro-finance 1.7.0`, `gastro-inventory 1.3.0`, `gastro-reports 1.3.0`, `safdoulas-governance 1.1.0`, `safdoulas-processes 1.1.0`, `safdoulas-registry 1.1.0` e `suinda-learning 1.1.0`, `environment-management 1.1.0` e `platform-operations 1.1.0`.

> **Atualização de 30/11/2026:** Orbita Control foi descontinuado e removido de `products/`, do catálogo de runtimes e do banco do Workspace. Os sete cards do antigo quadro Control foram preservados no Backlog do quadro Workspace. Operações administrativas são próprias do Workspace; não existe plugin `control-console`. A tabela foi revisada para refletir essa composição; se uma seção histórica ainda citar Control como componente ativo, prevalece a atualização deste parágrafo e o relatório da migração.

## Como ler este inventário

- **Core** são contratos e serviços comuns usados pelos produtos: identidade, autorização, cartões, persistência, execução e contexto.
- **Plugin** é uma capacidade que pode ser composta, autorizada, instalada ou desativada separadamente. Estar implementado dentro de `packages/orbit-core` não o transforma automaticamente em Core.
- **Plugin base** significa que outro plugin declara dependência direta dele. A coluna lista esses dependentes.
- **Herdado de** reproduz somente o `parentPlugin` declarado. Dependência sem `parentPlugin` aparece em **Dependências**, mas não é tratada como herança.
- **Registrado no runtime** significa que o catálogo encontrou uma chamada de registro no código daquele ambiente. Isso não confirma instalação, ativação ou configuração no banco isolado do ambiente. O estado efetivo pode depender do banco e de políticas do host.
- Os códigos dos runtimes são: **F** Forge (`dev`), **W** Workspace (`prod`), **S** Safdoulas, **U** Suindá, **G** Gastro Oceânica e **R** Rumo.

## Core

O Core de runtime declara compatibilidade `1.0.0`, API de plugins `1` e formato de release `1`. O pacote de fontes compartilhadas está em `@orbit/core-source 1.17.144`; esse número identifica a projeção de fontes e não substitui a versão de compatibilidade do Core. O inventário abaixo agrupa as capacidades funcionais presentes nas fontes compartilhadas e nos contratos dos seis hosts.

| Recurso | O que é | Efeito no sistema |
| --- | --- | --- |
| Host HTTP e contratos da API | Inicialização do host, rotas, formatos de resposta e tratamento de erros. | Integra interface, plugins e clientes externos por contratos comuns. |
| Registro e SDK de plugins | Registro de plugins, validação de identificadores, contratos, dependências, extensões e ações. | Controla descoberta, instalação, ativação e composição de capacidades. |
| Compatibilidade de Core | Versões suportadas, API de plugins, dependências e validação entre runtimes. | Bloqueia composições incompatíveis e permite que Forge seja o ponto de integração. |
| Identidade, sessões e autenticação | Login, sessão, convites, recuperação e alteração de credenciais, fatores adicionais e login social. | Define quem está usando cada produto e protege as rotas autenticadas. |
| Autorização e RBAC | Permissões globais, de workspace e de recurso; políticas de acesso e auditoria de decisões. | Restringe ações conforme papel e escopo real, inclusive em chamadas diretas à API. |
| Perfis ROOT e simulação | Identidade ROOT, perfis globais e contexto demonstrativo isolado por produto. | Permite administrar e demonstrar papéis sem usar dados reais de outros produtos. |
| Workspaces, membros e isolamento | Identidade de workspace, relações de membro e escopos de dados. | Separa organizações, participantes e dados por produto e banco. |
| Quadros, listas e cartões | Entidades e operações comuns de organização, movimentação, arquivamento e consulta de cartões. | Sustenta os fluxos de trabalho compartilhados entre produtos. |
| Revisão e histórico de cards | Revisão monotônica do título e da descrição, snapshots, hashes e comparação de freshness. | Evita sobrescrever uma versão concorrente e registra a evolução do card. Não versiona automaticamente todos os anexos e metadados. |
| Comentários, checklists e anexos | Operações comuns de colaboração e conteúdo associado aos cartões. | Registra decisões, tarefas menores e arquivos ligados ao trabalho. |
| Contextos e referências de cards | Associações explícitas entre cartões e resolução de referências para execução. | Reutiliza contexto autorizado sem transformar associação em hierarquia implícita. |
| Extensões de cards | Campos de layout, tipos, slots, dados por plugin e renderizadores declarados. | Permite personalizar cards sem inserir todas as regras de negócio no host. |
| Notificações e eventos Orbit | Publicação de eventos autenticados, notificações e atualizações em tempo real. | Propaga mudanças para a interface e integrações inscritas. |
| Execuções e filas | Criação e acompanhamento de runs, supervisão de processos, cancelamento e resultados. | Coordena trabalho assíncrono e mantém estado e evidência por execução. O provider de IA é um plugin. |
| Coordenação de escrita | Leases e coordenação física das filas de execução e operações protegidas. | Evita escritores concorrentes nas filas integradas e interrompe diante de ownership incerto. Não é isolamento universal do sistema de arquivos. |
| Escopo de escrita e verificações | Regras de caminhos autorizados e verificações posteriores à execução. | Rejeita alterações fora do escopo configurado e falhas nos checks obrigatórios. |
| Worktrees isoladas | Adaptadores do host para checkouts de execução identificados por run e commit-base. | Oferece isolamento opt-in quando o host o fornece; não autoriza integração ou descarte automático. |
| Registro e compilação de contexto | Seleção de fontes, manifesto versionado, orçamento e entrega rastreável ao run. | Explica que material foi selecionado e entregue, preservando versões e proveniência. |
| Context Bridge e recuperação lexical | Consultas read-only a fontes autorizadas, recuperação lexical e registro de proveniência. | Dá acesso dinâmico limitado a contexto permitido; cache ou hash não concedem acesso. |
| Discovery Journal e revisão | Captura propostas vinculadas a execuções e fluxo de revisão. | Preserva descobertas como propostas; não as aprova nem injeta automaticamente em outros cards. |
| Segurança de dados e segredos | Criptografia, proteção de dados, gestão de chaves e redatores de informação sensível. | Protege credenciais e conteúdos sensíveis em repouso e em fluxos de integração. Cofre como produto é plugin. |
| Limites, diagnósticos e monitoramento | Rate limits, diagnósticos de ferramentas, logs e métricas de operação. | Limita abuso e ajuda a localizar falhas sem substituir telemetria de cada integração. |
| Backups e migrações | Infraestrutura comum de backup, criptografia e evolução do schema. | Permite recuperar dados e aplicar mudanças persistentes mantendo bancos isolados. |
| Instruções de arquitetura Orbit | Contrato de orientação do runtime injetado nas execuções por cartão e no painel Codex. | Mantém políticas arquiteturais disponíveis para os fluxos que usam IA. |

**Tamanho do pacote fonte neste snapshot:** 294 arquivos em `packages/orbit-core/src` e 19 migrations em `packages/orbit-core/sql/migrations`. Os números incluem implementações de plugins e testes do pacote; a tabela descreve recursos funcionais, não uma contagem de arquivos por recurso.

## Plugins

### Plugins compartilhados e transversais

| Plugin | Resumo e efeito | Base e dependentes diretos | Dependências | Herdado de | Runtimes registrados |
| --- | --- | --- | --- | --- | --- |
| `ai` — Inteligência artificial | Provider e assistência de IA: geração de texto e recursos de IA conectados por plugins. | **Base:** Alexa, Codex IDE, Meta WhatsApp, Desenvolvimento de software, Assistente Suindá. | — | — | F, W, U, G, R |
| `alexa-orbit` — Alexa · Orbita por voz | Integração de voz Alexa com ações Orbit, conforme configuração e permissões. | Não. | `ai` | — | F, W, U, G, R |
| `annotations` — Anotações | Superfície de anotações criada a partir da capacidade de Cadernos. | Não. | `notebooks` | `notebooks` | F, G |
| `assessments` — Matrizes de avaliação | Registros e fluxos de avaliação estruturada. | Base: Avaliação SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `audit-history` — Auditoria verificável | Histórico e trilha de auditoria de eventos de negócio. | Não. | `versioned-records` | — | F, W, S, U, G, R |
| `board-view` — Quadro visual | Renderizador de quadro em formato visual/Kanban. | Não. | — | — | F, W, S, U, G, R |
| `cards` — Cartões | Notificações e contribuições transversais ligadas a cartões. | Não. | — | — | F, W, S, U, G, R |
| `cloudflare-tunnel` — Cloudflare Tunnel | Configuração e gerenciamento do túnel Cloudflare do host. | Não. | — | — | F, W, S, U, G, R |
| `codex-ide` — Codex na Orbita | Painel de atividade e integração do fluxo Codex/IA no projeto. | Não. | `ai` | — | F, W |
| `collections` — Coleções | Agrupamento e navegação de coleções de trabalho. | Não. | — | — | F, W, S, U, G, R |
| `cms-content` — Conteúdo e páginas | Páginas e artigos com rascunho, publicação, agendamento, links permanentes e revisões. | **Base:** `cms-taxonomy`, `cms-navigation`, `cms-templates`, `adope-site`. | `cms-toolkit` | `cms-toolkit` | F, W, S, U, G, R |
| `cms-media` — Biblioteca de mídia | Biblioteca de imagens por upload ou URL, texto alternativo e imagem destacada. | **Base:** `adope-site`. | `cms-toolkit` | `cms-toolkit` | F, W, S, U, G, R |
| `cms-navigation` — Menus de navegação | Menus com links internos ou externos e apresentação pública. | **Base:** `adope-site`. | `cms-toolkit`, `cms-content` | `cms-toolkit` | F, W, S, U, G, R |
| `cms-taxonomy` — Categorias e tags | Classificações vinculadas às páginas e artigos. | **Base:** `adope-site`. | `cms-toolkit`, `cms-content` | `cms-toolkit` | F, W, S, U, G, R |
| `cms-templates` — Templates do site | Templates que definem regiões de apresentação de páginas e artigos. | **Base:** `adope-site`. | `cms-toolkit`, `cms-content` | `cms-toolkit` | F, W, S, U, G, R |
| `cms-toolkit` — Toolkit de site | Capacidade transversal que agrupa os módulos editoriais do CMS. | **Base:** `cms-content`, `cms-media`, `cms-navigation`, `cms-taxonomy`, `cms-templates`, `adope-site`. | — | — | F, W, S, U, G, R |
| `compliance` — Declarações e conflitos | Registros de declarações, conflitos e acompanhamento de conformidade. | Não. | `versioned-records` | — | F, W, S, U, G, R |
| `deadlines` — Prazos e SLA | Registros e acompanhamento de prazos e acordos de nível de serviço. | Base: Diligências SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `delivery` — Delivery Pipelines | Definições e execução de pipelines de entrega e atualização. | Base: Ambientes e atualizações. | — | — | F, W, S, U, G, R |
| `documents` — Documentos versionados | Documentos com estado e histórico versionado. | Base: módulos SAFDOULAS de acreditação, acreditadoras, avaliação, cegamento, proteção de dados, decisões, diligências, governança, processos, cadastro e triagem. | `versioned-records` | — | F, W, S, U, G, R |
| `dropbox` — Dropbox | Conector Dropbox para recursos e ações de arquivos. | Não. | — | — | F, W, S, U, G, R |
| `environment-management` — Operações da plataforma | APIs de ambiente, monitoramento, provisionamento e pipeline compostas no Workspace e catalogadas pelo Forge. | **Base:** `platform-operations`. | — | — | F, W |
| `platform-operations` — Painéis da plataforma | Navegação administrativa exclusiva do Workspace para ambientes, RAG, economia de IA, pipeline e rastreios externos. | Não. | `environment-management` | `environment-management` | F, W |
| `forms` — Formulários | Definições e respostas de formulários versionados. | Base: Acreditadoras, Processos e Cadastro SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `git` — Git | Ações e recursos Git associados aos projetos de desenvolvimento. | Não. | — | — | F, W, S, U, G, R |
| `github` — GitHub | Conector GitHub para repositórios e ações autorizadas. | Não. | — | — | F, W, S, U, G, R |
| `gmail` — Gmail | Conector Gmail para mensagens e ações ligadas a cartões. | Não. | — | — | F, W, S, U, G, R |
| `google_calendar` — Google Calendar | Fonte de calendário e integração de eventos do Google. | Não. | — | — | F, W, S, U, G, R |
| `google_drive` — Google Drive | Destino e integração com arquivos do Google Drive. | Não. | — | — | F, W, S, U, G, R |
| `labels` — Etiquetas de cartões | Criação, aplicação e apresentação de rótulos nos cards. | Não. | — | — | F, W, S, U, G, R |
| `microsoft_teams` — Microsoft Teams | Conector Teams para ações e recursos de mensagens. | Não. | — | — | F, W, S, U, G, R |
| `notebooks` — Cadernos | Organização de cadernos e conteúdos anotáveis. | Base: Anotações. | — | — | F, W, S, U, G, R |
| `outlook_calendar` — Outlook Calendar | Fonte e integração com calendário Outlook. | Não. | — | — | F, W, S, U, G, R |
| `outlook_mail` — Outlook Mail | Conector Outlook Mail para mensagens e ações ligadas a cartões. | Não. | — | — | F, W, S, U, G, R |
| `planner` — Planner | Planejamento de trabalho, agenda e distribuição de blocos de foco. | Não. | — | — | F, W, S, U, G, R |
| `policy-parameters` — Parâmetros versionados | Parâmetros de política com controle de versão. | Base: Governança SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `privacy` — Privacidade | Registros e controles de privacidade associados aos domínios. | Base: módulos SAFDOULAS de acreditadoras, avaliação, cegamento, proteção de dados, decisões, diligências, processos, cadastro e triagem. | `versioned-records` | — | F, W, S, U, G, R |
| `process-board` — Gestão de processos | Contribuições para processos estruturados e acompanhamento de fluxo. | Base: Central de acreditação SAFDOULAS. | `versioned-records`, `structured-view` | — | F, W, S, U, G, R |
| `project-boards` — Criação de projetos e quadros | Fluxo de criação de projetos e seus quadros. | Não. | — | — | F, W, S, U, G, R |
| `record-cards` — Cartões de registros | Projeção de registros de domínio em cards e quadros. | Base: Central de acreditação SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `reference-library` — Biblioteca de referências | Catálogo versionado de referências e materiais de apoio. | Base: Governança SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `ssh` — SSH | Executor e conexão SSH para tarefas autorizadas. | Não. | — | — | F, W, S, U, G, R |
| `structured-view` — Gestão estruturada | Visualização estruturada e hierárquica de quadros. | Base: Gestão de processos. | — | — | F, W, S, U, G, R |
| `terms` — Termos e aceites | Publicação versionada de termos e registro de aceite. | Base: Acreditadoras SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `trello` — Trello | Sincronização e ações para cartões Trello. | Não. | — | — | F, W, S, U, G, R |
| `vault` — Cofre | Armazenamento controlado de itens e credenciais sensíveis. | Não. | — | — | F, W, S, U, R |
| `versioned-records` — Registros versionados | Persistência comum para registros de domínio com estados, versões, regras e autorização. | **Base:** 28 dependentes diretos: `assessments`, `audit-history`, `compliance`, `deadlines`, `documents`, `forms`, `policy-parameters`, `privacy`, `process-board`, `record-cards`, `reference-library`, `terms`, `workflows`, `safdoulas-accreditation`, `safdoulas-accreditors`, `safdoulas-assessments`, `safdoulas-blinding`, `safdoulas-data-protection`, `safdoulas-decisions`, `safdoulas-diligences`, `safdoulas-governance`, `safdoulas-processes`, `safdoulas-public-portal`, `safdoulas-registry`, `safdoulas-reporting`, `safdoulas-triage`, `suinda-learning`, `gastro-clinic`. | `workspaces` | Pai explícito de Gastro Clínica e Suindá Cursos. | F, W, S, U, G, R |
| `webhooks` — Webhooks | Recepção e entrega de eventos externos com validação e proteção contra repetição. | Base: CRM Suindá e Eventos de integração Suindá. | — | — | F, W, S, U, G, R |
| `workflows` — Processos e triagem | Modelos de fluxo, processo e triagem versionados. | Base: Governança SAFDOULAS. | `versioned-records` | — | F, W, S, U, G, R |
| `workspace-branding` — Identidade visual de workspace | Preferências de marca e apresentação de workspace. | Não. | — | — | F, W, S, U, G, R |
| `workspaces` — Grupos | Áreas de trabalho, membros e configurações de workspace/grupo. | **Base:** `gastro-units`, `versioned-records`, `safdoulas-public-portal`, `safdoulas-reporting`, `suinda-learning`, `gastro-clinic`. | — | Pai explícito de Gastro Unidades. | F, W, S, U, G, R |
| `zoom` — Zoom Meetings | Integração de reuniões Zoom no fluxo educacional do Suindá. | Não. | — | — | U |

### Composição do produto Adope

| Plugin | Resumo e efeito | Base e dependentes diretos | Dependências | Herdado de | Runtimes registrados |
| --- | --- | --- | --- | --- | --- |
| `adope-site` — Site Adope | Composição editorial do Adope sobre o toolkit CMS; ativa a superfície nativa **Site** e seus defaults. | Não. | `cms-toolkit`, `cms-content`, `cms-media`, `cms-taxonomy`, `cms-navigation`, `cms-templates` | `cms-toolkit` | F, W; produto Adope |

Os plugins `cms-*` ficam desativados por padrão nos runtimes existentes. O perfil isolado do Adope ativa a composição completa; `adope-site` permanece como plugin filho próprio do produto e não habilita IA.

### Plugins de engenharia e operação

| Plugin | Resumo e efeito | Base e dependentes diretos | Dependências | Herdado de | Runtimes registrados |
| --- | --- | --- | --- | --- | --- |
| `software-development` — Desenvolvimento de software | Tipo e layout de card de engenharia, execução e vínculo com Git. | Não. | `ai` | — | F, W |
| `meta-whatsapp-assistant` — WhatsApp · Assistente do Rumo | Assistente conversacional Meta para o Rumo, com ações organizacionais autorizadas. | Não. | `ai` | `ai` | F, W, R |

### Plugins de Gastro Oceânica

| Plugin | Resumo e efeito | Base e dependentes diretos | Dependências | Herdado de | Runtimes registrados |
| --- | --- | --- | --- | --- | --- |
| `gastro-clinic` — Gestão clínica administrativa | Base dos fluxos administrativos de prontuários, agenda e cadastros clínicos. | **Base:** `gastro-finance`, `gastro-inventory`, `gastro-recent-records`, `gastro-reports`, `gastro-upcoming-appointments`. | `versioned-records`, `workspaces` | `versioned-records` | G |
| `gastro-finance` — Financeiro administrativo | Gestão financeira administrativa da clínica. | Não. | `gastro-clinic` | `gastro-clinic` | G |
| `gastro-inventory` — Estoque clínico | Gestão de estoque da operação clínica. | Não. | `gastro-clinic` | `gastro-clinic` | G |
| `gastro-recent-records` — Prontuários recentes | Acesso rápido aos prontuários recentes ou alterados. | Não. | `gastro-clinic`, `gastro-units` | `gastro-clinic` | G |
| `gastro-reports` — Relatórios administrativos | Relatórios administrativos da clínica. | Não. | `gastro-clinic` | `gastro-clinic` | G |
| `gastro-units` — Unidades | Unidades/filiais de Gastro e suporte ao escopo por unidade. | **Base:** prontuários recentes e próximas consultas. | `workspaces` | `workspaces` | F, G |
| `gastro-upcoming-appointments` — Próximas consultas | Acesso rápido à agenda das próximas consultas. | Não. | `gastro-clinic`, `gastro-units` | `gastro-clinic` | G |

### Plugins de Safdoulas

| Plugin | Resumo e efeito | Base e dependentes diretos | Dependências | Herdado de | Runtimes registrados |
| --- | --- | --- | --- | --- | --- |
| `safdoulas-accreditation` — Acreditação e selo SAFDOULAS | Processo de acreditação e concessão do selo. | Não. | `versioned-records`, `documents`, `safdoulas-processes`, `safdoulas-decisions`, `safdoulas-governance` | — | S |
| `safdoulas-accreditors` — Acreditadoras SAFDOULAS | Cadastro e gestão de organizações acreditadoras. | Base: Avaliação SAFDOULAS. | `versioned-records`, `forms`, `documents`, `terms`, `safdoulas-registry`, `safdoulas-governance`, `privacy` | — | S |
| `safdoulas-assessments` — Avaliação SAFDOULAS | Aplicação das matrizes e avaliação de acreditação. | Base: Deliberações e recursos. | `versioned-records`, `assessments`, `safdoulas-processes`, `safdoulas-accreditors`, `safdoulas-blinding`, `documents`, `privacy` | — | S |
| `safdoulas-blinding` — Cegamento SAFDOULAS | Regras e fluxo de cegamento de avaliações. | Base: Avaliação SAFDOULAS. | `versioned-records`, `safdoulas-processes`, `safdoulas-governance`, `documents`, `privacy` | — | S |
| `safdoulas-casework` — Central de acreditação SAFDOULAS | Quadro central de trabalho dos processos de acreditação. | Não. | `safdoulas-processes`, `process-board`, `record-cards` | — | S |
| `safdoulas-data-protection` — Proteção de dados SAFDOULAS | Controles e registros de proteção de dados do domínio. | Não. | `versioned-records`, `privacy`, `safdoulas-governance`, `documents` | — | S |
| `safdoulas-decisions` — Deliberações e recursos | Registro de decisões e tramitação de recursos. | Base: Acreditação e selo. | `versioned-records`, `safdoulas-processes`, `safdoulas-governance`, `safdoulas-assessments`, `documents`, `privacy` | — | S |
| `safdoulas-diligences` — Diligências e comunicações | Diligências, comunicações e prazos vinculados. | Não. | `versioned-records`, `safdoulas-processes`, `safdoulas-governance`, `documents`, `privacy`, `deadlines` | — | S |
| `safdoulas-governance` — Governança SAFDOULAS | Regras de governança e catálogo de referências e políticas. | **Base:** Acreditação, Acreditadoras, Cegamento, Proteção de dados, Decisões, Diligências, Processos e Triagem. | `versioned-records`, `reference-library`, `policy-parameters`, `documents`, `workflows` | — | S |
| `safdoulas-processes` — Processos de acreditação SAFDOULAS | Modelos e acompanhamento dos processos de acreditação. | **Base:** Acreditação, Avaliação, Cegamento, Central de acreditação, Decisões, Diligências e Triagem. | `versioned-records`, `safdoulas-governance`, `safdoulas-registry`, `forms`, `documents`, `privacy` | — | S |
| `safdoulas-public-portal` — Portal público SAFDOULAS | Superfície pública relacionada ao portal de Safdoulas. | Não. | `versioned-records`, `workspaces` | — | S |
| `safdoulas-registry` — Cadastro para acreditação | Registros de cadastro vinculados à acreditação. | Base: Acreditadoras e Processos. | `versioned-records`, `forms`, `documents`, `privacy` | — | S |
| `safdoulas-reporting` — Painéis e relatórios SAFDOULAS | Painéis e relatórios do produto. | Não. | `versioned-records`, `workspaces` | — | S |
| `safdoulas-triage` — Triagem SAFDOULAS | Triagem dos processos e encaminhamento para tratamento. | Não. | `versioned-records`, `safdoulas-processes`, `safdoulas-governance`, `documents`, `privacy` | — | S |

### Plugins de Suindá

| Plugin | Resumo e efeito | Base e dependentes diretos | Dependências | Herdado de | Runtimes registrados |
| --- | --- | --- | --- | --- | --- |
| `suinda-accounting` — Suindá · Conciliação financeira | Conciliação financeira do produto Suindá. | Não. | `suinda-learning` | `suinda-learning` | U |
| `suinda-affiliates` — Afiliados e comissões Suindá | Cadastro de afiliados e cálculo/gestão de comissões. | Base: Gestão da plataforma. | `suinda-learning` | `suinda-learning` | U |
| `suinda-certificate-signing` — Suindá · Assinatura de certificados PDF | Assinatura de certificados PDF. | Não. | `suinda-learning` | `suinda-learning` | U |
| `suinda-corporate` — Suindá · Contratos corporativos | Gestão de contratos corporativos. | Base: Gestão da plataforma. | `suinda-learning` | `suinda-learning` | U |
| `suinda-crm` — Suindá · Sincronização com CRM | Sincronização de dados com CRM por integrações autorizadas. | Não. | `suinda-learning`, `webhooks` | `suinda-learning` | U |
| `suinda-domain-webhooks` — Suindá · Eventos de integração | Eventos e webhooks de integração específicos de Suindá. | Não. | `suinda-learning`, `webhooks` | `suinda-learning` | U |
| `suinda-financial-negotiation` — Suindá · Negociação financeira | Fluxos de negociação financeira. | Não. | `suinda-learning` | `suinda-learning` | U |
| `suinda-google-drive` — Suindá · Google Drive | Recursos Google Drive específicos da plataforma Suindá. | Não. | `suinda-learning` | `suinda-learning` | U |
| `suinda-learning` — Suindá · Plataforma de cursos | Domínio central de cursos, matrículas e recursos de aprendizagem. | **Base:** 15 dependentes: Contabilidade, Afiliados, Assinatura de certificados, Contratos corporativos, CRM, Eventos de integração, Negociação financeira, Google Drive, Assistente de aprendizagem, Gestão da plataforma, Open Badges, Planos e assinaturas, Avaliação docente, Transcrição e WhatsApp. | `versioned-records`, `workspaces` | `versioned-records` | U |
| `suinda-learning-assistant` — Suindá · Assistente de aprendizagem | Assistência de IA para tarefas de aprendizagem. | Não. | `suinda-learning`, `ai` | `suinda-learning` | U |
| `suinda-management-navigation` — Suindá · Gestão da plataforma | Navegação consolidada das áreas administrativas da plataforma. | Não. | `suinda-learning`, `suinda-corporate`, `suinda-subscriptions`, `suinda-affiliates`, `suinda-teacher-evaluation` | `suinda-learning` | U |
| `suinda-open-badges` — Suindá · Open Badges | Emissão e gestão de Open Badges. | Não. | `suinda-learning` | `suinda-learning` | U |
| `suinda-subscriptions` — Suindá · Planos e assinaturas | Planos e assinaturas da plataforma. | Base: Gestão da plataforma. | `suinda-learning` | `suinda-learning` | U |
| `suinda-teacher-evaluation` — Suindá · Avaliação docente | Registros de avaliação docente. | Base: Gestão da plataforma. | `suinda-learning` | `suinda-learning` | U |
| `suinda-transcription` — Transcrição de mídia do Suindá | Transcrição de áudio/vídeo para os fluxos da plataforma. | Não. | `suinda-learning` | `suinda-learning` | U |
| `suinda-whatsapp` — WhatsApp para Suindá | Integração WhatsApp do domínio Suindá; não declara `parentPlugin`, embora dependa do plugin de cursos. | Não. | `suinda-learning` | — | U |

## Observações do snapshot

1. O catálogo encontrou **46 plugins no runtime Forge** e **84 IDs distintos** na união dos seis runtimes. A lista deste arquivo reúne esses IDs uma vez e registra os runtimes onde cada um tem chamada de registro identificada.
2. O catálogo é estático: não consulta os seis bancos e, portanto, não apresenta o estado de instalação/ativação efetivo. Para isso, é preciso consultar o catálogo autenticado de plugins de cada ambiente.
3. O código atual registra `ai` em Gastro (`gastro-oceanica`) e não o registra em Safdoulas. A regra canônica do projeto proíbe expor capacidades/endpoints de IA em Gastro e Safdoulas. O registro de IA em Gastro é uma divergência a revisar no runtime; este relatório não o reclassifica como ativo nem presume que a política esteja aplicada corretamente.
4. O catálogo marca `ai` como não registrado em Safdoulas; `software-development` como registrado somente em Forge e Workspace; e `vault` como não registrado em Gastro. A capacidade de IA em Suindá e Rumo é assistiva; desenvolvimento de software com IA é restrito a Forge e Workspace.
5. `meta-whatsapp-assistant` aparece registrado no código de Forge e Workspace para compatibilidade, e o `main.ts` desses runtimes o marca como desinstalado por padrão. Em Rumo está registrado para o produto; a confirmação de instalação/ativação depende do estado persistido.
6. Gastro mantém plugins próprios (`gastro-*`) registrados somente no runtime Gastro, exceto `gastro-units`, que também aparece registrado no código Forge como extensão de `workspaces`. O registro não prova que esteja instalado/habilitado no Forge.
7. O campo `parentPlugin` é mais restrito que dependência: por exemplo, `safdoulas-*` pode depender de outros plugins sem declarar herança formal. Só os pais explícitos aparecem em **Herdado de**.

## Atualizar este inventário

Use o catálogo estático da raiz, que analisa as composições sem iniciar serviços nem consultar bancos:

```sh
npm run orbit -- catalog --runtime dev
npm run orbit -- catalog
```

Ao revisar uma mudança de produto, confira a lista correspondente em `orbit.workspace.json`, os registros no `main.ts` daquele runtime e o estado persistido do plugin nesse banco. Atualize a seção do Core se a mudança alterar um contrato ou recurso compartilhado; atualize as linhas dos plugins a partir de `PluginDefinition.dependencies` e `parentPlugin`.

## Análise de economia de tokens e contexto

**Escopo desta análise:** fontes compartilhadas do Core, recuperação lexical, plugin/integração Codex, persistência de execuções e a página Economia de IA do Workspace. A análise descreve o código e contratos encontrados no repositório; não comprova quais flags estão ativas em produção nem substitui a consulta aos bancos isolados dos produtos. As melhorias abaixo são propostas de evolução, não capacidades que este snapshot afirme já estarem implementadas.

### Resumo executivo

Orbita já possui mecanismos arquiteturais capazes de reduzir o contexto textual enviado em execuções que usam o Context Compiler: seleção autorizada de fontes, priorização determinística, deduplicação segura, orçamento explícito e omissão registrada de material opcional. A recuperação lexical BM25 também restringe quais documentos do projeto podem entrar nesse contexto. Há cache derivado em memória para evitar repetir tokenização/ranking de fontes idênticas.

Isso representa **controle e redução de material preparado**, mas ainda não é uma medição do consumo de tokens do provider. O compiler conta bytes UTF-8 como limite conservador; o Workspace subtrai duas estimativas desse tipo e rotula o resultado como “tokens estimados”. A CLI do Codex é invocada e os eventos de progresso são lidos para sessão, mensagens, comandos e mudanças de arquivos, mas o parser observado não persiste contagens de entrada/saída/cache do provider. Portanto, não há base neste código para afirmar tokens faturados economizados, economia financeira ou uma média real de economia por toda ação de IA.

| Área | O que existe no código | O que isso permite concluir |
| --- | --- | --- |
| Context Compiler do Core | Política opt-in do host; estimador `utf8-bytes-upper-bound/1`; métricas de material elegível, compilado, obrigatório, omitido e deduplicado; manifesto versionado. | Mostra quanto texto controlado pelo host foi retirado da composição antes da chamada. Não mede tokens do modelo, envelope completo do provider, memória interna, ferramentas nem imagens. |
| Recuperação lexical/RAG | BM25 lexical compartilhado, catálogo de candidatos autorizado, chunking estrutural, seleção limitada e cache derivado em memória por escopo. | Pode limitar documentos considerados e reaproveitar tokenização de conteúdo idêntico. RAG não significa, por si só, economia: os trechos selecionados ainda podem aumentar o prompt. |
| Consulta dinâmica `knowledge.search` | Busca opcional no Context Bridge, condicionada a Compiler, RAG lexical, Bridge e opt-ins capturados; consultas reautorizadas e metadados sem texto bruto. | Pode recuperar contexto adicional durante a execução; contagens de bytes/resultado não demonstram leitura pelo modelo nem consumo de tokens. |
| Plugin/integração Codex | Envia prompt pela CLI local; com progresso, lê JSONL para eventos de sessão, mensagem, raciocínio, comandos e arquivos. Guarda atividade/progresso e resultado conforme fluxos existentes. | A integração inspecionada não transforma eventos de uso do provider em ledger de tokens. A ausência de um campo no parser não prova que toda versão da CLI/provider deixe de fornecê-lo; isso precisa ser confirmado no contrato oficial da versão adotada antes de implementar captura. |
| Banco de atividade IA | `ai_activity_events` guarda ator, tipo, título, projeto/card, estado e timestamps; uma migration adiciona `content`. | É trilha de atividade, não contabilidade de uso: não há campos de token, modelo, provider, cache ou preço. O conteúdo textual não deve ser reutilizado como telemetria de consumo. |
| Economia de IA no Workspace | Consulta agregada a cada 30 segundos, janelas de 7/30/90 dias, números por ambiente e fórmula baseada na diferença entre estimativas do manifesto. | É monitoramento de uma estimativa de redução de material compilado; não é consumo faturável observado e não cobre uniformemente toda ação ou fila. |

### O que a arquitetura já economiza — e o que ainda não prova

**Seleção e recuperação.** A recuperação 07A parte de fontes explicitamente autorizadas pelo host, faz chunking estrutural e usa BM25 para escolher candidatos relevantes para a demanda versionada do card. O limite de resultados e de chunks reduz material potencialmente elegível. O cache em memória mantém tokens/chaves derivados, sem corpo bruto; a autorização e a leitura/revalidação das fontes continuam ocorrendo em cada chamada. A economia incremental documentada pelo 07A é evitar tokenização repetida de fontes idênticas, sem medição de tempo ou tokens faturados.

**Compilação.** O Core ordena blocos por prioridade/seção, inclui material obrigatório, deduplica apenas equivalências com proveniência e confiança compatíveis, aplica limites ao opcional e registra omissões. Material obrigatório que não cabe bloqueia em vez de ser removido silenciosamente. O manifesto conserva hashes e decisões sem copiar corpos extras para a auditoria. Isso é uma base forte para controlar custo e explicar decisões, mas a política do compiler é opt-in do host: só execuções efetivamente preparadas com a política capturada podem gerar suas métricas.

**Medida atual.** O estimador é implementado como `Buffer.byteLength(text, 'utf8')`: um byte vale uma unidade estimada. A API de métricas do Workspace lê `contextCompilation.metrics` dos manifestos recentes de `card_ai_runs`, aceita somente `utf8-bytes-upper-bound/1`, calcula `max(0, originalEligibleEstimatedTokens - compiledEstimatedTokens)` e agrega por runtime. Os nomes `estimatedTokensSaved` e “medida” na tela podem ser lidos como economia de tokens; o que foi efetivamente medido é a diferença entre dois tamanhos aproximados de material serializado pelo compiler. O `max(0, ...)` também esconde eventual aumento líquido introduzido pelos cabeçalhos, escaping e marcadores do formato compilado.

**Cobertura atual no Workspace.** Eventos de atividade assistiva de `ai_activity_events` entram na soma de ações, mas recebem `saved = NULL`; portanto aparecem como ações concluídas sem estimativa. Execuções de `card_ai_runs` podem ter estimativa quando há manifesto e métrica compatível. O agregado consultado não inclui `card_runs`, apesar de a descrição da interface falar em ações assistivas e execuções de cards; essa diferença de cobertura deve ser resolvida ou descrita com mais precisão antes de chamar o número de economia média da plataforma. A disponibilidade de um banco consultado tampouco implica que todas as ações daquele ambiente estejam instrumentadas.

**Preço e cache.** Mesmo que o provider informe `input_tokens`, `output_tokens` e `cached_tokens`, essas dimensões devem permanecer separadas: cache de prompt pode alterar o preço ou a forma de cobrança sem significar que o modelo recebeu menos tokens de entrada. O cache lexical local evita trabalho de tokenização/ranking, não necessariamente custo do provider. Embeddings, uso multimodal, chamadas de ferramenta e raciocínio interno só devem entrar em relatório financeiro quando o provider expuser campos compatíveis e a integração os capturar explicitamente.

A documentação oficial da OpenAI para a **Responses API** mostra `response.usage` com entrada/saída/total e documenta detalhes de leitura/escrita de cache em seus guias de [prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching) e [contagem de tokens de entrada](https://developers.openai.com/api/docs/guides/token-counting). Isso oferece um exemplo de fonte de uso reportado para uma integração que realmente consuma essa API. Não prova que o Codex CLI usado atualmente exponha o mesmo payload no JSONL de `codex exec`, nem autoriza trocar o fluxo de autenticação do produto; essa compatibilidade precisa ser demonstrada para a versão de CLI e provider contratada.

### Lacunas e riscos de interpretação

1. **Sem ledger de uso do provider:** eventos de atividade e manifestos de contexto não contêm um registro padronizado de tokens de entrada/saída, tokens em cache, modelo e origem da métrica.
2. **Estimador chamado de token:** byte UTF-8 não é tokenizador. A relação entre bytes e tokens varia por idioma, conteúdo, formatação, modelo e modalidade. É apropriado para um teto local conservador, não para reconciliar faturas.
3. **Contrafactual incompleto:** “material elegível original” é uma composição do host, não necessariamente o prompt que seria enviado sem otimização. A comparação pode incluir wrappers diferentes e atualmente o valor negativo é truncado em zero.
4. **RAG tem custo e benefício concorrentes:** recuperar trechos úteis pode evitar contexto histórico amplo, mas pode acrescentar tokens, requerer consultas extras ou gerar mais turnos. Resultado incluído pelo compiler não prova que o provider o consumiu.
5. **Opt-ins e cobertura desigual:** legado, assistentes, comentários, sessões, multimodalidade e filas diferentes podem não ter manifesto comparável. A média apenas de ações compiladas tem viés de seleção; a média incluindo ações sem medição como zero também seria incorreta.
6. **Estimativas por delegação são outro domínio:** números de tempo/tokens sugeridos pelo planejador de aceleração são estimativas de planejamento, não consumo de IA do produto nem economia causal observada.
7. **Privacidade:** prompts, respostas, prontuários e conteúdo de documentos não devem ser copiados para uma nova telemetria de uso. Para vincular dados, bastam IDs autorizados e hashes/metadata allowlisted; dados de saúde permanecem sintéticos em desenvolvimento.

### Melhorias propostas para o Core, plugin de IA e Workspace

| Prioridade | Mudança recomendada | Desenho sugerido e critério de conclusão |
| --- | --- | --- |
| P0 | Corrigir semântica e cobertura da tela Workspace | Renomear as métricas atuais para **redução estimada de material do contexto**; expor distintamente ações elegíveis, não elegíveis, sem manifesto, falhas e ambientes indisponíveis. Corrigir o agregado para incluir apenas filas explicitamente cobertas ou ajustar o texto da UI; não converter dados ausentes em zero. Mostrar o estimador e sua versão junto aos números. |
| P0 | Definir um contrato de uso no Core | Criar um DTO versionado de `AiUsageRecord` com runtime, produto, provider, modelo, modalidade, fila/ação, IDs de run/card quando aplicável, manifesto/turno, horário, status da captura e campos opcionais `inputTokens`, `outputTokens`, `cachedInputTokens`, `cacheWriteTokens`, `reasoningTokens` e unidade/preço reportados. A origem deve ser `provider_reported`, `host_estimated` ou `unavailable`; totais de origens distintas nunca se misturam. |
| P0 | Instrumentar a fronteira real do adapter | O plugin de IA deve capturar campos documentados da saída/API do provider e ligá-los ao run e turno corretos. Se a CLI local não expuser uso verificável, registrar `unavailable` com motivo; não inferir uso faturável por tamanho do prompt nem extrair números de texto livre/logs. Fazer prova de compatibilidade por versão da CLI/provider antes de habilitar o parser em produção. |
| P1 | Ledger append-only com privacidade | Persistir um evento por tentativa/turno, com chave idempotente, contrato de origem e números brutos normalizados; separar status da execução de status da telemetria. Não persistir prompt, resposta, documento, consulta RAG, segredo, caminho físico ou transcript para calcular uso. Aplicar escopo por runtime/banco e retenção explícita. |
| P1 | Separar eficiência de contexto de uso real | Manter três painéis: (a) tamanho estimado compilado e decisões do Compiler; (b) uso reportado pelo provider por chamada/turno/modelo; (c) estimativa de contrafactual/savings, se houver baseline comparável. No painel atual, chamar “economizado” somente a uma redução explicitamente estimada, com denominador e fórmula visíveis. |
| P1 | Criar estimador calibrado sem substituir uso real | Opcionalmente contar tokens localmente no envelope exato enviado, com tokenizer compatível com o modelo e versão fixada. Registrar método/modelo/tokenizer e dizer `estimated`; recalibrar comparando amostra consentida com usage reportado. Se não houver tokenizer compatível, preservar bytes como orçamento de segurança, nunca como tokens. |
| P1 | Corrigir o contrafactual e revelar overhead | Guardar hashes e estimativa separada do material de entrada, compilado e envelope final; calcular delta assinado `input - compiled` e exibir reduções negativas/aumentos. Um savings mais forte exige uma comparação replay A/B com o mesmo snapshot, modelo, instrução e política, em modo controlado e autorizado, sem executar ações externas nem alterar estado de produto. |
| P1 | Melhorar relatório operacional no Workspace | Filtros por ambiente, produto, fila, provider, modelo e estado; série temporal por dia; cobertura (`reported / eligible`) e ausência de telemetria; entrada, saída, cache e custo reportados separados. Streaming/SSE pode complementar atualização periódica depois do ledger, mas não transforma dado estimado em tempo real faturável. |
| P2 | Reduzir contexto sem perder regras | Medir utilidade por seção/bloco e feedback do resultado; ajustar `topK`, limites BM25 e chunks por tarefa; remover redundâncias apenas com igualdade/proveniência verificadas; direcionar consultas para subconjuntos autorizados. Qualquer compressão ou resumo por modelo deve ser explícito, versionado, rastreável e opcional; regras `required` continuam bloqueando quando não cabem. |
| P2 | Cache de resposta/contexto com fronteiras fortes | Avaliar cache exato apenas para operações determinísticas/reutilizáveis (por exemplo, tokenização, estatísticas e embeddings se algum produto os autorizar). Chavear por runtime/projeto/workspace/ator, versão do recurso, revisão do card, manifesto, política e modelo; reautorizar ACL em cada leitura. Não reutilizar respostas de usuário ou contexto clínico por similaridade global; cache não concede acesso nem substitui revalidação. |
| P2 | Testar qualidade do RAG junto com tokens | Criar conjunto sintético/versionado de perguntas e fontes; medir recall de candidatos autorizados, trechos efetivamente incluídos, tokens estimados/relatados, latência e respostas que exigem turno adicional. Comparar política vigente e variações offline, sem promover documentos ou resultados não aprovados à recuperação global. |

### Sequência sugerida para implementação

1. Ajustar a linguagem, cobertura e decomposição da página de Economia de IA para representar fielmente a query atual; preservar histórico e indicar qual série é estimada.
2. Verificar/documentar a saída de uso suportada pela versão aprovada do Codex CLI/provider. Fazer um spike isolado com fixture da saída oficial; se não houver contagem verificável, declarar essa limitação e escolher uma integração suportada que forneça usage metadata, sem contornar a CLI ou credenciais do host.
3. Especificar DTO compartilhado e migração append-only no Core; sincronizar as fontes canônicas e projeções dos runtimes que permitem IA, conforme contratos Orbita. Não habilitar endpoints/plugins de IA no Workspace, Gastro ou Safdoulas; respeitar o modo assistivo de Suindá/Rumo e desenvolvimento de código em Forge/Workspace.
4. Instrumentar primeiro uma única fronteira real de provider e provar correlação, idempotência, falha de captura, isolamento de bancos, ausência de conteúdo sensível e reconciliação com a fonte de uso.
5. Conectar o Workspace ao ledger, mantendo estimativas históricas explicitamente marcadas; só depois ampliar aos outros fluxos/providers e considerar atualização por eventos.
6. Afinar retrieval/compiler a partir de dados reais de cobertura e qualidade; uma redução de tokens só conta como benefício quando o mesmo tipo de tarefa continua atendido e as medidas têm proveniência comparável.

**Conclusão desta análise:** a arquitetura tem mecanismos úteis de eficiência e governança de contexto, principalmente Compiler 05 e recuperação lexical compartilhada 07A/07B. O relatório do Workspace é uma primeira medição operacional de redução estimada do material compilado, mas não mede economia de tokens faturados. O próximo salto deve começar por telemetria de uso na fronteira do provider e por uma apresentação no Workspace que distinga com rigor estimativa, contagem reportada e dado ausente; só então faz sentido atribuir savings causais ou financeiros a cache/RAG.

## Revisão do briefing arquitetural — 2026-11-28

As oportunidades acima foram revisadas com o briefing de produto e passam a obedecer a estes limites:

1. **Workspace** coordena o desenvolvimento dos ambientes de produto, exceto a manutenção do Workspace e a reconciliação técnica do Forge. O próprio Workspace usa `workspace-orchestrator`. O desenvolvimento do Forge é priorizado e versionado num board dedicado do Workspace; o agente `forge-reconciler` executa a conciliação no Forge.
2. **Forge** é a fonte de verdade para conciliação do conjunto de plugins e subplugins. **Core** é a base arquitetural mínima e faixa de validação, sem runtime, aplicação ou banco próprios. Capacidades de domínio ficam em plugins/subplugins; Core conserva apenas contratos e primitivas realmente transversais.
3. **Workspace** é a única autoridade para cadastrar e criar ambientes. O runtime legado Control foi descontinuado; sua administração não habilita IA de produto no Workspace.
4. Memória, Context Compiler/Bridge, RAG, embeddings, indexação e cache são montados apenas nos produtos que habilitam IA. Cada fonte, índice e cache permanece isolado e reautorizado por produto/runtime/Grupo/ator. Referências, revisão e hierarquia de cartões continuam como primitivas do Core, sem serem classificadas como memória de IA.
5. Os perfis específicos `workspace-orchestrator`, `forge-reconciler` são declarados nos projetos correspondentes. Eles não ampliam `context.write_scope`, permissões, compatibilidade ou autoridade de criação.

**Lacuna de implementação registrada:** o gerador `generate product` e o provisionador Workspace ainda copiam o Workspace (`prod`) como scaffold técnico. O Core é a referência arquitetural aprovada, mas não existe ainda um template autônomo derivado dele. Até essa extração, não atribua `basedOn: core` nem descreva produtos gerados como derivados do Core. A mudança de autoridade já restringe a geração por cartão ao Workspace e a geração de plugins ao Forge; a migração do scaffold continua como etapa arquitetural própria.

## Revisão do modelo de autodesenvolvimento — 2026-11-28

O modelo vigente estabelece Workspace como interface e registro dos cards, e Forge como único executor de desenvolvimento. Isso inclui mudanças nos próprios produtos Workspace, Forge e Core. O Codex visual permanece somente no Workspace; Workspace cadastra ambientes, monitora todos incluindo Forge e administra solicitações de instalação/remoção de plugins versionados pelo Forge. Orbita Control foi descontinuado. Core é baseline limpo sem plugins ou features de domínio, gerado por conciliações aprovadas e usado para validação.

Nesta revisão o painel Codex e sua API deixaram de ser montados no runtime Forge. Isso atende o limite visual, mas não fecha o fluxo de execução: o serviço Workspace ainda inicia worker de `card_runs` e sessão `CodexIdeService` localmente. Não há gateway autenticado Workspace → Forge nem sincronização de estado entre suas bases isoladas. Essa lacuna bloqueia o aceite de “Workspace não desenvolve diretamente”. Também não foram verificados os quadros fixos persistidos ou o registro operacional do Forge no Workspace.

O relatório [`ARQUITETURA-DE-AUTODESENVOLVIMENTO.md`](../architecture/ARQUITETURA-DE-AUTODESENVOLVIMENTO.md) registra a arquitetura e a migração das capacidades administrativas para o Workspace e o desenho de deploy por board. A conclusão só muda para pronta após gateway e runner Forge independentes, Core scaffold real, quadros verificados, monitoramento Forge e pipeline externo de deploy com rollback comprovado.

## Contexto e economia para IA assistiva — 2026-11-28

A pilha de Compiler/manifests/Bridge 05–07 foi criada para execuções de desenvolvimento e não deve ser presumida como presente em cada chamada de escrita, resumo ou preenchimento. A nova regra é por feature: selecionar o contexto útil e autorizado suficiente dentro do orçamento, preservar precisão/proveniência e medir qualidade junto do custo. RAG é condicional à necessidade de conhecimento; contextos pessoais e sensíveis nunca são compartilhados por similaridade global.

**Estado técnico observado:** Suindá é o consumidor operacional localizado de RAG de domínio, com seleção lexical autorizada e ranking vetorial opcional. A recuperação vetorial reutiliza embeddings por workspace/plugin/coleção/modelo/conteúdo e não armazena texto bruto. Ações assistivas como as sugestões de escrita em card montam prompt no serviço da feature e chamam `CodexAiService.complete` sem um contrato comum de manifesto, orçamento e avaliação. O retorno compartilhado atual é texto; a chamada não oferece no contrato métrica confiável de tokens do provider. A medição do Workspace para material compilado em runs não cobre automaticamente essas ações.

**Próxima arquitetura:** adapter compartilhado e neutro no Core para perfil de contexto assistivo, reautorização, budget, proveniência, cache determinístico e telemetria; seleção e regras continuam nos plugins de domínio. Migrar primeiro Suindá e ações assistivas de Rumo com avaliações versionadas, depois integrar métricas ao Workspace. Só usar a expressão economia real com consumo reportado pelo provider em tarefas comparáveis e qualidade preservada. A especificação detalhada e os limites estão em [`IA-ASSISTIVA-CONTEXTO-E-ECONOMIA.md`](../architecture/IA-ASSISTIVA-CONTEXTO-E-ECONOMIA.md).
