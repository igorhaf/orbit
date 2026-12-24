# P06 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P06_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Conferir reconstrução e limites históricos
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/P06_RECONSTRUCAO.json
- Critérios: R10
- Pré-condições:
  - Acesso aos recibos e ao repositório local.

Passos:
1. Abrir P06_RECONSTRUCAO.json e conferir 29 entradas e quatro candidatos.
2. Comparar o recibo GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json, campo actualDiff.review, com o inventário atual.
3. Confirmar que o recibo registra truncated=true e não contém hashes do destino.

**Esperado:** Inventário atual completo com decisões de revisão; histórico identificado como incompleto.
**Observado:** 29 grupos na reconstrução, oito hashes atuais iguais aos da reconstrução; destino e lista históricos completos não identificados.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P06_RETOMADA_EVIDENCE.json

## Bloqueios / como retomar
- Lista histórica truncada e snapshot de destino sem hashes no recibo. — escopo R10 e dependência P07; retomar quando Localizar lista detalhada e snapshot histórico com identidade verificável; reconciliar os 29 grupos e seus testes.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_RETOMADA_EVIDENCE.json
