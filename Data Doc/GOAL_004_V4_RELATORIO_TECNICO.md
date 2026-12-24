# GOAL 004 V4 — Relatório técnico integral

## Estado e baseline
Consolidação efetuada em main no commit HEAD `9eac1629c4d9cdbe8151002dab9f6e5b759dff97`. O ponto de partida técnico de G35 é o commit `57d4646122bbed86c6fe5dc8f35795611a4fde65`. Os relatórios de goals anteriores apontam baselines próprias, que não foram reescritas. Forge, Workspace, Rumo e Gastro Oceânica permanecem checkouts/caminhos distintos no monorepo. Não se criou release, tag, promoção, branch por ambiente ou deployment. Há arquivos locais não rastreados fora deste handoff; o commit não os inclui.

O programa está **parcial**. B00, G01, G02, P01, P04 e P05 aparecem validados nos checkpoints atuais. P02, P06, P08, P12–P16, G03, G33 e G34 permanecem parciais. A matriz por checkpoint, evidências, baselines e impedimentos está em [G35_REQUIREMENTS_EVIDENCE.json](GOAL_003_MODULAR_V4/G35_REQUIREMENTS_EVIDENCE.json). Essa extração reproduz os registros declarados. Não soma IDs diferentes como se fossem validação global e não converte cenários de fixture em prova operacional.

## Arquitetura e estado observado
O contrato persistente mantém Forge como executor, Workspace como interface de demandas e saúde, Core como base/faixa limpa de validação, e produtos como hosts separados. O registry e os contratos de plugin têm autoridade Forge. A validação desacoplada exige Forge seguido de Core, conforme AGENTS.md. G01 documentou a base de inventário. G02 produziu uma topologia local candidata, sem autorização de remote/release para os projetos externos. G03 inventariou e identificou fontes operacionais ausentes para Control/ACM e montagens implantadas. Os materiais descrevem estado local observado, não arquitetura futura como implantação.

G33 preservou um receipt de regressão serial. Core passou com 9/9 aprovações do verificador, 607 testes aprovados e 4 ignorados. Web, suplementos de API, typechecks e migrações aparecem passados no receipt. 12 subprocessos API/lint falharam sem código de saída porque `npm` não estava no ambiente. Tooling bloqueou pela exigência de binários nativos PostgreSQL 16. O receipt tem fontes estáveis, mas `ok:false`. Não cobre integralmente os 111 critérios.

G34 analisou os 30 riscos atribuídos. Os receipts e 38 logs de G33 foram revalidados por hash. Foi adicionado preflight a `tools/orbit/regression.mjs` para detectar npm nativo e rejeitar um shim desconhecido antes de iniciar banco ou suítes de produto. `tools/orbit/regression.test.mjs` cobre ausência, shim de pnpm, bloqueio registrado antes da inicialização e os cenários prévios. O teste focal passou 6/6. Onze casos focais do Diff Analyzer passaram. Não houve teste com npm nativo, matriz completa, release ou validação visual. G34 classificou explicitamente como bloqueados os riscos ainda sem evidência.

## Componentes e localização
- Orbit CLI e scripts locais ficam em `tools/orbit/`. `regression.mjs` executa tooling, Core, produtos, web, suplementos, typecheck e lint com concorrência 1. O preflight atual valida identidade convencional do pacote npm pelo caminho real e `package.json`. Um npm instalado em layout alternativo pode ser recusado. A validação de layout não assina binários.
- Diff Analyzer e observação arquitetural ficam em `tools/orbit/diff-analysis.mjs` e `tools/orbit/architecture-observation.mjs`. Detectam mudanças estruturais com limites e ambiguidades explícitas. Correspondência estática não prova o comportamento em execução.
- O Core canônico fica em `packages/orbit-core/` e suas projeções são verificadas pelos scripts existentes. Forge e os outros runtimes mantêm os arquivos físicos e contratos próprios. A igualdade precisa ser conferida por versão/hash para cada checkout.
- O ledger da entrega preserva origem, status, hash, baseline e evidência por checkpoint. A autoridade continua no checkpoint/origem citada. O ledger não é prova autônoma.

A revisão focou 30 IDs: T05, T15, T27, T28, T35–T37, T40, T44, U11/U14, N04/N06/N09/N12/N14/N16/N17/N19/N21 e R04/R05/R07/R09/R11/R13/R16/R17/R19/R22. Os 111 critérios transversais permanecem inventariados nos checkpoints de G33. Consulte o JSON de requisitos para status e razões completas.

