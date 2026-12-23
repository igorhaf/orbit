# Catálogo funcional · rumo

Identidade rumo, contrato Core 1.0.1, fonte compartilhada 1.19.317. Autoridade: inventário assinado do host e fontes com hash. Os estados ativos, bloqueados e desativados representam a observação capturada.

Manifesto estruturado: Data Doc/Functional Catalog/rumo/catalog.json. A disponibilidade de integração externa e a execução de todas as regras distribuídas requerem evidências próprias.

Capacidades de plataforma por família de rota observada: access (38), account (18), ai (10), architecture (2), auth (13), backups (19), branding (3), calendar (16), card-attachments (2), card-merges (1), card-types (3), checklist (2), checklist-items (3), comment-attachments (2), email (3), execution (22), favorites (1), health (2), home (2), inbox (3), mail (15), monitoring (5), notebooks (6), notifications (9), plugins (16), settings (6), trash (2).

## ai · Inteligência artificial

Versão 1.0.0 · active. Assistência de texto, diálogo, busca semântica e execução com provedores de IA.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/ai/ai.plugin.ts:49.
Capacidades Configurações e filas de IA (ai.settings) [ai.read, queues.read, queues.write]; Assistência de IA (ai.assistance) [ai.write].
Ações Gerar resposta de IA (complete) [ai.write].
Interfaces declaradas Assistente de IA.
Rotas de propriedade declarada observadas 11; exemplos GET /ai/models; GET /codex/queue; GET /codex/queues; GET /tools/diagnostics. As decisões detalhadas pertencem ao inventário de rota.

## alexa-orbit · Alexa · Orbita por voz

Versão 1.0.0 · active. Custom Skill privada Orbita: criar tarefas, compras e compromissos.
Dependências ai.  Fonte products/rumo/app/apps/api/src/alexa-orbit/alexa-orbit.plugin.ts:11.
Capacidades Criar por voz (voice.create).
Interfaces declaradas Alexa · Orbita /plugins?configure=alexa-orbit.
Rotas de propriedade declarada observadas 13; exemplos GET /plugins/alexa-orbit/ai-jobs; GET /plugins/alexa-orbit/configuration; GET /plugins/alexa-orbit/health; GET /plugins/alexa-orbit/interaction-model. As decisões detalhadas pertencem ao inventário de rota.

## assessments · Matrizes de avaliação

Versão 1.0.0 · active. Dimensões, critérios e resultados configuráveis.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.assessments.read]; Criar e revisar registros (write) [plugin.assessments.write]; Publicar e concluir registros (publish) [plugin.assessments.publish].
Interfaces declaradas Extensões /extensions.

Registro assessments/matrix. matrix (Matriz): estado inicial draft. Transições draft → published. Campos outcomes, dimensions. Obrigatórios outcomes, dimensions.

## audit-history · Auditoria verificável

Versão 1.0.0 · active. Verificação de integridade da cadeia de eventos auditados da Orbita.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/audit.ts:8.
Capacidades Consultar integridade da auditoria (read) [access.audit.read].
Interfaces declaradas Extensões /extensions.

## board-view · Quadro visual

Versão 1.0.0 · active. Visualização de quadros em colunas e cartões.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/board-views/board-view.plugins.ts:3.
Interfaces declaradas Quadro visual.

## cards · Cartões

Versão 1.1.0 · active. Quadros, listas, cartões, movimentação e colaboração genérica. Não depende de IA nem de regras de domínio.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/cards.plugin.ts:21.
Capacidades Consultar cartões (read) [boards.read]; Editar cartões (write) [boards.write].
Interfaces declaradas Gestão de negócio.
Rotas de propriedade declarada observadas 137; exemplos DELETE /boards/:boardId/custom-fields/:id; DELETE /boards/:id; DELETE /boards/:id/background; DELETE /boards/:id/labels/:labelId. As decisões detalhadas pertencem ao inventário de rota.

## compliance · Declarações e conflitos

