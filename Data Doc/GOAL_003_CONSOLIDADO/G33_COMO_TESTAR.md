# G33 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Conferir os critérios e os hashes de G33
- Modo: cli
- Local/comando/rota: python3 -B scripts/regression_matrix.py --check
- Critérios: N01, N02, N03, N04, N05, N06, N07, N08, N09, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T37, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U14, R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, B01, B02, B03
- Pré-condições:
  - Na raiz da revisão publicada de G33, com Python 3.

Passos:
1. python3 -B scripts/regression_matrix.py --check
2. Conferir criteriaIndex, inventory.sources, checks e T37 no recibo de G33.
3. python3 -B -m unittest discover -s scripts -p "test_*.py"

**Esperado:** 49 responsáveis, 111 aceites, nenhum bloqueado e 293 entradas íntegras.
**Observado:** 111/111 e 293 hashes vinculados ao corte. 37 testes Python passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 2. Rastrear R10, R11 e o aceite da retomada
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
- Critérios: R10, R11, R21, R22, R23, R24
- Pré-condições:
  - Recibos P06, P07, P15 e P16 na pasta consolidada.

Passos:
1. Em P06_REPRODUCAO.json conferir os IDs de review, os quatro grupos de relocação e o referenceHash em P06_VERIFICACAO.json e P07_EVIDENCE.json.
2. Comparar os cinco consumidores em cada cenário de P16_EVIDENCE.json, campo gates.
3. Conferir os campos registry e knowledge.current de P15, depois coverage, summary e p15Windows de P16.

**Esperado:** Mesma referência de origem, digest comum dentro de cada cenário e ambiguidade recusada. Verificar o encerramento aplicável do GOAL 001.
**Observado:** 29 grupos, quatro candidatos, dois cenários e 22 passos determinísticos vinculados. GOAL 001 concluído em DEV.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 3. Biblioteca, seleção e proposta de design
- Modo: ui
- Local/comando/rota: /workspace/quadros/jornadas/agentes
- Critérios: N20, N21, N22, N10, T37
- Pré-condições:
  - Na raiz do checkout DEV isolado. Node 24.20.0 e npm 11.19.0 nativo. Instalações locais conferidas pelos arquivos de lock.
  - PostgreSQL 16 em ORBIT_TEST_PG16_BIN, Chromium do Playwright e usuário sem privilégios. Use dados sintéticos. Os comandos iniciam servidores temporários em loopback.
  - Para conservar imagens, execute export ORBIT_TEST_CAPTURE_DIR="$(mktemp -d)" antes das suítes. Não use a instância de produto.

Passos:
1. node --test --test-concurrency=1 tools/orbit/agent-library-ui.test.mjs
2. No laboratório, abra Agentes de desenvolvimento, solicite a seleção automática e confirme os papéis. Confira a proposta do designer.
3. Volte à jornada e confira a prévia e os dependentes em G33_JORNADA.png.

**Esperado:** Um agente principal e dois revisores elegíveis. A prévia mantém a revisão humana.
**Observado:** Oito perfis. Três agentes selecionados. Designer aceito sem alterar os Cards. Teclado, largura de 360 px e bloqueio de rede externa verificados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 4. Revisar a demanda e conferir o retorno do executor
- Modo: ui
- Local/comando/rota: /workspace/quadros/cards
- Critérios: U04, U05, U06, U12, N20, T37
- Pré-condições:
  - Na raiz do checkout DEV isolado. Node 24.20.0 e npm 11.19.0 nativo. Instalações locais conferidas pelos arquivos de lock.
  - PostgreSQL 16 em ORBIT_TEST_PG16_BIN, Chromium do Playwright e usuário sem privilégios. Use dados sintéticos. Os comandos iniciam servidores temporários em loopback.
  - Para conservar imagens, execute export ORBIT_TEST_CAPTURE_DIR="$(mktemp -d)" antes das suítes. Não use a instância de produto.

