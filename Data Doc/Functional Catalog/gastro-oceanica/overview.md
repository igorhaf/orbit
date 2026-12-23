# Catálogo funcional · gastro-oceanica

Identidade gastro-oceanica, contrato Core 1.0.1, fonte compartilhada 1.19.317. Autoridade: inventário assinado do host e fontes com hash. Os estados ativos, bloqueados e desativados representam a observação capturada.

Manifesto estruturado: Data Doc/Functional Catalog/gastro-oceanica/catalog.json. A disponibilidade de integração externa e a execução de todas as regras distribuídas requerem evidências próprias.

Capacidades de plataforma por família de rota observada: access (38), account (18), architecture (2), auth (13), backups (19), branding (3), calendar (16), card-attachments (2), card-merges (1), card-types (3), checklist (2), checklist-items (3), comment-attachments (2), email (3), execution (9), favorites (1), gastro-clinic (2), health (2), home (2), inbox (3), mail (15), monitoring (5), notebooks (6), notifications (9), plugins (16), settings (6), trash (2).

## annotations · Anotações

Versão 1.0.0 · active. Extensão nominal de Cadernos na Gastro Oceânica. Mantém as permissões, rotas e dados do plugin pai.
Dependências notebooks.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/annotations/definition.ts:3.

## assessments · Matrizes de avaliação

Versão 1.0.0 · active. Dimensões, critérios e resultados configuráveis.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.assessments.read]; Criar e revisar registros (write) [plugin.assessments.write]; Publicar e concluir registros (publish) [plugin.assessments.publish].
Interfaces declaradas Extensões /extensions.

Registro assessments/matrix. matrix (Matriz): estado inicial draft. Transições draft → published. Campos outcomes, dimensions. Obrigatórios outcomes, dimensions.

## audit-history · Auditoria verificável

Versão 1.0.0 · active. Verificação de integridade da cadeia de eventos auditados da Orbita.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/audit.ts:8.
Capacidades Consultar integridade da auditoria (read) [access.audit.read].
Interfaces declaradas Extensões /extensions.

## board-view · Quadro visual

Versão 1.0.0 · active. Visualização de quadros em colunas e cartões.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/board-views/board-view.plugins.ts:3.
Interfaces declaradas Quadro visual.

## cards · Cartões

Versão 1.1.0 · active. Quadros, listas, cartões, movimentação e colaboração genérica. Não depende de IA nem de regras de domínio.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/cards.plugin.ts:21.
Capacidades Consultar cartões (read) [boards.read]; Editar cartões (write) [boards.write].
Interfaces declaradas Gestão de negócio.
Rotas de propriedade declarada observadas 120; exemplos DELETE /boards/:boardId/custom-fields/:id; DELETE /boards/:id; DELETE /boards/:id/background; DELETE /boards/:id/members/:memberId. As decisões detalhadas pertencem ao inventário de rota.

## compliance · Declarações e conflitos

Versão 1.0.0 · active. Declarações de relações e tratamento de conflitos de interesse.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.compliance.read]; Criar e revisar registros (write) [plugin.compliance.write]; Publicar e concluir registros (publish) [plugin.compliance.publish].
Interfaces declaradas Extensões /extensions.

Registro compliance/disclosure. disclosure (Declaração): estado inicial draft. Transições draft → published. Campos relationship_type, related_resource_type, related_resource_id, statement, expires_at. Obrigatórios relationship_type, statement.

Registro compliance/case. case (Caso de conformidade): estado inicial open. Transições open → in_review; in_review → resolved, dismissed. Campos reason, resolution, decision_reference, disclosure_id. Obrigatórios reason.

## deadlines · Prazos e SLA

Versão 1.0.0 · active. Relógios configuráveis com pausa, retomada e prorrogação.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.deadlines.read]; Criar e revisar registros (write) [plugin.deadlines.write]; Publicar e concluir registros (publish) [plugin.deadlines.publish].
Interfaces declaradas Extensões /extensions.

Registro deadlines/clock. clock (Prazo): estado inicial running. Transições running → paused, completed; paused → running, completed. Campos duration_days, started_at, due_at, paused_at, target_type, target_id. Obrigatórios duration_days.

