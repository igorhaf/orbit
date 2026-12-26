# P15 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Catálogo, fontes e estado desejado
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs catalog --functional --verify
- Critérios: R21
- Pré-condições:
  - Raiz do repositório, Node 24.20.0 e dependências locais instaladas.

Passos:
1. node tools/orbit/cli.mjs shared check
2. node tools/orbit/cli.mjs catalog --functional --verify
3. node tools/orbit/cli.mjs knowledge review-plan --all --limit 100
4. node tools/orbit/cli.mjs dsr inspect --spec "Data Doc/GOAL_003_CONSOLIDADO/P15_DSR.json"

**Esperado:** Shared e quatro catálogos íntegros, sem grupos obsoletos. A proposta deve indicar DESIRED_CHECKS_ALIGNED sem escrita.
**Observado:** Cinco pacotes, 70 regras e 32 chaves atuais. DSR sem discrepância nas 32 chaves. A proposta não autoriza promoção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 2. Saúde local do Workspace e limite do preflight
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs preflight --runtime prod --state --live-health --format json
- Critérios: R21
- Pré-condições:
  - Ambiente local autorizado com o Workspace nativo em execução.

Passos:
1. Executar o comando em modo leitura. O identificador prod representa o Workspace local configurado para desenvolvimento.
2. Conferir runtimeHealth, observed.databaseState.migrations, serviceHealth e globalFindings. Não publicar a resposta completa.

**Esperado:** API e web disponíveis. Comparar migrações e separar a saúde da instância da aprovação das fontes.
**Observado:** HTTP 200, 190/190 migrações alinhadas. O preflight global saiu com código 1 e NOT_VERIFIED pelas 14 diferenças de produto. A verificação de saúde local passou.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 3. Origens e conexões do OAM
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs observability verify --hours 1 --actor-bootstrap
- Critérios: R21
- Pré-condições:
  - Forge e adaptadores locais disponíveis. Usar somente a leitura autorizada do bootstrap.

Passos:
1. node tools/orbit/cli.mjs observability verify --hours 1 --actor-bootstrap
2. node tools/orbit/cli.mjs observability verify --hours 24 --actor-bootstrap
3. node tools/orbit/cli.mjs observability verify --hours 168 --actor-bootstrap
4. node tools/orbit/cli.mjs observability verify --hours 720 --actor-bootstrap
5. Conferir sourceStatus, metricSourceStatus, connectionSourceStatus e as arestas por produto. Não somar as janelas.

**Esperado:** Quatro origens disponíveis e nove relações instrumentadas. Medir a amostra variável em cada janela. Não inferir tráfego ausente.
**Observado:** As quatro fontes de eventos, métricas e conexões estão disponíveis. Em 1 h e 24 h houve 3 e 32 eventos e nenhuma conexão observada. Em 168 h e 720 h houve 7 de 9 relações com recibos, incluindo o Workspace. As nove passaram em PostgreSQL isolado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 4. Conexões com eventos sintéticos em PostgreSQL
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN="$PG16_BIN" nice -n 12 node --test --test-concurrency=1 tools/orbit/oam-connections.postgres.test.mjs
- Critérios: R21
- Pré-condições:
  - Definir PG16_BIN para os binários PostgreSQL 16 locais. Neste host foi usado export PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin. Não usar DATABASE_URL.

Passos:
1. Conferir "$PG16_BIN/postgres" --version e executar o comando da fixture.
2. Checar a saída do teste R21 e o encerramento do laboratório sem consultar banco de produto.

**Esperado:** As nove relações batem com os valores sintéticos. A consulta fora do escopo fica vazia.
**Observado:** Uma prova aprovada em PostgreSQL 16.2. O híbrido sem compilação pronta e a outra execução ficaram fora do agregado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 5. Console, mapa, dashboard e contexto
- Modo: fixture
- Local/comando/rota: (cd workspace/app && node --import tsx --test --test-concurrency=1 apps/web/plugins/codex-ide/reconciliation-execution.spec.ts)
- Critérios: R21
- Pré-condições:
  - Raiz do repositório, Node 24.20.0 e dependências locais instaladas.

Passos:
1. (cd workspace/app && node --import tsx --test --test-concurrency=1 apps/web/plugins/codex-ide/reconciliation-execution.spec.ts)
2. node tools/orbit/architecture/generate-diagrams.mjs --check-projection
3. bash -c 'cd workspace/app && node --import tsx --test --test-concurrency=1 apps/web/plugins/environment-management/architecture-graph.spec.ts apps/web/plugins/environment-management/architecture-observability-metrics.spec.ts'
4. Consultar o vetor check.command e a pasta check.cwd de shared/context-governance em knowledge.owners para os testes do compilador.

**Esperado:** Os oito anexos têm fluxos correspondentes. O console preserva a revisão e a repetição segura. Os testes de grafo, métricas e contexto passam.
**Observado:** Quatro testes do console aprovados. Projeção sincronizada em 25 vistas. Reutilizados 15 testes de mapa e métricas e 27 do compilador de contexto.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 6. Vínculos dos 22 passos e recorte da matriz
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
- Critérios: R22
- Pré-condições:
  - Raiz do repositório, Node 24.20.0 e dependências locais instaladas.

Passos:
1. node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
2. Conferir integratedStatus, proof e as linhas 1, 32, 42 e 52 da matriz. Ver P03, P06 e P07 em predecessors.

**Esperado:** 22 etapas determinísticas de um ciclo único, provas assistidas separadas e lacunas identificadas.
**Observado:** Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada. A prova de cobertura conserva as lacunas do produto.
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
**Observado:** Dispensados provedores reais e atos pessoais pelo operador. Inspeção visual manual fora da trilha P. Sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json
