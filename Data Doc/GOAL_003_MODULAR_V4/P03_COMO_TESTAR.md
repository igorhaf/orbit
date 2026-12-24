# P03 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P03_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Conferir recibo real Workspace → Forge de 24/12
- Modo: fixture
- Local/comando/rota: node tools/orbit/cli.mjs architecture-run inspect --run-id ac0adda9-065f-4410-8c78-6742d9b89e80 --actor-bootstrap --assisted
- Critérios: R05
- Pré-condições:
  - Acesso local autorizado ao Workspace e Forge, Node disponível e recibo preservado.

Passos:
1. Executar a inspeção na raiz em modo de leitura.
2. Conferir binding do run e os contadores authorizedResponses=2 e unverifiedDeliveries=2.
3. Abrir P03_MAINTENANCE_EVIDENCE.json e relacionar authorized e response_emitted por bridge_id, request_id e capacidade. Conferir hashes, tempos, tokens, arquivos e eventos OAM pelo runId.

**Esperado:** As duas respostas são autorizadas e emitidas no mesmo run com escopo, roteamento, orçamento, uso e OAM. Classificar entrega e consumo separadamente.
**Observado:** O Workspace autorizou e emitiu context.describe (1.381 bytes) e knowledge.search (3.685 bytes) no mesmo run. A busca levou 3.932 ms. Agente, modelo, orçamento, consumo agregado, escopo e cinco eventos OAM correlacionados. Entrega ao modelo sem confirmação e consumo por ferramenta desconhecido.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P03_MAINTENANCE_EVIDENCE.json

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
**Observado:** Forge e Workspace com prazo de 5.000 ms. Código 0. As duas APIs responderam HTTP 200.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P03_MAINTENANCE_EVIDENCE.json

## 3. Medir a busca local com prazo de 5 s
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
