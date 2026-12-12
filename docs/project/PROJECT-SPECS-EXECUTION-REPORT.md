# PROJECT_SPECS — relatório de execução

### Formulário de facetas — revisão parcial

- O Workspace apresenta os campos existentes individualmente, inclusive chaves legadas e personalizadas; valores estruturados mantêm sua representação JSON por campo. Uma faceta vazia oferece título e descrição sem gravá-los até edição. A comparação inclui campos mantidos, alterados e adicionados. Conflitos ao salvar recarregam revisões quando possível e preservam o rascunho.
- `node tools/orbit/cli.mjs impact --files workspace/app/apps/web/components/card-facets.tsx,workspace/app/apps/web/components/card-facets.spec.tsx`: identificou Workspace, testes afetados, typecheck e compatibilidade.
- Em `workspace/app`, `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/web/components/card-facets.spec.ts apps/web/components/card-facets.spec.tsx`: 5 testes passaram; cobrem modelo de edição, preservação de tipos e chaves, comparação e pedidos nas duas direções.
- Em `workspace/app`, `node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/web/tsconfig.json`: passou. Em `workspace/app/apps/web`, `../../node_modules/.bin/eslint components/card-facets.tsx components/card-facets.spec.tsx --max-warnings 0`: passou. `node scripts/verify-plugin-compatibility.mjs`: passou para quatro runtimes.
- Ainda é necessária uma prova E2E no navegador que edite e salve campos e chave personalizada, gere propostas nos dois sentidos, abra o modal, aceite e rejeite explicitamente e exercite conflito 409 e nova tentativa com rascunho preservado. Os testes de modelo não comprovam essas interações. Não foi feito inventário de todos os cartões nem verificada a migração global: originais migrados permanecem na faceta de origem e a oposta pode estar pendente; propostas são rascunhos até aceitas. Matriz completa e gate Forge → Core não executados; objetivo global não concluído.

## Contrato de reconciliação pós-run — bloqueio anterior

Na tentativa anterior, a fonte `packages/orbit-core/src/orbit-architecture.ts` e a documentação descreviam elegibilidade, estado separado, ordem dos logs, replay e bloqueios. Naquela tentativa, a projeção não foi concluída: `shared audit` identificou `apps/api/src/orbit-architecture.ts` como divergente e de propriedade dos runtimes. Além dos prompts, o arquivo contém identidade própria de cada host, exceções HTTP e diferenças no contrato de criação de quadros. A fonte canônica usa identidade neutra e outra implementação de erro; projetá-la integralmente alteraria esses comportamentos. Separar o prompt compartilhado dos adaptadores exige alterações fora do escopo autorizado. O mapa, a versão e os locks permanecem inalterados; a aprovação de `shared check` não cobre esse arquivo. Naquele momento, os contratos injetados nos quatro runtimes ainda não haviam recebido esta regra; veja os marcos posteriores abaixo.

Naquela ação, `impact`, `shared audit`, `shared check` e compatibilidade de plugins passaram; o teste existente de arquitetura no Forge passou 4/4 e uma verificação direta da fonte canônica confirmou oito cláusulas pós-run. Esses testes não demonstram que os runtimes carregam a nova regra. Não foram executados API pós-run, navegador, PostgreSQL isolado ou typechecks nesta ação; não há evidência específica desses testes pós-run neste relatório que permita declará-los aprovados. Matriz completa e gate Forge → Core não foram executados nem aprovados para esta mudança. Nenhuma migração, IA de produto, serviço ou credencial foi utilizada.

## Correção pós-run — 2026-12-09

Segundo a prova funcional fornecida no cartão após a correção de lint, os watchers das APIs Forge e Workspace compilaram e recarregaram sem erro, e ambos os endpoints `/health` responderam 200. O teste do parser passou 1/1. A sessão autenticada do Workspace retornou os quatro runtimes ativos no inventário e nas opções de provisionamento, sem Adope, Safdoulas ou Suindá; `/spider-operations` informou `connection=connected`. No Forge, `/spider-operations/jobs` respondeu 200 com a credencial de serviço e 401 sem ela ou com credencial inválida. A desabilitação temporária do plugin externo resultou em 409; após sua reabilitação a rota voltou a 200, com o plugin restaurado como habilitado. Esta evidência foi informada no cartão e não foi repetida nesta execução.

O teste do catálogo usa `readFileSync` importado de `node:fs`, removendo o `require()` que bloqueava o lint. Nesta execução, lint e typecheck das APIs Forge e Workspace passaram; o teste isolado da rota Forge passou (1/1), assim como os testes direcionados de inventário e bloqueio de unidades arquivadas (2/2); a verificação estática de compatibilidade informou contratos alinhados nos quatro runtimes. O teste Forge exercita guard e registry isoladamente, sem comprovar respostas HTTP reais.

As provas com sessão e token existentes, o recarregamento das APIs e a confirmação dos watchers não foram repetidos nesta execução, que não autoriza leitura de credenciais nem contato com serviços. O teste do parser do catálogo cria arquivos temporários fora do escopo de escrita autorizado e não foi executado aqui. A matriz completa e o gate Forge → Core para as fontes atuais permanecem pendentes; a prova informada cobre apenas o fluxo operacional descrito.

## Marco concluído — gateway de inventários

Segundo a evidência informada, `ORBIT_RUNTIME_INVENTORY_SECRET` foi configurado localmente nos arquivos de ambiente protegidos dos quatro runtimes ativos, sem valor no repositório. As quatro APIs estavam ativas e seus endpoints `/health` responderam HTTP 200. A listagem autenticada no Workspace retornou inventários live sem erros: Forge **57**, Workspace **30**, Gastro Oceânica **33** e Rumo **29**.

A autenticação de serviço e as projeções foram implementadas no card `f3537a6c-f4f1-4f96-8ced-f7cc290d9ca0`, run `e5e66e21-b1fe-425d-9d75-ab7bf2bdde21`; a correção de lint/build, no card `5e6618de-4a9b-43a5-8f35-98ad76d0ba05`, run `1a2b849e-9188-4edb-b258-f66e0d43f272`; e o registro documental, no card `5598d37d-e630-4aba-bf5a-38de5f1111fa`, run `ce874046-6fcf-43a8-bec5-a276fe753d66`. Nesta etapa não foram executados matriz ampla nem gate Forge → Core. Esta atualização é apenas documental e não executou testes.

**Verificação:** 2026-12-08<br>
**Branch:** `main`<br>
**Estado do goal:** ativo; as verificações das quatro APIs e dos quatro frontends ativos passaram nesta reavaliação, a conciliação do manifesto e o gate Forge → Core passaram; as demonstrações funcionais dos marcos seguem pendentes.

## Execução atual — Gateway Workspace → Forge

A execução `36157384-14d1-40c6-8b78-70d175f889dd` terminou como `failed` em 2026-12-08 às 00:49:51 (Recife), com `Heartbeat de coordenação expirou.` e sem output final. Os testes sintéticos direcionados passaram nos quatro runtimes ativos; `shared check` e `verify-plugin-compatibility` passaram. O preflight terminou com zero BLOCK e itens `NOT_VERIFIED`, por isso a prontidão global não foi aprovada. `core verify --run` não foi iniciado e os quatro pares de lint/typecheck ficaram concorrentes, sem resultado terminal, antes de o supervisor perder a lease.

Evidência do diagnóstico: o Forge `dev-watch` detectou as alterações às 00:43:32 e aguardou o fim das execuções; compilou e reiniciou a API somente após a fila registrar a falha. Quatro processos TypeScript executaram simultaneamente nos runtimes ativos durante a execução e o heartbeat físico do coordenador expirou em seu limite de 1,5 s. Isso aponta para contenção de recursos/latência como causa provável, mas ainda precisa ser confirmado por uma repetição serial. Não houve evidência de erro de código na sincronização compartilhada.

O marcador de ownership foi preservado por arquivamento atômico em `/tmp/orbit-write-coordination-1000/recovered/57d8dc17-5453-41d2-8956-6ed5c8bcb034.json`; a evidência de recuperação associada registra run terminal, PID original encerrado, raiz física inalterada, lock exclusivo adquirido e filas sem execuções pendentes. As alterações atuais do monorepo foram preservadas sem rollback automático. O próximo ciclo deve repetir verificações sequencialmente e concluir Forge → Core com a API fora de carga concorrente.

## Conciliação dos runtimes ativos — continuação

Os pacotes `@orbit/core-source` e `@orbit/ui-source` receberam patch bumps para `1.17.162` e `1.4.106`. O plano de `shared sync`, antes e depois dos bumps, mostrou `updates: []` e somente os quatro locks ativos; a sincronização gravou esses locks sem projeções de conteúdo. `shared check` e `node scripts/verify-plugin-compatibility.mjs` passaram, com quatro runtimes.

Os testes direcionados passaram 34/34; `node --check` passou para o verificador e o teste alterado. `preflight --format json` apresentou zero BLOCK, cinco WARN e sete NOT_VERIFIED, com saída 1 e prontidão geral não verificada. `core verify --run` passou: conciliação Forge e projeções passaram antes dos testes Core; versão de API Core aprovada `1.0.1`. `git diff --check` passou. Os demais itens do goal e as demonstrações funcionais continuam pendentes.

## Tentativa anterior — bloqueada por integridade (histórico)

Os mapas `orbit.files` dos dois pacotes foram alinhados ao manifesto dos quatro runtimes ativos; a regressão também compara os mapas e verifica as reservas. Os testes direcionados passaram 34/34 e `node --check` passou para o verificador e o teste alterado. A comparação dos mapas, porém, modifica a integridade dos pacotes: `shared check` falhou com oito diagnósticos `version-not-bumped`, e `preflight --format json` retornou 12 BLOCK (esses oito e quatro `stale-lock` dos runtimes ativos). `node scripts/verify-plugin-compatibility.mjs` falhou pelos mesmos problemas de integridade/lock. `core verify --run` parou na conciliação Forge; Core não iniciou. Não foi executado lint/typecheck completo nesta tentativa.

O escopo desta execução proíbe alterar versões dos pacotes e os quatro locks de runtime, portanto não permite concluir a publicação das novas integridades nem aprovar o marco. É necessária uma mudança autorizada que inclua a atualização coordenada das versões e locks e repita Forge → Core, preservando fontes e produtos arquivados. Os demais itens do goal continuam pendentes.

Este relatório substitui o snapshot inicial do Marco 0. Distingue testes automatizados, migrações aplicadas e smoke tests de demonstrações reais; não trata a presença de páginas ou endpoints como prova de fluxo completo.

## Tentativa de retirada dos runtimes arquivados — bloqueada

Foram alterados `orbit.workspace.json`, `scripts/verify-plugin-compatibility.mjs`, `docs/acceleration/README.md` e `tools/orbit/shared.test.mjs`. O manifesto agora lista Forge, Workspace, Rumo e Gastro e não associa projeções ou reservas aos produtos arquivados. A verificação de compatibilidade seleciona os runtimes do manifesto; a comparação comum permanece estrita.

A mudança não está aprovada: `tools/orbit/shared.mjs` exige igualdade exata entre os mapas do manifesto e os metadados de `packages/orbit-core/package.json` e `packages/orbit-ui/package.json`, que conservam as associações arquivadas e estão fora do escopo autorizado. Não se alteraram os pacotes nem se relaxou a validação. A conciliação desses metadados e das versões/locks requer escopo apropriado e nova execução dos gates; as demais pendências deste relatório continuam abertas.

Resultados observados: testes direcionados `node --test tools/orbit/preflight.test.mjs tools/orbit/shared.test.mjs tools/orbit/registry-foundation.test.mjs` passaram 34/34; `node tools/orbit/cli.mjs preflight --format json` retornou BLOCK para os quatro runtimes por divergência do manifesto do pacote; `node tools/orbit/cli.mjs shared check` e `node scripts/verify-plugin-compatibility.mjs` falharam pela mesma divergência de `@orbit/core-source`. `git diff --check` passou antes desta anotação. Forge não passou; Core não foi iniciado. Lint/typecheck e validação funcional não foram executados nesta tentativa.

## Reavaliação após o recorte de escopo — 2026-12-07

O escopo vigente é Forge, Workspace, Rumo e Gastro Oceânica. Adope, Safdoulas e Suindá foram movidos integralmente para `backups/paused-products-2026-12-07/` e estão fora desta matriz. Resultados anteriores de sete runtimes, inclusive o gate Core que incluía Adope, permanecem como histórico e não aprovam o escopo atual.

- APIs: testes unitários passaram em Workspace (417, 1 ignorado), Forge (430), Rumo (406, 2 ignorados) e Gastro Oceânica (447, 2 ignorados); total de 1.700 aprovados e 5 ignorados, sem falhas.
- APIs: lint e compilação TypeScript passaram nos quatro runtimes ativos.
- Frontends: ESLint passou nos quatro runtimes ativos. `next build` não foi executado enquanto os serviços de desenvolvimento usam os diretórios `.next`.
- Serviços: quatro aplicações web responderam HTTP 200 e os endpoints `/health` das quatro APIs responderam `{"status":"ok"}`.
- Catálogo/preflight: 42 testes locais de catálogo, projeções e registry passaram. O preflight global ainda retorna BLOCK (808 achados: 404 em cada runtime arquivado Safdoulas e Suindá). `orbit.workspace.json` ainda registra esses dois runtimes e IDs arquivados em cinco projeções de arquivo (`@orbit/core-source` card-layouts; `@orbit/ui-source` error, not-found, StructuredBoardView e CardBadges). Também reserva portas da Adope (`3014`, `4014`) e do banco Suindá (`5434`). `scripts/verify-plugin-compatibility.mjs` falha ao tentar abrir `products/safdoulas/app/apps/api/src/workspaces/workspace-branding.ts`. A correção deve retirar somente essas associações/reservas obsoletas, preservando as projeções para os quatro runtimes ativos e os pacotes canônicos.
- Core: `core verify` foi apenas planejado. O gate `--run` não foi iniciado porque a etapa Forge falha no inventário de projeções; a regra exige Forge aprovado antes de começar Core.
- Coordenador Forge: a execução `8529ec69-c1d1-4649-af7d-5a0f9a14ddf6` terminou como `failed` em 2026-12-07 às 21:37:31 (Recife), após falha em comprovar a drenagem do supervisor. O processo API permanece ativo sem executor Codex filho; o marcador de quarentena continua presente. Nenhuma nova escrita de código foi iniciada.

## Revalidação da continuação — 2026-12-07

- O estado persistido do goal foi consultado e está `active`. O HEAD continua em `9b9c86ac3b6ea616b5bfec3f4696495e8f806e2c` (`NA-RC9`); não houve novo commit ou alteração de código nesta continuação.
- `node tools/orbit/cli.mjs preflight --format json` foi repetido em modo declarado somente leitura (`written=false`). Resultado: `BLOCK`, com 8 PASS, 5 WARN, 13 NOT_VERIFIED e 808 BLOCK: 404 para Safdoulas e 404 para Suindá. A leitura agregada separa 806 `missing-projection` e 2 `stale-lock` (locks dos dois produtos arquivados). Adope e Suindá também aparecem em reservas obsoletas do manifesto. Nenhum desses achados autoriza sobrescrever ou regenerar as árvores arquivadas.
- `node tools/orbit/cli.mjs shared check` também foi repetido somente para leitura (`written=false`) e falhou porque o mapa canônico ainda declara projeções físicas dentro de `products/safdoulas` e `products/suinda`, já removidas do escopo ativo. Isso impede o gate Forge → Core. A conciliação precisa corrigir associações/reservas no catálogo mantendo os pacotes fonte e as projeções dos quatro runtimes ativos.
- A inspeção dos oito marcadores mostrou um único marcador cuja raiz física corresponde ao monorepo (`dev=66306`, `ino=9181543`): `6f13e954-4bc4-4d5c-88fc-ad35c9e50fce.json`, run `8529ec69-c1d1-4649-af7d-5a0f9a14ddf6`. Os sete restantes apontam para diretórios temporários de teste em `/dev/shm` ou `/tmp` e não se sobrepõem à raiz do monorepo. Eles foram preservados.
- A identidade física da raiz ainda corresponde ao marcador. A leitura de `/proc/locks` não encontrou `flock` ativo para o inode da raiz no instante da consulta, mas o processo API Forge associado ao marcador, os serviços de desenvolvimento e processos do editor continuavam ativos. A ausência momentânea de um `flock` não prova ausência de escritores futuros nem constitui autorização para remover o marcador.
- Nova consulta PostgreSQL em transação `READ ONLY`, usando a conexão do processo Forge e sem imprimir credenciais: o run `8529ec69-c1d1-4649-af7d-5a0f9a14ddf6` permanece `failed`, stage `failed`, finalizado em `2026-12-08T00:37:31.016Z`, sem output e com erro registrado. `workspace_codex_runs`, `card_runs` e `card_ai_runs` não possuem linhas em estado `running` nessa consulta. O processo API que registrou o marcador, porém, continua vivo; as filas terminais não autorizam por si só a limpeza da quarentena.
- Não foi encontrado comando ou endpoint de recuperação manual de quarentena em `workspace-coordinator.ts`; o contrato implementado remove o marcador apenas após término comprovadamente limpo e conserva-o em estado poison. A documentação03A exige investigação do proprietário, processos/descendentes e arquivos, além de autorização específica, mas deixa a recuperação como procedimento pendente. Portanto, novas escritas do Forge continuam bloqueadas até existir um procedimento de recuperação aplicável e a janela de escrita estar comprovadamente exclusiva.
- `git diff --check` passou. Permanecem três alterações somente documentais não commitadas: `PROJECT_SPECS.MD`, `docs/project/CODEX-VSCODE-PARITY.md` e este relatório. O preflight reportou corretamente a árvore suja e não executou atualização.

## Recuperação manual da quarentena — 2026-12-08

- Após o pedido explícito para resolver a pendência, foi adquirida a trava Linux `flock` exclusiva do inode físico da raiz. Sob essa trava, foram revalidados: identidade e propriedade do único marcador sobreposto, run terminal `failed` sem output, ausência de runs `queued`/`running` nas três filas do Forge, ausência de executor/supervisor descendente, e ausência de mudanças de código no checkout. As únicas mudanças rastreadas eram os três documentos citados acima.
- O marcador original não foi apagado nem editado: foi movido atomicamente para `/tmp/orbit-write-coordination-1000/recovered/6f13e954-4bc4-4d5c-88fc-ad35c9e50fce.json`. Recibo em `.../6f13e954-4bc4-4d5c-88fc-ad35c9e50fce.recovery.json`; SHA-256 do conteúdo preservado: `36157ab4643b46da826e5454134663d5824a31c08d4dc69ddd6e49ee78cc3809`. Nenhum arquivo do projeto foi restaurado ou descartado.
- Para comprovar a retomada física, a implementação atual de `withWorkspaceWriteLease` foi chamada contra o banco DEV real, com callback read-only e IDs sintéticos. O lease da raiz foi adquirido, validado e liberado; o marcador temporário próprio da prova foi removido pelo fluxo normal. Resultado `exclusive-lease-ok`, sem alteração de arquivos de código.
- Repetição posterior do preflight continua `BLOCK` por 808 projeções/locks obsoletos dos produtos arquivados (Safdoulas e Suindá). Essa é agora a próxima barreira: a quarentena do run específico foi recuperada com evidência preservada, mas o mapa/locks de projeções precisam ser corrigidos via card autenticado no Workspace e executados no Forge. O gate Core permanece condicionado ao Forge passar.
- Checks read-only repetidos após a recuperação: ferramentas de preflight/catálogo/shared, 41/41 aprovados; registry Foundation, 1/1 aprovado. `node scripts/verify-plugin-compatibility.mjs` continua falhando em `ENOENT` para `products/safdoulas/app/apps/api/src/workspaces/workspace-branding.ts`, confirmando a mesma referência arquivada ainda registrada.
- O arquivo citado pelo contexto do IDE em `products/adope/app/.../adope-home-editor.tsx` não existe no checkout ativo; Adope permanece intacta no diretório de backup e foi mantida fora do escopo. Nenhum arquivo do produto arquivado foi criado ou alterado.

## Evidências concluídas

| Área | Evidência observada | Limite atual |
| --- | --- | --- |
| Forge → Core | `node tools/orbit/cli.mjs core verify --run` passou para `@orbit/core-source` `1.17.161`: 65 plugins no Forge, zero diagnósticos, projeções compartilhadas alinhadas, 387 testes de Core aprovados, 2 ignorados e build do API Adope aprovado. `approvedCoreApiVersion=1.0.1`. | Aprova compatibilidade da fonte e das projeções; não demonstra execução de produto, promoção ou recuperação. |
| Marco automatizado | Segundo a evidência informada, `node tools/orbit/cli.mjs check --milestone --run` apresentou `verificationStatus=passed` e `functionalReview=pending`: catálogo de 7 runtimes, 30/30 checks executados aprovados e shared sem drift ou diagnósticos. O tooling incluiu testes PostgreSQL temporários isolados; o comando não reiniciou serviços nem alterou bancos de produto. A evolução posterior da fonte compartilhada até `@orbit/core-source` `1.17.177` está registrada abaixo. | A aprovação automatizada não substitui as demonstrações funcionais listadas neste relatório; o goal permanece ativo. |
| Marco integral e browser — 2026-12-08 | Evidência informada: `check --milestone --run` passou 18/18 checks para Forge, Workspace, Gastro e Rumo; `@orbit/core-source` `1.17.173` e shared sem drift. Após estabilização do bootstrap de sessão, três execuções browser sequenciais passaram 5/5 cada (15/15). | `functionalReview=pending`; a falha intermitente anterior de autenticação não teve causa comprovada. Permanecem os demais requisitos e evidências deste relatório. |
| Execução real Workspace → Forge | Card `cfcea339-15e6-4aca-96ba-73271a01d03f`, revisão 3; run `aace6568-2a06-45ac-99eb-75ed6fc67598`; agente `forge-reconciler`/Codex; projeto Workspace `b7f09199-8f71-4735-b13c-a1fb6af8e074`; manifesto `e278cf59-23c3-4b29-9cd6-9c129d622626`; `write_scope` de 53 arquivos. | O registro identifica a execução real e seu contexto; não comprova, por si só, todas as verificações funcionais, publicação ou recuperação. |
| Execução Forge e replay | Integração em banco DEV isolado por schema: 12/12 testes passaram. O replay da fila Forge entrega 1.001 logs em páginas de 500, 500 e 1, sem lacunas; outra prova pagina logs locais acima de 500. A verificação inclui autorização do ator/projeto, cursor terminal, falhas, cancelamento e proteção do checkout. | Prova serviço/repositório com fixtures e fake executor. Esta prova específica usa fixtures; a execução real está registrada separadamente acima. |
| Reconciliação contextual | Integração PostgreSQL do Workspace passou: revisão de cobertura recupera cartão arquivado omitido na primeira proposta e reconstrói o plano antes de aprovar. | Não cobre todos os tipos de conflito, execução direta, reconexão do browser ou persistência/reabertura da conversa após novo login. |
| Histórico da reconciliação | A migração `235_codex_reconciliation_replay_context.sql` foi aplicada no Workspace; persiste pedido com redação de segredos e modo direto. Replay preserva status/ID; a retomada usa chave estável por reconciliação e cartão e é oferecida explicitamente após reabrir, sem execução automática. Integração PostgreSQL passou com as colunas novas. Login autenticado local: catálogo HTTP 200, 8 ambientes, histórico Gastro HTTP 200. | A integração valida armazenamento e unicidade no banco; ainda não simula o endpoint NestJS completo com dois pedidos concorrentes. A recuperação visual usou replay de fixture no browser; não executou provider nem gateway real. Uma interrupção após mutação antes do checkpoint exige revisão manual. |
| Diff de revisão do cartão | Comparação integral dos campos versionados abre no modal responsivo; a lista do histórico mostra a quantidade de campos alterados. `@orbit/ui-source` foi promovido para `1.4.105` e projetado nos sete runtimes/produtos ativos. O histórico autenticado de um cartão real também abriu o diff de um run real, conforme a evidência abaixo. | **Parcial.** Permanecem pendentes demonstração do modal por cada origem (console Codex e card), teclado e restauração de foco nesse fluxo, revisão geral Git e paridade total. |
| Separação dos cards Codex | Recuperação, expansão de revisão e propostas de reconciliação agora só recebem `card_type_id=software-development`; os cartões `business-management` são excluídos do contexto e das mutações. O prompt arquitetural foi sincronizado nos sete runtimes ativos. A integração criou um cartão de negócio relacionado e confirmou que ele não entra nos candidatos. | Ainda falta demonstrar autenticado, via browser, que o resultado final não muta cartões de negócio em um quadro real. |
| Migração e runtime Workspace | A migração `234_codex_reconciliation_history.sql` foi aplicada pelo migrador nativo após backup; a tabela e versão foram confirmadas no banco do Workspace. O watcher API foi corrigido para criar o diretório/arquivo do `ORBIT_DEV_BUILD_LOCK` antes de compilar; `run-native.test.mjs` passou 4/4. A API recarregou e retornou 200 em `/health`; o novo endpoint do histórico responde 401 sem sessão. | A configuração do host que já existia foi restaurada localmente. O teste não valida o endpoint do histórico com uma sessão autenticada. |
| Tipos de cartão e migração | A prévia/migração autenticada anterior classificou 409/409 cartões sem alterar conteúdo/revisões. O migrador agora pagina a prévia em lotes de 200, mantém o mesmo fingerprint do inventário completo entre páginas, permite percorrer instâncias maiores que 500 registros e preserva escolhas manuais ao navegar. Teste de serviço com 405 cartões comprovou cobertura sem lacunas/duplicatas e fingerprint estável (card-types 8/8). Chromium no Workspace, com APIs interceptadas por fixture, confirmou 200 linhas na primeira página e navegação para o cartão 201. API typecheck/lint e Web typecheck/lint dos sete runtimes passaram. `@orbit/ui-source` foi promovido para `1.4.105`; as projeções passaram `shared check`. A leitura somente leitura anterior confirmou que o quadro Semente está fechado, com 72 cartões `business-management`, e não consta como runtime. | A prova de browser usa respostas simuladas e valida só a interação da página; não comprova fluxo de migração autenticado em acervo real. A paginação não resolveu a decisão de preservação/retirada do quadro Semente nem comprova revisão editorial do acervo misto/incerto. Não foram feitas novas mutações de cartões ou quadros nesta etapa. |
| Contrato dos quadros do Workspace | O cartão que ainda dizia “quadros fixos Core, Workspace e Control” foi corrigido pela API autenticada do Workspace com `expected_card_revision=2`; virou revisão 3 e agora declara Core/Workspace, ausência de quadro Control, vínculo ambiental único e exceções Inbox/Coleções. | Corrigiu esse registro de demanda específico; outros cartões legados e relações ainda exigem revisão semântica do acervo. |
| Console | `Sidebar.tsx` tem checkbox desmarcado por padrão para reconciliar e opção explícita para atualizar cartões e encaminhar uma única demanda ao Forge. Os balões precedem o console de execução; eventos incrementais usam cursor, anexação e paginação. Pedido e modo são recuperáveis; replay mantém estado completo e retomada usa chave idempotente por cartão. Browser Chromium autenticado local confirmou Gastro no catálogo, checkbox desmarcado, alternância, reabertura de pedido/balão e retomada explícita com run de fixture; zero erros JS e zero POST a provider. | A matriz de paridade está documentada e há execução real registrada; faltam prova do fluxo visual completo, pergunta/aprovação pendente e reconciliação pós-execução originada em cartão. A retomada do browser foi validada com endpoints de execução simulados. |
| Matriz Codex IDE | `docs/project/CODEX-VSCODE-PARITY.md` fixa a extensão OpenAI.chatgpt `26.51201.41126` consultada no Marketplace em 2026-12-07, cruza a interface e o backend com evidências locais e classifica diferenças sem inferir suporte. A lista declarativa obsoleta de comandos sem consumidores foi removida. | A matriz conclui que a paridade funcional ainda não foi atingida. Sessões completas, escolha de modelo/esforço, skills, MCP e anexos não estão disponíveis; a homologação real do executor segue pendente. |
| Conversa Codex Workspace → Forge | Rotas de sessão foram reativadas pelo gateway privado. Cada conversa exige ambiente/quadro acessível e `ai_default_project_id` pertencente ao ator, grava ambiente e quadro junto à sessão e revalida esse vínculo em leitura/turno/interrupção. Foi criado pelo fluxo autenticado um projeto técnico do Workspace e associado ao quadro canônico Workspace; o mapeamento privado aponta ao alvo físico Forge correspondente. Em 2026-12-07, o catálogo autenticado listou esse ambiente disponível, a criação de sessão passou por Workspace → gateway assinado → Forge, e um turno real do provider leu `package.json` no projeto e retornou o valor exato `@orbit/api`. O hash do arquivo permaneceu inalterado. Durante a recompilação automática do serviço Forge, uma tentativa retornou HTTP 503; repetida após a recompilação, a mesma operação concluiu. | Isso demonstra sessão e leitura real do projeto, não execução de cartão, alteração de código, escopo de escrita, checks ou paridade completa. A configuração privada do host e a associação de projeto foram feitas localmente; não são configuração versionada. |
| Transporte do Codex app-server | A CLI instalada `0.160.0` rejeitava opções obsoletas; a chamada isolada `codex exec --sandbox read-only` comprovou leitura e retorno controlado. O app-server Forge agora preserva `approval_policy=never`, `sandbox_mode=read-only` e `mcp_servers={}`, sem desabilitar `code_mode_host`; teste dedicado, typecheck e lint passaram. Após recompilação, a sessão real Workspace → Forge conseguiu ler o projeto. | A sessão de planejamento continua read-only e sem MCP. A permissão de escrita do executor de cartão é outro caminho e precisa ser homologada com `write_scope` e checkout. |
| Auditoria autenticada do gateway e alvo de execução | A auditoria inicial encontrou os oito ambientes sem `ai_default_project_id` utilizável. O problema foi resolvido para o quadro Workspace com cadastro autorizado do projeto e mapeamento explícito no host Forge; não houve alteração nos vínculos legados de Adope/Safdoulas nem nos projetos históricos sem relação atual. | A auditoria precedeu a execução real registrada neste relatório; continua pendente revisar o acervo real e demonstrar os fluxos funcionais restantes. |
| Smoke visual do Workspace | Chromium headless visitou `/`, `/environments` e `/release-pipeline`: HTTP 200; as duas páginas operacionais renderizaram os títulos esperados; zero exceções JavaScript. | Sessão não autenticada; não exercita permissões, dados de ROOT ou ações administrativas. |
| Saúde local | Smoke read-only em 2026-12-07 consultou API `/health` e página `/` dos seis runtimes do manifesto (Forge, Workspace, Safdoulas, Suindá, Gastro Oceânica e Rumo): todos retornaram HTTP 200. Adope foi verificado à parte na API 4014 e Web 3014, também HTTP 200; home, navegação, artigos e eventos públicos retornaram 200. Os serviços nativos Forge/Workspace permanecem ativos. | Isso valida disponibilidade HTTP atual sem autenticação; não demonstra autorização, ação administrativa, iniciação/parada/reinício ou recuperação operacional. |
| Acervo legado | Conteúdo público do Adope foi comparado: 10 seções e 3 artigos presentes no produto; 15 imagens tiveram hash idêntico; zero formulários recebidos e nenhum evento exclusivo no banco antigo. A cópia `adope/` da raiz era ignorada por `.git/info/exclude`, não tinha processo usuário e acumulava código e 603.490.275 bytes entre dependências/builds. Pesquisa e voz editorial foram preservadas em `docs/products/adope/`; as imagens já eram byte a byte idênticas em `products/adope/app`. A cópia raiz e sua regra local de exclusão foram removidas. Os serviços nativos do produto Adope permaneceram ativos; HTTP 200 em página, API, home pública (10 seções/3 artigos), navegação, posts e eventos. Não foram encontrados repositórios Git internos. | A faxina do monorepo ainda requer inventário de consumidores, rotas, configurações, artefatos e arquivos sem função nos demais runtimes. |
| Referências de projeto IA | Leitura somente leitura do banco Workspace encontrou sete `ai_projects`; quatro caminhos físicos não existem. O projeto legado “ADOPE” aponta para caminho ausente, tem quatro cards associados e zero execuções de código; outros registros apontam para pastas ausentes. | Não alterar os registros diretamente no banco nem remover relações por suposição. A limpeza exige ação autenticada pelo fluxo de projeto, revisão dos cards associados e preservação do contexto legítimo. |
| Limite do serviço Workspace web | Diagnóstico do host encontrou pressão de memória no cgroup durante compilação fria do Next. Com limite local persistente `MemoryHigh=3G`, `MemoryMax=4G`, `MemorySwapMax=2G`, o smoke no Chromium passou. | Configuração é do systemd do usuário neste host, não uma alteração versionada no repositório. O pico deve ser observado durante uma sessão completa. |

