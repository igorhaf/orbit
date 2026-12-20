# Catálogo funcional · dev

Identidade dev, contrato Core 1.0.1, fonte compartilhada 1.19.241. Autoridade: inventário assinado do host e fontes com hash. Os estados ativos, bloqueados e desativados representam a observação capturada.

Manifesto estruturado: Data Doc/Functional Catalog/dev/catalog.json. A disponibilidade de integração externa e a execução de todas as regras distribuídas requerem evidências próprias.

Capacidades de plataforma por família de rota observada: access (38), account (18), ai (10), architecture (2), auth (13), backups (19), branding (3), calendar (16), card-attachments (2), card-merges (1), card-types (3), checklist (2), checklist-items (3), comment-attachments (2), email (3), favorites (1), health (2), home (2), inbox (3), mail (15), monitoring (5), notebooks (6), notifications (9), plugins (16), record-cards (3), settings (6), trash (2).

## adope-courses · Formação e cursos Adope

Versão 1.0.0 · blocked. Cursos, chamadas, tópicos, status e conteúdo da seção de formação.
Dependências adope-site, cms-content. Bloqueado por adope-site, cms-toolkit, crm-toolkit, crm-leads. Fonte forge/app/apps/api/src/plugins/cms/adope-home.plugin.ts:21.
Capacidades Consultar cursos da Adope (content.read) [adope.courses.read]; Editar cursos da Adope (content.write) [adope.courses.write].
Interfaces declaradas Formação e cursos Adope /site?section=courses.

## adope-events · Agenda de eventos Adope

Versão 1.0.0 · blocked. Cadastro e publicação dos eventos exibidos na agenda pública da Adope, com datas próprias e estado editorial.
Dependências adope-site. Bloqueado por adope-site, cms-toolkit, crm-toolkit, crm-leads. Fonte forge/app/apps/api/src/plugins/adope-events/adope-events.plugin.ts:76.
Capacidades Consultar a agenda de eventos (events.read) [adope.events.read]; Editar a agenda de eventos (events.write) [adope.events.write].
Interfaces declaradas Agenda /site/events.

## adope-faq · Dúvidas e privacidade Adope

Versão 1.0.0 · blocked. Perguntas frequentes e informações de privacidade exibidas no site.
Dependências adope-site, cms-content. Bloqueado por adope-site, cms-toolkit, crm-toolkit, crm-leads. Fonte forge/app/apps/api/src/plugins/cms/adope-home.plugin.ts:21.
Capacidades Consultar dúvidas e privacidade da Adope (content.read) [adope.faq.read]; Editar dúvidas e privacidade da Adope (content.write) [adope.faq.write].
Interfaces declaradas Dúvidas e privacidade Adope /site?section=faq.

## adope-homepage · Apresentação e identidade Adope

Versão 1.0.0 · blocked. Textos institucionais, chamada principal, apresentação, percurso e rodapé da home.
Dependências adope-site, cms-content. Bloqueado por adope-site, cms-toolkit, crm-toolkit, crm-leads. Fonte forge/app/apps/api/src/plugins/cms/adope-home.plugin.ts:21.
Capacidades Consultar apresentação e identidade da home (content.read) [adope.homepage.read]; Editar apresentação e identidade da home (content.write) [adope.homepage.write].
Interfaces declaradas Apresentação e identidade Adope /site?section=homepage.

## adope-membership · Associação Adope

Versão 1.0.0 · blocked. Apresentação da associação, benefícios e chamada para participação.
Dependências adope-site, cms-content. Bloqueado por adope-site, cms-toolkit, crm-toolkit, crm-leads. Fonte forge/app/apps/api/src/plugins/cms/adope-home.plugin.ts:21.
Capacidades Consultar conteúdo de associação da Adope (content.read) [adope.membership.read]; Editar conteúdo de associação da Adope (content.write) [adope.membership.write].
Interfaces declaradas Associação Adope /site?section=membership.

## adope-site · Site Adope

Versão 1.1.0 · disabled. Composição e identidade editorial do site Adope sobre os plugins CMS base.
Dependências cms-toolkit, cms-content, cms-media, cms-taxonomy, cms-navigation, cms-templates, crm-toolkit, crm-leads. Bloqueado por cms-toolkit, crm-toolkit, crm-leads. Fonte forge/app/apps/api/src/plugins/cms/adope-site.plugin.ts:6.
Interfaces declaradas Site /site.

## adope-site-assets · Imagens do site Adope

Versão 1.0.0 · blocked. Vínculos de imagens da home com a biblioteca de mídia do CMS.
Dependências adope-site, cms-content, cms-media. Bloqueado por adope-site, cms-toolkit, crm-toolkit, crm-leads. Fonte forge/app/apps/api/src/plugins/cms/adope-home.plugin.ts:21.
Capacidades Consultar imagens do site Adope (content.read) [adope.assets.read]; Editar imagens do site Adope (content.write) [adope.assets.write].
Interfaces declaradas Imagens do site Adope /site?section=assets.

## ai · Inteligência artificial

Versão 1.0.0 · active. Assistência de texto, diálogo, busca semântica e execução com provedores de IA.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/ai/ai.plugin.ts:49.
Capacidades Configurações e filas de IA (ai.settings) [ai.read, queues.read, queues.write]; Assistência de IA (ai.assistance) [ai.write].
Ações Gerar resposta de IA (complete) [ai.write].
Interfaces declaradas Assistente de IA.
Rotas de propriedade declarada observadas 30; exemplos GET /ai/models; GET /ai/operational-agents; GET /ai/operational-agents/runs; GET /ai/operational-agents/runs/:id. As decisões detalhadas pertencem ao inventário de rota.

## annotations · Anotações

Versão 1.0.0 · active. Extensão nominal de Cadernos na Gastro Oceânica. Mantém as permissões, rotas e dados do plugin pai.
Dependências notebooks.  Fonte forge/app/apps/api/src/plugins/annotations/definition.ts:3.

## assessments · Matrizes de avaliação

Versão 1.0.0 · active. Dimensões, critérios e resultados configuráveis.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.assessments.read]; Criar e revisar registros (write) [plugin.assessments.write]; Publicar e concluir registros (publish) [plugin.assessments.publish].
Interfaces declaradas Extensões /extensions.

Registro assessments/matrix. matrix (Matriz): estado inicial draft. Transições draft → published. Campos outcomes, dimensions. Obrigatórios outcomes, dimensions.

## audit-history · Auditoria verificável

Versão 1.0.0 · active. Verificação de integridade da cadeia de eventos auditados da Orbita.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/audit.ts:8.
Capacidades Consultar integridade da auditoria (read) [access.audit.read].
Interfaces declaradas Extensões /extensions.

## board-view · Quadro visual

Versão 1.0.0 · active. Visualização de quadros em colunas e cartões.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/board-views/board-view.plugins.ts:3.
Interfaces declaradas Quadro visual.

## cards · Cartões

