# P08 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P08_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Claim, reassunção e callback fora de ordem
- Modo: cli
- Local/comando/rota: raiz do monorepo; tools/orbit/webhook-correlation.postgres.test.mjs
- Critérios: R12, R13
- Pré-condições:
  - Node, dependências Forge, PostgreSQL nativo local (pg_config ou ORBIT_TEST_PG16_BIN).
  - Fixture inicia cluster próprio em socket privado, nenhuma variável DATABASE_URL de produto.

Passos:
1. Executar node --test tools/orbit/webhook-correlation.postgres.test.mjs.
2. Conferir tentativa 1 recuperada pela tentativa 2 e estado delivered preservado após callback tardio.
3. Conferir dois recibos correlacionados e uma linha legada; operação atual e tentativa distinta.

**Esperado:** 1 teste aprovado, callbacks antigos não modificam estado, par operação/tentativa não duplica.
**Observado:** 1 aprovado, zero falhas, 3 linhas (1 legada e 2 tentativas).
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_EVIDENCE.json

## 2. Turnos concorrentes, erro de confirmação e métricas compartilhadas
- Modo: cli
- Local/comando/rota: forge/app; testes de transporte, planejamento e tracker
- Critérios: R12, R13
- Pré-condições:
  - Dependências locais Forge e Node 22.
  - RPC e processos sintéticos; sem provedor real.

Passos:
1. Executar cd forge/app && TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/codex-ide/{codex-transport,planning-budget}.spec.ts apps/api/src/infrastructure/interactive-process-resources.spec.ts.
2. Conferir cenário timed-out RPC e confirmação inválida no teste de planejamento; confirmar recibo único e recursos de janelas sobrepostas desconhecidos.
3. Executar TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-name-pattern "runtime resource samples are bounded" apps/api/src/architecture-observability.spec.ts.

**Esperado:** Timeout e cancelamento não atribuem CPU/RSS individual; amostras globais não aparecem nos filtros individuais.
**Observado:** Cenários passaram nas suítes focais; teste específico de agregação 1/1, zero falhas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_EVIDENCE.json

## 3. Limite de correlação nos demais transportes
- Modo: document
- Local/comando/rota: packages/orbit-observability/src/infrastructure/observability-queries.ts, função integrationTransportEventsSql
- Critérios: R12
- Pré-condições:
  - Fonte corrente e P08_EVIDENCE.json.

Passos:
1. Localizar SELECT de recibos de integração.
2. Conferir campos card_id/run_id/project_id nulos no SELECT de transporte.
3. Conferir a proposta DSR e o estado não inspecionado da telemetria dos ambientes.

**Esperado:** Vínculos de execução autorizados propagados aos transportes que pertencem a uma execução.
**Observado:** Vínculo de webhook local via operation_id e turno Forge preservado; demais transportes ainda sem vínculo run e ativação operacional ausente.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_RELATORIO.md

## 4. Projeções e gate integrado
- Modo: cli
- Local/comando/rota: raiz do monorepo
- Critérios: R12, R13
- Pré-condições:
  - Dependências dos quatro runtimes locais.

Passos:
1. Executar node tools/orbit/cli.mjs shared check.
2. Consultar .orbit/validations/core-latest.json; para revalidar alterações futuras executar node tools/orbit/cli.mjs core verify --run.
3. Conferir P08_KR_RECEIPT.json e P08_DSR_PROPOSTA.json; DSR é proposta, não promoção.

**Esperado:** Projeções íntegras e gate Forge seguido do Core aprovado.
**Observado:** Shared check e compatibilidade passaram nos quatro; sete comandos do gate aprovados, 607 testes Core passaram, 4 ignorados, 9 scaffold passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P08_EVIDENCE.json

## Bloqueios / como retomar
- Transportes de gateway/integrações restantes não vinculam explicitamente identidade local/remota de run; SQL de eventos preserva run_id nulo. — escopo R12; P09, G21 e G29 dependem de P08.; retomar quando Completar vínculo a partir da autoridade da execução e do claim, validar callbacks/cancelamentos e deduplicação em fixture multi-run, integrar a consulta OAM. Revalidar migração nos runtimes autorizados e registros KR/DSR afetados.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P08_EVIDENCE.json
