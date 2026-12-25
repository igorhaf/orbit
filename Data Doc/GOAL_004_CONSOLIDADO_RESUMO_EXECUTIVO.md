# GOAL 004 consolidado — resumo para sincronização com ChatGPT

## Estado atual

O GOAL 003 modular permanece **parcial e em andamento**. G35 consolida o estado encontrado em `main` no início da etapa, commit `701dd67105162b36645f56182d6e04baae5150f3`. O relatório técnico, o ledger JSON e os relatórios GOAL 004 anteriores estão preservados. Este resumo não declara o programa concluído nem promoção de ambiente.

O pacote lista 52 etapas e 111 critérios. No diretório consolidado há nove checkpoints: B00, P06, P07, P14, P15, P16, G03, G33 e G34. P07/R11 está validado. Os demais checkpoints presentes têm status parcial, incluindo G33 e G34. Sem checkpoint consolidado, a etapa aparece como não iniciada no ledger, mesmo quando existam recibos históricos fora dessa pasta. A matriz por etapa, status, critério, evidência e bloqueio está em [G35_REQUIREMENTS_EVIDENCE.json](GOAL_003_CONSOLIDADO/G35_REQUIREMENTS_EVIDENCE.json).

## Entrega e decisões

G34 protegeu o runner de regressão contra resolução ambígua de npm e omissão dos lockfiles no fingerprint. Os testes focais passaram, incluindo fixtures com PostgreSQL. Essa mudança não representa regressão integral de todos os produtos. G33 segue parcial porque houve falhas/bloqueios na matriz de runtimes. P06/R10 segue pendente de conciliação histórica. G03 conserva lacunas sobre fontes operacionais externas. A revisão de cobertura GOAL 001 encontrou cinco seções parciais. As evidências preservam separação entre fixture, estado estático, run assistido e operação real.

A arquitetura documentada mantém Forge como executor, Workspace como interface e registro, Core como base de validação, e runtimes de produto separados. Relatórios antigos V4 e o [GOAL 004 anterior de Cards](GOAL_004_REPORT.md) foram mantidos. Este GOAL 004 consolidado usa nomes próprios e não substitui aquele histórico. Não há release, tag ou promoção comprovada nesta etapa.

| Área | Estado anterior/final | Evidência principal | Git |
|---|---|---|---|
| P07/R11 | Validado no checkpoint consolidado | P07 checkpoint e evidência | histórico registrado no checkpoint |
| P06/R10 | Parcial, requer conciliação histórica | P06 checkpoint e bloqueio | histórico registrado |
| G03 | Parcial por fontes externas ausentes | G03 checkpoint | histórico registrado |
| G33 | Parcial, regressão incompleta | G33 relatório/evidence/checkpoint | commit anterior G34 |
| G34 | Parcial, 10 critérios com evidência e 20 bloqueados | G34 relatório, evidence e roteiro | `701dd671` baseline de G35 |
| G35 | Consolidação entregue, programa ainda parcial | ledger, relatório técnico e checkpoint G35 | commit de fechamento em G35 checkpoint |

## Testes e checagem operacional

Nesta etapa passaram os validadores determinísticos de roadmap e bootstrap. G34 reporta 107 testes focais aprovados no total, distribuídos entre ferramentas, API e PostgreSQL local isolado. G33 continua sem prova completa do conjunto de builds, typechecks, lint, unitários, integração e migrations de todos os runtimes. Os 22 passos determinísticos do verificador GOAL 001 não eliminam as cinco seções parciais, nem constituem prova integral de fluxo assistido.

Para checar o handoff, execute da raiz `python3 -B scripts/roadmap.py validate` e `python3 -B scripts/bootstrap.py check`. Depois confira o despacho com `python3 -B scripts/dispatch.py show --checkpoints 'Data Doc/GOAL_003_CONSOLIDADO'` e leia o roteiro G35. G35 não alterou telas. A checagem visual de cada feature deve usar a rota e pré-condições documentadas pelo Goal dono da feature em DEV. Nenhuma inspeção de tela ou operação externa foi simulada como feita nesta etapa.

## Próximas ações e documentos

Continuar os Goals restantes pela ordem do despacho, selecionando manualmente cada modelo indicado. Resolver bloqueios junto aos Goals proprietários e manter explícitas as lacunas de R10, cobertura integral, fluxo completo, fontes operacionais e compatibilidade final. Não inferir que a presença de código ou documentação equivale a validação operacional. Não usar este resumo como evidência de fechamento global.

Compartilhar primeiro este arquivo, [relatório técnico integral](GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md), [ledger estruturado](GOAL_003_CONSOLIDADO/G35_REQUIREMENTS_EVIDENCE.json), [checkpoint G35](GOAL_003_CONSOLIDADO/G35_CHECKPOINT.json), [relatório e roteiro G35](GOAL_003_CONSOLIDADO/G35_RELATORIO.md) e, quando necessário, o relatório técnico e resumo anteriores de V4. O arquivo [GOAL_004_REPORT.md](GOAL_004_REPORT.md) descreve o Goal 004 de Cards e é um documento separado.

## G12 · Conciliação global e validação incremental

O ensaio isolado de G12 promoveu o mesmo artefato de HOMOLOG para uma réplica descartável, conferiu saúde e registrou a baseline sucessora. O gate revalidou cinco de sete componentes e reutilizou duas provas. A troca após homologação foi recusada. O DEV ocupado conservou a edição. O ensaio por CLI está no [painel GRG](GOAL_003_CONSOLIDADO/G12_PAINEL.html). O escopo DEV real mostrou 222 componentes e uma dependência sem registro, `gastro-oceanica/alexa-orbit->gastro-oceanica/ai`. A entrega em produção segue bloqueada. A transição de autoridade do CONTROL e a ativação do ACM estão pendentes. A análise de P07/R11 permaneceu validada e P06/R10 parcial. Delta para a consolidação de G35. O gate local passou na réplica, com 0 chamadas e 0 tokens no trecho síncrono observado. [Relatório](GOAL_003_CONSOLIDADO/G12_RELATORIO.md) · [Evidências](GOAL_003_CONSOLIDADO/G12_EVIDENCE.json) · [Checkpoint](GOAL_003_CONSOLIDADO/G12_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G12_COMO_TESTAR.md)
