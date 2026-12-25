# G35 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G35_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T01 — Amostragem consolidada disponível, sem regressão completa.
- Modo: cli
- Local/comando/rota: Raiz do monorepo e Data Doc/GOAL_003_CONSOLIDADO
- Critérios: T01
- Pré-condições:
  - Checkout main no commit 701dd67105162b36645f56182d6e04baae5150f3
  - Não promover nem executar ação externa.

Passos:
1. Executar python3 -B scripts/roadmap.py validate.
2. Executar python3 -B scripts/bootstrap.py check.
3. Consultar G35_REQUIREMENTS_EVIDENCE.json e a evidência indicada.

**Esperado:** Matriz comparativa integral dos runtimes.
**Observado:** Amostragem consolidada disponível, sem regressão completa.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 2. T36 — Fluxo único até baseline não comprovado.
- Modo: document
- Local/comando/rota: Raiz do monorepo e Data Doc/GOAL_003_CONSOLIDADO
- Critérios: T36
- Pré-condições:
  - Checkout main no commit 701dd67105162b36645f56182d6e04baae5150f3
  - Não promover nem executar ação externa.

Passos:
1. Executar python3 -B scripts/roadmap.py validate.
2. Executar python3 -B scripts/bootstrap.py check.
3. Consultar G35_REQUIREMENTS_EVIDENCE.json e a evidência indicada.

**Esperado:** Executar Goals proprietários e coletar evidência integrada.
**Observado:** Fluxo único até baseline não comprovado.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 3. T37 — G34 focal passou; matriz completa G33 segue parcial.
- Modo: cli
- Local/comando/rota: Raiz do monorepo e Data Doc/GOAL_003_CONSOLIDADO
- Critérios: T37
- Pré-condições:
  - Checkout main no commit 701dd67105162b36645f56182d6e04baae5150f3
  - Não promover nem executar ação externa.

Passos:
1. Executar python3 -B scripts/roadmap.py validate.
2. Executar python3 -B scripts/bootstrap.py check.
3. Consultar G35_REQUIREMENTS_EVIDENCE.json e a evidência indicada.

**Esperado:** Completar regressão por runtime com ferramentas e ambientes válidos.
**Observado:** G34 focal passou; matriz completa G33 segue parcial.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 4. T38 — Validadores e agregação JSON determinísticos passaram; reprodução de todos artefatos e economia mensurada não comprovadas.
- Modo: cli
- Local/comando/rota: Raiz do monorepo e Data Doc/GOAL_003_CONSOLIDADO
- Critérios: T38
- Pré-condições:
  - Checkout main no commit 701dd67105162b36645f56182d6e04baae5150f3
  - Não promover nem executar ação externa.

Passos:
1. Executar python3 -B scripts/roadmap.py validate.
2. Executar python3 -B scripts/bootstrap.py check.
3. Consultar G35_REQUIREMENTS_EVIDENCE.json e a evidência indicada.

**Esperado:** Verificar regeneração integral e medir retrabalho equivalente.
**Observado:** Validadores e agregação JSON determinísticos passaram; reprodução de todos artefatos e economia mensurada não comprovadas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 5. R23 — Inventário inclui checkpoints e critérios com referências, sem auditoria operacional global.
- Modo: document
- Local/comando/rota: Raiz do monorepo e Data Doc/GOAL_003_CONSOLIDADO
- Critérios: R23
- Pré-condições:
  - Checkout main no commit 701dd67105162b36645f56182d6e04baae5150f3
  - Não promover nem executar ação externa.

Passos:
1. Executar python3 -B scripts/roadmap.py validate.
2. Executar python3 -B scripts/bootstrap.py check.
3. Consultar G35_REQUIREMENTS_EVIDENCE.json e a evidência indicada.

**Esperado:** Reconciliar 111 critérios com evidência vigente e escopo próprio.
**Observado:** Inventário inclui checkpoints e critérios com referências, sem auditoria operacional global.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 6. R24 — Handoff consolidado e relatórios anteriores preservados. O programa tem Goals não iniciados/parciais.
- Modo: document
- Local/comando/rota: Raiz do monorepo e Data Doc/GOAL_003_CONSOLIDADO
- Critérios: R24
- Pré-condições:
  - Checkout main no commit 701dd67105162b36645f56182d6e04baae5150f3
  - Não promover nem executar ação externa.

Passos:
1. Executar python3 -B scripts/roadmap.py validate.
2. Executar python3 -B scripts/bootstrap.py check.
3. Consultar G35_REQUIREMENTS_EVIDENCE.json e a evidência indicada.

**Esperado:** Completar dependências aplicáveis e revisar a cobertura final.
**Observado:** Handoff consolidado e relatórios anteriores preservados. O programa tem Goals não iniciados/parciais.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## Bloqueios / como retomar
- G35 agrega Goals que não estão validados e depende de provas ainda ausentes nos fluxos integrados e regressão completa. — escopo Conclusão integral do GOAL 003 e confirmação de T01/T36/T37/T38/R23/R24 como validados.; retomar quando Executar os Goals pendentes conforme despacho, consolidar evidências atuais e repetir os gates aplicáveis.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G35_RELATORIO.md