## Checks com saída reproduzível

- `node tools/orbit/cli.mjs shared check` — `ok=true`, Core `1.17.161`, sem drift e com sete locks.
- `node tools/orbit/cli.mjs core verify --run` — Forge → Core aprovado: 65 plugins, zero diagnósticos, 387 testes aprovados, 2 ignorados e build Adope aprovado; API Core `1.0.1`.
- Forge API — 430 testes aprovados; lint e typecheck aprovados.
- `node tools/orbit/cli.mjs check --milestone --run` — repetido em 2026-12-07 após paginação de migração e polling/interrupção do console: catálogo de 7 runtimes compatível, typechecks, testes API, lint e tooling concluídos; 30/30 checks executados aprovados, `verificationStatus=passed`, `functionalReview=pending` e shared sem drift ou diagnósticos nas versões acima. O tooling incluiu testes PostgreSQL temporários isolados; o comando não reiniciou serviços nem alterou bancos de produto. O gate não inicia browser, provider, execução de código ou migração operacional.
- Marco integral informado de 2026-12-08: `node tools/orbit/cli.mjs check --milestone --run` terminou com `verificationStatus=passed` e 18/18 checks aprovados, abrangendo compatibilidade, typecheck API/Web, suítes API completas, lint e tooling para Forge, Workspace, Gastro e Rumo. `@orbit/core-source` `1.17.173`; `shared check` sem drift. Após estabilizar o bootstrap de sessão, três execuções sequenciais da suíte browser passaram 5/5 cada (15/15); houve falha intermitente de autenticação anteriormente, sem causa comprovada. `functionalReview` continua `pending` e o goal permanece aberto.
- Reexecução auditada do milestone — 30/30 evidências individuais recentes com `exitCode=0` e fontes estáveis; totalizou 30 checks aprovados, incluindo 495 testes Safdoulas (493 passaram, 2 ignorados conforme política) e a suíte de ferramentas Orbita.
- Após a migração 235 e a recuperação do console: Workspace API 412 passaram, 1 ignorado; lint API, typecheck API/Web e integração `codex-ide.reconciliation.integration.spec.ts` passaram. Migração nativa retornou `Database schema is ready.`; API/Web responderam 200, rota privada do histórico respondeu 401 sem sessão.
- Browser Chromium com sessão local autenticada e fixture de replay: ambiente Gastro listado entre 9 opções; modo direto inicialmente desligado e alternável; após reabrir, pedido e balão restaurados; nenhuma execução iniciou automaticamente; retomada enviou exatamente um run com chave idempotente estável, exibiu log final; zero exceções JS e nenhum POST de reconciliação/provider. O endpoint e o executor foram simulados nessa última etapa; nenhum cartão real foi alterado.
- `execution.integration.spec.ts` no Forge, com DEV privado carregado em memória e schema PostgreSQL temporário — 12 passaram, zero falhas.
- `codex-ide.reconciliation.integration.spec.ts` no Workspace, no mesmo banco DEV e schema temporário — 1 passou, zero falhas.
- Chromium headless local — `/` (200), `/environments` (200, título “Ambientes”) e `/release-pipeline` (200, título “Pipeline Forge → Produção”); zero erros de página.
- Após o componente de diff: `node tools/orbit/cli.mjs check --milestone --files ... --run` — `verificationStatus=passed`, Forge → Core e catálogo compatíveis, sem drift; typecheck de API/Web e lint passaram para os sete runtimes/produtos aplicáveis.
- `card-revision-history.spec.ts` — 1/1 passou. `codex-ide.reconciliation.integration.spec.ts` no schema DEV temporário — 1/1 passou, incluindo validação de persistência/uniqueness da chave. A migration runner removeu o schema temporário ao final.
- Repetição do teste de reconciliação após restringir candidatos ao tipo técnico — 1/1 passou; cartão `business-management` com termos correspondentes foi excluído.
- `node --test tools/orbit/run-native.test.mjs` — 4/4 passaram, incluindo criação segura do arquivo de trava quando ausente.
- `@orbit/ui-source` atualizado de `1.4.103` para `1.4.104` e depois `1.4.105`; `shared sync --write` atualizou as sete projeções e `shared check` terminou sem drift.
- Em 2026-12-07, Forge API `npm test -w apps/api` passou 423/423, `npm run lint -w apps/api` passou e `npx tsc --noEmit -p apps/api/tsconfig.json` passou após corrigir os argumentos do app-server.
- Em 2026-12-07, a sessão autenticada Workspace → Forge concluiu leitura read-only de `workspace/app/apps/api/package.json`; retornou `@orbit/api` e o arquivo não foi alterado. O teste não criou execução de código.

Os testes PostgreSQL usam credenciais da configuração nativa sem imprimi-las. A tentativa de criar banco temporário foi recusada pelo papel DEV; os testes foram executados em schemas temporários dentro do banco DEV e removeram seus schemas ao terminar. Nenhuma tabela de produto foi modificada por esses testes.

## Pendências obrigatórias para concluir o goal

1. **Workspace → Forge real:** a execução do card, revisão, run, agente, projeto, manifesto e `write_scope` está registrada nas evidências. Ainda é necessário demonstrar os aspectos funcionais não cobertos pelos dados registrados, incluindo acompanhamento ponta a ponta e tratamento de falhas, sem presumir publicação ou recuperação.
2. **Dois modos do console:** testar autenticado o modo somente reconciliação com zero runs e o modo direto com balões antes do streaming real. Cobrir seleção de uma demanda principal quando várias mudarem, idempotência, conflito de revisão e falha entre salvar a reconciliação e despachar.
3. **Reconciliação pós-execução:** executar pelo cartão e pelo console, identificar todos os cartões cujo contexto mudou, persistir revisões e etiquetas antes do próximo run, mostrar balões com trechos/versões e impedir execução em cascata. A saída precisa sobreviver a recarga/reconexão.
4. **Codex IDE parity:** versão de referência e matriz estão documentadas; a ponte de sessão read-only foi reativada com escopo por quadro. Sessão real de leitura e execução de cartão foram registradas; ainda falta demonstrar o fluxo completo de sessão/plano e mapear, implementar ou documentar limites de modelos/esforço, permissões, perguntas, cancelamento, arquivos e diffs. Não anunciar paridade não verificada.
5. **Versionamento Git/UI:** exercitar diffs de código, revisão de cartão, artefato, commit e checks no modal; provar vínculo com run e comportamento quando a base mudou. Não confundir revisão monotônica do cartão com hash completo de configuração/contexto.
6. **Migração semântica:** a prévia revisável por quadro agora é paginada e seu fingerprint cobre o inventário inteiro; o teste sintético percorreu 405/405 cartões. Ainda falta revisar/aplicar o acervo real por lote, classificar casos mistos/incertos, preservar relações/histórico e comprovar que apenas cartões técnicos elegíveis entram na fila. As 409 tipagens resolvem o campo obrigatório, não cada separação editorial.
   A inspeção do banco em modo somente leitura encontrou o ambiente Semente fora do manifesto de runtimes e seu quadro fechado com 72 cartões de negócio; não apagar esse acervo sem uma etapa de preservação e tratamento autorizada.
7. **IA assistiva/custo:** validar capacidades autorizadas por produto, adaptação de contexto e proveniência, ACL/cache, métricas reportadas pelo provider e avaliação versionada de qualidade versus consumo. Não anunciar percentuais sem baseline observado.
8. **Operações administrativas:** percorrer autenticado inventários e botão de atualização, diagrama, iniciar/parar/reiniciar, provisionamento, Loja com cópia física Forge → Core, pipeline e recuperação, wiki, exportação `.tar.gz` e spider/revisão humana com dados de teste.
9. **Auto desenvolvimento e usabilidade:** concluir uma mudança pequena de Workspace e outra do Forge desde cartão até revisão, checks e publicação controlada; exercitar estado de serviço indisponível e recuperação sem supor zero downtime.
10. **Limpeza legada completa:** continuar o inventário baseado em referências, migrações e dados no escopo ativo (Forge, Workspace, Rumo e Gastro); registrar remoções e provar que esses runtimes continuam funcionando. Adope, Safdoulas e Suindá estão excluídos deste goal e suas árvores arquivadas não devem ser alteradas. As referências estruturais aos runtimes arquivados foram retiradas do manifesto ativo; preservar pacotes comuns e histórico.
11. **Sincronização e fechamento:** atualizar documentos/contratos após cada decisão final e produzir relatório de fechamento que associe cada requisito ao teste/demonstração, versão e resultado. Manter o goal ativo enquanto algum item obrigatório permanecer sem evidência.

## Próxima execução

O gateway, a suíte PostgreSQL do autorun e o gate Forge → Core passaram na continuação atual. A seleção de contexto da reconciliação foi refinada para não incluir automaticamente quadros pequenos inteiros. Próximo: completar a demonstração em sessão autenticada dos dois modos do console com cartões reais de desenvolvimento, incluindo execução direta sem replay, reconexão, conflito de revisão, pergunta pendente, cancelamento, falha e reconciliação pós-execução. A sequência de balões antes dos logs reais do Forge foi observada com replay da reconciliação, conforme a evidência abaixo. Depois percorrer a migração real do acervo e as operações administrativas restantes; registrar cada evidência e atualizar esta lista sem tratar fixtures como prova real.

### Execução direta do console — DIRECT-c38a0543

Segundo a evidência informada, o Chromium autenticado exibiu os balões de reconciliação antes dos logs reais do Forge (`balloonBeforeForgeLog=true`), sem erros de página. O run `84e2aa5e-f55e-458e-bc56-b5cc996f979d` terminou em `success`. A reconciliação foi produzida pelo endpoint real Workspace → Forge, mas reproduzida no navegador a partir de uma resposta persistida; portanto, a sequência completa sem replay não foi demonstrada. Os detalhes, inclusive a revisão do diff, estão registrados na seção de evidência do console direto abaixo.

Nesta atualização documental não foram executados testes nem acessados serviços.

### Seleção explícita de cartão na reconciliação (2026-12-08)

Uma chamada real de prévia (`execute:false`) mostrou que a recuperação lexical podia deixar de fora um cartão citado pelo título quando outro cartão acumulava mais palavras do pedido. A prévia não aplicou conteúdo, etiquetas ou versões. A seleção agora reconhece títulos entre aspas como candidatos exatos, dentro do mesmo quadro e filtro de cartões de desenvolvimento, e os prioriza sobre a relevância lexical. Histórico continua limitado aos IDs reautorizados pelo quadro.

- Teste de serviço: 10 passaram, 1 omitido por ser exclusivo de runtime de engenharia.
- Verificação de marco Workspace: compatibilidade, TypeScript da API e Web, testes afetados e lint passaram; `verificationStatus=passed`. `functionalReview=pending`.
- Teste PostgreSQL da reconciliação: **1/1 passou** usando a conexão ativa do Workspace e schema temporário; o teardown removeu o schema. Nenhum registro de produto foi alterado.
- Permanecem pendentes a revisão funcional em navegador e as evidências de ponta a ponta dos marcos 2–6 descritas no `PROJECT_SPECS.MD`. O goal não está concluído.

O cartão `b5cba676-c094-4726-bf33-ca4385eff52e` (“Priorizar títulos citados na reconciliação Codex”) foi então executado pelo fluxo autenticado Workspace → Forge: run `5542228f-84af-49b8-820b-aee3c2c7b682` terminou `success`, e o cartão foi movido para Concluído após as verificações. A cobertura também confirma aspas retas, curvas e angulares, exclusão de cartão de negócio e de cartão de outro quadro. A suíte PostgreSQL passou **1/1** depois da revisão Forge; `check --milestone --runtime prod --run` passou, a compatibilidade passou e `core verify --run` aprovou Forge, projeções e testes Core. `git diff --check` passou.

### Limpeza de marcadores de coordenação obsoletos (2026-12-08)

Foram conferidos os marcadores de `/tmp/orbit-write-coordination-1000`: processos proprietários encerrados, filas ativas vazias no Workspace e Forge, e raízes dos marcadores recentes limitadas a diretórios temporários de testes. Os runs registrados nos recibos antigos estavam terminais. Removi **20** marcadores e recibos temporários obsoletos; não havia alteração de código ou dado de produto armazenada neles, e nenhum arquivo do projeto ou backup foi restaurado, apagado ou alterado nessa limpeza. A pasta temporária `recovered/` e os marcadores obsoletos não permanecem.

### Continuação do gateway: bloqueio de escopo (2026-12-08)

A cobertura sintética de falha e cancelamento permanece pendente. Os arquivos `execution.integration.spec.ts` e `workspace-run-repository.spec.ts` incluídos no escopo são projeções de `@orbit/core-source` declaradas em `orbit.workspace.json`. Um teste experimental limitado à projeção Forge passou isoladamente (6 testes), mas `node scripts/verify-plugin-compatibility.mjs` rejeitou a divergência; o teste experimental foi removido. A fonte canônica e as demais projeções não estão autorizadas neste cartão. A compatibilidade voltou a passar após a remoção. É necessário ampliar o escopo para a fonte compartilhada, versão/locks e projeções aplicáveis antes de implementar esses testes.

Verificações sem a alteração experimental: `npm run orbit -- shared check`, `node scripts/verify-plugin-compatibility.mjs` e lint e `tsc --noEmit` das APIs Workspace e Forge passaram. A execução real bem-sucedida mencionada no cartão é evidência anterior; esta análise não executou gateway real, PostgreSQL temporário ou provider, e não prova falha, cancelamento ou paridade funcional. Não houve acesso a banco de produto nem publicação.

`npm run orbit -- core verify --run` também passou após a conciliação Forge, com testes Core existentes; não cobre os testes novos pendentes. Os marcos direcionados e `git diff --check` não foram executados nesta continuação.

### Continuação do gateway: cobertura parcial sintética

Foram acrescentados testes isolados para erro HTTP do transporte e chamadas concorrentes de cancelamento com ator e projeto. O transporte usa `fetch` falso; o teste de cancelamento usa um cliente de banco simulado. Esses testes não demonstram persistência PostgreSQL, não comprovam ausência de execução local e não constituem prova de falha ou cancelamento no serviço integrado. O nome do teste de transporte menciona execução local, mas sua asserção se limita a uma chamada HTTP e à propagação do erro.

- `npm run orbit -- shared sync` mostrou somente as duas suítes em cada um dos quatro hosts; após o patch para `@orbit/core-source` 1.17.164, `shared sync --write` concluiu e `shared check` passou.
- No Forge: `npx tsx --test --test-name-pattern='gateway|cancelamento' src/execution/execution.integration.spec.ts src/execution/workspace-run-repository.spec.ts` passou (4 testes).
- Pendentes: integração Workspace `prod` com schema efêmero, despacho e falha persistidos, sincronização de logs e cancelamento remoto; testes de persistência e estados terminais no Forge; demais testes e gates solicitados. Não há evidência nova de falha ou cancelamento reais, nem aprovação de paridade ponta a ponta.

### Continuação sintética do gateway: estado desta execução

- O teste canônico do repositório remoto exercitou PostgreSQL em schema efêmero no banco de desenvolvimento, com concorrência, autoridade de ator/projeto, revisão de cartão e estados terminais. Passou nos quatro hosts com `npm exec -- tsx --test --test-concurrency=1 --test-name-pattern='cancelamento|gateway|Workspace persiste' src/execution/execution.integration.spec.ts src/execution/workspace-run-repository.spec.ts`; o teste Workspace é omitido nos outros três hosts.
- O novo teste de serviço Workspace usa transporte HTTP falso com validação HMAC, porém ainda falha na preparação com `Fonte obrigatória não verificável: plugin:ai`. Portanto, não demonstrou despacho, falha persistida, sincronização ou cancelamento. Corrigir a fixture e repetir a matriz é pendente; não há evidência real adicional de falha ou cancelamento integrado.
- Lint (`npm run lint`) e TypeScript (`npm exec -- tsc -p tsconfig.json --noEmit`) passaram sequencialmente nos quatro APIs. `shared check`, `node scripts/verify-plugin-compatibility.mjs` e `core verify --run` passaram; o teste PostgreSQL foi omitido na execução Core sem DATABASE_URL. Preflight: 0 BLOCK e 7 NOT_VERIFIED, sem homologação de promoção.
- A fonte compartilhada começou em 1.17.164 e foi sincronizada em 1.17.165 e depois 1.17.166; isso excede o único patch solicitado e precisa ser reconciliado antes do aceite. O teste sintético não substitui prova real de falha/cancelamento entre serviços. Nenhuma publicação foi realizada.

### Continuação sintética do gateway: fixture corrigida (2026-12-08)

O registro anterior permanece histórico. A fixture agora registra o plugin `ai` sintético exigido pelo manifesto; o teste Workspace `prod` passou e exercitou o serviço com schema PostgreSQL temporário e `fetch` falso que verifica HMAC. Cobriu despacho aceito e idempotente, falha HTTP preservada em `card_runs` como `failed`/`dispatch`, sincronização de estado e logs sem duplicação, cancelamento remoto e ausência de chamada ao executor local. O teste do repositório também verifica que cancelamento posterior não altera sucesso terminal, além da disputa entre cancelamento e claim e da autoridade de ator/projeto. Os schemas foram removidos no teardown.

- `npm run orbit -- shared sync` apresentou apenas as duas suítes em cada host; `shared bump @orbit/core-source patch --write` elevou **1.17.166 → 1.17.167**, seguido de dry-run e `shared sync --write` para as oito projeções e quatro locks. As elevações anteriores registradas acima são preexistentes a esta continuação.
- Em ordem Forge, Workspace, Rumo e Gastro, `npm exec -- tsx --test --test-concurrency=1 --test-name-pattern='gateway assina|gateway rejeita|Workspace persiste despacho|cancelamento' src/execution/execution.integration.spec.ts src/execution/workspace-run-repository.spec.ts`: Workspace 6/6; demais hosts 5 passaram e o teste exclusivo Workspace foi omitido. PostgreSQL usou exclusivamente schema efêmero no banco DEV.
- `npm run lint` e `npm exec -- tsc --noEmit -p tsconfig.json` passaram em cada API, na mesma ordem e sem paralelismo. `npm run orbit -- shared check` e `node scripts/verify-plugin-compatibility.mjs` passaram. `preflight --format json`: 0 BLOCK, 7 NOT_VERIFIED, 5 WARN; não homologa promoção. Após Forge, `npm run orbit -- core verify --run` passou; sua suíte Core sem banco omitiu o teste PostgreSQL, executado separadamente acima.
- Esta é evidência sintética de falha e cancelamento, não uma demonstração real entre serviços. A execução real bem-sucedida relatada anteriormente permanece evidência distinta; falha/cancelamento reais e paridade ponta a ponta continuam sem prova. Nenhum deploy ou publicação foi realizado.
- `git diff --check` passou após a atualização do relatório. Alterações preexistentes fora do escopo foram preservadas e não fazem parte desta continuação.

### Codex Workspace: leitura de eventos de sessão

No cartão “Exibir tráfego de IA com metadados autorizados”, a projeção da leitura de conversa passou a converter mensagens e chamadas de ferramenta conhecidas em itens renderizáveis pelo painel, limitar volume/tamanho e descartar campos arbitrários. A sanitização cobre padrões comuns de tokens e chaves privadas. O teste da sessão autenticada comprova leitura repetida/reconexão, saída de ferramenta, redação e revogação de acesso.

- `ORBIT_TEST_RUNTIME=prod ../../node_modules/.bin/tsx --test src/plugins/codex-ide/codex-ide.sessions.spec.ts`: 3/3 passaram.
- TypeScript e ESLint dos dois arquivos alterados passaram na tentativa anterior; a tentativa posterior executou novamente a suíte de sessão e passou.
- Ambas as execuções de implementação terminaram com `Conflito de autoria na restauração do workspace` após a geração do resultado. Os arquivos alterados estavam dentro do `write_scope` do cartão e foram preservados. Em cada recuperação, o run estava terminal, as filas estavam vazias e o marcador foi arquivado sob `flock` exclusivo, com recibo e hash; nenhum arquivo foi restaurado ou removido.
- Esta mudança melhora a projeção do histórico disponível. A completude e durabilidade dos eventos ainda dependem do histórico que o gateway Forge retorna; stream contínuo, persistência independente e integração visual em produção não foram demonstrados. Não foi reiniciado nem publicado o Workspace.

### Autorun por revisão: continuação (2026-12-08)

- Evidência informada para o cartão “Vincular autorun à revisão monotônica do cartão”: a suíte completa da API Workspace passou **421 testes e 1 skip** no run Forge `0be5bcf2-8abf-42d1-8499-ff5f6068946b` (resultado anterior). Nesta continuação, `codex-ide.integration.spec.ts` passou **2/2** com schema PostgreSQL efêmero criado e descartado pelo próprio teste. Foi verificado no schema persistente do Workspace que `237_codex_autorun_queue.sql` e `238_codex_autorun_dispatch.sql` estão aplicadas. O executor foi simulado; não houve novo teste E2E HTTP/gateway, aprovação ou integração de código. O goal segue ativo.
- As migrations `236_codex_autorun_preferences.sql`, `237_codex_autorun_queue.sql` e `238_codex_autorun_dispatch.sql` foram aplicadas no banco ativo do Workspace (`orbit_native_prod`) pelo migrador versionado; antes, esse banco estava na versão 235. Não foi necessário reinício manual. A API Workspace respondeu `available=true` para `/codex-ide/autorun`; a preferência pessoal permanece `enabled=false`, preservando o opt-in.
- A integração PostgreSQL foi executada contra schemas temporários no mesmo servidor, com remoção no `finally`: `codex-ide.integration.spec.ts` passou **2/2**, cobrindo migrations reaplicáveis e constraints, claim concorrente com advisory lock, revisão stale sem dispatch, despacho único, recuperação de execução preexistente após perda do checkpoint e persistência do estado terminal remoto.
- A suíte completa da API Workspace passou **421 testes e 1 ignorado**. A suíte de integração específica PostgreSQL passou 2/2. Lint, TypeScript, `shared check`, compatibilidade dos plugins e `core verify --run` passaram nesta execução do cartão. O preflight do Forge retornou `NOT_VERIFIED` para estado ativo de plugins e diferenças de arquivos entre runtimes; esse indicador não foi usado como bloqueio de conclusão deste marco.
- A falha inicial da suíte completa era uma expectativa obsoleta em `prompt-question.spec.ts`, que assumia ausência de consulta ao banco. O teste agora verifica enfileiramento idempotente somente para revisão elegível e confirma ausência de execução local/provider no Workspace. O diff do cartão registra essa mudança.
- O autorun continua limitado a cartões de desenvolvimento, opt-in por usuário e despacho pelo Forge. A verificação operacional confirmou disponibilidade do worker, não uma execução automática de um cartão real: a preferência do usuário está desligada. Não houve publicação/deploy nem commit.

### Console Codex: dois modos em navegador autenticado (2026-12-08)

- Chromium headless abriu o Workspace com sessão ROOT e alternou para a aba Codex. Na primeira solicitação, com checkbox desmarcado, recebeu um balão versionado e não criou run. Na segunda, com checkbox marcado, manteve os balões, validou um cartão técnico elegível, criou exatamente um run e exibiu o evento de log após a consulta incremental do Forge. Resultado combinado: duas reconciliações, zero runs no primeiro modo, um run no segundo e um poll terminal com log renderizado.
- Transporte de reconciliação e execução foi interceptado com fixtures de UI; não houve chamada ao provider nem alteração de cartões reais. Isso verifica a composição/ordem visual dos dois modos, mas não substitui o fluxo ponta a ponta com provider e gateway reais. O teste inicial consultou a área do log antes do primeiro polling de 1,5 s e não viu o evento; a espera do teste foi ajustada para aguardar o conteúdo do log, sem mudança no componente.
- Próxima etapa: exercitar persistência real da reconciliação no schema PostgreSQL, executar um cartão dedicado pelo gateway real com escopo controlado e verificar a reconciliação posterior dos cartões relacionados; seguir depois para migração semântica e operações administrativas restantes.

### Reconciliação: seleção de contexto focada (2026-12-08)

- O cartão `ad967aee-960d-4e4c-9ae3-efe24801e4c4` (“Limitar o contexto da reconciliação aos cartões relacionados”, revisão 2) foi executado pelo fluxo autenticado Workspace → Forge com agente `forge-reconciler`; run `c6b36298-032a-4ee2-bf0b-12539cf557c0` terminou `success`. O executor removeu a inclusão automática de todo o quadro quando há até 40 cartões e acrescentou cobertura para quadro pequeno, correspondência lexical, relação estruturada, exclusão de cartão sem relação, recuperação por histórico e ausência de resultado. O cartão foi movido para Concluído após o run terminal.
- Teste PostgreSQL `codex-ide.reconciliation.integration.spec.ts`: **1/1 passou**. Usou schema temporário no banco apontado pela conexão ativa do Workspace, com `ORBIT_TEST_DB_ADMIN_URL` igual à conexão de teste; o teardown removeu o schema. Nenhum registro de produto foi alterado por essa integração.
- `codex-ide.spec.ts`: 9 passaram, 1 ignorado por ser restrito aos runtimes de engenharia. TypeScript (`npx tsc -p tsconfig.json --noEmit`), ESLint Workspace API e `git diff --check` passaram. Os logs do Forge também registraram execução bem-sucedida do teste direcionado e lint.
- O run inicialmente recusou o contexto porque ele excedia 60 KB; a configuração foi reduzida para não compilar recursos amplos e o despacho concluiu. Essa evidência cobre seleção de candidatos e testes de serviço, mas não uma chamada real de provider na reconciliação nem o fluxo HTTP completo com mutação real de cartões, balões e reconexão.
- A regra ajustada reduz entrada potencial do provider para quadros pequenos; não há medição de tokens faturados ou comparação de qualidade ainda. O goal permanece ativo.

