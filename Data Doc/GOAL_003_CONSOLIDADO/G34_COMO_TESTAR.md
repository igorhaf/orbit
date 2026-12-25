# G34 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. MCP e emissão autorizada
- Modo: document
- Local/comando/rota: Data Doc/Backup de Documentos/GOAL_003/V4/recibos
- Critérios: R04, R05
- Pré-condições:
  - Somente leitura dos recibos arquivados.

Passos:
1. Comparar sourceHashes de P02_ATUAL_EVIDENCE.json com sha256sum das três fontes.
2. Localizar o run ac0adda9-065f-4410-8c78-6742d9b89e80 em P03_MAINTENANCE_EVIDENCE.json e conferir capacidades e eventos OAM.

**Esperado:** Escopo e limites preservados. Separar emissão, entrega e consumo.
**Observado:** R04 com 33 fixtures e três hashes atuais. Causa histórica indeterminada. O Workspace autorizou e emitiu context.describe (1.381 bytes) e knowledge.search (3.685 bytes) no mesmo run. A busca levou 3.932 ms. Agente, modelo, orçamento, consumo agregado, escopo e cinco eventos OAM correlacionados. Entrega ao modelo sem confirmação e consumo por ferramenta desconhecido.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 2. Impacto, revisão e proteção do executor
- Modo: cli
- Local/comando/rota: Raiz do repositório
- Critérios: R07, R09, R11
- Pré-condições:
  - Node 22.22.1 e Git em DEV. Sem iniciar a matriz.

Passos:
1. nice -n 15 timeout 90s node --max-old-space-size=420 --test --test-concurrency=1 tools/orbit/regression.test.mjs tools/orbit/integration-gate.test.mjs tools/orbit/diff-analysis.test.mjs tools/orbit/observability.test.mjs
2. Conferir os casos safe change, ambiguous import, stale review e os dois testes product regression.

**Esperado:** Rejeitar revisão antiga, evidência divergente e npm sombreado antes do banco. Cada lock altera o hash.
**Observado:** 87/87. P07 cobre PCE, DSR, Validation Engine, OKE e Integration Gate na mesma revisão. O teste atual rejeitou divergências e preservou revisão para ambiguidade, escapes e incerteza de namespace.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 3. Forge isolado
- Modo: fixture
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: R13, R16, R17, R19
- Pré-condições:
  - Seguir Preparação do relatório. Usar apenas a cópia DEV e os binários privados.

Passos:
1. env -i PATH=$NODE_BIN:/usr/bin:/bin LANG=C.UTF-8 ORBIT_TEST_PG16_BIN=$DEV/bin ORBIT_TEST_RUNTIME=dev TSX_TSCONFIG_PATH=forge/app/apps/api/tsconfig.json nice -n 16 timeout 85s node --max-old-space-size=384 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 forge/app/apps/api/src/integration-observation-collector.spec.ts forge/app/apps/api/src/infrastructure/interactive-process-resources.spec.ts
2. env -i PATH=$NODE_BIN:/usr/bin:/bin LANG=C.UTF-8 ORBIT_TEST_PG16_BIN=$DEV/bin ORBIT_TEST_RUNTIME=dev TSX_TSCONFIG_PATH=forge/app/apps/api/tsconfig.json nice -n 16 timeout 85s node --max-old-space-size=384 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 tools/orbit/credential-migration.postgres.test.mjs tools/orbit/p10-retention.postgres.test.mjs
3. env -i PATH=$NODE_BIN:/usr/bin:/bin LANG=C.UTF-8 ORBIT_TEST_PG16_BIN=$DEV/bin ORBIT_TEST_RUNTIME=dev TSX_TSCONFIG_PATH=forge/app/apps/api/tsconfig.json nice -n 16 timeout 85s node --max-old-space-size=384 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 tools/orbit/p11-loss-recovery.postgres.test.mjs

**Esperado:** Evitar dupla atribuição, limitar retenção e fila, reproduzir após falha sem duplicar, recusar acesso indevido.
**Observado:** 17/17 na API e 3/3 em PostgreSQL. Sobreposição sem dupla contagem. Retenção em lotes. Cinco relatórios duráveis e 256 sem confirmação. Após 503, quatro cadernos e 20 pares OAM. Recusas 401/403.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 4. Cobertura integrada
- Modo: cli
- Local/comando/rota: Raiz do repositório
- Critérios: R22
- Pré-condições:
  - Node disponível.

Passos:
1. node tools/orbit/architecture/check-goal-coverage.mjs
2. Comparar integratedStatus e goalComplete com P15_EVIDENCE.json e separar o run assistido R05.