Versão 1.1.0 · active. Quadros, listas, cartões, movimentação e colaboração genérica. Não depende de IA nem de regras de domínio.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/cards.plugin.ts:21.
Capacidades Consultar cartões (read) [boards.read]; Editar cartões (write) [boards.write].
Interfaces declaradas Gestão de negócio.
Rotas de propriedade declarada observadas 125; exemplos DELETE /boards/:boardId/custom-fields/:id; DELETE /boards/:id; DELETE /boards/:id/background; DELETE /boards/:id/members/:memberId. As decisões detalhadas pertencem ao inventário de rota.

## cloudflare-tunnel · Cloudflare Tunnel

Versão 1.0.0 · disabled. Administração opcional do binário oficial cloudflared.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/cloudflare-tunnel/cloudflare-tunnel.plugin.ts:113.
Capacidades Consultar tunnel (tunnel.read); Administrar tunnel (tunnel.manage) [process.execute].
Ações Consultar estado (status); Detectar cloudflared (detect); Validar configuração (validate); Iniciar tunnel (start); Parar tunnel (stop); Reiniciar tunnel (restart).
Interfaces declaradas Cloudflare Tunnel /plugins?configure=cloudflare-tunnel.

## cms-content · Conteúdo e páginas

Versão 1.0.0 · blocked. Páginas, artigos, estados de publicação, links permanentes e revisões.
Dependências cms-toolkit. Bloqueado por cms-toolkit. Fonte forge/app/apps/api/src/plugins/cms/cms.plugin.ts:32.
Capacidades content (content.read) [cms.content.read]; content (content.write) [cms.content.write].
Rotas de propriedade declarada observadas 26; exemplos DELETE /site/entries/:id; GET /site/entries; GET /site/entries/:id; GET /site/entries/:id/revisions. As decisões detalhadas pertencem ao inventário de rota.

## cms-media · Biblioteca de mídia

Versão 1.0.0 · blocked. Biblioteca de mídia e imagens destacadas.
Dependências cms-toolkit. Bloqueado por cms-toolkit. Fonte forge/app/apps/api/src/plugins/cms/cms.plugin.ts:33.
Capacidades media (media.read) [cms.media.read]; media (media.write) [cms.media.write].

## cms-navigation · Menus de navegação

Versão 1.0.0 · blocked. Menus compostos por links internos e externos.
Dependências cms-toolkit, cms-content. Bloqueado por cms-toolkit. Fonte forge/app/apps/api/src/plugins/cms/cms.plugin.ts:35.
Capacidades navigation (navigation.read) [cms.navigation.read]; navigation (navigation.write) [cms.navigation.write].

## cms-taxonomy · Categorias e tags

Versão 1.0.0 · blocked. Taxonomias reutilizáveis para classificar páginas e artigos.
Dependências cms-toolkit, cms-content. Bloqueado por cms-toolkit. Fonte forge/app/apps/api/src/plugins/cms/cms.plugin.ts:34.
Capacidades taxonomy (taxonomy.read) [cms.taxonomy.read]; taxonomy (taxonomy.write) [cms.taxonomy.write].

## cms-templates · Templates do site

Versão 1.0.0 · blocked. Templates e opções de apresentação do site.
Dependências cms-toolkit, cms-content. Bloqueado por cms-toolkit. Fonte forge/app/apps/api/src/plugins/cms/cms.plugin.ts:36.
Capacidades templates (templates.read) [cms.templates.read]; templates (templates.write) [cms.templates.write].

## cms-toolkit · Toolkit de CMS

Versão 2.0.0 · disabled. Plugin base agnóstico para composição de CMS; sem subplugins não registra rotas, permissões nem recursos de produto.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/cms/cms.plugin.ts:31.

## compliance · Declarações e conflitos

Versão 1.0.0 · active. Declarações de relações e tratamento de conflitos de interesse.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.compliance.read]; Criar e revisar registros (write) [plugin.compliance.write]; Publicar e concluir registros (publish) [plugin.compliance.publish].
Interfaces declaradas Extensões /extensions.

Registro compliance/disclosure. disclosure (Declaração): estado inicial draft. Transições draft → published. Campos relationship_type, related_resource_type, related_resource_id, statement, expires_at. Obrigatórios relationship_type, statement.

Registro compliance/case. case (Caso de conformidade): estado inicial open. Transições open → in_review; in_review → resolved, dismissed. Campos reason, resolution, decision_reference, disclosure_id. Obrigatórios reason.

## crm-leads · Contatos e oportunidades

Versão 1.0.0 · disabled. Recebe contatos consentidos e oferece uma caixa de entrada protegida para acompanhamento.
Dependências crm-toolkit. Bloqueado por crm-toolkit. Fonte forge/app/apps/api/src/plugins/crm/crm.plugin.ts:24.
Capacidades Ler contatos (leads.read) [crm.leads.read]; Acompanhar contatos (leads.write) [crm.leads.write].
Interfaces declaradas Contatos /crm/leads.

## crm-toolkit · Toolkit de CRM

Versão 1.0.0 · disabled. Base agnóstica para composição de CRM. Sem subplugins não registra rotas nem recursos de produto.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/crm/crm.plugin.ts:19.

## deadlines · Prazos e SLA

Versão 1.0.0 · active. Relógios configuráveis com pausa, retomada e prorrogação.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.deadlines.read]; Criar e revisar registros (write) [plugin.deadlines.write]; Publicar e concluir registros (publish) [plugin.deadlines.publish].
Interfaces declaradas Extensões /extensions.

Registro deadlines/clock. clock (Prazo): estado inicial running. Transições running → paused, completed; paused → running, completed. Campos duration_days, started_at, due_at, paused_at, target_type, target_id. Obrigatórios duration_days.

## delivery · Delivery Pipelines

Versão 1.1.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/delivery/controller.ts:45.
Capacidades Executar Delivery Pipeline (pipeline.run) [process.execute].
Ações Executar pipeline do card (run).
Rotas de propriedade declarada observadas 26; exemplos DELETE /delivery/pipelines/:id; GET /delivery/catalog; GET /delivery/pipelines/:id/steps; GET /delivery/projects/:id. As decisões detalhadas pertencem ao inventário de rota.

## documents · Documentos versionados

Versão 1.0.0 · active. Arquivos, verificações de integridade e revisão de anonimização.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.documents.read]; Criar e revisar registros (write) [plugin.documents.write]; Publicar e concluir registros (publish) [plugin.documents.publish].
Interfaces declaradas Extensões /extensions.

Registro documents/document. document (Documento): estado inicial draft. Transições draft → published. Campos file_name, mime_type, size_bytes, sha256, variant, source_id, source_revision, related_record_id, related_record_revision, file_revision, scan_status. Obrigatórios file_name, mime_type, size_bytes, sha256, variant, file_revision, scan_status. Escopo individual do registro. Permissão plugin.documents.manage.

Registro documents/review. review (Revisão independente): estado inicial draft. Transições draft → published. Campos document_id, document_revision, decision, checks, reason. Obrigatórios document_id, document_revision, decision, checks, reason. Escopo individual do registro. Permissão plugin.documents.manage.