### Forge Codex: recuperação do executor e flags compatíveis (2026-12-08)

- A execução inicial do cartão `884bf897-d0d4-4b1c-b5a8-af8ddeefc714` falhou antes de editar arquivos porque o perfil Codex compartilhado carregava o conector remoto Canva sem credencial válida. O executor Forge agora usa `/home/meada/.local/state/orbit/codex/forge-execution` como `CODEX_HOME` dedicado, mantendo a sessão Codex local existente e sem carregar conectores externos não necessários ao desenvolvimento. O perfil pessoal do Canva não foi removido. A API Forge reiniciou e respondeu saudável; uma chamada mínima do CLI nesse perfil retornou `OK`, sem erro de autenticação de conector.
- O marcador órfão do run `2413e1d2-2b9a-4551-81dc-6aa289c1656f` foi arquivado atomicamente sob `flock` exclusivo em `/tmp/orbit-write-coordination-1000/recovered/3cce441e-69ea-44fc-9d5d-30b0c42bf9d7.json`, com recibo ao lado e SHA-256 `d9940bad80c626f7ac68de8938424a17886599ac1ba4b6494f97d7dfd84746fc`. O run estava terminal `failed`; nenhum arquivo do projeto foi restaurado ou removido.
- Após recuperar o perfil do Codex, o cartão foi executado de novo no fluxo autenticado Workspace → Forge: run `fd382742-2c88-4be3-8093-54fd27b9f48c`, revisão 4, terminou `success`. A flag incompatível `code_mode_tool_search` saiu de `UNTRUSTED_TEXT_TOOL_ARGS`; o teste de política foi projetado e sincronizado nos quatro runtimes ativos. `@orbit/core-source` está em `1.17.170`; `shared sync --write`, teste do provider, lint e TypeScript da API Forge, `shared check`, compatibilidade dos quatro runtimes e `core verify --run` passaram. `git diff --check` também passou.
- Esta execução corrige a inicialização e os contratos compartilhados do provider. A prova do CLI confirmou geração autenticada após isolar o perfil; ainda não houve uma chamada real ao endpoint de reconciliação que altere cartões. A suíte completa de goal, revisão funcional visual, migração integral do acervo e entrega/deploy permanecem pendentes; o goal continua ativo.

### Suíte do marco: runtimes ativos e compatibilidade editorial (2026-12-08)

- O run Forge `8f36b8f5-0994-4b7f-bcd4-f442ff849f86`, no cartão Workspace `2c0adc38-f726-44be-a8f2-0aab5dbd5523`, atualizou fixtures antigas de Adope, Safdoulas e Suindá para o catálogo ativo Forge, Workspace, Rumo e Gastro Oceânica. O teste da faixa Core não carrega mais um perfil inexistente; os testes de configuração verificam as quatro identidades e os gerenciadores reais de produto; a prova de acesso editorial cobre os quatro hosts com a API compartilhada de simulação.
- Passaram as suítes direcionadas (**23/23**), `npm test` de tooling (**215/215**), `shared check`, compatibilidade dos quatro runtimes e `git diff --check`. Os cenários sintéticos de checkout/worktree foram executados e concluídos sem interrupção.
- Uma execução anterior do mesmo cartão ficou `failed` após a alteração dos arquivos, pois o supervisor não comprovou drenagem. As alterações foram preservadas e o marcador órfão foi arquivado com recibo e hash; a nova execução Forge terminou `success`, e a suíte integral terminou normalmente. Não houve alteração em backup, integração, commit, publicação ou deploy.
- O primeiro `check --milestone --run` foi `failed` somente pelas referências de produtos arquivados nos testes; as causas observadas foram corrigidas. A repetição terminou `verificationStatus=passed`: **18/18 checks** aprovados, incluindo plugin compatibility, typecheck e API tests nos quatro runtimes ativos, lint dos quatro e tooling completo (215 testes). `functionalReview` permanece `pending`: revisão visual, reconciliação real com mutação de cards, migração integral e entrega/deploy continuam pendentes, portanto o goal permanece ativo.


### Fixtures de navegador do Workspace — 2026-12-08

As fixtures de calendário e correções pendentes assinam a claim `version` com `users.session_version` e usam identificadores sintéticos de projeto com menos de 48 caracteres. O teardown procura quadros pelo projeto sintético e os remove pela API; conexões sintéticas do calendário são removidas mesmo se outra etapa falhar. A limpeza das correções pendentes é idempotente e também é chamada após falha parcial de criação.

A verificação local de tipos da API passou, assim como 38 testes unitários focados de calendário e autenticação. A execução dos dois testes de browser com a configuração real permanece pendente: esta execução não está autorizada a ler credenciais nem contatar serviços externos, enquanto as fixtures carregam o segredo JWT e dependem de banco e APIs do runtime. Não houve prova de falha real do Forge para `execution.browser.spec.ts`, que não foi alterado. A limpeza e o comportamento visual ainda precisam de validação no runtime autorizado.

Na correção posterior, o teste de calendário passou a aguardar explicitamente o cartão agendado por até 15 segundos, e o teste de busca abre `/boards` antes do `fetch` relativo que verifica HTTP 401. O TypeScript da API passou e `git diff --check` passou. Os três arquivos da suíte browser (`execution`, `calendar` e `pending-fixes`) não foram executados nesta execução: suas fixtures leem o segredo JWT e acessam banco e serviços do runtime, operações vedadas pelas permissões recebidas. Portanto, estas alterações ainda não têm resultado de Chromium comprovado nesta execução.

Em 2026-12-08, o locator do cartão agendado foi ajustado para `exact: false`, mantendo a espera explícita de 15 segundos; confirmou-se que `page.goto('/boards')` precede o `fetch` relativo. A API Workspace respondeu HTTP 200 em `/health` e o executável Chromium está instalado. Resultado dos três arquivos browser: não executados, pois as fixtures carregam credenciais, proibidas nesta execução. Não há resultado de aprovação ou falha dos testes a registrar.

Na atualização seguinte, as fontes sintéticas Google e Outlook da fixture de calendário passaram a declarar `selected=true` e `visible=true`, conforme o filtro da API. O typecheck da API (`npx tsc --noEmit -p tsconfig.json`) passou. Os três arquivos browser permanecem sem execução nesta ação: calendário e pending-fixes carregam o segredo JWT e acessam o banco do Workspace; execution invoca a validação Forge com configuração própria. A autorização recebida proíbe leitura de credenciais, e o perfil também proíbe acesso ao banco de outro runtime. Assim, a renderização dos eventos e o cenário Forge ainda precisam ser verificados em uma execução autorizada, com as APIs ativas; não há resultado completo da suíte a declarar.

Em 2026-12-08, a fixture de calendário foi alinhada à política do Workspace: conexões, fontes, eventos e assertions Google/Outlook foram removidos. Permanecem o cartão agendado, os cinco modos, a verificação de erros de página, o viewport mobile e a limpeza do quadro e projeto. O typecheck da API passou. As APIs locais Workspace e Forge responderam HTTP 200 em `/health`; as portas web responderam HTTP 404 nesse caminho, demonstrando apenas que há servidores respondendo. Os três arquivos browser não foram executados: calendário e pending-fixes carregam `JWT_SECRET`, e o Selenium do Forge carrega `apps/api/.env` e acessa seu banco. A ação proíbe leitura de credenciais e o perfil proíbe acesso ao banco de outro runtime. A causa de eventual falha do Selenium permanece não verificada; nenhuma correção ou aprovação de browser é afirmada.

### Validação de navegador — fixture de arquitetura Forge (2026-12-08)

A fixture usa o ROOT identificado por email e a versão de sessão no JWT, cria um projeto único com o quadro pela API e remove o quadro pela API antes de remover o projeto sem quadros. O encerramento tenta limpar recursos mesmo após falhas parciais e limita mensagens de erro a etapas conhecidas. A fixture não grava screenshots ou relatórios fora do escopo autorizado.

Verificações executadas: `node --check` na fixture Selenium e `git diff --check` nos arquivos alterados. A suíte Selenium Forge e as suítes browser Workspace não foram executadas: dependem de leitura de credenciais e de acesso a serviços e bancos dos runtimes, operações proibidas nesta execução. O comportamento integrado e o teardown permanecem sem validação de execução.

Em 2026-12-08, o diagnóstico de status da fixture passou a informar somente método, pathname com UUIDs substituídos por `:id` e códigos HTTP esperado e recebido; o wrapper aceita apenas esse formato e mantém mensagens genéricas para outras falhas. Um teste focado confirmou a aceitação da mensagem e a rejeição de conteúdo adicional. A reprodução Selenium Forge e a suíte browser Workspace continuam pendentes: as fixtures leem credenciais e acessam serviços e bancos dos runtimes, fora da autorização desta ação. Sem rota e status observados, a causa da falha de API e a correção da expectativa da fixture permanecem pendentes; não há aprovação integrada a declarar.

Na reprodução informada posteriormente, `POST /lists/:id/cards` retornou 400 onde se esperava 201. Os dois pedidos válidos diretos da fixture Selenium agora enviam `card_type_id=software-development`; o pedido que verifica rejeição de `priority` também envia esse tipo válido. `node --check` passou. Selenium Forge e a suíte browser Workspace não foram executados nesta ação: a fixture Forge lê credenciais e acessa seu banco, e as demais fixtures browser também dependem de credenciais e bancos de runtime, fora das permissões recebidas. A correção e eventuais falhas seguintes ainda precisam de execução autorizada; não há aprovação integrada comprovada.

Em 2026-12-08, as duas verificações de herança da fixture Selenium Forge passaram a comparar, sem depender da ordem, os IDs de `inherited` com módulo, pai e suporte. A referência manual do pai continua validada em `selected`. `node --check` na fixture e `git diff --check` passaram. Selenium Forge e os testes browser Workspace não foram executados nesta ação: a fixture Forge lê `apps/api/.env` e acessa seu banco, e as demais fixtures browser dependem de credenciais e bancos de runtime; a autorização recebida proíbe leitura de credenciais e contato com serviços externos, e o perfil proíbe acesso ao banco de outro runtime. A correção integrada permanece sem validação de execução.

Em 2026-12-08, a fixture passou a selecionar `ai` apenas nos cartões convertidos sintéticos e a consultar os slots efetivos de cada caso, incluindo um cartão sintético sem IA. As expectativas de controles e abas seguem os slots retornados; os cartões existentes configurado e de referência não são modificados. O teste de diagnósticos sanitizados passou, assim como o typecheck da API Workspace, `node --check` e `git diff --check`. Selenium Forge e browser Workspace não foram executados: o primeiro lê credenciais e acessa o banco Forge, e o segundo o invoca; essas operações excedem a autorização desta ação. Portanto, a renderização e o resultado integrado continuam pendentes de execução autorizada.

Em 2026-12-08, a fixture Selenium recebeu marcadores fixos para localização do diálogo, espera de Contextos, título, painéis legados, IA, limites, abas e preservação de configuração e contextos. O wrapper aceita somente mensagens exatas dessas etapas e o teste direcionado verifica também a rejeição de texto adicional. `node --check` e o teste focado de sanitização passaram. Selenium não foi executado: a fixture lê credenciais de `apps/api/.env`, expressamente proibidas nesta ação. Assim, a etapa que falha não foi identificada nem corrigida e a validação integrada permanece pendente.

### Atualização posterior da validação (2026-12-08)

A evidência informada para a execução posterior substitui as afirmações anteriores de não execução por falta de autorização, preservadas acima como histórico das respectivas ações. Uma primeira tentativa do conjunto apresentou falha intermitente de login no Selenium. A suíte Selenium Forge de cartões passou isoladamente e a repetição da suíte browser completa do Workspace, incluindo Forge Selenium de cartões, calendário e correções pendentes/busca, passou **5/5**. A causa da falha intermitente de login não foi demonstrada; a aprovação posterior não comprova sua correção causal.

O `shared check` da versão `1.17.172` passou sem drift. O `check --milestone` direcionado para Forge, Workspace, Gastro e Rumo aprovou **13/13** checks, com `verificationStatus=passed`. A revisão funcional (`functionalReview`) e os marcos restantes continuam pendentes; o goal não está concluído.

### Estabilização posterior do carregamento em browser (2026-12-08)

Segundo a evidência informada para esta estabilização, uma execução repetida apresentou falha intermitente de autenticação antes da alteração. O Forge adicionou a inicialização de `orbit_token` e `orbit_user` com `Page.addScriptToEvaluateOnNewDocument` e diagnóstico de sessão sanitizado. Depois da mudança, três execuções completas sequenciais passaram, **5/5** casos em cada uma (**15/15** no total), sem nova falha de autenticação. Isso demonstra estabilidade observada após a alteração, mas não prova isoladamente a causa original.

Ainda segundo essa evidência, `node --check` e `git diff --check` passaram; o `shared check` de `@orbit/core-source` **1.17.173** passou sem drift, e o `check --milestone` direcionado passou **13/13**, com `verificationStatus=passed`. Esses resultados não concluem o goal maior: a revisão funcional e os marcos restantes continuam pendentes.

### Marco integral posterior (2026-12-08)

Segundo a evidência informada, `node tools/orbit/cli.mjs check --milestone --run` terminou com `verificationStatus=passed` e **18/18 checks** aprovados: compatibilidade, typecheck API/Web, suítes API completas, lint e tooling para Forge, Workspace, Gastro e Rumo. O `shared check` de `@orbit/core-source` **1.17.173** passou sem drift.

Após a estabilização do bootstrap de sessão, três execuções sequenciais da suíte browser passaram **5/5** cada, totalizando **15/15**. A falha intermitente de autenticação observada anteriormente permanece sem causa comprovada; a sequência posterior não estabelece causalidade. `functionalReview` permanece `pending`, assim como os demais requisitos e evidências listados neste relatório. O goal não está concluído.

### Integração PostgreSQL e prévia de tipos (2026-12-08)

Segundo a evidência informada, os testes PostgreSQL focados `codex-ide.integration.spec.ts` e `codex-ide.reconciliation.integration.spec.ts` passaram **3/3**; suas fixtures criaram e removeram os schemas temporários.

A prévia somente leitura da migração de tipos, restrita aos quadros ativos de Core, Workspace, Rumo e Gastro, encontrou respectivamente **3, 31, 5 e 269** cartões. Todos já tinham tipo: zero faltantes, mistos ou incertos. Os três cartões `business-management` pertencem aos painéis internos Inbox/Coleções. Nenhuma migração foi aplicada, pois não havia cartões ativos sem classificação. A prévia global inclui projetos fora do escopo e produtos suspensos; nenhum desses dados foi alterado.

A auditoria semântica dos conteúdos já classificados permanece aberta, assim como os demais requisitos do goal.

### Smoke do console Codex (2026-12-08)

Segundo a evidência informada, Chromium abriu o Workspace autenticado e testou os dois modos do painel lateral com respostas de API interceptadas. “Somente reconciliar” mostrou um balão com link, revisão v2 → v3 e trechos antes/depois, sem criar execução de código. “Atualizar cartões e executar” mostrou o segundo balão e, abaixo, o log obtido pela consulta do run no Forge; houve exatamente um despacho e um poll terminal. Foram duas reconciliações simuladas, zero runs no primeiro modo, um run simulado no modo direto e zero erros de página.

As rotas de reconciliação, validação de cartão e criação/consulta de run foram interceptadas. Não houve chamada a provider nem alteração de cartões reais. A evidência cobre a interface e a sequência de chamadas, não a homologação do gateway ou provider real.

### Console Codex direto — DIRECT-c38a0543 (2026-12-08)

Segundo a evidência informada, a reconciliação persistida `deee18d8-d177-4a35-83ee-6e03df40af83` foi produzida pelo endpoint real Workspace → Forge em modo direto. Ela alterou este cartão de v2 para v3 e preservou três cartões relacionados como mantidos. No Chromium autenticado em `http://127.0.0.1:3000`, o painel reproduziu essa resposta persistida para evitar uma segunda chamada ao modelo.

Depois do balão de reconciliação v2 → v3, a interface chamou os endpoints reais de tipo e configuração, despachou o run `84e2aa5e-f55e-458e-bc56-b5cc996f979d` pelo endpoint real e acompanhou eventos e logs reais do Forge até `success`. O DOM confirmou `balloonBeforeForgeLog=true`, sem erros de página: os balões de reconciliação apareceram antes dos logs do Forge. O Forge alterou este relatório e executou `git diff --check` com sucesso.

No modo somente reconciliação, a validação de interface com respostas interceptadas mostrou a revisão v2 → v3 e nenhum run de código. Como a resposta era simulada, essa observação não confirma a gravação real da nova revisão; a persistência real no modo somente reconciliação ainda precisa ser demonstrada. A revisão real v2 → v3 descrita acima foi produzida em modo direto.

Evidência posterior do modo somente reconciliação: segundo o registro autenticado do Workspace, a reconciliação `0cc2690e-09dc-486a-aa78-1cd31cae426b` está `completed`, com `execute_requested=false`, e alterou este cartão de v5 para v6; a revisão atual é v6. O histórico `card_runs` contém somente `84e2aa5e-f55e-458e-bc56-b5cc996f979d`, `f8241ce9-bf9a-4653-987e-501120f64728` e `9ba24ae9-aff7-4af1-a898-90d593eb757e`, todos anteriores ao registro da reconciliação às 20:03:36 UTC. Nenhum run foi criado por ela. Isso confirma a persistência real via API e a ausência de execução de código nessa reconciliação, superando a limitação de persistência da observação anterior; não prova o submit UI → provider sem replay. O Marco 3 permanece aberto até essa validação da interface.

Após o sucesso, o Chromium abriu o histórico do cartão `9557d29c-edf9-43e0-b38f-0dac30954938` e o modal **Revisar diff da execução** para esse run. O endpoint real retornou evidência `available` para `docs/project/PROJECT-SPECS-EXECUTION-REPORT.md`, com SHA-256 `847bc14fb12bdb57b83714d9dd4e4ea051be84f533959aa31946999787738f94`; o modal exibiu o mesmo caminho e hash, sem erros de página.

O submit HTTP do navegador para `reconcile-cards` foi interceptado e recebeu a resposta persistida. Assim, esta é uma evidência mista de replay da reconciliação e execução real no Forge; a sequência UI → provider → reconciliação → execução não foi validada em uma única sessão sem replay e não constitui E2E integral. Permanecem sem demonstração a reconexão durante um run ativo, o conflito de revisão HTTP e a pergunta pendente; o Marco 3 não está integralmente concluído.

### Diagnóstico complementar do executor (2026-12-08)

Segundo a evidência informada, o run de atualização deste relatório `2ec3b68d-550d-4a91-a1b9-9b0857e69a16` falhou com `invalid_token` do servidor MCP Canva, sem editar arquivos; os logs mostram que o Codex iniciou e processou uma leitura `rg`. No diagnóstico local, o `CODEX_HOME` privado `/home/meada/.local/state/orbit/codex/forge-execution` não tinha servidores em `codex mcp list`. Dois smokes efêmeros do CLI responderam `OK`: um em `/tmp`, com sandbox read-only, e outro no diretório Forge, com a política e flags do executor e `mcp_servers={}`.

Os smokes reportaram, respectivamente, 14.076 e 20.895 tokens de entrada, incluindo 12.160 em cache em cada um, e 6 tokens de saída em cada. São custos observados de diagnóstico, não medição de economia. O erro Canva do run permanece uma falha transitória não reproduzida nos smokes; credenciais globais não foram alteradas. O smoke sintético do console registrado acima não comprova o gateway real; a evidência mista do console direto tem os limites descritos na seção correspondente.

### Marco após troca de conta Codex (2026-12-08)

Segundo a evidência informada, após a troca para a conta Codex secundária, `node tools/orbit/cli.mjs check --milestone --run` terminou com `verificationStatus=passed`, `functionalReview=pending`, sem drift compartilhado ou diagnósticos. O catálogo abrangeu os quatro runtimes ativos: Forge, Workspace, Gastro Oceânica e Rumo. Compatibilidade, suítes API, typechecks API/Web e lint passaram sequencialmente nos quatro runtimes, sem executar ciclo de vida de aplicações, browser ou mutar bancos de produto. O smoke mínimo do Codex respondeu `OK` com a sessão atual.

No fluxo autenticado Workspace → Forge, o retry de atualização deste relatório terminou `success` no run `6701abb7-b161-4365-95fd-0c83f2f82298`. O erro Canva anterior não se reproduziu após a troca de login. A revisão funcional e as demais lacunas do goal permanecem abertas.

### Revisão de diff remoto — inspeção inicial (2026-12-08)

A implementação ainda está pendente. A inspeção de `processWorkspaceRun` mostrou execução sob lease e persistência do resultado, mas não captura um estado anterior nem um artefato de diff vinculado ao run. O gateway atual oferece leitura de estado e logs, e não um contrato de leitura de diff. Consultar o Git compartilhado depois da execução não comprovaria a autoria das alterações e poderia incluir trabalho preexistente ou externo. A captura, persistência com integridade, autorização de leitura, modal e testes de integração permanecem por implementar; nenhum critério de aceite desta demanda foi validado nesta inspeção.

### Captura de diff e histórico recuperável (2026-12-08)

Continuação do histórico: o Forge sela com SHA-256 a evidência após sanitização e verifica o selo ao ler o run; evidência sem selo ou alterada é indisponível. Uma execução malsucedida ou cancelada não publica a captura como válida. O modal compartilhado usa a evidência selada, exibe hashes e limites e mantém o aviso sobre checkout compartilhado. Os pacotes `@orbit/core-source` 1.17.177 e `@orbit/ui-source` 1.4.111 foram projetados nos quatro runtimes.

Nesta ação, os testes direcionados de captura e repositório passaram (20 aprovados, um teste PostgreSQL ignorado por ausência de banco), assim como typecheck da API Forge e Web Workspace, lint dos arquivos alterados, `shared check` e compatibilidade de plugins nos quatro runtimes. O teste específico do modal do histórico e a validação autenticada Workspace → Forge não foram executados; dependem de ambiente de teste e credenciais indisponíveis sob as restrições desta ação. A faixa Core e o marco completo não foram executados. Esses resultados não comprovam o aceite integrado.

Segundo a evidência informada para o trabalho posterior à inspeção inicial, os runs Forge `b2eb3df4-9fce-4c74-aba3-09230a35470b`, `11becde3-5551-4e62-a879-c06dee45f9e7`, `fc8dd209-d103-48cd-82d6-d9ac81022628` e `561f3a34-38b0-49ce-b095-1e9d36157a7a` registram o trabalho de captura de diff e histórico recuperável. O Modal compartilhado recebeu ajuste de z-index em `@orbit/ui-source` **1.4.107**. `GET /codex-ide/reconciliations` recupera `runId` e `cardId` com autorização, permitindo apresentar logs e `fileScopeEvidence` no painel após reload.

A evidência informada registra **1/1** teste aprovado em Chromium autenticado no Workspace, em `codex-ide-diff.browser.spec.ts`, cobrindo trechos redigidos, limites, indisponibilidade, clique real em Fechar, restauração de foco e reload/histórico. Também passaram `core verify --run` (conciliação Forge, projeções compartilhadas e testes unitários Core, com `approvedCoreApiVersion=1.0.1`), `verify-plugin-compatibility` nos quatro runtimes, `shared check` sem drift, `git diff --check`, typecheck e lint de API/Web e **12 testes** de file-scope. Estes resultados são evidências informadas de execução anterior, não verificações repetidas nesta atualização documental.

Segundo a evidência informada para esta conversa, a repetição final local do teste Chromium autenticado passou **1/1** após a correção da assertion de unicidade histórica; o browser cobriu reload, logs, diff recuperado e modal. Os dois primeiros runs falharam porque o conteúdo expandido ainda não havia sido renderizado e, depois, por um seletor de texto ambíguo; ambos foram corrigidos sem reduzir as assertions. O `check --milestone` mais recente passou antes da última mudança, restrita ao seletor do teste. Lint e typecheck do teste passaram no Forge, e o Chromium passou após essa mudança. `shared check`, compatibilidade nos quatro runtimes e `git diff --check` passaram novamente depois. Esses resultados foram informados para esta conversa e não foram repetidos nesta atualização documental.

O goal completo continua ativo; `functionalReview` permanece `pending` e os demais marcos de `PROJECT_SPECS.MD` ainda pendem validação. A captura observada em checkout compartilhado não comprova autoria exclusiva nem integração das alterações.

### Repetição do marco após correção do React Hook (2026-12-08)

Segundo a evidência informada, o lint inicial falhou uma vez por um warning de React Hook. Após a correção, o lint passou e a repetição de `check --milestone --files ... --run`, abrangendo a fonte do Modal canônico, API main, Sidebar e fixture browser, terminou com `verificationStatus=passed`. A matriz sequencial de typechecks, lints e testes passou nos quatro runtimes ativos: dev, prod, gastro-oceanica e rumo.

A compatibilidade Forge passou em **4/4**, o catálogo abrangeu os quatro runtimes e `shared check` não apresentou drift para `@orbit/core-source` **1.17.176** e `@orbit/ui-source` **1.4.107**. `git diff --check` passou. A fixture Chromium autenticada passou **1/1**. `core verify --run` também passou, incluindo conciliação Forge, projeções canônicas e suíte core-only, com `approvedCoreApiVersion=1.0.1`.

Esses resultados são evidências informadas, não verificações repetidas nesta atualização documental. `functionalReview` permanece `pending` e o goal continua ativo, pois outros requisitos de `PROJECT_SPECS.MD` ainda não têm demonstração.

### Evidências informadas da continuação — diff no histórico (2026-12-08)

Segundo as evidências fornecidas para esta continuação, o teste Chromium focado `codex-ide-diff.browser.spec.ts` passou **1/1**, cobrindo modal do console, logs, redação de segredos, truncamento, estados indisponíveis, foco e reload. Os endpoints do console foram simulados; o teste não comprova a navegação ao histórico real do cartão.

O `core verify --run` passou a conciliação Forge e a verificação Core; `shared check` permaneceu íntegro. Foram **397 testes: 394 passaram e 3 foram ignorados** por requisitos de ambiente.

A inspeção autenticada informada do run real `7d2a1f21-eff4-410d-9abb-39079088a41a` mostrou status `success`, mas `fileScopeEvidence` indisponível com reason `integrity_unverified`, pois o run é anterior ao selo de hash. Isso não valida um diff real para esse run. Permanece pendente validar um novo run com captura selada no modal do histórico real do cartão.

Os resultados acima foram fornecidos como evidências da continuação e não foram repetidos nesta atualização documental.

### Aceite reproduzível do histórico (2026-12-08)

A fixture Chromium inclui um segundo teste opt-in para o histórico real, condicionado aos IDs de quadro, cartão e run. Ele usa sessão ROOT e APIs reais, seleciona o run na resposta autorizada do histórico e verifica no modal o ID, o selo SHA-256 e um caminho da evidência; falha se o diff estiver indisponível e verifica erros de página. A execução autenticada descrita abaixo comprovou esse fluxo; a validação Chromium anterior do console usou endpoints simulados.

Após a redação anterior, o teste autenticado real foi executado com o comando selecionado por `--test-name-pattern`, Chromium autenticado com `DATABASE_URL` e `JWT_SECRET` locais e APIs reais: quadro `046c6642-5b22-41fc-a764-a33407dbcdb3`, cartão `e6dccf1e-8ae8-4ac4-a3d7-98ac909a4b08` e run `3f19b300-9954-4a5f-8810-446166c06ae8`. O resultado informado foi **1/1 aprovado**, com diff disponível, selo SHA-256 e caminho de arquivo visíveis no modal e zero `pageerrors`. Uma navegação manual real no Chromium confirmou as mesmas afirmações. Essas evidências foram informadas e não foram repetidas nesta atualização documental.

O predecessor `7d2a1f21-eff4-410d-9abb-39079088a41a` não tinha selo e permaneceu `integrity_unverified`. A captura em checkout compartilhado não prova autoria exclusiva contra alterações externas.

Conforme a evidência informada da continuação, o gate Core passou após Forge: **397 testes, 394 aprovados e 3 ignorados por ausência de dependências de ambiente**, com API Core aprovada `1.0.1`. Essas suítes não foram repetidas nesta ação.

### Continuação das evidências do gateway (2026-12-08)

Segundo as evidências informadas para o cartão `ad967aee-960d-4e4c-9ae3-efe24801e4c4`, os testes unitários direcionados, lint e TypeScript de Workspace e Forge passaram na execução Forge. O teste PostgreSQL `codex-ide.reconciliation.integration.spec.ts` passou **1/1**: criou um schema aleatório isolado no banco Workspace e o removeu ao encerrar, sem tocar tabelas do schema de produto. Validou seleção lexical sem cartões irrelevantes, limiar, título explícito, histórico, truncamento, ampliação e nova revisão, gateway e exclusão de cartões `business-management`.

Para o diff de execução, o teste do modal do console com fixture simulada passou **1/1**. O teste Chromium opt-in `codex-ide-diff.browser.spec.ts` também passou **1/1** no histórico real autenticado, com APIs reais e o run `3f19b300-9954-4a5f-8810-446166c06ae8`: hash e arquivo ficaram visíveis, sem `pageerrors`. A captura em checkout compartilhado continua sem comprovar autoria exclusiva contra alterações externas.

