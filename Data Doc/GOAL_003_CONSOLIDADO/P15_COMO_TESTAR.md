# P15 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Verificar catálogo e coerência de projeção
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs catalog --functional --verify
- Critérios: R21
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Executar node tools/orbit/cli.mjs shared check. Conferir os pacotes e projetores.
2. Rodar o catálogo em verificação. Conferir 24, 23, 8 e 15 regras por runtime e zero divergências.
3. Executar node tools/orbit/architecture/generate-diagrams.mjs --check-projection. Conferir os oito fluxos attached_ entre os 25 grafos e repetir os ensaios de dados se a origem mudar.

**Esperado:** Igualdade de fonte e manifesto em quatro produtos. As regras permanecem ligadas às declarações verificadas.
**Observado:** KR em dia nos cinco escopos. Das 32 chaves, 27 receberam revisão funcional e cinco já estavam vigentes. O plano oficial passou de 27 pendências em 53 grupos para zero. Os quatro catálogos mantêm 70 regras atuais. Shared conferido no corte vigente. Projeção sincronizada nos 25 fluxos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 2. Conferir revisões encadeadas e seus testes por domínio
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs knowledge review-plan --all --limit 100
- Critérios: R21
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Consultar o resumo por runtime e comparar as 27 revisões de knowledge.owners com os registros citados. Conferir o digest anterior e o hash SHA-256 de cada fonte.
2. Comparar o SHA-256 do recibo arquivado em knowledge.archivedEvidence com a referência de P08. Validar as chaves dos produtos sem expor o conteúdo recuperado.
3. Para repetir cada prova local, usar check.command como vetor de argumentos na pasta check.cwd da chave. Para scaffold usar o carregador TSX do Forge conforme o recibo ativo.

**Esperado:** 32 registros atuais. Histórico encadeado por chave, com prova de fonte, contrato e escopo.
**Observado:** KR em dia nos cinco escopos. Das 32 chaves, 27 receberam revisão funcional e cinco já estavam vigentes. O plano oficial passou de 27 pendências em 53 grupos para zero. Os quatro catálogos mantêm 70 regras atuais. O total de testes desta retomada inclui 300 casos de contrato e uma prova do adaptador do Workspace em PostgreSQL 16 descartável.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json · knowledge.owners e knowledge.reconciliation

## 3. Reproduzir a dependência da identidade do Workspace no adaptador nativo
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN="$PG16_BIN" nice -n 14 taskset -c 0 node --test --test-concurrency=1 tools/orbit/workspace-oam-identity.postgres.test.mjs
- Critérios: R21
- Pré-condições:
  - Na raiz, defina PG16_BIN para o diretório dos binários PostgreSQL 16. Use usuário local comum, dependências nativas do produto e um diretório temporário privado.

Passos:
1. Conferir a versão com "$PG16_BIN/postgres" --version e executar o comando indicado.
2. O teste inicializa o banco descartável, carrega o esquema, consulta os cortes 342 e 346, cria um cartão sintético e uma execução e aplica a migração de identidade antes de validar os filtros.

**Esperado:** Nos dois primeiros cortes, SQLSTATE 42P01 na relação de identidades. No terceiro, um evento com os dois códigos e nenhum evento no escopo vazio.
**Observado:** Um teste PostgreSQL 16 passou sem saltos. O fixture confirmou o preenchimento retroativo dos dois códigos e a filtragem por escopo. O resultado descreve o adaptador no ambiente isolado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json · runtime.test

## 4. Inspecionar a fonte operacional do Workspace
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs observability verify --hours 1 --actor-bootstrap
- Critérios: R21
- Pré-condições:
  - Sessão local autorizada para monitoramento nos serviços nativos. Leitura apenas.

Passos:
1. Rodar node tools/orbit/cli.mjs preflight --runtime prod --state --live-health --format json. Conferir apenas o retorno HTTP, o catálogo e os nomes de migração em falta.
2. Executar a leitura de uma hora, depois node tools/orbit/cli.mjs observability verify --hours 24 --actor-bootstrap. Comparar sourceStatus, observedConnections, instrumentedConnections e a hora. Preservar a ausência observada.

**Esperado:** Origem nativa disponível com métricas e correlação de conexões na janela autorizada.
**Observado:** OAM parcial. Workspace nativo indisponível em 1 h e 24 h. A janela de 24 h amostrou 20 eventos e registrou zero de nove conexões instrumentadas. A API e a web responderam HTTP 200. A inspeção local identificou 185 de 190 migrações aplicadas. Faltam 343 a 347. A consulta depende da relação criada pela 347. A reprodução isolada delimitou a falha de esquema.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json · observability e runtime

## 5. Conferir evidência integrada e separação dos ramos
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
- Critérios: R22
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Conferir os agregados e as seções 1, 32, 42, 52, 56, 57.
2. Conferir proof.liveBindingsVerified e o run de revisão e do fluxo determinístico. Preservar o run assistido independente.
3. Abrir a sobreposição consolidada da matriz e consultar as remissões R05/R10/R11 e a regra R20 de DEV.

**Esperado:** Os 22 passos devem ter vínculo real e formar uma única execução sem usar trechos assistidos para fechar a prova determinística.
**Observado:** Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 6. Conferir mapa, dashboard e arquitetura
- Modo: fixture
- Local/comando/rota: bash -c 'cd workspace/app && node --import tsx --test --test-concurrency=1 apps/web/plugins/environment-management/architecture-graph.spec.ts apps/web/plugins/environment-management/architecture-observability-metrics.spec.ts'
- Critérios: R21
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Executar o grupo gráfico e as métricas pelo tsx do Workspace e a verificação de registros na raiz.
2. Conferir o mapa com faixas cíclicas, as métricas de componente, o recibo de catálogo vencido, e a invalidação de vínculo duplicado.

**Esperado:** Os nós e as operações respeitam a origem, o escopo e as medições existentes.
**Observado:** A projeção de oito diagramas está sincronizada dentro de 25 fluxos e 148 componentes. Passaram 15 testes de grafo e métricas do Workspace e 32 de catálogo, evidência e topologia. A suíte HTTP anterior de Atlas e Portal foi aproveitada após conferência de revisão. Prova de navegador dispensada por decisão do operador e vedada no host.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 7. Dispensa e limite do escopo
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md
- Critérios: R21, R22
- Pré-condições:
  - Decisão de dispensa de intervenção pessoal e provedor vigente.

Passos:
1. Consultar recibos locais e rotas do GOAL integrado. Nenhum uso de conta com envio externo.
2. Preservar os ensaios visuais que exigem navegador para host autorizado e separar o que foi observado da operação em produção.

**Esperado:** Rastreabilidade dos resultados e limitações.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. Provas visuais fora do host. Inspeção por HTTP, dados e automações locais.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## Bloqueios / como retomar
- OAM parcial. Workspace nativo indisponível em 1 h e 24 h. A janela de 24 h amostrou 20 eventos e registrou zero de nove conexões instrumentadas. A API e a web responderam HTTP 200. A inspeção local identificou 185 de 190 migrações aplicadas. Faltam 343 a 347. A consulta depende da relação criada pela 347. A reprodução isolada delimitou a falha de esquema. — escopo R21 · leitura do Workspace no OAM e correlação de eventos nas nove conexões.; retomar quando Conferir o histórico de migrações no ambiente autorizado. Após a regularização por operação própria do ambiente, consultar a saúde local e repetir a leitura assinada de OAM com cobertura por origem e conexão na janela aplicável.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json · runtime e observability
