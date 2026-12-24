# G35 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_004_V4_RESUMO_EXECUTIVO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Validar consolidação e ledger
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G35_REQUIREMENTS_EVIDENCE.json
- Critérios: T01, T36, T37, T38, R23, R24
- Pré-condições:
  - Checkout main com artefatos G33/G34 e checkponts V4.

Passos:
1. Validar o JSON com python3 -m json.tool.
2. Comparar status no ledger com checkpoints citados.
3. Abrir os dois relatórios GOAL 004 e verificar que a conclusão permanece parcial.

**Esperado:** JSON válido, referências existentes e estado parcial explícito.
**Observado:** JSON validado. Relatórios foram gerados e registram 17 etapas válidas, 2 parciais, além das etapas P parciais e limitações de cobertura.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G35_REQUIREMENTS_EVIDENCE.json

## Bloqueios / como retomar
- G33 e G34 continuam parciais, várias etapas P/G estão incompletas e não há prova integral de jornada, regressão ou promoção. — escopo Declaração de conclusão global dos critérios V4.; retomar quando Completar as etapas implementáveis restantes, obter fontes/autorizações operacionais e registrar testes integrais atuais.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G35_REQUIREMENTS_EVIDENCE.json