## documents · Documentos versionados

Versão 1.0.0 · active. Arquivos, verificações de integridade e revisão de anonimização.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.documents.read]; Criar e revisar registros (write) [plugin.documents.write]; Publicar e concluir registros (publish) [plugin.documents.publish].
Interfaces declaradas Extensões /extensions.

Registro documents/document. document (Documento): estado inicial draft. Transições draft → published. Campos file_name, mime_type, size_bytes, sha256, variant, source_id, source_revision, related_record_id, related_record_revision, file_revision, scan_status. Obrigatórios file_name, mime_type, size_bytes, sha256, variant, file_revision, scan_status. Escopo individual do registro. Permissão plugin.documents.manage.

Registro documents/review. review (Revisão independente): estado inicial draft. Transições draft → published. Campos document_id, document_revision, decision, checks, reason. Obrigatórios document_id, document_revision, decision, checks, reason. Escopo individual do registro. Permissão plugin.documents.manage.

## filesystem · Arquivos do projeto

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/execution/registries.ts:68.
Capacidades Ler arquivos (filesystem.read) [filesystem.read].
Ações Ler arquivo (read) [filesystem.read].

## forms · Formulários

Versão 1.0.0 · active. Definições configuráveis, rascunhos e submissões versionadas.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.forms.read]; Criar e revisar registros (write) [plugin.forms.write]; Publicar e concluir registros (publish) [plugin.forms.publish].
Interfaces declaradas Extensões /extensions.

Registro forms/form. form (Formulário): estado inicial draft. Transições draft → published. Campos description, schema. Obrigatórios schema. Escopo individual do registro. Permissão plugin.forms.manage.

Registro forms/submission. submission (Resposta): estado inicial draft. Transições draft → submitted. Campos form_id, form_revision, answers. Obrigatórios form_id, form_revision, answers. Escopo individual do registro. Permissão plugin.forms.manage.

## gastro-clinic · Gestão clínica administrativa

Versão 1.4.1 · active. Prontuário, histórico, antecedentes protegidos, atendimento, agenda e cadastros da Gastro Oceânica, conforme regras documentadas do produto.
Dependências versioned-records, workspaces.  Fonte products/gastro-oceanica/app/apps/api/src/gastro-clinic.plugin.ts:29.
Capacidades Consultar prontuários e cadastros clínicos (read) [plugin.gastro-clinic.read]; Administrar cadastros e agenda (write) [plugin.gastro-clinic.write]; Consultar antecedentes de saúde (clinical-read) [plugin.gastro-clinic.clinical.read]; Editar antecedentes de saúde (clinical-write) [plugin.gastro-clinic.clinical.write]; Consultar texto do atendimento (encounter-content-read) [plugin.gastro-clinic.encounter_content.read]; Registrar texto no atendimento (encounter-content-write) [plugin.gastro-clinic.encounter_content.write]; Administrar prontuários e cadastros vinculados (manage-patient-records) [plugin.gastro-clinic.patient.write]; Administrar agendamentos (manage-appointments) [plugin.gastro-clinic.appointment.write]; Administrar ciclo administrativo de atendimentos (manage-encounters) [plugin.gastro-clinic.encounter.write]; Administrar lista de espera (manage-waitlist) [plugin.gastro-clinic.appointment_waitlist.write]; Administrar bloqueios de horário (manage-schedule-blocks) [plugin.gastro-clinic.schedule_block.write]; Administrar especialidades (manage-specialties) [plugin.gastro-clinic.specialty.write]; Administrar equipes (manage-teams) [plugin.gastro-clinic.team_catalog.write]; Administrar contatos auxiliares (manage-contacts) [plugin.gastro-clinic.contact.write]; Administrar modelos de comunicação (manage-communication-templates) [plugin.gastro-clinic.communication_template.write]; Administrar rascunhos de configuração de comunicação (manage-communication-drafts) [plugin.gastro-clinic.communication_setting_draft.write]; Administrar profissionais (manage-professionals) [plugin.gastro-clinic.professional.write]; Administrar disponibilidade profissional (manage-professional-schedule) [plugin.gastro-clinic.professional_schedule.write]; Administrar procedimentos e serviços (manage-services) [plugin.gastro-clinic.service_catalog.write]; Administrar modelos de formulário (manage-clinical-templates) [plugin.gastro-clinic.clinical_template.write]; Administrar convênios (manage-insurance-providers) [plugin.gastro-clinic.insurance_provider.write]; Administrar planos (manage-insurance-plans) [plugin.gastro-clinic.insurance_plan.write]; Administrar coberturas (manage-patient-coverage) [plugin.gastro-clinic.patient_coverage.write].
Interfaces declaradas Pacientes /extensions/gastro-clinic?kind=patient&view=people; Prontuários /extensions/gastro-clinic?kind=patient; Calendário /calendar; Agendamentos /extensions/gastro-clinic?kind=appointment; Bloqueios de horário /extensions/gastro-clinic?kind=schedule_block; Profissionais /extensions/gastro-clinic?kind=professional; Equipes /extensions/gastro-clinic?kind=team_catalog; Disponibilidade profissional /extensions/gastro-clinic?kind=professional_schedule; Contatos auxiliares /extensions/gastro-clinic?kind=contact; Especialidades /extensions/gastro-clinic?kind=specialty; Procedimentos e serviços /extensions/gastro-clinic?kind=service_catalog; Convênios e planos /extensions/gastro-clinic?kind=insurance_provider; Coberturas /extensions/gastro-clinic?kind=patient_coverage; Modelos de formulário /gastro-templates; Modelos de comunicação /extensions/gastro-clinic?kind=communication_template; Configurações de comunicação · rascunhos /extensions/gastro-clinic?kind=communication_setting_draft; Todos os cadastros /extensions/gastro-clinic.

