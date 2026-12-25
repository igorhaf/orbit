# GOAL 004 consolidado — relatório técnico

## Escopo e estado

Este documento consolida o handoff técnico do GOAL 003 modular. Baseline inicial desta etapa G35: `701dd67105162b36645f56182d6e04baae5150f3`, `main`, alinhada com `origin/main`. O commit final será registrado no checkpoint G35 após o fechamento. A árvore não continha mudanças de produto antes de iniciar G35. O pacote registra 52 etapas e 111 critérios. O inventário por etapa, cada status declarado e referência, baselines e bloqueios está em [G35_REQUIREMENTS_EVIDENCE.json](GOAL_003_CONSOLIDADO/G35_REQUIREMENTS_EVIDENCE.json), regenerável com `python3 /tmp/g35-build.py` nesta sessão; a cópia temporária do gerador não é artefato permanente e o JSON é a entrega canônica desta consolidação.

O estado não permite declarar o programa concluído. Só existem checkpoints consolidados para B00, P06, P07, P14, P15, P16, G03, G33 e G34. Os demais 43 registros aparecem como `nao_iniciado` por falta de checkpoint no diretório consolidado. Evidência histórica em outras pastas continua preservada e não foi promovida automaticamente a estado atual. Entre os nove checkpoints, P07 está validado. G33, G34, G03 e as etapas P listadas estão parciais. Os critérios R10/P06 e lacunas de regressão, integração e cobertura continuam explícitos.

## Arquitetura e componentes

O contrato vigente de [AGENTS.md](../AGENTS.md) mantém Forge como executor de desenvolvimento e fonte de verdade de compatibilidade, Workspace como interface e registro de demanda, Core como base limpa de validação, e produtos com runtimes e dados isolados. A validação de plugins segue Forge → Core. O runtime real continua sendo o observado no monorepo; este relatório não declara rollout de topologia futura, migração de dados, release ou promoção. Os caminhos canônicos, contratos, esquemas e telas reais permanecem documentados nos relatórios de cada Goal e em `docs/` e `products/`. Este handoff referencia essas fontes sem copiar catálogos ou logs extensos.

G34 alterou `tools/orbit/regression.mjs` e seu teste. O snapshot do executor inclui `package-lock.json` e `pnpm-lock.yaml` para os runtimes escolhidos. O preflight rejeita PATH relativo e um npm local sombreando o CLI reconhecido em `node_modules/.bin` de runtime ou ancestrais. A proteção é de resolução local de launcher. Ela não autentica pacote, não cobre todo subprocesso e pode rejeitar instalações em layout alternativo. Evidência, limites e comandos estão em [G34](GOAL_003_CONSOLIDADO/G34_RELATORIO.md) e [roteiro G34](GOAL_003_CONSOLIDADO/G34_COMO_TESTAR.md).

## Delta, contratos e decisões

P01–P16 e G01–G34 mantêm seus próprios relatórios/checkpoints. A agregação G35 não refatora nem substitui seus contratos. G03 continua parcial quanto a fontes operacionais externas. G33 não comprovou regressão integral dos runtimes. G34 validou um conjunto focal de riscos e deixa outros bloqueados. P07/R11 foi validado no checkpoint atual; P06/R10 permanece parcial até a conciliação histórica exigida. Não há autorização ou evidência de tag/release, promoção DEV→HOMOLOG→PROD, alteração de CONTROL, ACL externa, deployment ou rollback operacional. Nenhum preço, quota, consumo por chamada ou custo de provider foi estimado como medição.

O Git usa a branch única `main`. G34 foi integrado por fast-forward e publicado em `origin/main`; não se criaram branches por ambiente ou tags. Não houve migration ou alteração de banco de produto nesta etapa. Migrations em fixture permanecem evidência de fixture. A lista exata de arquivos desta etapa e hashes de insumo estão no checkpoint/evidence G35.

## Validações e testes