**Esperado:** Indicar lacunas mesmo com 22 passos determinísticos válidos.
**Observado:** 22/22 e 104 subrequisitos. 62/67 seções, §§1,32,42,56,57 parciais. R10 continua parcial. Sem prova assistida integral.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 5. Matriz G33
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: T37
- Pré-condições:
  - Consulta local sem promoção ou chamada externa.

Passos:
1. Localizar T37 em Pendências.
2. Conferir o bloqueio em G34_CHECKPOINT.json e a condição de retomada.

**Esperado:** G33 deve usar npm nativo, PG16 e dependências limpas em DEV, um runtime por vez.
**Observado:** Ambiente focal recuperado. Faltam API completa, lint, build e e2e por runtime.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 6. Cards e autoridade
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: T35, U11, U14, N12, N14
- Pré-condições:
  - Consulta local sem promoção ou chamada externa.

Passos:
1. Localizar T35 U11 U14 N12 N14 em Pendências.
2. Conferir o bloqueio em G34_CHECKPOINT.json e a condição de retomada.

**Esperado:** G06/G24/G30/G32 devem exercitar dois atores e revisões concorrentes sem fechamento indevido.
**Observado:** MCP e transporte têm negativas. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 7. Forge e Core
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: N04, N06, N09
- Pré-condições:
  - Consulta local sem promoção ou chamada externa.

Passos:
1. Localizar N04 N06 N09 em Pendências.
2. Conferir o bloqueio em G34_CHECKPOINT.json e a condição de retomada.

**Esperado:** G07/G08 devem rejeitar regra de produto no Core, ciclos e API incompatível no pipeline.
**Observado:** Ciclo já recusado em Core 506 histórico. P07 cobre impacto, mas faltam decisão de destino e bloqueio contínuo.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 8. Promoção
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: T05, T36, T40, T44, N16, N17
- Pré-condições:
  - Consulta local sem promoção ou chamada externa.

Passos:
1. Localizar T05 T36 T40 T44 N16 N17 em Pendências.
2. Conferir o bloqueio em G34_CHECKPOINT.json e a condição de retomada.

**Esperado:** G12/G16/G25 devem testar dois repositórios alterados e um intacto, promoção simulada com hash e contador zero, recusa sem prova.
**Observado:** Gate local rejeita prova obsoleta. Faltam jornada completa, composição multi-repo e versão observada.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 9. Reconciliação
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: T15
- Pré-condições:
  - Consulta local sem promoção ou chamada externa.

Passos:
1. Localizar T15 em Pendências.
2. Conferir o bloqueio em G34_CHECKPOINT.json e a condição de retomada.

**Esperado:** G09 deve interromper entre destinos e comparar versões, tags e estado do painel após replay.
**Observado:** Recuperação OAM e de cadernos não comprova outbox SQL, Git e índice.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 10. Agentes e fallback
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: T27, T28, N19, N21
- Pré-condições:
  - Consulta local sem promoção ou chamada externa.

Passos:
1. Localizar T27 T28 N19 N21 em Pendências.
2. Conferir o bloqueio em G34_CHECKPOINT.json e a condição de retomada.

**Esperado:** G16/G18/G20/G26 devem simular fornecedor proibido, erro transitório, limite de tentativas e retomada sem efeitos duplicados.
**Observado:** O run P03 não comprova seleção determinística, ACL da biblioteca ou limites de transferência.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## Bloqueios / como retomar
- Ambiente focal recuperado. Faltam API completa, lint, build e e2e por runtime. — escopo T37; retomar quando G33 deve usar npm nativo, PG16 e dependências limpas em DEV, um runtime por vez.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- MCP e transporte têm negativas. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial. — escopo T35 U11 U14 N12 N14; retomar quando G06/G24/G30/G32 devem exercitar dois atores e revisões concorrentes sem fechamento indevido.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Ciclo já recusado em Core 506 histórico. P07 cobre impacto, mas faltam decisão de destino e bloqueio contínuo. — escopo N04 N06 N09; retomar quando G07/G08 devem rejeitar regra de produto no Core, ciclos e API incompatível no pipeline.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Gate local rejeita prova obsoleta. Faltam jornada completa, composição multi-repo e versão observada. — escopo T05 T36 T40 T44 N16 N17; retomar quando G12/G16/G25 devem testar dois repositórios alterados e um intacto, promoção simulada com hash e contador zero, recusa sem prova.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Recuperação OAM e de cadernos não comprova outbox SQL, Git e índice. — escopo T15; retomar quando G09 deve interromper entre destinos e comparar versões, tags e estado do painel após replay.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- O run P03 não comprova seleção determinística, ACL da biblioteca ou limites de transferência. — escopo T27 T28 N19 N21; retomar quando G16/G18/G20/G26 devem simular fornecedor proibido, erro transitório, limite de tentativas e retomada sem efeitos duplicados.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
