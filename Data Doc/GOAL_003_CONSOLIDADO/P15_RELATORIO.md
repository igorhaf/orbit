# P15 · Conhecimento revisado e diagnóstico do Workspace

**Parcial em R21.** KR em dia nos cinco escopos. Das 32 chaves, 27 receberam revisão funcional e cinco já estavam vigentes. O plano oficial passou de 27 pendências em 53 grupos para zero. Os quatro catálogos mantêm 70 regras atuais. O total de testes desta retomada inclui 300 casos de contrato e uma prova do adaptador do Workspace em PostgreSQL 16 descartável. OAM parcial. Workspace nativo indisponível em 1 h e 24 h. A janela de 24 h amostrou 20 eventos e registrou zero de nove conexões instrumentadas. A API e a web responderam HTTP 200. A inspeção local identificou 185 de 190 migrações aplicadas. Faltam 343 a 347. A consulta depende da relação criada pela 347. A reprodução isolada delimitou a falha de esquema. R21 permanece bloqueado pela leitura operacional. R22 passou por conferência dos vínculos da execução original. A base histórica e a revisão assistida seguem parciais.

Base `main/f5d87d21c12da4e21eb391e2af4b34ee610aba7f`, branch `feature/P15-revisao-kr`. A última revisão de P15 está em `62ccc871b0c8890b31c78dd6b94a6bd490757ec0`. Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. A referência final é o commit que introduz este checkpoint.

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

## R21 · Entregas e revisões de conhecimento

Os 53 grupos de entrada envolviam 52 hashes diferentes e um recibo movido. As 27 versões foram reavaliadas por produto e contrato. Cada entrega conferiu as afirmações contra as fontes atuais, uma verificação delimitada e o resultado de domínio. O parecer técnico local e o comando com a respectiva pasta estão em `knowledge.owners` no arquivo de evidências. Uma referência de configuração local do Forge, ignorada pelo Git, ficou na versão histórica. O novo texto de execução trata da política versionada e da prova dos adaptadores.

A referência de P08 passou a apontar ao recibo arquivado do V4. O hash original e o da cópia são iguais. A revisão de integração distingue a tentativa do webhook do vínculo da execução pelo gateway. Os registros anteriores mantêm arquivos e resumos próprios. O plano final verificou 2.190 referências nas 32 chaves e compartilhou a leitura de 689 fontes distintas. A inspeção DSR em modo de proposta conferiu as 27 chaves e encontrou zero divergências de KR.

