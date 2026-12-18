# Conciliação transversal dos ambientes — 2026-12-17

**Goal:** inventariar e reduzir lacunas entre Core, Forge/Bancada (`dev`), Workspace (`prod`), Rumo e Gastro Oceânica.
**Estado desta rodada:** parcial; a auditoria estática foi executada, mas os bloqueios abaixo impedem declarar os ambientes conciliados. Nenhuma inspeção visual foi feita.

## 1. Baseline e proteção do estado existente

- Repositório: `/home/meada/projetos/orbit`; branch `main`; HEAD de referência `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`.
- `git status --short` mostrou pelo menos 511 entradas modificadas, removidas ou não rastreadas, misturando Goals anteriores. Não foram descartadas, movidas, staged ou commitadas alterações.
- O `AGENTS.md` da raiz exige `.agents/skills/orbit-development/SKILL.md` para desenvolvimento Orbit. O arquivo e o diretório `.agents/` não existem neste checkout; a busca também não o encontrou em `/home/meada/.agents` ou `/home/meada/.codex/skills`. Por esse motivo, esta rodada não alterou código-fonte. A correção do filtro Core abaixo permanece preparada como lacuna reproduzível, não como implementação.
- O pedido proíbe inspeção visual e foi respeitado.

## 2. Matriz por ambiente

| Ambiente | Catálogo estático | Preflight | Situação operacional observada |
| --- | --- | --- | --- |
| Core | Validação/base isolada, sem runtime próprio, conforme `AGENTS.md` e `orbit.workspace.json`. | As projeções Core/UI bloqueiam a aprovação global. | Não se criou runtime ou banco Core. O recibo de aprovação não foi recalculado nem alterado. |
| Forge (`dev`) | 65 plugins encontrados, 64 registrados; diagnóstico local do catálogo: 0. | BLOCK: 9 itens. | API/Web não responderam nas portas configuradas; nenhum processo foi iniciado. Sequência de migrations validada em banco descartável PostgreSQL 18. |
| Workspace (`prod`) | 56 plugins encontrados, 50 registrados; diagnóstico local do catálogo: 0. | BLOCK: 11 itens. | API/Web não responderam nas portas configuradas; nenhum processo foi iniciado. Sequência de migrations validada em banco descartável PostgreSQL 18. |
| Rumo | 60 plugins encontrados, 51 registrados; diagnóstico local do catálogo: 0. | BLOCK: 9 itens; 10 arestas de import direto de IA são apenas WARN de compilação. | API/Web não responderam; o cluster PostgreSQL 18 `main` estava `down`. Nenhuma credencial foi usada porque não havia serviço para autenticar. A sequência completa de migrations foi exercitada em banco descartável PostgreSQL 18. |
| Gastro Oceânica | 55 plugins encontrados, 46 registrados; diagnóstico local do catálogo: 0. | BLOCK: 5 itens; dois plugins têm campos de contrato não resolvidos. | API/Web não responderam; banco operacional não foi acessado. Migrations e uma regressão de prontuário foram testadas em PostgreSQL 18 descartável com dados sintéticos. Regras clínicas e dados reais não foram tocados. |

As requisições aos endpoints API `127.0.0.1:4001`, `4000`, `4011` e `4012` responderam HTTP `000`; `ss -ltn` não mostrou listener nas portas API/Web `4001`, `4000`, `4011`, `4012`, `3001`, `3000`, `3011`, `3012`. `pg_lsclusters` encontrou PostgreSQL 18 `main` parado, porta 5432. Não houve `sudo`, início/reinício de serviço, conexão ou operação em banco operacional.

Os arquivos `.env` examinados em Rumo e Gastro contêm `DATABASE_URL`, mas não declaram `USDA_FDC_API_KEY`, `PLUGGY_CLIENT_ID/SECRET` ou `OLX_CLIENT_ID/SECRET`. Isso só descreve esses arquivos; segredos cifrados em banco não foram consultados. Como nenhum runtime respondeu, ROOT/credenciais de sistema não foram usados.

## 3. Inconsistências concretas reproduzidas

### 3.1 Provisionamento Core e catálogo dinâmico do Workspace

`workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts` gera produto com `--base core` e valida `profile.basedOn === 'core'`. Porém `workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts`, tanto em `generatedProducts()` quanto em `isGeneratedProduct()`, aceita exclusivamente `basedOn === 'prod'`. Um produto recém-gerado segundo o provisionador é, portanto, descartado pelo catálogo dinâmico usado em `readRegistry()`, `provisioningOptions()` e `createWorkspaceProject()`.

A fixture em `runtime/model.spec.ts` usa `basedOn: 'prod'` e não testa um produto válido produzido por Core, então não detecta o conflito. **Correção necessária:** alinhar descoberta/validação e teste com o perfil `core` prescrito pelo gerador; preservar a allowlist reservada e as proteções de AI assistiva. Não aplicada nesta rodada por falta do skill obrigatório.

Prova dinâmica read-only com perfil temporário sintético: `readRegistry()` retornou `generatedCoreProfileDiscovered=false` para o perfil idêntico em forma ao produzido pelo provisionador e `legacyProdProfileDiscovered=true` ao mudar somente `basedOn` para `prod`. O teste existente `model.spec.ts` passou 1/1 quando executado do root correto (`workspace/app`), mas sua fixture só cobre exclusão de IDs arquivados.

### 3.2 Manifesto do scaffold e recibo Core

`packages/orbit-core/package.json` declara Core `1.19.17`; `packages/orbit-ui/package.json` declara UI `1.4.135`. `packages/orbit-core/scaffold/product-manifest.json` ainda declara `coreVersion: 1.19.11` e `uiVersion: 1.4.134`. O validador exige que essas versões coincidam, portanto o scaffold não passa pela validação corrente. A aprovação/fingerprint completa depende do estado versionado e não foi refeita. Não se falsificou nem atualizou recibo `passed` sem executar a validação completa.

### 3.3 Projeções compartilhadas Core/UI

`node tools/orbit/cli.mjs shared check` retornou `ok=false`, sem escrita:

- 13 projeções precisam atualizar: quatro em Forge, quatro em Workspace, duas em Gastro e três em Rumo.
- Nove projeções têm edições locais independentes que impedem sincronização automática: `card-layouts.spec.ts` e `software-development.plugin.ts` em Forge; `card-layouts.spec.ts`, `software-development.plugin.ts`, `card-facet-proposals.spec.ts` e `prompt-execution.tsx` em Workspace; `registries.ts`, `codex-provider.ts` e `CardSlot.tsx` em Rumo.
- Os quatro locks (`forge`, `workspace`, `gastro-oceanica`, `rumo`) estão desatualizados.
- Core `1.19.17` e UI `1.4.135` têm alterações de fonte sem bump de versão para publicação.

Não houve sincronização cega. As alterações locais preservam decisões distintas dos Goals anteriores e precisam ser conciliadas na fonte canônica e/ou declaradas como ownership de runtime antes de publicar versões.

### 3.4 Compatibilidade Spider

`node scripts/verify-plugin-compatibility.mjs` reporta contrato divergente para `external-project-spider` entre Forge e Rumo. Forge declara `Rastreio de projetos externos`, escopo Workspace e capacidades `spider.read`/`spider.write`; Rumo declara `Interação web`, escopo account e nenhuma capability. Ao mesmo tempo, `rumo-olx` depende de `external-project-spider`. Isso impede provar que o subplugin OLX usa o mesmo contrato base; é necessário consolidar o contrato genérico mantendo a autorização por usuário/conta do Rumo e o domínio de rastreios Workspace sem conceder capacidades por acidente.

O verificador também lista composição Rumo/Gastro diferente da composição Workspace. A diferença de plugins instalados por produto é esperada; não significa que todos precisem instalar capacidades de engenharia ou domínio dos demais. Os contratos comuns, contudo, precisam continuar compatíveis.

### 3.5 Contratos Gastro incompletos

O preflight aponta campo `capabilities.0.name` ausente em `gastro-recent-records` e `gastro-upcoming-appointments`. Ambos são registrados em `products/gastro-oceanica/app/apps/api/src/plugins/gastro-clinic-sidebar.ts`. O catálogo básico não os rejeitou, mas o verificador de contrato não consegue confirmar a definição completa. É uma lacuna de metadados, não autorização para alterar comportamento clínico.

### 3.6 Capacidade de IA registrada na Gastro

O `AGENTS.md` da raiz diz que Gastro Oceânica não registra nem expõe capacidades de IA no produto. Porém o catálogo atual encontra `ai` registrado em `products/gastro-oceanica/app/apps/api/src/main.ts`; sua definição expõe `ai.read`, `ai.write`, `queues.read`, `queues.write`, a action `complete` e layout `ai.assistant`. O mesmo `main.ts` injeta `AiPluginModule`/`CodexAiService` e define disponibilidade a partir de `registry.isEnabled('ai')`. O registry considera enabled por padrão até desativação explícita; linhas de `plugin_settings` podem sobrescrever o estado, mas o banco não está acessível para confirmar qual estado efetivo foi persistido.

Isso é uma incompatibilidade arquitetural de código com a política de produto, mesmo sem prova de uma chamada real ao provider. Não foi chamada IA nem acessado dado clínico. A correção adequada precisa retirar a capability/interface de IA da composição Gastro sem apagar ou alterar as regras/features clínicas existentes; exige revisar também consumidores opcionais como `planner.plugin.ts` e cobertura antes de sincronizar projeções.

### 3.7 Diferenças entre cópias de runtime

O preflight enumera 179 paths diferentes entre cópias de runtime fora dos mapeamentos compartilhados. A auditoria `shared audit` (read-only) classificou 450 candidatos idênticos à promoção, 45 fontes idênticas não promovidas, 56 fontes divergentes, 64 fontes ausentes em pelo menos um runtime e uma fonte específica de produto. Os números têm escopos e agrupamentos diferentes: os 179 do preflight não devem ser somados nem tratados como iguais a essas classes.

A própria ferramenta informa que só fontes genéricas provadamente idênticas podem ser promovidas automaticamente; diferenças são preservadas e a auditoria não prova equivalência comportamental. Os caminhos divergentes/ausentes incluem testes e componentes de plugin intencionalmente restritos a Forge ou Rumo, além de código runtime-owned. A propriedade e justificativa das 56 diferenças não foram revisadas uma a uma e permanecem pendentes; não se copiaram arquivos entre produtos.

## 4. Goals e lacunas documentais

| Referência | Estado anterior nos documentos | Resultado desta auditoria |
| --- | --- | --- |
| GOAL 003 — Spider/OLX | Parcial: sem conta/2FA, migrations e operação externa validadas; status consolidado diz integração externa pendente. | Continua não comprovado em runtime; endpoints locais estão indisponíveis nesta sessão. Contrato Spider adicionalmente divergente. |
| GOAL 004 — Cards | Relatório declara critérios locais concluídos; preserva limitações operacionais opcionais. | Testes/migrations descritos no relatório são evidências históricas específicas; esta rodada não reexecutou todo o conjunto. Shared Core/UI continua bloqueado conforme §3.3. |
| GOAL 005 — Prompts/Assistant | Relatório foi atualizado para conclusão funcional após auth explícita, Luna Low e SSE real. | A conclusão anterior permanece registrada; não foi repetida consulta autenticada porque API/DB estão indisponíveis agora. |
| GOAL 006 — Nutrição Rumo | Parcial: migration 263, USDA real e sessão autenticada estavam pendentes; testes focais e TSC de produção reportados aprovados. | Migration 263 passou junto à sequência 1–264 em PostgreSQL 18 descartável; estado do banco Rumo continua desconhecido. USDA e sessão real seguem sem validação; nenhuma chave ou dado pessoal foi exibido. |
| GOAL 007 — Financeiro/Pluggy | Parcial: migration 264, credenciais Pluggy, webhook público, consulta externa e agente de escrita ainda pendentes por contrato/capacidade. | Migration 264 passou junto à sequência 1–264 em PostgreSQL 18 descartável; estado do banco Rumo continua desconhecido. Sem credenciais Pluggy, webhook ou serviço real disponível. |
| TR-0001 — Provisionamento Core | Parcial no `TERRA_REVIEW_REPORT.md`. | Código atual confirma a contradição de `basedOn`; permanece por corrigir. |

## 5. Testes e comandos executados

- Catálogo `dev`, `prod`, `rumo`, `gastro-oceanica`: **4/4** executaram; 0 diagnósticos locais em cada catálogo. Isso não cobre estado de plugin persistido em banco.
- Workspace `runtime/model.spec.ts`: **1/1 aprovado**; prova temporária sintética também demonstrou que catálogo rejeita perfil Core. Gastro `gastro-clinic-sidebar.spec.ts` + `gastro-clinic.plugin.spec.ts`: **2/2 aprovados**, sem desfazer o finding do preflight `capabilities.0.name`.
- PostgreSQL 18 descartável, separado por banco/runtime: Forge, **149 migrations**, última `245_vault_separate_from_cards.sql`; Workspace, **157**, última `262_prompt_assistant_sessions.sql`; Rumo, sequência completa do catálogo até `263_rumo_nutrition.sql` e `264_rumo_finance_pluggy.sql`; Gastro, **155**, última `313_vault_separate_from_cards.sql`, reaplicação idempotente. Todas as fixtures foram criadas em `/tmp` e removidas. Isso valida SQL sobre `schema.sql`/`pre-022-compat.sql` limpos, não estado nem backup dos bancos de produto.
- Gastro `gastro-clinic.postgres.spec.ts`: **1/1 aprovado** em PG18 temporário, com dados sintéticos; cobriu ownership por Workspace, campo sensível cifrado, estados/refs e rollback do fluxo de agendamento.
- `shared check`: executou read-only, **falhou** com 13 projeções, 9 drifts locais, 4 locks e 2 versões sem bump (detalhado acima).
- `scripts/verify-plugin-compatibility.mjs`: **falhou** por Spider divergente, diferença de composição de plugins e projeções/locks/versionamento.
- Primeira tentativa no sandbox dos testes de tooling foi bloqueada por `spawnSync ... EPERM`; isso foi classificado como restrição do executor, não como falha funcional. Após aprovação automática para executar as suites locais isoladas fora do sandbox, `node --test tools/orbit/preflight.test.mjs tools/orbit/catalog.test.mjs tools/orbit/shared.test.mjs tools/orbit/registry-foundation.test.mjs` passou **45/45**, sem serviços ou bancos operacionais.
- Testes de API autenticada, sessão, USDA, Pluggy, OLX e Web não foram executados: serviços indisponíveis e PostgreSQL operacional parado. Migrations Rumo/Gastro foram validadas somente em clusters descartáveis; a execução e estado dos bancos de produto permanecem não verificados. Nenhuma visualização de navegador ocorreu.