## dropbox · Dropbox

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/dropbox/dropbox.plugin.ts:65.
Capacidades Ler arquivos (files.read) [files.read]; Criar links compartilháveis (sharing.write) [sharing.write].
Ações Listar pasta (list_folder) [files.read]; Buscar arquivos (search_files) [files.read]; Obter detalhes do arquivo (get_metadata) [files.read]; Criar link compartilhável (create_shared_link) [sharing.write].
Interfaces declaradas Dropbox /plugins?configure=dropbox.
Rotas de propriedade declarada observadas 11; exemplos GET /dropbox/files; GET /dropbox/oauth/callback; GET /dropbox/oauth/start; GET /dropbox/search. As decisões detalhadas pertencem ao inventário de rota.

## external-project-spider · Rastreio de projetos externos

Versão 1.0.0 · disabled. Rastreia somente páginas públicas autorizadas, preserva evidências limitadas e mantém demandas em revisão humana.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/external-project-spider/definition.ts:7.
Capacidades Consultar rastreios (spider.read) [plugin.external-project-spider.read]; Criar rastreios e revisar evidências (spider.write) [plugin.external-project-spider.write].
Rotas de propriedade declarada observadas 17; exemplos GET /external-project-spider/jobs; GET /external-project-spider/jobs/:id; GET /spider-operations/jobs; GET /spider-operations/jobs/:id/demands. As decisões detalhadas pertencem ao inventário de rota.

## filesystem · Arquivos do projeto

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/execution/registries.ts:68.
Capacidades Ler arquivos (filesystem.read) [filesystem.read].
Ações Ler arquivo (read) [filesystem.read].

## forms · Formulários

Versão 1.0.0 · active. Definições configuráveis, rascunhos e submissões versionadas.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.forms.read]; Criar e revisar registros (write) [plugin.forms.write]; Publicar e concluir registros (publish) [plugin.forms.publish].
Interfaces declaradas Extensões /extensions.

Registro forms/form. form (Formulário): estado inicial draft. Transições draft → published. Campos description, schema. Obrigatórios schema. Escopo individual do registro. Permissão plugin.forms.manage.

Registro forms/submission. submission (Resposta): estado inicial draft. Transições draft → submitted. Campos form_id, form_revision, answers. Obrigatórios form_id, form_revision, answers. Escopo individual do registro. Permissão plugin.forms.manage.

## git · Git

Versão 1.1.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/git/git.plugin.ts:307.
Capacidades Ler histórico Git (history.read) [repository.read]; Criar commits (commit.write) [repository.write]; Executar pipelines (pipeline.run) [process.execute].
Ações Consultar commits do card (history); Criar commit Conventional Commits (commit); Executar add, push ou pull (operation); Operações Git de Delivery (repository_operation); Executar pipeline do projeto (deploy).
Interfaces declaradas Git e deploy /profile?tab=projects.
Rotas de propriedade declarada observadas 32; exemplos DELETE /git/columns/:listId/stages/:targetId; DELETE /git/repositories/:id; DELETE /git/targets/:id; GET /git/cards/:id. As decisões detalhadas pertencem ao inventário de rota.

## github · GitHub

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/github/github.plugin.ts:86.
Capacidades Ler repositórios (repository.read) [repository.read]; Alterar repositórios (repository.write) [repository.write]; Ler issues (issues.read) [issues.read]; Alterar issues (issues.write) [issues.write]; Ler pull requests (pull_requests.read) [pull_requests.read]; Alterar pull requests (pull_requests.write) [pull_requests.write]; Ler branches (branches.read) [branches.read]; Criar branches (branches.write) [branches.write].
Ações Listar repositórios (list_repositories) [repository.read]; Obter issue (get_issue) [issues.read]; Criar issue (create_issue) [issues.write]; Atualizar issue (update_issue) [issues.write]; Criar branch (create_branch) [branches.write]; Obter pull request (get_pull_request) [pull_requests.read]; Criar pull request (create_pull_request) [pull_requests.write]; Comentar pull request (comment_pull_request) [pull_requests.write]; Listar arquivos do pull request (list_pull_request_files) [pull_requests.read]; Obter diff do pull request (get_pull_request_diff) [pull_requests.read].
Interfaces declaradas GitHub /plugins?configure=github.
Rotas de propriedade declarada observadas 12; exemplos GET /github/oauth/callback; GET /github/oauth/start; GET /github/repositories; GET /github/status. As decisões detalhadas pertencem ao inventário de rota.

## gmail · Gmail

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/mail/mail.service.ts:171.
Capacidades Ler e pesquisar mensagens (mail.read) [mail.read]; Criar rascunhos (mail.draft) [mail.draft]; Enviar e responder mensagens (mail.send) [mail.send].
Ações Pesquisar e-mail (search) [mail.read]; Obter conversa (get_thread) [mail.read]; Obter mensagem (get_message) [mail.read]; Criar rascunho (create_draft) [mail.draft]; Enviar e-mail (send) [mail.send]; Responder e-mail (reply) [mail.send].
Interfaces declaradas Gmail /plugins?configure=gmail.
Rotas de propriedade declarada observadas 13; exemplos GET /mail/:provider/messages/:id; GET /mail/:provider/threads; GET /mail/:provider/threads/:id; GET /mail/gmail/oauth/callback. As decisões detalhadas pertencem ao inventário de rota.

## google_calendar · Google Calendar

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/calendar/google-calendar.plugin.ts:1063.
Capacidades Ler eventos (calendar.events.read); Alterar eventos (calendar.events.write); Consultar disponibilidade (calendar.availability.read).
Ações Listar calendários (google_calendar.list_calendars) [calendar.events.read]; Listar eventos (google_calendar.list_events) [calendar.events.read]; Obter evento (google_calendar.get_event) [calendar.events.read]; Criar evento (google_calendar.create_event) [calendar.events.write]; Atualizar evento (google_calendar.update_event) [calendar.events.write]; Excluir evento (google_calendar.delete_event) [calendar.events.write]; Consultar disponibilidade (google_calendar.get_availability) [calendar.availability.read].
Interfaces declaradas Calendar /calendar; Google Calendar /calendar?settings=google_calendar.
Rotas de propriedade declarada observadas 9; exemplos GET /calendar/google/oauth/callback; GET /calendar/google/oauth/start; GET /calendar/google/status; HEAD /calendar/google/oauth/callback. As decisões detalhadas pertencem ao inventário de rota.

## google_drive · Google Drive

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/google/drive-backup.plugin.ts:158.
Capacidades Salvar backup criptografado (backup.upload) [backup.write].
Ações Enviar backup existente (upload_existing).
Interfaces declaradas Backup no Google Drive /backups.
Rotas de propriedade declarada observadas 4; exemplos GET /google/drive/oauth/callback; GET /google/drive/oauth/start; HEAD /google/drive/oauth/callback; HEAD /google/drive/oauth/start. As decisões detalhadas pertencem ao inventário de rota.

## iclinic-project-spider · Rastreio de referência iClinic

