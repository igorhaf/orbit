# P02 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P02_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Consultar testes e limites MCP
- Modo: cli
- Local/comando/rota: raiz do monorepo
- Critérios: R03, R04
- Pré-condições:
  - Node e dependências locais disponíveis.

Passos:
1. Executar forge/app/node_modules/.bin/tsx --test packages/orbit-core/src/execution/context-bridge-mcp.spec.ts packages/orbit-core/src/execution/context-bridge-knowledge.spec.ts
2. Executar node tools/orbit/cli.mjs shared check.

**Esperado:** 33 testes aprovados e projeções íntegras; erros não incluem texto de consulta.
**Observado:** 33 testes aprovados, shared check passou; gates e conciliação restantes ainda não executados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P02_RELATORIO.md

## Bloqueios / como retomar
- Conciliação de sete registros KR impactados e gates de validação ainda não concluídos. — escopo Validação integrada P02 e consumidores Core; retomar quando Revisar fontes afetadas, reconciliar KR/DSR e executar Forge seguido de Core com evidências atuais.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P02_RELATORIO.md