Nesta continuação, `core verify --run` passou após a conciliação Forge → Core, com `@orbit/core-source` **1.17.177**, `@orbit/ui-source` **1.4.111**, compatibilidade em quatro runtimes e **397 testes: 394 aprovados e 3 ignorados por dependência de banco**. A versão `coreApi` **1.0.1** foi aprovada. As evidências foram informadas e não foram repetidas nesta atualização; o goal permanece ativo, com revisão funcional pendente e outras lacunas de `PROJECT_SPECS.MD` abertas.

### Monitoramento RAG restrito a produtos com IA (2026-12-08)

A leitura autenticada da API Workspace inicialmente listou seis ambientes no monitor RAG, incluindo Safdoulas, Suindá e Gastro Oceânica, configurados com `aiMode: none`. A inspeção identificou que o monitor abria os arquivos de ambiente e conectava aos bancos antes de verificar essa capacidade.

O cartão Workspace `406d58f5-9a93-4715-ad10-7535c23a5c20` foi executado pelo Forge. O primeiro run `b3a4667f-1546-44f4-91ef-6c41f2856caa` falhou porque o escopo de escrita foi informado relativo a uma raiz diferente da raiz real do projeto executor (`workspace/app/apps/api`). Os arquivos alterados foram preservados, sem restauração automática. Após conferir run terminal, ausência de execuções ativas, encerramento do processo proprietário e identidade da raiz, o marcador foi arquivado com registro de recuperação; a API Forge foi reiniciada para essa janela de recuperação. O escopo foi corrigido para caminhos relativos a `apps/api`.

No run Forge `297d1f37-775e-4365-bb70-24b40ead808a`, o serviço passou a encerrar `inspectRuntime` antes de ler configuração ou criar pool para ambientes sem IA. `overview` também filtra esses ambientes. A interpretação inicial de que o plugin `ai` precisava estar explicitamente habilitado foi corrigida na evidência posterior abaixo.

Na revisão funcional, o teste inicial para ambientes sem IA foi fortalecido porque um stub que lança exceção não provava ausência de tentativa de leitura. O run focado `815f71cd-7540-4bc4-aea1-621ce70e0034` alterou os doubles para contar chamadas e passou **4/4** testes em `rag-monitoring.spec.ts`, exigindo zero leituras e zero conexões para Safdoulas, Suindá e Gastro. `git diff --check` passou nos arquivos do cartão.

A API Workspace ativa respondeu HTTP **200** e o endpoint RAG retornou somente `dev`, `prod` e `rumo`; `dev` estava disponível com IA habilitada, enquanto `prod` e `rumo` retornaram indisponível/estado desconhecido. Nenhum dos três produtos sem IA apareceu no resultado. Não foi executada a suíte completa nem uma integração com os bancos de todos os runtimes nesta etapa. O goal continua ativo; a revisão final e as demais lacunas permanecem pendentes.

Segundo a evidência informada do run `3d5253ae-770e-42fc-b22c-c187bf65203b`, o monitor foi alinhado ao `PluginRegistry`: consulta válida sem linha para `ai` significa habilitado; `enabled=false` explícito suprime as métricas; erro de leitura, banco inacessível ou esquema incompatível mantém `enabled=null` e métricas indisponíveis, sem substituir erro por zero. Os **6 testes** focados passaram, cobrindo linha ausente, `false`, `true`, erro e ausência de consultas às tabelas RAG nos casos `false` e erro, além da exclusão de produtos sem IA. Rumo usa `ORBIT_WORKSPACE_RAG_ENV_RUMO` ou `products/rumo/.env` sob `ORBIT_ROOT_DIR` e aceita somente o banco `orbit_rumo`; produtos sem IA não são conectados nem consultados e não aparecem como RAG ativo.

## Contrato de validação dos agentes — 2026-12-08

A orientação de validação por impacto foi inserida na fonte de `orbitArchitecturePrompt` e nas quatro cópias ativas, preservando diferenças de runtime. O trecho foi comparado diretamente nas cinco fontes: 5/5 idênticos, SHA-256 `d0a7f0976e724235cc5d4ef967103427406adb5a4f975a65a4ff4093dcc79623` (UTF-8, sem quebra de linha). `@orbit/core-source` passou a `1.17.178` e os quatro locks foram atualizados.

`impact --files packages/orbit-core/src/orbit-architecture.ts` identificou consumidores nos quatro runtimes; o teste direcionado `ORBIT_TEST_RUNTIME=dev ./node_modules/.bin/tsx --test apps/api/src/orbit-architecture.spec.ts` no Forge passou 4/4. `shared sync --write`, `shared check` e a prévia posterior de `shared sync` passaram sem atualizações ou diagnósticos; `git diff --check` passou. A matriz completa e o gate Forge → Core ficam para o fechamento do goal, sem aprovação antecipada.

Limite: `orbit-architecture.ts` não integra o mapa de projeções do shared; as cópias também contêm identidade e comportamento específicos de runtime. Assim, o shared check não detecta drift desse arquivo nem sua alteração integra o hash do pacote. A comparação direta comprova somente o trecho desta mudança; automatizar sua projeção exige uma solução compatível com essas diferenças.

### Medição assistiva Codex — registro inicial

Foi adicionada leitura de `turn.completed.usage`, persistência numérica em eventos assistivos e apresentação separada da estimativa do Context Compiler. `shared check`, `git diff --check`, typecheck da API Workspace e testes focados do parser e monitoramento passaram (7 passaram, 1 ignorado). Nesse momento, a migração não havia sido aplicada e faltavam testes de agregação e consulta com banco; esse estado foi superado pelas evidências posteriores abaixo. Consumo de execuções de código, embeddings, latência e hits/misses permanece pendente de captura comprovável.

### Medição de tokens do Codex em ações assistivas

- O parser considera somente `turn.completed.usage` completo e consistente; entrada em cache é subconjunto da entrada. A ausência de medição permanece distinta de zero. Os agregados por evento são separados da estimativa de economia do Context Compiler e das execuções de código.
- Neste marco, o teste focado no Workspace passou (8 aprovados, 1 ignorado pela política do runtime), incluindo parser e normalização dos agregados; `shared check`, compatibilidade de plugins nos quatro runtimes e `git diff --check` passaram. Não houve acesso a banco de produto, aplicação da migration ou chamada real ao Codex.
- Consumo de execuções de código, embeddings, latência e hits/misses permanecem pendentes de captura comprovável. A consulta SQL de agregação e a persistência ainda não foram verificadas contra PostgreSQL neste marco; a matriz completa e o gate Forge → Core não foram executados, conforme o escopo do cartão.

### Evidência complementar — tokens assistivos do Codex

- Testes focados do provider e da normalização de Economia no Workspace: 9 passaram, 1 ignorado por política do runtime. Provider no Forge: 4 passaram, 1 ignorado; no Rumo: 5 passaram. O Codex simulado emite `turn.completed` com e sem usage e verifica que falhas do sink não interrompem a assistência; não houve chamada a provider real.
- `npm run orbit -- shared check`: aprovado após conciliação de `@orbit/core-source` 1.17.180. `git diff --check`: aprovado.
- No momento deste registro, a migration 226 ainda não havia sido aplicada e a API real de Economia ainda não havia sido consultada; esse estado foi superado pela evidência posterior abaixo. Houve autorização explícita do usuário para executar as migrações. Não houve chamada real ao provider.
- Consumo de execuções de código, embeddings, latência e hits/misses permanece pendente de captura comprovável. A matriz completa e o gate Forge → Core não foram executados neste marco, conforme o aceite focado; a aprovação final continua dependente dos gates aplicáveis.

### Correção posterior de evidência — tokens assistivos

Segundo a evidência informada após as execuções, a migration 226 foi aplicada pelo migrador versionado somente aos bancos de Forge, Workspace e Rumo; os quatro campos foram confirmados em cada banco. Os registros anteriores de migração pendente descrevem o estado anterior e estão superados.

Segundo a evidência informada da consulta autenticada real em 2026-12-08, `GET /environment-management/ai-metrics?days=30` no Workspace retornou HTTP 200 e três ambientes habilitados: `dev`, `prod` e `rumo`. Foram registradas 14 ações concluídas e 2 falhas, com 12 eventos contendo usage do provider e 4 sem usage. No `dev`, o consumo observado foi de 402105 tokens de entrada, incluindo 138240 de entrada em cache, e 3663 de saída, com total reportado de 405768 tokens.

A API retornou 0 ações medidas para economia compilada, 14 não medidas, 0 tokens economizados e média `null`. Esses valores indicam economia não comprovada, não economia real igual a zero. A inspeção agregada somente leitura do banco Forge encontrou 42 manifests históricos, nenhum com metadados `contextCompilation` prontos ou entregues; portanto, não houve associação de economia. Na observação de RAG, `dev` estava disponível e `prod` e `rumo` indisponíveis. O endpoint de economia permanece disponível mesmo sem RAG nos produtos sem arquitetura de IA/RAG.

Os cartões e runs do gateway do inventário informados são: autenticação, card `f3537a6c-f4f1-4f96-8ced-f7cc290d9ca0` / run `e5e66e21-b1fe-425d-9d75-ab7bf2bdde21`; lint, card `5e6618de-4a9b-43a5-8f35-98ad76d0ba05` / run `1a2b849e-9188-4edb-b258-f66e0d43f272`; documentação, card `5598d37d-e630-4aba-bf5a-38de5f1111fa` / run `ce874046-6fcf-43a8-bec5-a276fe753d66`. Esta atualização registra a correção factual neste run, com base na evidência informada, sem repetir a consulta ou a inspeção.

### Scaffold Core — integração em andamento

O manifesto do scaffold agora inclui hashes dos módulos Core importados pelo host e suas versões Core/UI e API; o planejamento `core verify` valida esse inventário e informa seu fingerprint, mantendo o estado planejado distinto de um gate executado. Foram acrescentados testes de contrato, ainda não executados por determinação do marco.

A geração de produtos continua bloqueada: faltam persistência e revalidação de evidência atual do gate, cópia física do host e módulos, resolução e cópia dos pacotes de plugins e adaptação dos testes de geração. Nenhum gate foi aprovado nesta execução.

Nesta etapa, o manifesto passou a `candidate` e o recibo Core foi vinculado às ferramentas e fontes dos runtimes. O contrato inclui compilação da estrutura copiada e recusa serviços executáveis no registry. Testes, builds, matriz e gate não foram executados nesta etapa; a rodada focada e os marcos posteriores permanecem pendentes.

Na rodada posterior única do gate Forge → Core, a conciliação Forge e a verificação das projeções passaram. A etapa Core falhou no teste da home por resolver o caminho a partir do diretório Forge; a suíte Core restante não foi executada. Corrigido o caminho, a repetição isolada do contrato do host passou (9 testes, incluindo compilação do host copiado). O gate não foi repetido e não há aprovação gravada por esta rodada. A regressão do snapshot confirma que sessões voláteis são ignoradas sem seguir links e que links em fontes continuam bloqueados.

**Resultado final informado em 2026-12-08:** após a exclusão do estado temporário `.orbit/sessions` do fingerprint e a correção da base do teste da home, `node tools/orbit/cli.mjs core verify --run` concluiu com `verificationStatus=passed`. Forge conciliou compatibilidade e projeções nos quatro runtimes sem diagnósticos; Core aprovou o contrato do host em 9/9 e registrou 395 testes unitários aprovados e 3 ignorados por requisitos de banco, sem falhas. `shared check` passou. O recibo local informado registra Core API `1.0.1` e fingerprint `ff386426fe951022d8224e394b14a53d7b639921e49b3008913dcfdbef3cdd13`. Este resultado supera a ausência de aprovação da rodada anterior, preservada acima como histórico; não foi repetido nesta atualização.

O gate aprova somente o escopo verificado do scaffold e da compatibilidade Forge → Core. Permanecem pendentes as demonstrações funcionais ponta a ponta e os demais critérios do goal; o resultado não comprova esses fluxos nem encerra o goal. As pendências de implementação registradas nas etapas anteriores descrevem o estado daquelas etapas e não substituem uma revisão do estado atual.

### Arquivamento com revisão otimista — revisão local

A mutação de arquivamento e restauração usa `RETURNING id` e conserva a condição de `card_revision`; ausência de linha permanece conflito. Nesta revisão local, o teste unitário focado passou (1/1), o typecheck da API Workspace passou e a verificação de contratos de plugins passou nos quatro runtimes. Segundo a evidência funcional fornecida no cartão, restauração e arquivamento autenticados retornaram 201, o histórico preservou três revisões e o cartão temporário permaneceu arquivado sem execução de código.

O conflito HTTP com revisão divergente e estado inalterado não foi verificado nesta revisão: o acesso a serviços está vedado nesta execução. O teste unitário cobre o retorno sem linha, mas não comprova o endpoint nem concorrência real. A matriz completa e o gate Forge → Core não foram executados nesta revisão; o goal permanece ativo.

### Reconciliação contextual — execução parcial

Na execução local deste cartão, o endpoint em `workspace/app/apps/api/src/main.ts` passou a validar o plano e as revisões dos cartões afetados no quadro e ambiente autorizados antes da primeira operação. A aplicação sequencial para após uma falha e registra resultado parcial; a validação prévia não elimina concorrência posterior, para a qual permanecem as verificações por operação.

Os testes existentes `codex-ide.spec.ts` no Workspace passaram (10 aprovados, 1 ignorado) e `forge-gateway.spec.ts` no Forge passou (4 aprovados), sem provider real. TypeScript das duas APIs e lint do arquivo alterado passaram. Esses testes não cobrem a nova pré-validação do endpoint. A integração PostgreSQL não foi executada: `DATABASE_URL` de teste ausente e acesso a serviços externos vedado.

A expansão seletiva das descrições longas, sua revisão integral e os testes correspondentes continuam pendentes. O bloqueio existente permanece: nenhuma alteração ou arquivamento de candidato truncado é aceito. Não houve medição de tokens faturados nem estimativa nova de tamanho de contexto. O cartão não está concluído; não foram executados matriz ampla ou gate Forge → Core neste marco.

### Reconciliação Workspace → Forge: expansão seletiva (8 dezembro 2026)

A segunda proposta recebe descrições integrais de até 20.000 caracteres somente dos candidatos truncados inicialmente propostos para alteração ou arquivamento. O índice inclui esses candidatos mesmo quando a revisão ampla não foi acionada. Forge e Workspace exigem confirmação estruturada dos IDs lidos e das descrições propostas com conteúdo preservado; alterações apenas de título e arquivamentos exigem confirmação de leitura. A validação integral do plano antecede as operações; releitura e autorização detectam mudanças de revisão, estado e elegibilidade antes da aplicação. A revisão semântica permanece dependente do revisor, não de comparação determinística de conteúdo.

Evidências deste run: `codex-ide.spec.ts` passou com 11 testes e um ignorado; `forge-gateway.spec.ts` passou com cinco testes, sem provider real. Lint direcionado dos arquivos alterados, TypeScript das APIs Workspace e Forge e `git diff --check` dos arquivos de escopo passaram. Integração PostgreSQL não executada porque `DATABASE_URL` não estava definida. A matriz ampla e o gate Forge → Core não foram executados conforme o escopo deste cartão. Os testes do helper validam planos inválidos, duplicados e IDs ausentes; não simulam o endpoint completo nem provam concorrência transacional.

### Goal E2E reconciliação TEST-d5f5f4b1

Segundo a evidência informada do fluxo browser autenticado Workspace → Forge com provider real, distinto da antiga fixture browser de 2026-12-08, a reconciliação apenas `cf48f625-ebe2-4650-9804-1df3027209be` atualizou o card `TEST-d5f5f4b1` de v3 para v4, com `execute_requested=false` e zero `card_runs`.

No modo direto, a reconciliação `276f608f-85a7-43bd-b48e-1231c7feb4d3` concluiu com `execute_requested=true`, atualizou o mesmo card de v5 para v6 e preservou o marcador `TEST-d5f5f4b1`. Ela criou exatamente um `card_run`, `645984cf-dfa3-42f7-bf90-918b1a61c936`, com status e etapa `success`, usando a chave `codex-console:276f608f-85a7-43bd-b48e-1231c7feb4d3:e45d1d44-95ac-4b37-91e8-c7816bb2a8b5`.

O histórico autenticado `GET /codex-ide/reconciliations?environmentId=orbit` retornou o run vinculado à mesma reconciliação. Após recarregar a página e reabrir o painel, o balão v5 → v6 apareceu antes dos logs reais do Forge, e o estado terminal e os logs foram recuperados sem novo POST. A evidência relata zero erros de página e apenas um run novo. O fluxo limitou o `write_scope` a este relatório.

Os dois modos e o replay do histórico estão demonstrados apenas nos cenários descritos; o diff consultável em modal para esse cartão e a homologação dos demais cenários e capacidades permanecem pendentes. A paridade geral e a E2E completa deste goal não estão aprovadas; os resultados acima são relatos da sessão autenticada, não uma verificação independente nesta execução.

Conforme o escopo da demanda, nenhum teste foi executado e nenhum código de produto foi alterado nesta execução.

### Vínculo do run direto à reconciliação

Segundo a evidência autenticada informada, a reconciliação `c2ece163-b30c-4aef-95e0-a9ef935106b5` concluiu em modo direto e alterou o cartão de v4 para v5; o run Forge `f06dd9df-0747-486b-8bbc-afaace884d71` concluiu com logs, mas sua chave continha o ID temporário `efeee5d5-ff1c-4c4c-acff-b9b0bfdb6bb0`. A consulta do histórico, que usa o ID persistido da reconciliação, retornou `runs` vazio. A causa era a leitura do estado React antes de a mensagem recém-inserida estar disponível.

O despacho recebe agora o ID persistido diretamente, sem fallback para ID temporário; uma ausência bloqueia o envio. A chave por reconciliação e cartão permanece estável em retry, e a identidade da mensagem também é preservada ao recuperar o histórico. Runs legados com chave temporária não são retroassociados quando não há associação inequívoca. O teste unitário focado passou (1/1), assim como lint dos arquivos TypeScript alterados e typecheck Web. Naquele marco não houve teste autenticado de reabertura após a correção nem verificação de duplicação no banco; esses resultados não eram inferidos do teste unitário. A evidência autenticada posterior da reconciliação `276f608f-85a7-43bd-b48e-1231c7feb4d3`, registrada acima, supera essa observação para o cenário de reabertura e registra exatamente um run novo.
### Plugins herdados em execuções Codex isoladas do Forge

Conforme o diagnóstico informado para esta demanda, runs anteriores falharam ao carregar o MCP Canva com OAuth `invalid_token`, mesmo com `mcp_servers={}`. Um CLI efêmero read-only com `--disable plugins --ignore-user-config --sandbox read-only -c mcp_servers={}` respondeu `OK`. O evento do provider informou 13.615 tokens de entrada, dos quais 12.032 em cache, e 5 de saída: consumo de diagnóstico, não evidência de economia.

O executor técnico isolado agora inclui `--disable plugins` antes do prompt, preservando o `CODEX_HOME`, a configuração MCP vazia e os limites de sandbox e autorização. O caminho não isolado e o planejamento não foram alterados. A montagem completa do argv foi verificada para escrita e leitura isoladas e para o caminho não isolado: **2/2 testes** de `isolated-execution-policy.spec.ts` passaram; lint direcionado dos três arquivos de execução e TypeScript da API Forge passaram. `impact` foi consultado; os checks amplos recomendados não foram executados por restrição expressa do cartão.

Após a atualização da conta Codex, o run Forge `cdb5faf8-e783-4056-880a-87ceab977264`, no card `cb6b416e-1b59-4a64-8c8a-dca1c00ccd4f`, com agente `forge-reconciler` e executor `codex`, concluiu com `success` após implementar `--disable plugins` no executor técnico isolado. O resultado informado registra dois testes focados aprovados, lint direcionado, TypeScript da API Forge e `git diff --check` aprovados, com o caminho não isolado e o planejamento preservados. Essa evidência não constitui prova de deploy ou publicação; as demais pendências da matriz completa e do goal permanecem abertas.

### Reconciliação compartilhada da política MCP

A correção anterior ficou somente nas três projeções Forge, causando `local-drift` frente a `@orbit/core-source` 1.17.181. A comparação confirmou apenas a extração de `codexExecutionArgs`, a inclusão de `--disable plugins` na política isolada e o teste correspondente. Essas alterações foram incorporadas à fonte canônica; o plano read-only posterior limitou as alterações às projeções previstas, metadados de versão e quatro locks, sem outras fontes. O pacote foi elevado para 1.17.182 e sincronizado nos runtimes dev, prod, gastro-oceanica e rumo.

`shared check` passou sem diagnósticos; os hashes dos três arquivos coincidem entre fonte e quatro projeções. Os dois testes de `isolated-execution-policy.spec.ts` passaram em uma execução no Forge, cobrindo argumentos isolados e não isolados e bloqueio de efeitos externos. `impact` foi consultado. A identidade das cópias confirma a compatibilidade de conteúdo entre projeções, mas não substitui validação funcional completa: matriz ampla, gate Forge → Core, typecheck, lint e provider real não foram executados nesta conciliação, conforme o escopo do cartão.

### Diff de run real no modal do Workspace

Segundo a evidência informada, `codex-ide-diff.browser.spec.ts` passou **1/1** com `ORBIT_BROWSER_HISTORY_BOARD_ID=046c6642-5b22-41fc-a764-a33407dbcdb3`, cartão `cb6b416e-1b59-4a64-8c8a-dca1c00ccd4f` e run `bb2dc1d9-bd4c-44b0-98cf-2f42564ed8bb`. A fixture usou sessão ROOT assinada e API/Web locais, abriu o quadro e o histórico verdadeiro do cartão, encontrou o run e recebeu `GET /execution/runs/{id}` 200. Verificou SHA-256 e evidência `available` com caminho de arquivo e conteúdo, abriu **Revisar diff da execução** no modal e registrou zero erros de página.

A evidência demonstra acesso visual autenticado pelo histórico do cartão para esse run. Não comprova o modal por cada origem (console Codex e card), teclado e restauração de foco nesse fluxo, revisão geral Git ou paridade total. O diff do cartão específico citado no goal E2E acima permanece pendente. Nenhum teste foi executado nesta atualização documental.

## Inventário autenticado entre ambientes

A observação autenticada anterior mostrou Workspace com catálogo live e rejeição nos demais runtimes ativos: os segredos JWT são independentes e a chamada encaminhava o token do Workspace. A implementação substitui esse encaminhamento por HMAC de serviço com audiência por runtime, validade curta e acesso limitado a `GET /plugins` local. A verificação funcional com ROOT depende da configuração externa do segredo e permanece pendente; nenhum inventário foi atualizado nesta execução.

Evidências locais: três testes focados de assinatura e chamada do Workspace passaram; o teste focado do guard também passou. Typecheck da API Workspace, `shared check`, consulta de impacto e `git diff --check` passaram. A primeira tentativa do teste do guard falhou por falta de `TSX_TSCONFIG_PATH`; repetida com a configuração da API, passou. Matriz ampla e gate Forge → Core não foram executados conforme o escopo deste cartão.


### Auditoria semântica de tipos — escopo corrigido

A auditoria do acervo inclui cartões já tipados e é somente leitura; sugestões só entram na classificação manual por escolha explícita e aplicação confirmada. O Forge disponibilizou `audit_card_types` no card `67136638-b639-4b08-b6f4-d036d2103e67`, run `5ab2cdb5-bf2d-46bf-92d6-9292407b3c74` (referência informada pela demanda; não reexecutada aqui). A implementação Workspace desta execução adiciona lotes de até 20, validação de fingerprint e resposta, e seleção na prévia. O identificador do run atual não foi fornecido; não se atribui evidência a um identificador inventado.

Evidências locais: teste focado de API 9/9 e typechecks API e Web do Workspace passaram. A reconciliação de plugins falhou porque `CardTypesPage.tsx` é projeção de `@orbit/ui-source` com alteração local; a fonte canônica e demais projeções estão fora do escopo de escrita autorizado. A matriz completa e o gate Forge → Core não foram concluídos; a validação Core fica bloqueada pela falha Forge. Não houve auditoria real em cartões Gastro nem migração de dados. A revisão funcional em navegador e a reconciliação da fonte compartilhada permanecem pendentes.
# Desativação de plugins Codex no executor compartilhado

Em 2026-12-08, `codexExecutionArgs` passou a incluir `--disable plugins` também no modo compartilhado; o modo isolado já continha a opção. O teste compara os argumentos completos nos dois modos, com e sem escrita, preservando as políticas existentes. `@orbit/core-source` recebeu patch de `1.17.183` para `1.17.184`. A reconciliação restrita ao pacote Core sincronizou as quatro projeções e locks; a comparação dos dois arquivos com a fonte passou nos quatro runtimes, e uma nova prévia da reconciliação Core não apresentou alterações nem diagnósticos.

O teste direcionado Forge passou (2/2) e o typecheck da API Forge passou. O `shared sync --write` global foi bloqueado por alteração independente preexistente em `workspace/app/apps/web/plugins/card-layouts/CardTypesPage.tsx`, fora do escopo autorizado. Após a reconciliação restrita, `shared check` e `verify-plugin-compatibility.mjs` falharam pela mesma divergência de `@orbit/ui-source`; portanto, não há aprovação global de ausência de drift nem de compatibilidade. A matriz completa e Core não foram executados, conforme o cartão.

Segundo a evidência informada no cartão, o run `c3602609-ad70-46a9-8daf-22e656fd775f` iniciou thread/turn sem evento de erro ou conclusão e terminou com status de supervisor 125; o `CODEX_HOME` consultado então indicou sessão autenticada. A causa do encerramento permanece desconhecida: a ausência anterior da flag no modo compartilhado é um fato de código, não prova de causa, e não há evidência para atribuí-lo a falha de login. Não foi executado novo run Codex nesta ação.

### Conciliação da auditoria semântica no pacote UI

Em 2026-12-08, a validação da conciliação já aplicada foi executada sequencialmente, sem alterar fontes ou sincronizar projeções. Os seis comandos terminaram com código 0:

| Verificação | Resultado observado |
| --- | --- |
| `npm run orbit -- shared check` | Passou sem atualizações, locks pendentes ou diagnósticos; `@orbit/ui-source` 1.4.112. |
| `node scripts/verify-plugin-compatibility.mjs` | Passou: contratos alinhados e verificações funcionais de produto em quatro runtimes. |
| Typecheck Web Forge | Passou sem saída de erro. |
| Typecheck Web Workspace | Passou sem saída de erro. |
| Typecheck Web Gastro Oceânica | Passou sem saída de erro. |
| Typecheck Web Rumo | Passou sem saída de erro. |

Cada typecheck usou `node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/web/tsconfig.json` na raiz da respectiva aplicação. Esses resultados substituem as falhas de drift e compatibilidade globais registradas nas etapas anteriores, dentro do escopo dos checks executados. Não comprovam auditoria real do acervo Gastro, migração de dados, revisão editorial dos casos mistos ou incertos, nem o fluxo funcional no navegador. Matriz completa, suíte completa, Core e browser não foram executados neste cartão.

### Versões do scaffold Core

Em 2026-12-08, o manifesto do scaffold foi alinhado às fontes canônicas: Core `1.17.184` e UI `1.4.112`. Os demais metadados do scaffold foram preservados. `impact` foi consultado; seu resultado incluiu alterações preexistentes no checkout e recomendações conservadoras para esse conjunto.

`npm run orbit -- shared check` passou sem atualizações, locks ou diagnósticos. O comando solicitado `node --import tsx --test tools/orbit/core-environment.test.mjs`, executado na raiz, falhou porque `tsx` não está disponível ali; o mesmo teste executado a partir de `forge/app` passou (1/1). `npm run orbit -- core verify --run --no-receipt` passou: Forge conciliou contratos e projeções nos quatro runtimes antes de Core; o contrato do scaffold passou (9/9) e os testes Core passaram (398 aprovados, três ignorados). A opção `--no-receipt` evitou escrita fora do escopo autorizado; portanto, não foi produzido recibo persistente de aprovação. A matriz completa dos quatro runtimes não foi executada nesta alteração.


### Histórico de execução de cartão arquivado

A causa confirmada era a autorização estrita de `cardBoard` chamada por `runDetail` antes da leitura do run. A leitura de run existente agora usa opção explícita para histórico arquivado, mantendo associação ao quadro, tipo e bloqueio do cofre; cancelamento e demais caminhos de escrita preservam a autorização estrita. O estado terminal continua local; runs ativos conservam a sincronização existente.

O teste focado no Workspace passou (1/1), exercitando a implementação real de autorização com cartão ou lista arquivados, membro autorizado, ator sem acesso, cofre, tipo inválido, enqueue e cancelamento, além de logs, outputs e freshness persistidos. O comando inicialmente tentado com `node_modules/.bin/tsx` na raiz falhou porque o binário não existe nesse checkout; a repetição com o binário instalado no Workspace passou. A projeção compartilhada `@orbit/core-source` 1.17.187 passou no `shared check`.