Versão 1.0.0 · active. Declarações de relações e tratamento de conflitos de interesse.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.compliance.read]; Criar e revisar registros (write) [plugin.compliance.write]; Publicar e concluir registros (publish) [plugin.compliance.publish].
Interfaces declaradas Extensões /extensions.

Registro compliance/disclosure. disclosure (Declaração): estado inicial draft. Transições draft → published. Campos relationship_type, related_resource_type, related_resource_id, statement, expires_at. Obrigatórios relationship_type, statement.

Registro compliance/case. case (Caso de conformidade): estado inicial open. Transições open → in_review; in_review → resolved, dismissed. Campos reason, resolution, decision_reference, disclosure_id. Obrigatórios reason.

## deadlines · Prazos e SLA

Versão 1.0.0 · active. Relógios configuráveis com pausa, retomada e prorrogação.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.deadlines.read]; Criar e revisar registros (write) [plugin.deadlines.write]; Publicar e concluir registros (publish) [plugin.deadlines.publish].
Interfaces declaradas Extensões /extensions.

Registro deadlines/clock. clock (Prazo): estado inicial running. Transições running → paused, completed; paused → running, completed. Campos duration_days, started_at, due_at, paused_at, target_type, target_id. Obrigatórios duration_days.

## documents · Documentos versionados

Versão 1.0.0 · active. Arquivos, verificações de integridade e revisão de anonimização.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.documents.read]; Criar e revisar registros (write) [plugin.documents.write]; Publicar e concluir registros (publish) [plugin.documents.publish].
Interfaces declaradas Extensões /extensions.

Registro documents/document. document (Documento): estado inicial draft. Transições draft → published. Campos file_name, mime_type, size_bytes, sha256, variant, source_id, source_revision, related_record_id, related_record_revision, file_revision, scan_status. Obrigatórios file_name, mime_type, size_bytes, sha256, variant, file_revision, scan_status. Escopo individual do registro. Permissão plugin.documents.manage.

Registro documents/review. review (Revisão independente): estado inicial draft. Transições draft → published. Campos document_id, document_revision, decision, checks, reason. Obrigatórios document_id, document_revision, decision, checks, reason. Escopo individual do registro. Permissão plugin.documents.manage.

## external-project-spider · Rastreio de projetos externos

Versão 1.0.0 · active. Componente base de interação web limitada; subplugins declaram os fluxos e o escopo de autorização próprios.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/external-project-spider/definition.ts:10.
Capacidades Consultar rastreios (spider.read) [plugin.external-project-spider.read]; Criar rastreios e revisar evidências (spider.write) [plugin.external-project-spider.write].

## filesystem · Arquivos do projeto

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/execution/registries.ts:68.
Capacidades Ler arquivos (filesystem.read) [filesystem.read].
Ações Ler arquivo (read) [filesystem.read].

## forms · Formulários

Versão 1.0.0 · active. Definições configuráveis, rascunhos e submissões versionadas.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.forms.read]; Criar e revisar registros (write) [plugin.forms.write]; Publicar e concluir registros (publish) [plugin.forms.publish].
Interfaces declaradas Extensões /extensions.

Registro forms/form. form (Formulário): estado inicial draft. Transições draft → published. Campos description, schema. Obrigatórios schema. Escopo individual do registro. Permissão plugin.forms.manage.

Registro forms/submission. submission (Resposta): estado inicial draft. Transições draft → submitted. Campos form_id, form_revision, answers. Obrigatórios form_id, form_revision, answers. Escopo individual do registro. Permissão plugin.forms.manage.

## labels · Etiquetas de cartões

Versão 1.0.0 · active. CRUD base de etiquetas reutilizável para identificar alterações e classificar cartões de projetos.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/labels/labels.plugin.ts:3.
Capacidades Consultar etiquetas de cartões (labels.read) [boards.read]; Gerenciar etiquetas de cartões (labels.manage) [boards.write].

## meta-whatsapp-assistant · WhatsApp · Assistente do Rumo