Passos:
1. node --test --test-concurrency=1 tools/orbit/card-authoring-ui.test.mjs
2. Na biblioteca filtre a tag acessibilidade e confirme a equipe. Em Cards abra o Card C, selecione Negócio e Refinar com assistência. Confira os campos de estrutura e critérios, confirme os requisitos e revise Desenvolvimento.
3. Após o aceite, o teste tenta aprovar com uma dependência vencida, atualiza a referência no banco privado e executa a versão aceita. Compare Execução e Histórico com G33_WCX.png e G33_VALIDACAO.png.

**Esperado:** Recusar a referência vencida. Exibir as validações para a única tentativa aprovada e o mesmo contexto no histórico.
**Observado:** Revisão 2, seis decisões de autoria, uma tentativa e três validações aprovadas. Zero chamadas externas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 5. Conciliação incremental, monitor e Atlas
- Modo: ui
- Local/comando/rota: /workspace/arquitetura/monitor
- Critérios: T31, T33, T34, T37, T39, T41, T48
- Pré-condições:
  - Na raiz do checkout DEV isolado. Node 24.20.0 e npm 11.19.0 nativo. Instalações locais conferidas pelos arquivos de lock.
  - PostgreSQL 16 em ORBIT_TEST_PG16_BIN, Chromium do Playwright e usuário sem privilégios. Use dados sintéticos. Os comandos iniciam servidores temporários em loopback.
  - Para conservar imagens, execute export ORBIT_TEST_CAPTURE_DIR="$(mktemp -d)" antes das suítes. Não use a instância de produto.

Passos:
1. node --test --test-concurrency=1 tools/orbit/architecture-console.test.mjs
2. Na execução da fixture confira a tabela de homologação em G33_GRG.png. Selecione o mapa e avance até o terceiro evento.
3. Retorne ao evento atual e abra o Atlas do projeto em /workspace/arquitetura/atlas na largura de 360 px.

**Esperado:** Recuperar a sequência sem perda de eventos. Conferir dois destinos de laboratório, prova de reuso e próximo contexto.
**Observado:** 21 eventos com três restaurações. Homologação e réplica registradas. O monitor recuperou o cursor e recusou leitura após revogação.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 6. Reproduzir a jornada e conferir T37
- Modo: fixture
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/feature-goal.test.mjs tools/orbit/feature-release.test.mjs
- Critérios: T37, N10, N11, N12, N13, N14, N15, N16, N17, N18, T44, T46, T47
- Pré-condições:
  - Na raiz do checkout DEV isolado. Node 24.20.0 e npm 11.19.0 nativo. Instalações locais conferidas pelos arquivos de lock.
  - PostgreSQL 16 em ORBIT_TEST_PG16_BIN, Chromium do Playwright e usuário sem privilégios. Use dados sintéticos. Os comandos iniciam servidores temporários em loopback.
  - Para conservar imagens, execute export ORBIT_TEST_CAPTURE_DIR="$(mktemp -d)" antes das suítes. Não use a instância de produto.

Passos:
1. node --test --test-concurrency=1 tools/orbit/feature-goal.test.mjs tools/orbit/feature-release.test.mjs
2. Consultar T37 no recibo e a revisão b18e1ca5. Conferir as árvores, os quatro builds, as migrações e os testes corrigidos.
3. Somente para renovar recibos em checkout isolado, usar o procedimento de reprodução no relatório.

**Esperado:** Vínculo entre aprovação, branch, versão candidata e contexto. Sem promoção real.
**Observado:** Recibos anteriores conferidos pelos hashes e árvores. P16 renovou o ensaio da versão, inclusive negativas, e G33 renovou o percurso visual.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 7. Operação externa e dispensa
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
- Critérios: R20, R22, T37
- Pré-condições:
  - Decisão do operador vigente.

Passos:
1. Consultar os limites do relatório e o estado do ramo assistido em P16. Manter os controles de promoção.

**Esperado:** Não usar contas pessoais, provedores reais ou promoção operacional.
**Observado:** Dispensa do operador aplicada. A execução assistida integral não foi observada. Inspeção manual pessoal dispensada.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json