Registro gastro-clinic/team_catalog. team_catalog (Equipe): estado inicial active. Transições active → inactive; inactive → active. Campos code, name, description. Obrigatórios code, name. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.team_catalog.write.

Registro gastro-clinic/specialty. specialty (Especialidade (cadastro)): estado inicial active. Transições active → inactive; inactive → active. Campos code, name, description. Obrigatórios code, name. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.specialty.write.

Registro gastro-clinic/patient. patient (Pessoa atendida): estado inicial active. Transições active → inactive; inactive → active. Campos code, display_name, assigned_professional_ids, civil_name, gender, social_gender, email, mobile_phone, home_phone, office_phone, birth_date, cpf, rg, summary, indication, indication_observation, sms_reminders, zip_code, address, number, complement, neighborhood, city, state, country, birth_place, birth_state, nationality, ethnicity, religion, marital_status, education, occupation, related_person_name, related_person_relationship, related_person_profession, health_card_number, administrative_note, status_note, clinical_background, surgical_background, family_background, habits, tags. Obrigatórios code, display_name, birth_date. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.patient.write.

Registro gastro-clinic/contact. contact (Contato auxiliar): estado inicial active. Transições active → inactive; inactive → active. Campos name, email, phone, zip_code, address, number, complement, neighborhood, city, state, observation. Obrigatórios name. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.contact.write.

Registro gastro-clinic/communication_template. communication_template (Modelo de comunicação): estado inicial draft. Transições draft → terminal. Campos name, template_type, subject, body. Obrigatórios name, template_type, body. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.communication_template.write.

Registro gastro-clinic/communication_setting_draft. communication_setting_draft (Configuração de comunicação · rascunho): estado inicial draft. Transições draft → terminal. Campos name, channel, send_sms, sms_send_time, custom_msg, send_email, custom_email, receive_email, send_event_email, is_active, subject, content. Obrigatórios name, channel. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.communication_setting_draft.write.

Registro gastro-clinic/professional. professional (Profissional): estado inicial active. Transições active → inactive; inactive → active. Campos code, display_name, team, team_id, specialty_id, profession, cbo, insurance_provider_ids, active_for_agenda, email, cpf, mobile_phone, council_number, rqe, cnes. Obrigatórios code, display_name, team. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.professional.write.

Registro gastro-clinic/professional_schedule. professional_schedule (Disponibilidade profissional): estado inicial active. Transições active → inactive; inactive → active. Campos professional_id, service_days, time_zone, default_procedure_id, procedure_duration_minutes, start_service, end_service, has_lunch, lunch_start, lunch_end, enable_return, procedures_with_return, show_blocked_days. Obrigatórios professional_id, service_days, start_service, end_service, time_zone. Unicidade professional_id. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.professional_schedule.write.

