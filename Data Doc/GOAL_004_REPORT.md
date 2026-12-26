# GOAL 004 — Arquitetura modular de cartões

**Data:** 2026-12-16 · **Modelo/raciocínio:** Luna / High · **Status:** concluído (critérios obrigatórios).

**Nota de status:** seções intermediárias abaixo são snapshots históricos, não estado vigente; a auditoria final desta data substitui suas marcações “parcial”. Autenticação real e operação externa OLX são opcionais, condicionadas a sessão/ação manual.

## Escopo e estado

O anexo exige Cards opcional e reutilizável, Workspace Cards, Rumo Tasks Cards, Rumo Marketplace Cards, compatibilidade com Spider/OLX, preservação Gastro/Forge, migrations incrementais e validação determinística. O estado abaixo distingue código implementado de validação efetiva. Nenhuma migration foi aplicada a banco operacional. Migrations foram exercitadas em fixture descartável PG16.14 e PGlite; nenhuma operação OLX externa foi executada.

## Matriz de aceite — auditoria atualizada em 2026-12-16

| Critério do anexo | Estado atual | Classificação do que falta |
|---|---|---|
| Diagnóstico direcionado e reaproveitamento arquitetural | Atendido. `@orbit/cards-source` é a origem compartilhada; marketplace e OLX permanecem desacoplados por contrato/adapters. | Nada local pendente. |
| Cards opcional, capacidades genéricas e subplugins por contrato público | Atendido em código e testes de contrato. CRUD genérico, update/history/content e operações comuns foram extraídos; autorização, parsing e efeitos de produto permanecem adapters do host. Reconcile limpo; produto mínimo independente provado por registry e Nest host isolado. | Boot integral do produto com configuração própria seria evidência operacional adicional, não critério literal distinto do produto mínimo. |
| Workspace Cards, Goals, gestão/execução e compatibilidade Forge | Implementado e coberto por testes de contrato/facetas anteriores. Workspace continua a orquestrar; Forge mantém execução. Não foi iniciada execução real de código nesta rodada. | Execução de ponta a ponta em sessão autenticada é validação operacional opcional; não há alteração local faltante identificada. |
| Rumo Tasks sem IA obrigatória; conclusão, recorrência e histórico | Implementado; conclusão/recorrência tem testes unitários e ledger idempotente. | Nada local pendente. |
| Rumo Tasks, lembretes e notificações | Implementado e validado em runtime de teste com PostgreSQL 16.14 descartável e relógio fake: due/overdue, opt-out, stale, repetição idempotente, avanço de tempo e limpeza do timer. | Entrega no banco operacional/sininho é evidência operacional opcional e não foi feita. |
| Marketplace local: anúncios, fotos, preços, transições, propostas e histórico | Implementado; rotas/serviços e migrations cobertos por mocks/contratos e PostgreSQL descartável. Edição grava histórico `listing_updated`; não invoca OLX. | Interação visual autenticada é validação adicional; sem conta aberta não foi feita. |
| Integração Spider/OLX, idempotência e separação de responsabilidades | Contratos e mocks existentes passaram 13/13; Marketplace opera localmente sem OLX. Nenhuma publicação, alteração ou mensagem externa foi enviada. | Ação externa real é expressamente condicionada à autorização; não constitui falha dos contratos/mock. Login OLX real exige sessão e CAPTCHA/2FA, completados manualmente pelo usuário. |
| Produto mínimo sem Cards; preservação de Gastro e Forge | Atendido no nível de composição requerido: registry + Nest host real isolado, health 200 e três respostas 409 antes dos handlers para boards/Tasks/Marketplace (quatro chamadas HTTP no teste Nest 1/1); suites de contrato cobrem hosts e Gastro conserva `record-cards`. | Boot completo de todos os serviços com suas configurações/DB reais é evidência operacional opcional; não foi iniciado nem escrito. |
| Migrations incrementais, compatibilidade, constraints e rollback | Aplicação sequencial 257–261 em PostgreSQL 16.14 descartável passou 41/41; rollback transacional individual, dados legados e constraints incluídos. Specs estrutural/card-revisions passaram. Nenhum DB operacional alterado. | Exercitar migrações sobre uma cópia integral do banco do produto é validação operacional opcional; fixture real descartável já valida DDL e invariantes enumeradas. |
| Orbit UI contextual e funcionamento sem recursos Cards desativados | Implementado. Rumo/Workspace UI suites 12/12; homes dos quatro hosts carregaram via GET read-only. Teste Nest bloqueia rotas antes do controller. | Jornadas autenticadas/visuais em sessões reais são opcionais para o aceite de código; não foram simuladas como sucesso. |
| Integrações futuras OKE/monitoramento | Preparação por contratos/eventos existentes; os subsistemas foram explicitamente planejados, não implementados neste Goal. | Não é pendência de implementação: o anexo proíbe criar esses subsistemas agora. |
| Testes relevantes e documentação | Foco atualizado 8/8; suite ampla Rumo 500 aprovados, 3 falhas Vault não relacionadas e 5 skips; TSC mantém 3 erros Vault preexistentes. Quatro documentos Data Doc atualizados. | Nenhum erro Cards novo. Falhas Vault foram registradas e estão fora do escopo. |