| Critério | Resultado desta consolidação |
|---|---|
| T01 — regressão de features | Parcial. Reaproveita evidências delimitadas por checkpoint. Não houve matriz comparativa completa de todos os runtimes e funcionalidades. |
| T36 — fluxo Card até baseline | Parcial/bloqueado por etapa. Não há prova única integrada atual que cubra todas as fases do requisito. |
| T37 — build, typecheck, lint, unitário, integração e migrations | G33 registrou falhas/bloqueios no runner. G34 executou somente testes focais em ambiente isolado. Não equivale à matriz por runtime. |
| T38 — reprodução sem IA | Validação estrutural dos manifests, bootstrap e relatórios. Não foi demonstrada regeneração completa bit a bit de todos os artefatos ou redução mensurada de retrabalho. |
| R23/R24 | A cobertura global declarada permanece inconclusiva; consultar o ledger e as evidências por etapa. |

Checagens estruturais executadas nesta etapa: `python3 -B scripts/roadmap.py validate` passou para 52 etapas, 111 critérios e dependências acíclicas. `python3 -B scripts/bootstrap.py check` passou para 141 arquivos. O validador de cobertura GOAL 001 em G34 reportou 22 passos e 104 subrequisitos, com cinco seções parciais e `goalComplete=false`. G34 executou 87 testes de ferramentas, 17 testes de API e três testes PostgreSQL focais, todos aprovados; a evidência específica está em `G34_EVIDENCE.json`. Esses resultados não certificam a suíte inteira.

## Inventário, segurança e verificação visual

A matriz completa por Goal e critério é o JSON citado acima. Ela distingue checkpoints atuais de ausência de checkpoint. Não replica evidências privadas. Para cada feature com tela, a verificação visual exige abrir o ambiente DEV autorizado, autenticar com o perfil de teste apropriado, seguir a rota registrada pelo Goal dono da feature e comparar a ação/resultado com a evidência desse Goal. G35 não alterou telas e não inventa rotas. Para verificar esta consolidação, use `python3 -B scripts/dispatch.py show --checkpoints 'Data Doc/GOAL_003_CONSOLIDADO'`, confira os links acima e valide o JSON com `python3 -B scripts/roadmap.py validate`. Não executar ações de promoção.

Os comandos, pré-condições, resultado observado, limitações e evidência do Goal ativo estão em [G35_COMO_TESTAR.md](GOAL_003_CONSOLIDADO/G35_COMO_TESTAR.md). As fontes anteriores preservadas incluem [relatório V4](GOAL_004_V4_RELATORIO_TECNICO.md), [resumo V4](GOAL_004_V4_RESUMO_EXECUTIVO.md), [GOAL 004 Cards](GOAL_004_REPORT.md) e [consolidação GOAL 002](GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md). Os dois documentos V4 e o relatório de Cards não foram sobrescritos.

## Próximas condições

Manter o programa aberto e parcial. Retomar pela próxima etapa indicada pelo despacho após G35, respeitando seleção de modelo e pausa. Resolver cada dependência no Goal proprietário, especialmente reconciliação R10, matriz completa de regressão, fluxo integrado, fontes operacionais ausentes e seções ainda parciais do GOAL 001. Uma nova classificação exige evidência atual e específica. Não tratar este relatório como aprovação global.

## G12 · Conciliação global e validação incremental

O ensaio isolado de G12 promoveu o mesmo artefato de HOMOLOG para uma réplica descartável, conferiu saúde e registrou a baseline sucessora. O gate revalidou cinco de sete componentes e reutilizou duas provas. A troca após homologação foi recusada. O DEV ocupado conservou a edição. O ensaio por CLI está no [painel GRG](GOAL_003_CONSOLIDADO/G12_PAINEL.html). O escopo DEV real mostrou 222 componentes e uma dependência sem registro, `gastro-oceanica/alexa-orbit->gastro-oceanica/ai`. A entrega em produção segue bloqueada. A transição de autoridade do CONTROL e a ativação do ACM estão pendentes. A análise de P07/R11 permaneceu validada e P06/R10 parcial. Integração do Gate com o ciclo de G10, recibos de G09 e rota protegida de G11. Evidência local adicional para o relatório de G35. [Relatório](GOAL_003_CONSOLIDADO/G12_RELATORIO.md) · [Evidências](GOAL_003_CONSOLIDADO/G12_EVIDENCE.json) · [Checkpoint](GOAL_003_CONSOLIDADO/G12_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G12_COMO_TESTAR.md)