Versão 1.0.0 · disabled. Subplugin de domínio iClinic; agrupa demandas pelos componentes documentados no projeto Gastro e conserva a classificação de evidência.
Dependências external-project-spider, ai. Bloqueado por external-project-spider. Fonte forge/app/apps/api/src/plugins/external-project-spider/saas/iclinic.ts:21.
Capacidades Mapear referência iClinic (iclinic.map) [plugin.iclinic-project-spider.read, plugin.iclinic-project-spider.write].
Interfaces declaradas Rastreio externo /external-project-spider.

## labels · Etiquetas de cartões

Versão 1.0.0 · active. CRUD base de etiquetas reutilizável para identificar alterações e classificar cartões de projetos.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/labels/labels.plugin.ts:3.
Capacidades Consultar etiquetas de cartões (labels.read) [boards.read]; Gerenciar etiquetas de cartões (labels.manage) [boards.write].
Rotas de propriedade declarada observadas 4; exemplos DELETE /boards/:id/labels/:labelId; PATCH /boards/:id/labels/:labelId; POST /boards/:id/labels; POST /cards/:cardId/labels/:labelId/toggle. As decisões detalhadas pertencem ao inventário de rota.

## local-tools · Ferramentas locais

Versão 1.1.2 · active. Operações determinísticas autorizadas de engenharia e inspeção.
Dependências filesystem.  Fonte forge/app/apps/api/src/plugins/local-tools.plugin.ts:5.
Capacidades Inspeção de fontes (inspect) [filesystem.read]; Análise determinística (analyze) [filesystem.read, process.execute]; Executar validação (validate) [filesystem.read, filesystem.write, process.execute].
Ações Inspecionar arquivo (inspect-file) [filesystem.read]; Estado Git (git-status) [filesystem.read, process.execute]; Resumo do diff Git (git-diff-summary) [filesystem.read, process.execute]; Inventário de dependências (dependency-inventory) [filesystem.read, process.execute]; Planejar cobertura (coverage-plan) [filesystem.read, process.execute]; Comparar eficiência (efficiency) [filesystem.read, process.execute]; Planejar revisão de conhecimento (knowledge-review-plan) [filesystem.read, process.execute]; Planejar validação (validation-plan) [filesystem.read, process.execute]; Executar validação selecionada (validation-run) [filesystem.read, filesystem.write, process.execute]; Planejar geração por template (template-plan) [filesystem.read, process.execute].

## microsoft_teams · Microsoft Teams

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/calendar/microsoft-teams.plugin.ts:201.
Capacidades Ler reuniões Teams (online_meetings.read); Criar e alterar reuniões Teams (online_meetings.write).
Ações Criar reunião Teams standalone (create_online_meeting); Obter reunião Teams (get_online_meeting); Atualizar reunião Teams (update_online_meeting).
Interfaces declaradas Microsoft Teams /calendar?settings=microsoft_teams.

## notebooks · Cadernos

Versão 1.0.0 · active. Anotações pessoais e compartilháveis; o armazenamento e as permissões permanecem no Core.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/notebooks.ts:4.
Capacidades Consultar cadernos (read) [notebooks.read]; Gerenciar cadernos (write) [notebooks.write].

## outlook_calendar · Outlook Calendar

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/calendar/outlook-calendar.plugin.ts:972.
Capacidades Ler eventos Outlook (calendar.events.read); Alterar eventos Outlook (calendar.events.write); Consultar disponibilidade Microsoft (calendar.availability.read).
Ações Listar calendários Outlook (list_calendars); Listar eventos Outlook (list_events); Obter evento Outlook (get_event); Criar evento Outlook (create_event); Atualizar evento Outlook (update_event); Excluir evento Outlook (delete_event); Consultar disponibilidade Microsoft (get_availability).
Interfaces declaradas Outlook Calendar /calendar?settings=outlook_calendar.
Rotas de propriedade declarada observadas 9; exemplos DELETE /calendar/microsoft/connections/:id; GET /calendar/microsoft/oauth/callback; GET /calendar/microsoft/oauth/start; GET /calendar/microsoft/status. As decisões detalhadas pertencem ao inventário de rota.

## outlook_mail · Outlook Mail

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/mail/mail.service.ts:171.
Capacidades Ler e pesquisar mensagens (mail.read) [mail.read]; Criar rascunhos (mail.draft) [mail.draft]; Enviar e responder mensagens (mail.send) [mail.send].
Ações Pesquisar e-mail (search) [mail.read]; Obter conversa (get_thread) [mail.read]; Obter mensagem (get_message) [mail.read]; Criar rascunho (create_draft) [mail.draft]; Enviar e-mail (send) [mail.send]; Responder e-mail (reply) [mail.send].
Interfaces declaradas Outlook Mail /plugins?configure=outlook_mail.
Rotas de propriedade declarada observadas 9; exemplos GET /mail/:provider/messages/:id; GET /mail/:provider/threads; GET /mail/:provider/threads/:id; HEAD /mail/:provider/messages/:id. As decisões detalhadas pertencem ao inventário de rota.

## planner · Planner

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/planner/planner.plugin.ts:213.
Capacidades Consultar planejamento (plan.read) [plan.read]; Reservar tempo (plan.write) [plan.write]; Sugerir horários (plan.suggest) [plan.suggest].
Ações Listar blocos (list_blocks); Criar bloco de foco (create_block); Sugerir planejamento (suggest_schedule).
Rotas de propriedade declarada observadas 12; exemplos DELETE /planner/focus-events/:id/cards/:cardId; DELETE /planner/rules/:id; GET /planner; HEAD /planner. As decisões detalhadas pertencem ao inventário de rota.

## policy-parameters · Parâmetros versionados

Versão 1.0.0 · active. Conjuntos de parâmetros publicados e referências congeladas.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.policy-parameters.read]; Criar e revisar registros (write) [plugin.policy-parameters.write]; Publicar e concluir registros (publish) [plugin.policy-parameters.publish].
Interfaces declaradas Extensões /extensions.

Registro policy-parameters/policy. policy (Política de parâmetros): estado inicial draft. Transições draft → published. Campos source_reference, parameters. Obrigatórios source_reference, parameters.

## privacy · Privacidade

Versão 1.0.0 · active. Inventário de tratamentos e acompanhamento de solicitações.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.privacy.read]; Criar e revisar registros (write) [plugin.privacy.write]; Publicar e concluir registros (publish) [plugin.privacy.publish].
Interfaces declaradas Extensões /extensions.

Registro privacy/activity. activity (Atividade de tratamento): estado inicial draft. Transições draft → published. Campos purpose, data_categories, subject_categories, legal_basis_reference, retention_reference, source_reference. Obrigatórios purpose, data_categories, subject_categories, legal_basis_reference, retention_reference.

Registro privacy/request. request (Solicitação de titular): estado inicial received. Transições received → identity_verification, triage, blocked; identity_verification → triage, blocked; triage → in_review, blocked; in_review → response_ready, blocked; response_ready → in_review, completed, blocked; blocked → triage. Campos request_type, opaque_reference, response_reference. Obrigatórios request_type, opaque_reference.

## process-board · Gestão de processos

