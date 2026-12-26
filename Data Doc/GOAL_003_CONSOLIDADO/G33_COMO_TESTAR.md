# G33 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Reconstituir a matriz de proprietários
- Modo: cli
- Local/comando/rota: python3 -B scripts/regression_matrix.py
- Critérios: N01, N02, N03, N04, N05, N06, N07, N08, N09, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U14, R01, R02, R03, R04, R05, R06, R07, R08, R09, R11, R12, R13, R14, R15, R16, R17, R18, R19, R22, R23, B01, B02, B03
- Pré-condições:
  - Raiz do checkout de referência, com histórico e recibos locais preservados.

Passos:
1. Conferir as 49 fontes e os 111 IDs contra o manifesto.
2. Comparar os hashes em sources com o checkpoint dono e conferir delta e evidence.
3. Separar provas de origem, repetições por alteração e resultados novos.

**Esperado:** Cada ID tem um responsável anterior ou uma prova do executor.
**Observado:** A matriz contém 111 critérios. T37 pertence ao executor. Os estados parciais de retomada seguem explícitos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 2. Validar o executor e os quatro runtimes
- Modo: fixture
- Local/comando/rota: node tools/orbit/cli.mjs regression --run --runtime dev
- Critérios: T01, T02, T11, T12, T37
- Pré-condições:
  - Checkout DEV descartável em Linux. Node e npm nativos disponíveis em caminho absoluto, PostgreSQL 16 isolado. Instalar as dependências pelo lock de cada app. Usar o diretório do Node antes de /usr/bin e /bin e uma CPU disponível. Sem banco de produto.

Passos:
1. Apontar ORBIT_TEST_PG16_BIN e ORBIT_TEST_PG_NATIVE_BIN para o diretório físico com initdb, pg_ctl e postgres. Rodar a CLI em série com dev, prod, gastro-oceanica e rumo.
2. Confirmar no recibo efemeridade, estabilidade e as migrações em cada suíte. O seletor prod neste roteiro indica um clone local do Workspace.
3. Reproduzir o ajuste de Card no teste de integração Git com o schema limpo. Verificar o título com prefixo e o caminho sem tabela de identidade. No Forge, verificar o fallback do Bridge no arquivo context-bridge-host.spec.ts.
4. Executar npm run build em cada app no clone, em sequência. Verificar os recibos em runtimes e focused.

**Esperado:** Cada produto compila e as falhas iniciais recebem uma nova verificação focada com o mesmo contrato funcional.
**Observado:** Quatro builds passaram. O primeiro lote registrou 3.032 aprovações, 29 saltos e 10 falhas. Os deltas do contexto e Git passaram em DEV.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 3. Validar Core, ferramentas e fluxo da demanda
- Modo: fixture
- Local/comando/rota: node tools/orbit/cli.mjs regression --run --only core
- Critérios: N01, N02, N03, N04, N05, N06, N07, N08, N09, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U14
- Pré-condições:
  - Checkout DEV descartável em Linux. Node e npm nativos disponíveis em caminho absoluto, PostgreSQL 16 isolado. Instalar as dependências pelo lock de cada app. Usar o diretório do Node antes de /usr/bin e /bin e uma CPU disponível. Sem banco de produto.

Passos:
1. Materializar o candidato com Git limpo em packages e products. Rodar shared check e a faixa Core.
2. Executar o comando tooling registrado em commands, a partir da raiz, com ORBIT_TEST_PG16_BIN e uma CPU. Manter o filtro das quatro jornadas visuais desautorizadas neste host.
3. Verificar o Card revisado, Goal e candidatos de release pelos testes de autoria, feature-goal, feature-release, evolução e versionamento. Consultar os recibos do Gate e do OKE.
4. Ler os deltas de topologia e a série do Atlas e Portal em focused.

**Esperado:** A regressão local preserva as dependências, o commit e as revisões. O Core valida as projeções e o conjunto isolado.
**Observado:** Core passou após tratar os imports gerados do Next. As negativas de topologia exigiram baseline limpa. Jornada por HTTP e fixtures no corte identificado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 4. Conferir conciliação e condições de retomada
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
- Critérios: R10, R21, R24
- Pré-condições:
  - Acesso de leitura ao consolidado.

Passos:
1. Ler os hashes e a divergência de P06. Conferir R11 em P07.
2. Conferir o inventário por owner e a revalidação do catálogo e projeção no P15.
3. Confirmar a decisão R24 em P16 e preservar o limite da prova determinística.

**Esperado:** Avançar apenas os deltas cobertos e manter as pendências identificadas.
**Observado:** A revisão integrada tem 108/111 aceites no escopo de cada prova. R10, R21 e R24 pendentes. O checkpoint de regressão continua parcial.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 5. Limites de validação visual e externa
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
- Critérios: N01, N02, N03, N04, N05, N06, N07, N08, N09, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T37, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U14, R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, B01, B02, B03
- Pré-condições:
  - Dispensa do operador vigente e navegador vedado no host.

Passos:
1. Conferir a dispensa no relatório e as provas por HTTP dos proprietários.
2. Consultar os roteiros G26, G31 e G32 em host DEV autorizado para verificar seleção, tags, revisão, histórico e criação por teclado.
3. Em laboratório separado com autorização para navegador, verificar o console, planejamento, Portal e Atlas pelo percurso descrito nos roteiros de G27 a G29.

**Esperado:** Distinguir aceites locais, provas de origem e decisões de promoção.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. Validação de navegador fora deste ensaio.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 6. Confirmar o delta da retomada sem chamadas a fornecedor
- Modo: cli
- Local/comando/rota: python3 -B scripts/regression_matrix.py
- Critérios: R20, R21, R22, R23, R24
- Pré-condições:
  - Raiz do checkout de referência, com histórico e recibos locais preservados.

Passos:
1. Comparar as fontes de P14, P15 e P16. Usar o recibo G33 na revisão em que o checkpoint foi fechado.
2. Revisar os passos de R20 e separar o aceite das fixtures da situação atual da conta.
3. Confirmar 107 IDs aceitos entre os demais proprietários e acrescentar T37 pelo executor.

**Esperado:** Atualizar apenas a camada de retomada, mantendo em aberto os IDs sem prova integral.
**Observado:** P14/R20 agora tem leitura dos metadados locais, sete testes sem saltos e escopo DEV. A conta atual da OLX permanece desconhecida e a prova externa foi dispensada. P15 corrigiu os quatro catálogos e os 25 fluxos, com 15 casos da projeção e 32 casos de topologia e catálogo. R21 continua aberto pelos 27 registros de conhecimento e pela falta de telemetria correlacionada do Workspace. P16 preserva a decisão parcial após nova prova da execução determinística. R10 permanece pendente. A revisão integrada tem 108/111 aceites no escopo de cada prova. R10, R21 e R24 pendentes. O checkpoint de regressão continua parcial.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## Bloqueios / como retomar
- A prova de origem está truncada, com hash histórico divergente. A conferência de oito arquivos não recupera a fonte perdida. — escopo R10; retomar quando Conciliar o recorte original e o inventário de 29 grupos e quatro candidatos, separando mudanças posteriores.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P06_CHECKPOINT.json
- Catálogo e projeção recuperados. P15 mantém 27 recibos com revisão de conhecimento pendente e origem OAM do Workspace indisponível. — escopo R21; retomar quando Revisar os grupos por owner e validar o corte local aprovado em P15.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json
- Síntese de encerramento do GOAL 001 depende dos itens parciais da retomada. — escopo R24; retomar quando Atualizar P16 após as provas aplicáveis e a decisão de P06.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P16_CHECKPOINT.json
