# P03 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P03_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Conferir a revisão de 24/12 e a recusa da busca
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs architecture-run inspect --run-id 59da2a60-6078-489b-a42f-79513a48223c --actor-bootstrap --assisted
- Critérios: R05
- Pré-condições:
  - Checkout local em main com Node e recibo histórico disponível.
  - Inspeção read-only, sem emitir chamada assistida.

Passos:
1. Executar o comando na raiz com acesso local autorizado para inspeção.
2. Conferir o identificador, o escopo e as contagens no recibo.
3. Consultar events no JSON de evidência e comparar as fases de cada capacidade por event_sequence.

**Esperado:** As duas capacidades têm autorização e resposta emitida no mesmo run. Entrega e consumo são registrados conforme evidência disponível.
**Observado:** knowledge.search recebeu autorização e excedeu 2.000 ms em 2.001 ms. O canal foi revogado antes da emissão da resposta. context.describe emitiu 1.381 bytes. Uma entrega sem confirmação. Uso observado de 192.410 tokens, zero arquivos modificados.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P03_RETRY_EVIDENCE.json

## 2. Reproduzir encerramento seguro em fixture
- Modo: fixture
- Local/comando/rota: nice -n 15 timeout 30s node --max-old-space-size=256 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-name-pattern='D13/D14 timeout' packages/orbit-core/src/execution/context-bridge-knowledge.spec.ts
- Critérios: R05
- Pré-condições:
  - Node e dependências locais do Forge disponíveis.

Passos:
1. Executar o comando na raiz.
2. Conferir o resultado do cenário D13/D14.

**Esperado:** Cancelamento ou expiração suprime conteúdo tardio e encerra callbacks.
**Observado:** 1 teste aprovado, zero falhas. Duração TAP 591 ms. A fixture cobre apenas a revogação local.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P03_RELATORIO.md

## Bloqueios / como retomar
- knowledge.search recebeu autorização e excedeu 2.000 ms em 2.001 ms. O canal foi revogado antes da emissão da resposta. — escopo R05, busca dinâmica MCP do Workspace; retomar quando Investigar a latência da recuperação lexical em ambiente isolado, preservar as verificações de acesso e validar o ajuste no host. Exigir orçamento finito e novo recibo autorizado com ambas as respostas no mesmo run.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P03_RETRY_EVIDENCE.json