Versão 1.0.0 · active. Quadro único com grupos, fases e registros de processos fornecidos por plugins, sem duplicar dados de negócio.
Dependências versioned-records, structured-view.  Fonte forge/app/apps/api/src/plugins/process-board/process-board.plugin.ts:4.
Capacidades Consultar quadros de processos (read) [plugin.process-board.read, views.structured.use].

## project-boards · Criação de projetos e quadros

Versão 1.1.0 · active. Criação e cópia de quadros e cadastro de projetos, independente da IA e dos quadros fornecidos por outros plugins.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/project-boards/project-boards.plugin.ts:5.
Capacidades Criar quadros (boards) [boards.write]; Cadastrar projetos (projects) [projects.write].

## prompts · Prompts

Versão 1.0.0 · active. Base reutilizável de sessões, histórico, contexto, ferramentas, streaming e métricas de prompts.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/prompts/prompts.plugin.ts:1.
Capacidades Consultar sessões de prompts (read) [plugin.prompts.read]; Enviar prompts (write) [plugin.prompts.write].

## record-cards · Cartões de registros

Versão 1.0.0 · active. Comentários, anexos, checklist e datas nativos para registros de plugins, com acesso validado no registro original.
Dependências versioned-records, cards.  Fonte forge/app/apps/api/src/plugins/record-cards/record-cards.plugin.ts:10.
Capacidades Consultar cartões de registros (read) [plugin.record-cards.read]; Colaborar nos cartões de registros (write) [plugin.record-cards.write].
Rotas de propriedade declarada observadas 8; exemplos GET /record-cards/:plugin/records/:id; GET /record-cards/boards/:board; GET /record-cards/mine; HEAD /record-cards/:plugin/records/:id. As decisões detalhadas pertencem ao inventário de rota.

## reference-library · Biblioteca de referências

Versão 1.0.0 · active. Documentos, diretrizes e taxonomias com publicação versionada.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.reference-library.read]; Criar e revisar registros (write) [plugin.reference-library.write]; Publicar e concluir registros (publish) [plugin.reference-library.publish].
Interfaces declaradas Extensões /extensions.

Registro reference-library/document. document (Documento): estado inicial draft. Transições draft → published. Campos content, source_reference, authority, topics, valid_from, valid_until. Obrigatórios content, source_reference.

Registro reference-library/guideline. guideline (Diretriz): estado inicial draft. Transições draft → published. Campos content, source_reference, topics. Obrigatórios content, source_reference.

## software-development · Desenvolvimento de software

Versão 1.0.0 · active. Tipo de cartão para demandas de software, com execução e versionamento.
Dependências cards.  Fonte forge/app/apps/api/src/plugins/software-development/software-development.plugin.ts:2.
Interfaces declaradas Desenvolvimento de software; Desenvolvimento de software.
Rotas de propriedade declarada observadas 22; exemplos GET /execution/catalog; GET /execution/context/:queue/:id; GET /execution/discoveries/:queue/:id; GET /execution/discovery-review/:queue/:id. As decisões detalhadas pertencem ao inventário de rota.

## ssh · SSH

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/delivery/controller.ts:44.
Capacidades Testar conexão SSH (connection.test) [process.execute]; Executar comando SSH (command.execute) [process.execute].
Ações Testar servidor (test); Executar comando remoto (execute).

## structured-view · Gestão estruturada

Versão 1.0.0 · active. Lista de demandas, filtros salvos, hierarquia de contextos e detalhes em modal centralizado.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/board-views/board-view.plugins.ts:8.
Interfaces declaradas Gestão estruturada.

## terms · Termos e aceites

Versão 1.0.0 · active. Publicação de termos e histórico de aceite por usuário.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.terms.read]; Criar e revisar registros (write) [plugin.terms.write]; Publicar e concluir registros (publish) [plugin.terms.publish].
Interfaces declaradas Extensões /extensions.

Registro terms/term. term (Termo): estado inicial draft. Transições draft → published. Campos content, source_reference. Obrigatórios content.

## trello · Trello

Versão 1.1.0 · active. Descrição não declarada.
Dependências cards.  Fonte forge/app/apps/api/src/plugins/trello/trello.plugin.ts:5.
Capacidades Ler Cards externos (cards.external.read); Gravar Cards externos (cards.external.write).
Interfaces declaradas trello-board-settings.
Rotas de propriedade declarada observadas 13; exemplos DELETE /boards/:id/trello/:connectionId; GET /boards/:id/trello; GET /boards/:id/trello/:connectionId/pending; GET /boards/:id/trello/available. As decisões detalhadas pertencem ao inventário de rota.

## vault · Cofre

Versão 1.1.0 · active. Credenciais privadas criptografadas, organizadas por nome. Anotações pertencem ao plugin Caderno; variáveis de ambiente pertencem ao subplugin Cofre do Workspace.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/vault/vault.plugin.ts:6.
Capacidades Consultar o Cofre (read) [vault.read]; Editar o Cofre (write) [vault.write].
Rotas de propriedade declarada observadas 15; exemplos DELETE /vault/:id; GET /backups/vault; GET /vault; GET /vault/:id. As decisões detalhadas pertencem ao inventário de rota.

## versioned-records · Registros versionados

Versão 1.0.0 · active. Histórico imutável, referências a versões e operações idempotentes para extensões.
Dependências workspaces.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:88.
Rotas de propriedade declarada observadas 26; exemplos GET /extensions; GET /extensions/:plugin/me/records/:kind; GET /extensions/:plugin/records/:id; GET /extensions/:plugin/records/:id/attachments/:revision/:attachmentId. As decisões detalhadas pertencem ao inventário de rota.

## webhooks · Webhooks

Versão 1.0.0 · active. Assinaturas HTTPS para eventos genéricos da Orbita e eventos de domínio declarados por plugins.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/plugins/webhooks.ts:46.
Capacidades Administrar webhooks (webhooks.manage) [webhooks.manage].
Rotas de propriedade declarada observadas 7; exemplos DELETE /workspaces/:workspace/webhooks/:id; GET /workspaces/:workspace/webhooks; GET /workspaces/:workspace/webhooks/event-types; HEAD /workspaces/:workspace/webhooks. As decisões detalhadas pertencem ao inventário de rota.

## workflows · Processos e triagem

Versão 1.0.0 · active. Fluxos configuráveis, protocolos, revisões e pedidos de complemento.
Dependências versioned-records.  Fonte forge/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.workflows.read]; Criar e revisar registros (write) [plugin.workflows.write]; Publicar e concluir registros (publish) [plugin.workflows.publish].
Interfaces declaradas Extensões /extensions.

Registro workflows/definition. definition (Definição de fluxo): estado inicial draft. Transições draft → published. Campos states, initial_state, transitions. Obrigatórios states, initial_state, transitions.

Registro workflows/process. process (Processo): estado inicial active. Transições active → completed. Campos definition_id, definition_revision, current_state, protocol, target_type, target_id. Obrigatórios definition_id, definition_revision.

Registro workflows/review. review (Revisão de triagem): estado inicial draft. Transições draft → published. Campos process_id, outcome, reason, checks. Obrigatórios process_id, outcome, reason, checks.