| Produto e chave | Revisões | Referências verificadas | Resultado da entrega | Evidência |
|---|---:|---:|---:|---|
| `dev/forge-codex-mcp-execution` | 57 → 58 | 87 | 2 testes | [Recibo](Knowledge%20Records/dev/forge-codex-mcp-execution/883d802272c25cb339441f1a2e384202599cd2020cc86ea1eda0188e9b4b02ca.json) |
| `dev/functional-catalog` | 122 → 123 | 100 | 24 regras | [Recibo](Knowledge%20Records/dev/functional-catalog/e5a66f5de847945afb4af7402989df6d0249447d6c29b52c37a91bbdb1a1f30a.json) |
| `dev/prompt-engine-reconciliation` | 74 → 75 | 100 | 4 testes | [Recibo](Knowledge%20Records/dev/prompt-engine-reconciliation/8d3acc93f356d7c88d99f1bb98542fbeace0b57390db0879a0fb3fd3634bf76f.json) |
| `dev/runtime-integration-gate` | 28 → 29 | 40 | 5 testes | [Recibo](Knowledge%20Records/dev/runtime-integration-gate/2c98fea5c1b47014e3f27ac006bf949ea853a60a12216aa9f2fc1d59d7b1c62f.json) |
| `gastro-oceanica/functional-catalog` | 121 → 122 | 44 | 8 regras | [Recibo](Knowledge%20Records/gastro-oceanica/functional-catalog/3f09f688c153e1691db259ed87a8133fb35185fc40d88c35779ce60fd9fa685d.json) |
| `prod/budget-window-observability` | 52 → 53 | 76 | 8 testes | [Recibo](Knowledge%20Records/prod/budget-window-observability/13293dc3b4a8d494064159f2eff0586f2449a22e6960a775093c301d24d462e7.json) |
| `prod/functional-catalog` | 127 → 128 | 90 | 23 regras | [Recibo](Knowledge%20Records/prod/functional-catalog/5f096ed83620676a2708f95539134f14a4d4ff0c559f69923e4a38573b382f64.json) |
| `prod/workspace-deterministic-execution` | 53 → 54 | 79 | 3 testes | [Recibo](Knowledge%20Records/prod/workspace-deterministic-execution/fabaa7237642c1568cf507cc92bdfdec95f9d2a2c27ebba58d1762c4e330885a.json) |
| `prod/workspace-engineering-console` | 61 → 62 | 99 | 5 testes | [Recibo](Knowledge%20Records/prod/workspace-engineering-console/9abb92b87644a676b670a680f073568fe30149ec038fb3892674c7607d713459.json) |
| `rumo/card-prompt-policy` | 51 → 52 | 81 | 1 testes | [Recibo](Knowledge%20Records/rumo/card-prompt-policy/b2dab282afc80e49e1bea7c3fe2d3cca947ea3310167bb4030f179f9bd8f809d.json) |
| `rumo/functional-catalog` | 124 → 125 | 67 | 15 regras | [Recibo](Knowledge%20Records/rumo/functional-catalog/5e8eba091cb5f00a73f5c7dab69e0bfe537c3ba5d8956c421e68814c60c078d7.json) |
| `shared/architecture-operations` | 127 → 128 | 100 | 14 testes | [Recibo](Knowledge%20Records/shared/architecture-operations/faaa72257ee5e34c985a6662dc3ea4d41aa90488f874f901268138c49b614523.json) |
| `shared/architecture-registry-and-scaffold` | 134 → 135 | 100 | 2 testes | [Recibo](Knowledge%20Records/shared/architecture-registry-and-scaffold/665551f00245da670eb6d8c2c58640d9146d6f72d250cd3bdb0efa1550b4694c.json) |
| `shared/async-operation-correlation` | 4 → 5 | 15 | 1 testes | [Recibo](Knowledge%20Records/shared/async-operation-correlation/2b3ddd3eda3e7a7bb35031f3716843ddb8d80939bca853d587569e93a65f5351.json) |
| `shared/context-governance` | 58 → 59 | 100 | 27 testes | [Recibo](Knowledge%20Records/shared/context-governance/d905f97033ea56c510b3793b0e04ec578281bfb2d2737150bb5c3f6df24d8900.json) |
| `shared/deterministic-coverage-planning` | 92 → 93 | 99 | 6 testes | [Recibo](Knowledge%20Records/shared/deterministic-coverage-planning/88c177a81de4ccdfe03b7989fe4c40a6db3d6a08c79624a6a054cffecdf1585b.json) |
| `shared/deterministic-efficiency` | 155 → 156 | 100 | 8 testes | [Recibo](Knowledge%20Records/shared/deterministic-efficiency/a30019f7d5a1db87585af7af3ad2289ebe743fd775fe29d2c6e02ab5faaef575.json) |
| `shared/integrated-execution-read` | 49 → 50 | 98 | 10 testes | [Recibo](Knowledge%20Records/shared/integrated-execution-read/2d6e13834a406b837fd5eafc6d10c4659589c42c5278f6017ed592a2a5dee404.json) |
| `shared/integrated-run-result` | 38 → 39 | 23 | 25 testes | [Recibo](Knowledge%20Records/shared/integrated-run-result/1b4af965a75538ef742d2ecf42597ee3f3904a911bd0326af2e5e40b138348d2.json) |
| `shared/knowledge-reconciliation` | 97 → 98 | 100 | 23 testes | [Recibo](Knowledge%20Records/shared/knowledge-reconciliation/20cafcfbaf8fd8c0c426e37a0d3f25cf7cfd375f6e87d8b506ecb318c0a955b4.json) |
| `shared/live-model-evals` | 38 → 39 | 54 | 3 testes | [Recibo](Knowledge%20Records/shared/live-model-evals/06633964146f0bdd9169b9ead47fa4cab609a0b0b27eda7b83977226eabcb234.json) |
| `shared/operational-memory` | 58 → 59 | 80 | 3 testes | [Recibo](Knowledge%20Records/shared/operational-memory/9cb24ea8eb7d7f3208c7ba4784d029eb4f143d636459b099bb64452879052974.json) |
| `shared/plugin-lifecycle-discovery` | 39 → 40 | 73 | 5 testes | [Recibo](Knowledge%20Records/shared/plugin-lifecycle-discovery/d9a67c51d38e5e9c3306e0f26b81a905c42ee9c0fe4423439b109ad05e0870f1.json) |
| `shared/project-consistency` | 8 → 9 | 15 | 15 testes | [Recibo](Knowledge%20Records/shared/project-consistency/883c55dc680fcda2e61a76fdfbe7580939acd16592d8593ff82d1431621ba0c9.json) |
| `shared/scaffold-inventory` | 94 → 95 | 100 | 9 testes | [Recibo](Knowledge%20Records/shared/scaffold-inventory/41af09859e2b8364350e2ed002c5f744ae077634a4dde08510fd592c46de0eed.json) |
| `shared/semantic-retrieval-and-dsr-telemetry` | 119 → 120 | 100 | 50 testes | [Recibo](Knowledge%20Records/shared/semantic-retrieval-and-dsr-telemetry/15369fb4038f1034d0afe751f6f9c0708187c755302a8eadda002becabec1a42.json) |
| `shared/structural-diff` | 102 → 103 | 100 | 71 testes | [Recibo](Knowledge%20Records/shared/structural-diff/d4ae1f60a0da9e0cd8b83af02281713e80e98f99eaaf60edf99d38df7b039111.json) |

