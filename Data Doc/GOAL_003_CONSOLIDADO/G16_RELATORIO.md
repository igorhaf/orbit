# G16 · Checkpoints, handoff e conclusão por evidências

T27 e T36 passaram em DEV isolado. Os checkpoints do fluxo de engenharia registram as transições, o titular e prazo da concessão, o orçamento e os recibos. O receptor valida o contexto e a política antes de continuar. Um efeito reservado pode ser confirmado consultando a origem. O ensaio simulou a perda de resposta após uma escrita e preservou uma única operação, inclusive depois de duas transferências.

A aprovação do candidato no ciclo real de ensaio usou verificações de implementação, saúde e compatibilidade. O aceite ficou vinculado ao mesmo commit, diff, artefato e composição. O fluxo confirmou a nova baseline e reaproveitou a referência autorizada na demanda seguinte. A regressão de Cards JSON confirmou que a extração da comparação de árvores preservou o funcionamento. A prova histórica do Diff Analyzer voltou a conferir pelo hash original de P07.

## Limites

- T27 usa conectores simulados e confirma um efeito em PostgreSQL descartável. A montagem multifornecedor real pertence a G20.
- T36 usa build, Git, PostgreSQL, validação e health checks reais em ambientes descartáveis. A emissão no console operacional e o painel permanente pertencem a G29.
- O checkpoint acrescenta recibos ao fluxo de engenharia. A fila e a coordenação física atuais continuam sendo os responsáveis pela execução e pela exclusão entre processos.
- P06/R10 permanece parcial. P07/R11 volta a conferir pelos mesmos bytes do Diff Analyzer de P07. G13 mantém seu comparador de árvore em módulo próprio.

[Checkpoint](G16_CHECKPOINT.json) · [Roteiro](G16_COMO_TESTAR.md) · [Evidências](G16_EVIDENCE.json).