Registro workflows/followup. followup (Pedido de complemento): estado inicial open. Transições open → responded; responded → returned, resolved; returned → responded. Campos process_id, reason, responsible_user_id, due_at, response. Obrigatórios process_id, reason, responsible_user_id, due_at.

## workspace-branding · Identidade visual de workspace

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/workspaces/workspace-branding.ts:12.
Rotas de propriedade declarada observadas 2; exemplos GET /public/workspace-branding/host; HEAD /public/workspace-branding/host. As decisões detalhadas pertencem ao inventário de rota.

## workspace-cards · Cartões do Workspace

Versão 1.0.0 · active. Especialização de gestão e desenvolvimento de demandas, com despacho de execução ao Forge.
Dependências cards.  Fonte forge/app/apps/api/src/plugins/workspace-cards.plugin.ts:21.
Interfaces declaradas Demanda do Workspace; Demanda do Workspace.

## workspace-vault · Cofre do Workspace

Versão 1.0.0 · active. Vincula credenciais do Cofre a nomes de variáveis de ambiente isoladas por Workspace.
Dependências workspaces, vault.  Fonte forge/app/apps/api/src/plugins/workspace-vault.ts:3.
Capacidades Consultar variáveis do Workspace (read) [plugin.workspace-vault.read]; Configurar variáveis do Workspace (write) [plugin.workspace-vault.write].

## workspaces · Grupos

Versão 1.0.0 · active. Grupos organizam quadros e membros com permissões do RBAC central.
Dependências nenhuma declarada.  Fonte forge/app/apps/api/src/workspaces/workspaces.plugin.ts:6.
Capacidades Visualizar grupos (workspaces.read) [workspaces.read]; Criar grupos (workspaces.write) [workspaces.write]; Administrar compartilhamento (workspaces.manage) [workspaces.manage].
Interfaces declaradas Grupos /workspaces; Configurar grupos /workspaces.
Rotas de propriedade declarada observadas 21; exemplos DELETE /workspaces/:id/members/:user; DELETE /workspaces/:id/resources/:type/:resource; GET /workspaces; GET /workspaces/:id. As decisões detalhadas pertencem ao inventário de rota.

## Regras distribuídas revisadas

As regras abaixo são incluídas quando os hashes de suas fontes permanecem vigentes.

### execucao-local-forge

A execução local de código é exclusiva do Forge. A política de runtime recusa execução de código nos demais hosts e a permissão de desenvolvimento exige o runtime autorizado. Fontes packages/orbit-core/src/domain/runtime-capabilities.ts:28.

### fila-remota-e-idempotencia

O Forge conserva a identidade source_run_id da execução recebida. Uma submissão repetida é recuperada da fila por essa identidade; o claim do trabalho usa bloqueio transacional e SKIP LOCKED para concorrência. Fontes packages/orbit-core/src/execution/workspace-run-repository.ts:37; packages/orbit-core/src/execution/workspace-run-repository.ts:49.

### orcamento-de-execucao

O planejamento versionado do orçamento admite estimativa de entrada, reserva de saída e limites de entrada, saída, total e tentativas; os limites acumulados são associados à revisão e ao histórico medido. A etapa capturada seleciona limites locais de entrada, saída e total, subordinados ao limite global. As tentativas e a política acumulada continuam vinculadas à revisão. Fontes packages/orbit-core/src/execution/token-budget.ts:67; packages/orbit-core/src/execution/token-budget.ts:74.

### instalacao-por-host

A instalação é limitada a código declarado e permitido pela composição do host; instala a cadeia de dependências, preserva ativação/configuração e impede remover a última visualização ativa. Uma confirmação incerta é observada no banco sem nova mutação. Fontes packages/orbit-core/src/plugins/plugin-lifecycle.ts:130; packages/orbit-core/src/execution/registries.ts:24.

### conectores-exclusivos

Forge é o host de integração central. A política prevê conectores pessoais explicitamente instalados no Rumo e veda a exposição desses conectores em Workspace e Gastro, mesmo com uma flag histórica. Fontes packages/orbit-core/src/domain/runtime-capabilities.ts:37.

### revisao-editorial-descobertas

A promoção de uma descoberta de execução exige política editorial vigente, avaliação de fonte compatível, aprovação por ator distinto do proponente e publicação explícita. A autorização usa a sessão autenticada e permissões editoriais específicas, com vínculo de quadro e projeto ao Grupo quando compartilhados. O OKE revalida a publicação e suas fontes antes de utilizar seu conteúdo; retiradas e versões anteriores permanecem em histórico autorizado. Fontes packages/orbit-core/src/execution/discovery-review-access-host.ts:46; packages/orbit-core/src/execution/discovery-review-access-host.ts:61; packages/orbit-core/src/execution/discovery-review-runtime.ts:73; packages/orbit-core/src/execution/discovery-review-runtime.ts:92; packages/orbit-core/src/execution/discovery-review-repository.ts:88.

### observabilidade-trafego-conexoes

Forge agrega recibos de conexões persistidos com filtros autorizados e medições ausentes. Fontes assinadas fornecem metadados; conexões desconhecidas ou duplicadas são rejeitadas e corpos de execução não cruzam a fronteira de observabilidade. Recursos atuais das APIs são globais; o painel calcula CPU entre amostras contínuas e taxas médias por conexão. A CLI mede CPU própria em estado, impacto, conhecimento e validação, separada da API e de subprocessos Linux. O OAM soma CPU e I/O local conhecidos e conserva o maior pico RSS do processo. Na indexação OKE soma hashes recalculados e reaproveitados; o percentual usa recibos com ambos os contadores. A duração e o estado recebido, recusado ou indisponível da leitura assinada são observados separadamente das métricas. Validação CLI executada com ator autorizado publica totais de verificações planejadas, executadas, aprovadas, falhas, reaproveitadas e impedidas, além do resultado e duração da tentativa, sem conteúdo de comandos ou testes. O registro de plugins mede invocações, conclusão, falhas, bloqueios e cancelamentos sem dados da ação, com correlação ao Card quando disponível. Fontes packages/orbit-observability/src/contract.ts:444; forge/app/apps/api/src/architecture-observability.ts:185; tools/orbit/architecture-observation.mjs:97.

### recuperacao-semantica-autorizada

A recuperação semântica local é opcional e exige ai.read, fonte documental expressamente declarada e ausência de resultado lexical/relacional. O provedor recusa similaridade ou margem insuficientes. O Bridge exige política semântica capturada e revalida a autorização do corpus; o replay preserva seleção e o cache é isolado por modelo e escopo. O trabalho de recuperação contextual registra contadores de cache lexical e vetorial, requisições, latência e volumes em recibo operacional separado da identidade determinística. As métricas distinguem ausência de medida e zero. O OAM preserva o modelo E5 versionado, filtros de demanda e retenção operacional de 30 dias. Referências de metadados de pacote declaradas compactam a lista de projeções e revalidam seu hash integral. Fontes packages/orbit-core/src/domain/embedding-models.ts:8; packages/orbit-core/src/plugins/ai/knowledge-retrieval.ts:116; packages/orbit-core/src/execution/knowledge-host.ts:259; packages/orbit-core/src/execution/knowledge-bridge.ts:70; packages/orbit-core/src/execution/knowledge-observations.ts:8; packages/orbit-observability/src/contract.ts:431; packages/orbit-core/src/execution/project-registry.ts:53.