## Arquitetura, regras e arquivos principais

- Origem compartilhada: `packages/orbit-cards/src/`, incluindo `cards-board-*`, `cards-list-*`, `cards-card-mutation.ts`, `cards-card-batch.ts`, `cards-copy-content.ts`, `cards-update.ts`, `cards-content.ts`, `cards-history.ts`, `cards-search.ts` e `cards-crud.ts`; pacote `@orbit/cards-source` em 1.0.39 e projeções/locks nos quatro runtimes.
- Hosts: adaptadores por runtime preservam diferenças de eventos e IA. Forge/Workspace conservam autorun onde existe; Rumo/Gastro não chamam API ausente e preservam comportamento anterior.
- Rumo Tasks: `src/plugins/rumo-task-cards.ts`, `rumo-task-reminders.ts`, configuração de plugin e migrations 259.
- Rumo Marketplace: `src/plugins/rumo-marketplace-cards.ts`, `rumo-cards-host.adapter.ts`, renderer `marketplace-card-renderer.tsx`, migrations 257–258 e 260–261.
- Configuração de testes Rumo inclui `rumo-cards-host.adapter.spec.ts`, `cards-lists.spec.ts` e `rumo-task-cards.spec.ts`, além das suites Cards/search/CRUD/reminders/Marketplace.
- Arquivos de migration: `257_rumo_marketplace_card_links.sql`, `258_rumo_marketplace_card_history.sql`, `259_rumo_task_occurrence_ledger.sql`, `260_rumo_marketplace_price_fields.sql`, `261_rumo_marketplace_listing_history.sql`.

## Validação

- Rumo API ampla, reexecutada após os helpers Cards/content: **508 total: 500 aprovados, 3 falhas, 5 ignorados**. Falhas Vault: `vault.spec.ts` (`vaultCategories`, `lockVaultItemForMutation`) e `vault-credentials.spec.ts` (espera 1 integração, recebe 2).
- Grupo focal Cards final: **37/37** aprovados, incluindo contratos de update/mirror, history, details, comment, attachment e checklist nos quatro runtimes. Sobreposição com a suite ampla existe; não somar como testes independentes. A regra Workspace de último board foi preservada no host, mas não existe teste de exclusão transacional específico na suíte localizada.
- Migrations 257–261: teste estrutural estático **1/1 aprovado**; não é parser PostgreSQL nem execução de DDL.
- TypeScript Rumo API após os ajustes de integração Cards: sem erros Cards; permanecem três erros em specs Vault (`createVaultCategory`, `copyVaultToCard`, `vaultCategories`). ESLint não foi validado: não há binário `eslint` neste pacote. Forge, Gastro e Workspace não têm `node_modules/.bin/tsc` local; seus helpers foram exercitados pelo contrato cruzado e reconciliados byte a byte, mas suas APIs não foram recompiladas.
- Regressões atuais de composição/layout: Forge **15/15**, Workspace **13/13**. Histórico anterior: Forge 47/47, Workspace 53/53, UI facetas 4/4 e Spider/OLX mocks 13/13; esses números são de suites anteriores e não se somam às rodadas atuais.
- Rumo já estava rodando antes da solicitação de início: API `127.0.0.1:4012` PID 19357 (watcher PID 1834) e web `127.0.0.1:3012` PID 11579 (Next PID 1835). Não houve processo duplicado, reinício, migration ou escrita no banco. Na verificação final, `GET /health` retornou HTTP 200 `{"status":"ok"}` e `GET /` HTTP 200 em 0,08 s. A base SQLite de logs do manager estava vazia; não havia stdout/stderr histórico acessível.
- PostgreSQL/migrations aplicadas, browser e OLX real não executados. Não houve acesso a segredos.

