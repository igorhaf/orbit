# P03 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P03_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Medir a busca local com prazo de 5 s
- Modo: fixture
- Local/comando/rota: ORBIT_CONTEXT_COMPILER_ENABLED=1 ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=1 ORBIT_CONTEXT_BRIDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS=5000 nice -n 15 timeout 35s node --max-old-space-size=320 tools/orbit/p03-knowledge-probe.mjs
- Critérios: R05
- Pré-condições:
  - Raiz do monorepo com APIs locais compiladas e recursos do projeto disponíveis.

Passos:
1. Executar o comando indicado na raiz, em série.
2. Conferir limite, tempo e resultado no terminal.

**Esperado:** Busca válida, teto finito e rejeição após revogação.
**Observado:** 1.807 ms, 12 candidatos, resposta de 2.171 bytes, teto de 220.000 tokens e revogação confirmada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P03_CORRECAO_EVIDENCE.json

## 2. Verificar prazo persistido nos hosts
- Modo: cli
- Local/comando/rota: ORBIT_CONTEXT_COMPILER_ENABLED=1 ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=1 ORBIT_CONTEXT_BRIDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS=5000 nice -n 15 timeout 35s node --max-old-space-size=320 tools/orbit/p03-knowledge-probe.mjs --check-hosts
- Critérios: R05
- Pré-condições:
  - Raiz do monorepo com APIs locais compiladas e recursos do projeto disponíveis.

Passos:
1. Executar o comando indicado na raiz, em série.
2. Conferir limite, tempo e resultado no terminal.

**Esperado:** Ambos os hosts configurados com 5.000 ms.
**Observado:** 2.000 ms em dev e prod. Código 2.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P03_CORRECAO_EVIDENCE.json

## 3. Conferir a revisão de 24/12 e a recusa da busca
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

## 4. Reproduzir encerramento seguro em fixture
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
- Os dois hosts ainda usam o prazo configurado de 2.000 ms. O recibo de 59da2a60 continua sem resposta da busca. A fixture com 5.000 ms passou. — escopo R05, busca dinâmica MCP do Workspace; retomar quando Ativar de forma coordenada ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS=5000 nos hosts autorizados do Workspace e Forge. Conferir prazo em novo manifesto, limite finito de review-code no catálogo e uma tentativa idempotente autorizada. Inspecionar as duas capacidades no mesmo run.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P03_CORRECAO_EVIDENCE.json