A primeira pré-verificação do gate foi bloqueada pela versão antiga no manifesto do scaffold; a referência foi corrigida. Na segunda tentativa, a conciliação Forge passou nos quatro runtimes, as projeções passaram e o contrato do scaffold passou em 9/9. A etapa de testes Core foi interrompida ao identificar testes que manipulam estruturas Git, vedadas nesta execução; o gate completo não foi aprovado. Não houve E2E autenticado do console e modal: a execução proíbe leitura de credenciais. A sincronização e deduplicação dos eventos ativos não foram comprovadas nesta rodada. A evidência de navegador anterior neste relatório não comprova o caso arquivado corrigido. O relatório foi atualizado localmente; não houve envio de evidência ao Forge nem alteração de cartões, pois esta execução não dispõe de autorização para usar credenciais.

Na execução posterior autorizada para fixtures Git temporárias, `npm run orbit -- core verify --run` concluiu com código 0. A conciliação Forge e a verificação das projeções passaram nos quatro runtimes; o contrato do scaffold passou em 9/9 e os testes Core registraram 400 aprovados, zero falhas e três ignorados. O gate terminou com `verificationStatus: passed` para `@orbit/core-source` 1.17.187 e gravou o recibo em `.orbit/validations/core-latest.json`. Esse resultado substitui a interrupção do gate relatada acima, mas não comprova os cenários E2E e de sincronização ativa que continuam pendentes.

Em 2026-12-08, uma invocação in-process do handler `CardExecutionController.history`, com JWT ROOT, `AccessService`, `FeaturesService`, `CardExecutionService` e PostgreSQL reais do Workspace, retornou o run `645984cf-dfa3-42f7-bf90-918b1a61c936` com status `success`, 18 logs, um output e freshness `stale`, enquanto o cartão `e45d1d44-95ac-4b37-91e8-c7816bb2a8b5` permanecia arquivado. Essa evidência comprova a autorização do handler e a leitura dos dados reais, mas não equivale a uma chamada HTTP nem ao replay visual no navegador. O processo HTTP ativo ainda usa o build anterior e responde 409; o replay visual deste cartão no console e no modal permanece pendente de ativação controlada do build atualizado. O teste anterior do modal usou outro run e não cobre este cartão arquivado.

Em 2026-12-08, a leitura `GET /cards/:id/execution` passou a autorizar explicitamente histórico de cartão ou lista arquivados, com os mesmos controles de quadro, tipo e cofre usados por `runDetail`. Escritas e execução mantêm autorização estrita. O teste focado no Workspace passou (1/1), cobrindo runs e outputs preservados, freshness, cartão e lista arquivados, negativa de acesso, quadro fechado, cofre, tipo inválido, enqueue e cancelamento. A fonte `@orbit/core-source` foi atualizada para 1.17.188 e projetada nos quatro runtimes; `shared check` e compatibilidade de plugins passaram. O gate Forge → Core completo não foi executado nesta ação: sua suíte inclui criação de repositórios e commits temporários fora da raiz, incompatível com as restrições de escrita e metadados Git desta execução. O recibo anterior refere-se à versão 1.17.187 e não aprova esta versão. A sincronização de runs ativos não foi comprovada novamente.

A evidência in-process real citada acima cobre `runDetail`, não a lista `details` nem HTTP ou navegador. O processo HTTP ativo ainda usa o build anterior; o replay autenticado do cartão arquivado no console e a abertura do diff no modal continuam pendentes de ativação controlada do build atualizado. Não houve reinício, deploy ou alteração de dados históricos. Este relatório foi alterado localmente; a publicação de evidência no Forge não foi realizada, pois o acesso a credenciais e serviços externos está vedado nesta ação.

Em 2026-12-08, `npm run orbit -- core verify --run` foi executado uma única vez e terminou com código 0 e `verificationStatus: passed` para `@orbit/core-source` 1.17.188. A conciliação Forge e a verificação das projeções passaram; o contrato do scaffold passou em 9/9 e os testes Core registraram 403 testes: 400 aprovados, zero falhas e três ignorados. O recibo foi gravado em `.orbit/validations/core-latest.json`, com timestamp `2026-12-09T01:01:54.859Z`. Este resultado atualiza o gate da versão 1.17.188; não comprova o replay autenticado no navegador nem a sincronização de runs ativos, que permanecem pendentes conforme descrito acima.

Em 2026-12-08, a compilação observada do Workspace foi bloqueada por oito usos de `any` nas assertions do teste de histórico arquivado. O teste agora usa um predicado com `unknown` e narrowing por `HttpException` antes de verificar o status, preservando os cenários. ESLint do spec passou nos quatro runtimes e o teste direcionado no Workspace passou (1/1). As primeiras tentativas usaram diretório de configuração incorreto para ESLint e omitiram o tsconfig no teste; foram corrigidas e repetidas com sucesso.

A fonte e as quatro projeções têm o mesmo SHA-256 `6f1112b1b3c5131d9df85890feb546e14e34b6fcb439f8498498b589f94ea6d7`. O `shared sync` em prévia identificou somente essas projeções, mas recusou publicação sem aumentar a versão e atualizar os locks; ambos estão fora do escopo autorizado. As projeções foram copiadas para os caminhos autorizados e `shared check` confirmou ausência de diferenças entre arquivos, porém falhou com `version-not-bumped` nos quatro runtimes por causa dos locks existentes. O gate Core não foi repetido por instrução expressa. Não foi comprovada a compilação natural do watcher nem realizado HTTP autenticado ou navegador nesta ação; o acesso a credenciais e serviços externos está vedado. Nenhum serviço ou dado histórico foi alterado.

### Evidências adicionais do histórico arquivado — 2026-12-08

Os cinco specs, na fonte Core e nas quatro projeções, têm SHA-256 idêntico. O teste focado e o lint já aprovados não foram repetidos nesta rodada. O TypeScript do Workspace passou e `npm run build -w apps/api` passou, incluindo lint. A API Workspace foi reiniciada pelo watcher após autorização de reinício existente, e `/health` respondeu 200.

Com sessão ROOT, `GET /cards/e45d1d44-95ac-4b37-91e8-c7816bb2a8b5/execution` e `GET /execution/runs/645984cf-dfa3-42f7-bf90-918b1a61c936` responderam 200. Essa evidência HTTP atualiza o estado anterior registrado acima, quando o processo ainda atendia o build antigo.

O E2E no navegador passou 1/1 para o cartão ativo `91777a0a-547a-4318-a04c-6797732830d0` e o run `9a9b6c46-51c4-4406-86ef-665a31c78e64`, validando hash SHA-256, arquivo e modal. O cartão arquivado abre em uma prévia somente leitura; esse E2E não comprova a abertura do modal de diff para cartões arquivados.

### Correção posterior: E2E do histórico arquivado

A prévia do cartão arquivado agora inclui `DevelopmentHistory` somente leitura. Segundo a evidência desta sessão local, o E2E autenticado real executado após essa mudança passou **1/1** no quadro `046c6642-5b22-41fc-a764-a33407dbcdb3`, com o cartão arquivado `e45d1d44-95ac-4b37-91e8-c7816bb2a8b5` e o run `645984cf-dfa3-42f7-bf90-918b1a61c936`. O teste abriu a lista de execuções, obteve o run solicitado, chamou o endpoint da execução e abriu **Revisar diff da execução** em modal, validando hash, arquivo e ausência de erros JavaScript. Essa evidência atualiza a pendência de replay visual do cartão arquivado registrada acima.

Os typechecks da API e da Web e o lint dos arquivos alterados passaram no run Forge `94716f16-de22-477c-852f-4514f5c58181`, conforme a evidência informada. Esta atualização documental não constitui publicação ou deploy.

### Reavaliação autenticada do inventário de tipos — 2026-12-08

Conforme a reavaliação autenticada informada, `/card-types/migration-preview` retornou 451 cartões totais, dos quais 451 foram preservados como já classificados, zero estavam a classificar e zero eram unresolved. Nenhuma migração ou escrita foi executada.

No escopo ativo, uma leitura READ ONLY do banco confirmou 336 cartões em quadros canônicos: Gastro 269, Workspace 54, Forge 8 e Rumo 5. Todos os 336 possuem `card_type_id` `software-development`; nenhum está sem tipo. A prévia geral também lista Adope, Safdoulas, Suindá e Semente, que não foram alterados e permanecem fora do escopo.

Essa evidência confirma a cobertura do campo de tipo nos quadros ativos, mas não substitui a auditoria semântica item a item, que continua pendente. O goal permanece ativo; não foi declarada migração semântica total.

### Atualização de evidências — 2026-12-08

Conforme as evidências informadas, os pacotes compartilhados foram atualizados e sincronizados para `@orbit/core-source` 1.17.189 e `@orbit/ui-source` 1.4.113. A exportação de `DevelopmentHistory` foi promovida do diff local para a fonte canônica. `shared check`, a verificação de compatibilidade e `git diff --check` passaram nos quatro runtimes ativos. Nenhum teste ou gate Core foi executado nessa conciliação; o gate Core para 1.17.189 e a matriz final permanecem pendentes.

A prévia autenticada da migração de tipos retornou 451 cartões no total: 451 preservados como já tipados, zero a classificar e zero unresolved. Uma leitura READ ONLY confirmou que os 336 cartões dos quadros ativos estão tipados como `software-development`: Gastro 269, Workspace 54, Forge 8 e Rumo 5. Não houve escrita. A prévia geral enumera também Adope, Safdoulas, Suindá e Semente; nenhum dado desses quadros foi alterado e eles permanecem fora do escopo. A cobertura do campo não comprova revisão semântica card a card, que continua pendente.

### Gateway de rastreios e ambientes arquivados — 2026-12-09

A associação da rota operacional no Forge foi direcionada ao plugin `external-project-spider`; o guard de credencial permanece inalterado. Safdoulas, Suindá e Adope foram retirados do catálogo ativo e da allowlist de units, com IDs reservados contra descoberta automática. Testes direcionados do guard, associação, catálogo e rejeição de units passaram; TypeScript das APIs Forge e Workspace e `scripts/verify-plugin-compatibility.mjs` passaram.

A verificação HTTP autenticada e os reinícios não foram executados nesta execução: a instrução da ação proíbe ler credenciais ou contatar serviços externos. A matriz completa dos quatro runtimes e o gate Forge → Core permanecem pendentes; portanto, não há aprovação funcional ou de integração declarada.

### Auditoria semântica de tipos: retomada e limite de escopo (2026-12-09)

O gateway Forge do card `67136638-b639-4b08-b6f4-d036d2103e67`, run `5ab2cdb5-bf2d-46bf-92d6-9292407b3c74`, é a evidência informada da entrega anterior. Nesta retomada, o Workspace encaminha a descrição limitada do quadro como dado não confiável, incluída no fingerprint da prévia; a auditoria permanece read-only e a aplicação exige escolha e confirmação. O classificador recebe o propósito do quadro junto ao conteúdo, preservando casos mistos ou incertos sem sugestão. Não se executou auditoria real Gastro nem migração de dados. O run desta retomada não foi informado.

Segundo o recibo informado, o run `6f36b41f-b189-469a-8049-6a6d7ef541ae` foi interrompido após o systemd identificar OOM killer no cgroup da API Forge durante verificações paralelas; o heartbeat expirou e o serviço reiniciou automaticamente. O marcador físico foi arquivado com SHA-256 `c81870f1f302c1e90714c61efe8fdae47299ccb6a8d91d1f0896bebaf9574ab9`, sem rollback de arquivos. Esta retomada executou verificações sequencialmente e não reiniciou serviços.

Resultados desta retomada: teste `card-types.spec.ts` Workspace 9/9; teste filtrado `card type audit validates` Forge 1/1; `dev-watch.spec.ts` Forge 2/2; typechecks API Workspace, Web Workspace e API Forge passaram. As primeiras tentativas dos testes Workspace e dev-watch usaram, respectivamente, diretório e executor incorretos; foram repetidas com `tsx` na configuração da API e passaram. A verificação `node scripts/verify-plugin-compatibility.mjs` falhou: `workspace/app/apps/web/plugins/card-layouts/CardTypesPage.tsx` diverge da projeção canônica. A fonte `@orbit/ui-source` e as demais projeções não estão no escopo de escrita autorizado; a reconciliação Forge e o gate Core não estão aprovados. Não se executaram `shared check`, matriz completa, browser ou gate Core nesta retomada. As evidências não comprovam comportamento integrado em navegador ou classificação semântica de dados reais.

### Consolidação da auditoria semântica na UI compartilhada — 2026-12-09

A implementação do Workspace foi promovida para `@orbit/ui-source` 1.4.114 e projetada nos quatro runtimes ativos. A página mantém a migração dependente da prévia autorizada e só apresenta a auditoria quando a API confirma a validação da rota de auditoria; a consulta de capacidade usa solicitação inválida, rejeitada antes do gateway de IA. Após aplicar a migração, resultados anteriores de auditoria são limpos. A ausência de qualquer capacidade mantém a página de tipos utilizável.

O plano de sincronização apontou somente os quatro arquivos e locks autorizados; a divergência preexistente do Workspace foi reconciliada com a fonte antes da sincronização. `shared check` e `scripts/verify-plugin-compatibility.mjs` passaram. TypeScript da Web passou em Forge, Workspace, Gastro Oceânica e Rumo, em série. Um teste local em memória do componente, com APIs simuladas, passou nos três cenários: prévia ausente, auditoria ausente e ambas disponíveis; não é teste em navegador nem exercita serviços reais. Não foram executados a matriz completa, o gate Core ou auditoria de cartões, conforme o escopo desta correção; eles não estão aprovados por esta evidência.

### Bloqueio de execução por tipo — 2026-12-09

O enqueue do Core exige `software-development` para novas execuções e verifica novamente o tipo na transação. A fonte `@orbit/core-source` 1.17.191 foi sincronizada nos quatro runtimes ativos. Passaram `shared check` e o teste focado de enqueue no Forge; o typecheck da API Forge e a verificação de compatibilidade de plugins passaram antes da última alteração, restrita ao teste e à versão do pacote. A matriz completa e o gate Forge → Core não foram executados: incluem testes e artefatos fora do escopo de escrita autorizado; portanto, permanecem pendentes de aprovação.

Conforme evidência informada da auditoria read-only do quadro Gastro, foram avaliados 269 cartões: 185 consistentes, 45 divergentes com sugestão `business-management`, 37 incertos e 2 mistos. Nenhuma classificação foi aplicada; as divergências e os casos incertos ou mistos permanecem pendentes de revisão.

### Persistência da auditoria semântica — Fase 1

A auditoria Gastro informada abrangeu 269 cartões: 185 consistentes, 45 divergentes com sugestão `business-management`, 37 incertos e 2 mistos. Nenhuma classificação foi aplicada. Esses números são evidência informada, não uma nova execução da auditoria nesta alteração.

O Workspace passa a registrar eventos de auditoria e resolução manual; o reaproveitamento exige revisão, contexto e tipo observado iguais. A resolução é registrada na mesma transação da classificação manual. Esta fase não altera tipos automaticamente nem revisões de conteúdo; o Core ainda não consulta a triagem e não há evidência de bloqueio de execução por ela.

Validação local: `card-types.spec.ts` passou 9/9 e o typecheck da API Workspace passou. A migração e a saúde do banco não foram verificadas: o migrador carrega configuração por dotenv e pode gerar backups e entregas externas, incompatíveis com as restrições desta execução. A aplicação da migration versionada e a verificação de saúde permanecem pendentes. Matriz completa, Core e browser não foram executados conforme o escopo.

### Triagem semântica na execução do Core — 2026-12-09

A fonte compartilhada inclui a migration 239 e a verificação da última auditoria antes da preparação e dentro da transação de enqueue, com bloqueio de quadro seguido de cartão e preservação do replay por request_key. A distribuição `@orbit/core-source` 1.17.194 foi sincronizada nos quatro runtimes ativos. Nenhuma migration foi aplicada nesta execução; a tabela precisa existir no banco antes da ativação deste código.

Validações em série: `impact` concluído; teste focado `execution.spec.ts` no Forge passou (11 testes); typecheck da API Forge passou; `shared check` passou; `scripts/verify-plugin-compatibility.mjs` passou para quatro runtimes. Não foram executados milestone, matriz, gate Core, navegador ou migration, conforme escopo. Os testes cobrem a decisão semântica e replay inicial, mas não comprovam concorrência no banco nem replay concorrente.

Limite de concorrência: a auditoria automática existente insere eventos sem adquirir os locks de quadro/cartão usados pelo enqueue. Um evento pode ser inserido após a leitura transacional e antes do commit; a garantia de serialização com essas gravações não está comprovada e exige alteração do escritor fora do escopo autorizado. A entrega não deve ser considerada aprovada até resolver e testar essa corrida.

### Correção da corrida na auditoria semântica

Após validar a resposta do Forge fora da transação, o Workspace abre transação serializável, bloqueia o quadro e depois os cartões na ordem da migração, revalida o fingerprint e o snapshot completo do lote e grava os eventos antes do commit. Divergências e conflitos de serialização retornam 409 com rollback. O cache continua dispensando a chamada ao gateway.

Validação direcionada: `impact` consultado, `card-types.spec.ts` passou 9/9 e o typecheck da API Workspace passou. O teste cobre ordem dos locks, rollback por snapshot alterado e cache-hit com banco simulado; não comprova concorrência em PostgreSQL. Não foram aplicadas migrations nem reiniciados serviços; matriz e gate Forge → Core não foram executados pelo escopo explícito desta tarefa.

### Retomada adaptável da auditoria semântica

- Falha observada: no lote Gastro de offset 180, o gateway Forge respondeu 503 após cerca de 26 segundos; os primeiros 180 cartões já tinham auditoria persistida. Nenhuma auditoria real foi executada nesta alteração.
- A API aceita `limit` inteiro de 1 a 20, com padrão 20, e offsets inteiros seguros não negativos. O recorte, o cache por revisão/tipo/contexto e a revalidação transacional usam o lote exato; a interface oferece 20, 10 e 5 por página. Nenhum tipo de cartão foi alterado.
- Verificações realizadas em série: `impact`; `card-types.spec.ts` (9 testes aprovados); typecheck da API Workspace; typecheck Web dos quatro runtimes; `shared check`; compatibilidade de plugins; typecheck das demais APIs e lint dos quatro runtimes. Todos passaram, assim como `git diff --check`. A fonte UI foi sincronizada na versão 1.4.115.
- Gate `core verify --run`: bloqueado no preflight por `core-version-mismatch` (versões Core/UI do scaffold desatualizadas); as etapas do gate não foram executadas e não há aprovação Core. O scaffold está fora do escopo desta execução. Não houve migration, reinício ou publicação.

### Atualização das versões do scaffold Core

O manifesto do scaffold foi alinhado às versões das fontes canônicas: Core `1.17.194` e UI `1.4.115`, preservando hashes, inventário e demais metadados. `impact` foi consultado e inclui mudanças preexistentes no checkout.

`npm run orbit -- shared check` passou, sem atualizações, locks ou diagnósticos. O comando `node --import tsx --test tools/orbit/core-environment.test.mjs` na raiz falhou porque `tsx` não está instalado ali; executado a partir de `forge/app` com o caminho relativo ao mesmo teste, passou (1/1). O gate `core verify --run` e a matriz final não foram executados, conforme a reserva expressa para após os demais marcos; esta evidência não os aprova.

### Correção factual: retomada da auditoria adaptável

A implementação da API e da UI está no checkout a partir do run `3dd01994-d585-4e70-ae91-7ab52a8dd25e`, mas esse run terminou `failed`, com “Conflito de autoria na restauração do workspace” e `fileScopeEvidence` indisponível; ele não foi aprovado. A quarentena foi encerrada apenas pelo arquivamento do marcador, com recibo em `/tmp/orbit-write-coordination-1000/recovered/978a9d80-bfa6-4151-b038-81c06b733c6d.recovery.json`, após confirmação de run terminal, filas sem execuções e lock físico exclusivo. Nenhum arquivo foi restaurado ou apagado.

Segundo as evidências informadas após esse run, a auditoria real e persistida do quadro Gastro cobriu 269 cartões: 207 `consistent`, 6 `mismatch` com sugestão explícita `business-management`, 4 `mixed` e 52 `uncertain`. Somente as seis sugestões divergentes foram aplicadas manualmente pela API autenticada do Workspace, com evento de resolução append-only. Naquele momento, o estado confirmado no banco era de 6 cartões `business-management` e 263 `software-development`; os últimos eventos eram 207 `consistent`, 6 `resolved`, 4 `mixed` e 52 `uncertain`. Os 56 casos `mixed`/`uncertain` permaneciam em triagem e bloqueados para execução técnica; sua resolução posterior está registrada ao final. A aplicação reutilizou o cache por revisão, tipo e contexto, sem nova chamada ao modelo. A contagem anterior de 185/45/37/2 permanece acima como evidência histórica substituída.

Checks informados após o run anterior: `card-types.spec.ts` no Workspace passou 9/9; typechecks da API e Web do Workspace passaram; `node tools/orbit/cli.mjs shared check` passou sem drift em Core 1.17.194 e UI 1.4.115; `node scripts/verify-plugin-compatibility.mjs` passou nos quatro runtimes; e `git diff --check` passou. `core verify` somente em modo plano retornou `ok/planned`, sem executar o gate completo, que permanece reservado para o fechamento. Esses checks não foram repetidos nesta correção documental.

Naquela etapa, a validação em browser e a resolução dos 56 casos permaneciam pendentes; veja a evidência posterior ao final. O goal não está concluído.

### Prévia de triagem semântica do acervo

A contagem anteriormente registrada para Gastro é 269 cartões: 207 consistent, 6 resolved, 4 mixed e 52 uncertain, com 56 pendentes. Esta execução não reaplicou auditoria nem alterou classificações ou bancos. A prévia apresenta eventos atuais e pendências, com fingerprint sujeito à alteração da auditoria; a classificação manual continua explícita.

Validação desta etapa: testes direcionados da API, typecheck da API e Web do Workspace, shared check e compatibilidade de plugins. A matriz completa, browser e gate Core permanecem para o fechamento. A cobertura automatizada específica da interface permanece pendente.

### Pré-requisito para reconciliação pós-execução

A exclusão explícita de cartões de origem na reconciliação é um pré-requisito para análise de impacto pós-execução. O gatilho pós-run e o objetivo correspondente permanecem abertos; esta entrega não os implementa.

### Contrato compartilhado da reconciliação pós-run

A etapa UI anterior informou aprovação dos testes focados de browser e PostgreSQL, dos typechecks e da compatibilidade; esta execução não repetiu browser nem PostgreSQL e não altera o alcance dessas evidências. A tentativa anterior de sincronizar o arquivo completo de arquitetura encontrou um bloqueio: ele contém identidade e adaptadores específicos de runtime, que não podem ser sobrescritos por uma projeção comum. A extração do prompt puro era pendente naquele bloqueio; esta alteração a trata separadamente, preservando os adaptadores. Não se afirma aqui aprovação de matriz completa ou gate Core.


### Slices do contrato pós-run — 2026-12-09

Segundo as evidências informadas para o Marco 1, `shared check`, `shared audit` e o teste de arquitetura Forge passaram, este último **4/4**. A fonte pura `packages/orbit-core/src/orbit-architecture-prompt.ts` foi projetada em Forge, Workspace, Gastro Oceânica e Rumo. A conferência nesta etapa encontrou o mesmo SHA-256 na fonte e nas quatro projeções: `b4ef39aecae9589266d02fd9673490777b72efd20599d50cb0ebab0c68bca0eb`.

No Marco 2, a comparação informada dos quatro adaptadores confirmou que somente o literal foi substituído pela reexportação do prompt, preservando os adaptadores de cada runtime; o teste Forge passou **4/4** e `shared check` passou. Nesta revisão documental foram confirmadas as quatro reexportações. Os testes de browser e PostgreSQL e os typechecks aprovados na etapa anterior são evidência anterior, não foram repetidos hoje neste marco documental.

Duas tentativas foram interrompidas: o run `09def94a-6a12-4a50-9402-4131962cf013` encerrou sem drenagem comprovada; o run `af27ede6-6039-45d5-b368-db3002d7e530` perdeu o heartbeat. Os recibos de recuperação e marcadores foram preservados em `/tmp/orbit-write-coordination-1000/recovered/`, respectivamente `fde8d9fe-6db9-4dbb-90d8-8ff053648a54.recovery.json` e `5a9795f7-d92b-4853-876c-5cf7bedabe64.recovery.json`. Os recibos registram verificações de ownership e preservação dos arquivos, sem restauração ou remoção; não estabelecem causa adicional para as interrupções.

Este marco é exclusivamente documental. A matriz dos quatro runtimes e o gate Forge → Core permanecem reservados ao fechamento e não são aprovados por estas evidências; o goal permanece aberto.

### Execução no Forge pelo modal de cartão — 2026-12-09

Segundo as evidências informadas, a implementação do painel **Execução no Forge** pertence ao card de desenvolvimento `95348735-7ebf-448b-88a6-db9f21ce4a7a` e foi executada pelo run Forge bem-sucedido `fc178d7c-fe77-4f89-aa9e-d0c689748766`, com `@orbit/ui-source` 1.4.118. Passaram `shared check`, typecheck da Web Workspace, ESLint focal e verificação de compatibilidade de plugins. O sucesso do run comprova a execução da implementação pelo Forge; por si só, não testa o botão do painel.

O Playwright contra o Workspace real confirmou o botão visível e habilitado, sem erros JavaScript. Em outro fluxo Playwright, com endpoints de execução e reconciliação **simulados**, foram confirmados o envio de `expected_card_revision=3`, polling de logs, chamada de reconciliação e balão linkado com trecho anterior, trecho novo e transição `v1 → v2`. Não houve POST de prompt assistivo nem criação de `card_run` real: a contagem permaneceu 3 antes e depois. Esse teste simulado não comprova execução ou reconciliação real via painel.

As tentativas `835dd2f8-8c3c-429d-a07a-2ed2c2038fdd` (supervisor) e `29e1906c-bb42-414a-82e2-e5a613ca88c9` (cancelada antes de escrita) foram interrompidas e terminaram sem arquivos de produto alterados. Seus recibos foram preservados, respectivamente, em `/tmp/orbit-write-coordination-1000/recovered/f130781b-a26e-473e-844f-22d0703ab000.recovery.json` e `/tmp/orbit-write-coordination-1000/recovered/28801775-c99e-4aa3-842e-240b6795d519.recovery.json`.

Estas evidências foram informadas e não repetidas nesta atualização documental. Não houve deploy ou commit; a matriz integral dos quatro runtimes e o gate Forge → Core não foram executados e continuam reservados ao fechamento. O goal permanece aberto.


### Lint e reconciliação pós-run — 2026-12-09

No teste da API Workspace, os usos explícitos de `any` foram removidos, mantendo as verificações e estreitando resultados `unknown` antes de acessar propriedades. `npm run orbit -- impact --files workspace/app/apps/api/src/plugins/codex-ide/codex-ide.spec.ts` identificou o runtime `prod` e recomendou typecheck, teste afetado e compatibilidade. `npm run build -w apps/api`, em `workspace/app`, passou após corrigir uma primeira falha de TypeScript no estreitamento; o build inclui `npm run lint`. Os três testes focados de Codex IDE, executados com `ORBIT_TEST_RUNTIME=prod TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1` e os arquivos `codex-ide.spec.ts`, `codex-ide.sessions.spec.ts` e `forge-gateway.client.spec.ts`, resultaram em 20 aprovados, nenhum erro e um ignorado por condição de runtime. `node scripts/verify-plugin-compatibility.mjs` passou para os quatro runtimes.

Evidências posteriores corrigem a afirmação anterior de que faltavam handlers HTTP: `workspace/app/apps/api/src/main.ts` contém `POST /codex-ide/reconcile-run` e `GET /codex-ide/reconcile-run/:runId`. Após o lint e o build da API Workspace passarem, o dev-watch recompilou e recarregou a API; o journal registrou o mapeamento das duas rotas e `NestApplication started`. Em HTTP autenticado, sem simulação, POST com objeto vazio retornou 400 `Run inválido` e GET com UUID inexistente retornou 404 `Reconciliação não encontrada`: são respostas da aplicação, não 404 de rota ausente.

O POST do run `654e4e50-f14c-49ff-b06a-5ae7248d3c4a` retornou `blocked` porque `fileScopeEvidence` está truncada, sem persistir reconciliação; o GET subsequente não encontrou registro. O run `fc178d7c-fe77-4f89-aa9e-d0c689748766` também possui evidência truncada (11 arquivos) e não comprova reconciliação concluída. Esse bloqueio funcional permanece aberto; o Playwright simulado descrito acima não comprova o pós-run real nem o E2E completo do modal. As evidências posteriores foram informadas e não repetidas nesta atualização documental. A matriz completa dos quatro runtimes e o gate Forge → Core permanecem pendentes; a entrega integral e a reconciliação pós-run não estão aprovadas.

### Evidência de alterações por hunks

A captura v2 registra hunks textuais completos com três linhas de contexto, hashes dos snapshots integrais e redação antes do armazenamento. O cálculo recusa comparações acima de 4 milhões de células ou 200 mil linhas; o orçamento padrão do artefato continua em 32.000 bytes e o prompt da reconciliação em 20.000 caracteres. Binários, links, redação, estouro de orçamento ou cálculo recusado continuam bloqueando a reconciliação. A captura observa o checkout coordenado, sem excluir escritas externas; não representa um isolamento integral. Evidências v1 íntegras continuam aceitas.

