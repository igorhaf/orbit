# P16 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Cobertura final e vínculo da execução
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
- Critérios: R23, R24
- Pré-condições:
  - Na raiz do monorepo, Node 24.20.0 e dependências locais disponíveis. Execute em série.
  - Acesso local de leitura para verificar os vínculos.

Passos:
1. node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
2. Comparar a saída com coverage no recibo de P16.

**Esperado:** 67 seções, 104 subrequisitos e 22 passos validados com liveBindingsVerified e goalComplete verdadeiros.
**Observado:** 67/67, 104/104 e 22/22. Vínculos verificados. Ramo assistido PARCIAL.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 2. Conciliação e revisão do comportamento
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
- Critérios: R23, R24
- Pré-condições:
  - Na raiz do monorepo, Node 24.20.0 e dependências locais disponíveis. Execute em série.

Passos:
1. node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
2. node --test --test-concurrency=1 --test-name-pattern='literal lazy imports|declared runtime module candidates|impact through verification and gate|dynamic reads, bound receivers|runtime initialization order|import and reexport dependency order' tools/orbit/catalog.test.mjs tools/orbit/diff-analysis.test.mjs tools/orbit/integration-gate.test.mjs
3. node tools/orbit/cli.mjs evolution inventory

**Esperado:** Recusar alterações de prova e importação ambígua. Conferir separadamente grant.
**Observado:** 14 testes passaram. R10 resolvido, ambiguidade bloqueada e inventário sem concessão.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 3. Correlação e retenção em banco privado
- Modo: fixture
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/p16-telemetry.postgres.test.mjs
- Critérios: R23, R24
- Pré-condições:
  - Na raiz do monorepo, Node 24.20.0 e dependências locais disponíveis. Execute em série.
  - Use usuário sem privilégios e ORBIT_TEST_PG16_BIN apontando para os binários do PostgreSQL 16. Somente banco criado pela fixture.

Passos:
1. node --test --test-concurrency=1 tools/orbit/p16-telemetry.postgres.test.mjs
2. Conferir p15Windows e telemetry no recibo. Comparar bytes desconhecidos com os intervalos de I/O conhecidos.

**Esperado:** Preservar a fronteira de 30 dias, dados de domínio e vínculo de origem.
**Observado:** Um teste passou. Sete tabelas com expiração, 29 sentinelas preservadas. Sete relações observadas e nove verificadas no laboratório de P15.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 4. Promoção em laboratório
- Modo: fixture
- Local/comando/rota: node tools/orbit/cli.mjs evolution demo
- Critérios: R23, R24
- Pré-condições:
  - Na raiz do monorepo, Node 24.20.0 e dependências locais disponíveis. Execute em série.
  - Use usuário sem privilégios e ORBIT_TEST_PG16_BIN apontando para os binários do PostgreSQL 16. Somente banco criado pela fixture.

Passos:
1. node tools/orbit/cli.mjs evolution demo
2. Comparar candidate, homolog e replica na mesma execução. Conferir refused e next.verified.

**Esperado:** Mesmo artefato nos dois destinos privados, saúde confirmada e recusa de destino real.
**Observado:** Nove verificações, dois recibos de destino, sete recusas e nenhuma autorização operacional.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 5. Síntese e referências
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
- Critérios: R23, R24
- Pré-condições:
  - Checkout com histórico Git.

Passos:
1. Ler os 13 itens de §56 e as oito linhas de §57 no relatório de P16.
2. git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/P15_CHECKPOINT.json"

**Esperado:** Vincular decisões e revisões sem alterar os recibos de origem.
**Observado:** Base 6bac3089, P06 c6a43b38 e P16 anterior 1d9bf904. Treze decisões registradas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 6. Dispensa do operador
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
- Critérios: R23, R24
- Pré-condições:
  - Dispensa vigente e restrições da trilha P.

Passos:
1. Consultar os limites de R24 no relatório. Preservar a distinção entre o laboratório e a operação externa.

**Esperado:** Sem ação externa ou inspeção visual pessoal.
**Observado:** Provedores reais e intervenção pessoal dispensados. Sem promoção operacional.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json