Registro gastro-clinic/service_catalog. service_catalog (Serviço (catálogo administrativo)): estado inicial active. Transições active → inactive; inactive → active. Campos code, name, description, specialty_id, duration_minutes. Obrigatórios code, name. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.service_catalog.write.

Registro gastro-clinic/clinical_template. clinical_template (Modelo de formulário (rascunho)): estado inicial draft. Transições draft → terminal. Campos code, name, description, specialty_id, sections. Obrigatórios code, name, sections. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.clinical_template.write.

Registro gastro-clinic/insurance_provider. insurance_provider (Convênio): estado inicial active. Transições active → inactive; inactive → active. Campos code, name, description. Obrigatórios code, name. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.insurance_provider.write.

Registro gastro-clinic/insurance_plan. insurance_plan (Plano de convênio): estado inicial active. Transições active → inactive; inactive → active. Campos code, name, provider_id. Obrigatórios code, name, provider_id. Unicidade code. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.insurance_plan.write.

Registro gastro-clinic/patient_coverage. patient_coverage (Cobertura de convênio): estado inicial active. Transições active → inactive; inactive → active. Campos patient_id, provider_id, plan_id, member_number, expires_on, no_expiry, accommodation. Obrigatórios patient_id, provider_id. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.patient_coverage.write.

Registro gastro-clinic/appointment_waitlist. appointment_waitlist (Lista de espera): estado inicial waiting. Transições waiting → scheduled, removed; scheduled → terminal; removed → terminal. Campos patient_id, professional_id, starts_at, ends_at, purpose, service_id, insurance_provider_id, appointment_id. Obrigatórios patient_id. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.appointment_waitlist.write.

Registro gastro-clinic/appointment. appointment (Agendamento): estado inicial scheduled. Transições scheduled → confirmed, waiting, no_show, completed, cancelled; confirmed → waiting, no_show, completed, cancelled; waiting → no_show, completed, cancelled; no_show → terminal; completed → terminal; cancelled → terminal. Campos patient_id, professional_id, service_id, insurance_provider_id, starts_at, ends_at, purpose. Obrigatórios patient_id, professional_id, starts_at, purpose. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.appointment.write.

Registro gastro-clinic/schedule_block. schedule_block (Bloqueio de horário): estado inicial active. Transições active → cancelled; cancelled → terminal. Campos professional_id, starts_at, ends_at, all_day, description. Obrigatórios professional_id, starts_at, ends_at. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.schedule_block.write.

Registro gastro-clinic/encounter. encounter (Atendimento): estado inicial in_progress. Transições in_progress → completed; completed → terminal. Campos patient_id, professional_id, appointment_id, note. Obrigatórios patient_id, professional_id. Escopo individual do registro. Permissão plugin.gastro-clinic.write. Permissões específicas plugin.gastro-clinic.encounter.write.

## gastro-finance · Financeiro administrativo

Versão 1.7.0 · active. Lançamentos internos vinculados a conta administrativa, liquidações e estornos auditáveis; não emite documentos fiscais.
Dependências gastro-clinic.  Fonte products/gastro-oceanica/app/apps/api/src/gastro-finance.plugin.ts:41.
Capacidades Consultar lançamentos financeiros (read) [plugin.gastro-finance.read]; Administrar lançamentos financeiros (write) [plugin.gastro-finance.write].
Interfaces declaradas Financeiro /gastro-finance.
Rotas de propriedade declarada observadas 32; exemplos DELETE /gastro-finance/workspaces/:workspace/bank-accounts/:id; DELETE /gastro-finance/workspaces/:workspace/categories/:id; DELETE /gastro-finance/workspaces/:workspace/cost-centers/:id; GET /gastro-finance/workspaces/:workspace/account-transfers. As decisões detalhadas pertencem ao inventário de rota.

## gastro-inventory · Estoque clínico

