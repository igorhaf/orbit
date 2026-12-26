# G33 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Reconstituir a matriz de proprietários
- Modo: cli
- Local/comando/rota: python3 -B scripts/regression_matrix.py --check
- Critérios: N01, N02, N03, N04, N05, N06, N07, N08, N09, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U14, R01, R02, R03, R04, R05, R06, R07, R08, R09, R11, R12, R13, R14, R15, R16, R17, R18, R19, R22, R23, B01, B02, B03
- Pré-condições:
  - Raiz do checkout de referência, com histórico e recibos locais preservados.

Passos:
1. Na raiz, localizar a publicação pelo histórico de Data Doc/GOAL_003_CONSOLIDADO/G33_CHECKPOINT.json. Reproduzir no commit correspondente para conferir as entradas congeladas.
2. Rodar a checagem, depois inspecionar a matriz completa com python3 -B scripts/regression_matrix.py. Conferir SHA-256 dos responsáveis, critérios por titular e referências históricas.
3. Checar o estado de cada pendência na própria origem. Conferir a mudança esperada com python3 -B -m unittest discover -s scripts -p test_regression_matrix.py.

**Esperado:** Coerência dos 49 responsáveis, 111 vínculos e assinatura da regressão. Entrada modificada ou aceite incompatível produz saída 1.
**Observado:** Os dois responsáveis com alteração foram detectados na prova antiga. Todos os 111 critérios têm vínculo direto ou prova de integração T37. A decisão permanece parcial em R10, R21 e R24. Sete testes do verificador passaram.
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
**Observado:** Quatro builds e oito migrações no laboratório DEV do corte anterior com deltas de contexto e Git aprovados. No recorte atual, binários nativos verificados e contratos dos quatro runtimes alinhados. O novo teste do Workspace passou em PostgreSQL 16. As contagens de T37 permanecem associadas à execução que as produziu.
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
5. Executar os comandos de deltaReview.serial listados no relatório. Usar o carregador TSX do Workspace para a seleção de quadro.

**Esperado:** A regressão local preserva as dependências, o commit e as revisões. O Core valida as projeções e o conjunto isolado.
**Observado:** Core revalidado após o ajuste dos imports gerados. Neste delta passaram as verificações de negócio por Git local, banco privado e projeção HTTP do Workspace. A primeira tentativa da seleção de quadro exigiu carregar TSX. N10 passou isoladamente com o loader oficial. A suíte de contratos de conhecimento e os seis casos de impacto passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 4. Conferir conciliação e condições de retomada
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md
- Critérios: R10, R21, R24
- Pré-condições:
  - Acesso de leitura ao consolidado.

Passos:
1. Conferir R10 em P06 e R11 em P07 com as escolhas de risco, invalidação e ocorrências históricas.
2. Conferir P15/R21 pelo recibo de saúde DEV e pelo plano vigente da CLI. Usar o teste isolado de identidade para situar o limite do diagnóstico.
3. Conferir a divergência restante em P16/R24, separando o fluxo determinístico da assistência histórica.

**Esperado:** Aplicar os critérios de retomada por decisão e por proprietário. No caso de mudança real nas fontes, conferir o critério outra vez.
**Observado:** Três critérios abertos. R10 depende da origem histórica. R21 exige telemetria nativa do Workspace e correlação operacional. R24 agrega as cinco seções parciais. O inventário de conhecimento passou a 32 chaves vigentes.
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
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. As provas simuladas de seleção automática, composição de Goal e candidato Git e as projeções HTTP foram avaliadas no DEV. Sem promoção ou provas de navegador.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 6. Confirmar o delta da retomada sem chamadas a fornecedor
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs knowledge review-plan --all --limit 100
- Critérios: R20, R21, R22, R23, R24
- Pré-condições:
  - Raiz do checkout de referência, com histórico e recibos locais preservados.

Passos:
1. Rodar o plano e conferir 32 chaves atuais, zero pendentes e a distribuição pelos cinco escopos em deltaReview.
2. Conferir em knowledgeReview a cadeia de 27 chaves publicadas e as referências das fontes e contratos. Verificar as provas de P15 e de P16 separadamente.
3. Usar a consulta de OAM autorizada e a fonte nativa do Workspace para validar a janela de cobertura. Comparar o resumo registrado, os nove vínculos instrumentados e a condição de retomada do R21.

**Esperado:** Conferir quais pendências foram eliminadas no corte. R21 aberto deve conservar seu bloqueio específico apesar do KR atualizado.
**Observado:** P14/R20 mantém o recibo local e a dispensa de prova real. P15 obteve o plano atual e recuperou o recibo arquivado de P08. P16 manteve o controle de encerramento. R21 continua pendente pelo ramo operacional.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json

## 7. Verificar o novo caso de tooling com origem PostgreSQL privada
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/workspace-oam-identity.postgres.test.mjs
- Critérios: T37, R11, R21
- Pré-condições:
  - Checkout DEV isolado com o Node registrado e as dependências fixadas por produto. Uma CPU e um processo de cada vez.

Passos:
1. Definir ORBIT_TEST_PG16_BIN para os binários físicos do PostgreSQL 16. Conferir initdb, postgres e pg_ctl com --version. Usar o diretório temporário privado de DEV.
2. Executar o comando na raiz com um trabalhador. Conferir isolamento por socket, migrações parciais e leitura após 347.
3. Confrontar o resumo do caso com o bloqueio de telemetria e com a prova operacional separada.