A suíte do scaffold exigiu o loader TypeScript e o caminho relativo à aplicação Forge. A primeira invocação perdeu três casos por extensão desconhecida. A segunda apontou para o caminho relativo errado. A execução corrigida passou nos nove casos. O total de 300 utiliza somente os resultados vigentes. Os quatro catálogos somam 70 regras revistas. A verificação por hash cobriu 2.120 referências nas entregas, preservando a separação por runtime em cada uso.

## OAM e saúde do Workspace

OAM parcial. Workspace nativo indisponível em 1 h e 24 h. A janela de 24 h amostrou 20 eventos e registrou zero de nove conexões instrumentadas. A API e a web responderam HTTP 200. A inspeção local identificou 185 de 190 migrações aplicadas. Faltam 343 a 347. A consulta depende da relação criada pela 347. A reprodução isolada delimitou a falha de esquema. A janela de uma hora amostrou 0 eventos. As fontes Forge, Rumo e Gastro responderam nas duas janelas. O preflight confirmou o acesso local à API, à web e à identidade do catálogo. O diagnóstico da fonte nativa tem uma reprodução contra o mesmo adaptador com banco isolado.

O fluxo inicia com o esquema até 342. O PostgreSQL 16 retorna `42P01` na leitura nativa que consulta `workspace_identities`. Após 343 a 346, a consulta continua falhando. A fixture cria um cartão e uma execução antes de aplicar 347. A leitura posterior recupera o evento com os dois códigos gerados retroativamente. A consulta com escopo vazio retorna zero eventos. O teste passou em PostgreSQL descartável com socket privado. O erro SQL é o observado no ensaio. A resposta real do gateway classifica a origem como indisponível e omite o erro interno.

Conferir o histórico de migrações no ambiente autorizado. Após a regularização por operação própria do ambiente, consultar a saúde local e repetir a leitura assinada de OAM com cobertura por origem e conexão na janela aplicável. Sem promoção, sem provedores reais e sem ação no banco da instância. O aceite operacional depende de leitura nativa do Workspace e cobertura correlacionada na janela aplicável. O bloqueio local tem escopo operacional. A dispensa de provedor segue vigente.