Versão 1.3.0 · active. Produtos, lotes e movimentos de estoque com saldo transacional e histórico imutável.
Dependências gastro-clinic.  Fonte products/gastro-oceanica/app/apps/api/src/gastro-inventory.plugin.ts:32.
Capacidades Consultar estoque (read) [plugin.gastro-inventory.read]; Administrar estoque (write) [plugin.gastro-inventory.write].
Interfaces declaradas Estoque /gastro-inventory.
Rotas de propriedade declarada observadas 10; exemplos GET /gastro-inventory/products/:id/lots; GET /gastro-inventory/workspaces/:workspace/movements; GET /gastro-inventory/workspaces/:workspace/products; HEAD /gastro-inventory/products/:id/lots. As decisões detalhadas pertencem ao inventário de rota.

## gastro-recent-records · Prontuários recentes

Versão 1.0.0 · active. Projeção de leitura da agenda clínica e dos prontuários autorizados para a navegação do Gastro.
Dependências gastro-clinic, gastro-units.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/gastro-clinic-sidebar.ts:56.
Capacidades Consultar dados clínicos (read) [plugin.gastro-clinic.read].
Rotas de propriedade declarada observadas 3; exemplos GET /gastro/sidebar/recent-records; HEAD /gastro/sidebar/recent-records; POST /gastro/sidebar/patient-duplicates. As decisões detalhadas pertencem ao inventário de rota.

## gastro-reports · Relatórios administrativos

Versão 1.3.0 · active. Consultas administrativas somente de leitura de agenda, atendimentos, indicadores demográficos, aniversariantes e cadastros por indicação.
Dependências gastro-clinic.  Fonte products/gastro-oceanica/app/apps/api/src/gastro-reports.plugin.ts:15.
Capacidades Consultar relatórios administrativos (read) [plugin.gastro-reports.read].
Interfaces declaradas Relatórios /gastro-reports.
Rotas de propriedade declarada observadas 12; exemplos GET /gastro-reports/workspaces/:workspace/agenda-overview; GET /gastro-reports/workspaces/:workspace/birthdays; GET /gastro-reports/workspaces/:workspace/completed-appointments; GET /gastro-reports/workspaces/:workspace/patient-absences. As decisões detalhadas pertencem ao inventário de rota.

## gastro-units · Unidades

Versão 1.0.0 · active. Unidades e filiais da Gastro Oceânica, apoiadas nos escopos internos de workspace.
Dependências workspaces.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/gastro-units/definition.ts:3.
Capacidades Visualizar unidades (gastro-units.read) [gastro-units.read].
Rotas de propriedade declarada observadas 11; exemplos DELETE /units/:id/members/:userId; GET /units; GET /units/:id/members; GET /units/context. As decisões detalhadas pertencem ao inventário de rota.

## gastro-upcoming-appointments · Próximas consultas

Versão 1.0.0 · active. Projeção de leitura da agenda clínica e dos prontuários autorizados para a navegação do Gastro.
Dependências gastro-clinic, gastro-units.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/gastro-clinic-sidebar.ts:56.
Capacidades Consultar dados clínicos (read) [plugin.gastro-clinic.read].
Rotas de propriedade declarada observadas 4; exemplos GET /gastro/sidebar/arrival-queue; GET /gastro/sidebar/upcoming-appointments; HEAD /gastro/sidebar/arrival-queue; HEAD /gastro/sidebar/upcoming-appointments. As decisões detalhadas pertencem ao inventário de rota.

## labels · Etiquetas de cartões

Versão 1.0.0 · active. CRUD base de etiquetas reutilizável para identificar alterações e classificar cartões de projetos.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/labels/labels.plugin.ts:3.
Capacidades Consultar etiquetas de cartões (labels.read) [boards.read]; Gerenciar etiquetas de cartões (labels.manage) [boards.write].
Rotas de propriedade declarada observadas 4; exemplos DELETE /boards/:id/labels/:labelId; PATCH /boards/:id/labels/:labelId; POST /boards/:id/labels; POST /cards/:cardId/labels/:labelId/toggle. As decisões detalhadas pertencem ao inventário de rota.

## notebooks · Cadernos

