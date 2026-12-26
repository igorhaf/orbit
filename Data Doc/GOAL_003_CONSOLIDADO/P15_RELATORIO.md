# P15 · Revalidação por delta do catálogo e das projeções

**Parcial.** O catálogo funcional foi recuperado nos quatro produtos. A verificação passou para 70 regras. A projeção do registro de arquitetura voltou a coincidir com a fonte. Permanecem abertos os registros KR e a cobertura do OAM do Workspace. Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada.

Base `main/ac80499f1f1c0f1fd1fe8554df985867e4204427`, branch `feature/P15`. Corte anterior em `7bb79b54a2dc64a1986cb5f0a5ae957958260c80`. Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. Sem publicação de versão nos produtos.

## R21 · Identidade e fonte

A primeira verificação recusou o fingerprint de dev. O corte anterior mostrava Core 1.19.317. Os artefatos compartilhados atuais passaram em Forge e Core, com os cinco pacotes e quatro ambientes de produto. A captura local autenticada pelas fontes assinadas preservou a origem das rotas. Identificou 27 regras com referência vencida em 12 grupos. O reuso da captura do produto Gastro preservou o conteúdo.

Para cada referência, recuperei o blob com o mesmo SHA-256 em Git. Comparei contexto, autoria e contratos das 15 regras distintas. Todas as 43 âncoras encontram o texto de origem. Dez referências apontavam para outra linha após movimentações. Os hashes anteriores, os atuais e o digest da linha estão em catalog.sources. O ensaio de catálogo recusa revisão perdida e inventário inconsistente. As declarações de negócio e o escopo de cada produto foram conservados. O pacote de regras de cada produto continuou restrito às capacidades declaradas. Catálogo, overview e projeções foram recapturados pelo gerador oficial. A verificação passou com zero grupos de revisão funcional.

| Runtime | Plugins registrados | Regras revistas | Regras vencidas |
|---|---:|---:|---:|
| dev | 63 | 24 | 0 |
| prod | 36 | 23 | 0 |
| gastro-oceanica | 31 | 8 | 0 |
| rumo | 37 | 15 | 0 |

## Registro e fluxos

Somente a referência de versão dos metadados de responsabilidade divergia. Atualização determinística por `node tools/orbit/architecture/generate-diagrams.mjs --json`. Conferidos 148 nós antes e depois e 78 deltas de versão. Preservadas as relações, os caminhos e as 25 vistas. O DSR continua separando hipótese, regra declarada, versão instalada e operação mensurada.

- Fluxo anexo 1 · Camadas → `attached_layers`, 2 sequências.
- Fluxo anexo 2 · OKE e contexto → `attached_context`, 8 sequências.
- Fluxo anexo 3 · Resolução e execução → `attached_agents`, 13 sequências.
- Fluxo anexo 4 · Reconciliação de conhecimento → `attached_knowledge`, 7 sequências.
- Fluxo anexo 5 · OAM → `attached_oam`, 9 sequências.
- Fluxo anexo 6 · Plugins → `attached_plugins`, 9 sequências.
- Fluxo anexo 7 · Rumo → `attached_rumo`, 9 sequências.
- Fluxo anexo 8 · OLX → `attached_olx`, 4 sequências.

A projeção de oito diagramas está sincronizada dentro de 25 fluxos e 148 componentes. Passaram 15 testes de grafo e métricas do Workspace e 32 de catálogo, evidência e topologia. A suíte HTTP anterior de Atlas e Portal foi aproveitada após conferência de revisão. Prova de navegador dispensada por decisão do operador e vedada no host. O recibo focused discrimina os 15 casos de projeção e métricas, 32 de catálogo, bindings e classificação de runtimes. Em G33 passaram 12 casos de mapa e Portal na cópia limpa. O bloqueio do catálogo funcional foi removido.

## R21 · Revisão pendente de KR

