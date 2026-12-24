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
**Observado:** 29 grupos e quatro candidatos reconstruídos. Oito hashes atuais coincidem com dois hashes Core de recibo anterior; falta vincular os arquivos dos runtimes ao momento da análise e atribuir testes por grupo.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P06_FONTES_COMPLEMENTARES.json

## 2. Executar testes de identidade visual no Forge
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 30s node --max-old-space-size=256 --test --test-concurrency=1 forge/app/apps/api/dist/workspaces/workspace-branding.spec.js
- Critérios: R10
- Pré-condições:
  - Node e build compilado do Forge disponíveis.

Passos:
1. Executar o comando na raiz.
2. Conferir nove testes aprovados e zero falhas.

**Esperado:** Os nove testes de branding passam no build local.
**Observado:** Nove testes aprovados, zero falhas, 580 ms. Sem prova de identidade dos grupos históricos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P06_TESTE_BRANDING.json

## 3. Executar os testes de branding nos outros runtimes
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 30s node --max-old-space-size=256 --test --test-concurrency=1 workspace/app/apps/api/dist/workspaces/workspace-branding.spec.js
- Critérios: R10
- Pré-condições:
  - Node e builds compilados disponíveis.

Passos:
1. Executar o comando indicado para Workspace.
2. Executar os comandos correspondentes aos produtos no arquivo de evidências e conferir nove aprovações por runtime.

**Esperado:** Nove testes passam em cada runtime.
**Observado:** Workspace, Rumo e Gastro passaram 9/9 cada. Sem prova de identidade dos grupos históricos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P06_TESTES_RUNTIME.json

## Bloqueios / como retomar
- O recibo complementar registra os hashes de dois arquivos Core anteriores à análise, mas não vincula os oito arquivos dos runtimes ao snapshot analisado. A lista histórica está truncada e os testes são agregados. — escopo R10 e dependência P07; retomar quando Localizar lista detalhada e snapshot histórico com identidade verificável; reconciliar os 29 grupos e seus testes.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_RETOMADA_EVIDENCE.json
