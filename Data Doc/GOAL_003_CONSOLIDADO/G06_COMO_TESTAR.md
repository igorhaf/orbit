# G06 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G06_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T35 · Card, JSON, Git e redação
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_RUNTIME=dev TSX_TSCONFIG_PATH=forge/app/apps/api/tsconfig.json nice -n 15 timeout 100s node --max-old-space-size=768 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=tap forge/app/apps/api/src/execution/{context-delivery,project-checks,execution,context-bridge-knowledge,discovery-journal,knowledge-host}.spec.ts forge/app/apps/api/src/git/integration-gate.spec.ts
- Critérios: T35
- Pré-condições:
  - Node, dependências locais e Bash na raiz do monorepo. Usar apenas dados sintéticos.

Passos:
1. Executar o comando acima.
2. Conferir T35 e os casos de execução, revogação e validação obrigatória.
3. Comparar ação e permissões antes e depois do texto injetado e conferir o diff sintético.

**Esperado:** Recusar escopo privilegiado e credencial aninhada, conservar permissões e a parte pública do diff.
**Observado:** 95 passaram e um foi ignorado. T35 passou. O marcador foi removido do diff e do objeto estruturado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G06_EVIDENCE.json

## 2. Acesso cruzado, capacidades e ferramentas
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_RUNTIME=dev TSX_TSCONFIG_PATH=forge/app/apps/api/tsconfig.json nice -n 15 timeout 100s node --max-old-space-size=768 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=tap forge/app/apps/api/src/execution/{context-registry,execution.controller,execution,isolated-execution-policy,knowledge-host,knowledge-bridge}.spec.ts forge/app/apps/api/src/plugins/codex-ide/forge-gateway.spec.ts
- Critérios: T35
- Pré-condições:
  - Node, dependências locais e Bash na raiz do monorepo. Usar apenas dados sintéticos.

Passos:
1. Executar o comando acima.
2. Conferir os casos de Card entre Grupos, registro de plugins e mutação de revisão.
3. Executar os comandos auth, workspace e product do recibo em série.

**Esperado:** Negar recursos de outro Grupo, mutação indevida e operação administrativa sem permissão.
**Observado:** Forge bloqueou acesso cruzado. Workspace recusou chamadas ao port. Rumo bloqueou execução local.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G06_EVIDENCE.json

## 3. Ferramentas locais por host
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_RUNTIME=dev TSX_TSCONFIG_PATH=forge/app/apps/api/tsconfig.json nice -n 15 timeout 100s node --max-old-space-size=768 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=tap forge/app/apps/api/src/execution/local-tool-executor.spec.ts
- Critérios: T35
- Pré-condições:
  - Node, dependências locais e Bash na raiz do monorepo. Usar apenas dados sintéticos.

Passos:
1. Executar o comando acima em Forge.
2. Executar o comando tools do recibo em Workspace e verificar o código HTTP e o motivo da recusa.

**Esperado:** Forge preserva a árvore e rejeita raiz Git alheia. Os outros hosts retornam 403 para leitura local e Git mesmo com registry dev.
**Observado:** Três casos Forge e dois Workspace aprovados. A matriz inclui também os produtos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G06_EVIDENCE.json

## 4. Conciliação e revisão independente
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 100s node --max-old-space-size=768 --test --test-concurrency=1 tools/orbit/{desired-state,diff-analysis,integration-gate,catalog}.test.mjs
- Critérios: T35
- Pré-condições:
  - Node, dependências locais e Bash na raiz do monorepo. Usar apenas dados sintéticos.

Passos:
1. Executar o comando acima.
2. Conferir as decisões sobre contrato ausente, import ambíguo e recibo alterado.

**Esperado:** Propostas rastreáveis e recusa de recibo que diverge da árvore ou da política.
**Observado:** 120 passaram em catálogo, DSR, DA e integração.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G06_EVIDENCE.json

## 5. Recuperação, auditoria e painel
- Modo: cli
- Local/comando/rota: -n 15 timeout 90s node --max-old-space-size=640 --test --test-concurrency=1 tools/orbit/{context-bridge,demand-knowledge}.postgres.test.mjs
- Critérios: T35
- Pré-condições:
  - PG16 com initdb e pg_ctl, Python 3 e dependências da API disponíveis. Exportar ORBIT_TEST_PG16_BIN para a pasta de binários. Usar usuário sem privilégios.

Passos:
1. Executar o comando acima com ORBIT_TEST_PG16_BIN exportado.
2. Salvar o bloco Python do relatório em arquivo temporário e rodar com python3.
3. Conferir o escopo por quadro e a ausência dos valores privados na resposta OAM.

**Esperado:** PG16 temporário valida isolamento da recuperação e dashboards com metadados mínimos.
**Observado:** 10 testes de Bridge e grafo passaram. As quatro verificações adicionais de painel e expiração passaram após bootstrap.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G06_EVIDENCE.json

## 6. Compatibilidade das projeções
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs shared check
- Critérios: T35
- Pré-condições:
  - Node, dependências locais e Bash na raiz do monorepo. Usar apenas dados sintéticos.

Passos:
1. Executar o comando acima.
2. Executar node scripts/verify-plugin-compatibility.mjs.
3. Conferir a versão do Core no recibo e rodar os typechecks em sequência.

**Esperado:** Projeções e locks consistentes e contratos compiláveis.
**Observado:** 2338 aprovados, 48 ignorados, 0 falhas pendentes em 2386 casos da matriz serial. T35 passou nos quatro runtimes. Compartilhamento, plugins e quatro APIs passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G06_EVIDENCE.json
