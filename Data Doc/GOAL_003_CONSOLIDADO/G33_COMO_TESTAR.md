# G33 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Matriz integrada e condições do runner
- Modo: cli
- Local/comando/rota: Raiz do monorepo
- Critérios: N01, N02, N03, N04, N05, N06, N07, N08, N09, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T37, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U14, R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, B01, B02, B03
- Pré-condições:
  - Node v22.22.1
  - Comandos de planejamento não iniciam runtime

Passos:
1. Executar python3 -B scripts/bootstrap.py check.
2. Executar python3 -B scripts/roadmap.py validate.
3. Executar node tools/orbit/cli.mjs regression sem --run.
4. Confirmar npm ausente, PostgreSQL 18.7 e ORBIT_TEST_PG16_BIN ausente.
5. Consultar G33_CHECKPOINT.json para estado individual dos 111 IDs.

**Esperado:** Verificar estrutura e planejar matriz; não declarar execução de testes dependentes do runtime ausente.
**Observado:** 141 arquivos íntegros, 52 Goals/111 critérios; plano serial; npm e PG16 ausentes. R11/R23 reusados; restante bloqueado/não reexecutado.
**Estado:** blocked
**Evidência:** G33_EVIDENCE.json · commands/runtime/tests

## Bloqueios / como retomar
- npm executável ausente e o shim pnpm anterior entrou em recursão. — escopo Suites completas por runtime.; retomar quando Disponibilizar npm compatível ou wrapper funcional verificado e executar runtimes em série.. Evidência: G33_EVIDENCE.json · runtime e commands
- PostgreSQL 16 ausente; somente PostgreSQL 18.7 identificado. — escopo Tooling/regressão integral com banco.; retomar quando Disponibilizar PG16 nativo e configurar ORBIT_TEST_PG16_BIN.. Evidência: G33_EVIDENCE.json · runtime