Versão 1.0.0 · active. Conversa assistiva e ações organizacionais do Rumo por WhatsApp Cloud API.
Dependências ai.  Fonte products/rumo/app/apps/api/src/plugins/meta-whatsapp-assistant/meta-whatsapp-assistant.plugin.ts:6.
Capacidades Assistência do Rumo por WhatsApp (whatsapp.assistance) [ai.write, boards.write].
Interfaces declaradas WhatsApp · Assistente do Rumo /plugins?configure=meta-whatsapp-assistant.
Rotas de propriedade declarada observadas 8; exemplos GET /plugins/meta-whatsapp-assistant/configuration; GET /plugins/meta-whatsapp-assistant/options; GET /public/integrations/meta/whatsapp/webhook; HEAD /plugins/meta-whatsapp-assistant/configuration. As decisões detalhadas pertencem ao inventário de rota.

## notebooks · Cadernos

Versão 1.0.0 · active. Anotações pessoais e compartilháveis; o armazenamento e as permissões permanecem no Core.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/notebooks.ts:4.
Capacidades Consultar cadernos (read) [notebooks.read]; Gerenciar cadernos (write) [notebooks.write].

## policy-parameters · Parâmetros versionados

Versão 1.0.0 · active. Conjuntos de parâmetros publicados e referências congeladas.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.policy-parameters.read]; Criar e revisar registros (write) [plugin.policy-parameters.write]; Publicar e concluir registros (publish) [plugin.policy-parameters.publish].
Interfaces declaradas Extensões /extensions.

Registro policy-parameters/policy. policy (Política de parâmetros): estado inicial draft. Transições draft → published. Campos source_reference, parameters. Obrigatórios source_reference, parameters.

## privacy · Privacidade

Versão 1.0.0 · active. Inventário de tratamentos e acompanhamento de solicitações.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.privacy.read]; Criar e revisar registros (write) [plugin.privacy.write]; Publicar e concluir registros (publish) [plugin.privacy.publish].
Interfaces declaradas Extensões /extensions.

Registro privacy/activity. activity (Atividade de tratamento): estado inicial draft. Transições draft → published. Campos purpose, data_categories, subject_categories, legal_basis_reference, retention_reference, source_reference. Obrigatórios purpose, data_categories, subject_categories, legal_basis_reference, retention_reference.

Registro privacy/request. request (Solicitação de titular): estado inicial received. Transições received → identity_verification, triage, blocked; identity_verification → triage, blocked; triage → in_review, blocked; in_review → response_ready, blocked; response_ready → in_review, completed, blocked; blocked → triage. Campos request_type, opaque_reference, response_reference. Obrigatórios request_type, opaque_reference.

## process-board · Gestão de processos

Versão 1.0.0 · active. Quadro único com grupos, fases e registros de processos fornecidos por plugins, sem duplicar dados de negócio.
Dependências versioned-records, structured-view.  Fonte products/rumo/app/apps/api/src/plugins/process-board/process-board.plugin.ts:4.
Capacidades Consultar quadros de processos (read) [plugin.process-board.read, views.structured.use].

## project-boards · Criação de projetos e quadros

Versão 1.1.0 · active. Criação e cópia de quadros e cadastro de projetos, independente da IA e dos quadros fornecidos por outros plugins.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/project-boards/project-boards.plugin.ts:5.
Capacidades Criar quadros (boards) [boards.write]; Cadastrar projetos (projects) [projects.write].

## prompts · Prompts

Versão 1.0.0 · active. Base reutilizável de sessões, histórico, contexto, ferramentas, streaming e métricas de prompts.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/prompts/prompts.plugin.ts:1.
Capacidades Consultar sessões de prompts (read) [plugin.prompts.read]; Enviar prompts (write) [plugin.prompts.write].

## record-cards · Cartões de registros