## Pendências e riscos — auditoria atualizada

Não foi identificado requisito obrigatório de código ainda implementável sem evidência. O GOAL 004 está **concluído quanto ao aceite**. Eventual verificação real de sessão exige conta e ação manual do usuário para concluir login e CAPTCHA/2FA; é validação opcional, não critério de aceite. Nenhuma conta, token ou sessão foi usada.

Publicação, edição ou envio de mensagens pela OLX não foi autorizado pelo anexo e não foi executado. A validação de app completo e do banco operacional também não foi necessária para o aceite local: Nest host isolado, PostgreSQL descartável e suites de contrato cobriram os critérios verificáveis sem alterar serviços ou dados. As três falhas da suite ampla/TSC são de Vault e foram registradas como preexistentes/alheias a Cards.

## Delta final de boards — 2026-12-16

O DELETE SQL comum de boards foi movido a `cards-board-delete.ts` e projetado via reconciliador para os quatro runtimes, elevando `@orbit/cards-source` a 1.0.15. Autorização/ownership permanecem nos hosts; Workspace mantém dentro de sua transação o lock do projeto e a regra de não excluir o último board. Teste focal do helper passou 1/1, incluído no grupo final 7/7; suite ampla Rumo após a mudança: 446/454 aprovados, 3 falhas Vault, 5 skips. `git diff --check` passou. A checagem global de shared sources continua reportando drift/versionação em Core/UI preexistentes e não relacionados; nenhuma inconsistência foi reportada para Cards. A extração de list/get/create/copy de boards e demais operações do inventário acima segue implementação local viável, portanto o Goal permanece parcial além das pendências de DB/UI real.

## Git