## R22 · Amarrações e cobertura

Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada. R22 valida a recontagem e seus limites. Logs de revisão e de execução mantêm IDs distintos. Foram verificados 7 eventos associados e 24 no Workspace. A prova da execução determinística pertence ao próprio run. Os recibos de assistência pertencem à execução assistida. Os identificadores completos estão em coverage.proof.

- P03: recibo existente consultado nos limites da sessão autorizada. As ferramentas de descrição e recuperação emitiram respostas. O consumo final pelo modelo segue desconhecido.
- P06/R10: a reconstrução recontou 29 agrupamentos e quatro candidatos, mas a origem histórica está truncada e o hash diverge. Preservado como parcial.
- P07/R11: o delta e os cinco consumidores referenciam o mesmo contrato. A seleção foi confrontada com o recibo de integração G34 e a revisão isolada do Gate.
- P14/R20 validou o escopo local com a dispensa de provedor. Sessão atual desconhecida.

Etapa seguinte de referência P16. Os anexos e o checkout mantêm os estados pendentes no despacho. Consultar o commit pelo comando `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/P15_CHECKPOINT.json"`. Arquivos atuais e evidências estão no checkpoint. CLI em modo de leitura para OAM e preflight, sem persistir dados de sessão ou respostas de produto.

## Roteiro, impacto e Git

O plano vigente é obtido por `node tools/orbit/cli.mjs knowledge review-plan --all --limit 100`. Para o diagnóstico, usar `node tools/orbit/cli.mjs preflight --runtime prod --state --live-health --format json` e `node tools/orbit/cli.mjs observability verify --hours 1 --actor-bootstrap`. A segunda janela é de 24 horas. A leitura assinada requer autorização local. O roteiro do CLI documenta a condição de acesso operacional.

Em DEV, com binários nativos do PostgreSQL 16, usar `ORBIT_TEST_PG16_BIN="$PG16_BIN" nice -n 14 taskset -c 0 node --test --test-concurrency=1 tools/orbit/workspace-oam-identity.postgres.test.mjs`. A fixture abre um socket privado, confere a identidade do banco e encerra o laboratório. Os testes por entrega estão vinculados aos hashes das respectivas fontes. A identidade do catálogo, o shared e a arquitetura foram conferidos por delta. A matriz permanece com 62 de 67 seções aceitas e 104 subrequisitos na cobertura. A prova assistida tem avaliação parcial própria.

Os recibos e vínculos pré-existentes foram preservados no Git. Para recuperar a versão anterior, use `git show f5d87d21c12da4e21eb391e2af4b34ee610aba7f:"Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json"`. Recibos históricos posteriores a P15 foram separados das entradas vigentes para evitar dependência cíclica. P16 e a revisão de regressão precisam conferir o novo corte antes de atualizar a consolidação. O despacho persiste a próxima autorização aplicável.