Versão 1.0.0 · active. Comentários, anexos, checklist e datas nativos para registros de plugins, com acesso validado no registro original.
Dependências versioned-records, cards.  Fonte products/rumo/app/apps/api/src/plugins/record-cards/record-cards.plugin.ts:6.
Capacidades Consultar cartões de registros (read) [plugin.record-cards.read]; Colaborar nos cartões de registros (write) [plugin.record-cards.write].
Rotas de propriedade declarada observadas 8; exemplos GET /record-cards/:plugin/records/:id; GET /record-cards/boards/:board; GET /record-cards/mine; HEAD /record-cards/:plugin/records/:id. As decisões detalhadas pertencem ao inventário de rota.

## reference-library · Biblioteca de referências

Versão 1.0.0 · active. Documentos, diretrizes e taxonomias com publicação versionada.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.reference-library.read]; Criar e revisar registros (write) [plugin.reference-library.write]; Publicar e concluir registros (publish) [plugin.reference-library.publish].
Interfaces declaradas Extensões /extensions.

Registro reference-library/document. document (Documento): estado inicial draft. Transições draft → published. Campos content, source_reference, authority, topics, valid_from, valid_until. Obrigatórios content, source_reference.

Registro reference-library/guideline. guideline (Diretriz): estado inicial draft. Transições draft → published. Campos content, source_reference, topics. Obrigatórios content, source_reference.

## rumo-assistant · Rumo Assistant

Versão 1.0.0 · active. Conversa read-only com ferramentas de consulta dos plugins ativos e autorizados do Rumo.
Dependências prompts, ai.  Fonte products/rumo/app/apps/api/src/plugins/rumo-assistant.plugin.ts:3.
Capacidades Consultar o assistente (read) [plugin.rumo-assistant.read]; Enviar mensagens ao assistente (write) [plugin.rumo-assistant.write]; Consultar calendários autorizados (calendar-read) [calendar.read].
Interfaces declaradas Assistente /assistant.
Rotas de propriedade declarada observadas 14; exemplos GET /assistant/agents; GET /assistant/agents/runs; GET /assistant/agents/runs/:id; GET /assistant/conversations. As decisões detalhadas pertencem ao inventário de rota.

## rumo-finance · Inteligência financeira

Versão 1.0.0 · active. Integração pessoal consultiva Pluggy, painel financeiro e contexto individual de finanças.
Dependências rumo-assistant, prompts, ai.  Fonte products/rumo/app/apps/api/src/plugins/rumo-finance.ts:132.
Capacidades Consultar dados financeiros próprios (read) [plugin.rumo-finance.read]; Gerenciar dados e planejamento financeiros próprios (write) [plugin.rumo-finance.write].
Interfaces declaradas Finanças /finance.
Rotas de propriedade declarada observadas 20; exemplos GET /finance/dashboard; GET /finance/events; GET /finance/knowledge; GET /finance/settings. As decisões detalhadas pertencem ao inventário de rota.

## rumo-marketplace-cards · Anúncios do Rumo

Versão 1.0.0 · active. Cards de anúncios que referenciam os anúncios locais do Rumo; publicação externa permanece no adaptador OLX.
Dependências cards.  Fonte products/rumo/app/apps/api/src/plugins/rumo-cards.ts:62.
Capacidades Consultar anúncios (read) [plugin.rumo-marketplace-cards.read]; Editar anúncios (write) [plugin.rumo-marketplace-cards.write]; Publicar anúncios (publish) [plugin.rumo-marketplace-cards.publish].
Interfaces declaradas Anúncio; Anúncio vinculado.
Rotas de propriedade declarada observadas 16; exemplos DELETE /cards/:cardId/marketplace; GET /cards/:cardId/marketplace; GET /cards/:cardId/marketplace/history; GET /marketplace-cards/listings. As decisões detalhadas pertencem ao inventário de rota.

## rumo-nutrition · Inteligência nutricional

