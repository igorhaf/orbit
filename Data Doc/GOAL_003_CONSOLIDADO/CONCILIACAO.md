# Conciliação do GOAL 003

Ponto de partida em main `22ea6037ffbce3b2b7db1e17e4d1992dedf9b023`. V3 recuperada do pacote de origem e do Git `24b08076219908f3bdfa3a705bb838aa6cc5b319`. Os 51 pares de contratos foram conciliados por ID e conteúdo. B00 registra os três critérios de preparação adicionados depois. Os 111 critérios permanecem em `roadmap/MATRIZ_ACEITE.md`. Os textos de execução seguem o despacho individual, verification e fechamento Git do Principal. A fila preserva dependências e só aponta para pendências.

## Estado no corte

- Validações históricas conferidas por contrato e recibo: B00, P01, P02, P03, P04, P05, P08, P09, P10, P11, P12, P13, G01, G02.
- Parciais com bloqueios preservados: P06, P14, P15, P16, G03, G33, G34, G35. G03 foi executado parcialmente em 25/12/2026; consultar o recibo atual abaixo.
- Primeira execução formal pendente: G04, G05, G06, G07, G08, G09, G10, G11, G12, G13, G14, G15, G16, G17, G18, G19, G20, G21, G22, G23, G24, G25, G26, G27, G28, G29, G30, G31, G32. P07 está validado no despacho consolidado.
- Fontes, contratos, critérios e situação por ID em `roadmap/CONCILIACAO.json`. Os estados futuros são os do despacho e dos checkpoints ativos.

## Decisão de reconstrução

R10 requer 29 grupos e quatro candidatos conciliados individualmente. O inventário reconstruído é verificável. A identidade exata da captura histórica ainda tem divergência. P07 usa P05 e revisa o inventário e o checkpoint de P06, ambos fixados por SHA-256. R11 exige prova atual dos cinco consumidores. A etapa auxiliar em 4cf99431 registrou 153 testes e casos isolados. Usar apenas as provas pertinentes após conferir as entradas. Ambiguidade continua impedindo promoção. R10 permanece parcial e será revisto por P06, P15, P16 e G33 antes do fechamento. G12 exige recibo oficial de P07.

## Localização e conferência

`Data Doc/Backup de Documentos/GOAL_003/` preserva os dois pacotes, os 141 arquivos de execução e SHA256.json. Cópia externa em `/home/meada/projetos/backups-orbit/documentos/GOAL_003_22ea6037ffbc`. Nos registros históricos, substituir o prefixo da antiga pasta de execução por `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/` ao consultar. A pasta consolidada recebe os novos resultados. Usar `INICIAR.md` para o primeiro disparo.

1. Na raiz, executar `python3 -B scripts/bootstrap.py check` e `python3 -B scripts/roadmap.py validate`. Esperado: pacote íntegro e 52 IDs com 111 critérios.
2. Executar `python3 -B scripts/dispatch.py show --checkpoints "Data Doc/GOAL_003_CONSOLIDADO"`. No corte inicial, verificar P07, GPT-6.2 Sol, High, Standard, aguardando autorização. O comando é somente leitura.
3. Executar `python3 -B -m unittest discover -s scripts -p 'test_*.py'`. O cenário isolado de P07 deve criar roteiro com R11, conservar P06 parcial e aguardar o operador para G03. O roteiro real de cada entrega sai em `<ID>_COMO_TESTAR.md` após finish. Nos P utilizar comandos de leitura e provas funcionais autorizadas. Nos G indicar também o caminho visual e os passos manuais aplicáveis.

## Resultado da conferência

Os 334 arquivos do índice SHA-256 coincidiram nas duas cópias. Os 141 arquivos da pasta anterior foram comparados individualmente antes da remoção. Integridade do pacote conferida pelo bootstrap, 52 etapas, 111 critérios, 38 contratos em goals. Passaram 28 testes Python do controlador e três testes Node do inventário reverso (`node --test --test-concurrency=1 tools/orbit/reverse-inventory.test.mjs`).

O fluxo de autorização, verificação, roteiro e próximo despacho foi simulado em diretório temporário. O despacho efetivo aguarda seleção para P07. Os resultados medem a orquestração. O estado de R11 depende da execução autorizada e de evidências de produto. Localizar a publicação desta entrega por `git log -1 --oneline -- roadmap/CONCILIACAO.json` na revisão do corte.

## G03 — inventário reverso determinístico (25/12/2026)

G03 executado parcialmente com snapshot comparável e CLI read-only. O inventário cobriu quatro runtimes configurados, 18 alvos do plano G02, três escopos ACM, 15 refs candidatas, três worktrees e 148 nós/286 relações de arquitetura. A primeira repetição detectou a alteração versionada no hash de `tools/orbit/cli.mjs`; a repetição seguinte ficou determinística, com fingerprint igual, zero entradas alteradas, quatro caches PSR reaproveitados e nenhuma nova varredura. A fixture N03 reportou divergência de porta, registro órfão e proposta de quarentena de artefato sem aplicar mudanças.

Sem fonte OAM/registry/recibos autorizada, 84 campos operacionais permanecem desconhecidos. Foram registrados responsáveis, fontes e condições para coleta; nada foi inferido como estado vivo. Divergências de árvore/revisão local permanecem report-only. P07/R11 permanece validado em `5ae4b6e1`; P06/R10 permanece parcial. Ver [relatório](G03_RELATORIO.md), [snapshot](G03_INVENTARIO.json), [evidências](G03_EVIDENCE.json), [checkpoint](G03_CHECKPOINT.json) e [roteiro](G03_COMO_TESTAR.md).