Os 27 registros com delta cobrem 53 grupos únicos. O inventário local classificou 52 fontes com hash diferente e uma realocada para o arquivo do V4. A cópia de P08 confere byte a byte. O registro vigente consulta o caminho antigo. Cada nova revisão exige entrega, fontes, verificação e revisão funcional por proprietário. A projeção atualizada alterou uma entrada que agora também exige revisão. Antes do delta, 26 registros em 44 grupos de revisão. Depois da recaptura, 27 registros afetados e 53 grupos, com 158 referências e 105 leituras redundantes evitadas pelo agrupamento. Revisão por owner em knowledge.owners e knowledge.plan. Cada grupo vincula o caminho, os dois hashes e os donos. O recibo realocado tem o mesmo hash integral em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P08_EVIDENCE.json` e o registro histórico de origem permanece no arquivo. Reconciliar a nova referência no próximo recibo compartilhado de correlação assíncrona. O programa exige uma entrega concluída, verificação, evidência por fonte e revisão das afirmações. Renovar as revisões pelos contratos de cada owner. Preservado o histórico de aprovação e a exclusão de fontes vencidas nas consultas correntes.

| Escopo | Responsável e chave | Revisão | Grupos afetados |
|---|---|---:|---:|
| dev | `dev/forge-codex-mcp-execution` | 57 | 8 |
| dev | `dev/functional-catalog` | 122 | 8 |
| dev | `dev/prompt-engine-reconciliation` | 74 | 6 |
| dev | `dev/runtime-integration-gate` | 28 | 4 |
| gastro-oceanica | `gastro-oceanica/functional-catalog` | 121 | 2 |
| prod | `prod/budget-window-observability` | 52 | 6 |
| prod | `prod/functional-catalog` | 127 | 12 |
| prod | `prod/workspace-deterministic-execution` | 53 | 6 |
| prod | `prod/workspace-engineering-console` | 61 | 3 |
| rumo | `rumo/card-prompt-policy` | 51 | 3 |
| rumo | `rumo/functional-catalog` | 124 | 7 |
| shared | `shared/architecture-operations` | 127 | 10 |
| shared | `shared/architecture-registry-and-scaffold` | 134 | 11 |
| shared | `shared/async-operation-correlation` | 4 | 1 |
| shared | `shared/context-governance` | 58 | 8 |
| shared | `shared/deterministic-coverage-planning` | 92 | 2 |
| shared | `shared/deterministic-efficiency` | 155 | 11 |
| shared | `shared/integrated-execution-read` | 49 | 6 |
| shared | `shared/integrated-run-result` | 38 | 1 |
| shared | `shared/knowledge-reconciliation` | 97 | 15 |
| shared | `shared/live-model-evals` | 38 | 2 |
| shared | `shared/operational-memory` | 58 | 6 |
| shared | `shared/plugin-lifecycle-discovery` | 39 | 2 |
| shared | `shared/project-consistency` | 8 | 3 |
| shared | `shared/scaffold-inventory` | 94 | 3 |
| shared | `shared/semantic-retrieval-and-dsr-telemetry` | 119 | 9 |
| shared | `shared/structural-diff` | 102 | 3 |

## OAM e fronteira operacional

OAM em leitura de uma hora com três eventos amostrados, três métricos, zero conexões observadas em nove instrumentadas e Workspace nativo indisponível. O preflight de leitura do Workspace registrou BLOCK, divergent e NOT_VERIFIED. Saída de escopo local é a obtenção de recibo na origem operacional saudável. Sem iniciar serviços ou gerar tráfego de produto. Leitura `2026-12-26T09:44:02.629Z`. O código do CLI indicou falha por janela parcial. Forge, Rumo e Gastro responderam. A comparação de estado do Workspace preserva o fato observado sem reiniciar os serviços. O valor de zero conexões representa ausência de amostra na janela, sem inferência de tráfego real. O próximo corte de P15 requer atualização por fonte e uma janela local correlacionada. Ver a decisão vigente de dispensa. Testes visuais, homologação em contas e operações reais fora da autorização da trilha foram registrados como não executados.

## R22 · Amarrações e cobertura

Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada. R22 valida a recontagem e seus limites. Logs de revisão e de execução mantêm IDs distintos. Foram verificados 7 eventos associados e 24 no Workspace. A prova da execução determinística pertence ao próprio run. Os recibos de assistência pertencem à execução assistida. Os identificadores completos estão em coverage.proof.

- P03: recibo existente consultado nos limites da sessão autorizada. As ferramentas de descrição e recuperação emitiram respostas. O consumo final pelo modelo segue desconhecido.
- P06/R10: a reconstrução recontou 29 agrupamentos e quatro candidatos, mas a origem histórica está truncada e o hash diverge. Preservado como parcial.
- P07/R11: o delta e os cinco consumidores referenciam o mesmo contrato. A seleção foi confrontada com o recibo de integração G34 e a revisão isolada do Gate.
- P14/R20 validou o escopo local com a dispensa de provedor. Sessão atual desconhecida.

Etapa seguinte de referência P16. Os anexos e o checkout mantêm os estados pendentes no despacho. Consultar o commit pelo comando `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/P15_CHECKPOINT.json"`. Arquivos atuais e evidências estão no checkpoint. CLI em modo de leitura para OAM e preflight, sem persistir dados de sessão ou respostas de produto.

## Teste e alterações

O comando node tools/orbit/cli.mjs catalog --functional --verify confere os quatro produtos. As rotas e as regras exigem nova captura apenas quando o contrato, referências ou versões forem alterados. Para a projeção, conferir node tools/orbit/architecture/generate-diagrams.mjs --check-projection. Os recibos do OAM medem a janela, e uma origem silenciosa não pode ser presumida saudável.

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/Functional Catalog/dev/catalog.json`
- `Data Doc/Functional Catalog/dev/overview.md`
- `Data Doc/Functional Catalog/dev/rules.json`
- `Data Doc/Functional Catalog/gastro-oceanica/catalog.json`
- `Data Doc/Functional Catalog/gastro-oceanica/overview.md`
- `Data Doc/Functional Catalog/prod/catalog.json`
- `Data Doc/Functional Catalog/prod/overview.md`
- `Data Doc/Functional Catalog/prod/rules.json`
- `Data Doc/Functional Catalog/rumo/catalog.json`
- `Data Doc/Functional Catalog/rumo/overview.md`
- `Data Doc/Functional Catalog/rumo/rules.json`
- `Data Doc/GOAL_001_COVERAGE_MATRIX.json`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md`
- `Data Doc/ORBITA_KNOWLEDGE_BASE.md`
- `Data Doc/PROGRESS.md`
- `workspace/app/apps/web/public/architecture-registry.json`