## 6. Conciliações realizadas e pendências

**Realizado:** inventário estático das quatro composições; confirmação de isolamento de runtime/portas no manifesto; reprodução do blocker de Core; captura de drift compartilhado e incompatibilidade Spider; detecção dos dois campos ausentes no catálogo Gastro; identificação de indisponibilidade operacional; preservação de todos os arquivos/códigos preexistentes.

**Pendente:**

1. Restaurar o skill requerido pelo `AGENTS.md` para poder corrigir código conforme o processo Orbit.
2. Corrigir `basedOn` no catálogo dinâmico Workspace e adicionar regressão positiva/negativa.
3. Atualizar manifesto Core/UI do scaffold para versões canônicas e gerar recibo somente após validação completa versionada.
4. Resolver cada um dos nove drifts compartilhados na fonte canônica ou registrar explicitamente ownership intencional; publicar os dois bumps, sincronizar projeções e locks e repetir `shared check`/preflight.
5. Unificar o contrato Spider e preencher os dois campos de capability Gastro; revisar as dependências do subplugin OLX.
6. Remover a capability de IA da composição Gastro, conforme `AGENTS.md`, com revisão dos consumidores e sem alterar features clínicas; verificar estado efetivo no banco quando disponível.
7. Auditar as 179 diferenças runtime-owned para distinguir código de produto intencional de duplicação que deveria ser compartilhada.
8. Quando serviços voltarem a estar disponíveis, verificar estado atual de migrations Rumo 243–264/Gastro, aplicar apenas migrations aprovadas no banco correto com backup, depois executar validações HTTP autenticadas e integrações configuradas. Não foi possível concluir este passo neste host sem iniciar um cluster, ação vedada pelas instruções locais sem pedido explícito específico.
9. Reexecutar compatibilidade, typecheck e suites impactadas; os testes do tooling exigem ambiente capaz de executar subprocessos Git/Node.

**Conclusão:** esta rodada fechou lacunas de evidência documental e validou migrations/regras da Gastro em PostgreSQL descartável, mas não conciliou todos os ambientes. Não marcar o Goal como completo. Não houve alteração de fonte, conexão ou alteração de bancos operacionais, ciclo de vida de serviço, inspeção visual, stage ou commit.

## Adendo — auditoria compartilhada e testes habilitados — 2026-12-17

- `shared audit` foi concluído em modo read-only: 450 fontes idênticas candidatas à promoção, 45 idênticas não promovidas, 56 divergentes, 64 ausentes em algum runtime, 1 específica de produto. Nenhuma fonte ou projeção foi escrita. A auditoria não faz equivalência semântica.
- Reexecução autorizada das suites de catálogo, preflight, shared e registry: **45/45 aprovadas**. O erro inicial `spawnSync ... EPERM` ficou superado para essas suites.
- O `shared check` atual continua `ok=false`; nenhuma projeção/lock/versionamento foi corrigida porque o skill Orbit exigido pela instrução local continua ausente, e diversos arquivos possuem deltas locais de Goals anteriores que precisam ser integrados sem perda.
- Auditoria de policy adicional encontrou `ai` e suas permissões de escrita/queue registrados na Gastro, contra o `AGENTS.md`. A configuração persistida do banco está indisponível, então não se declara se os endpoints estão efetivamente habilitados no momento.
- Migrations Rumo 1–264 executadas pelo `applyVersionedMigrations` com `schema.sql` e `pre-022-compat.sql` em PostgreSQL 18 descartável; as versões 263/264 foram registradas. Migrations Gastro (155, mais recente `313_vault_separate_from_cards.sql`) executadas e reaplicadas idempotentemente no mesmo tipo de fixture. Ambos os clusters temporários foram encerrados e removidos; nenhum banco operacional foi usado.
- Forge (149, mais recente `245_vault_separate_from_cards.sql`) e Workspace (157, mais recente `262_prompt_assistant_sessions.sql`) também foram migrados em bancos temporários isolados no mesmo cluster descartável, depois removido. Core não foi tratado como runtime/banco, conforme arquitetura.
- `gastro-clinic.postgres.spec.ts` passou 1/1 usando PG18 temporário e dados sintéticos; validou isolamento por Workspace, cifragem de número de beneficiário, estados/refs da lista de espera e rollback transacional do agendamento. Isso preserva evidência de regras Gastro sem consulta ou alteração clínica real.

## Adendo — correções verificadas entre runtimes — 2026-12-17

Este adendo atualiza o estado da rodada após executar as suítes completas de API. A branch continua `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; o working tree contém muitas alterações anteriores à rodada. Não houve checkout, stage, commit, acesso a credenciais operacionais, banco de produto, inicialização/reinício de serviço ou inspeção visual.

### Alterações implementadas

1. **Cofre (Forge, Workspace, Rumo e Gastro):** `vaultConstants()` agora publica somente campos com `constant` explícita e não vazia. `resolveVaultReference()` também recusa referências a credenciais sem essa variável. O valor do segredo continua fora da resposta do catálogo. Isso separa credenciais privadas do plugin base das variáveis de ambiente, sem adicionar categorias nem ações de cartão ao Cofre. Atualizados testes que ainda exigiam categorias e vínculos com cartão removidos pela arquitetura vigente.
2. **Provisionamento Workspace/Core:** `readRegistry()` agora descobre perfis gerados com `basedOn: "core"`, como o provisionador realmente produz. A mesma condição foi aplicada à validação do catálogo; teste positivo sintético comprova a descoberta e os IDs arquivados continuam rejeitados.
3. **Propostas de facetas Workspace↔Forge:** a validação Workspace agora aceita a faceta Desenvolvimento completa — `objective`, `expected_result`, `acceptance_criteria`, `functional_summary`, `delivered_result`, `scope_impact`, `components`, `dependencies` — conforme o prompt e o contrato executado pelo Forge. Fixtures foram atualizados para validar propostas de Gestão/Desenvolvimento atuais, sem relaxar a validação de conteúdo ou permissões.
4. **Agentes do Forge:** instruções de lote agora pedem `proposal: null` para origem vazia/sem fatos, proposta concisa quando há evidência, e vedam inventar caminhos, APIs ou decisões técnicas. Testes refletem respostas separadas por perspectiva e o formato corrente do catálogo de modelos.
5. **Metadados Gastro:** capabilities da sidebar passaram a declarar nome literal estático. O preflight deixou de reportar `capabilities.0.name` como não verificável para `gastro-recent-records` e `gastro-upcoming-appointments`; o preflight do Gastro ainda bloqueia por projeções/versões/locks descritos em §3.3.
6. **Teste legado de projetos Workspace:** atualizado para a regra em vigor: projeto não aceita pasta `local_path` arbitrária e parte de um produto Core provisionado.

### Validação executada

| Runtime | Testes | Aprovados | Falhas | Ignorados |
| --- | ---: | ---: | ---: | ---: |
| Forge (`dev`) | 456 | 454 | 0 | 2 |
| Workspace (`prod`) | 461 | 459 | 0 | 2 |
| Rumo | 517 | 512 | 0 | 5 |
| Gastro Oceânica | 465 | 459 | 0 | 6 |
| **Total API** | **1.899** | **1.884** | **0** | **15** |

- Suites de tooling Orbit: **45/45** aprovadas. Teste do catálogo dinâmico Core: **1/1**. Testes focados de capabilities Gastro: **35/35** e de Cofre Forge: **20/20**; estão incluídos, e não somados novamente, nas suítes completas acima.
- Preflight Gastro reexecutado: resumo `PASS 1 / WARN 2 / NOT_VERIFIED 2 / BLOCK 5`; as duas lacunas de nome de capability desapareceram. `live-plugin-state` permanece não verificável sem banco de produto.
- Execução direta isolada da spec Forge-gateway sem a suíte completa pode falhar ao fechar um listener (`ERR_SERVER_NOT_RUNNING`) por limitação do executor; a mesma spec passou dentro da suíte integral aprovada, sem listener pendente. O resultado da suíte completa é a evidência final.

### Estado atualizado e pendências

**Conciliado nesta rodada:** exposição de variáveis no catálogo do Cofre nos quatro runtimes; schema da faceta técnica no consumidor Workspace; perfis Core do catálogo de provisionamento; metadados de sidebar Gastro; fixtures de testes obsoletos identificados pelas suítes completas. Regras clínicas, registros e migrations operacionais não foram alterados.

**Permanecem pendentes:**

1. `shared check` já havia reportado 13 projeções defasadas, 9 drifts locais, 4 locks e bumps Core/UI pendentes. Nenhuma projeção foi copiada automaticamente: há alterações concorrentes preexistentes em centenas de paths e diferenças de ownership que precisam de reconciliação individual. `shared audit` é read-only e não demonstra equivalência semântica.
2. Há 179 paths runtime-owned diferentes no preflight; a propriedade e intenção de cada diferença não foi classificada.
3. O scaffold Core declara versões anteriores às versões de pacote. Atualizar apenas os números ou falsificar recibo de aprovação não é válido; a evidência de scaffold precisa ser refeita pelo fluxo versionado.
4. O contrato Spider continua diferente entre Forge (`scope: workspace`, permissões `spider.read/write`) e Rumo (`scope: account`, sem capability), embora o subplugin OLX dependa dele. Unificá-lo exige compatibilizar escopo/autorização do domínio Rumo sem ampliar acesso.
5. A composição Gastro ainda registra `ai`/filas, e o Planner injeta `CodexAiService`, em conflito com a política explícita do `AGENTS.md`. Remover toda superfície/ação de IA requer revisar os endpoints diretos e ações do Planner além do registry. Não foi feito nesta rodada para evitar uma desativação parcial que deixasse rotas abertas ou alterasse fluxos clínicos sem teste de contrato específico. Nenhum provider foi chamado.
6. A pasta `.agents/skills/orbit-development/SKILL.md` exigida pelas instruções do monorepo não existe no checkout; o skill disponível `orbit-environment` foi aplicado para identificar trabalho direto sem contexto de cartão, e `docs/acceleration/README.md` foi seguido. Esse item de processo não invalida as correções testadas acima, mas precisa ser restaurado para próximas mudanças de produto.
7. Bancos e endpoints operacionais estavam indisponíveis; estado efetivo de plugins/migrations e integrações externas (USDA, Pluggy, OLX, Codex) permanece não verificado. Migrations foram executadas somente em bancos descartáveis já descritos na seção 5. Nenhum serviço foi iniciado, em conformidade com os AGENTS locais.

**Conclusão:** houve correções verificadas em quatro runtimes, mas Core/Forge/Workspace/Rumo/Gastro ainda não estão integralmente conciliados. O Goal permanece ativo/parcial; não há base para marcar conclusão.


### Revalidação estática final — 2026-12-17

Depois das suítes integrais descritas acima, a compilação TypeScript revelou que Workspace tinha imports ausentes após extração dos plugins de cartões e uma rota de referência de cartão arquivado sem método no serviço. Foram adicionados os imports correspondentes ao catálogo real de plugins e implementado `archivedCardReference()`, preservando o comportamento consumido pela Web: somente cartão arquivado, associação com quadro/lista, verificação de membership (incluindo quadro fechado) e rótulos. ESLint detectou ainda retorno não utilizado no movimento em lote; a chamada do plugin foi mantida e a variável supérflua removida.

**Validação final:** TSC (`--noEmit`) passou em Forge, Workspace, Rumo e Gastro. ESLint dos arquivos alterados passou nos quatro runtimes após a correção do retorno não utilizado no Workspace. Suítes focadas pós-correção passaram: Workspace 39/40 (1 skip), Forge 20/20, Rumo 8/8, Gastro 12/12; total 79 aprovados, 0 falhas e 1 skip. Estas suítes se sobrepõem às suítes integrais já contabilizadas acima e não devem ser somadas a elas. Uma tentativa dentro do sandbox foi bloqueada por `EPERM` ao abrir IPC local do TSX; a mesma execução focada foi autorizada e passou fora do sandbox, sem iniciar serviços ou acessar banco.

Não foram executadas specs de integração dependentes de PostgreSQL nem validações autenticadas de provedores, pois exigiriam banco/serviços operacionais indisponíveis. A correção da rota Workspace está coberta por compilação e inspeção do caminho consumidor; não há teste unitário específico dessa rota. Pendências e restrições arquiteturais/operacionais listadas na seção anterior continuam válidas; esta revalidação não torna o Goal integralmente concluído.


### Snapshot read-only de projeções após as correções — 2026-12-17

Reexecutado `node tools/orbit/cli.mjs shared check` sem opções de escrita: resultado `ok: false`, `written: false`. O snapshot atual lista 26 caminhos de projeção a atualizar, 20 diagnósticos `local-drift`, 8 diagnósticos `version-not-bumped` (Core/UI nos quatro runtimes) e quatro locks stale. A mudança no inventário em relação ao check anterior reflete também os arquivos alterados nesta rodada; não representa 26 regressões comportamentais. Como há drift de arquivos em todos os runtimes, não foi executado `shared sync` nem alterados locks/versões; fontes, projeções e ownership precisam ser reconciliados por arquivo com preservação das edições preexistentes.


### Adendo — fechamento de lacunas estáticas — 2026-12-17

Este adendo atualiza os itens de IA Gastro e Spider que estavam pendentes nos trechos anteriores. O inventário anterior permanece como histórico; as classificações abaixo representam o estado desta revisão.

**Mudanças e conciliações concluídas**

- Gastro não registra mais o plugin `ai`; a composição do Planner recebe `undefined` para Codex e a disponibilidade de `CodexAiService` é desabilitada. Uma policy guard valida a composição e impede que endpoints legados de IA/Codex/prompts contornem o registry. A UI `board-tools` só oferece recursos de IA quando o plugin está disponível. Arquivos principais: `products/gastro-oceanica/app/apps/api/src/main.ts`, `src/gastro-ai-policy.ts`, `src/gastro-ai-policy.spec.ts` e `products/gastro-oceanica/app/apps/web/components/board-tools.tsx`. Regras clínicas, dados, migrations e fluxos de negócio não foram modificados. As arestas de importação internas ainda aparecem no preflight; elas são dependências de compilação e, isoladamente, não demonstram exposição da capability. Bootstrap efetivo e enablement no banco permanecem não verificados.
- Spider Forge/Rumo agora compartilham identificador, nome, versão, capacidades e permissões. A diferença de escopo é intencional e preservada: Forge pesquisa projetos publicamente no escopo workspace; Rumo mantém a sessão OLX vinculada à conta. A spec de Forge verifica o contrato workspace e a de Rumo verifica o parent account-scoped sem rotas próprias, com o OLX como subplugin dono das rotas/sessão. Arquivos: `forge/app/apps/api/src/plugins/external-project-spider/spider.spec.ts`, `products/rumo/app/apps/api/src/plugins/external-project-spider/definition.ts` e specs Marketplace correspondentes.
- `scripts/verify-plugin-compatibility.mjs` teve os conjuntos esperados de composição ajustados aos plugins realmente declarados: Rumo e Gastro deixaram de ser reportados como divergências de composição. A execução ainda falha por projeções compartilhadas, versionamento/locks e conteúdo divergente no registry de execução de Rumo. Portanto, a matriz de composição está reconciliada estaticamente, mas o verificador global não está verde.

**Validação executada nesta continuação**

- Gastro API: suite integral **462 aprovados, 0 falhas, 6 ignorados** (468 testes); TSC e ESLint integral API aprovados. ESLint direcionado da Web aprovado. TSC Web bloqueado por tipos Next gerados que ainda referenciam a rota removida de Collections; os artefatos gerados não foram apagados.
- Spider: Forge **6/6** e composição Rumo **4/4**. TSC e ESLint direcionados de Forge e Rumo passaram.
- Tooling `node --test tools/orbit/verify.test.mjs`: **4/4**. A primeira tentativa isolada no sandbox foi bloqueada por criação de subprocesso/stream (`EPERM`); a repetição aprovada fora do sandbox passou.
- `git diff --check`: aprovado.
- `shared check` permaneceu read-only e falhou: **26 projeções**, **20 drifts locais**, **8 avisos de versão** e **4 locks stale**. Preflight Gastro segue `BLOCK`: bump Core/UI, três specs de Cofre com mudança local independente, duas projeções de settings ausentes, lock stale; declarações de plugins passam. Reporta também `git-unavailable`, imports internos de IA como `WARN`, estado vivo de plugins como `NOT_VERIFIED` e **179 paths runtime-owned** não classificados. O comando de auditoria de compatibilidade global continua com exit 1 pelos blockers compartilhados e pelo registry Rumo.

**Lacunas e justificativas restantes**

1. Core/UI e as projeções não foram sincronizados: as cópias/runtime têm alterações locais independentes e arquivos não mapeados; `docs/acceleration/README.md` exige reconciliar cada drift na fonte/ownership e validar antes do `shared sync --write`. Não é seguro atualizar versão ou lock isoladamente.
2. Três specs de Cofre divergentes são idênticas entre os quatro runtimes, mas diferem da fonte canônica: removem expectativa obsoleta de categorias/cartões e afirmam o contrato atual do Cofre base (credenciais, sem card). A uniformidade confirma consistência runtime, não autoridade canônica; promover isso exige revisão na fonte Core, bump versionado e projeção coordenada. Nenhum dos arquivos foi sobrescrito.
3. O registry de execução de Rumo ainda diverge entre runtimes, e 179 paths runtime-owned aguardam classificação de ownership. A contagem inclui diferenças de produto/migration e não autoriza cópia entre ambientes.
4. Banco operacional, estado persistido dos plugins, Nest bootstrap e providers não foram consultados. Não foi necessário usar credencial ROOT ou sudo, iniciar serviços ou tocar dados operacionais para as correções de código e documentação desta rodada.
5. O TSC Web Gastro depende de tipos gerados desatualizados para a rota removida de Collections. Regerar ou limpar build artifacts sem necessidade poderia tocar estado de build; por isso a validação Web ficou limitada ao ESLint focal do arquivo alterado.

**Conclusão atualizada:** as lacunas de composição declarativa Gastro e contrato de metadados Spider foram corrigidas com testes; a policy de IA Gastro está aplicada no código, mas falta verificar bootstrap/estado persistido em ambiente operacional. As conciliações de fonte compartilhada, locks/versionamento, ownership de arquivos repetidos e estado dos bancos/providers seguem justificadamente pendentes. Goal permanece **parcial**, sem inspeção visual, deploy ou alteração operacional.

Estado Git observado ao fechar esta rodada: branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, **531 paths** modificados, removidos ou não rastreados no working tree. Este volume inclui trabalho anterior e corrente; não foi atribuído integralmente ao Goal, nem houve stage/commit ou descarte de alterações.

### Revalidação consolidada — 2026-12-17

Este registro substitui os snapshots anteriores desta mesma data nos itens versionados, no resultado do verificador e na contagem de diferenças runtime-owned. O código continua no branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`. A baseline Git é esse commit; a árvore de trabalho contém alterações e remoções não commitadas provenientes de trabalho anterior e desta conciliação, portanto não é idêntica à baseline. Nenhuma alteração preexistente foi descartada, staged ou atribuída em bloco a este Goal.

