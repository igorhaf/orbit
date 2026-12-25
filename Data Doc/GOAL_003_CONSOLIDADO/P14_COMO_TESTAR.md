# P14 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P14_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. R20 — OAM e saúde OLX
- Modo: cli
- Local/comando/rota: Raiz do monorepo; fontes OAM e health read-only
- Critérios: R20
- Pré-condições:
  - Atores/bootstrap configurados
  - Nenhum login ou chamada OLX necessária

Passos:
1. Executar node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 24.
2. Conferir fontes Rumo e componentObservations sem expor corpos de eventos.
3. Executar node tools/orbit/cli.mjs preflight --runtime rumo --state --live-health e conferir status e limitações.

**Esperado:** Evento OLX atual correlacionado ou estado explicitamente não observado; health não deve ser confundido com provider.
**Observado:** OAM disponível sem observação OLX; preflight Rumo BLOCK/NOT_VERIFIED. Fixture 5 pass, 1 skip.
**Estado:** blocked
**Evidência:** P14_EVIDENCE.json · oam e rumoHealth

## 2. Expiração e observabilidade em fixture
- Modo: fixture
- Local/comando/rota: products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.spec.ts e apps/api/src/rumo-marketplace-observability.spec.ts
- Critérios: R20
- Pré-condições:
  - Node e tsx local
  - respostas sintéticas

Passos:
1. Executar o comando completo em P14_EVIDENCE.json · fixtures.command.
2. Conferir contagens e testes de resposta ambígua, expiração e redação.

**Esperado:** Expiração só com prova explícita; estado ambíguo/rede desconhecida; sem segredos nos eventos.
**Observado:** OAM disponível sem observação OLX; preflight Rumo BLOCK/NOT_VERIFIED. Fixture 5 pass, 1 skip.
**Estado:** pass
**Evidência:** P14_EVIDENCE.json · fixtures

## Bloqueios / como retomar
- Não há evento OLX na janela OAM e leitura bootstrap não revela sessão do ator. — escopo R20: validade de sessão e expiração atual OLX no Rumo.; retomar quando Obter evento olx_session_check atual ou fonte read-only autorizada do estado de sessão do Rumo.. Evidência: P14_EVIDENCE.json · blocker