Validação realizada: `impact` consultado; testes focados Workspace de file-scope e codex-ide: 28 passaram, um ignorado por condição de runtime; `shared check` passou após sincronização de `@orbit/core-source` 1.17.198; lint e typecheck da API Workspace passaram; `node scripts/verify-plugin-compatibility.mjs` passou para quatro runtimes. Uma execução inicial dos testes revelou limite de trabalho insuficiente para dois hunks distantes; o limite foi ajustado e os testes afetados repetidos com sucesso. Não foi executada reconciliação pós-run real nem a matriz completa; Core verify final permanece reservado ao fechamento geral.


### Evidência HTTP e recuperação de reserva — 2026-12-09

Segundo as evidências informadas, o run Forge `5fc767cd-c465-4648-a990-10f7e08c2f16` terminou `success` e `current`, na revisão 9, com `fileScopeEvidence` v2 disponível para dois arquivos e sem redação. Passaram os testes focados de Codex IDE e sessões, lint, typecheck da API Workspace e compatibilidade, após correção do typecheck. Um teste foi explicitamente omitido porque altera metadados Git em um repositório temporário; essa cobertura não foi executada.

Na validação HTTP real, o health do Workspace retornou 200. O POST `/codex-ide/reconcile-run` para esse run retornou 201 `review_required`; o contexto registrou `lexical-relational-review/2`, `indexMode=board-wide-fallback`, 66 candidatos indexados e `reviewed=false`. A revisão independente considerou a cobertura insuficiente e nenhuma escrita em cartões foi aplicada. O GET autenticado retornou 200 `review_required`, com balão do cartão preservado na transição 13 → 13. Isso não é reconciliação aprovada.

A reserva anterior `dc8a4ee0-2e78-4e3f-8b1e-3a1a7cb6a8f3`, interrompida por reload anterior da API, foi apresentada pelo GET autenticado como `state=blocked`, `persistedStatus=applying`, por motivo de revisão do quadro. O GET retornou 200 sem alterar a reserva ou tentar replay. Essa evidência cobre a derivação da reserva envelhecida e o fallback inconclusivo sem mutação; não fecha os cenários E2E do console.

A tentativa Forge `9f82d65c-e2d8-4c40-97f8-c54ccddb1212` terminou `failed` com “Supervisor terminou sem comprovação de drenagem”. Segundo o recibo, sob `flock` exclusivo da raiz foram confirmados zero filas ativas, zero locks advisory correspondentes, ausência de descendentes Codex/supervisor e de descritores regulares do projeto abertos pelo owner. O marcador foi movido sem alteração para `/tmp/orbit-write-coordination-1000/recovered/6fb679e2-db32-4958-9c39-365f04b42283.json`; o recibo SHA-256 e as evidências estão em `/tmp/orbit-write-coordination-1000/recovered/6fb679e2-db32-4958-9c39-365f04b42283.recovery.json`. Nenhum arquivo do projeto foi revertido ou apagado. O run subsequente `5fc767cd-c465-4648-a990-10f7e08c2f16` terminou `success`; a causa específica do código 125 permanece sem comprovação.

Estas evidências foram informadas e não repetidas neste marco documental. Browser, matriz completa dos quatro runtimes e gate Forge → Core permanecem pendentes para o fechamento; o goal não está concluído.

### Versões do manifesto do scaffold Core — 2026-12-09

O manifesto foi alinhado às versões atuais das fontes: Core `1.17.202` e UI `1.4.118`. Os hashes, o inventário e os demais metadados foram preservados. `impact` foi consultado para os dois arquivos do escopo.

`npm run orbit -- shared check` passou, sem atualizações, locks ou diagnósticos. Na raiz, `node --import tsx --test tools/orbit/core-environment.test.mjs` falhou porque o pacote `tsx` não está instalado nesse diretório; o mesmo teste, executado em `forge/app` com `node --import tsx --test ../../tools/orbit/core-environment.test.mjs`, passou (1/1). O gate completo `npm run orbit -- core verify --run` e a matriz dos quatro runtimes não foram executados: permanecem reservados ao fechamento após os demais marcos e não estão aprovados por esta evidência.

### Retomada do gate do scaffold Core — 2026-12-09

O plano inicial de `core verify` bloqueou apenas pela versão do manifesto: a fonte canônica estava em `1.17.203` e o scaffold em `1.17.202`. O manifesto foi alinhado a `1.17.203`, preservando Core API `1.0.1`, inventário e hashes. Após consultar `impact`, o plano passou sem blockers; os testes direcionados de scaffold, ambiente Core e gerador executados em `forge/app` passaram **19/19**.

Uma execução de `node tools/orbit/cli.mjs core verify --run` terminou `verificationStatus=passed`: Forge conciliou compatibilidade e projeções em quatro runtimes, sem diagnósticos; o contrato do host passou **9/9** e os testes Core passaram **406**, com **3 ignorados** e nenhuma falha. O recibo autorizado `.orbit/validations/core-latest.json` foi gravado pelo gate com Core `1.17.203`, Core API `1.0.1` e fingerprint `b611bff86e1221ed30b93f042143d84865f9a09fe5c4a951cbfa7ef8f3e22b6b`. Esta evidência aprova o gate e o scaffold avaliado, não os fluxos E2E ou a matriz completa de testes dos produtos; essas validações permanecem pendentes quando exigidas no fechamento geral.

### Revisão da retomada da auditoria semântica — 2026-12-09

Na revisão do estado atual, a fonte canônica `CardTypesPage.tsx` e suas quatro projeções ativas têm SHA-256 `c1fdbc32c0f8e2bfd8c7809f5a43c10b61af76d275f740aad5ef84e4e5502141`. O catálogo confirma os quatro destinos. `shared check` passou para Core 1.17.202 e UI 1.4.118, sem drift; `node scripts/verify-plugin-compatibility.mjs` passou nos quatro runtimes. Os typechecks Web de Forge, Workspace, Gastro Oceânica e Rumo passaram individualmente com `tsc --noEmit --incremental false`. Os testes focados atuais passaram: `card-types.spec.ts` 10/10 e `card type audit validates` no Forge 1/1. Não foi localizado teste permanente específico da página na fonte canônica; o teste em memória descrito na consolidação anterior não foi repetido nesta revisão.

A inspeção identificou que `auditTypes` persiste eventos e justificativas em `card_type_audit_events`; isso deve ser distinguido da consulta de prévia somente leitura. Segundo a evidência informada, o run `a058a2a7-4cce-4af9-aff7-c95370db73c2` sincronizou `CardTypesPage` pela fonte canônica e quatro projeções: passaram `shared check`, compatibilidade, typechecks Web dos quatro runtimes ativos e testes Workspace **10/10** e Forge **1/1**.

Uma consulta GET autenticada e somente leitura ao preview Gastro retornou **269 cartões**: 207 `consistent`, 6 `resolved`, 4 `mixed` e 52 `uncertain`, com zero `mismatch`, `stale` ou `unaudited`. O preview retornou estados e justificativas persistidos; não há evidência de que os resultados desapareçam no reload. Naquele momento, os **56 casos mistos ou incertos** estavam pendentes de triagem. Essa consulta não alterou cartões nem equivale a browser E2E. Nesta atualização documental não foram executados POST de auditoria real, migração, testes, matriz completa, gate Core ou reinício de serviços.

O run `3d5253ae-770e-42fc-b22c-c187bf65203b` informou **6 testes aprovados** para o monitor RAG conforme o `PluginRegistry`: ausência de linha de `ai` em `plugin_settings` significa habilitado; `enabled=false` explícito suprime as métricas; falha de leitura mantém o estado desconhecido e as métricas indisponíveis, sem converter erro em zero. A cobertura informada inclui linha ausente, `false`, `true` e erro, e verifica que `false` e erro não consultam as tabelas RAG. Rumo usa `ORBIT_WORKSPACE_RAG_ENV_RUMO` ou `products/rumo/.env` sob `ORBIT_ROOT_DIR`, aceitando somente `orbit_rumo`; produtos sem IA não são conectados nem consultados para RAG.

A evidência de browser informada para `codex-ide-diff.browser.spec.ts` no Workspace local, Chromium headless e autenticação ROOT, registrou **2/2 aprovados**, sem falhas ou testes ignorados. O teste de console usou respostas de API controladas para revisão da reconciliação, ordem e logs, diff no modal, captura ausente e restauração do histórico sem POST duplicado. O teste de histórico usou API e banco reais para o cartão arquivado `e45d1d44-95ac-4b37-91e8-c7816bb2a8b5` e run `645984cf-dfa3-42f7-bf90-918b1a61c936`, confirmando evidência disponível e hash e abrindo o diff no modal. Isso comprova o histórico real e o modal, mas não os dois modos completos do console com gateway Forge real. Essa evidência anterior não é browser E2E do preview Gastro e não foi repetida nesta atualização documental.

### Resolução posterior da triagem Gastro

Segundo a evidência informada, a triagem dos 56 cartões `mixed`/`uncertain` foi concluída pela tela autenticada `/card-types`, em duas páginas, com seleção manual explícita de `software-development`, sustentada pelo propósito do quadro “Requisitos de desenvolvimento”, sem afirmar como fatos as hipóteses dos cartões. A migração retornou HTTP 201 em cada página e `updated=0`: não alterou tipo ou conteúdo dos cartões.

A consulta posterior somente leitura retornou 269 cartões: 263 `software-development` e 6 `business-management` preservados; 207 `consistent`, 62 `resolved` e zero `mismatch`, `mixed`, `uncertain`, `stale` ou `unaudited`. O browser registrou zero erros JavaScript. A evidência resolve a classificação dos 56 casos, mas não comprova a execução das demandas nem E2E dos dois modos do console com o gateway Forge real. Esses resultados foram informados e não repetidos nesta atualização documental; não houve POST de auditoria, migração, testes, restart, deploy ou operação Git nesta ação.

### Facetas de cartão — execução parcial

A fonte Core e o schema de facetas foram iniciados sem aplicar migration ou alterar dados. O teste isolado `card-facet-store.spec.ts` passou (2 testes); a tentativa de executar `card-layouts.spec.ts` diretamente sobre a fonte falhou na transformação de decorators, sem executar testes. A consulta `impact` indicou matriz conservadora dos quatro runtimes e compatibilidade de plugins. A prévia `shared reconcile` para @orbit/core-source passou, mas prevê escrita em `card-layouts.ts` de Forge, Gastro e Rumo e em `card-layouts.spec.ts` dos quatro runtimes, caminhos ausentes do write_scope explícito. Por isso a reconciliação não foi aplicada. As APIs projetadas, testes de integração/CAS, typechecks, shared check, compatibilidade e gate Forge → Core permanecem pendentes; esta execução não aprova o marco. O Workspace não recebeu extensão parcial que dependa do helper ainda não projetado.

### Fundação das facetas de cartão — 2026-12-09

- Fonte `@orbit/core-source` 1.17.204 reconciliada pelo comando oficial após plano sem conflitos; projeções e locks dos quatro runtimes verificados por `shared check`.
- Migration 240 cria somente schema e triggers, sem backfill; não foi aplicada. Endpoints usam autorização do quadro, revisão por faceta e chave idempotente. A descrição legada permanece intacta; UI, reconciliação e migração do acervo ainda são marcos pendentes.
- Em série, testes direcionados de `card-facet-store` e `card-layouts`: 16 aprovados em cada um dos quatro runtimes; typecheck da API aprovado em cada runtime. O teste de CAS usa um cliente simulado e não comprova concorrência no PostgreSQL.
- `shared check` e `node scripts/verify-plugin-compatibility.mjs`: aprovados, contratos alinhados nos quatro runtimes.
- `core verify --run --no-receipt`: bloqueado antes das etapas pelo diagnóstico `core-version-mismatch` (versões Core/UI do scaffold desatualizadas). A correção do scaffold está fora do escopo autorizado; a validação Forge → Core não foi aprovada. `--no-receipt` evita alterar o recibo fora do escopo.

### Continuação do gate das facetas — 2026-12-09

O manifesto do scaffold foi alinhado à fonte canônica `@orbit/core-source` 1.17.204, sem alterar as versões de API ou UI. A validação do manifesto incluída no planejamento de `core verify --no-receipt` passou, com fingerprint `c66905d6dd0ab16d736b400da4cdc6993cc54f014ab1903210e51620b4036312`, nenhum blocker e status `planned`. `shared check` passou sem divergências ou diagnósticos.

O gate `core verify --run --no-receipt` não foi executado: seus testes criam diretórios temporários fora da raiz autorizada e há testes que escrevem metadados Git, em conflito com as restrições desta execução. Assim, Forge → Core para 1.17.204 permanece sem aprovação; o planejamento e o `shared check` não substituem o gate. Nenhuma migration foi aplicada nem dados alterados.

### Cartão híbrido — inspeção de escopo, 2026-12-09

A consulta `npm run impact -- --files workspace/app/apps/api/src/plugins/card-layouts.ts,workspace/app/apps/api/src/main.ts,workspace/app/apps/web/components/card-dialog.tsx` identificou, entre os consumidores, o serviço de execução e os testes de execução e do console. Na implementação inspecionada, `card-facet-store.ts` oferece leitura e escrita manual com revisão e chave idempotente, mas não implementa propostas ou conciliação; `execution/execution.service.ts` ainda captura `cards.card_revision` e a descrição legada, valida tipo exclusivo e usa essa revisão no despacho e na revalidação. Esse serviço e o armazenamento de facetas estão fora do write_scope desta execução. Portanto, a interface e a conciliação não foram introduzidas parcialmente: o contrato de revisão técnica, snapshot transacional e revalidação no executor não poderia ser garantido pelo escopo disponível. À época dessa execução, a migration 240 ainda não havia sido aplicada; a evidência posterior confirma sua aplicação e o backfill descritos abaixo.

Não foram executados testes de API, typecheck, browser, matriz dos quatro runtimes ou gate Forge → Core nesta inspeção; não há aprovação deste marco. Para implementá-lo é necessário ampliar o escopo aos contratos e serviços de armazenamento, conciliação e execução envolvidos, incluindo suas fontes canônicas e projeções aplicáveis, e fornecer um ambiente de browser autorizado que não exija iniciar ou reiniciar serviços neste host. Nenhuma alteração em lote foi realizada.

### Interface de facetas no Workspace — 2026-12-09

O modal do Workspace passou a apresentar Gestão e Desenvolvimento com edição de objeto JSON, revisão, origem e proveniência disponíveis. Facetas ausentes mostram `legacy_pending` e a descrição original permanece no modal. A gravação usa revisão esperada e chave idempotente; falhas preservam o rascunho. O armazenamento existente não define campos estruturados específicos nem estado de conciliação, portanto o editor preserva o objeto e não inventa esses dados. Geração e conciliação bidirecional, bloqueio do despacho e migração do acervo não foram implementados neste slice.

`impact` consultado antes dos checks. Typecheck web passou; os quatro testes direcionados indicados pelo impact passaram (8 casos); a primeira tentativa falhou por resolução de alias, corrigida antes da repetição. `node scripts/verify-plugin-compatibility.mjs` passou nos quatro runtimes. Lint web passou, inclusive na repetição após o ajuste de importação. Não foram executados Selenium/browser nem iniciados serviços. A matriz funcional completa dos quatro runtimes e o gate Forge → Core não foram executados: testes que criam diretórios fora da raiz ou alteram metadados Git conflitam com as restrições desta execução. Não há aprovação desses gates nem evidência de responsividade em navegador.

A migração posterior continua exigindo inventário e dry-run com contagens e hashes, backup verificável, lotes idempotentes, rollback documentado e comparação final sem perdas para todo o acervo ativo e arquivado, incluindo relações, conteúdo, histórico e evidências. Adope, Safdoulas e Suindá permanecem fora do escopo.

### Conciliação assistida de facetas — implementação parcial

Foi acrescentada ao gateway do Forge uma operação de proposta estruturada para as duas direções, com validação estrita de entrada e saída e autorização `ai.write`. Ela não aplica alterações nem despacha execução. Ainda não existe integração desta operação no Workspace: seleção e autorização do cartão/ambiente, minimização e ACL do conteúdo, comparação e confirmação do rascunho, verificação transacional das revisões de origem e destino, idempotência e proveniência permanecem pendentes. A operação isolada não constitui conciliação funcional; não foi feita migração ou alteração de dados em lote.

Evidências desta execução:

- `npm run orbit -- impact --files workspace/app/apps/api/src/plugins/card-facet-store.ts,workspace/app/apps/api/src/plugins/card-layouts.ts,workspace/app/apps/web/components/card-facets.tsx,forge/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts`: concluído; identificou checagens Forge e Workspace e compatibilidade de plugins.
- Em `forge/app`, `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/codex-ide/forge-gateway.spec.ts`: 7 testes passaram, incluindo ambas as direções, permissão negada e respostas inválidas.
- Em `forge/app`, `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json`: passou.
- `git diff --check` dos dois arquivos Forge: passou.

Não foram executados testes de concorrência, idempotência ou indisponibilidade no fluxo completo, a matriz dos quatro runtimes nem o gate Forge → Core. Não foram iniciados serviços ou navegador. A migração integral do acervo continua pendente, incluindo inventário e dry-run por quadro e tipo, backup validado, lotes idempotentes, rollback e reconciliação de contagens e hashes.

### Persistência de conciliação de facetas — 2026-12-09

A implementação pré-existente no checkout foi revisada: valida origem, revisão e hash, registra direção e proveniência limitada, serializa escritas pelo cartão e mantém replay idempotente por faceta. Foi adicionada rejeição 404 quando o cartão desaparece antes da obtenção do lock, com teste de rollback. `@orbit/core-source` passou de 1.17.206 para 1.18.0 e suas projeções foram sincronizadas pela ferramenta compartilhada. Os testes de concorrência usam doubles de banco; não foi executada prova concorrente em PostgreSQL nessa execução. A migration 240 foi aplicada posteriormente, conforme a evidência abaixo.

Comandos e resultados:
- `node tools/orbit/cli.mjs impact --files packages/orbit-core/src/plugins/card-facet-store.ts,packages/orbit-core/src/plugins/card-layouts.ts`: identificou os quatro runtimes, testes afetados, typechecks e compatibilidade.
- `NODE_OPTIONS=--max-old-space-size=1536 TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/card-facet-store.spec.ts apps/api/src/plugins/card-layouts.spec.ts`, executado sequencialmente em cada um dos quatro runtimes: 20 testes passaram por runtime.
- `NODE_OPTIONS=--max-old-space-size=1536 node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json`, sequencial nos quatro runtimes: passou.
- `node tools/orbit/cli.mjs shared check`: passou. `node scripts/verify-plugin-compatibility.mjs`: contratos alinhados nos quatro runtimes.
- `node tools/orbit/cli.mjs core verify` (prévia read-only): bloqueado por `core-version-mismatch` — versões Core/UI do scaffold desatualizadas. O scaffold está fora do write_scope; a etapa Core não foi executada e o gate Forge → Core permanece pendente.
- Matriz global dos quatro runtimes, testes afetados adicionais e `node tools/orbit/cli.mjs check`: não executados; permanecem pendentes para o marco final. Não foram iniciados serviços nem executadas migrações de banco ou Selenium.

Integração posterior: IA, interface, conflitos e revisão humana, migração integral auditável de todos os quadros e dados do Workspace, incluindo quadros de produtos suspensos, e verificação transacional com PostgreSQL. Dados e arquivos dos produtos suspensos permanecem fora do escopo desta etapa.

### Versão vigente do scaffold Core — 2026-12-09

O manifesto foi alinhado a `@orbit/core-source` 1.18.0; a versão UI 1.4.118 já correspondia à fonte. Inventário, hashes e demais metadados permaneceram intactos. `impact` foi consultado para os dois arquivos autorizados antes dos checks.

`npm run orbit -- shared check` passou, sem atualizações, locks ou diagnósticos. Na raiz, `node --import tsx --test tools/orbit/core-environment.test.mjs` falhou porque `tsx` não está instalado ali; o mesmo teste em `forge/app`, com `node --import tsx --test ../../tools/orbit/core-environment.test.mjs`, passou (1/1). O gate completo `npm run orbit -- core verify --run` e a matriz final dos quatro runtimes permanecem reservados ao fechamento após os demais marcos; não foram executados nem aprovados nesta etapa.

### CLI de backfill de facetas — 2026-12-09

Implementado CLI explícito no Workspace, sem alteração de startup ou db:migrate. A prévia inclui cartões arquivados e de listas ou quadros fechados, classifica conflitos e preserva a faceta oposta pendente; aplicação usa lotes serializáveis, lock, hash e inserções idempotentes. Facetas manuais existentes não são sobrescritas. O hash identifica os campos de origem usados pelo plano e independe da existência do schema 240. A ferramenta restringe a conexão ao banco local `orbit_native_prod`; o CLI verifica `current_database() = orbit_native_prod` e `current_user = orbit_prod_app` antes de planejar ou aplicar; cada faceta registra `source_hash` dos campos de origem. Dados relacionados, inclusive itens do Cofre sem cartão, não são alterados.

Comandos futuros, a partir de `workspace/app/apps/api`, com `DATABASE_URL` previamente configurada para o Workspace:

- Prévia: `NODE_OPTIONS=--max-old-space-size=1536 npm run facets:backfill -- --dry-run`
- Aplicação após revisão e confirmação do hash: `NODE_OPTIONS=--max-old-space-size=1536 npm run facets:backfill -- --apply --expected-plan-hash <hash-da-previa>`

Resultados observados nesta execução:

- `NODE_OPTIONS=--max-old-space-size=1536 npm run orbit -- impact --files workspace/app/apps/api/src/card-facet-backfill.ts workspace/app/apps/api/src/card-facet-backfill.spec.ts workspace/app/apps/api/package.json PROJECT_SPECS.MD docs/project/PROJECT-SPECS-EXECUTION-REPORT.md`: impacto conservador nos quatro runtimes por arquivo documental não classificado.
- No diretório da API Workspace, `NODE_OPTIONS=--max-old-space-size=1536 npx tsx --test src/card-facet-backfill.spec.ts`: 4 testes sintéticos passaram; não usam banco real.
- No mesmo diretório, `NODE_OPTIONS=--max-old-space-size=1536 npx eslint src/card-facet-backfill.ts src/card-facet-backfill.spec.ts --max-warnings 0`: passou.
- Em `workspace/app`, `NODE_OPTIONS=--max-old-space-size=1536 node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json`: passou.
- Na raiz, `NODE_OPTIONS=--max-old-space-size=1536 node scripts/verify-plugin-compatibility.mjs`: passou, contratos alinhados em quatro runtimes.

A ferramenta ainda não foi executada contra o banco; nenhum dado de produção foi alterado, nenhuma migration foi aplicada e o backup privado existente foi preservado. O baseline de 469 cartões informado no card não foi revalidado. Testes reais de PostgreSQL, inventário, prévia e migração permanecem pendentes. A matriz completa e o gate Forge → Core não foram executados conforme instrução deste card; checks conservadores de outros runtimes e suítes integrais também permanecem pendentes.

A atualização do snapshot informada no cartão é de 470 cartões (Workspace 73; 389 de desenvolvimento e 81 de gestão); não foi verificada nesta execução. Naquela execução a ferramenta não foi executada e nenhum dado de produção foi alterado; posteriormente a migration 240 e o backfill foram aplicados, conforme a evidência abaixo. O backup privado existente foi preservado. Teste sintético direcionado: 4 aprovados; lint direcionado, typecheck da API Workspace e compatibilidade de plugins passaram. A suíte geral da API Workspace foi interrompida (código 130) ao identificar testes Git incompatíveis com as restrições desta execução; não constitui evidência de aprovação. A matriz completa e o gate Forge → Core não foram executados conforme solicitado. Não houve teste de concorrência em PostgreSQL.

Nesta revisão, `NODE_OPTIONS=--max-old-space-size=1536 node tools/orbit/cli.mjs impact --files workspace/app/apps/api/src/card-facet-backfill.ts,workspace/app/apps/api/src/card-facet-backfill.spec.ts,workspace/app/apps/api/package.json,PROJECT_SPECS.MD,docs/project/PROJECT-SPECS-EXECUTION-REPORT.md` retornou impacto conservador; o teste sintético executado pela CLI local do tsx passou (4/4), assim como ESLint direcionado, typecheck da API Workspace e verificação de compatibilidade dos plugins. A URL e a identidade efetiva agora exigem `orbit_native_prod` e `orbit_prod_app`. A aplicação e a prévia no banco continuam não executadas.

### Conciliação bidirecional e execução por faceta — diagnóstico

Atualização de 2026-12-09: a migration 240 foi aplicada em `orbit_native_prod` e o backfill inseriu e verificou 470 facetas e 470 revisões (389 de Desenvolvimento e 81 de Gestão), com zero divergências; a prévia posterior foi idempotente e sem conflitos, conforme evidência direta informada pelo despacho. As afirmações anteriores de que essas operações estavam pendentes descrevem o estado histórico das respectivas execuções, não o estado atual. O inventário dos demais dados e artefatos e o aceite global continuam pendentes.

Nesta execução, a gravação de reconciliação passou a rejeitar com 409 a substituição de conteúdo manual ou migrado existente, exigindo revisão explícita; o replay idempotente continua anterior à verificação. Testes simulados cobrem ambas as origens e rollback. `@orbit/core-source` 1.18.1 foi projetado nos quatro runtimes; o teste direcionado Workspace passou (8/8) e `shared check` passou. A prévia `core verify` bloqueou por versão desatualizada em `packages/orbit-core/scaffold/product-manifest.json`, fora do escopo autorizado. Não foram executados matriz completa nem gate Forge → Core; conciliação bidirecional e despacho por faceta permanecem incompletos.

O fluxo solicitado permanece **incompleto**. A implementação existente de gravação valida transacionalmente a revisão do destino, a revisão e o hash da origem e a reutilização da chave de requisição; isso não constitui geração ou revisão de propostas. O editor atual apresenta conteúdo JSON e não oferece modal de conciliação. O despacho remoto ainda prepara o contexto a partir da descrição do cartão e revalida `card_revision`, sem capturar nem revalidar revisão e hash da faceta de Desenvolvimento. Portanto, não há evidência de que a execução esteja limitada ao conteúdo técnico autorizado.

Foi consultado `npm run orbit -- impact --files packages/orbit-core/src/execution/execution.service.ts,packages/orbit-core/src/plugins/card-facet-store.ts,workspace/app/apps/web/components/card-facets.tsx`; o resultado identificou impacto nos quatro runtimes e verificações de compatibilidade, tipos e testes afetados. Não houve alteração de código, acesso ao banco, chamadas a serviços, testes funcionais, matriz global ou gate Forge → Core nesta revisão. A evidência direta posterior confirma 470 facetas e 470 revisões, com zero divergências e dry-run idempotente; o inventário integral dos demais dados permanece pendente.

### Proposta read-only de facetas no Workspace

A API Codex oferece proposta para as duas direções, com autorização, revisões e origem carregadas no Workspace e validação da resposta do Forge. A operação não persiste a proposta nem despacha execução. Aceitação, interface e despacho continuam em cartões posteriores.

Nesta execução, `impact` identificou o Workspace; testes locais de Codex e sessões passaram (22 aprovados, um ignorado), o typecheck da API e o lint dos arquivos alterados passaram, assim como a verificação de compatibilidade dos plugins. O lint completo da API falhou com 15 ocorrências de `no-explicit-any` em `card-facet-store.spec.ts` e `card-layouts.spec.ts`, fora do escopo desta execução. Não houve acesso a serviços externos ou banco. Matriz completa e gate Forge → Core permanecem para o fechamento, conforme instrução do cartão.

### Persistência de propostas de facetas — trabalho parcial

O PATCH manual do Workspace rejeita metadados de conciliação, origem e proveniência antes da escrita. A persistência, migration 241, leitura, aceite, rejeição e trilha de propostas ainda não foram implementados; este marco não está concluído.

Foram executados `node tools/orbit/cli.mjs impact --files workspace/app/apps/api/src/plugins/card-layouts.ts`, `node tools/orbit/cli.mjs shared check` (aprovado), o teste focado de metadados forjados em `codex-ide.spec.ts` (1 aprovado), `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json` no Workspace (aprovado) e ESLint dos dois arquivos alterados (aprovado). Não foram executados a matriz dos quatro runtimes nem o gate Forge → Core. Nenhuma migration foi aplicada.

### Conciliação bidirecional de facetas — execução parcial

- `npm run orbit -- impact --files packages/orbit-core/src/plugins/card-facet-store.ts,workspace/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts`: concluído; identificou os quatro runtimes e compatibilidade de plugins.
- `npm run orbit -- shared sync` (prévia): sem projeções ou locks pendentes antes das alterações desta execução.
- `npm run lint --workspace apps/api` no Workspace: falhou com 15 erros `no-explicit-any` nos testes de facetas; um deles foi corrigido no teste de autorização do Workspace. Os 14 restantes estão no teste da fonte compartilhada e suas projeções.
- `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test apps/api/src/plugins/card-layouts.spec.ts` no Workspace: 13 testes passaram.
- `git diff --check -- workspace/app/apps/api/src/plugins/card-layouts.spec.ts`: passou.