**Conciliações estáticas concluídas:**

- Fontes compartilhadas Core/UI foram promovidas e projetadas por release versionada para os quatro runtimes: `@orbit/core-source` **1.19.19**, `@orbit/ui-source` **1.4.136**. A lógica comum de navegação de plugins, política de provider Codex e mascaramento de conteúdo sensível, dependência de Cards do plugin Software Development, cobertura do schema de facetas Workspace e contrato básico do Cofre estão agora na fonte canônica e nas projeções. A extensão específica do renderizador de cartões Rumo foi separada do slot compartilhado; o slot comum recebe contribuições por extensão. A limpeza de tráfego de prompts do Workspace passou para UI comum.
- `node tools/orbit/cli.mjs shared check`: **ok**, `written:false`, zero updates, locks ou diagnostics. O check também lista os pacotes Cards 1.0.39 e Prompts 1.0.10, sem drift.
- O preflight exclui artefatos gerados `.next-*` e `next-env.d.ts` do inventário de código runtime-owned. As diferenças observadas diminuíram de 179 para **58 paths** após alinhar a ação `complete` do plugin AI. O preflight continua `NOT_VERIFIED`: PASS 8, WARN 5, NOT_VERIFIED 5, BLOCK 0. Os 58 paths são apresentados como diferenças ainda sem aprovação semântica; não foram copiados automaticamente.
- `node scripts/verify-plugin-compatibility.mjs`: passou — contratos declarativos alinhados nos quatro runtimes e verificações funcionais de produto executadas nos quatro.
- Tooling Orbit executado fora do sandbox para permitir subprocessos locais: **39/39** testes aprovados (`preflight`, `shared`, `verify`). A primeira execução isolada no sandbox foi impedida por `EPERM` ao abrir streams/subprocessos; não é falha dos testes.
- TSC API dos quatro runtimes, lint focado dos arquivos Web/API tocados e typecheck Web dos arquivos alterados passaram conforme as execuções registradas nesta rodada. TSC Web integral continua impedido por arquivos Next gerados que referenciam rota de Collections removida; Workspace e Rumo também têm erros Trello independentes. Os artefatos gerados não foram apagados. `git diff --check` passou.
- Revisão dos 59 paths anteriores encontrou uma inconsistência funcional não capturada pelo verificador de manifestos: a ação `ai.complete` de Rumo e Gastro omitia ator/projeto/cartão ao chamar o provider. Ela foi alinhada à implementação Forge; o evento de atividade passa a receber atribuição de usuário/projeto/card. A policy Gastro continua sem registrar o plugin AI, então essa correção da definição não habilita IA no produto. Nova spec contratual foi adicionada aos quatro runtimes e incluída nos scripts API. Resultado após ajuste de tipos: **4/4 specs passaram e TSC API 4/4 passou**.

**Diferenças restantes e avaliação:**

1. Permanecem 58 caminhos em escopo runtime-owned não mapeados como fontes compartilhadas. A lista vigente está no campo `unmappedSourceDifferences` do preflight reproduzível (`node tools/orbit/cli.mjs preflight --format json`); abrange migrations, autenticação/acesso, bootstrap/serviços, plugins e rotas/componentes Web, configuração e branding. A distinção entre código comum, especialização de produto e histórico de dados/migration não pode ser aprovada só por hashes. As mudanças nos caminhos de Collections, Cofre, facetas, prompts, Codex IDE, Workspace e Gastro têm contratos em teste; isso não classifica automaticamente todas as diferenças vizinhas. Não foi encontrado fundamento seguro para sobrescrever as cópias remanescentes.
2. Migrations `065_rbac_core.sql` divergem: Forge/Workspace contêm promoção de ROOT condicionada ao email; Rumo/Gastro usam bootstrap ROOT explícito por `ensureBootstrapRoot`. A função existe nos quatro runtimes. Não alteramos migration histórica nem emitimos migration compensatória, pois o estado aplicado/checksum operacional é desconhecido e uma edição retroativa pode quebrar o runner ou alterar acesso. Requer comparar ledger/checksums em bancos de runtime e definir migration forward idempotente, se necessária.
3. Defaults de `223_meta_whatsapp_assistant.sql` (Forge/Workspace desabilitam; Rumo instala/habilita; Gastro não contém migration) e `226_board_project_environment.sql` (defaults de ambiente e associação Workspace) também são específicos de produto/dados. Não foram nivelados sem política canônica nem estado persistido.
4. Imports diretos de IA ainda aparecem como arestas de compilação: Forge 9, Workspace 7, Gastro 6, Rumo 10. A contagem não prova rota sem autorização. Para Gastro, composição sem AI, policy guard, Planner sem Codex e UI condicionada foram testados; ainda falta confirmar bootstrap e enablement persistido na instância real.
5. Bancos e APIs operacionais não responderam na verificação documentada; o preflight também declara não verificados enablement de plugin, bootstrap Nest e disponibilidade de provider em cada runtime. As migrations testadas em PostgreSQL descartável não comprovam o ledger dos ambientes ativos. Não foi usada credencial ROOT nem senha de sudo, porque nenhuma ação que as exigisse tinha alvo operacional disponível e os AGENTS restringem inicialização/mutação de serviços/dados sem procedimento específico.

**Resultado:** foram fechadas as lacunas estáticas e versionadas que tinham contrato canônico e validação segura. A conciliação integral dos cinco ambientes permanece **parcial / não verificada operacionalmente**, não por falta de inspeção visual: a verificação foi deliberadamente estática. O check compartilhado verde não equivale a equivalência semântica dos 58 paths nem a consistência de banco. Não há implantação, sincronização operacional ou estado de plugin/provider declarado como validado.

**Inventário histórico de 54 caminhos runtime-owned divergentes** (snapshot read-only anterior, supersedido pelo inventário final de 52 abaixo; não aprova cópias nem assume equivalência; `migrations.ts`, `external-project-spider/web-workflow.ts`, `records.integration.spec.ts` e `login-attempts.spec.ts` saíram da lista após alinhamento verificado):

```text
apps/api/sql/migrations/065_rbac_core.sql
apps/api/sql/migrations/223_meta_whatsapp_assistant.sql
apps/api/sql/migrations/226_board_project_environment.sql
apps/api/src/access/access.spec.ts
apps/api/src/access/access.ts
apps/api/src/access/profile-simulation-context.spec.ts
apps/api/src/access/profile-simulation-context.ts
apps/api/src/branding-defaults.spec.ts
apps/api/src/branding-defaults.ts
apps/api/src/branding.ts
apps/api/src/calendar/calendar.spec.ts
apps/api/src/main.ts
apps/api/src/orbit-architecture.ts
apps/api/src/plugins/ai/prompt-sessions.ts
apps/api/src/plugins/card-types.spec.ts
apps/api/src/plugins/card-types.ts
apps/api/src/plugins/codex-ide/codex-ide.controller.ts
apps/api/src/plugins/codex-ide/codex-ide.plugin.ts
apps/api/src/plugins/codex-ide/transport.ts
apps/api/src/plugins/contract.spec.ts
apps/api/src/plugins/core-compatibility.spec.ts
apps/api/src/plugins/environment-management/environment-management.plugin.ts
apps/api/src/plugins/external-project-spider/definition.ts
apps/api/src/plugins/plugin-settings.ts
apps/api/src/plugins/records/records.spec.ts
apps/api/src/plugins/webhooks.spec.ts
apps/api/src/prompt-question.spec.ts
apps/api/src/seed.ts
apps/web/app/access/page.tsx
apps/web/app/auth/[mode]/page.tsx
apps/web/app/auth/social/callback/page.tsx
apps/web/app/board/[id]/page.tsx
apps/web/app/boards/page.tsx
apps/web/app/calendar/page.tsx
apps/web/app/globals.css
apps/web/app/layout.tsx
apps/web/app/page.tsx
apps/web/app/plugins/page.tsx
apps/web/app/profile/page.tsx
apps/web/components/auth-screen.tsx
apps/web/components/board-list.tsx
apps/web/components/board-tools.tsx
apps/web/components/branding.tsx
apps/web/components/calendar-integrations.tsx
apps/web/components/card-dialog.tsx
apps/web/components/orbit-shell-ui.tsx
apps/web/components/ui.tsx
apps/web/lib/api.ts
apps/web/next.config.ts
apps/web/plugins/codex-ide/ActivityFeed.tsx
apps/web/plugins/codex-ide/sidebar.css
apps/web/plugins/codex-ide/Sidebar.tsx
apps/web/plugins/records/ExtensionPage.tsx
apps/web/plugins/workspaces/WorkspacesPage.tsx
```

### Continuação da conciliação — atribuição AI, gate Core e linhagem — 2026-12-17

**Correção funcional adicional:** a action `ai.complete` de Rumo/Gastro chamava o provider sem contexto de ator/projeto/card, ao contrário do Forge. Isso impedia atribuição do evento de atividade. As definições Rumo e Gastro foram alinhadas à implementação Forge; specs iguais foram incluídas e anexadas aos scripts de teste nos quatro runtimes. O teste verifica os argumentos reais entregues ao provider. Resultado: **4/4 aprovados**; TSC de produção/API nos quatro runtimes também passou. A composição Gastro continua sem instalar/registrar `ai`; esta mudança no arquivo inativo não habilita a funcionalidade clínica. Preflight passou de 59 para **58** diferenças (`PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0`).

