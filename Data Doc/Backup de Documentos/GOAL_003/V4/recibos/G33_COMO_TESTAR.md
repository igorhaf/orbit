# G33 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/G33_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Inspecionar receipt integrado existente
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G33_EVIDENCE.json
- Critérios: N01, N02, N03, N04, N05, N06, N07, N08, N09, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T37, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U14, R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, B01, B02, B03
- Pré-condições:
  - Checkout main no commit base registrado; receipt local preservado.

Passos:
1. Abrir receipt referenciado.
2. Conferir sourceBefore/sourceAfter e passos por runtime.
3. Verificar saídas de Core, web, supplemental, typecheck, API base, lint e tooling.

**Esperado:** Fontes estáveis; resultados pass/fail/blocked preservados sem declarar cobertura integral.
**Observado:** Core e etapas web/supplemental/typecheck passaram; API/lint falharam sem npm; tooling bloqueado sem PG16.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G33_EVIDENCE.json

## Bloqueios / como retomar
- Ambiente local sem executável npm; execução via alias pnpm gerou recursão e foi interrompida. — escopo Suítes base de API e lint nos quatro runtimes.; retomar quando Executável npm compatível disponível e execução serial por runtime com receipt novo.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G33_EVIDENCE.json
- A etapa tooling requer PostgreSQL nativo 16; só PG18 está instalado. — escopo Testes tooling T/U/N/R/B dependentes do gate completo.; retomar quando Disponibilizar binários nativos PostgreSQL 16 via ORBIT_TEST_PG16_BIN.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G33_EVIDENCE.json
