# G16 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G16_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T27 · Recuperar uma execução interrompida
- Modo: cli
- Local/comando/rota: node --test tools/orbit/execution-checkpoint.test.mjs
- Critérios: T27
- Pré-condições:
  - Checkout DEV autorizado, Git, Node 22 e dependências locais do Forge.
  - Definir ORBIT_TEST_PG16_BIN para o diretório com initdb, pg_ctl e postgres da versão 16. Executar os testes em série. O ensaio inicia banco e Git temporários.

Passos:
1. Acompanhar o limite inicial e a falha transitória no teste de handoff. Conferir as recusas de transferência e de retomada sem verificação.
2. Conferir effects=1, attempt=3, budget=0 e phase=intervention no diagnóstico. A resposta perdida foi recuperada da origem e o efeito confirmado foi reutilizado.

**Esperado:** O processo receptor consulta o efeito incerto e confirma o recibo sem duplicação. O orçamento limita transferências.
**Observado:** O registro externo preservou uma única linha. O executor original teve o circuito aberto. Dois handoffs foram aceitos por receptores verificados; a tentativa 3 esgotou o orçamento e pediu intervenção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G16_EVIDENCE.json

## 2. T36 · Conferir Card, candidato e próxima baseline
- Modo: cli
- Local/comando/rota: node --test tools/orbit/evolution.test.mjs
- Critérios: T36
- Pré-condições:
  - Checkout DEV autorizado, Git, Node 22 e dependências locais do Forge.
  - Definir ORBIT_TEST_PG16_BIN para o diretório com initdb, pg_ctl e postgres da versão 16. Executar os testes em série. O ensaio inicia banco e Git temporários.

Passos:
1. Localizar o caso de ciclo DEV e a linha de diagnóstico com execution e tests=T36. Conferir os estados no bloco receipts.
2. Comparar a evidência das três classes, o candidato, o digest do artefato, a réplica e a baseline posterior.
3. Conferir nextCard e reusedContext no diagnóstico. A execução seguinte usa a mesma referência autorizada.

**Esperado:** A execução só fecha com as provas do candidato e observação da próxima baseline. A demanda seguinte reaproveita evidência autorizada.
**Observado:** O ensaio concluiu com as três classes de evidência, confirmação da baseline sucessora e uma referência reutilizada na demanda seguinte. O outbox confirmou o registro no UCS e as projeções Atlas, Portal e OKE.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G16_EVIDENCE.json