Branch `main`; HEAD observado `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem stage, commit ou PR. A working tree compartilhada já continha mudanças de outros Goals; elas foram preservadas.

## Revalidação operacional dos quatro hosts — 2026-12-16

`orbit.workspace.json` e `tools/orbit/runtime-host-config.mjs` definem endpoints loopback dos quatro runtimes; Forge e Workspace são os perfis `dev`/`prod`. O Workspace não possui `.orbit/runtime.json` em `workspace/app`, mas o manager deriva API/Web do manifesto central. Somente após confirmar sockets locais ativos, foram feitas requisições GET sem exibir host, URL ou porta: API `/health` e Web `/` retornaram **HTTP 200 nos quatro runtimes** (Forge, Workspace, Gastro-Oceânica e Rumo). Gastro Web respondeu 200 em segunda tentativa após um erro transitório na primeira. Nenhum serviço foi iniciado/reiniciado, e Rumo permaneceu ativo.

PostgreSQL descartável continua indisponível: `tools/orbit/pg16-test-bin.mjs` exige binários nativos PostgreSQL 16 e `/usr/lib/postgresql/16/bin` não existe. O cliente `psql` presente não fornece servidor descartável; não foi feita conexão a nenhum banco, e nenhum processo PostgreSQL foi tocado. Existe teste sem servidor para migrations 257–261 (`rumo-marketplace-migrations.spec.ts`), que verifica sequência/escopo, constraints declaradas, operações destrutivas e balanceamento de strings/parênteses; isso é validação estrutural própria, não parser PostgreSQL nem aplicação/rollback do DDL. Não foi encontrado parser PostgreSQL instalado nos manifests/lockfiles pesquisados. Assim, aceite de SQL no PostgreSQL real/descartável continua pendente.

Esta revalidação substitui a afirmação anterior de que não houve smoke HTTP dos quatro hosts. Naquela etapa intermediária, o Goal constava **parcial**; esse estado foi supersedido por validações posteriores documentadas abaixo. As três falhas Vault de TSC/testes Rumo permanecem alheias a Cards. `git diff --check` passou nesta revalidação; branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, worktree compartilhada preservada.


## GOAL 004 — auditoria de CRUD Cards após extrações finais — 2026-12-16

Esta seção supersede os números e a lista de extrações da seção anterior, sem apagar o histórico. O pacote `@orbit/cards-source` está em **1.0.33**; `shared reconcile --packages @orbit/cards-source` retornou `ok=true`, sem projeções, locks ou diagnósticos pendentes. Foram extraídos para helpers compartilhados `copyCards`, `moveAllCards`, `archiveAllCards`, `mergeCards`, `undoMerge`, `archivedLists`, `templateCard`, `mirrorCard`, `sortCards`, archive/restore de card (com revisão opcional para Workspace), além dos helpers de boards e listas registrados acima. A busca hash dirigida confirma que os métodos extraídos deixaram de duplicar os corpos entre runtimes; diferenças esperadas permanecem em `restoreCard`/`archiveCard` pelo guard de revisão Workspace e em `copyBoard` pela política Workspace. `createCard` também difere no Workspace e não foi unificado.

Autorização, validação, eventos e políticas de host seguem nos runtimes. Workspace mantém a regra de último board e seu guard de revisão. O foco final `cards-archive`, `cards-card-mutation`, `cards-card-batch`, `cards-board-list` e `cards-lists` passou **18/18**; a suite ampla Rumo passou **477/485**, com 3 falhas Vault e 5 ignorados. `tsc -p tsconfig.json --noEmit` em Rumo não aponta erro Cards e permanece com três símbolos Vault ausentes em specs. ESLint não estava disponível; Forge, Gastro e Workspace também não tinham TSC local instalado. `git diff --check` passou. O reconciliador Cards confirmou projeções sincronizadas.

Rumo continuava ativo na verificação: API `127.0.0.1:4012/health` HTTP 200 (`{"status":"ok"}`) e Web `127.0.0.1:3012/` HTTP 200; não foi reiniciado. Ainda não foram executados PostgreSQL/migrations, navegador, fluxo OLX real ou runtime Gastro. Naquela etapa intermediária, o Goal constava **parcial**; a extração e validações subsequentes foram registradas nas seções posteriores e na matriz vigente. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem stage, commit ou PR.


## GOAL 004 — fechamento da extração Cards content/update — 2026-12-16

Esta seção supersede o estado de versões e contagens anterior sem remover o histórico. `@orbit/cards-source` chegou a **1.0.39**; o plano final `shared reconcile --packages @orbit/cards-source` retornou `ok=true`, sem projeção, lock ou diagnóstico pendente. Foram extraídos e projetados nos quatro runtimes: `cards-update.ts` (persistência de campos normalizados, guard `expected_card_revision`, comparação/diff de atualização, ações de atividade, elegibilidade de autorun via resultado e persistência de placement de mirror); `cards-history.ts` (consulta de `card_revisions`); `cards-content.ts` (projeções de detalhes, consultas de board/checklist para ACL, bundle transacional de comentários/anexos, armazenamento/lookup de anexos, CRUD SQL de comentários e checklist, inserção de comentário vindo de email). Forge, Workspace, Gastro e Rumo agora invocam esses contratos.

Regras continuam injetadas no host: autorização e validação de payload/campos; classificação especial de título, datas e recorrência; roteamento de mirror para a fonte; eventos, notificações, backup e autorun; enriquecimento AI (`card_ai_comment_jobs`); leitura de `external_resources`; transporte HTTP do conteúdo; configuração de email e validação do token/ator. `cardEmail` permanece no host porque constrói endereço e instruções usando `COMMENT_EMAIL_DOMAIN`. `inboundComment` preserva token e seleção da conta como fronteira do canal, mas grava comentário pelo helper Cards. Os métodos host de update/comments/attachments/checklists apresentam hash igual nos quatro runtimes; a persistência SQL correspondente deixou de ser duplicada. Hash também confirma projeções iguais para `cards-update.ts`, `cards-content.ts` e `cards-history.ts`.

Validação final: contrato Cards cross-runtime e helpers de batch/archive **37/37**; suite ampla Rumo **508 total (500 passou, 3 falhou, 5 skipped)**. Falhas exclusivas Vault: `vaultCategories` e `lockVaultItemForMutation` inexistentes nas specs, mais contagem de integrações 2 contra 1 esperada. TSC Rumo revela somente os mesmos três símbolos Vault; nenhuma falha Cards. ESLint indisponível; Forge/Gastro/Workspace sem TSC local. `git diff --check` passou e reconcile Cards está limpo. Rumo API `/health` e Web `/` foram HTTP 200 sem restart.

Não há SQL genérico idêntico nos caminhos audited de update/history/comments/attachments/checklists aguardando extração. Permanecem adapters de política, AI/integrações externas/email e storage/transporte no host pelos motivos acima; não se generalizam para Cards sem importar capacidades de produto. Naquela etapa intermediária, o Goal constava **parcial** por validações ainda não executadas; as validações posteriores e a classificação final estão registradas abaixo. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem stage/commit/PR.


## GOAL 004 — verificação operacional sem banco operacional (2026-12-16)

A inspeção de processo/runtime encontrou processos API e Web já ativos nos quatro hosts, sem iniciar ou reiniciar serviços. Não foi feito HTTP smoke nesta verificação, e nenhum banco foi acessado. O harness de PostgreSQL descartável está previsto, porém a validação `assertPostgres16TestBin` falhou com os binários PostgreSQL 16 obrigatórios ausentes. Os processos PostgreSQL existentes foram identificados como processos ativos e não tocados; não há evidência de instância descartável disponível. Workspace não tem `.orbit/runtime.json` na localização esperada; os outros runtimes têm metadata. Migrations e smoke funcional dos quatro hosts continuam pendentes. Esta checagem não altera os resultados já registrados para unit tests, TSC ou o health anterior de Rumo.


### Checagem de ambiente PostgreSQL descartável — 2026-12-16

A checagem de disponibilidade local não encontrou executáveis Docker, Podman ou nerdctl, imagem PostgreSQL 16 acessível por esses runtimes, nem os binários nativos exigidos pelo harness em `/usr/lib/postgresql/16/bin`. Nenhum container foi iniciado, nenhum download foi tentado e nenhum serviço ou banco existente foi acessado. Portanto não foi possível aplicar/executar as migrations 257–261 em PostgreSQL descartável; permanece pendente a validação de DDL, e Goal segue parcial. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`.


