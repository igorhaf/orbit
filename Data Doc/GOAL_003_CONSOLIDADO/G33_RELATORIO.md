# G33 · Conciliação dos recibos P14, P15 e P16

**Parcial.** P14/R20 agora tem leitura dos metadados locais, sete testes sem saltos e escopo DEV. A conta atual da OLX permanece desconhecida e a prova externa foi dispensada. P15 corrigiu os quatro catálogos e os 25 fluxos, com 15 casos da projeção e 32 casos de topologia e catálogo. R21 continua aberto pelos 27 registros de conhecimento e pela falta de telemetria correlacionada do Workspace. P16 preserva a decisão parcial após nova prova da execução determinística. R10 permanece pendente. A revisão integrada tem 108/111 aceites no escopo de cada prova. R10, R21 e R24 pendentes. O checkpoint de regressão continua parcial.

Na base `172d1da1cbd2e0564386a92900e469e3711a3c89`, a matriz de 49 responsáveis mudou em três checkpoints e suas três evidências. Os demais hashes da regressão, inclusive fontes compartilhadas, executor e lockfiles, conferiram. P15 cobre o delta da projeção do Workspace. A prova focal do PostgreSQL do Rumo está em P14. O P16 verificou o ciclo integrado com bindings vigentes. A leitura nativa do Workspace e o vencimento por registro em KR permanecem em P15. A autoridade de P06 continua vinculada à fonte histórica.

A liberação dos produtos continua sujeita aos gates. Para reproduzir, usar `python3 -B scripts/regression_matrix.py` e consultar reviewDelta e inventory em `G33_EVIDENCE.json`. Os 107 critérios de origem, o contrato T37 em DEV e as três pendências pertencem ao mesmo fechamento por delta. A dispensa do operador limita os aceites com provedores e comprovações externas. Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Repetição integral da matriz e ambientes evitada após a comparação das entradas.

O campo historical_closure identifica os recibos históricos citados pelos proprietários P15 e P16 antes do corte de G33. O inventário analisa os demais insumos no corte e reproduz a matriz após o fechamento. A correção no script separa esses recibos para evitar depender do próprio hash de saída.

## Histórico de G33

A prova abaixo é a da primeira rodada, com os contadores e bloqueios daquele corte. A seção inicial acima é a vigente.

# G33 · Regressão integrada por delta

**Corte anterior da primeira regressão, preservado no histórico.** G33 parcial. Quatro ambientes DEV descartáveis passaram nas oito inicializações de banco, typecheck, lint e build. A regressão inicial encontrou falhas no Bridge e na numeração de Cards com prefixo. O delta também cobriu o comportamento dos produtos sem identidades do Workspace.

A matriz cobre 111 IDs, com 107 aceites no escopo registrado e quatro bloqueios de origem. R10, R20, R21 e R24 dependem de P06, P14, P15 e P16. As execuções de provedores e telas dispensadas ficam discriminadas no relatório.

## Ambiente e custo observado

Base `69f8de9a72beb3980f42eb51ea4305dafa233b4d`, feature/G33. O corte anterior registrava ausência de npm e PG16. Node e npm nativos recuperados no diretório de versão do usuário, PostgreSQL 16 descartável do laboratório G34, lockfiles e instalação offline em cada app. Os snapshots dos quatro lotes ficaram estáveis durante cada execução. O parâmetro prod identifica o código do Workspace em DEV. Processos de teste em uma CPU com prioridade reduzida. Controle, instâncias e bancos operacionais fora do ensaio.

| Produto no laboratório | Aprovados iniciais | Falhas iniciais | Pulados | Build, segundos |
|---|---:|---:|---:|---:|
| Forge | 810 | 7 | 4 | 260 |
| Workspace | 785 | 1 | 7 | 212 |
| Gastro Oceânica | 661 | 1 | 9 | 201 |
| Rumo | 776 | 1 | 9 | 212 |

Os quatro recibos iniciais registram 3.071 testes, 3.032 aprovações, 29 saltos e dez falhas. Migrações em oito bases, unitários, integração PostgreSQL, web, tipagem e lint. As repetições abaixo cobrem deltas específicos e ficam fora da contagem da rodada inicial.

## Correções e repetições