**Scaffold e prova Core:** o manifesto `packages/orbit-core/scaffold/product-manifest.json` tinha somente versões desatualizadas (`core 1.19.11`, `ui 1.4.134`); a inventory dos 14 arquivos físicos e os hashes dos módulos Core já eram válidos. Atualizei esses campos para Core 1.19.19/UI 1.4.136, preservando `status: candidate` e os hashes. O primeiro gate chegou à última etapa e falhou porque o executor tentava chamar `npm`, inexistente no ambiente. Ajustei o plano do gate para chamar diretamente os binários ESLint e TSC locais do runtime alvo (parametrizado para os produtos; Gastro é o alvo atual), com comando e working directory explícitos; adicionei lint como etapa antes da compilação. Não inicia serviço, não acessa DB e não invoca provider. O gate oficial `node tools/orbit/cli.mjs core verify --run` passou depois disso: compatibility e shared projection passaram; contrato de host/scaffold **9/9**; Core tests **413 total, 409 aprovados, 4 skips**; ESLint API Gastro passou; compilação TypeScript API Gastro passou. O recibo atual `.orbit/validations/core-latest.json` foi produzido pelo gate e aponta para a versão Core 1.19.19. O scaffold segue `candidate` por design: há aprovação vigente, sem renomear o candidato para release.

**Auditoria de linhagem com a base correta:** Rumo e Gastro declaram `basedOn: prod`; reexecutei `reconcile product` contra `prod`, somente leitura. Rumo reporta 14 conflitos, 629 alinhados, 69 paths na categoria `migration-review` e nenhum safe update; Gastro reporta 14 conflitos, 615 alinhados, 65 paths nessa categoria e nenhum safe update. Esses totais são classificações do diff fonte/alvo, não migrations pendentes de execução no banco. Ambos registram `sourceApp: forge/app`, `sourceCommit: 48b332820ff271d8c407b2072c6a505af0462a75`, `sourceMode: working-tree`, `sourceDirty: true`; o checkout atual está em `main`/`71ba64f82ce4b9f9f35295f04aca6b02c60906a5`. Portanto a linhagem histórica do produto não pode ser reproduzida apenas pelo commit gravado: ela depende de uma árvore Forge suja e de snapshot de reconciliação. Não registrei divergências intencionais nem apliquei atualização automática; isso exige atribuição de fonte por caminho, não uma aceitação global. A tentativa de auditar Workspace `prod` como produto gerado é inválida: o CLI exige `product.profile.json` e lineage manifest, ausentes porque `prod` é runtime Workspace, não produto gerado. Shared check/preflight cobrem esse runtime separadamente.

**Triagem sem cópia automática dos 58 paths:** há ownership de produto evidente em identidade visual/branding, composição de plugins e seed, Codex IDE presente em Forge/Workspace, integração Trello da UI Rumo, telas clínicas Gastro, gestão de ambientes Workspace/Forge e distinção Spider (pesquisa pública workspace no Forge; conta/sessão OLX no Rumo). Nesses casos igualdade byte a byte não é critério de correção. Permanecem para revisão de contrato e autorização, principalmente `access.ts`/simulação, `card-types.ts`, diferenças de prompt sessions, rotas/componentes compartilhados de board/card, plugin-settings e migrations/ledgers. Os 58 paths exatos continuam no inventário anterior; o preflight atual é reproduzível e sinaliza explicitamente que hash diferente não aprova cópia.

**Estado operacional rechecado:** PostgreSQL 5432/5435/5436 sem resposta; HTTP `/health` nos ports 4000/4001/4011/4012 retornou `000`. Assim continuam sem evidência: ledger/checksum operacional de migrations, plugin enablement persistido, bootstrap Nest e disponibilidade real de providers. Não usei senha ROOT nem sudo; serviços não foram iniciados.

### Revisão final de rotas Spider e contrato de segredo — 2026-12-17

**Diferença intencional confirmada:** a rota `/spider-operations` no Forge é somente máquina-a-máquina: o `AccessGuard` exige `ORBIT_SPIDER_WORKSPACE_API_TOKEN`, compara o bearer em tempo constante e restringe métodos. A rota de mesmo prefixo no Workspace é um proxy de usuário: exige `orbitActor`, aplica `environments.read/manage` na rota do plugin e reautoriza no serviço antes de encaminhar ao Forge. Não se deve aplicar ao Workspace o token de serviço como autenticação de usuário. O controller e o serviço proxy mantêm validação de IDs/ações e encaminham somente operações Spider. Evidências: `forge/app/apps/api/src/access/access.ts`, `forge/app/apps/api/src/plugins/external-project-spider/operations.controller.ts`, `workspace/app/apps/api/src/plugins/environment-management/environment-management.plugin.ts`, `workspace/app/apps/api/src/plugins/environment-management/environment-management.ts` e `workspace/app/apps/api/src/plugins/environment-management/runtime/spider-operations.ts`.

**Inconsistência corrigida no catálogo:** a configuração do plugin `environment-management` do Forge anunciava `ORBIT_SPIDER_FORGE_API_TOKEN`, credencial de saída do Workspace, em vez da variável de entrada validada no Forge. Atualizei a chave e o rótulo para `ORBIT_SPIDER_WORKSPACE_API_TOKEN` e acrescentei assertion ao spec do manifesto do plugin. Nenhum segredo ou valor operacional foi lido ou alterado.

**Validação dessa alteração:** o teste focal não foi executado. `tsx` não está disponível no runtime da API Forge; `pnpm exec tsx` tentou obter dependências do npm, mas a rede/DNS está indisponível. A busca estática confirma que o Forge usa o mesmo nome no guard, spec da rota e manifesto atualizado; isso não substitui execução do teste nem TSC.

**Fechamento do trabalho seguro nesta sessão:** os contratos declarativos e Core validados continuam verdes conforme registros acima, mas a conciliação semântica completa não está fechada. Permanecem 58 paths runtime-owned sem classificação; Rumo/Gastro têm 14 conflitos de linhagem cada, com fonte `working-tree`/dirty e sem atualização segura; migrations 065/223/226 dependem do ledger operacional, e APIs/bancos estavam indisponíveis. Não usei credenciais ROOT/sudo, não iniciei serviços, não alterei bancos nem fiz inspeção visual. Aceitar diferenças em massa ou declarar ambientes sincronizados não seria sustentado pelas evidências.

**Revalidação após o ajuste:** `node scripts/verify-plugin-compatibility.mjs` passou para os quatro runtimes; `node tools/orbit/cli.mjs shared check` passou sem escrita, updates, locks ou diagnostics; `git diff --check` passou. Esses checks não executam o spec adicionado, cuja execução segue impedida por dependências ausentes/rede indisponível.

**Conciliação adicional de configuração Forge → Workspace:** removi do catálogo `environment-management` do Forge as chaves `ORBIT_ENVIRONMENT_CATALOG`, `ORBIT_ENVIRONMENT_STATE_DIR` e `ORBIT_SPIDER_FORGE_API_URL`: buscas em todo `forge/` mostraram que nenhuma é consumida ali, enquanto o código cliente reside no Workspace. Fortaleci o spec para exigir que o catálogo Forge declare exatamente a variável inbound `ORBIT_SPIDER_WORKSPACE_API_TOKEN`. O exemplo `.env` Forge já usa essa variável e documenta que seu valor deve corresponder ao outbound configurado no Workspace (`ORBIT_SPIDER_FORGE_API_TOKEN`).

Verificação após a remoção: compatibilidade dos quatro runtimes passou; `shared check` read-only passou sem updates, locks ou diagnostics; assertion estática comparou os três consumidores/configurações; `git diff --check` passou. O spec executável continua sem validação pelo bloqueio de dependências/rede descrito acima.

**Rechecagem operacional da continuação:** APIs locais 4000/4001/4011/4012 e PostgreSQL 5432/5435/5436 continuam indisponíveis; nenhum serviço foi iniciado. O preflight atual manteve 58 paths divergentes e `NOT_VERIFIED` (8 PASS, 4 WARN, 6 NOT_VERIFIED, 0 BLOCK); a execução sandbox não conseguiu consultar Git via subprocesso (`git-unavailable`), embora a working tree seja acessível pelas chamadas Git diretas. Isso reduz a confiabilidade desse snapshot para branch/commit, mas não altera o inventário de 58 nem converte as lacunas em aprovadas.

**Rota Spider e plugin desabilitado:** a revisão da cadeia Nest/Express confirmou que o retorno antecipado do `AccessGuard` ocorre depois do middleware Express registrado em `main.ts`. Esse middleware mapeia `/spider-operations` para `external-project-spider` e responde 409 se o plugin não estiver ativo; portanto a chamada máquina autenticada não contorna enablement. O spec existente isola o AccessGuard e consulta o registry separadamente, não sendo uma prova de integração dessa ordem. Corrigi também o comentário legado do controller que chamava Forge de produto Control. Verificação estática da ordem/mapeamento, compatibilidade dos quatro runtimes, shared check read-only e `git diff --check` passaram. Não foi possível executar o spec por dependências/rede indisponíveis.

### Correção do registro de validação e snapshot final — 2026-12-17

Este adendo substitui a afirmação anterior de que o spec Spider não podia ser executado por falta de dependências: os binários estavam em `forge/app/node_modules`, acima do diretório API. O CLI `tsx` tentou abrir IPC e recebeu `EPERM`; usando `node --import ../../node_modules/tsx/dist/loader.mjs --test`, os specs `environment-management.plugin.spec.ts` e `operations-route.spec.ts` passaram **2/2**. `tsc -p tsconfig.json --noEmit` e ESLint focal passaram. Um comando inicial de TSC citou `tsconfig.build.json`, inexistente no runtime; foi substituído pelo `tsconfig.json` do próprio package.

O gate oficial `node tools/orbit/cli.mjs core verify --run` foi reexecutado fora da restrição de subprocessos e passou integralmente após a alteração Forge: reconciliação Forge, projeções compartilhadas, contrato host/scaffold 9/9, testes Core 413 totais (409 aprovados, 4 skips), lint e compilação API Gastro; recibo Core atual status `passed`. O preflight read-only também foi repetido fora do sandbox: branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, status `NOT_VERIFIED`, PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0, 58 paths divergentes, `written:false`. As execuções sandbox que deram `git-unavailable` ficam supersedidas como limitação do sandbox, não como estado atual do Git.

APIs 4000/4001/4011/4012 e Postgres 5432/5435/5436 foram rechecados e continuam indisponíveis. O código e os contratos estáticos têm cobertura mais forte; o ledger/enablement/bootstrap operacional e as 58 divergências de ownership/semântica continuam sem prova. Nenhuma credencial foi usada, serviço iniciado ou dado operacional modificado.

Auditoria estática adicional percorreu configurações `ORBIT_*` declaradas nos plugins dos quatro runtimes e confirmou um consumidor `process.env` correspondente para todas após a limpeza de Forge. É uma verificação de alinhamento de nomes, não comprova que valores estejam provisionados nas instâncias.

### Autorização ROOT e simulação — conciliação transversal — 2026-12-17

A comparação dos guards Forge/Workspace/Rumo/Gastro confirmou que Workspace já rejeitava explicitamente a combinação de `x-orbit-act-as` com `x-orbit-profile-simulation`, antes de assumir qualquer identidade delegada ou ativar perfil. Forge/Rumo/Gastro ativavam primeiro a simulação e só depois bloqueavam o `act-as`; o resultado também era negar acesso, mas com caminho/erro indireto e divergente. Padronizei nos quatro runtimes a rejeição antecipada HTTP 400 com a mesma mensagem e adicionei um teste que confirma que o pedido falha, não ativa simulação e mantém `orbitUser` como ROOT. Regras de acesso e negócio não foram ampliadas.

**Validação:** `access.spec.ts` passou em Forge **30/30**, Workspace **32/32**, Rumo **29/29** e Gastro **29/29**; specs de contexto de simulação passaram nos quatro runtimes (Forge 1/1, Workspace 1/1, Rumo 2/2, Gastro 2/2). ESLint focal e TSC API integral passaram nos quatro runtimes. O teste nutricional Rumo também passou **7/7** após tipar dois callbacks implicitamente `any` no spec preexistente que impedia o TSC.

O gate oficial Forge → Core foi reexecutado depois das mudanças e passou: reconciliação de plugins, projeções compartilhadas, host/scaffold 9/9, Core 409 aprovados/4 skips, ESLint API Gastro e compilação API Gastro. `verify-plugin-compatibility` passou para os quatro runtimes; `shared check` passou sem escrita, updates, locks ou diagnostics; `git diff --check` passou.

**Snapshot read-only atual:** `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; preflight `NOT_VERIFIED`, PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0, 58 paths divergentes e `written:false`. Serviços e bancos continuam indisponíveis. A revisão fecha a inconsistência de autorização encontrada, mas não resolve a proveniência/semântica dos 58 paths nem valida ledger/estado operacional.

### Rota pública de webhook OLX no Rumo — revisão de autorização — 2026-12-17

O bypass de sessão do AccessGuard está restrito a `POST /olx/inbound/<token>` com token de 40–60 caracteres URL-safe. A rota malformada ou outro método não passa pelo bypass. O `RumoOlxWebhookController` ainda exige plugin `rumo-olx` ativo, IP de origem na allowlist configurada, rate limit e `verifyWebhookSecret`; o segredo esperado é aleatório, persistido como digest e só vinculado a uma conexão com token OLX presente. `chat.ingest` só é chamado depois dessas validações. Evidências: `products/rumo/app/apps/api/src/access/access.ts`, `plugins/rumo-olx/api-connection.ts` e `plugins/rumo-olx/rumo-olx.controller.ts`.

Adicionei cobertura para o contrato da rota no `access.spec.ts` e para a sequência plugin → IP → rate limit → segredo → ingestão no `rumo-olx.spec.ts`. Specs Rumo passaram, TSC API Rumo e ESLint focal passaram. A validação é unitária; não houve chamada HTTP externa nem interação OLX real. A contagem atual da suite `access.spec.ts` Rumo passa a **30/30** (o adendo anterior registrava 29 antes do teste adicional).

### Atualização operacional consolidada — 2026-12-17

Este adendo supersede as afirmações anteriores de que APIs/bancos estavam indisponíveis e de que o ledger operacional não podia ser conferido. A revisão direta identificou `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; a working tree segue suja por alterações preexistentes e desta linha de trabalho. Nenhuma alteração foi descartada, staged ou commitada. Não houve inspeção visual, ciclo de vida de serviço nem uso de senha ROOT/sudo: as conexões usaram as configurações de serviço já existentes, sem imprimir credenciais.

#### Estado operacional e migrations

As APIs locais de Workspace (4000), Forge (4001), Gastro (4011) e Rumo (4012) responderam `/health` com HTTP 200 antes e depois das mudanças. Os quatro bancos configurados no PostgreSQL local, porta 5433, aceitaram transação `READ ONLY`. Os snapshots anteriores citando 5432/5435/5436 indisponíveis não descrevem este estado atual e ficam supersedidos.

