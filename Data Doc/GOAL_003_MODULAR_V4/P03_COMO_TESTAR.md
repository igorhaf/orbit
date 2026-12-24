# P03 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P03_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Inspecionar recibo assistido existente
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs architecture-run inspect --run-id d87240dd-31ca-46c8-90bc-41cd89180ee8 --actor-bootstrap --assisted
- Critérios: R05
- Pré-condições:
  - Checkout local em main com Node e recibo histórico disponível.
  - Inspeção read-only, sem emitir chamada assistida.

Passos:
1. Executar o comando na raiz do repositório.
2. Conferir binding, agente/modelo, orçamento, uso, escopo, eventos de emissão e entregas.
3. Verificar se knowledge.search foi emitido e se houve entrega verificada no mesmo run.

**Esperado:** R05 correlaciona autorização, emissão, entrega e consumo de context.describe e knowledge.search no mesmo run.
**Observado:** Binding, modelo/agente manuais, orçamento, uso agregado e escopo estão registrados. Só context.describe tem resposta emitida; uma entrega não foi verificada. Não há evento knowledge.search, portanto seu consumo não é demonstrado.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P03_EVIDENCE.json

## Bloqueios / como retomar
- O recibo não comprova uma resposta knowledge.search nem consumo dessa capacidade no mesmo run; registra uma entrega não verificada. — escopo R05, caminho assistido Workspace → Forge; retomar quando Nova revisão assistida autorizada com orçamento limitado, chave idempotente e ambiente apropriado, verificando emissão, entrega e consumo no mesmo run.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P03_EVIDENCE.json