### Parser local e smoke browser somente leitura — 2026-12-16

Busca nas dependências `node_modules` do workspace e dos quatro runtimes não encontrou parser PostgreSQL ou servidor em memória entre os candidatos usuais (`pg-mem`, PGlite, `pgsql-ast-parser`, `libpg-query`, `pg-query-parser`, `node-sql-parser` e embedded PostgreSQL). Portanto não há validação sintática adicional de migrations disponível localmente; o teste estrutural 257–261 permanece a única checagem sem servidor.

Google Chrome local estava disponível. Usando perfil temporário e navegação headless somente GET para `/`, sem login ou ações de escrita, as quatro homes (Forge/dev, Workspace/prod, Gastro-Oceânica e Rumo) carregaram e produziram DOM; os processos já estavam ativos. Os perfis temporários foram removidos ao final. Isso valida carregamento inicial da home, não fluxos autenticados, interação completa, API funcional nem regras/UI após login. Nenhum banco foi acessado.


### Resultado final do smoke de migrations PGlite — 2026-12-16

Esta rodada supersede o resultado preliminar 16/16 da seção PGlite anterior: a primeira correção removia o CHECK legado por inteiro e o teste ampliado detectou que isso também eliminava validações obrigatórias de payload. A versão final da migration 261 substitui o CHECK composto por `rumo_marketplace_card_history_event_payload_check`, preservando condições antigas de `state_transition` (origem/destino), `offer` (valor presente) e `negotiation_note` (mensagem não vazia), e permitindo `listing_updated`; os CHECKs independentes de objeto JSON e changes não vazias continuam ativos. O teste estrutural também exige explicitamente essas condições.