Antes de qualquer migration, conferi schema parcial, checks, vínculos do Cofre e ausência de advisory migration lock concorrente. `vault_items.card_id IS NOT NULL` era zero nos quatro bancos; nenhum vínculo ou dado de Cofre foi alterado. Os dados de origem/facetas que já existiam na Workspace estavam dentro dos checks antigos. Rumo não tinha tabelas parciais das migrations de nutrição/finanças; Workspace não tinha tabelas parciais de sessões de prompt. Os arquivos SQL foram revisados e classificados como DDL/check aditivo, com a migration de Cofre sem efeito em linhas por haver zero vínculos.

Criei e verifiquei backups Orbit criptografados antes da conciliação. Os quatro artefatos de referência são:

| Runtime | Backup criptografado | SHA-256 do arquivo |
|---|---|---|
| Forge | `orbit-2026-12-17T09-27-43-145Z-8b5c81a3.backup.enc` | `b15a4e7023a30909322337f24d5d2edc5456268024b523054729cd28aa432827` |
| Workspace | `orbit-2026-12-17T09-27-43-820Z-765c3b68.backup.enc` | `83d94db4917231f1464643cefa672fb231357d637e6405daf7ca28cb3bc5a975` |
| Rumo | `orbit-2026-12-17T09-27-45-289Z-d14444cf.backup.enc` | `7608d4ecae5543975d3c96e78c28312994a801a0e9a6e2285cc2a1f4a3662513` |
| Gastro | `orbit-2026-12-17T09-27-45-983Z-6a081550.backup.enc` | `226794675ad9b77e7c9299e38f65aec98829af1f19661e30124e2735c1901f03` |

O runner oficial `migrateVersions` aplicou em transação e com advisory lock somente as migrations ausentes; não rodei `schema.sql`, seeds, upload externo ou reinício:

| Runtime | Migrations aplicadas | Ledger depois | Arquivos SQL locais | Divergências/pendências |
|---|---:|---:|---:|---:|
| Forge | 243, 244, 245 (3) | 149 | 149 | 0 |
| Workspace | 247, 262 (2) | 157 | 157 | 0 |
| Rumo | 263, 264 (2) | 162 | 162 | 0 |
| Gastro | 243, 244, 313 (3) | 155 | 155 | 0 |

A conferência posterior comparou todos os nomes e SHA-256 do ledger às migrations locais, reconhecendo apenas as transições/equivalências explícitas do código: **0 pendências, 0 checksums divergentes e 0 registros extras** nos quatro bancos. A migration 262 cria as sessões do assistente no Workspace; 263/264 criam os schemas de Nutrição e Pluggy/Finanças no Rumo; 243/244 habilitam proveniência Forge/determinística em Forge, Workspace, Rumo e Gastro; 245/247/313 separam Cofre de cartão. Os checks do banco agora aceitam `forge-reconciliation` e `deterministic` conforme as migrations nos ambientes correspondentes. Tabelas e colunas esperadas foram confirmadas.

#### Plugins persistidos e autenticação externa

A decisão anterior de remover Coleções já está refletida no código: não há definições/arquivos de plugin de Collections nos quatro produtos; permanecem apenas policies para compatibilidade de quadros legados. Contudo, `plugin_settings` ainda marcava `collections` habilitado nos quatro bancos. Atualizei em transações isoladas exclusivamente essa flag para `false` (uma linha por ambiente), preservando tabelas, cartões e outros dados. Os demais estados não foram alterados: IA Gastro continua desabilitada conforme a policy; Meta WhatsApp permanece habilitado no Rumo; `external-project-spider` permanece desabilitado no Forge conforme default explícito do runtime.

As configurações de serviço Spider do Workspace e Forge estão presentes e os valores coincidem, verificados apenas em memória sem exibição. Apesar disso, `external-project-spider` segue desabilitado no Forge conforme o default explícito; esse gate impede que o proxy do Workspace alcance o endpoint. Não alterei essa ativação nem reiniciei processos, pois credencial disponível não significa autorização para expor operações externas e as instruções dos ambientes proíbem ciclo de vida sem pedido explícito. Portanto o caminho de proxy Spider não foi validado funcionalmente.

No Rumo, as tabelas de sessão/browser e OAuth OLX existem, mas ambas não contêm conexão/sessão registrada. `OLX_CLIENT_ID`, `OLX_CLIENT_SECRET` e `RUMO_OLX_REDIRECT_URI` não estão configurados; `RUMO_OLX_WEBHOOK_ORIGIN` também falta. A rota OAuth do código retorna 503 sem os três primeiros valores. Não li cookies/tokens, não abri navegador e não contatei OLX. Login, 2FA, sessão browser, chat e webhook reais continuam bloqueados até o cadastro de credenciais da aplicação e autenticação interativa do titular.

#### Validação e lacunas remanescentes

- As quatro APIs permaneceram HTTP 200 após migrations e ajuste das flags de Collections.
- A auditoria read-only confirmou todos os ledgers, constraints esperadas e tabelas de domínio requeridas; os quatro bancos continuam sem vínculos Cofre→cartão.
- Sete specs focais de migrations/policy terminaram com exit 0: `migrations.spec.ts` e `migrate.spec.ts` em Forge, Rumo e Gastro; `migrate.spec.ts` em Workspace. `git diff --check` passou. As suites transversais, TSC/lint API, `shared check` e gate Forge→Core registrados nos adendos anteriores continuam válidos, pois o código não foi alterado nesta etapa operacional.
- O resultado operacional fecha a lacuna de ledger; não fecha a conciliação semântica do código. Continuam 58 paths runtime-owned sem classificação segura, 14 conflitos de linhagem em cada uma das projeções Rumo/Gastro (`sourceMode: working-tree`, `sourceDirty: true`), e as categorias históricas `migration-review` (69 Rumo/65 Gastro) que não representam migrations pendentes. Não fiz cópia em lote entre ambientes porque há diferenças de produto e alterações independentes na working tree.
- Continuam pendentes a ativação/teste integrado do Spider, autenticação OLX real, revisão path-by-path dos 58 arquivos e validação de fluxos autenticados de produto. Sem esses passos não é correto declarar os cinco ambientes totalmente sincronizados.

**Classificação da rodada:** conciliação operacional de schema/ledger concluída e API health validada (4/4); flags obsoletas de Collections corrigidas (4/4); goal global ainda **parcial**, com bloqueios funcionais e de proveniência descritos acima. Nenhuma regra de negócio Gastro, dados clínicos sintéticos, cartões ou conteúdo do Cofre foi modificado.

### Retriação final do preflight — 2026-12-17

A repetição atual de `node tools/orbit/cli.mjs preflight --format json` completou a coleta Git (sem o achado `git-unavailable` antigo), observou a working tree suja e retornou `NOT_VERIFIED`, exit 1, promoção não pronta: **PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0**. Os quatro runtimes passaram em `shared-integrity` e `declared-plugin-contracts`. Os WARN restantes são working tree e imports diretos de IA (arestas de compilação, não prova de falha de autorização); os NOT_VERIFIED são quatro verificações automatizadas de estado vivo do plugin e os 58 caminhos runtime-owned. A auditoria read-only desta rodada cobriu parcialmente o estado vivo: ledger/checksums e tabelas nos quatro bancos, flags de `collections`, IA Gastro, Meta WhatsApp Rumo, status Spider e presença de configuração. Não prova bootstrap completo, todos os providers nem chamadas autenticadas.

A revisão por domínio dos 58 paths confirma por que não apliquei sincronização por hash: os grupos envolvem migrations com histórias próprias (065/223/226), guards de acesso e simulação, branding/calendário/seeds, composição de `main.ts` e registry, prompts/IA e tipos de cartão, Codex IDE (executor Forge versus interface/proxy Workspace), management/Spider, registros/webhooks e páginas/componentes de quadro, autenticação, navegação e configuração Next. `AGENTS.md` determina isolamento de produto e as próprias cópias contêm composições/integrações de domínio distintas. Algumas diferenças foram corrigidas e validadas nesta linha de trabalho (ex.: conflito ROOT `act-as` + profile simulation, contratos Spider, checks de migration); isso não estabelece ownership de cada linha restante. Continuam sem aprovação semântica caminho por caminho, em vez de serem rotuladas em bloco como intencionais.

O inventário reproduzível de nomes permanece no output do preflight; o detalhamento histórico e os subgrupos revistos estão neste documento. Dos artefatos de backup há **cinco arquivos** na pasta do Forge no dia da operação: o backup de referência listado acima e um backup Forge redundante, também verificado, criado por uma tentativa auxiliar que terminou em erro de import antes de executar migration. Esse artefato foi preservado e não alterou o banco.

**Fechamento do trabalho seguro:** ledger, schema pendente, disponibilidade HTTP e flag obsoleta de Collections foram conciliados; contratos compartilhados estão íntegros. Não resta uma sincronização automática segura dos 58 paths com a working tree/ownership atuais. O restante exige resolução explícita de fonte por domínio e configuração/autenticação externa; não é coberto por credencial ROOT genérica.

### Matriz final de verificações de código — 2026-12-17

Após os ajustes de lint no workflow Spider Forge e no spec do assistente Rumo, a matriz completa das APIs passou: ESLint `src --max-warnings 0` em Forge, Workspace, Rumo e Gastro (4/4); TSC `tsconfig.json --noEmit` nos quatro (4/4). Specs diretamente afetados passaram: Spider `web-workflow.spec.ts` 5/5 e Rumo `rumo-assistant.spec.ts` 10/10. O gate oficial Forge→Core repetido depois desses ajustes terminou `verificationStatus: passed`: reconciliação de plugins e shared projection passaram, contrato host/scaffold 9/9, Core 409 aprovados/0 falhas/4 skips, lint e build da API Gastro. Bateria de tooling requerida pelo preflight passou 44/44; registry foundation 1/1; `verify-plugin-compatibility` alinhou contratos e verificações funcionais em 4/4; `shared check` `ok:true`, `written:false`, sem updates, locks ou diagnostics. A primeira chamada da bateria tooling no sandbox falhou ao criar subprocessos; a repetição autorizada fora da restrição passou integralmente. `git diff --check` passou após as edições.



### Continuação: alinhamento de contratos e snapshot atualizado — 2026-12-17

A análise focal identificou dois arquivos de comportamento transversal cuja divergência era compatível com o contrato comum e foi corrigida sem copiar composições de produto: `apps/api/src/plugins/external-project-spider/web-workflow.ts` agora usa a mesma validação determinística de seletor no Forge e Rumo (string não vazia, limite 500 caracteres e rejeição de controles ASCII); `apps/api/src/migrations.ts` agora oferece o mesmo parâmetro opcional de diretório de migrations nos quatro runtimes, mantendo descoberta ordenada e identidade pelo nome completo do arquivo. Ambos os arquivos foram removidos do conjunto reportado pelo preflight após a correção. Também removi `control.local`, resíduo do produto Control descontinuado, de `allowedDevOrigins` nos quatro `next.config.ts`; estes arquivos ainda aparecem como divergentes por manterem portas e identidade pública próprias de cada runtime.

**Validação focal:** ESLint nos arquivos de API modificados (Forge, Workspace, Rumo e Gastro) e nos quatro `next.config.ts`: 8 comandos aprovados. Oito specs existentes de workflow Spider e migrations (Forge, Workspace, Rumo e Gastro) passaram. Os checks obrigatórios do preflight passaram: tooling 44/44, registry foundation 1/1 e `verify-plugin-compatibility` alinhou os contratos e verificações funcionais nos quatro runtimes. O gate oficial `node tools/orbit/cli.mjs core verify --run` passou após estas alterações: reconciliação Forge, projeções compartilhadas sem escrita/drifts/locks/diagnostics, host/scaffold 9/9, Core 413 total (409 aprovados, 4 skips, 0 falhas), lint e compilação da API Gastro; `verificationStatus: passed`. O primeiro intento dos checks tooling no sandbox falhou ao criar subprocessos; a repetição com execução autorizada passou.

**Preflight atual:** execução autorizada read-only, coleta Git concluída, branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; `NOT_VERIFIED`, `promotionReady=false`, PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0, 56 paths divergentes. Contratos declarados e integridade compartilhada passaram nos quatro runtimes. Os cinco itens `NOT_VERIFIED` são quatro estados vivos (enablement, bootstrap e provider não examinados pelo checker estático) e as diferenças runtime-owned sem adjudicação integral por caminho. Working tree suja continua registrada.

**Triagem remanescente:** os três arquivos de migrations variam em bootstrap ROOT, instalação Meta WhatsApp e associação de ambiente por produto; não alterei histórico. Acessos/simulação, identidade/branding, composição do bootstrap, sessões de prompt, card types, Codex IDE, gestão de ambiente/Spider, registros/webhooks, seeds e UI variam em composição ou domínio e continuam requerendo decisão de ownership path-by-path. A presença de um mesmo caminho relativo não prova que seu conteúdo ou efeito deva coincidir. O inventário exato acima delimita o trabalho residual; nenhum desses 56 foi sobrescrito por cópia cega.

**Limites/bloqueios:** a conciliação operacional de banco/API está documentada no adendo anterior (health 4/4, migrations/ledgers conferidos, flag obsoleta de Collections ajustada com dados preservados). OLX continua sem credenciais OAuth/redirect e sessão real; Spider permanece desabilitado no Forge conforme configuração atual; não foi feita chamada externa. Não usei senha de ROOT/sudo porque as operações adicionais não exigiram privilégio administrativo nem havia autorização semântica para sobrescrever os 56 caminhos. O objetivo global fica parcial: não há evidência para declarar todos os produtos semanticamente sincronizados ou promover o snapshot.


### Conciliação de linhagem e contratos comuns — retomada — 2026-12-17

A skill obrigatória de desenvolvimento existe nas cópias por runtime (`forge/app/.agents/skills/orbit-development/SKILL.md`, `workspace/app/.agents/skills/orbit-development/SKILL.md`, `products/rumo/app/.agents/skills/orbit-development/SKILL.md` e `products/gastro-oceanica/app/.agents/skills/orbit-development/SKILL.md`); o caminho `.agents/...` na raiz não existe. As quatro cópias foram sincronizadas com a versão canônica Forge e agora têm SHA-256 idêntico `8db94fd3aaf8df8c690a6855083d2f706a93f0dabe066b950346b4786d70ed23`. A anotação anterior de que não havia skill disponível confundia o caminho da raiz com os caminhos de runtime e fica corrigida por esta evidência.

