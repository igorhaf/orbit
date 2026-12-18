# Gastro Oceânica — inventário reverso

Data da inspeção: 14/12/2026. Escopo: documentos funcionais locais, plugins efetivamente descobertos no catálogo do runtime Gastro, contratos externos publicados ao Forge e o modelo de facetas do quadro de desenvolvimento. Este inventário não muda regra de negócio, schema clínico ou dado sintético.

## Composição verificada

| Plugin efetivo | Versão | Dependências | Responsabilidade observada |
| --- | --- | --- | --- |
| `gastro-clinic` | 1.4.1 | `versioned-records`, `workspaces` | Cadastros e fluxos clínicos/administrativos Gastro; origem dos registros e regras clínicas. |
| `gastro-finance` | 1.7.0 | `gastro-clinic` | Operação financeira própria do produto. |
| `gastro-inventory` | 1.3.0 | `gastro-clinic` | Estoque vinculado ao domínio clínico. |
| `gastro-reports` | 1.3.0 | `gastro-clinic` | Relatórios do produto, com autorização e escopo herdados do domínio. |
| `gastro-units` | 1.0.0 | `workspaces` | Composição das unidades sobre a capacidade compartilhada de grupos/workspaces. |
| `gastro-recent-records` | 1.0.0 | `gastro-clinic`, `gastro-units` | Projeção de leitura de registros recentes, sem assumir posse do registro. |
| `gastro-upcoming-appointments` | 1.0.0 | `gastro-clinic`, `gastro-units` | Projeção de leitura dos próximos compromissos, sem assumir posse do agendamento. |

`versioned-records`, `workspaces`, `record-cards`, `documents` e `vault` são capacidades Orbit compartilhadas. Elas não recebem regras clínicas. O catálogo Gastro não contém plugin ativo próprio para TISS, Afya Pay ou Satisfação; referências do quadro a esses nomes não comprovam integração instalada.

## Features documentadas e dono arquitetural

| Documento funcional | Dono/capacidade | Evidência local e limite |
| --- | --- | --- |
| `administrative-finance.md` | `gastro-finance` → `gastro-clinic` | `apps/api/src/gastro-finance.plugin.ts`; regras e valores permanecem no domínio Gastro. |
| `administrative-reports.md` | `gastro-reports` → `gastro-clinic` | `apps/api/src/gastro-reports.plugin.ts`; agregação autorizada, sem transferir ownership dos registros. |
| `agenda-management.md` | `gastro-clinic` | `apps/api/src/gastro-clinic.plugin.ts`, `gastro-clinic-scheduling.ts`. |
| `appointment-waitlist.md` | `gastro-clinic` | Plugin clínico e rotas da agenda; fila não é integração separada. |
| `auxiliary-contacts.md` | `gastro-clinic` | Contatos auxiliares e suas autorizações são parte dos cadastros do domínio. |
| `clinical-form-templates.md` | `gastro-clinic` + `versioned-records` | O produto define templates e semântica; a capacidade compartilhada fornece versionamento. |
| `communication-templates.md` | `gastro-clinic` | Templates e rascunhos de comunicação permanecem no plugin clínico. |
| `document-storage.md` | `documents` + `gastro-clinic` | Armazenamento/versionamento é genérico; classificação, vínculo e autorização clínica são Gastro. |
| `domain-navigation.md` | `gastro-clinic` + `gastro-units` | Navegação é composição do produto, filtrada pela unidade e permissões atuais. |
| `encounter-lifecycle.md` | `gastro-clinic` | Ciclo do atendimento é regra de domínio; não converter lacunas descritas em novas regras. |
| `inventory.md` | `gastro-inventory` → `gastro-clinic` | `apps/api/src/gastro-inventory.plugin.ts`. |
| `patient-clinical-background.md` | `gastro-clinic` | Conteúdo clínico e acesso restrito permanecem no plugin clínico. |
| `patient-coverage.md` | `gastro-clinic` | Cobertura e planos aparecem entre as capabilities registradas pelo plugin. |
| `patient-record-search.md` | `gastro-clinic` | Busca restrita ao escopo de acesso do prontuário; não migrar conteúdo para cards. |
| `patient-registration.md` | `gastro-clinic` | Cadastro do paciente é registro do domínio, nunca espelhado em descrição de card. |
| `patient-tags.md` | `gastro-clinic` + `labels` quando genérico | Etiquetas Orbit são capacidade comum; semântica clínica e autorização permanecem Gastro. |
| `perfis-profissionais-cbo.md` | `gastro-clinic` | Perfis/CBO são domínio profissional; não deduzir campos ausentes do quadro. |
| `professional-management.md` | `gastro-clinic` | Gestão profissional e agenda profissional estão registradas como capabilities clínicas. |
| `prontuario.md` | `gastro-clinic` + `record-cards` | Gastro é dono do prontuário; `record-cards` apenas projeta e vincula o registro versionado. |
| `team-role-presets.md` | `gastro-clinic` + `workspaces` | Papéis e presets de domínio sobre grupos Orbit; grants clínicos continuam do produto. |
| `tiss.md` | Lacuna de integração a validar | Não há `gastro-tiss` ativo no catálogo; manter demanda como escopo externo pendente. |
| `vault-credentials.md` | `vault` + adaptador Gastro somente quando instalado | O cofre é genérico; não há plugin Gastro próprio listado para credenciais externas. |