Versão 1.0.0 · active. Anotações pessoais e compartilháveis; o armazenamento e as permissões permanecem no Core.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/notebooks.ts:4.
Capacidades Consultar cadernos (read) [notebooks.read]; Gerenciar cadernos (write) [notebooks.write].

## policy-parameters · Parâmetros versionados

Versão 1.0.0 · active. Conjuntos de parâmetros publicados e referências congeladas.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.policy-parameters.read]; Criar e revisar registros (write) [plugin.policy-parameters.write]; Publicar e concluir registros (publish) [plugin.policy-parameters.publish].
Interfaces declaradas Extensões /extensions.

Registro policy-parameters/policy. policy (Política de parâmetros): estado inicial draft. Transições draft → published. Campos source_reference, parameters. Obrigatórios source_reference, parameters.

## privacy · Privacidade

Versão 1.0.0 · active. Inventário de tratamentos e acompanhamento de solicitações.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.privacy.read]; Criar e revisar registros (write) [plugin.privacy.write]; Publicar e concluir registros (publish) [plugin.privacy.publish].
Interfaces declaradas Extensões /extensions.

Registro privacy/activity. activity (Atividade de tratamento): estado inicial draft. Transições draft → published. Campos purpose, data_categories, subject_categories, legal_basis_reference, retention_reference, source_reference. Obrigatórios purpose, data_categories, subject_categories, legal_basis_reference, retention_reference.

Registro privacy/request. request (Solicitação de titular): estado inicial received. Transições received → identity_verification, triage, blocked; identity_verification → triage, blocked; triage → in_review, blocked; in_review → response_ready, blocked; response_ready → in_review, completed, blocked; blocked → triage. Campos request_type, opaque_reference, response_reference. Obrigatórios request_type, opaque_reference.

## process-board · Gestão de processos

Versão 1.0.0 · active. Quadro único com grupos, fases e registros de processos fornecidos por plugins, sem duplicar dados de negócio.
Dependências versioned-records, structured-view.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/process-board/process-board.plugin.ts:4.
Capacidades Consultar quadros de processos (read) [plugin.process-board.read, views.structured.use].

## project-boards · Criação de projetos e quadros

Versão 1.1.0 · active. Criação e cópia de quadros e cadastro de projetos, independente da IA e dos quadros fornecidos por outros plugins.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/project-boards/project-boards.plugin.ts:5.
Capacidades Criar quadros (boards) [boards.write]; Cadastrar projetos (projects) [projects.write].

## record-cards · Cartões de registros

Versão 1.0.0 · active. Comentários, anexos, checklist e datas nativos para registros de plugins, com acesso validado no registro original.
Dependências versioned-records, cards.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/record-cards/record-cards.plugin.ts:6.
Capacidades Consultar cartões de registros (read) [plugin.record-cards.read]; Colaborar nos cartões de registros (write) [plugin.record-cards.write].
Rotas de propriedade declarada observadas 8; exemplos GET /record-cards/:plugin/records/:id; GET /record-cards/boards/:board; GET /record-cards/mine; HEAD /record-cards/:plugin/records/:id. As decisões detalhadas pertencem ao inventário de rota.

## reference-library · Biblioteca de referências

Versão 1.0.0 · active. Documentos, diretrizes e taxonomias com publicação versionada.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.reference-library.read]; Criar e revisar registros (write) [plugin.reference-library.write]; Publicar e concluir registros (publish) [plugin.reference-library.publish].
Interfaces declaradas Extensões /extensions.

Registro reference-library/document. document (Documento): estado inicial draft. Transições draft → published. Campos content, source_reference, authority, topics, valid_from, valid_until. Obrigatórios content, source_reference.

Registro reference-library/guideline. guideline (Diretriz): estado inicial draft. Transições draft → published. Campos content, source_reference, topics. Obrigatórios content, source_reference.

## structured-view · Gestão estruturada

Versão 1.0.0 · active. Lista de demandas, filtros salvos, hierarquia de contextos e detalhes em modal centralizado.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/board-views/board-view.plugins.ts:8.
Interfaces declaradas Gestão estruturada.

## terms · Termos e aceites

Versão 1.0.0 · active. Publicação de termos e histórico de aceite por usuário.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.terms.read]; Criar e revisar registros (write) [plugin.terms.write]; Publicar e concluir registros (publish) [plugin.terms.publish].
Interfaces declaradas Extensões /extensions.

