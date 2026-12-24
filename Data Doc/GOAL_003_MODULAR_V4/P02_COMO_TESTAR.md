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
**Observado:** 33/33 aprovados; shared check íntegro; novo registro KR específico; gate Forge → Core aprovado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P02_ATUAL_EVIDENCE.json

## 2. Conferir estado DSR e revisão pendente
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs preflight --state --live-health
- Critérios: R03, R04
- Pré-condições:
  - Serviços locais acessíveis; leitura autorizada do catálogo e do ledger.

Passos:
1. Executar o comando em modo read-only e verificar globalFindings e runtimeHealth.
2. Conferir no relatório a lista de migrações ausentes e os seis registros de conhecimento pendentes.

**Esperado:** Estado operacional alinhado e registros relacionados revisados.
**Observado:** BLOCK em runtime health; migrações 343–346 ausentes nos quatro runtimes e web Workspace indisponível. Seis registros KR amplos permanecem stale.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P02_ATUAL_EVIDENCE.json

## Bloqueios / como retomar
- Seis registros KR amplos relacionados seguem obsoletos por alterações de múltiplas fontes. Foi criado registro específico vigente do contrato lexical. — escopo Revisão de conhecimento e reconciliação integrada P02; retomar quando Revisar declarações e fontes alteradas dos seis registros relacionados e reconciliar cada um com evidências atuais sem aprovar alterações alheias automaticamente.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P02_ATUAL_EVIDENCE.json
- DSR live-health bloqueado por quatro migrações ausentes em cada runtime; web Workspace indisponível na consulta. — escopo Observação operacional DSR; sem alterar ambientes na trilha P; retomar quando Regularizar as migrações e a disponibilidade do Workspace por fluxo operacional autorizado e repetir preflight e DSR read-only.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P02_ATUAL_EVIDENCE.json