**Esperado:** O adaptador detecta a falta da identidade nos dois esquemas antigos. A leitura posterior recupera a entidade e o escopo vazio continua isolado.
**Observado:** Um caso passou no PostgreSQL 16.2, sem saltos. A relação de identidades ausente causou o erro simulado antes da migração 347. A leitura operacional continua pendente.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json · deltaReview.serial

## 8. Percorrer Cards, autoria e release DEV com revisão concorrente
- Modo: cli
- Local/comando/rota: timeout 164s node --max-old-space-size=600 --test --test-concurrency=1 tools/orbit/feature-goal.test.mjs tools/orbit/feature-release.test.mjs tools/orbit/agent-library.test.mjs tools/orbit/agent-continuity.test.mjs tools/orbit/ucs.test.mjs tools/orbit/global-reconciliation.test.mjs
- Critérios: N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N20, N21, N22, T18, T20, T21, T39, T44, T48
- Pré-condições:
  - Checkout DEV isolado com o Node registrado e as dependências fixadas por produto. Uma CPU e um processo de cada vez.

Passos:
1. Executar o comando no escopo da fixture com ORBIT_TEST_PG16_BIN apontando para o diretório nativo e TMPDIR privado. Para reproduzir o corte integral de seleção, carregar TSX no comando separado da etapa 2.
2. Reexecutar somente a seleção de quadro por node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-board.test.mjs. Conferir o Card nas duas revisões de esquema, recusa a visitante, autorização do Goal e resposta à revisão vencida.
3. Acompanhar as duas árvores de trabalho descartáveis, o candidato de feature, bloqueio por gate incompleto e recusa de aprovação repetida. Conferir tags locais, sugestão e fixação de papéis e trilha de decisão.
4. Conferir a continuidade de agente e colaborador, a compilação com OKE revisto, o grafo da promoção simulada e o tratamento de telemetria incompleta.

**Esperado:** Recibos reproduzíveis da jornada local com bloqueio por política ou divergência. A referência de release fica dentro da fixture.
**Observado:** 32 casos da primeira chamada passaram. Uma falha de resolução TypeScript na seleção do quadro foi repetida com TSX pelo comando serial.board e passou. A inspeção cobriu HTTP autenticado local, ACL, PostgreSQL privado, diff e Git temporário.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json · deltaReview.serial

## 9. Validar consumidores de impacto e o contrato da regressão
- Modo: cli
- Local/comando/rota: node --max-old-space-size=384 --test --test-concurrency=1 --test-name-pattern='impact through verification and gate|impact carries migration risks|impact requires review|verification import consumes|verification plans commands' tools/orbit/integration-gate.test.mjs tools/orbit/verify.test.mjs tools/orbit/knowledge.test.mjs tools/orbit/catalog.test.mjs
- Critérios: R11, R21, R22, R23, T37, T43, T44
- Pré-condições:
  - Checkout DEV isolado com o Node registrado e as dependências fixadas por produto. Uma CPU e um processo de cada vez.

Passos:
1. Na raiz com Node e npm nativos, usar a seleção de cenários do consumidor. Conferir os casos seguro, migração e ambiguidade nas referências de P07.
2. Executar em sequência timeout 115s node --max-old-space-size=480 --test --test-concurrency=1 tools/orbit/knowledge.test.mjs tools/orbit/observability.test.mjs tools/orbit/regression.test.mjs tools/orbit/architecture/integrated-evidence.test.mjs. Revisar diferenças entre a disponibilidade do adaptador e o resultado da cobertura de telemetria.
3. Executar python3 -B -m unittest discover -s scripts -p 'test_*.py'. Conferir erros de propriedade, divergência do corte e integridade das referências por origem.

**Esperado:** Aceites incompatíveis e recibos de fonte diferente são rejeitados. R10 exige comprovação específica e mantém o status parcial.
**Observado:** Seis testes focados do consumidor, 59 casos de contrato e 36 casos de automação Python passaram. A seleção de seis inclui um filtro que também aparece na suíte de conhecimento. As contagens são por invocação.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json · deltaReview.serial

## Bloqueios / como retomar
- R10 permanece indeterminado em P06. Os oito arquivos reconstruídos continuam com as mesmas somas. A prova histórica exige origem íntegra e conferência por símbolo nos 29 agrupamentos e quatro candidatos. — escopo R10; retomar quando Obter a captura original ou equivalente verificável e o conjunto de analisadores coerente com ela. Vincular cada grupo aos símbolos e às decisões e testes no recibo de P06.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P06_CHECKPOINT.json
- O inventário de conhecimento ficou em 32 atuais, zero vencidos e zero grupos a revisar. A leitura local nesta rodada ainda registrou a origem do Workspace indisponível e zero conexões em nove instrumentadas. O preflight anterior mediu cinco migrações pendentes. A prova PostgreSQL 16 trata do efeito de 347 em DEV. — escopo R21 · cobertura operacional, atribuição e retenção no domínio de P15.; retomar quando Conferir o histórico de migrações no ambiente autorizado. Após a regularização por operação própria do ambiente, consultar a saúde local e repetir a leitura assinada de OAM com cobertura por origem e conexão na janela aplicável. Trazer o recibo atualizado de P15 para conciliar R21 e registrar a origem da decisão.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json
- P16/R24 continua bloqueado. Recontagem com 62 de 67 seções validadas, cinco parciais nos §§1, 32, 42, 56 e 57 e condição global falsa. O ramo determinístico vincula os 22 passos da mesma execução. — escopo R24; retomar quando Conciliar R10 em P06 e R21 em P15. Solicitar a P16 a atualização da matriz no corte aplicável e conferir R24 nas provas de integração antes da próxima decisão.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P16_CHECKPOINT.json