**Conciliações adicionais:** o teste de integração de registros agora verifica nos quatro runtimes que uma versão em estado `withdrawn` permanece imutável; as quatro cópias têm SHA-256 idêntico `b8d650f8047a0c3ecf9c2c395ced814ed0deceb212332c8b30ddbe2dd7c91ced`. A mudança não altera handlers ou regras clínicas. A página `/plugins` do Rumo foi alinhada ao Forge/Workspace quanto à ordem de duas branches condicionais mutuamente exclusivas; ESLint focal passou.

Com evidência de `AGENTS.md` e comparação do código, registrei divergências intencionais por caminho nos manifestos de linhagem: 9 arquivos do Rumo (Trello exclusivo, prompts/impacto e criação de quadros por ambiente próprios do Workspace, tipo de cartão e gestão de Grupos) e 10 da Gastro (prontuário/navegação e composição de plugins clínicos, sem IA, sem provisionamento de ambiente Workspace). As entradas armazenam hashes de source/target, razão e timestamp; não sobrescrevem os arquivos do produto. A trilha pode ser reproduzida por `node tools/orbit/cli.mjs reconcile product --runtime rumo --base prod` e o equivalente `gastro-oceanica`. Resultado atual: **0 conflitos** em ambos (Rumo: 15 divergências intencionais registradas; Gastro: 20). Nenhuma atualização automática elegível.

**Validação desta retomada:** ESLint focal e TypeScript API (`tsconfig.json --noEmit`) passaram em Forge, Workspace, Rumo e Gastro. O teste de registros integra um schema PostgreSQL temporário a partir de `DATABASE_URL`/`ORBIT_TEST_DB_ADMIN_URL`; não foi executado porque a variável pode apontar a uma instância operacional, e não foi criado banco descartável adicional nesta etapa. O comportamento permanece pendente de execução segura da integração.

**Preflight após as conciliações:** `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, `NOT_VERIFIED`, PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0; a lista runtime-owned caiu de 56 para **55** porque `records.integration.spec.ts` agora é igual nos quatro ambientes. O preflight ainda não avalia manifestos de produto nem integração semântica da UI. Não declarei sincronização total.

**Pendências de linhagem:** os dois manifestos ainda guardam 20 (Rumo) e 21 (Gastro) registros intencionais que derivaram dos hashes atuais (`intentional-divergence-drift`). Eles permanecem como histórico e precisam de nova revisão/hash, não foram apagados. Os estados `sourceDirty:true` e `sourceCommit:48b332820ff271d8c407b2072c6a505af0462a75` continuam sem reproduzir a árvore Forge atual (`71ba64f...`); as categorias `migration-review` (69/65) também permanecem como classificação histórica, não como migrations pendentes de banco. Por isso zero conflitos atuais não significa linhagem totalmente reprodutível nem valida a integração funcional.


### Fechamento de typecheck Web e conciliação de autenticação — 2026-12-17

A comparação das suítes de autenticação mostrou que Forge/Rumo/Gastro cobriam o caso MFA inválido incrementando a contagem de tentativas e confirmando a transação antes da liberação do cliente, enquanto Workspace não o testava. Sincronizei o teste e imports ao Workspace; o spec `login-attempts.spec.ts` agora tem hash idêntico nos quatro runtimes e passou 4/4. ESLint focal e TSC API Workspace passaram. Esse alinhamento removeu outro caminho do preflight.

O typecheck Web integral do Rumo apontou também que o cliente usava `ListIntegration`, `TrelloListOption`, `TrelloBoardOption` e `TrelloConnection` sem exportá-los, embora `ApiController.board` e `TrelloSyncService` já retornem esses campos. Acrescentei ao `lib/api.ts` Rumo os tipos que correspondem às respostas existentes. ESLint passou; os erros de Trello desapareceram.

As falhas restantes do typecheck Web eram artefatos gerados ignorados: cinco arquivos de rota `.next*/types` continuavam mencionando páginas Collections já removidas. Comprovada a ausência das rotas-fonte, ausência de processos Next ativos e regra de ignore, executei `next typegen` nos diretórios `.next-native-dev`/`.next` aplicáveis e removi somente os cinco arquivos `types/app/collections/page.ts` obsoletos (incluindo o caminho legado `app/rumo/collections`). TypeScript Web completo passou em Forge, Workspace, Rumo e Gastro (4/4). O typecheck de fontes sem arquivos gerados também passou 4/4 antes da regeneração. Nenhuma página, dado ou migration foi alterado por essa limpeza.

**Revalidação atual:** `shared check` passou `ok:true`, `written:false`, sem updates/locks/diagnostics; `verify-plugin-compatibility` passou nos quatro runtimes; `git diff --check` passou. Preflight read-only: `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, `NOT_VERIFIED`, PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0, 54 diferenças runtime-owned. A lista exata acima foi comparada automaticamente com o JSON do preflight e confere 54/54.

Linhagens Rumo/Gastro continuam com 0 conflitos e 0 safe updates. Rumo tem 15 divergências intencionais ativas e 19 registros drifted; Gastro tem 19 intencionais ativos e 21 drifted. Os registros drifted são históricos com hashes superados, mantidos para rastreabilidade; `sourceDirty:true`, commit-base de linhagem antigo e categorias migration-review 69/65 continuam limitando a reprodutibilidade histórica. O teste PostgreSQL de integração para o registro retirado permanece sem execução para proteger o banco operacional; o spec foi compilado e lintado.

### Corrigendum do estado consolidado — 2026-12-17

Este registro final supersede as contagens e afirmações operacionais anteriores deste documento. A lista de inventário acima foi comparada automaticamente ao JSON do preflight: **54/54 caminhos coincidem**, sem entradas faltantes ou extras. O preflight segue `NOT_VERIFIED` (PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0), `promotionReady=false`; portanto a revisão de código não constitui aprovação de promoção ou equivalência semântica integral.

Também ficam supersedidas as notas anteriores que diziam que APIs e bancos estavam indisponíveis ou que havia 14 conflitos em cada linhagem. O snapshot operacional mais recente registrou APIs HTTP 200 (Workspace 4000, Forge 4001, Gastro 4011 e Rumo 4012), PostgreSQL acessível em 5433, ledgers/checksums sem gaps nos quatro runtimes, flags obsoletas de Collections desligadas e **zero conflitos/safe updates** nas comparações atuais de linhagem Rumo/Gastro. Persistem limitações distintas: estados vivos de bootstrap/provider não foram integralmente comprovados; Rumo/Gastro partem de source snapshot dirty e commit-base antigo, com registros históricos drifted; a conexão OAuth/sessão OLX não existe e Spider continua desabilitado no Forge. Nenhuma senha ou segredo foi incluído neste relatório.

O typecheck Web completo passou nos quatro runtimes; o teste MFA focal passou 4/4; o contrato e `shared check` passaram. O teste PostgreSQL de imutabilidade do registro withdrawn não foi executado por depender de URL/admin e poder atingir banco operacional. Os 54 caminhos restantes continuam sem adjudicação de ownership semântico individual; alterações em bloco seriam inseguras. Assim, o máximo seguro desta rodada foi concluído e o goal permanece **parcial**, com limitações e evidências explicitadas acima.


### Auditoria de integração central e lifecycle Cloudflare — 2026-12-17

A revisão semântica dos gates de integração encontrou divergências que o inventário por hash não descreve. `AccessService` mantinha uma segunda lista local de plugins centrais, desatualizada em relação a `isCentralIntegrationPlugin` do Core: Planner/Trello não eram tratados de forma consistente quando ocultos; aliases de configuração Alexa/Cloudflare e a rota de webhooks por Grupo não tinham bloqueio central correspondente. Alinhei as quatro cópias de `access.ts` à função canônica e acrescentei cobertura para `/integrations/alexa/orbit`, `/plugins/alexa-orbit`, `/plugins/cloudflare-tunnel`, Google Calendar, Planner e webhooks. O `access.spec.ts` concluiu com exit 0 nos quatro runtimes e oito asserções diretas do gate passaram.

O Workspace mantinha `CloudflareTunnelPlugin` no módulo Nest. Embora o registry esconda integrações centrais no runtime `prod`, o serviço lia `plugin_settings` a cada 2 segundos sem consultar essa política e podia restaurar um processo persistido. Mantive a composição declarativa comum do plugin (remover o plugin do registry foi revertido após o verificador acusar divergência) e corrigi o serviço na fonte canônica Core: ele recebe `ORBIT_RUNTIME_ID`, não inicializa timer nem lê configuração em runtime proibido e falha com 404 em chamadas diretas. Forge/Workspace fornecem o token de runtime. A política permite Forge; bloqueia Workspace/Gastro; Rumo depende de instalação explícita, caso o serviço venha a ser montado. Nenhuma linha ou credencial de banco foi alterada. O serviço operacional não foi reiniciado nem implantado; a proteção do código passa a vigorar na próxima inicialização autorizada.

A fonte `@orbit/core-source` subiu de **1.19.19 para 1.19.20**. As projeções foram sincronizadas nos quatro runtimes e os quatro shared locks atualizados; `shared check` terminou `ok:true`, sem updates/locks/diagnostics. O manifesto do scaffold foi atualizado para a mesma versão. O gate oficial Forge → Core terminou `passed`: compatibilidade de plugins 4/4, projeção compartilhada, scaffold/host 9/9, Core 409 aprovados/4 skips/0 falhas, lint e build API Gastro. ESLint focal e TSC API completos passaram nos quatro runtimes; suíte Cloudflare isolada passou **20/20**. As baterias de tooling passaram 44/44 e registry foundation 1/1. Repetições que precisaram de subprocessos locais foram executadas fora da restrição do sandbox depois de falharem com `EPERM`.

**Preflight após o código:** branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, working tree com 698 entradas na coleta Git do preflight, status `NOT_VERIFIED`, PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0, 54 paths runtime-owned. O inventário anterior continua 54/54 contra este snapshot; o preflight permanece sem promoção. A contagem do coletor não atribui essas alterações integralmente ao goal.

**Pontos sem fechamento:** o código não foi aplicado por deploy/restart, por isso não afirmo estado operacional posterior da proteção Cloudflare; nenhum processo/túnel foi inspecionado diretamente nesta continuação. OLX continua sem credencial OAuth/sessão válida. Spider permanece desligado no Forge conforme estado documentado. Os 54 caminhos ainda exigem adjudicação semântica individual ou extração/ownership por domínio; parte deles é claramente runtime/produto (identidade de marca, composição, Codex visual somente Workspace versus gateway executor Forge, UI de domínio Gastro), enquanto migrations 065/223/226 têm histórico e checksums persistidos que não podem ser reescritos com segurança. Não houve inspeção visual, teste autenticado com credenciais pessoais, escrita em banco, reinício de serviços, deploy, stage ou commit.

### Conciliação de integrações centrais e backups — 2026-12-17

O serviço compartilhado de backup tinha um caminho de background que ainda consultava configurações/conexões e podia iniciar chamadas ao Google Drive sem respeitar a política central do runtime. Fechei o ciclo de vida e as rotas do serviço pelo contrato Core: runtimes sem permissão deixam de iniciar polling; a consulta de destino, a configuração automática, a listagem de destinos externos, o scan de anexos e uploads são bloqueados. O Workspace mantém o destino local. Os helpers de backup usados por migrações agora recebem a identidade efetiva do ambiente, evitando que um caminho fora do Nest contorne a política.

**Projeção e versão:** Core-source `1.19.22`, com manifesto, projeções e locks sincronizados nos quatro ambientes (Forge, Workspace, Rumo e Gastro). `shared check`: aprovado sem updates ou diagnostics. Nenhum registro `plugin_settings`, credencial, backup ou dado de produto foi alterado; nenhum serviço foi reiniciado ou implantado. Portanto, a proteção está no código disponível e precisa entrar no próximo ciclo de publicação para vigorar nos processos já em execução.

**Validação:** o teste focal do backup passou em cada ambiente (4/4); TypeScript API e ESLint dos arquivos afetados passaram em 4/4. `verify-plugin-compatibility.mjs` confirmou contratos e verificações funcionais em 4/4; tooling Orbit 44/44 e registry foundation 1/1. Gate oficial `node tools/orbit/cli.mjs core verify --run` passou: projeções e compatibilidade, host/scaffold 9/9, Core 415 (411 aprovados, 4 skips, 0 falhas), lint e build API Gastro. `git diff --check` passou.

**Snapshot final deste adendo:** preflight read-only em `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, working tree com 722 entradas e 54 diferenças runtime-owned; `NOT_VERIFIED`, PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0. O snapshot foi obtido depois dos testes. Ele não marca promoção pronta e não prova que os processos em execução carregam esta versão.

**Pendências globais que permanecem:** os 54 paths seguem sem adjudicação semântica individual; OAuth OLX continua sem configuração/sessão; Spider continua sem validação funcional de ponta a ponta; os registros antigos de linhagem Rumo/Gastro permanecem `sourceDirty`/drifted mesmo com 0 conflitos atuais na comparação documentada; os cinco estados `NOT_VERIFIED` do preflight e a falta de publicação desta versão também permanecem. Não usei senha ROOT ou sudo: esta rodada não exigiu operações privilegiadas e credenciais não resolvem ownership, OAuth ou implantação. O objetivo de conciliação total continua parcial.

### Complemento: projeção do link de projeto e snapshot corrente — 2026-12-17

O `ProjectRuntimeLink` tinha bytes idênticos na fonte UI canônica e nas projeções Forge, Workspace e Rumo, mas faltava no manifesto do pacote. Registrei o mapeamento em `@orbit/ui-source` limitado aos runtimes `dev`, `prod` e `rumo`, subi a versão de **1.4.138 para 1.4.140** e sincronizei os quatro locks. A auditoria do componente encontrou uma chamada síncrona de `setState` em `useEffect`, proibida pela regra React atual; substituí o estado derivado por `useSyncExternalStore` e reprojetei a correção nos três hosts. A projeção continua ausente em Gastro intencionalmente: `/boards` e `/board/[id]` redirecionam para `/`, e o contrato do produto usa registros clínicos e agenda, não quadros Orbit. Adicionar o componente sem habilitar uma jornada de quadros seria código morto.

Após alinhar `uiVersion` do manifesto do scaffold em **1.4.140**, o gate oficial Forge → Core passou: compatibilidade de plugins 4/4, shared check sem updates/diagnostics, host/scaffold **9/9**, Core **441 testes (437 pass, 4 skip, 0 falhas)** e lint/build da API Gastro. A primeira execução havia parado no manifesto com versão antiga. O lint focal do novo componente primeiro falhou nos três hosts pela regra `react-hooks/set-state-in-effect`; a correção com `useSyncExternalStore` foi sincronizada. Com o `TMPDIR` padrão, 13 testes também falharam porque o ambiente contém `/tmp/.git`, que faz raízes temporárias serem tratadas como Git não verificável; não alterei nem removi esse diretório ambiental. Os testes Bridge/coordenação passaram **10/10** com temporários em `/var/tmp/tsx-1000`, e o gate completo passou usando esse mesmo `TMPDIR` sem mudar o código de teste. ESLint focal e TSC Web passaram Forge/Workspace/Rumo (3/3 cada), e TSC Web Gastro passou (1/1). Preflight read-only final registra `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, 778 mudanças no coletor Git, **52** diferenças runtime-owned, `NOT_VERIFIED` (PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0), sem promoção pronta. Dos 54 caminhos anteriores, não aparecem mais `profile-simulation-context.ts` e `profile-simulation-context.spec.ts`, agora na projeção Core.

