# P02 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P02_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Consultar testes e limites MCP
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 45s node --max-old-space-size=256 --import ./forge/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 packages/orbit-core/src/execution/context-bridge-mcp.spec.ts packages/orbit-core/src/execution/context-bridge-knowledge.spec.ts
- Critérios: R03, R04
- Pré-condições:
  - Node e dependências locais disponíveis.

Passos:
1. Executar o comando indicado a partir da raiz.
2. Conferir 33 aprovações e executar node tools/orbit/cli.mjs shared check.

**Esperado:** 33 testes MCP aprovados e projeções íntegras.
**Observado:** 33/33 aprovados em 1,80 s; shared check passou. Conciliação e gates atuais pendentes.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P02_RETOMADA_EVIDENCE.json

## Bloqueios / como retomar
- Plano OKE aponta 17 registros obsoletos, incluindo quatro que referenciam a fonte MCP. DSR não verificou estado operacional e os gates atuais não foram executados. — escopo Validação integrada P02 e consumidores Core; retomar quando Revisar cada registro afetado, reconciliar KR/DSR e executar Forge seguido de Core em ambiente isolado com recursos e dependências íntegras.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P02_RETOMADA_EVIDENCE.json