## Persistência, segurança e Git
As políticas atuais preservam autorização por recurso, identidades, escopo de runtime, revalidação, logs sanitizados e bloqueio fechado. O Core evidencia rejeição de ciclos, limites, replay e escopo em fixtures. P13 demonstra migração de credenciais sintéticas, mas relata uma lacuna entre COMMIT SQL e primeira substituição de arquivo, sem retomada durável comprovada. Nenhuma credencial real foi migrada. Não corrigimos essa transação por risco de criar duplicação sem desenho e teste focal.

Commits relevantes são `49f39391` fundação G01, `3ca8afea` atualização de handoff G01, `2004a7fa` G02, `7ddc23b5` G03, `57d46461` G33 e `9eac1629` G34. Os commits G33/G34 foram enviados a `origin/main`. G35 só registra o inventário de checkpoints e relatórios. Não existem tags/release/publicação desta entrega. Mudanças externas de lock e Core em projeções anteriores permanecem em seus registros. Não se criou mecanismo de rollback de produto. Para revertê-las, consultar seus commits e owners, não inferir reversão a partir deste resumo.

## Testes e como reproduzir
- G33: consultar o receipt referenciado por `G33_EVIDENCE.json`. Não repetir em estado igual. A matriz retornou 26 pass, 12 fail e 1 blocked, com `ok:false`.
- G34 preflight: `nice -n 15 timeout 10s node --max-old-space-size=128 --test --test-concurrency=1 tools/orbit/regression.test.mjs` passou 6/6 em cerca de 364 ms. Inclui recusa a npm ausente e shim, antes de banco.
- G34 Diff Analyzer: `nice -n 15 timeout 15s node --max-old-space-size=192 --test --test-concurrency=1 --test-name-pattern='relative target evidence|configured resolution refuses|cycle and hop exhaustion|multi-member namespace' tools/orbit/diff-analysis.test.mjs` passou 11/11 selecionados em cerca de 4,6 s. Os demais testes ficaram filtrados.
- O dispatcher validou 52 Goals, 111 IDs e dependências e gerou roteiros. Isso verifica estrutura do pacote, não o produto.
- Não há resultado final de build, lint integral, integração, e2e, verificação visual ou promoção. Não informar como verdes.

## Interface, scripts e reprodução
Este Goal não fez alterações de interface. Para conferir o comportamento do preflight, executar o teste acima e ler os novos testes. O caso positivo só reconhece o layout npm esperado. Produtos ainda exigem ambiente de desenvolvimento com dependências recuperadas a partir do lock correto, npm nativo e PG16 para tooling. Executar uma suíte por vez, sem alias de npm para pnpm. O runner serial ainda pode levar vários minutos nos runtimes completos.

Os testes CLI do relatório são reprodutíveis sem IA. Não há medição de tokens nem comparação temporal de produtividade. Os números de duração acima são medições locais capturadas pelas saídas TAP, não estimativas. Não houve auditoria visual de rotas/telas nesta consolidação.

## Pendências de maior risco
1. Preparar um checkout/ambiente isolado com dependências coerentes com o lock e npm nativo. Confirmar binários PG16 sem instalar ou reiniciar serviços sem necessidade. Rodar apenas recortes afetados e registrar receipts novos.
2. Obter prova operacional autorizada e correlacionada para Workspace → Forge e OAM, promoção, agentes, orçamento e políticas de fornecedor. Fixtures atuais permanecem evidência sintética.
3. Resolver em etapa própria a recuperação de migração após COMMIT SQL antes do primeiro rename, com fixture de reinício, idempotência e telemetria de origem/destino.
4. Resolver bloqueios de G03 e dependências P somente quando fontes/autorizações estiverem disponíveis. Revalidar evidências invalidadas pelos hashes atuais. Preservar os históricos.

## Arquivos
G33 criou relatório, evidência, checkpoint e roteiro. G34 adicionou relatório, evidência, checkpoint, roteiro e proteção npm no runner/teste, além de apêndice em `Data Doc/PROGRESS.md`. G35 cria relatório técnico, resumo executivo, ledger e atualiza índice/coverage/progress. G35 não altera produto ou UI. Consulte commits indicados e `git show --stat` para inventário por commit.