Versão 1.0.0 · active. Perfil nutricional pessoal, diário alimentar, indicadores determinísticos e estratégias versionadas.
Dependências rumo-assistant, prompts, ai.  Fonte products/rumo/app/apps/api/src/plugins/rumo-nutrition.plugin.ts:3.
Capacidades Consultar dados nutricionais próprios (read) [plugin.rumo-nutrition.read]; Gerenciar dados nutricionais próprios (write) [plugin.rumo-nutrition.write].
Interfaces declaradas Saúde alimentar /nutrition.
Rotas de propriedade declarada observadas 13; exemplos GET /nutrition/dashboard; GET /nutrition/foods; HEAD /nutrition/dashboard; HEAD /nutrition/foods. As decisões detalhadas pertencem ao inventário de rota.

## rumo-olx · Anúncios OLX

Versão 1.0.0 · active. Cadastro privado de produtos e rascunhos de anúncios no Rumo.
Dependências external-project-spider, rumo-marketplace-cards.  Fonte products/rumo/app/apps/api/src/plugins/rumo-olx/rumo-olx.plugin.ts:4.
Capacidades Consultar anúncios (read) [plugin.rumo-olx.read]; Editar anúncios (write) [plugin.rumo-olx.write].
Interfaces declaradas Anúncios /olx.
Rotas de propriedade declarada observadas 56; exemplos DELETE /olx/api-connection; DELETE /olx/images/:id; DELETE /olx/price-observations/:id; DELETE /olx/session. As decisões detalhadas pertencem ao inventário de rota.

## rumo-settings · Configurações do Rumo

Versão 1.0.0 · active. Configurações próprias da plataforma Rumo, desacopladas das preferências compartilhadas do Core.
Dependências settings.  Fonte products/rumo/app/apps/api/src/plugins/rumo-settings.ts:3.
Interfaces declaradas Identidade do Rumo /profile?tab=branding; Assistentes do Rumo /plugins.

## rumo-tasks-cards · Tarefas do Rumo

Versão 1.0.0 · active. Especialização pessoal de tarefas; não contém execução de código nem exige IA.
Dependências cards.  Fonte products/rumo/app/apps/api/src/plugins/rumo-cards.ts:5.
Capacidades Consultar tarefas no assistente (assistant-read) [plugin.rumo-tasks-cards.read].
Interfaces declaradas Tarefa; Tarefa do Rumo.
Rotas de propriedade declarada observadas 3; exemplos GET /cards/:cardId/tasks; HEAD /cards/:cardId/tasks; POST /cards/:cardId/tasks/complete. As decisões detalhadas pertencem ao inventário de rota.

## settings · Configurações

Versão 1.0.0 · active. Base agnóstica para descobrir e apresentar configurações compartilhadas e módulos de configuração dos produtos.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/settings.ts:4.
Capacidades Consultar configurações (read) [settings.read]; Administrar configurações (manage) [settings.manage].
Interfaces declaradas Configurações compartilhadas.

## structured-view · Gestão estruturada

Versão 1.0.0 · active. Lista de demandas, filtros salvos, hierarquia de contextos e detalhes em modal centralizado.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/board-views/board-view.plugins.ts:8.
Interfaces declaradas Gestão estruturada.

## terms · Termos e aceites

Versão 1.0.0 · active. Publicação de termos e histórico de aceite por usuário.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.terms.read]; Criar e revisar registros (write) [plugin.terms.write]; Publicar e concluir registros (publish) [plugin.terms.publish].
Interfaces declaradas Extensões /extensions.

Registro terms/term. term (Termo): estado inicial draft. Transições draft → published. Campos content, source_reference. Obrigatórios content.

## vault · Cofre

Versão 1.1.0 · active. Credenciais privadas criptografadas, organizadas por nome. Anotações pertencem ao plugin Caderno; variáveis de ambiente pertencem ao subplugin Cofre do Workspace.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/plugins/vault/vault.plugin.ts:6.
Capacidades Consultar o Cofre (read) [vault.read]; Editar o Cofre (write) [vault.write].
Rotas de propriedade declarada observadas 15; exemplos DELETE /vault/:id; GET /backups/vault; GET /vault; GET /vault/:id. As decisões detalhadas pertencem ao inventário de rota.