Registro terms/term. term (Termo): estado inicial draft. Transições draft → published. Campos content, source_reference. Obrigatórios content.

## versioned-records · Registros versionados

Versão 1.0.0 · active. Histórico imutável, referências a versões e operações idempotentes para extensões.
Dependências workspaces.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:88.
Rotas de propriedade declarada observadas 26; exemplos GET /extensions; GET /extensions/:plugin/me/records/:kind; GET /extensions/:plugin/records/:id; GET /extensions/:plugin/records/:id/attachments/:revision/:attachmentId. As decisões detalhadas pertencem ao inventário de rota.

## workflows · Processos e triagem

Versão 1.0.0 · active. Fluxos configuráveis, protocolos, revisões e pedidos de complemento.
Dependências versioned-records.  Fonte products/gastro-oceanica/app/apps/api/src/plugins/records/catalog.ts:62.
Capacidades Consultar registros (read) [plugin.workflows.read]; Criar e revisar registros (write) [plugin.workflows.write]; Publicar e concluir registros (publish) [plugin.workflows.publish].
Interfaces declaradas Extensões /extensions.

Registro workflows/definition. definition (Definição de fluxo): estado inicial draft. Transições draft → published. Campos states, initial_state, transitions. Obrigatórios states, initial_state, transitions.

Registro workflows/process. process (Processo): estado inicial active. Transições active → completed. Campos definition_id, definition_revision, current_state, protocol, target_type, target_id. Obrigatórios definition_id, definition_revision.

Registro workflows/review. review (Revisão de triagem): estado inicial draft. Transições draft → published. Campos process_id, outcome, reason, checks. Obrigatórios process_id, outcome, reason, checks.

Registro workflows/followup. followup (Pedido de complemento): estado inicial open. Transições open → responded; responded → returned, resolved; returned → responded. Campos process_id, reason, responsible_user_id, due_at, response. Obrigatórios process_id, reason, responsible_user_id, due_at.

## workspace-branding · Identidade visual de workspace

Versão 1.0.0 · active. Descrição não declarada.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/workspaces/workspace-branding.definition.ts:3.
Rotas de propriedade declarada observadas 2; exemplos GET /public/workspace-branding/host; HEAD /public/workspace-branding/host. As decisões detalhadas pertencem ao inventário de rota.

## workspaces · Grupos

Versão 1.0.0 · active. Grupos organizam quadros e membros com permissões do RBAC central.
Dependências nenhuma declarada.  Fonte products/gastro-oceanica/app/apps/api/src/workspaces/workspaces.definition.ts:3.
Capacidades Visualizar grupos (workspaces.read) [workspaces.read]; Criar grupos (workspaces.write) [workspaces.write]; Administrar compartilhamento (workspaces.manage) [workspaces.manage].
Interfaces declaradas Grupos /workspaces; Configurar grupos /workspaces.
Rotas de propriedade declarada observadas 21; exemplos DELETE /workspaces/:id/members/:user; DELETE /workspaces/:id/resources/:type/:resource; GET /workspaces; GET /workspaces/:id. As decisões detalhadas pertencem ao inventário de rota.

## Regras distribuídas revisadas

As regras abaixo são incluídas quando os hashes de suas fontes permanecem vigentes.

### unidade-escopo-administracao

A administração de unidades exige ROOT. O contexto de unidade para usuário comum exige a associação de proprietário ou membro; a ausência de acesso resulta em rejeição. Fontes products/gastro-oceanica/app/apps/api/src/application/clinic-units.ts:138; products/gastro-oceanica/app/apps/api/src/application/clinic-units.ts:131; products/gastro-oceanica/app/apps/api/src/infrastructure/clinic-units.ts:153.

### agenda-profissional-servico