## Reconciliação com o quadro e Forge

O quadro de requisitos não é fonte para inferir pacientes, encontros ou registros. Os cards continuam cards; as facetas **Gestão** e **Desenvolvimento** não substituem nem reescrevem título, descrição, comentários, vínculos ou registros Gastro. O `gastroComponentCatalog` de Workspace agrupa impacto técnico em onze componentes: prontuário, agenda, cadastros, unidades, equipe, acessos, modelos/documentos, comunicação, financeiro, estoque e relatórios. Esses componentes são metadados de impacto, não classificação exclusiva do cartão.

Na conciliação determinística de 14/12/2026, os 269 cards do quadro receberam impacto arquitetural versionado com lista, componentes e contratos de plugin compatíveis. Os 98 itens de listas agregadas ou não confirmadas ficam explicitamente pendentes de revisão; TISS, Satisfação, Afya Pay e Referências não receberam plugin inventado. O registro aponta para Core como base limpa sem marcar as features Gastro como alteração do Core, e conserva Gastro como dono das regras, schemas e dados. A rotina `workspace/app/apps/api/src/gastro-impact-backfill.ts` grava apenas cartões sem registro de impacto e preserva qualquer vínculo manual ou sugestão de IA já existente.

O Forge recebe os contratos Gastro em `forge/app/apps/api/src/product-contracts/gastro-domain-contracts.json`; `scripts/verify-plugin-compatibility.mjs` compara IDs, versões, dependências e pai com os plugins descobertos no produto. O contrato de facetas compartilhado pertence ao Core. Nenhum plugin, schema, migration, regra clínica ou banco Gastro foi movido para Core/Forge.

Na superfície Workspace, o antigo tipo primário (`business-management` / `software-development`) não determina conteúdo nem elegibilidade. A faceta Desenvolvimento e as configurações explícitas controlam o fluxo técnico. O valor de plugin `role=context` continua sendo uma configuração explícita que bloqueia execução; tipos primários e essa configuração têm funções diferentes. Título, descrição e valores legados permanecem preservados.

## Aplicação das duas facetas

O quadro canônico Gastro foi conciliado por uma rotina determinística e idempotente. Em 14/12/2026, a prévia encontrou 269 cartões, 475 facetas existentes e 63 ausentes (62 Gestão, uma Desenvolvimento). A aplicação criou somente as ausentes; o estado verificado após a escrita foi 269/269 cartões com Gestão e 269/269 com Desenvolvimento. Gestão deriva objetivo do título e orientação da descrição; Desenvolvimento deriva objetivo do título e resumo funcional da descrição. O script não gera critérios, resultado esperado, regras clínicas, pacientes, encontros ou registros. O original, as facetas já editadas, os tipos legados e os dados sintéticos Gastro foram preservados.

O estado da aplicação das facetas não instala plugins Gastro no Forge. O catálogo Forge mantém contratos de compatibilidade para os plugins de domínio, enquanto seus serviços, migrations e dados continuam físicos e isolados no produto Gastro. A elegibilidade de execução exige requisitos técnicos completos e continua falhando fechada quando resultado esperado ou critérios não têm evidência.

## Limites da inspeção

O inventário confirma composição declarada, dependências, conteúdo funcional documentado e evidências locais. Não certifica TISS, Afya Pay ou Satisfação como integrações instaladas, nem aprova critérios técnicos ausentes. A conciliação dos campos de card preserva as regras Gastro e não altera conteúdo clínico.