## versioned-records · Registros versionados

Versão 1.0.0 · active. Histórico imutável, referências a versões e operações idempotentes para extensões.
Dependências workspaces.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:88.
Rotas de propriedade declarada observadas 26; exemplos GET /extensions; GET /extensions/:plugin/me/records/:kind; GET /extensions/:plugin/records/:id; GET /extensions/:plugin/records/:id/attachments/:revision/:attachmentId. As decisões detalhadas pertencem ao inventário de rota.

## workflows · Processos e triagem

Versão 1.0.0 · active. Fluxos configuráveis, protocolos, revisões e pedidos de complemento.
Dependências versioned-records.  Fonte products/rumo/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.workflows.read]; Criar e revisar registros (write) [plugin.workflows.write]; Publicar e concluir registros (publish) [plugin.workflows.publish].
Interfaces declaradas Extensões /extensions.

Registro workflows/definition. definition (Definição de fluxo): estado inicial draft. Transições draft → published. Campos states, initial_state, transitions. Obrigatórios states, initial_state, transitions.

Registro workflows/process. process (Processo): estado inicial active. Transições active → completed. Campos definition_id, definition_revision, current_state, protocol, target_type, target_id. Obrigatórios definition_id, definition_revision.

Registro workflows/review. review (Revisão de triagem): estado inicial draft. Transições draft → published. Campos process_id, outcome, reason, checks. Obrigatórios process_id, outcome, reason, checks.

Registro workflows/followup. followup (Pedido de complemento): estado inicial open. Transições open → responded; responded → returned, resolved; returned → responded. Campos process_id, reason, responsible_user_id, due_at, response. Obrigatórios process_id, reason, responsible_user_id, due_at.

## workspace-branding · Identidade visual de workspace

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/workspaces/workspace-branding.definition.ts:3.
Rotas de propriedade declarada observadas 2; exemplos GET /public/workspace-branding/host; HEAD /public/workspace-branding/host. As decisões detalhadas pertencem ao inventário de rota.

## workspaces · Grupos

Versão 1.0.0 · active. Grupos organizam quadros e membros com permissões do RBAC central.
Dependências nenhuma declarada.  Fonte products/rumo/app/apps/api/src/workspaces/workspaces.definition.ts:3.
Capacidades Visualizar grupos (workspaces.read) [workspaces.read]; Criar grupos (workspaces.write) [workspaces.write]; Administrar compartilhamento (workspaces.manage) [workspaces.manage].
Interfaces declaradas Grupos /workspaces; Configurar grupos /workspaces.
Rotas de propriedade declarada observadas 21; exemplos DELETE /workspaces/:id/members/:user; DELETE /workspaces/:id/resources/:type/:resource; GET /workspaces; GET /workspaces/:id. As decisões detalhadas pertencem ao inventário de rota.

## Regras distribuídas revisadas

As regras abaixo são incluídas quando os hashes de suas fontes permanecem vigentes.

### consentimento-nutricao

A consulta nutricional sem consentimento ativo devolve coleções vazias. Escritas verificam autorização e consentimento do proprietário. Concessão e revogação de consentimento mantêm política versionada e auditoria. Fontes products/rumo/app/apps/api/src/application/rumo-nutrition.ts:28; products/rumo/app/apps/api/src/infrastructure/rumo-nutrition.ts:202.

### financas-consultivas

A configuração financeira pertence ao proprietário e guarda credenciais cifradas. A classificação de transação é vinculada ao proprietário e identificador de item e transação. O agente financeiro é consultivo e recebe resultados autorizados das ferramentas. Fontes products/rumo/app/apps/api/src/infrastructure/rumo-finance.ts:98; products/rumo/app/apps/api/src/infrastructure/rumo-finance.ts:323; products/rumo/app/apps/api/src/domain/rumo-assistant.ts:43.

### olx-sessao-e-notificacao

