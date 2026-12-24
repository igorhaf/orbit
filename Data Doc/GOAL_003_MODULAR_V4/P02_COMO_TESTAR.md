# P02 — Como testar ou checar
Estado declarado: reutilizado_validado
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
**Observado:** 33/33 aprovados; shared check íntegro; novo registro KR específico; gate Forge → Core aprovado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P02_ATUAL_EVIDENCE.json