### historico-conhecimento-versionado

O histórico de conhecimento técnico exige referência autorizada e revisão ou digest exato. A API do Card admite recuperar a versão capturada por execução do próprio ator, incluindo Cards arquivados, com associação ao projeto e revisão. O Bridge exige concessão histórica capturada, reautorização e limites de resposta. As declarações revisadas mantêm proveniência e validade atual não reavaliada; a recuperação vigente conserva seus próprios critérios. Fontes packages/orbit-core/src/execution/knowledge-host.ts:229; packages/orbit-core/src/execution/execution.service.ts:172; packages/orbit-core/src/execution/execution.controller.ts:15; packages/orbit-core/src/execution/context-bridge-mcp.ts:21.

### resolucao-agente-conhecimento-revisado

Uma regra determinística de seleção de agente pode exigir registro OKE vigente, expressamente autorizado pelo projeto, e termos das declarações revisadas. Seleção manual e agente já vinculado à revisão mantêm precedência. O registro não concede permissões nem seleciona agentes não registrados. A escolha captura identidade, revisão, hashes e fonte obrigatória; mudanças durante a preparação ou execução exigem reconciliação. Fontes packages/orbit-core/src/execution/agent-resolution-policy.ts:22; packages/orbit-core/src/execution/agent-resolution.ts:98; packages/orbit-core/src/execution/knowledge-host.ts:94; packages/orbit-core/src/execution/execution-decision.ts:28.

### grafo-funcional-revisado

O catálogo funcional revisado e vigente permite projetar entidades de plugins e regras, relações de dependência e autoridade e vínculos por fonte aprovada. A projeção valida hashes e escopo; entidades virtuais não concedem leitura da fonte e a recuperação contextual revalida a âncora autorizada. Quando o corpus autorizado excede o limite de trechos, a seleção determinística preserva uma representação por fonte e prioriza termos relevantes antes do BM25. O limite de bytes e documentos continua obrigatório. Fontes packages/orbit-core/src/execution/knowledge-record-contract.js:101; packages/orbit-core/src/execution/knowledge-host.ts:217; packages/orbit-core/src/application/knowledge-retrieval.ts:94.

### monitoramento-agregados-ia

O monitoramento de produto apresenta contagens de filas por rota de execução conhecida, operações do diário de IA, falhas, tokens efetivamente medidos e execuções de agentes, com dados agregados do próprio ambiente. O plugin de IA governa a disponibilidade das métricas assistivas; fontes indisponíveis e modo desconhecido mantêm indicação explícita. Fontes packages/orbit-core/src/monitoring.ts:114; packages/orbit-core/src/monitoring.ts:121; packages/orbit-ui/src/components/product-operations-panel.tsx:27.

### recuperacao-progressiva-controlada

A recuperação de engenharia usa política explícita do projeto, diagnóstico tipado, limites de tentativas e um run filho idempotente. O agente principal da versão é preservado; o orquestrador pode autorizar especialista ou escalonar modelo por insuficiência comprovada. Efeitos de checkout não verificados, divergências e ações externas encaminham intervenção. A observabilidade correlaciona tentativa e decisão sem corpo do diagnóstico. Fontes packages/orbit-core/src/execution/execution-recovery.ts:59; packages/orbit-core/src/execution/execution.service.ts:889; packages/orbit-core/src/execution/execution-decision.ts:43; packages/orbit-observability/src/contract.ts:179.

### catalogo-agentes-desenvolvimento

O catálogo de agentes de desenvolvimento usa documentos estáticos autorizados, com identidade, responsabilidade, competências, capacidades e critérios de validação. As ações apresentadas combinam o executor registrado, a ação declarada e as permissões do ator, projeto e agente. A seleção de execução continua sujeita às políticas existentes. Configurar o perfil não concede novas ferramentas ou permissões. As referências categorizadas do projeto são selecionadas pelo contexto autorizado com versões e proveniência, sem concatenar todo o catálogo. As ações Codex de análise/revisão omitem skills gerais que exigem permissões ausentes, mantendo a exigência de skills expressamente selecionadas. Fontes packages/orbit-core/src/execution/project-registry.ts:162; packages/orbit-core/src/execution/execution.service.ts:140; packages/orbit-core/src/execution/agent-resolution.ts:61; packages/orbit-core/src/execution/project-registry.ts:35; packages/orbit-core/src/execution/knowledge-host.ts:148; packages/orbit-core/src/execution/context-builder.ts:39.

### ferramentas-locais-deterministicas

O executor local oferece inspeção de arquivo, estado e diff Git, inventário de dependências, planejamento de cobertura, comparação de eficiência, planejamento de validação, templates e revisão do conhecimento. O Forge executa também a validação selecionada com permissão de escrita e escopo. O Workspace encaminha somente as ações de leitura autorizadas. Os recibos estruturados registram latência, bytes, falha e código de processo quando observado. O hash de inspeção remota é conferido por leitura independente; as demais ações remotas têm verificação do contrato de recibo e reautorização. O planejamento de template de plugin aceita modelo de domínio JSON com caminho autorizado e hash rastreável. O planejamento informa explicitamente requisitos principais ou subetapas, com estimativas condicionais separadas das conclusões comprovadas. A captura de escopo mede bytes processados por hash e conteúdo retido; o painel agrega medições disponíveis em recibos íntegros. O inventário agrupa revisões canônicas, cópias equivalentes e fontes desatualizadas do OKE, com hashes e resultados limitados. O OAM agrega bytes efetivamente lidos por inspeção de arquivo e contagens de fontes analisadas ou reaproveitadas em inventários de dependências e planos de revisão OKE, somente a partir de recibos válidos do escopo filtrado. O PSR registra o ciclo de vida de plugins com contadores de elegibilidade, instalação e alinhamento dos ambientes, apresentados no OAM federado. Comandos Git e CLI registram CPU, pico RSS e operações de I/O por recibo quando há medição Linux; o OAM totaliza CPU e conserva o maior pico. O planejamento de validação retorna contagens de provas e fila semântica deduplicada e limitada; as interpretações fora do domínio comprovado requerem revisão. A validação nativa Forge conserva contadores completos no recibo do Card mesmo em falha, com correlação no OAM. Recibos antigos incompletos ficam sem classificação. Fontes packages/orbit-core/src/plugins/local-tools.plugin.ts:5; packages/orbit-core/src/execution/local-tool-contract.ts:20; packages/orbit-core/src/execution/local-tool-executor.ts:126; packages/orbit-core/src/execution/execution.service.ts:1047; forge/app/apps/api/src/architecture-operations.ts:184; packages/orbit-core/src/execution/process-resource-contract.ts:5; tools/orbit/predicate-diff.mjs:1.