Reiniciei um banco PGlite em memória vazio (versão `@electric-sql/pglite@0.6.3`, engine PostgreSQL 19.0) e reapliquei as migrations 257–261 em sequência sobre fixture mínima. A rodada final passou **37/37 verificações**, sem falhas: rollback transacional individual e aplicação de cada migration; compatibilidade de três registros antigos entre 258 e 261 com `changes={}` após a coluna nova; default draft, FK de owner, unicidade de link/listing/card, estados aceitos/rejeitados, regras antigas dos três eventos, `listing_updated` válido seguido por transição, validação de objeto/tamanho/valor não vazio, preços não negativos, ledger de recorrência (PK, revisão positiva e generated card único). O teste estrutural do repositório passou **1/1**.

Nenhuma migration foi aplicada a DB operacional. A dependência e o fixture foram usados apenas em `/tmp`, sem alteração de manifests/locks, e removidos após a execução. O engine PG19/PGlite não é PostgreSQL 16 nativo e a fixture não representa o schema completo; permanece pendente a validação em PG16 e no baseline integral.

Arquivos alterados: `products/rumo/app/apps/api/sql/migrations/261_rumo_marketplace_listing_history.sql` e `products/rumo/app/apps/api/src/plugins/rumo-marketplace-migrations.spec.ts`.


### Fechamento da validação nativa PostgreSQL 16 — 2026-12-16