A sessão OLX é persistida cifrada por proprietário, com intervalo configurável de verificação. O probe utiliza contexto HTTP sem executar scripts, classifica respostas desconhecidas como unknown e notifica quando a sessão passa a expirada. A captura e a verificação registram estados operacionais distintos, sem medir os corpos de autenticação. Fontes products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.ts:52; products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.ts:62; products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.ts:68; packages/orbit-observability/src/integration-observation-collector.ts:21; products/rumo/app/apps/api/src/plugins/rumo-olx/browser-resource-observation.ts:19.

### olx-operacoes-idempotentes

A fila de operações OLX exige confirmação explícita e identidade do proprietário; a chave request_id recupera a mesma operação e impede reaproveitamento para outro anúncio ou tipo. O anúncio deve pertencer ao proprietário. Fontes products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts:21; products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts:23.

### mercado-e-comparaveis

O serviço organiza produtos e anúncios por proprietário e disponibiliza observações de preço com agregados regionais, incluindo mínimo, mediana e máximo. A prontidão de publicação é uma operação específica do anúncio. Fontes products/rumo/app/apps/api/src/application/rumo-olx-catalog.ts:81; products/rumo/app/apps/api/src/infrastructure/rumo-olx-catalog.ts:75; products/rumo/app/apps/api/src/infrastructure/rumo-olx-catalog.ts:190; products/rumo/app/apps/api/src/domain/rumo-olx-catalog.ts:142.

### assistente-contexto-protegido

As conversas nutricionais e financeiras usam envelopes protegidos por campo. A sessão do assistente e o acesso ao agente especializado são autorizados antes de disponibilizar as ferramentas apropriadas. Fontes products/rumo/app/apps/api/src/infrastructure/rumo-assistant.ts:12; products/rumo/app/apps/api/src/infrastructure/rumo-assistant.ts:28; products/rumo/app/apps/api/src/application/rumo-assistant.ts:106.

### revisao-editorial-descobertas

A promoção de uma descoberta de execução exige política editorial vigente, avaliação de fonte compatível, aprovação por ator distinto do proponente e publicação explícita. A autorização usa a sessão autenticada e permissões editoriais específicas, com vínculo de quadro e projeto ao Grupo quando compartilhados. O OKE revalida a publicação e suas fontes antes de utilizar seu conteúdo; retiradas e versões anteriores permanecem em histórico autorizado. Fontes packages/orbit-core/src/execution/discovery-review-access-host.ts:46; packages/orbit-core/src/execution/discovery-review-access-host.ts:61; packages/orbit-core/src/execution/discovery-review-runtime.ts:75; packages/orbit-core/src/execution/discovery-review-runtime.ts:94; packages/orbit-core/src/execution/discovery-review-repository.ts:88.

### embeddings-locais-assistivos

O provedor semântico configurado como local aceita apenas endpoint loopback autenticado, usa modelo e dimensão fixados, aplica limiares de confiança e mantém o cache de vetores segregado por Grupo, plugin e coleção. A seleção semântica de agentes exige margem de confiança. Fontes packages/orbit-core/src/domain/embedding-models.ts:8; packages/orbit-core/src/application/knowledge-vector-ranking.ts:44; packages/orbit-core/src/plugins/ai/agent-suggestion.ts:30.

### grafo-funcional-revisado

O catálogo funcional revisado e vigente permite projetar entidades de plugins e regras, relações de dependência e autoridade e vínculos por fonte aprovada. A projeção valida hashes e escopo; entidades virtuais não concedem leitura da fonte e a recuperação contextual revalida a âncora autorizada. Quando o corpus autorizado excede o limite de trechos, a seleção determinística preserva uma representação por fonte e prioriza termos relevantes antes do BM25. O limite de bytes e documentos continua obrigatório. Fontes packages/orbit-core/src/execution/knowledge-record-contract.js:101; packages/orbit-core/src/execution/knowledge-host.ts:216; packages/orbit-core/src/application/knowledge-retrieval.ts:94.