Auditoria de compartilhamento reconhece **504** arquivos projetados, zero cópias genéricas idênticas sem promoção, **43** caminhos ainda divergentes, 1 específico de produto e 64 ausentes em pelo menos um runtime. Os 52 caminhos runtime-owned restantes abrangem migrações com histórico/checksum operacional, identidade/composição e configurações de runtime, marca/UI de produto e integrações opcionais (Codex IDE, Spider, plugins clínicos e Meta). Os bytes diferentes foram preservados; convergência depende de adjudicação semântica por caminho.

Confirmações operacionais do snapshot read-only: health HTTP 200 nos quatro serviços; PostgreSQL acessível; ledgers Forge 149/149, Workspace 157/157, Gastro 155/155 e Rumo 162/162 com arquivos/checksums reconciliados; nenhuma escrita em banco. Nenhuma credencial foi usada e nenhum processo foi reiniciado/publicado, portanto não afirmo que os serviços carregam Core 1.19.27/UI 1.4.140. Spider permanece desabilitado no Forge e OLX sem OAuth/sessão; não houve login externo nem contorno de desafio humano. As linhagens Rumo/Gastro continuam sem conflito novo na comparação, mas têm source snapshot dirty, base antiga e drift histórico. Estes limites e o preflight `NOT_VERIFIED` impedem declarar conciliação total.