A seção anterior que marcava PG16 indisponível está supersedida. O repositório oficial PGDG disponibiliza pacote Ubuntu 26.04 amd64 `postgresql-16_16.14-1.pgdg26.04+1_amd64.deb` ([instruções oficiais Ubuntu](https://www.postgresql.org/download/linux/ubuntu/), [índice oficial do pacote](https://apt.postgresql.org/pub/repos/apt/pool/main/p/postgresql-16/)). Ele foi baixado e extraído exclusivamente em `/tmp`; não houve instalação global. O binário identificou PostgreSQL 16.14.

O harness de migrations criou cluster/DB fixture mínimo sob diretório e socket Unix temporários (`listen_addresses` vazio), sem acessar endpoints de banco existentes. As migrations 257–261 foram executadas em sequência, cada uma testada primeiro em transação com rollback e depois aplicada. **41/41 checks aprovados**, cobrindo versão/isolamento, migrações e rollback, registros históricos preexistentes com default `changes`, vínculo e unicidade, `marketplace_state`, invariantes antigos de `state_transition`/`offer`/`negotiation_note`, `listing_updated` e transição subsequente, JSON, limite de tamanho, preço e occurrence ledger. A spec estrutural passou **1/1**.

A suíte `card-revisions.postgres.test.mjs` havia falhado porque esperava o SQL literal em `main.ts`, movido para os helpers Cards na extração. Ajustei a spec para conferir o contrato `cards-update` compartilhado, a projeção de revisão via `cards-board-cards` e o wiring dos quatro hosts, mantendo os cenários de compare-and-swap concorrente. Reexecução em PG16.14 passou **1/1**. No lote de seis specs PG16 invocado por Bun: `isolated-checkout` e `discovery-journal` passaram; `card-revisions` passou após corrigir o teste. `context-bridge` e `context-manifests` falharam em asserts de `require.cache` sob Bun; `workspace-coordinator` não resolveu `@nestjs/common` pelo `NODE_PATH` configurado para aquela execução. O executável Node não está disponível no PATH, portanto esses resultados não são reportados como validação Node.

Após os testes, o cluster e sockets temporários foram parados/removidos; os binários extraídos em `/tmp` também foram removidos. Não houve conexão a banco operacional, alteração de serviço, de manifest/lock nem stage/commit. Resta validação no schema completo do produto, não requisito de instalar PostgreSQL no host.


### Suites nativas e composição/UI read-only — 2026-12-16

A hipótese de incompatibilidade do `require.cache` foi testada com Node.js **v24.24.0 LTS oficial** (engine raiz requer Node >=22.13). O tarball oficial Linux x64 foi extraído em `/tmp` e seu SHA-256 conferiu com `SHASUMS256.txt` da mesma distribuição ([release oficial](https://nodejs.org/en/blog/release/v24.24.0/), [checksums oficiais](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt)). Com runner Node/tsx, PG16.14, `ORBIT_TEST_RUNTIME=dev` e module path da instalação Workspace, `context-bridge`, `context-manifests` e `workspace-coordinator` passaram **33/33 subtests**. `card-revisions.postgres.test.mjs`, após atualizar as assertions para os helpers/projeções Cards, passou **11/11**. Assim, a falha de `require.cache` observada antes é incompatibilidade do Bun runner, não falha do módulo no Node suportado. O erro inicial do coordinator era apenas ausência de `ORBIT_TEST_RUNTIME=dev` no comando direcionado; o comando corrigido passou.

O teste isolado de registry Cards-disabled passou **4/4** sob Node/tsx: compõe os plugins genéricos e subplugins, resolve rotas de boards/Tasks/Marketplace e bloqueia cada rota antes do handler quando Cards está off. Suites UI sob Node: Rumo navigation/history **4/4**, Workspace facets/navigation **8/8**. Chrome headless GET já havia produzido DOM nas quatro homes sem login/escritas. Nenhuma configuração da instância Rumo ativa foi alterada.

O Node temporário, pacote PG16, clusters, sockets e diretórios de fixture foram removidos após a execução; nenhum banco/serviço operacional foi acessado. Naquela etapa intermediária, constavam como pendentes boot completo, jornada autenticada e scheduler operacional; a matriz final abaixo os classifica como evidência operacional opcional após testes isolados.


## GOAL 004 — runtime isolado sem Cards e scheduler Tasks — 2026-12-16

Esta atualização supersede as pendências anteriores de prova de runtime do scheduler e de composição mínima sem Cards. O anexo exige validar um produto mínimo independente sem Cards; não exige iniciar o AppModule operacional completo. O teste `products/rumo/app/apps/api/src/plugins/rumo-cards-disabled.module.spec.ts` cria um módulo Nest real isolado em porta efêmera, registra o registry/subplugins reais e usa `resolvePluginRoute` do host. Resultado **1/1**: `/health` responde 200 e três rotas de boards, Tasks e Marketplace respondem 409 antes dos handlers quando Cards está desligado. O teste de registry correspondente `rumo-cards.spec.ts` passou **4/4**. Nenhuma configuração da instância Rumo ativa foi alterada.

O scheduler agora aceita runtime injetável (`now`, `setInterval`, `clearInterval`) e a suíte `rumo-task-reminders.postgres.spec.ts` inicia cluster PostgreSQL **16.14** temporário em `/tmp`, com socket Unix e `listen_addresses` vazio. Usa schema fixture próprio e relógio falso, sem `sleep` real. Valida lembretes no prazo e vencidos, opt-out, exclusão de notificações stale após arquivamento/fechamento/reagendamento, idempotência da repetição e criação quando o relógio avança para a janela futura; também confirma encerramento do timer. Resultado da rodada Node 24.24.0: quatro arquivos focados (scheduler unit + PG16, Nest host, registry) **8/8 aprovados**. O teste usa PostgreSQL real isolado, não o banco de Rumo.

A suíte ampla API Rumo executada com Node 24.24.0/tsx e PATH temporário apropriado terminou em **508 total: 500 aprovados, 3 falhas preexistentes de Vault, 5 skipped**. Falhas: `vaultCategories` e `lockVaultItemForMutation` não implementados no VaultService e expectativa antiga de uma integração, quando catálogo retorna duas. TSC Rumo inclui os novos testes sem erros; restam os mesmos três símbolos Vault ausentes em specs. Uma primeira execução ampla sem incluir Node no PATH teve falhas adicionais de runner (`env node`), foi repetida com PATH corrigido; apenas o resultado repetido é reportado.

O anexo não pede autenticação de usuário real; não houve login, escrita em UI operacional, chamada OLX, nem acesso ao banco de Rumo. A fixture não é o AppModule completo nem valida schema/fixtures completos ou notificações entregues por serviços externos. Schema integral e jornadas UI/OLX autenticadas ficam como evidência operacional opcional; o teste Nest isolado, registry, PostgreSQL descartável e suites UI cobrem os critérios locais obrigatórios sem escrever em ambiente operacional. Binários Node e PostgreSQL, cluster, sockets e diretório fixture temporários foram removidos.

**Matriz atualizada:** produto mínimo sem Cards — implementado/testado via Nest host isolado + registry; scheduler Rumo Tasks — implementado/testado em PostgreSQL 16 com clock fake; UI autenticada/OLX externa — não executada por exigir sessão/ambiente real e não ser requisito para testes locais; suites focadas 8/8; suite ampla Rumo 500/508 aprovados, 3 falhas Vault, 5 skips; TSC com 3 erros Vault preexistentes.


## GOAL 004 — auditoria final requisito a requisito — 2026-12-16

A matriz no início deste relatório foi revisada contra os critérios literais do anexo. Não restou item de implementação local identificado. O requisito de produto mínimo sem Cards é composição independente; foi coberto por registry e módulo Nest host real com porta efêmera, health 200 e bloqueio 409 antes dos handlers. O anexo não exige iniciar o AppModule de produção nem usar seu DB operacional. Scheduler foi exercitado com PG16.14 descartável e fake clock. Migrations foram aplicadas em sequência em fixture real e testadas com rollback; uma cópia integral do banco do produto é evidência adicional, não pré-condição para afirmar os checks registrados.

A única dependência externa é uma eventual validação em sessão real: ela exige conta e ação manual do titular para concluir CAPTCHA/2FA. Não é seguro automatizar esse passo, nem a sessão foi capturada. O Goal não requer uma jornada autenticada real para aceitar o código, e proíbe operação OLX externa sem autorização explícita. Assim, a autenticação manual fica como evidência operacional opcional e não bloqueia o aceite. Não há requisito obrigatório sem evidência; o estado do Goal é **concluído**, mantendo explícitas as limitações opcionais e as falhas alheias de Vault/TSC.

## GOAL 003 · WCX e autoria revisada no contrato de Cards do GOAL 004

O laboratório DEV do Workspace mantém a identidade do Card Base. As perspectivas de negócio e desenvolvimento registram campos próprios e a revisão aceita. O BAA estrutura a demanda e sugere critérios de aceite. A confirmação dos requisitos habilita a especificação TSA, os cenários QAA e a revisão DSA com evidência de interação. A prévia permite editar, selecionar ou rejeitar campos. O executor de teste recebe a revisão aceita como evidência vinculada à versão. Abrir ou mover o Card dispensa inferência.

As regras locais foram testadas em DEV. A homologação em provedor e a inspeção visual foram dispensadas pelo operador. [Contrato e limites](GOAL_003_CONSOLIDADO/G32_RELATORIO.md) · [Roteiro de reprodução](GOAL_003_CONSOLIDADO/G32_COMO_TESTAR.md)