A persistência de propostas, migration 241, aceite/rejeição, sincronização compartilhada, testes exigidos e gate Forge → Core não foram realizados nesta execução. Não foi aplicada migration, nem houve reinício ou deploy.

### Conciliação Gestão ↔ Desenvolvimento — Marco 1 (incompleto)

A fonte canônica inclui a migration 241 e um repositório transacional de propostas, sem rotas ou interface. A versão do pacote foi elevada pelo CLI para 1.18.2 e os novos arquivos foram adicionados ao mapa. A execução local dos três testes determinísticos da fonte passou; os testes usam um cliente simulado e verificam a estrutura SQL, não executam a migration em PostgreSQL.

A execução de `shared sync --write` foi bloqueada pelo preflight devido a alterações independentes preexistentes em `workspace/app/apps/api/src/plugins/card-layouts.spec.ts`, fora do escopo desta demanda. `shared check` também não passou: as projeções e locks ainda não refletem esta versão. Nenhuma projeção foi editada manualmente. A matriz dos quatro runtimes e o gate Forge → Core não foram executados porque a distribuição compartilhada está bloqueada. Após conciliar a divergência por fluxo autorizado, repetir a sincronização, o shared check, os testes nos runtimes e os gates obrigatórios. A migration não foi aplicada. Este marco não está concluído.

### Propostas de facetas — correção de lint na fonte canônica

Foram substituídos quatro usos de `any` no teste canônico por tipos explícitos e removido o campo auxiliar `matches` do retorno idempotente sem variável não utilizada. As projeções não foram editadas manualmente nem sincronizadas, conforme instrução específica desta execução.

- `node tools/orbit/cli.mjs impact --files packages/orbit-core/src/plugins/card-facet-proposals.ts,packages/orbit-core/src/plugins/card-facet-proposals.spec.ts`: identificou os quatro runtimes.
- No Workspace, `NODE_PATH="$PWD/node_modules" TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test ../../packages/orbit-core/src/plugins/card-facet-proposals.spec.ts`: 3 testes passaram. A execução anterior sem `NODE_PATH` falhou por não localizar `@nestjs/common`; os 3 testes da projeção Workspace passaram nessa execução.
- No Workspace, `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json`: passou; não verifica a fonte canônica fora desse projeto.
- Na raiz, `workspace/app/node_modules/.bin/eslint --config workspace/app/apps/api/eslint.config.mjs packages/orbit-core/src/plugins/card-facet-proposals.ts packages/orbit-core/src/plugins/card-facet-proposals.spec.ts --max-warnings 0`: passou. Na API Workspace, `../../node_modules/.bin/eslint src/plugins/card-facet-proposals.ts src/plugins/card-facet-proposals.spec.ts --max-warnings 0`: falhou com os cinco erros ainda presentes na projeção. Tentativas anteriores de lint falharam por localização/configuração do ESLint.
- `node tools/orbit/cli.mjs shared check`: falhou; aponta oito projeções e quatro locks pendentes e requer bump da versão.

Não foram executados bump, sync, typecheck específico da fonte canônica, matriz dos quatro runtimes ou gate Forge → Core. A divergência de `card-layouts.spec.ts` está fora do escopo autorizado. O marco permanece incompleto; não houve aplicação de migration, reinício ou deploy.
# Propostas de facetas — execução parcial

- `node tools/orbit/cli.mjs impact --help`: retornou o plano de impacto conservador; a opção não exibiu ajuda isolada.
- `node tools/orbit/cli.mjs shared check`: falhou, indicando que a fonte alterada exige bump de `@orbit/core-source`, projeções e quatro locks. A autorização deste run proíbe sync e não inclui esses arquivos.
- `NODE_PATH="$PWD/node_modules" ./node_modules/.bin/tsx --test ../../packages/orbit-core/src/plugins/card-facet-proposals.spec.ts` em `workspace/app`: 3 testes passaram. A primeira tentativa sem `NODE_PATH` falhou por não localizar `@nestjs/common`.
- `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json` em `workspace/app`: passou para a projeção atual, que não contém a alteração canônica.
- `./node_modules/.bin/eslint ../../packages/orbit-core/src/plugins/card-facet-proposals.spec.ts --max-warnings 0` em `workspace/app`: falhou por não encontrar configuração ESLint nesse diretório.
- `git diff --check` nos arquivos canônicos alterados: passou.

A migration canônica recebeu proteção contra exclusão, alteração de campos imutáveis e transições inválidas; sua verificação existente foi ampliada. Não houve teste PostgreSQL isolado, sincronização, aplicação de migration ou validação Forge → Core. Persistência da proposta na API, aceite e rejeição transacionais, ACL atualizada e rejeição de metadados de origem no PATCH continuam pendentes. O marco não está concluído.

### Propostas de faceta — verificação parcial

- `npm run orbit -- impact --files packages/orbit-core/src/plugins/card-facet-proposals.ts,workspace/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts`: concluído; identifica os quatro runtimes e verificações de compatibilidade.
- `npm run orbit -- shared check`: passou no estado examinado, sem alterações ou projeções geradas.
- No Workspace, `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/card-facet-proposals.spec.ts apps/api/src/plugins/codex-ide/codex-ide.spec.ts`: 23 passaram, um ignorado, nenhum falhou. São testes existentes e não demonstram idempotência da chamada ao Forge.
- No Workspace, `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json`: passou no estado examinado.
- Pendente: persistência integrada à criação, exclusão de chamadas concorrentes repetidas ao Forge, revalidação transacional das duas facetas e ACL, listagem e rejeição, testes PostgreSQL isolados, lint e gates de fechamento. Nenhuma implementação foi concluída nesta verificação; migration, sincronização e serviços não foram alterados.

### Reserva single-flight de propostas de facetas

- Alterados: `packages/orbit-core/sql/migrations/242_card_facet_proposal_requests.sql`, `packages/orbit-core/src/plugins/card-facet-proposals.ts`, `packages/orbit-core/src/plugins/card-facet-proposals.spec.ts`, `workspace/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts` e `workspace/app/apps/api/src/plugins/codex-ide/codex-ide.spec.ts`.
- `node tools/orbit/cli.mjs impact --help`: executou impact (a opção não exibiu ajuda); apontou verificações conservadoras para os quatro runtimes e compatibilidade de plugins.
- `NODE_PATH=workspace/app/node_modules workspace/app/node_modules/.bin/tsx --test packages/orbit-core/src/plugins/card-facet-proposals.spec.ts`: 4 testes passaram.
- Em `workspace/app/apps/api`, `../../node_modules/.bin/tsx --test src/plugins/codex-ide/codex-ide.spec.ts`: 20 passaram, 1 ignorado pelo runtime de teste.
- Em `workspace/app/apps/api`, `../../node_modules/.bin/eslint src/plugins/codex-ide/codex-ide.controller.ts src/plugins/codex-ide/codex-ide.spec.ts --max-warnings 0`: passou.
- Em `workspace/app`, `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json`: passou.
- A primeira tentativa do teste Codex a partir da raiz falhou porque o `tsx` não carregou o tsconfig com decorators; a execução no diretório da API passou.
- A instrução específica desta execução veda sync, edição de projeções e teste PostgreSQL. Assim, a migration 242 ainda não está projetada no Workspace; não houve aplicação em banco. A divergência do teste de layouts, bump/sync, locks, shared check, matriz e gate Forge → Core permanecem pendentes de integração autorizada. Não se declara o marco concluído.

### Conciliação de facetas — execução parcial

- `npm run impact -- --files packages/orbit-core/src/plugins/card-facet-store.ts`: concluído; identificou consumidores nos quatro runtimes e validações de compatibilidade.
- `NODE_PATH="$PWD/workspace/app/node_modules" node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test packages/orbit-core/src/plugins/card-facet-store.spec.ts packages/orbit-core/src/plugins/card-facet-proposals.spec.ts`: 13 testes passaram. A primeira execução revelou regressão na validação anterior à conexão; corrigida antes desta execução.
- `npm run shared:check`: falhou, pois a fonte canônica alterada requer bump, projeções e locks atualizados. O escopo deste run e a proibição de shared sync impedem gerar esses arquivos.
- Parcial: store canônico aceita transação externa e substituição explicitamente autorizada pelo chamador; não foi conectado ao Workspace. Lista, rejeição, aceite, ACL e testes correspondentes permanecem pendentes. Não foi executada a matriz dos runtimes nem o gate Forge → Core; não há aprovação do marco. Nenhuma migration foi aplicada.

### Tipagem dos testes de facetas na fonte Core

- Removidos os 14 usos de `any` de `card-facet-store.spec.ts`, com snapshots e argumentos dos mocks tipados e verificação de status por `HttpException`; os testes existentes foram preservados.
- `node tools/orbit/cli.mjs impact --files packages/orbit-core/src/plugins/card-facet-store.spec.ts`: identificou os quatro runtimes e recomendou verificações de compatibilidade e por runtime.
- `NODE_PATH="$PWD/workspace/app/node_modules" node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test packages/orbit-core/src/plugins/card-facet-store.spec.ts`: 9 testes passaram.
- `workspace/app/node_modules/.bin/eslint --config workspace/app/apps/api/eslint.config.mjs packages/orbit-core/src/plugins/card-facet-store.spec.ts --max-warnings 0`: passou.
- `workspace/app/node_modules/.bin/tsc --noEmit --skipLibCheck --esModuleInterop --experimentalDecorators --target es2022 --module commonjs --moduleResolution node --baseUrl workspace/app/node_modules --typeRoots workspace/app/node_modules/@types --types node packages/orbit-core/src/plugins/card-facet-store.spec.ts`: passou. A primeira tentativa, sem `--typeRoots` e `--types node`, falhou por não localizar os tipos Node.
- As projeções, locks, matriz dos runtimes e gate Forge → Core não foram atualizados ou validados: o escopo desta execução proíbe sync e alterações nesses arquivos. O Marco 1 permanece incompleto.

### Codex Workspace — decisões de propostas de facetas

- Implementadas listagem por cartão e ator e decisões de rejeição e aceitação com ACL atual, transação e CAS. A aceitação confere revisões e hashes, preserva campos não propostos e registra proveniência no servidor; a repetição recupera a revisão pela chave da faceta.
- `npm run orbit -- impact --files workspace/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts,workspace/app/apps/api/src/plugins/codex-ide/codex-ide.spec.ts`: concluído; impacto no runtime prod.
- Em `workspace/app`: `ORBIT_TEST_RUNTIME=prod TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/codex-ide/codex-ide.spec.ts apps/api/src/plugins/codex-ide/codex-ide.sessions.spec.ts`: 25 passaram, 1 ignorado.
- Em `workspace/app`: `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json`: passou. Em `workspace/app/apps/api`: `../../node_modules/.bin/eslint src/plugins/codex-ide/codex-ide.controller.ts src/plugins/codex-ide/codex-ide.spec.ts --max-warnings 0`: passou. A primeira tentativa de lint em `workspace/app` falhou por não localizar a configuração; a execução no diretório da API passou.
- `node scripts/verify-plugin-compatibility.mjs`: passou para os quatro runtimes. Matriz completa e gate Forge → Core não executados; os testes de integração com banco também não foram executados. Nenhuma migration, sincronização ou operação de serviço foi realizada.

### Revisão visual de propostas de facetas — parcial

- O painel lista propostas por cartão, gera nos dois sentidos com chave estável por par de revisões, compara campos em modal e envia decisões explícitas. Conflitos preservam rascunhos e atualizam as facetas quando possível; a aceitação recarrega a revisão salva sem iniciar execução.
- `node tools/orbit/cli.mjs impact --files workspace/app/apps/web/components/card-facets.tsx,workspace/app/apps/web/components/card-facets.spec.tsx`: identificou Workspace e recomendou compatibilidade, typecheck e testes afetados.
- Em `workspace/app`, `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/web/components/card-facets.spec.ts apps/web/components/card-facets.spec.tsx`: 3 testes passaram. Cobrem parsing, parâmetros nos dois sentidos e comparação de campos; não comprovam interações de aceite, rejeição, conflito ou retry no navegador.
- Em `workspace/app`, `node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/web/tsconfig.json`: passou após o ajuste estrutural no componente. Em `workspace/app/apps/web`, `../../node_modules/.bin/eslint components/card-facets.tsx components/card-facets.spec.tsx --max-warnings 0`: passou após corrigir erro de estado no effect. `node scripts/verify-plugin-compatibility.mjs`: passou para quatro runtimes.
- A cobertura de interação e a revisão funcional em navegador permanecem pendentes. Não foram executados matriz completa dos runtimes nem gate Forge → Core. O inventário final e o backfill de todos os dados atuais não foram verificados; os registros anteriores permanecem evidência histórica, sem contagem final nova. Não se declara o objetivo completo. Nenhuma migration foi aplicada, nem houve reinício ou deploy.
# Promoção da migration 242: bloqueio de manifesto

- A evidência de auditoria direta de banco fornecida para esta execução registra 471 cartões tipados, 470 facetas de origem da migração, uma faceta manual preexistente, zero divergências de título/descrição original e 471 facetas opostas pendentes. Esses números descrevem dados de origem preservados, não preenchimento bidirecional concluído. A próxima entrega deve gerar propostas idempotentes para todas as facetas opostas do conjunto atual, com proveniência, sem duplicação de texto ou aceitação silenciosa. Não houve consulta ao banco nesta execução.
- `node tools/orbit/cli.mjs impact --files packages/orbit-core/sql/migrations/242_card_facet_proposal_requests.sql,orbit.workspace.json`: concluído; impacto conservador nos quatro runtimes.
- Após adicionar o mapeamento 242 ao workspace, `node tools/orbit/cli.mjs shared sync --write`, `node tools/orbit/cli.mjs shared check` e `node scripts/verify-plugin-compatibility.mjs` falharam: `Package projection manifest differs from workspace: @orbit/core-source`. A CLI exige também atualizar o manifesto do pacote, fora do escopo autorizado e expressamente vedado nesta execução. Nenhuma projeção ou lock foi gerado.
- O marco permanece incompleto: conciliar o manifesto do pacote sob autorização adequada e repetir sync, shared check, compatibilidade e verificações aplicáveis. Não foram executados testes focados, matriz dos quatro runtimes ou gate Forge → Core; não houve aplicação de migration, acesso a banco, chamada a provider, reinício ou deploy.

### Distribuição das propostas de facets — evidência parcial

- `npm run orbit -- impact --files packages/orbit-core/sql/migrations/242_card_facet_proposal_requests.sql,packages/orbit-core/src/plugins/card-layouts.spec.ts,packages/orbit-core/src/plugins/card-facet-proposals.ts`: identificou os quatro runtimes e marco de integração para migration.
- `npm run orbit -- shared bump @orbit/core-source patch --write`: 1.18.8 → 1.18.9; `npm run orbit -- shared sync --write`: migration 242 e quatro locks gerados; `npm run orbit -- shared check`: passou, sem divergências.
- `node scripts/verify-plugin-compatibility.mjs`: passou em quatro runtimes. Em cada runtime, `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/card-facet-proposals.spec.ts apps/api/src/plugins/card-layouts.spec.ts`: 17 testes passaram.
- A correção `HttpException` já estava na fonte canônica e na projeção Workspace no início desta execução. A revisão encontrou testes existentes para idempotência, escopo por ator, CAS, eventos e payload; não foram alterados testes fora do escopo autorizado. Matriz completa e gate Forge → Core não executados; marco não aprovado.
- Dados de auditoria do Workspace fornecidos na demanda, não reconsultados nesta execução: 471 cards, 470 facets de migração, 1 manual, 0 divergências de origem e 471 facets opostas pendentes. Dados de origem preservados; a conciliação completa do lado oposto permanece requisito pendente. Propostas são rascunhos explícitos, sem cópia cega nem aceitação silenciosa.

Nesta execução, `packages/orbit-core/scaffold/product-manifest.json` foi alinhado a Core 1.18.9; UI já estava em 1.4.118. Status candidate e hashes foram preservados. `node tools/orbit/cli.mjs impact --files packages/orbit-core/scaffold/product-manifest.json,docs/project/PROJECT-SPECS-EXECUTION-REPORT.md` concluiu com código 0 e indicou marco. `node tools/orbit/cli.mjs core verify --no-receipt` retornou plano `ok`, sem blockers, fingerprint `509459272d1c5ae3b28f7fc4efce9dc9d7ac9b9d33842c76020902a1e13ee4ed` e status `planned`. `node scripts/verify-plugin-compatibility.mjs` passou nos quatro runtimes; `node tools/orbit/cli.mjs shared check` passou sem atualizações, locks ou diagnósticos.

O gate `core verify --run` não foi executado: `tools/orbit/core-scaffold.test.mjs`, incluído no plano, cria arquivos temporários fora do escopo e executa `git init` e `git commit` para uma fixture, vedados pelas restrições desta execução. As verificações Forge avulsas não substituem o gate sequencial; Core permanece sem aprovação. O escopo autorizado não inclui a alteração da fonte canônica, testes ou regeneração solicitados no marco de propostas; esse marco não foi implementado nesta execução. Não houve migration, reinício ou deploy.
# Correção de tipos no gateway Forge

Nesta execução, os dois usos explícitos de `any` em `forge-gateway.spec.ts` foram substituídos por tipos estruturais para os valores verificados, preservando as assertions. `npm run orbit -- impact --files forge/app/apps/api/src/plugins/codex-ide/forge-gateway.spec.ts` identificou o runtime `dev` e recomendou compatibilidade, typecheck e teste afetado.

- Na API Forge, `../../node_modules/.bin/eslint src/plugins/codex-ide/forge-gateway.spec.ts --max-warnings 0`: passou.
- Em `forge/app`, `npm run build --workspace apps/api`: passou, incluindo verificação de projeções Core, lint completo e compilação TypeScript.
- Em `forge/app`, `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/codex-ide/forge-gateway.spec.ts`: sete testes aprovados.
- Na raiz, `node scripts/verify-plugin-compatibility.mjs`: passou para quatro runtimes.

O escopo autorizado desta execução não inclui a fonte canônica, a migration 241 ou a geração de projeções e locks; o marco de distribuição compartilhada permanece pendente. Não houve aplicação de migration, reinício ou deploy. A matriz completa e o gate Forge → Core não foram executados nesta correção.

## Validação de qualidade das propostas — execução parcial

A fonte canônica valida campos permitidos, tipos, limites e os campos essenciais por direção; Forge define os campos no prompt e valida a resposta, e Workspace revalida antes de persistir. Testes focados foram adicionados para respostas incompletas e replay de falha. O teste `card-layouts.spec.ts` da fonte canônica já coincide com o do Workspace. A amostra rejeitada não foi consultada nem alterada nesta execução, que não autoriza acesso a dados de banco.

- `npm run orbit -- impact --files packages/orbit-core/src/plugins/card-facet-proposals.ts,forge/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts,workspace/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts`: identificou quatro runtimes e checks por impacto.
- `npm run orbit -- shared bump @orbit/core-source patch`: dry-run propôs 1.18.10. A escrita também altera `orbit.workspace.json`, fora do escopo autorizado, portanto não foi executada; tampouco foi executado o sync.
- Em `forge/app`, `NODE_PATH="$PWD/node_modules" TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test ../../packages/orbit-core/src/plugins/card-facet-proposals.spec.ts`: 5 testes passaram. A primeira tentativa sem NODE_PATH falhou por não resolver `@nestjs/common`.
- `npm run orbit -- shared check` e `node scripts/verify-plugin-compatibility.mjs`: falharam por versão, projeções e locks pendentes. `npm run orbit -- core verify` produziu apenas plano, sem executar o gate. `git diff --check` nos seis arquivos alterados passou.

Os testes de Forge e Workspace, lint, typechecks, matriz de runtimes e gate Forge → Core aguardam projeção autorizada. O marco não está aprovado; não houve migration, alteração de dados, reinício ou deploy.

## Validação de qualidade das propostas — 2026-12-09

Evidências fornecidas para esta verificação, não reexecutadas nesta edição documental:

- Versões distribuídas: Core `1.18.10` e UI `1.4.118`. O `shared check` passou sem divergências e `verify-plugin-compatibility` confirmou alinhamento nos quatro runtimes.
- Typecheck da API passou em Forge, Workspace, Gastro e Rumo; lint direcionado passou em Forge e Workspace. Testes focados: Forge 12/12; Workspace 30 passaram e 1 ignorado; Gastro 5/5; Rumo 5/5; pacote Core 5/5.
- O gate `core verify --run` passou em sequência: reconciliação e projeções Forge, contrato Core 9/9 e Core-only com 406 aprovados, 3 ignorados e 0 falhas.
- O E2E real Workspace → Forge retornou `completed` e proposta com campos obrigatórios não vazios e campos opcionais presentes. A proposta de teste foi explicitamente rejeitada, com histórico preservado e sem alteração das revisões de faceta.
- Auditoria final read-only: 471 cartões tipados, 471 facetas de origem, nenhum cartão com ambas as facetas e 471 facetas opostas ausentes; 2 propostas rejeitadas e nenhuma pendente; 1 requisição `failed` de tentativa anterior de baixa qualidade e 2 requisições `completed`.

A validação de qualidade está concluída. O backfill bidirecional dos 471 cartões e os demais marcos do objetivo continuam pendentes; o objetivo não está concluído.

## Backfill de facetas — implementação parcial

- Adicionada operação de lote no gateway Forge, com até oito cartões, limite de 60.000 bytes para o conjunto de entrada, uma chamada ao provider, IDs únicos e validação de saída. Itens sem fatos suficientes retornam estado individual; saída estruturalmente inválida bloqueia o lote. A operação ainda não está integrada ao Workspace.
- `node tools/orbit/cli.mjs impact --files forge/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts,forge/app/apps/api/src/plugins/codex-ide/forge-gateway.spec.ts,workspace/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts,workspace/app/apps/web/plugins/card-layouts/CardTypesPage.tsx`: identificou Forge e Workspace e os checks pertinentes.
- Em `forge/app`, `TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/codex-ide/forge-gateway.spec.ts`: 8 testes passaram. Em `forge/app/apps/api`, `../../node_modules/.bin/eslint src/plugins/codex-ide/codex-ide.controller.ts src/plugins/codex-ide/forge-gateway.spec.ts --max-warnings 0`: passou.
- Em `forge/app`, `node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/api/tsconfig.json`: passou.
- Permanecem pendentes inventário e rotas de geração/aplicação do Workspace, autorização e revalidação por cartão, retomada idempotente, tratamento de arquivados, interface de confirmação e seus testes. Nenhuma proposta foi gerada ou aplicada; o backfill real permanece pendente. Não se declara o objetivo completo. Não houve migration, sync, build, alteração de dados, reinício ou deploy.

### Conciliação de facetas — aplicação em lote (parcial)

Foi iniciado o endpoint de aplicação por proposta no Workspace, com autorização ROOT e escrita no quadro, transação por cartão, revalidação da origem e do destino, transição CAS e replay da revisão aceita. A entrega permanece incompleta: faltam a interface ROOT, recuperação retomável das propostas, testes de sucesso, obsolescência e rollback para o novo endpoint e a validação completa dos runtimes e Forge → Core. Nenhum backfill real foi executado; não se considera a migração do acervo concluída.

Verificações executadas: `node tools/orbit/cli.mjs impact --help` consultou o impacto (o comando apresentou o impacto atual do checkout); `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json` no Workspace e `npm run lint` na API passaram; `ORBIT_TEST_RUNTIME=prod ../../node_modules/.bin/tsx --test src/plugins/codex-ide/codex-ide.spec.ts` passou com 25 testes e um ignorado. `git diff --check` dos arquivos do escopo passou antes desta anotação. Não foram executados a matriz dos runtimes nem o gate Forge → Core.

### Conciliação de facetas — revisão transacional adicional

O teste focado do lote de aplicação exercita aceitação, replay sem segunda revisão, obsolescência por hash de origem divergente e rollback simulado após falha na transição. A simulação de transação não substitui uma integração com PostgreSQL. Os 471 registros ainda não foram processados e a migração não está concluída.

O inventário inclui modelos enquanto geração e aplicação aceitam apenas cartões normais. A leitura de propostas exclui cartões arquivados e a leitura de facetas envolve código fora do write scope desta execução; a interface de comparação e retomada permanece pendente, assim como os testes de geração válida e alteração concorrente, a verificação de arquivamento e os gates completos. A correção e distribuição da fonte compartilhada pedidas no card também estão fora do escopo de escrita autorizado.

Nesta execução, `npm run impact -- --help` apresentou o impacto do checkout; `ORBIT_TEST_RUNTIME=prod ../../node_modules/.bin/tsx --test src/plugins/codex-ide/codex-ide.spec.ts` passou com 26 testes e um ignorado; o ESLint do arquivo de teste passou. Nenhum dado foi migrado, serviço reiniciado ou deploy realizado.

### Conciliação de facetas — execução parcial

O painel ROOT e a leitura de propostas arquivadas receberam alterações locais para revisão. A migração não foi executada: os 471 registros continuam sem processamento por esta execução. Não houve aplicação de migration, reinício ou deploy.

- `npm run orbit -- impact --files workspace/app/apps/api/src/plugins/codex-ide/codex-ide.controller.ts,workspace/app/apps/web/plugins/card-layouts/CardTypesPage.tsx`: concluído; identificou checks de API, web e compatibilidade.
- TypeScript API e web (`tsc --noEmit --incremental false` nos respectivos tsconfig): passaram.
- Testes focados API `codex-ide.spec.ts` e `codex-ide.sessions.spec.ts`: 29 passaram, 1 ignorado.
- Teste web existente `components/card-facets.spec.tsx`: 4 passaram; não cobre o novo painel.
- `npm run lint` no Workspace e `git diff --check`: passaram após ajuste de lint.
- `npm run orbit -- shared check` e `node scripts/verify-plugin-compatibility.mjs`: falharam por divergência local da projeção `CardTypesPage.tsx` em relação à fonte canônica. O escopo autorizado não inclui a fonte, locks ou outras projeções necessários para conciliar.

Entrega não concluída: faltam conciliação da fonte compartilhada e projeções, testes específicos da interface e dos caminhos adicionais de arquivamento, validação funcional e gates completos dos runtimes e Forge → Core. A interface local ainda exige revisão dos estados individuais e retomada antes de uso operacional.
# Execução parcial — leitura de propostas arquivadas

- A listagem de propostas aceita cartões arquivados com `boards.read`, mantendo o filtro por ator e sem escrita. A leitura de facetas de arquivados ainda falha em `CardLayoutsService.facets`: esse serviço está fora do escopo autorizado desta execução.
- Os 471 cartões continuam sem backfill real. O painel canônico, processamento em lotes, retomada, comparação lazy e cobertura ampliada permanecem pendentes; a implementação ainda depende de shared sync e dos gates. Nenhuma migração foi aplicada.
- `node tools/orbit/cli.mjs impact --help`: executou impact sobre as alterações existentes e indicou matriz conservadora dos quatro runtimes e compatibilidade de plugins.
- No Workspace: `ORBIT_TEST_RUNTIME=prod ../../node_modules/.bin/tsx --test src/plugins/codex-ide/codex-ide.spec.ts`: 27 passaram, 1 ignorado; `node node_modules/typescript/bin/tsc --noEmit -p apps/api/tsconfig.json` e `node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/web/tsconfig.json`: passaram; ESLint dos dois arquivos API alterados passou.
- `git diff --check` dos dois arquivos API alterados passou. Testes focados de UI, shared sync/check, matriz completa e Forge → Core não foram executados. Os testes API existentes usam fake transacional, não comprovam comportamento de PostgreSQL real.

### Painel ROOT de propostas de facetas — fonte compartilhada

Implementado em `packages/orbit-ui`: disponibilidade condicionada ao catálogo Codex do Workspace, inventário por ambiente e quadro, geração explícita de até oito cartões, retomada com chave determinística, repetição explícita, comparação carregada sob demanda e aplicação confirmada de propostas selecionadas. O progresso local guarda somente estado, chave, tentativa e identificador de proposta. Cartões arquivados permanecem arquivados. O backfill real dos 471 cartões não foi executado; nenhuma migration ou alteração de dados foi aplicada.

Evidências desta execução:

- `npm run orbit -- impact --files packages/orbit-ui/src/plugins/card-layouts/CardTypesPage.tsx,packages/orbit-ui/src/plugins/card-layouts/FacetBackfillPanel.tsx,packages/orbit-ui/package.json`: concluído; indicou verificações nos quatro runtimes e compatibilidade de plugins.
- `NODE_PATH=workspace/app/node_modules TSX_TSCONFIG_PATH=workspace/app/apps/web/tsconfig.json node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test packages/orbit-ui/src/plugins/card-layouts/FacetBackfillPanel.spec.tsx`: 3 testes aprovados.
- ESLint dirigido com `workspace/app/apps/web/eslint.config.mjs` para os três arquivos TSX: passou, com avisos de detecção de React e diretório de páginas pela execução na raiz.
- TypeScript dirigido por API do compilador, usando opções e resolução do Workspace para os três arquivos TSX: passou.
- `npm run orbit -- shared check`: falhou com `Package projection manifest differs from workspace: @orbit/ui-source`. As projeções e locks não foram gerados porque estão fora do escopo autorizado. A matriz dos quatro runtimes e o gate Forge → Core não foram executados; esta entrega não está distribuída nem aprovada nesses gates.