A sugestão de agenda verifica serviço ativo do mesmo Grupo, determina a duração pela disponibilidade profissional ou pelo serviço e recusa dados de intervalos inválidos; considera consultas ocupadas e bloqueios ativos durante a janela de busca de 31 dias. Fontes products/gastro-oceanica/app/apps/api/src/application/clinic-schedule.ts:25; products/gastro-oceanica/app/apps/api/src/application/clinic-schedule.ts:40; products/gastro-oceanica/app/apps/api/src/infrastructure/clinic-schedule.ts:39; products/gastro-oceanica/app/apps/api/src/infrastructure/clinic-schedule.ts:54; products/gastro-oceanica/app/apps/api/src/domain/clinic-schedule.ts:82.

### dados-clinicos-protegidos

Os antecedentes de saúde têm permissões clínicas próprias de consulta e edição, declaradas separadamente das demais operações do plugin. Os tipos clínicos incluem paciente, atendimento, agenda, cobertura, lista de espera e bloqueios de horário. Fontes products/gastro-oceanica/app/apps/api/src/gastro-clinic.plugin.ts:39; products/gastro-oceanica/app/apps/api/src/gastro-clinic.plugin.ts:370; products/gastro-oceanica/app/apps/api/src/application/gastro-clinic.ts:391; products/gastro-oceanica/app/apps/api/src/domain/gastro-clinic.ts:259.

### estoque-saldo-e-lotes

Movimentos de estoque exigem quantidade inteira positiva e bloqueiam transacionalmente o produto. A saída não pode exceder o saldo do produto nem o saldo do lote selecionado. O arquivamento do produto exige saldo zero. Fontes products/gastro-oceanica/app/apps/api/src/domain/gastro-inventory.ts:62; products/gastro-oceanica/app/apps/api/src/domain/gastro-inventory.ts:86; products/gastro-oceanica/app/apps/api/src/application/gastro-inventory.ts:127; products/gastro-oceanica/app/apps/api/src/application/gastro-inventory.ts:84; products/gastro-oceanica/app/apps/api/src/infrastructure/gastro-inventory.ts:97.

### liquidacoes-financeiras

O lançamento financeiro é administrativo interno. A liquidação controla a linha sob bloqueio, rejeita valor acima do saldo aberto e registra o movimento com chave de operação, hash da requisição e ator. Fontes products/gastro-oceanica/app/apps/api/src/gastro-finance.plugin.ts:48; products/gastro-oceanica/app/apps/api/src/infrastructure/gastro-finance.ts:429; products/gastro-oceanica/app/apps/api/src/domain/gastro-finance.ts:345; products/gastro-oceanica/app/apps/api/src/infrastructure/gastro-finance.ts:456.

### relatorios-agenda

O relatório de consultas realizadas agrega estados completed; o relatório de ausências utiliza no_show e agrupamento por paciente. As consultas de relatório trabalham com Grupo não arquivado e intervalo validado. Fontes products/gastro-oceanica/app/apps/api/src/application/gastro-reports.ts:37; products/gastro-oceanica/app/apps/api/src/application/gastro-reports.ts:51; products/gastro-oceanica/app/apps/api/src/infrastructure/gastro-reports.ts:6; products/gastro-oceanica/app/apps/api/src/domain/gastro-reports.ts:55.

### grafo-funcional-revisado

O catálogo funcional revisado e vigente permite projetar entidades de plugins e regras, relações de dependência e autoridade e vínculos por fonte aprovada. A projeção valida hashes e escopo; entidades virtuais não concedem leitura da fonte e a recuperação contextual revalida a âncora autorizada. Quando o corpus autorizado excede o limite de trechos, a seleção determinística preserva uma representação por fonte e prioriza termos relevantes antes do BM25. O limite de bytes e documentos continua obrigatório. Fontes packages/orbit-core/src/execution/knowledge-record-contract.js:101; packages/orbit-core/src/execution/knowledge-host.ts:216; packages/orbit-core/src/application/knowledge-retrieval.ts:94.

### edicao-modular-cards

O pacote opcional Cards executa a edição genérica, posicionamento de espelhos, normalização de agendamento, regras de datas, recorrência, persistência com revisão e efeitos delegados ao host. Os hosts mantêm suas políticas de acesso, classificação e eventos. A especialização de desenvolvimento conserva o autorun no Workspace, e os módulos operacionais mantêm suas regras próprias. Fontes packages/orbit-cards/src/cards-update.ts:161; packages/orbit-cards/src/cards.plugin.ts:1.