- O runner de unidade definia explicitamente o Bridge de Cards como inativo e impedia a configuração herdada. A unidade reproduz agora a regra da faixa Core. O grupo com sete falhas voltou a passar nos dez casos do arquivo em ambiente isolado.
- Git recebeu um Card de ambiente isolado. O identificador estava perdendo o hífen ao remover CARD-. A correção na fonte do Core preserva o prefixo. A integração agora confere mensagem, título, arquivo e identificação respeitando a presença da tabela em cada produto. A regressão de produto usa dois códigos compatíveis e preserva o caminho sem identidade. Repetição focada por produto no PostgreSQL privado: dev 5 aprovações, prod 5 aprovações, gastro-oceanica 5 aprovações, rumo 5 aprovações.
- A verificação inicial do Core recusou oito referências de rotas e parâmetros geradas pelo Next em clone limpo. O verificador ignora apenas a declaração desses tipos sob .next e variantes na entrada gerada de cada runtime. Uma prova negativa mantém imports ausentes do aplicativo e outros arquivos do mesmo diretório como falha. Nova verificação do Core registrada em coreRecheck.
- Tooling registrou 558 aprovações, uma dispensa de fixture opt-in e dez falhas pela árvore suja do ensaio. A topologia exige espelho limpo para comprovar uma versão comum. Em candidato Git descartável `d7ada6fbfd9d7ff4404941af845195c9883da879` passaram os seis casos recuperados entre evolução e conciliação, o ciclo de engenharia em DEV, seis ensaios do arquivo de topologia e os 12 casos do Atlas e Portal. A segunda rodada da topologia conservou a dispensa opt-in. Nenhuma prova histórica foi reescrita para indicar sucesso inicial.
- Regressão local em série na CLI. Consulte os hashes de stdout e testes por rodada no arquivo de evidências. Para reproduzir a jornada Card, Goal, execução Forge, validação, candidato, telemetria e baseline, ver os comandos das fixtures de autoria, feature-goal, feature-release, evolution, global-reconciliation e arquitetura. As etapas se conectam por revisão e recibos nos fluxos locais. Os ensaios usaram dados sintéticos e canais locais autorizados.

## Cobertura e bloqueios

49 proprietários e dependências de revisão, 111 IDs únicos. A coluna delta indica os arquivos alterados, com hashes, inclusive documentação. A conferência para cada ID referencia quem o avaliou. Entradas sem hashes individuais dependem do recibo de origem. A matriz relaciona o aceite existente com a integração atual sem declarar uma nova execução de provas externas. A ferramenta de impacto indicou quatro runtimes e recomendou revisão dos registros de conhecimento. Preservada a pendência de catálogo em P15. O plano de impacto e a decisão de revisão seguem no recibo.

- R10 · Oito arquivos conferidos no inventário reconstruído, 8 hashes vigentes. A correspondência histórica dos 29 grupos e quatro candidatos depende da fonte integral. A conciliação continua parcial.
- R11 · Recibo P07 e delta explícito de entradas. Testes locais de consumidor e gate com caso ambíguo. A divergência de R10 não foi usada como comprovação de R11.
- R20 · Expiração em fixture e estado operacional pendente no P14. Sem chamadas ao provedor.
- R21 · A versão do pacote compartilhado mudou. Catálogo e bases de conhecimento a cargo do P15, com checagem da fonte indisponível e cobertura do mapa de diagramas.
- R24 · Encerramento do GOAL 001 a decidir em P16 após resolver os critérios de origem.

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. A inspeção visual e os quatro casos que abrem navegador continuam dispensados. O laboratório cobre interface validada via HTTP, integração com banco e Git e contratos em DEV. A promoção preserva os gates de versão, aprovação independente, instalação e saúde.

## Reprodução

Para revalidar G33, reproduza a matriz com `python3 -B scripts/regression_matrix.py`. Use npm nativo, PostgreSQL 16 e checkouts DEV descartáveis com projeções versionadas, um runtime por vez. `node tools/orbit/cli.mjs regression --run --runtime dev` gera o recibo unitário e integrado do Forge. O gate de catálogo aceita somente as declarações de rotas e parâmetros de Next geradas em apps/web/next-env.d.ts. A suíte de API unitária remove os overrides de Card para respeitar o fallback do Bridge. A integração conserva os bloqueios de host. O comando completo dos testes consta no roteiro e em `G33_EVIDENCE.json`. Consulte a sequência Git com `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G33_CHECKPOINT.json"`. O despacho principal decide o próximo ticket de acordo com os deltas das etapas parciais.


## Alterações e evidências

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `forge/app/apps/api/src/git/git.integration.spec.ts`
- `forge/app/apps/api/src/git/versioning.spec.ts`
- `forge/app/apps/api/src/git/versioning.ts`
- `forge/app/orbit.shared-lock.json`
- `orbit.workspace.json`
- `packages/orbit-core/package.json`
- `packages/orbit-core/scaffold/product-manifest.json`
- `packages/orbit-core/src/git/git.integration.spec.ts`
- `packages/orbit-core/src/git/versioning.spec.ts`
- `packages/orbit-core/src/git/versioning.ts`
- `products/gastro-oceanica/app/apps/api/src/git/git.integration.spec.ts`
- `products/gastro-oceanica/app/apps/api/src/git/versioning.spec.ts`
- `products/gastro-oceanica/app/apps/api/src/git/versioning.ts`
- `products/gastro-oceanica/app/orbit.shared-lock.json`
- `products/rumo/app/apps/api/src/git/git.integration.spec.ts`
- `products/rumo/app/apps/api/src/git/versioning.spec.ts`
- `products/rumo/app/apps/api/src/git/versioning.ts`
- `products/rumo/app/orbit.shared-lock.json`
- `scripts/regression_matrix.py`
- `tools/orbit/catalog.mjs`
- `tools/orbit/catalog.test.mjs`
- `tools/orbit/regression.mjs`
- `workspace/app/apps/api/src/git/git.integration.spec.ts`
- `workspace/app/apps/api/src/git/versioning.spec.ts`
- `workspace/app/apps/api/src/git/versioning.ts`
- `workspace/app/orbit.shared-lock.json`