### Reconciliação do manifesto do painel

O painel permanece implementado na fonte canônica. O mapa do workspace agora inclui `FacetBackfillPanel.tsx` para os quatro runtimes ativos, em concordância com o manifesto do pacote, preservando `CardTypesPage.tsx`. As projeções, os locks e os gates permanecem pendentes; o backfill dos 471 cartões não foi executado.

- Parse JSON e comparação dos mapas `files` de `@orbit/ui-source`: passaram.
- `node tools/orbit/cli.mjs impact --files orbit.workspace.json,packages/orbit-ui/package.json,docs/project/PROJECT-SPECS-EXECUTION-REPORT.md`: concluiu e indicou impacto conservador e marco.
- `node tools/orbit/cli.mjs shared check`: falhou por bump de UI pendente, oito projeções e quatro locks pendentes e divergência local de `CardTypesPage.tsx` no Workspace. A divergência entre manifestos deixou de ser reportada.
- Nenhum bump, sync, migração ou alteração de dados foi executado. A matriz dos runtimes e o gate Forge → Core não foram executados.

### Restauração da projeção Workspace

`CardTypesPage.tsx` do Workspace foi restaurado integralmente a partir da fonte canônica, removendo a versão inline duplicada. Os dois arquivos têm SHA-256 `c05c6733c9bbea71650afad40cbdf649ad9c9a2fae4f8ddb1bdd37795fc3fe51`. A fonte canônica não foi alterada.

- `node tools/orbit/cli.mjs impact --files packages/orbit-ui/src/plugins/card-layouts/CardTypesPage.tsx,workspace/app/apps/web/plugins/card-layouts/CardTypesPage.tsx,docs/project/PROJECT-SPECS-EXECUTION-REPORT.md`: concluído; indicou verificações web nos quatro runtimes e compatibilidade de plugins.
- No Workspace, `node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/web/tsconfig.json`: falhou com TS2307, pois a projeção `./FacetBackfillPanel` ainda não existe no runtime. Sua geração depende do shared sync, fora do escopo desta execução.
- Permanecem pendentes shared sync/check, matriz dos runtimes, gate Forge → Core e backfill dos 471 cartões. Nenhum sync ou alteração de dados foi realizado.

### Leitura histórica de facetas na fonte Core

`CardLayoutsService.facets` solicita acesso ao histórico arquivado; `setFacet` mantém a verificação normal. O teste cobre a opção na leitura e a recusa simulada de escrita para cartão ou lista arquivados, além da permissão de escrita existente. Não houve alteração de dados: as 471 facetas continuam sem execução do backfill.

- `node tools/orbit/cli.mjs impact --files packages/orbit-core/src/plugins/card-layouts.ts,packages/orbit-core/src/plugins/card-layouts.spec.ts,docs/project/PROJECT-SPECS-EXECUTION-REPORT.md`: concluído; indicou os quatro runtimes e compatibilidade de plugins.
- Teste focado: 14/14 passaram usando `node` e `typescript.transpileModule` com decorators, carregando os dois arquivos canônicos em memória no contexto da API Forge. A tentativa inicial com `tsx --tsconfig` falhou porque o tsconfig da API não inclui os arquivos canônicos externos.
- Typecheck da API Forge: `node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/api/tsconfig.json` passou. Uma segunda verificação com a API do compilador e os dois arquivos canônicos sobrepostos em memória também passou, sem escrever projeções.
- ESLint dirigido: API `ESLint.lintText`, configuração da API Forge e conteúdo dos dois arquivos canônicos, passou sem avisos. A chamada inicial da CLI a partir do Forge ignorou os arquivos por estarem fora da base da configuração.
- `git diff --check` dos três arquivos autorizados: passou.
- Não foram executados bump, sync, shared check, matriz dos quatro runtimes ou gate Forge → Core. A distribuição e sua validação permanecem pendentes; nenhuma migration, reinício ou deploy foi realizado.

### Lógica isolada do painel de conciliação

A lógica de seleção e retomada de lotes, retry, conclusão e chave determinística foi extraída para `facet-backfill.logic.ts`, sem dependência de React ou API. O componente consome os mesmos helpers e os dois manifestos registram a projeção nos quatro runtimes; o spec não integra a distribuição de produção.

- `node tools/orbit/cli.mjs impact --files packages/orbit-ui/src/plugins/card-layouts/FacetBackfillPanel.tsx,packages/orbit-ui/src/plugins/card-layouts/FacetBackfillPanel.spec.tsx,packages/orbit-ui/src/plugins/card-layouts/facet-backfill.logic.ts,packages/orbit-ui/package.json,orbit.workspace.json`: concluído; impacto conservador nos quatro runtimes.
- `NODE_PATH=workspace/app/node_modules TSX_TSCONFIG_PATH=workspace/app/apps/web/tsconfig.json node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test packages/orbit-ui/src/plugins/card-layouts/FacetBackfillPanel.spec.tsx`: 4 testes passaram.
- Typecheck isolado da lógica e spec com TypeScript do Workspace (`--noEmit --skipLibCheck --target es2022 --module nodenext --moduleResolution nodenext`) e typecheck Web do Workspace (`tsc --noEmit --incremental false -p apps/web/tsconfig.json`): passaram. O segundo verifica as projeções atualmente presentes, não a fonte ainda não sincronizada.
- ESLint dos três arquivos com a configuração Web do Workspace: passou, com avisos de detecção de React e diretório pages. Uma primeira tentativa com configuração implícita falhou; outra ignorou arquivos fora da base e não constitui validação.
- `node tools/orbit/cli.mjs shared check`: falhou por bump pendente de `@orbit/ui-source`, oito projeções e quatro locks pendentes. Bump e sync permanecem pendentes, pois suas saídas extrapolam o escopo autorizado. Matriz dos quatro runtimes e gate Forge → Core não foram executados.

A migração dos 471 cartões não foi executada; nenhuma migration foi aplicada, e não houve reinício ou deploy.
### Manifesto do scaffold Core — alinhamento de versões

O gate Core anterior bloqueou antes dos testes porque o manifesto do scaffold declarava versões desatualizadas. O manifesto foi alinhado a Core `1.18.11` e UI `1.4.120`, preservando o status `candidate`, os hashes e os demais campos. O gate deverá ser repetido; esta atualização não comprova sua aprovação.

Validações desta alteração: `impact` concluiu com código 0; a leitura JSON pelo Node passou; `node tools/orbit/cli.mjs core verify --no-receipt` retornou `ok`, sem blockers, com status `planned` (não executou o gate); `git diff --check` passou.


### Integração PostgreSQL do apply de facetas

O teste de integração PostgreSQL passou (1/1) com schema temporário e limpeza em `finally`. Cobriu aceitação e replay sem revisão duplicada, preservação do arquivamento, proposta obsoleta sem faceta de destino e rollback atômico por trigger. Não houve provider externo nem alteração do banco de produto. Executado em `workspace/app/apps/api`:

```sh
source /home/meada/.config/orbit/environments/orbit-dev/api.env
ORBIT_TEST_DB_ADMIN_URL="$DATABASE_URL" ORBIT_TEST_RUNTIME=dev ../../node_modules/.bin/tsx --tsconfig tsconfig.json --test --test-name-pattern='facet backfill applies' src/plugins/codex-ide/codex-ide.integration.spec.ts
```

Em auditoria posterior somente leitura do banco ativo Workspace local, `current_database=orbit_native_prod` e `current_user=orbit_prod_app`; as migrations 240, 241 e 242 estavam presentes. Havia 81 cartões `business-management` e 390 `software-development` (471 no total), todos com faceta de origem e nenhum com faceta complementar. Havia duas propostas rejeitadas e nenhuma faceta de origem ausente. O backfill inicial das facetas de origem está concluído; o preenchimento dual do acervo permanece pendente. A auditoria não realizou escrita real.

O `shared check` e o typecheck/lint reportados anteriormente passaram. O gate Forge → Core não foi reexecutado neste run. O teste em schema temporário comprova os cenários acima, não o preenchimento dual dos cartões reais nem a aprovação do gate. Não houve aplicação de migration em banco de produto, reinício ou deploy neste run; o marco e o goal permanecem abertos.

## Despacho pela faceta Desenvolvimento — revisão 2

O Workspace passou a usar a elegibilidade técnica sem exigir o tipo legado. A leitura de facetas permite cartão ou lista arquivados após a autorização existente do quadro. A escrita continua sujeita ao acesso ativo e à permissão do quadro, com validação pelo armazenamento compartilhado. O despacho confere novamente revisão e hash da faceta após gravar a execução e antes de enviar ao Forge. A autorização imediatamente anterior ao executor também revalida esse snapshot.

- `impact` identificou os quatro consumidores. `shared sync --write` atualizou as projeções autorizadas e os quatro locks de `@orbit/core-source` 1.19.2. `shared check` passou sem diagnósticos.
- As cinco suítes focalizadas de execução, controller, fila remota, layouts e armazenamento de facetas rodaram sequencialmente. Forge teve 44 aprovados e 4 ignorados. Workspace teve 45 aprovados e 3 ignorados. Rumo e Gastro Oceânica tiveram, cada um, 41 aprovados e 7 ignorados. Nenhum teste falhou.
- Os quatro testes locais do gateway Workspace passaram, cobrindo assinatura, rejeição HTTP, replay de nonce e resposta à recusa de autorização. A matriz TypeScript sem emissão passou na API e na web dos quatro runtimes.
- A conciliação Forge passou em `verify-plugin-compatibility.mjs` e `shared check`. Depois, `core verify` planejou o gate sem bloqueios e seis testes selecionados do scaffold Core passaram. O gate Core integral ficou pendente porque inclui criação de refs Git em fixture e o escopo não autoriza essa operação. As suítes integrais e o despacho ponta a ponta com banco e executor reais permanecem sem validação nesta execução.

## Marco Core e auditoria de facetas — atualização da revisão 3

O run de implementação do despacho pela faceta Desenvolvimento teve status `success`, conforme informado no cartão. A validação focalizada da revisão 2 cobriu execução, controller, fila remota, layouts e armazenamento de facetas. Foram 44 testes aprovados e 4 ignorados no Forge, 45 aprovados e 3 ignorados no Workspace, e 41 aprovados e 7 ignorados em cada um de Rumo e Gastro Oceânica, com zero falhas. Os quatro testes locais do gateway Workspace e os typechecks de API e web dos quatro runtimes passaram.

O resultado informado de `core verify --run` fecha o **Marco Core** para `@orbit/core-source` 1.19.2. A conciliação do Forge passou primeiro, o `shared check` ficou sem drift, o scaffold passou 9/9 e a suíte Core teve 408 aprovados, 4 ignorados e zero falhas. O recibo local `.orbit/validations/core-latest.json`, de 2026-12-10 às 01:12:20 UTC, confirma `status=passed` para essa versão. Nesta atualização documental, a compatibilidade de plugins e o `shared check` passaram, e o planejamento de `core verify --no-receipt` retornou sem bloqueios. A execução integral do gate é evidência anterior.

### Distribuição de facetas no Workspace — revisão 4

A auditoria somente leitura do banco Workspace, fornecida no cartão, registrou **474 cartões e 837 facetas**. Dos cartões auditados, **363 têm ambas as facetas** (Gestão e Desenvolvimento) e **111 têm uma única faceta**. As contagens anteriores neste relatório descrevem snapshots históricos.

| Quadro | Cartões com ambas as facetas / total | Cartões com uma faceta |
| --- | ---: | ---: |
| Core | 4/4 | 0 |
| Forge | 10/10 | 0 |
| Gastro Oceânica | 269/269 | 0 |
| Rumo | 5/5 | 0 |
| Workspace | 75/75 | 0 |
| Inbox (interno) | 0/2 | 2 |
| Coleções (interno) | 0/1 | 1 |

Inbox e Coleções ficam fora do acervo canônico de desenvolvimento. A auditoria agregada não detalha por quadro os outros 108 cartões com uma faceta. Semente permanece no histórico como quadro fechado.

Por origem, as 837 facetas somam 471 registros `migration`, 346 `reconciliation` e 20 `manual`. A prévia de backfill registrou `schema240=true`, `toCreate=0` e zero conflitos. A prévia verifica as facetas de origem previstas pelo backfill. A atualização documental usa os números fornecidos, sem nova consulta ao banco ou alteração de dados.

O **goal permanece ativo**. Seguem abertas a revisão semântica e a avaliação dos cartões restantes com uma faceta, com preservação do acervo e histórico. Também permanecem pendentes as demonstrações funcionais do despacho e de falhas no Forge, dos modos do console e da reconciliação pós-run, além dos demais marcos de paridade do IDE, versionamento Git/UI, IA assistiva, operações administrativas, autodesenvolvimento e limpeza legada listados neste relatório.

## Redução de escopo para estabilização — 2026-12-09

Por decisão do usuário, o goal amplo foi dividido: esta entrega prioriza estabilizar os fluxos existentes em Forge, Workspace, Rumo e Gastro Oceânica; requisitos mais amplos permanecem preservados em `docs/project/PROJECT-SPECS-NEXT-PHASE.md`. `PROJECT_SPECS.MD` agora define critérios de aceitação reduzidos e uma única rodada final dirigida por impacto. Os produtos Adope, Safdoulas e Suindá seguem suspensos.

A revisão separou expansões opcionais de lacunas já acordadas. Permanecem no escopo de estabilidade a conciliação bidirecional das facetas e a cobertura do acervo ativo, reconciliação dos cartões impactados por execuções, histórico/versionamento, balões, execução Forge e diffs em modal, além dos fluxos centrais de operação, Rumo e Gastro. O custo será reduzido agrupando checks e evitando repetir verificações idênticas para mudanças locais pequenas; as verificações de mudanças compartilhadas e a rodada final permanecem.

O run Forge `1a1c1ae8-6b15-4f46-8887-0ff8801b5d87`, sobre modelo/esforço, foi cancelado a pedido durante a mudança de prioridade. O status terminal `failed` corresponde ao cancelamento, sem evidência de execução concluída. A alteração permanece sem homologação. O seletor só poderá aparecer como funcional depois de validação; não é motivo para remover os demais fechamentos do goal.

No estado observado nesta revisão, `node tools/orbit/cli.mjs shared check` passou sem drift para `@orbit/core-source` 1.19.2 e `@orbit/ui-source` 1.4.120. O recibo `.orbit/validations/core-latest.json` registra aprovação anterior para Core 1.19.2; isso não substitui o gate final depois da integração.

Como validação proporcional inicial, os typechecks da API e Web Workspace passaram. A suíte dirigida `codex-ide.spec.ts` executou 31 testes: 29 passaram, 1 foi ignorado e 1 falhou em `manual facet edits reject forged reconciliation metadata before writing`. A falha mostra que uma requisição manual alcançou a conexão/escrita quando o contrato esperado é rejeitá-la antes da transação. O cartão de correção foi registrado no quadro Workspace como `035db57e-98c6-45d3-b3b1-d20eca5ebddd`, revisão 1, com fonte compartilhada e quatro runtimes ativos no escopo.

O primeiro despacho do cartão foi recusado por um marcador deixado pelo run anterior. A recuperação foi feita manualmente sob `flock` exclusivo, após confirmar run terminal, PID proprietário inexistente, zero locks PostgreSQL para a raiz, zero execuções ativas e identidade física estável. O run `7cf483a8-e29b-4bc6-8b3d-a565a014a05f` não alterou arquivos.

Um segundo despacho, `93070533-f449-4bd4-953d-0124999d9c4c`, iniciou a sessão Codex, mas falhou com `Supervisor terminou sem comprovação de drenagem.` Após o término, não havia processo Codex descendente ativo; o único filho do processo API era `cloudflared`, não havia advisory lock nem runs ativos, e o run estava terminal. O marcador específico também foi recuperado manualmente sob lock exclusivo, com essas verificações. A causa da falha do supervisor ainda não foi identificada e a correção da faceta não foi executada.

Diagnóstico local de baixo custo: o executável e o `CODEX_HOME` configurados para Forge existem; `codex login status` respondeu `Logged in using ChatGPT`. O mesmo supervisor encerrou esse comando read-only com código 0. Isso confirma que o binário, a sessão local declarada e o supervisor básico iniciam; não confirma qual conta está ativa, refresh do token nem `codex exec` real. Não foi gerada chamada de IA neste diagnóstico.

Não houve alteração do banco de produto, reinício ou deploy. O marcador de quarentena foi removido somente depois de comprovado que não havia escritor, lock ou execução ativa. A versão estável permanece pendente da correção e reteste do defeito e da recuperação confiável do executor Forge.

## Correção de escopo — 2026-12-10

O parágrafo acima intitulado “Redução de escopo para estabilização” descreve uma proposta de sequenciamento e não representa uma alteração aprovada do objetivo. O goal integral de `PROJECT_SPECS.MD` continua ativo; nenhum requisito foi removido ou considerado concluído por ter sido copiado para outro arquivo. `docs/project/PROJECT-SPECS-STABILITY-PLAN.md` é apenas apoio para reduzir repetição durante a execução. Adope, Safdoulas e Suindá permanecem fora do escopo ativo conforme a decisão anterior do usuário; os requisitos pendentes dos produtos ativos continuam sujeitos ao aceite completo.

O pedido para reduzir processamento determinístico foi registrado como política de execução: mudanças pequenas recebem verificações focadas e evidências reaproveitadas por hash; mudanças em fonte compartilhada, contratos, migrações, permissões, fluxos críticos ou marco final mantêm as matrizes e gates correspondentes. Não repetir checks aprovados cujas fontes e condições não mudaram reduz processamento sem diminuir a cobertura exigida pelo goal.

O complemento de eficiência também foi incorporado à filosofia permanente de desenvolvimento interno da Orbita em `AGENTS.md` e `docs/acceleration/README.md`. A especificação ativa do goal mantém a versão específica do fluxo de conclusão. A política reduz repetição e desperdício computacional, sem remover requisitos, critérios de aceite ou verificações finais.

## Diagnóstico adicional do executor

A leitura dos registros do run `93070533-f449-4bd4-953d-0124999d9c4c` confirma que o erro foi registrado no banco Forge e propagado ao cartão Workspace. O transcript local correspondente terminou com `turn_aborted`/`interrupted`; isso confirma interrupção da sessão, mas não identifica qual sinal ou condição a iniciou. Uma medição read-only de 60 consultas `SELECT 1` em cada banco deu p50/p95 de 0,12/0,25 ms no ambiente de desenvolvimento e 0,13/0,17 ms em produção (máximos 11,83/5,01 ms). Não há evidência nessa amostra de que a latência normal do PostgreSQL explique o aborto; ainda é necessário instrumentar o motivo exato da interrupção sem registrar prompts ou segredos.

### Correção do diagnóstico do executor — 2026-12-10

Evidência posterior de kernel e cgroup identificou a causa do run `fc5aa4a5-9f16-4fb6-8081-7dd51eb8a280`: OOM no cgroup de `native-orbit-dev-api.service` às 23:00:57 -03 de 2026-12-09 matou o processo `MainThread` (PID 1951211). O worker Forge ficou sem heartbeat e terminou como interrompido/expirado. A compilação API durante a recuperação terminou com status 137, compatível com o evento, e apontou também um erro TypeScript preexistente em `codex-ide.controller.ts`; esse erro precisa de correção e reteste, mas não é a causa do OOM. O PostgreSQL não é apontado como causa.

Antes do ajuste, o serviço Forge tinha `MemoryHigh=1.25 GiB`, `MemoryMax=1.5 GiB` e `MemorySwapMax=1 GiB`. Foi aplicado somente para a sessão local `MemoryHigh=2 GiB`, `MemoryMax=2.5 GiB`, mantendo `MemorySwapMax=1 GiB`; a leitura posterior confirmou o serviço ativo e uso de cerca de 178 MiB, com pressão instantânea de memória baixa. O ajuste não é configuração versionada e precisa ser avaliado sob carga real; não comprova que toda execução agora passe. O marcador do run terminal foi removido sob `flock` exclusivo depois da confirmação de PID encerrado, ausência de runs e locks ativos e identidade física estável. O intervalo observado do run foi aproximadamente 3m19s entre início e falha; não se atribui toda essa duração à execução do modelo. A correção de faceta permanece pendente.

## Bloqueio de metadados de conciliação em edição manual de facetas

A edição manual aceita apenas `content`, `expected_revision` e `request_key`. A regressão de armazenamento confirma HTTP 400 e zero conexões ou consultas para metadados de conciliação enviados às duas facetas. Os testes do caminho interno preservam a cobertura de revisão de origem, idempotência e conflito. Os testes do Codex IDE cobrem rejeição manual e aceitação autorizada de propostas.

A versão `@orbit/core-source` 1.19.5 foi projetada em Forge, Workspace, Gastro Oceânica e Rumo com os quatro locks atualizados. `shared check` passou sem divergências e `verify-plugin-compatibility.mjs` confirmou os contratos nos quatro runtimes. Passaram 30 testes focados de armazenamento, layouts e propostas por runtime e quatro testes focados do Codex IDE no Workspace.

O TypeScript da API com `--noEmit` passou em Workspace, Gastro Oceânica e Rumo. Forge retornou TS7022 em `apps/api/src/plugins/codex-ide/codex-ide.controller.ts:113`, erro preexistente fora do escopo do cartão. A matriz completa e a segunda etapa do gate Forge → Core ficaram pendentes. O gate padrão inclui builds que escrevem fora dos arquivos autorizados, e a suíte do scaffold cria repositórios temporários e altera seus índices Git.

### Verificação da revisão 3

A anotação explícita da resposta paginada de `model/list` resolveu o TS7022 no Forge. O teste da seleção de modelo passou com RPC simulado. O typecheck completo da API com `--noEmit` passou nos quatro runtimes, com tempos observados de 5,51 s a 5,94 s e pico de RSS de 628536 KiB.

A regressão de armazenamento cobre também metadados de conciliação herdados, com HTTP 400 e zero conexões ou consultas. A versão `@orbit/core-source` 1.19.6 foi sincronizada nos quatro runtimes. Passaram `shared check`, a verificação de compatibilidade do Forge, 30 testes de facetas por runtime e cinco testes de rejeição, autorização e aceitação no Workspace.

A matriz de suítes completas e a segunda etapa do gate Forge → Core continuam pendentes. O plano Core retornou sem bloqueios de catálogo. A execução integral do gate exige builds que escrevem fora do escopo e fixtures que alteram índices e refs Git.

### Gate final após TS7022 — 2026-12-10

Depois da revisão 3, os testes dirigidos de execução, armazenamento e conciliação de facetas passaram nos quatro runtimes: Forge 62 aprovados/4 ignorados; Workspace 82/4; Gastro Oceânica 48/7; Rumo 48/7. O typecheck completo da API também passou nos quatro runtimes. `shared check` confirmou `@orbit/core-source` 1.19.6 e `@orbit/ui-source` 1.4.120 sem divergências; `verify-plugin-compatibility.mjs` passou nos quatro runtimes.

`node tools/orbit/cli.mjs core verify --run` passou sequencialmente: Forge conciliou os 65 plugins registrados sem diagnósticos e confirmou as projeções; a suíte do scaffold passou 9/9 e a suíte Core passou 409/413 (4 ignorados, zero falhas). O recibo `.orbit/validations/core-latest.json` registra aprovação para `@orbit/core-source` 1.19.6, API Core 1.0.1, fingerprint `058be36794f6043c19f34a00041ed024f9c4cda4699049295e22ca971ffac8d1`.

`git diff --check` passou. Este gate fecha a validação Forge → Core desta revisão e substitui a anotação de gate pendente acima. Não é a matriz completa de suítes de todos os runtimes nem uma prova ponta a ponta de todos os critérios do goal; esses fechamentos permanecem pendentes.

## Modelo e esforço na reconciliação Codex — revisão 2

A limpeza do catálogo no Sidebar passou para os eventos de navegação e atualização para corrigir a atualização síncrona de estado dentro do efeito React. O Sidebar foi testado em Chromium em larguras de 360 px e 1280 px, com as APIs interceptadas por fixtures e sem iniciar os runtimes. O teste carregou o catálogo pelo endpoint do Workspace, selecionou modelo e esforço, verificou a preferência ao alternar ambiente e ator e restaurou o padrão do Forge. A requisição enviou a combinação selecionada. A caixa de execução permaneceu desmarcada após selecionar modelo e esforço. Somente depois de marcá-la, o fluxo pediu um despacho para o cartão elegível, após receber a reconciliação concluída. O balão apresentou a transição v2 → v3.

O teste também confirmou que o formulário preserva o pedido após erro acionável, repete a chave para os mesmos parâmetros e gera outra chave ao trocar o esforço. Após atualizar um catálogo sem o esforço salvo, o Sidebar bloqueou o envio até a escolha de uma combinação válida ou do padrão. Essa evidência cobre o componente real e suas requisições simuladas. A seleção se aplica à reconciliação de cartões. A sessão geral de planejamento permanece sem seletor.

Os testes direcionados do gateway Forge passaram (11 de 11). Eles verificaram autorização, catálogo paginado, exclusão de modelos ocultos, encaminhamento dos valores ao adapter e rejeição de um modelo removido mesmo com outro modelo disponível. Os testes direcionados de serviço e sessões no Workspace passaram (34, com 1 caso reservado para runtimes de produto ignorado). O novo caso verificou que seleção incompleta, modelo removido e esforço removido não chegam à operação de reconciliação. As chamadas ao provider foram simuladas.

**Aceite pendente de idempotência no servidor.** O hash do manifesto produzido pelo serviço de reconciliação inclui a seleção. A rota `POST /codex-ide/reconcile-cards` calcula separadamente o hash usado na reserva e no replay e omite modelo e esforço. Pelo fluxo observado, a mesma chave pode retornar um resultado anterior mesmo com outra combinação. A rota também reserva a chave antes de validar a combinação, o que pode impedir uma nova tentativa com a mesma chave após falha de validação. A correção e o teste do replay persistido precisam abranger a rota em `workspace/app/apps/api/src/main.ts`, fora do escopo de escrita desta execução.

| Runtime | Testes da API aprovados | Ignorados pela suíte | TypeScript API e Web | Lint |
| --- | ---: | ---: | --- | --- |
| Forge | 456 | 2 | Passou | Passou |
| Workspace | 461 | 2 | Passou | Passou após corrigir o efeito do Sidebar |
| Gastro Oceânica | 459 | 5 | Passou | Passou |
| Rumo | 419 | 5 | Passou | Passou |

As contagens acima correspondem aos comandos executados, com zero falhas no resultado final. O ensaio PostgreSQL de Gastro foi retirado do comando por aplicar migrações em um banco de teste. Nenhum teste com provider real foi executado nesta rodada.

A verificação Forge → Core foi executada por etapas, sem gravar recibo. A compatibilidade de plugins e a integridade das projeções passaram no Forge. Em seguida, a suíte Core passou com 409 testes aprovados e 4 ignorados. O filtro inicial do scaffold não excluiu a fixture que cria um commit em repositório temporário. A rodada com seleção explícita dos demais casos passou com 8 testes aprovados. Os comandos Git da fixture atuaram no repositório temporário, removido pelo próprio teste.

O teste do Sidebar passou com Node 24.20.0 e Chrome 152 em 4,27 s de duração total na rodada final. `git diff --check` passou nos arquivos versionados do escopo. A reprovação do replay com parâmetros divergentes continua pendente para o aceite do cartão.

## Gastro Oceânica · Pessoas atendidas, revisão 3

A lista de pacientes e o detalhe administrativo foram atualizados na UI Gastro. A revisão estática comparou os dois GETs de registros com o controller, o filtro por unidade, a autorização por registro e os schemas de atendimento e agenda. O detalhe usa a leitura autenticada existente. As novas seções filtram o vínculo com o cadastro aberto e mostram somente metadados dos registros retornados.

O TypeScript Web da Gastro passou com `--noEmit --incremental false` em 8,20 s, com pico de RSS de 612.428 KiB. O `git diff --check` passou nos três arquivos autorizados. As instruções finais do cartão restringiram a validação a esses checks. O smoke autenticado com dados sintéticos permanece pendente e não houve execução de browser, lint amplo ou matriz de runtimes.

Dois limites ficaram fora do escopo de escrita. Os atalhos da navegação global ainda usam **Prontuários**. A API de listagem tem limite de 100 registros por tipo antes do filtro por paciente e pode retornar uma resposta vazia quando a autorização por registro excluir todas as linhas. A UI sinaliza o limite quando atingido e distingue erros HTTP de respostas vazias.

## Gastro Oceânica · Contraste em Pacientes, revisão 4

Os cards de paciente e as seções Histórico de consultas e Agendamentos agora usam os tokens de superfície, texto e borda do shell. No tema claro, os valores padrão são branco, #172b4d e #626f86 para texto, e #dfe1e6 para bordas. Os cards e links respondem ao passar o mouse, e os controles usam o contorno de foco do shell. A revisão estática conferiu as classes aplicadas e a regra de foco em `globals.css`.

O TypeScript Web da Gastro passou com `--noEmit --incremental false` em 8,23 s, com pico de RSS de 615.520 KiB. O `git diff --check` passou nos dois arquivos autorizados. A validação visual em navegador e o smoke autenticado da API ficaram fora do escopo desta revisão, que se limitou ao contraste.
