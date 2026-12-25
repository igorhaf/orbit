# P15 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. R21 — CLI, projeções, catálogo, KR e OAM
- Modo: cli
- Local/comando/rota: Raiz do monorepo
- Critérios: R21
- Pré-condições:
  - Node local
  - Bootstrap OAM disponível
  - Nenhum --write ou --run

Passos:
1. Executar node tools/orbit/cli.mjs shared check.
2. Executar node tools/orbit/cli.mjs catalog --functional --verify.
3. Executar node tools/orbit/cli.mjs knowledge review-plan --all --limit 100.
4. Executar node tools/orbit/cli.mjs observability verify --hours 1 --actor-bootstrap.
5. Executar node tools/orbit/architecture/generate-diagrams.mjs --check-projection.

**Esperado:** Verificar identidade, fontes stale, receipts e projeção sem escrever.
**Observado:** shared check e projeção passaram; catálogo dev falhou; 26 fontes stale/32 grupos; OAM disponível com zero receipts observados de 9 relações.
**Estado:** blocked
**Evidência:** P15_EVIDENCE.json · checks

## 2. R22 — cobertura de seções e passos
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
- Critérios: R22
- Pré-condições:
  - Matriz de cobertura legível

Passos:
1. Executar o verificador live-bindings.
2. Conferir 67 seções, subrequisitos, 22 passos, E2E e goalComplete.

**Esperado:** Contagens ligadas à matriz atual; parciais e GOAL incompleto continuam explícitos.
**Observado:** 62/67, cinco parciais, 104/104, 22/22, E2E true, goalComplete false.
**Estado:** pass
**Evidência:** P15_EVIDENCE.json · goalCoverage

## Bloqueios / como retomar
- Catálogo funcional dev diverge e há 26 fontes stale em 32 grupos, uma indisponível. — escopo R21, catálogo e registros de conhecimento afetados.; retomar quando Reconciliar cada fonte no owner adequado e repetir checks focados.. Evidência: P15_EVIDENCE.json · functionalCatalog e knowledgeReview
- OAM não observou receipts nas relações instrumentadas durante a janela de uma hora. — escopo Telemetria operacional integrada.; retomar quando Obter receipts autorizados e correlacionados em janela pertinente.. Evidência: P15_EVIDENCE.json · oam