### monitoramento-agregados-ia

O monitoramento de produto apresenta contagens de filas por rota de execução conhecida, operações do diário de IA, falhas, tokens efetivamente medidos e execuções de agentes, com dados agregados do próprio ambiente. O plugin de IA governa a disponibilidade das métricas assistivas; fontes indisponíveis e modo desconhecido mantêm indicação explícita. Fontes packages/orbit-core/src/monitoring.ts:114; packages/orbit-core/src/monitoring.ts:121; packages/orbit-ui/src/components/product-operations-panel.tsx:27.

### edicao-modular-cards

O pacote opcional Cards executa a edição genérica, posicionamento de espelhos, normalização de agendamento, regras de datas, recorrência, persistência com revisão e efeitos delegados ao host. Os hosts mantêm suas políticas de acesso, classificação e eventos. A especialização de desenvolvimento conserva o autorun no Workspace, e os módulos operacionais mantêm suas regras próprias. Fontes packages/orbit-cards/src/cards-update.ts:161; packages/orbit-cards/src/cards.plugin.ts:1.

### orcamento-assistencia-textual

A assistência de texto e documental admite política de orçamento por etapa, registra estimativa textual e reserva de saída, bloqueia o despacho quando a estimativa excede o limite e preserva uso parcial ou ausente. Os recibos de atividade são agregados pelo OAM sem expor o conteúdo protegido. Fontes packages/orbit-core/src/plugins/ai/codex-provider.ts:193; packages/orbit-core/src/plugins/ai/activity-repository.ts:4; packages/orbit-core/sql/migrations/327_ai_activity_budget_receipt.sql:1; packages/orbit-observability/src/infrastructure/observability-queries.ts:9.

### contexto-documental-olx

Os rascunhos e diagnósticos documentais do OLX selecionam regras assistivas pertinentes da versão revisada do contrato e registram a origem e o conteúdo entregue por hash. A mudança do contrato restabelece automaticamente a política integral. As demais rotas preservam o contrato completo. Fontes packages/orbit-core/src/orbit-architecture-prompt.ts:88; packages/orbit-core/src/plugins/ai/codex-provider.ts:179; products/rumo/app/apps/api/src/plugins/rumo-olx/ai-assistance.ts:19.

### ciclo-transacional-de-prompts

A admissão de uma execução de prompt é transacional por Card e revisão, com chave idempotente e checagens da política do host. Perguntas conservam o mesmo run e são respondidas pelo autor. O plugin compartilha fila, coordenação física, cancelamento, revalidação contextual, streaming e finalização; cada host mantém autorização e composição próprias. Gravações parciais são agrupadas e restringidas ao worker vigente e estado em execução. A chave de comentário é reservada e o replay idempotente só devolve a execução ao mesmo autor, tanto na consulta preliminar quanto sob lock transacional. O coordenador delega comandos de persistência e bloqueio do cartão ao repositório, mantendo a transação de publicação de comentário e conclusão sob a mesma propriedade do worker. Fontes packages/orbit-prompts/src/card-prompt-store.ts:33; packages/orbit-prompts/src/card-prompt-store.ts:79; packages/orbit-prompts/src/card-prompt-execution.ts:77; packages/orbit-prompts/src/card-prompt-run-repository.ts:101; packages/orbit-prompts/src/card-prompt-store.ts:20.

### trello-escopo-e-criacao-incerta

Quando instalado e ativo, Trello sincroniza apenas cartões comuns do quadro autorizado, revalida a escrita do ator associado à conexão e exige o plugin Cards. Uma criação com resposta inconclusiva bloqueia novo POST até conciliação explícita, preservando a tentativa persistida. Cofre, registros vinculados e cartões de outro quadro não são exportados. Fontes packages/orbit-core/src/plugins/trello/trello-sync.service.ts:45; packages/orbit-core/src/plugins/trello/trello-sync.service.ts:189; packages/orbit-core/sql/migrations/330_trello_sync.sql:34.

