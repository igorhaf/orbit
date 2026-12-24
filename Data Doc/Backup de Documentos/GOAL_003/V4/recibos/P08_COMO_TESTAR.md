# P08 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P08_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Vínculo entre fila, tentativa, gateway e evento OAM
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 50s node --max-old-space-size=192 --test --test-concurrency=1 tools/orbit/webhook-correlation.postgres.test.mjs
- Critérios: R12, R13
- Pré-condições:
  - Node, dependências Forge, PostgreSQL nativo local (pg_config ou ORBIT_TEST_PG16_BIN).
  - Fixture inicia cluster próprio em socket privado, nenhuma variável DATABASE_URL de produto.

Passos:
1. Na raiz executar o comando indicado com pg_config local e usuário comum.
2. Conferir TAP, inclusive casos de replay, cancelamento, erro e leitura antes e depois de 344.

**Esperado:** Uma fixture passa. Dois recibos por run, zero duplicações e conclusão tardia sem reabrir o run cancelado.
**Observado:** 1/1 passou. Dois runs, quatro transportes vinculados, quatro sem vínculo e uma perda agregada. PostgreSQL 18 isolado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_GATEWAYS_EVIDENCE.json

## 2. Turnos concorrentes, erro de confirmação e métricas compartilhadas
- Modo: cli
- Local/comando/rota: forge/app; testes de transporte, planejamento e tracker
- Critérios: R12, R13
- Pré-condições:
  - Dependências locais Forge e Node 22.
  - RPC e processos sintéticos; sem provedor real.

Passos:
1. Em forge/app executar env TSX_TSCONFIG_PATH=apps/api/tsconfig.json nice -n 15 timeout 30s node --max-old-space-size=256 --import tsx --test --test-concurrency=1 apps/api/src/plugins/codex-ide/{codex-transport,planning-budget}.spec.ts apps/api/src/infrastructure/interactive-process-resources.spec.ts
2. Executar env TSX_TSCONFIG_PATH=apps/api/tsconfig.json nice -n 15 timeout 30s node --max-old-space-size=256 --import tsx --test --test-concurrency=1 --test-name-pattern 'runtime resource samples are bounded' apps/api/src/architecture-observability.spec.ts
3. Executar env TSX_TSCONFIG_PATH=apps/api/tsconfig.json nice -n 15 timeout 40s node --max-old-space-size=256 --import ./node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 apps/api/src/integration-observation-collector.spec.ts apps/api/src/plugins/codex-ide/codex-transport.spec.ts apps/api/src/plugins/webhook-delivery-claim.spec.ts

**Esperado:** Timeout e cancelamento não atribuem CPU/RSS individual; amostras globais não aparecem nos filtros individuais.
**Observado:** 10/10 turnos, 1/1 agregação e 19/19 de transporte, entrega e coleta.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_GATEWAYS_EVIDENCE.json

## 3. Autoria do vínculo e corridas do worker
- Modo: document
- Local/comando/rota: packages/orbit-core/src/execution/execution.service.ts e tools/orbit/webhook-correlation.postgres.test.mjs
- Critérios: R12
- Pré-condições:
  - Fonte corrente e P08_EVIDENCE.json.

Passos:
1. Verificar que o segundo argumento de callForgeRunGateway vem do run persistido e conferir run.source_run_id no Forge.
2. No diretório forge/app, com DATABASE_URL apontando exclusivamente para cluster PostgreSQL descartável em socket privado, executar env TSX_TSCONFIG_PATH=apps/api/tsconfig.json nice -n 15 timeout 30s node --max-old-space-size=256 --import tsx --test --test-concurrency=1 apps/api/src/execution/workspace-run-repository.spec.ts
3. Conferir 14 aprovações e nenhum skip.

**Esperado:** Fila e autoridade preservadas em cancelamento concorrente, inclusive quando a conclusão chega depois.
**Observado:** 14/14 com PostgreSQL 18 descartável, sem skips. Revisão estática do vínculo nos hosts e em SQL.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_GATEWAYS_EVIDENCE.json

## 4. Projeções e gate integrado
- Modo: cli
- Local/comando/rota: raiz do monorepo
- Critérios: R12, R13
- Pré-condições:
  - Dependências dos quatro runtimes locais.

Passos:
1. Executar node tools/orbit/cli.mjs shared check.
2. Conferir recibo Core em .orbit/validations/core-latest.json e SHA256 registrado.
3. Executar node tools/orbit/cli.mjs dsr inspect --spec "Data Doc/GOAL_003_MODULAR_V4/P08_DSR_GATEWAYS.json" e conferir campos de inspeção.

**Esperado:** Projeções íntegras e gate Forge seguido do Core aprovado.
**Observado:** Quatro projeções conciliadas, sete passos aprovados. DSR aguarda observação operacional.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_GATEWAYS_EVIDENCE.json