Arquivos alterados neste corte, incluindo os gerados pelo fechamento:

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_001_COVERAGE_MATRIX.json`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md`
- `Data Doc/Knowledge Records/dev/forge-codex-mcp-execution/883d802272c25cb339441f1a2e384202599cd2020cc86ea1eda0188e9b4b02ca.json`
- `Data Doc/Knowledge Records/dev/functional-catalog/e5a66f5de847945afb4af7402989df6d0249447d6c29b52c37a91bbdb1a1f30a.json`
- `Data Doc/Knowledge Records/dev/prompt-engine-reconciliation/8d3acc93f356d7c88d99f1bb98542fbeace0b57390db0879a0fb3fd3634bf76f.json`
- `Data Doc/Knowledge Records/dev/runtime-integration-gate/2c98fea5c1b47014e3f27ac006bf949ea853a60a12216aa9f2fc1d59d7b1c62f.json`
- `Data Doc/Knowledge Records/gastro-oceanica/functional-catalog/3f09f688c153e1691db259ed87a8133fb35185fc40d88c35779ce60fd9fa685d.json`
- `Data Doc/Knowledge Records/prod/budget-window-observability/13293dc3b4a8d494064159f2eff0586f2449a22e6960a775093c301d24d462e7.json`
- `Data Doc/Knowledge Records/prod/functional-catalog/5f096ed83620676a2708f95539134f14a4d4ff0c559f69923e4a38573b382f64.json`
- `Data Doc/Knowledge Records/prod/workspace-deterministic-execution/fabaa7237642c1568cf507cc92bdfdec95f9d2a2c27ebba58d1762c4e330885a.json`
- `Data Doc/Knowledge Records/prod/workspace-engineering-console/9abb92b87644a676b670a680f073568fe30149ec038fb3892674c7607d713459.json`
- `Data Doc/Knowledge Records/rumo/card-prompt-policy/b2dab282afc80e49e1bea7c3fe2d3cca947ea3310167bb4030f179f9bd8f809d.json`
- `Data Doc/Knowledge Records/rumo/functional-catalog/5e8eba091cb5f00a73f5c7dab69e0bfe537c3ba5d8956c421e68814c60c078d7.json`
- `Data Doc/Knowledge Records/shared/architecture-operations/faaa72257ee5e34c985a6662dc3ea4d41aa90488f874f901268138c49b614523.json`
- `Data Doc/Knowledge Records/shared/architecture-registry-and-scaffold/665551f00245da670eb6d8c2c58640d9146d6f72d250cd3bdb0efa1550b4694c.json`
- `Data Doc/Knowledge Records/shared/async-operation-correlation/2b3ddd3eda3e7a7bb35031f3716843ddb8d80939bca853d587569e93a65f5351.json`
- `Data Doc/Knowledge Records/shared/context-governance/d905f97033ea56c510b3793b0e04ec578281bfb2d2737150bb5c3f6df24d8900.json`
- `Data Doc/Knowledge Records/shared/deterministic-coverage-planning/88c177a81de4ccdfe03b7989fe4c40a6db3d6a08c79624a6a054cffecdf1585b.json`
- `Data Doc/Knowledge Records/shared/deterministic-efficiency/a30019f7d5a1db87585af7af3ad2289ebe743fd775fe29d2c6e02ab5faaef575.json`
- `Data Doc/Knowledge Records/shared/integrated-execution-read/2d6e13834a406b837fd5eafc6d10c4659589c42c5278f6017ed592a2a5dee404.json`
- `Data Doc/Knowledge Records/shared/integrated-run-result/1b4af965a75538ef742d2ecf42597ee3f3904a911bd0326af2e5e40b138348d2.json`
- `Data Doc/Knowledge Records/shared/knowledge-reconciliation/20cafcfbaf8fd8c0c426e37a0d3f25cf7cfd375f6e87d8b506ecb318c0a955b4.json`
- `Data Doc/Knowledge Records/shared/live-model-evals/06633964146f0bdd9169b9ead47fa4cab609a0b0b27eda7b83977226eabcb234.json`
- `Data Doc/Knowledge Records/shared/operational-memory/9cb24ea8eb7d7f3208c7ba4784d029eb4f143d636459b099bb64452879052974.json`
- `Data Doc/Knowledge Records/shared/plugin-lifecycle-discovery/d9a67c51d38e5e9c3306e0f26b81a905c42ee9c0fe4423439b109ad05e0870f1.json`
- `Data Doc/Knowledge Records/shared/project-consistency/883c55dc680fcda2e61a76fdfbe7580939acd16592d8593ff82d1431621ba0c9.json`
- `Data Doc/Knowledge Records/shared/scaffold-inventory/41af09859e2b8364350e2ed002c5f744ae077634a4dde08510fd592c46de0eed.json`
- `Data Doc/Knowledge Records/shared/semantic-retrieval-and-dsr-telemetry/15369fb4038f1034d0afe751f6f9c0708187c755302a8eadda002becabec1a42.json`
- `Data Doc/Knowledge Records/shared/structural-diff/d4ae1f60a0da9e0cd8b83af02281713e80e98f99eaaf60edf99d38df7b039111.json`
- `Data Doc/ORBITA_KNOWLEDGE_BASE.md`
- `Data Doc/PROGRESS.md`
- `tools/orbit/workspace-oam-identity.postgres.test.mjs`