### memoria-operacional-versionada

A compilação Codex recupera manifestos terminais de revisões anteriores do mesmo Card, ator, projeto e workspace. O limite e o cutoff são capturados; os metadados necessários preservam autorização e não incluem conteúdo dos resultados. Uma revisão real incluiu cinco referências e concluiu no Forge com a telemetria de memória no Workspace. Fontes packages/orbit-core/src/execution/operational-memory.ts:11; packages/orbit-core/src/execution/context-builder.ts:120.

### modelo-dominio-declarativo

A geração de plugin pode usar modelo JSON de registros com schemas, exemplos, estados e transições declaradas. A prévia oferece origem, versão e hash. O workflow exige escopo do modelo e vincula o hash à escrita; registro do plugin e permissões continuam sob autoridade do host. A análise de impacto identifica dependências dos artefatos de geração a partir do manifesto de proveniência e sinaliza divergências de hash para revisão. Fontes tools/orbit/domain-model.mjs:16; tools/orbit/generate.mjs:478; tools/orbit/workflow.mjs:261.

### edicao-modular-cards

O pacote opcional Cards executa a edição genérica, posicionamento de espelhos, normalização de agendamento, regras de datas, recorrência, persistência com revisão e efeitos delegados ao host. Os hosts mantêm suas políticas de acesso, classificação e eventos. A especialização de desenvolvimento conserva o autorun no Workspace, e os módulos operacionais mantêm suas regras próprias. Fontes packages/orbit-cards/src/cards-update.ts:161; packages/orbit-cards/src/cards.plugin.ts:1.

### orcamento-assistencia-textual

A assistência de texto e documental admite política de orçamento por etapa, registra estimativa textual e reserva de saída, bloqueia o despacho quando a estimativa excede o limite e preserva uso parcial ou ausente. Os recibos de atividade são agregados pelo OAM sem expor o conteúdo protegido. Fontes packages/orbit-core/src/plugins/ai/codex-provider.ts:172; packages/orbit-core/src/plugins/ai/activity-repository.ts:4; packages/orbit-core/sql/migrations/327_ai_activity_budget_receipt.sql:1; packages/orbit-observability/src/contract.ts:89.

### orcamento-planejamento-interativo

Planejamento interativo Forge estima contexto visível e admite turnos por orçamento de etapa, saldo acumulado e tentativas, gravando recibo antes do envio. Histórico por ator, projeto e thread exclui recusas pré-despacho. Consumo cumulativo do App Server exige baseline por turno; legado sem recibo permanece desconhecido no OAM. Excesso em turno ativo solicita interrupção única, registrando o retorno RPC. Recusa ou medição após fechamento impede comprovar a interrupção. Fontes forge/app/apps/api/src/plugins/codex-ide/planning-budget.ts:55; forge/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts:531; packages/orbit-observability/src/contract.ts:87; forge/app/apps/api/src/plugins/codex-ide/planning-budget.ts:30; forge/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts:183; packages/orbit-core/src/execution/token-budget.ts:104; forge/app/apps/api/src/plugins/codex-ide/planning-budget.ts:101.

### consistencia-conhecimento-revisao-tecnica

O PCE compara a seleção de conhecimento da execução com o registro vigente e com a revisão técnica previamente conciliada. Se afirmações ordenadas, autoridade, categoria e referências de fonte e contexto tiverem exatamente o mesmo hash na cadeia histórica verificada, mudanças de recibo não criam revisão do Card. A equivalência de afirmações normativas controladas preserva a revisão quando a categoria, autoridade, ordem e referências de evidência são idênticas. Conflitos de modalidade sobre a mesma ação são apresentados com índices e hashes. O modelo local pode sugerir relações entre afirmações não resolvidas quando há autorização de IA, mantendo a decisão de revisão independente da similaridade. Alterações comprovadas de conteúdo ou referências continuam exigindo revisão autorizada da faceta de Desenvolvimento. Fontes indisponíveis bloqueiam a conciliação. Fontes packages/orbit-core/src/execution/knowledge-consistency.ts:41; packages/orbit-core/src/execution/knowledge-record-host.ts:119; packages/orbit-core/src/execution/execution.service.ts:211; packages/orbit-core/src/execution/knowledge-semantics.ts:40; packages/orbit-core/src/execution/knowledge-semantic-advisory.ts:12; packages/orbit-core/src/execution/knowledge-consistency.ts:65; packages/orbit-core/src/execution/knowledge-semantic-port.ts:4.

### compactacao-contexto-autorizada

O compilador conserva o material obrigatório e as seleções já entregues. O compactor preenche apenas a capacidade restante com parágrafos documentais opcionais, usando busca lexical antes de ranking semântico autorizado. A compactação reutiliza trechos literais com posições e hashes, conserva o recibo de seleção e reaplica a captura sem consulta externa adicional. O OAM registra métodos, tentativas e volumes estimados em bytes UTF-8, com escopo de Card e execução. Fontes packages/orbit-core/src/application/context-compactor.ts:64; packages/orbit-core/src/execution/context-compiler.ts:219; packages/orbit-core/src/execution/context-builder.ts:126; packages/orbit-observability/src/contract.ts:618.

### ciclo-transacional-de-prompts

A admissão de uma execução de prompt é transacional por Card e revisão, com chave idempotente e checagens da política do host. Perguntas conservam o mesmo run e são respondidas pelo autor. O plugin compartilha fila, coordenação física, cancelamento, revalidação contextual, streaming e finalização; cada host mantém autorização e composição próprias. Gravações parciais são agrupadas e restringidas ao worker vigente e estado em execução. A revisão registrada é optativa, consultiva e sequencial no Forge, com orçamento e manifesto próprios, e o executor aceita a capacidade por porta do host. A chave de comentário é reservada e o replay idempotente só devolve a execução ao mesmo autor, tanto na consulta preliminar quanto sob lock transacional. O coordenador delega comandos de persistência e bloqueio do cartão ao repositório, mantendo a transação de publicação de comentário e conclusão sob a mesma propriedade do worker. Fontes packages/orbit-prompts/src/card-prompt-store.ts:28; packages/orbit-prompts/src/card-prompt-store.ts:74; packages/orbit-prompts/src/card-prompt-execution.ts:80; packages/orbit-prompts/src/card-prompt-run-repository.ts:110; packages/orbit-prompts/src/card-prompt-collaboration.ts:196; packages/orbit-prompts/src/card-prompt-store.ts:17.

### trello-escopo-e-criacao-incerta

Quando instalado e ativo, Trello sincroniza apenas cartões comuns do quadro autorizado, revalida a escrita do ator associado à conexão e exige o plugin Cards. Uma criação com resposta inconclusiva bloqueia novo POST até conciliação explícita, preservando a tentativa persistida. Cofre, registros vinculados e cartões de outro quadro não são exportados. Fontes packages/orbit-core/src/plugins/trello/trello-sync.service.ts:45; packages/orbit-core/src/plugins/trello/trello-sync.service.ts:189; packages/orbit-core/sql/migrations/330_trello_sync.sql:34.