**Inventário final read-only: 52 caminhos `unmappedSourceDifferences` do preflight** (main/`71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, 778 entradas Git, PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0). Os dois caminhos que saíram são `apps/api/src/access/profile-simulation-context.ts` e `.spec.ts`, agora parte da fonte Core. Nenhum dos 52 é byte-idêntico nos quatro runtimes; alguns formam pares/grupos de três idênticos, mas isso não comprova equivalência funcional para o runtime restante.

```text
apps/api/sql/migrations/065_rbac_core.sql
apps/api/sql/migrations/223_meta_whatsapp_assistant.sql
apps/api/sql/migrations/226_board_project_environment.sql
apps/api/src/access/access.spec.ts
apps/api/src/access/access.ts
apps/api/src/branding-defaults.spec.ts
apps/api/src/branding-defaults.ts
apps/api/src/branding.ts
apps/api/src/calendar/calendar.spec.ts
apps/api/src/main.ts
apps/api/src/orbit-architecture.ts
apps/api/src/plugins/ai/prompt-sessions.ts
apps/api/src/plugins/card-types.spec.ts
apps/api/src/plugins/card-types.ts
apps/api/src/plugins/codex-ide/codex-ide.controller.ts
apps/api/src/plugins/codex-ide/codex-ide.plugin.ts
apps/api/src/plugins/codex-ide/transport.ts
apps/api/src/plugins/contract.spec.ts
apps/api/src/plugins/core-compatibility.spec.ts
apps/api/src/plugins/environment-management/environment-management.plugin.ts
apps/api/src/plugins/external-project-spider/definition.ts
apps/api/src/plugins/plugin-settings.ts
apps/api/src/plugins/records/records.spec.ts
apps/api/src/plugins/webhooks.spec.ts
apps/api/src/prompt-question.spec.ts
apps/api/src/seed.ts
apps/web/app/access/page.tsx
apps/web/app/auth/[mode]/page.tsx
apps/web/app/auth/social/callback/page.tsx
apps/web/app/board/[id]/page.tsx
apps/web/app/boards/page.tsx
apps/web/app/calendar/page.tsx
apps/web/app/globals.css
apps/web/app/layout.tsx
apps/web/app/page.tsx
apps/web/app/plugins/page.tsx
apps/web/app/profile/page.tsx
apps/web/components/auth-screen.tsx
apps/web/components/board-list.tsx
apps/web/components/board-tools.tsx
apps/web/components/branding.tsx
apps/web/components/calendar-integrations.tsx
apps/web/components/card-dialog.tsx
apps/web/components/orbit-shell-ui.tsx
apps/web/components/ui.tsx
apps/web/lib/api.ts
apps/web/next.config.ts
apps/web/plugins/codex-ide/ActivityFeed.tsx
apps/web/plugins/codex-ide/sidebar.css
apps/web/plugins/codex-ide/Sidebar.tsx
apps/web/plugins/records/ExtensionPage.tsx
apps/web/plugins/workspaces/WorkspacesPage.tsx
```

Classificação revisada para os 52: migrations `065/223/226` conservam histórico/checksum e não podem ser niveladas pelo hash; os arquivos `main.ts`, `seed.ts`, `access.ts`, settings, plugin definitions e contratos compõem os runtimes e suas políticas; Branding, auth, boards, calendários, records e Workspaces carregam interfaces/domínios diferentes; Codex IDE é composto só em Forge/Workspace; Spider tem papéis diferentes no Forge/Rumo. Specs divergentes ficam junto dos respectivos contratos até que a implementação seja extraída. A igualdade de bytes observada em alguns subconjuntos não foi tratada como aprovação automática: o escopo e as dependências devem ser registrados antes de cada projeção.

**Evidência adicional de ownership funcional:** `workspace/app/apps/api/src/plugins/card-types.ts` acrescenta fingerprint do contexto, preview e auditoria/migração semântica assistida por `callForgeCodex`; as cópias Forge/Gastro/Rumo mantêm o fluxo básico de configuração/seleção de tipo. Isso explica por que a cópia Workspace não pode ser substituída pela variante comum sem perder um objetivo de produto. O `card-types.spec.ts` passou nos quatro runtimes (**Forge 4/4, Workspace 10/10, Gastro 4/4, Rumo 4/4**). A definição do plugin Spider do Forge é `scope: workspace` e descreve rastreio público; a definição Rumo é `scope: account`, documenta a sessão OLX da conta e deixa o fluxo no subplugin OLX. No `environment-management`, o Forge recebe `ORBIT_SPIDER_WORKSPACE_API_TOKEN` (validado em AccessGuard/rota) e o Workspace declara as variáveis outbound `ORBIT_ENVIRONMENT_CATALOG`, `ORBIT_ENVIRONMENT_STATE_DIR`, `ORBIT_SPIDER_FORGE_API_URL` e `ORBIT_SPIDER_FORGE_API_TOKEN`, consumidas pelo catálogo, release-operations e spider-operations. Esses sentidos opostos de token e settings são deliberados e as cópias de definição não devem ser igualadas.

### Verificação operacional e plugins ativos — 2026-12-17

Repeti a consulta de saúde e a inspeção de banco no estado atual: os quatro endpoints `/health` responderam **HTTP 200** (Workspace 4000, Forge 4001, Gastro 4011, Rumo 4012) e PostgreSQL 5433 aceitou conexões. As consultas foram executadas com `default_transaction_read_only=on` e `BEGIN READ ONLY`; não houve escrita.

| Runtime | Linhas `schema_migrations` | Arquivos locais | Faltantes/extras | Checksum raw divergente |
|---|---:|---:|---:|---|
| Forge | 149 | 149 | 0 / 0 | 0 |
| Workspace | 157 | 157 | 0 / 0 | 226 apenas; transição antiga→atual explicitamente aceita por `acceptsAppliedMigrationChecksumReplacement` |
| Gastro | 155 | 155 | 0 / 0 | 0 |
| Rumo | 162 | 162 | 0 / 0 | 0 |

Flags read-only: `collections` desativado nos quatro; Forge também mantém `external-project-spider`, `iclinic-project-spider` e Meta WhatsApp desativados; Workspace Meta WhatsApp desativado; Gastro AI desativado; Rumo Meta WhatsApp habilitado. Vault está habilitado nos quatro. Os tokens técnicos do Spider continuam configurados dos dois lados (somente presença e mínimo de tamanho verificados): Forge inbound e Workspace outbound; a URL operacional Workspace é loopback sem userinfo/query/fragment. Não imprimi valores. Mantive o Spider público do Forge desativado: habilitá-lo mudaria a disponibilidade de rastreios externos e não é necessário para o subplugin OLX account-scoped do Rumo. Os dois serviços não foram reiniciados.

No Rumo, o banco não tem override `plugin_settings` nem `plugin_installations` para `external-project-spider`/`rumo-olx`; o registry registra ambos e, na ausência de override, os considera habilitados/instalados. Isso comprova composição/enablement de código e política, não login OLX. As tabelas `rumo_olx_api_connections`, `rumo_olx_sessions` e `rumo_olx_settings` têm zero linhas: não há token OAuth cifrado, sessão cifrada nem sync agendado por conta. Nenhum login foi tentado; CAPTCHA/2FA continua exigindo sessão humana real. Os 15 specs locais do subplugin OLX passaram (sessão, cliente, ledger, webhook, assistência e chat) sem rede externa. Spider Forge passou 13/13 specs de segurança/rota/workflow/configuração; card types passou 22/22 entre os quatro runtimes. Estes resultados não substituem autenticação nem validação OLX real.

Não houve inspeção visual, escrita de dados, stage, commit ou checkout.

### Continuação da adjudicação path-by-path — 2026-12-17

Revalidei o preflight estático e auditei separadamente os **52 caminhos**: 26 em API/migrations e 26 em Web. Nenhum caminho está mapeado para `@orbit/core-source`/`@orbit/ui-source`; os 26 de Web divergem nos quatro runtimes, e os de API têm ownership e/ou forma de composição diferente. Os grupos com decisões comprovadas incluem: migrations (`065`, `223`, `226`) com ledger/histórico próprio; `main.ts`, `seed.ts` e `orbit-architecture.ts` com runtime, identidade e composição; `access*`/settings/contratos com providers e permissões; `card-types*` com funções adicionais exclusivas do Workspace; Codex IDE só em Forge (executor) e Workspace (UI/proxy); Spider com escopo workspace no Forge e account/OLX no Rumo; e UI de auth, branding, calendar, boards, records e workspaces com composição específica. A igualdade parcial entre runtimes não prova equivalência para o quarto; não foram copiadas projeções.

Os dry-runs `reconcile product --runtime rumo --base prod` e `--runtime gastro-oceanica --base prod` foram somente leitura e ambos retornaram `safeUpdates: []`, fonte `working-tree` dirty no commit-base `48b332820ff271d8c407b2072c6a505af0462a75`. Rumo: baseline 624 arquivos, 346 atuais, 278 alterados; 19 divergências previamente intencionais agora drifted, 69 arquivos em revisão de migration, 4 em revisão de integração. Gastro: 624 arquivos, 343 atuais, 281 alterados; 21 drifted, 65 em revisão de migration, 3 em revisão de integração. Ambos mantêm arquivos exclusivos, transformações e itens apenas no alvo. Portanto não há lote gravável seguro; esses contadores são categorias diferentes do inventário global de 52 e não devem ser somados a ele. Nenhuma anotação de intenção foi criada, pois isso exige decisão semântica path-by-path.

**Correção operacional de arquitetura IA na Gastro:** `OrbitKnowledgeRetentionService` era registrado em `main.ts`; seu `OnModuleInit` executava imediatamente um `DELETE` em `orbit_knowledge_embeddings` e iniciava repetição diária, mesmo com o plugin de IA desativado. Removi esse serviço da composição e acrescentei guards em `PromptSessionsService` para não iniciar timer de 5s nem recuperar/executar filas, e em `AlexaOrbitService` para não iniciar timer quando a integração está desabilitada. A tabela e dados foram preservados; as demais regras/features clínicas não mudaram. O registry continua proibindo AI e as rotas continuam bloqueadas. Teste focal `gastro-ai-policy.spec.ts`: **5/5**, incluindo ausência de timer/consulta no prompt service e timer Alexa; ESLint focal e `tsc -p tsconfig.json --noEmit` passaram. Não executei migration nem apaguei dados.

**Revalidação local atual:** com acesso local somente de leitura, os quatro health endpoints responderam HTTP 200 e PostgreSQL 5433 aceitou conexão. A primeira tentativa em sandbox falhou por `EPERM` e não foi usada como evidência de indisponibilidade. Não foram consultadas/escritas tabelas nesta retomada; os últimos ledgers read-only registrados continuam Forge 149/149, Workspace 157/157, Gastro 155/155 e Rumo 162/162, sujeitos a nova leitura se houver mudança externa. Nenhum serviço foi iniciado/reiniciado, não houve inspeção visual, login externo, uso de senha pessoal, stage ou commit.

**Pendências justificadas após auditoria:** (1) 52 diferenças de código aguardam adjudicação de ownership por caminho; não existe fonte compartilhada inequívoca para promover em bloco. (2) dry-run de linhagem Rumo/Gastro tem zero safe updates por origem dirty e drift histórico; migrations, transformações e arquivos exclusivos requerem revisão própria. (3) OLX segue sem conexão OAuth/sessão/sync persistidos e sem autenticação CAPTCHA/2FA real. (4) snapshot de serviços agora está saudável, mas bootstrap completo e operação real de providers/integrations não foram revalidados; testes estáticos/unitários não substituem isso. (5) o banco Gastro conserva tabelas/possíveis dados legados de IA; foram preservados, e o worker de retenção foi retirado para evitar novas exclusões automáticas.

### Rastreabilidade individual dos caminhos pendentes — 2026-12-17

Os caminhos abaixo seguem divergentes no inventário por hash, mas essa contagem não equivale a 52 defeitos. A classificação registra quando a diferença foi adjudicada como ownership intencional e quando ainda requer integração/extração. Nenhum foi aceito somente por igualdade ou diferença de hash.

| Caminho(s) | Estado e motivo para não uniformizar agora |
|---|---|
| `apps/api/sql/migrations/065_rbac_core.sql`, `223_meta_whatsapp_assistant.sql`, `226_board_project_environment.sql` | **Preservar histórico.** Os bancos têm numeração e conteúdo aplicados distintos; 226 Workspace tem transição de checksum explicitamente aceita. A variante Workspace preenche também o quadro Gastro `6f858652-d753-4819-88a6-f3165dc6e8ad`, excluindo Inbox/coleção. Não editar migration aplicada nem inferir equivalência por outra numeração. |
| `apps/api/src/access/access.ts`, `access/access.spec.ts` | **Parcialmente adjudicado.** `registerRecordPermissionProvider`/`authorizeRecord` existem nos quatro hosts; Core Records chama `authorizeRecord`, portanto não é uma lacuna isolada do Workspace. As diferenças restantes de simulação ROOT, guards e política de cada produto precisam ser revisadas por fluxo antes de extrair o contrato comum. |
| `apps/api/src/branding-defaults.ts`, `branding-defaults.spec.ts`, `branding.ts` | **Ownership intencional.** Cada host injeta marca/defaults próprios; substituir defaults pode alterar conteúdo público e identidade do produto. |
| `apps/api/src/calendar/calendar.spec.ts` | **Ownership intencional; runtime pendente.** A suíte cobre fontes e integrações por composição; o catálogo não é igual entre Workspace e produtos. A integração viva não foi exercitada nesta revisão. |
| `apps/api/src/main.ts`, `seed.ts`, `orbit-architecture.ts` | **Ownership intencional.** Bootstrap, fixtures iniciais, runtime ID, nome e política de capacidades são específicos. A composição AI-free da Gastro foi corrigida apenas no host Gastro; o watcher compilou e recarregou automaticamente o processo após o código, sem comando manual de lifecycle. |
| `apps/api/src/plugins/ai/prompt-sessions.ts`, `apps/api/src/prompt-question.spec.ts` | **Ownership intencional com integração pendente.** Workspace retorna 503 para execução local de cartão/comentário e não inicia sua fila quando `orbitContextRuntime=prod`; isso alinha o executor Forge/Workspace ao AGENTS. Gastro bloqueia as rotas de IA. Jornada autenticada Forge→Workspace e outros flows não foi exercitada aqui. |
| `apps/api/src/plugins/card-types.ts`, `card-types.spec.ts` | **Ownership intencional.** Workspace inclui preview, fingerprint, auditoria e migração assistida pelo Forge; os outros mantêm configuração básica. A suíte passou 22/22 entre runtimes. |
| `apps/api/src/plugins/codex-ide/codex-ide.controller.ts`, `codex-ide.plugin.ts`, `transport.ts` | **Ownership intencional.** Codex IDE fica em Forge e Workspace, com divisão executor/gateway; não existe no Rumo/Gastro por governança. |
| `apps/api/src/plugins/contract.spec.ts`, `core-compatibility.spec.ts` | **Ownership por composição; integração futura.** Os testes descrevem catálogos/versões por host; igualdade exige contrato de plugins compatível, não troca de expectativas. |
| `apps/api/src/plugins/environment-management/environment-management.plugin.ts` | **Ownership intencional.** Capacidade administrativa do Workspace e configuração direcional do Spider; não é serviço genérico presente nos outros produtos. |
| `apps/api/src/plugins/external-project-spider/definition.ts` | **Ownership intencional.** Forge declara Spider `workspace` para rastreio público; Rumo declara `account` e compõe o subplugin OLX. |
| `apps/api/src/plugins/plugin-settings.ts` | **Integração pendente.** A superfície gerencia catálogo/flags de cada runtime; a comparação de todos os consumidores e payloads ainda é necessária antes de extração. |
| `apps/api/src/plugins/records/records.spec.ts` | **Ownership de domínio intencional.** Gastro tem records clínicos e autorização da origem; os demais usam records genéricos. Regras e dados clínicos foram preservados. |
| `apps/api/src/plugins/webhooks.spec.ts` | **Integração pendente.** Contratos/eventos consumidores variam por composição; o teste por hash não cobre registro e execução de cada webhook habilitado. |
| `apps/web/app/access/page.tsx`, `profile/page.tsx`, `auth/[mode]/page.tsx`, `auth/social/callback/page.tsx`, `components/auth-screen.tsx` | **Ownership de produto intencional.** Identidade, MFA, perfil, papéis e redirecionamento diferem; uniformização pode quebrar autenticação/autorização. |
| `apps/web/app/board/[id]/page.tsx`, `boards/page.tsx`, `components/board-list.tsx`, `board-tools.tsx`, `card-dialog.tsx` | **Ownership de produto intencional.** A superfície varia entre engenharia, desenvolvimento, gestão e prontuário. Gastro redireciona Boards e usa registros/agenda; Rumo e Workspace têm objetivos próprios. |
| `apps/web/app/calendar/page.tsx`, `components/calendar-integrations.tsx` | **Ownership por composição.** Fontes e integrações dependem dos plugins e do perfil de cada runtime. |
| `apps/web/app/globals.css`, `layout.tsx`, `page.tsx`, `components/orbit-shell-ui.tsx`, `components/ui.tsx`, `components/branding.tsx` | **Ownership visual de produto, sem inspeção visual.** Shell, navegação, marca, home e tokens não têm fonte compartilhada mapeada; validação visual foi expressamente omitida. |
| `apps/web/app/plugins/page.tsx` | **Ownership por catálogo.** Listagem depende de API/registry e políticas de instalação próprias por runtime. |
| `apps/web/lib/api.ts`, `next.config.ts` | **Ownership de host.** Cliente API, auth e proxy/rotas Next dependem de endpoint e caminhos locais. |
| `apps/web/plugins/codex-ide/ActivityFeed.tsx`, `sidebar.css`, `Sidebar.tsx` | **Ownership intencional.** UI Codex existe no Workspace; Forge executa sem painel. |
| `apps/web/plugins/records/ExtensionPage.tsx` | **Ownership de domínio Gastro.** A extensão clínica não pode ser substituída por tela genérica sem revisar autorização e origem dos registros. |
| `apps/web/plugins/workspaces/WorkspacesPage.tsx` | **Ownership de produto.** A navegação de Grupos/ambientes do Workspace e dos outros hosts segue conceitos operacionais distintos. |

Todos os 26 alvos Web não estão mapeados em `@orbit/ui-source`; nenhum foi movido ao pacote compartilhado por esta auditoria. A extração futura precisa declarar contratos, consumidores, runtimes de destino e testes. O inventário automatizado segue com 52 divergências estruturais, embora várias estejam agora classificadas como ownership intencional e não como correções a fazer.

**Snapshot oficial do preflight após a alteração Gastro:** `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, 778 entradas Git, 52 paths divergentes; `NOT_VERIFIED` (PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0). `shared check`: `ok:true`, zero updates/locks/diagnostics. Health 4/4 HTTP 200; PostgreSQL 5433 aceitando conexão. Este snapshot resolve a falha `EPERM` do preflight sandboxed por repetição com acesso local; não representa implantação dos processos.

**Corrigendum de rollout:** o watcher compilou `main.ts` e iniciou PID 393252 em 09:42:08; health ficou 200 e três rotas AI responderam 409. O guard da fila em `prompt-sessions.ts` foi carregado pelo PID 399585 às 09:56:43. Após o guard Alexa, `dist/alexa-orbit/alexa-orbit.service.js` atualizou às 10:00:09 e PID 401490 iniciou às 10:00:12. Health segue 200; GET sem autenticação para `/ai/models`, `/codex/queues` e `/cards/ai/merge` retornou 409. Os guards estão carregados; watcher aguardou execuções ativas e não enviei sinal/restart manual. Nenhum deployment externo foi verificado.

### Fechamento incremental de projeção canônica — 2026-12-17

A divergência local que `shared check` apontou em `products/gastro-oceanica/app/apps/api/src/alexa-orbit/alexa-orbit.service.ts` foi conciliada na fonte canônica `packages/orbit-core/src/alexa-orbit/alexa-orbit.service.ts`. A condição consulta `orbitContextRuntime` e suprime o timer periódico apenas no runtime `gastro-oceanica` quando Alexa está desabilitada; Forge, Workspace e Rumo mantêm o lifecycle anterior. A cópia Gastro foi alinhada à fonte, `@orbit/core-source` avançou de `1.19.27` para `1.19.28`, e `shared sync --write` atualizou as projeções Forge, Workspace e Rumo e os quatro locks. A projeção Gastro já coincidia após reconciliação. Em seguida `shared check` passou com zero updates e diagnostics. Nenhum outro pacote foi alterado.

**Validação desta continuação:** `shared sync` dry-run sem diagnostics e `shared check` passaram. `shared audit` não executou porque seu subprocesso Git retornou `EPERM`; não é evidência de divergência. O reteste de `gastro-ai-policy.spec.ts`, `alexa-orbit.spec.ts` e `tsc` não foi executado: `npx` não existe neste ambiente; `pnpm exec` tentou resolver dependências ausentes, mas o registry npm não resolveu DNS, então a tentativa foi interrompida sem instalar/alterar banco ou chamar serviços externos. O teste focal 5/5, ESLint e TSC citados acima correspondem à revisão imediatamente anterior, cujo comportamento Gastro foi preservado nesta promoção canônica; o reteste da revisão final fica explicitamente pendente. `shared impact` não é um comando suportado pela CLI atual (comandos disponíveis: audit, check, sync, reconcile e bump).

**Estado e alcance:** os 52 paths classificados seguem como diferenças estruturais/ownership, não foram promovidos em lote. Persistem `NOT_VERIFIED` do preflight anterior, base dirty com alterações preexistentes, linhagens Rumo/Gastro sem atualizações graváveis, teste real OLX CAPTCHA/2FA e validação ponta a ponta de integrações. Não foram consultadas credenciais pessoais/root, escritos dados, executado login, inspeção visual, stage, commit ou restart/deploy manual.

### Revalidação ampliada — 2026-12-17 13:20 UTC

Este adendo supersede, para o estado atual, o impedimento de ferramentas registrado na continuação anterior:

- **Fonte Core:** corrigida a verificação runtime para `String(orbitContextRuntime)`, evitando TS2367 no Rumo, mantendo o guard Alexa específico da Gastro. Core-source `1.19.29` foi sincronizado nos quatro hosts; `shared check` passou sem updates, locks stale ou diagnostics. O watcher compilou a API Forge e Gastro; Workspace/Rumo permanecem nos processos já ativos, sem restart manual. Neles a condição é falsa e o comportamento anterior continua idêntico.
- **Shared audit:** `ok:true`, 504 arquivos projetados, zero fontes idênticas aguardando promoção e 43 alvos com variantes divergentes. Esses 43 alvos não são a mesma métrica dos 52 paths `unmappedSourceDifferences` do preflight; a auditoria não afirma equivalência comportamental e os paths próprios permanecem preservados.
- **Preflight atual:** branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, árvore com 783 entradas Git, status `NOT_VERIFIED` (PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0), 52 diferenças. Preflight Forge (`dev`) também está `NOT_VERIFIED` (PASS 2 / WARN 2 / NOT_VERIFIED 2 / BLOCK 0; `promotionReady:false`), por árvore suja, estado vivo de plugins não confirmado e diferenças runtime-owned. A etapa Forge do gate oficial (`verify-plugin-compatibility` + `shared check`) passou separadamente, autorizando a etapa Core conforme o `AGENTS.md`.
- **Testes e compilação:** 19/19 testes Alexa passaram em cada runtime (**76/76**); política IA Gastro **5/5**; suites focais Rumo de migrations, nutrição, finanças, Pluggy e assistente **45/45** em 12 arquivos. Typecheck API passou em Forge, Workspace, Gastro e Rumo (**4/4**, configs existentes por host). O sandbox inicialmente bloqueou listeners de loopback; a repetição autorizada apenas para loopback passou. ESLint não foi repetido porque o pacote não está instalado no store local. Não houve acesso externo a Alexa, USDA, Pluggy ou OLX.
- **Saúde e bancos:** health endpoints locais HTTP 200 em Workspace 4000, Forge 4001, Gastro 4011 e Rumo 4012. Transações `READ ONLY` confirmaram ledgers alinhados com arquivos locais: Forge 149/149, Workspace 157/157, Gastro 155/155, Rumo 162/162; sem migration faltante ou extra, sem checksum divergente não aceito. Workspace possui uma transição checksum explicitamente autorizada pelo código. Rumo 263/264 estão registradas com checksums idênticos e tabelas específicas presentes; essas tabelas não existem nos outros três bancos.
- **Uso de Rumo:** banco tem zero consentimentos nutricionais, zero configurações financeiras e zero conexões Pluggy; processo sem chave USDA ou credenciais Pluggy. Os Goals 006/007 têm suas migrations conciliadas, mas a consulta USDA, integração bancária, webhook público e sessão autenticada seguem sem validação real. Dados não foram lidos nem escritos.

**Pendências atuais:** não promover os 52 paths estruturalmente distintos sem extração/contratos e owners compatíveis; manter o gate Core condicionado ao preflight Forge; obter credenciais/configuração externas de USDA/Pluggy e autenticação OLX humana antes de integração real; validar jornadas autenticadas e webhook público. A compilação/testes locais confirmam o código, não deployment externo nem ativação financeira pessoal.

### Corrigendum de baseline estável — 2026-12-17

O manifesto do scaffold Core indicava `coreVersion:1.19.27` enquanto a fonte compartilhada estava em `1.19.29`; alinhei o manifesto para `1.19.29` (`uiVersion` já era `1.4.140`). O validator oficial reporta `ok:true`, scaffold candidato com fingerprint calculado e zero blockers. O gate completo `core verify --run --no-receipt` passou: Forge plugin reconciliation, projeções compartilhadas, contrato/scaffold **9/9**, Core **441 testes (437 pass, 4 skip, 0 falhas)**, lint API Gastro e build/typecheck Gastro. A primeira tentativa sem acesso Git falhou antes dos checks por `EPERM`; a primeira suíte Core encontrou erros em fixtures Git temporárias causados por `/tmp/.git`; a repetição com `TMPDIR=/var/tmp/tsx-1000` passou. A opção `--no-receipt` preservou o recibo de validação existente.

**Baseline:** Core-source `1.19.29` (versão sem sufixo prerelease), projeções e locks consistentes nos quatro hosts, scaffold manifest alinhado, `shared check` limpo e gate oficial aprovado. O snapshot preflight continua `NOT_VERIFIED` por estado global da working tree/live plugin state/52 diferenças; isso não invalida o resultado do gate, mas não equivale a promoção ou commit. Os serviços seguem HTTP 200; migrations e checksums dos quatro bancos alinhados. Rumo 263/264 já aplicado; sem consentimentos, configuração Pluggy, conexão, chave USDA ou credenciais Pluggy. Não houve alteração de receipt, stage, commit, deployment, restart manual, login ou chamada externa.
