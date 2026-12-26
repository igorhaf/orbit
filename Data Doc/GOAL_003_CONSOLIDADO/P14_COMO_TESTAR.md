# P14 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P14_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Conferir a leitura de saúde e o limite da amostra
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 24
- Critérios: R20
- Pré-condições:
  - Bootstrap local de leitura autorizado e CLI na raiz.

Passos:
1. Executar a consulta sem persistir corpos de respostas.
2. Conferir sourceStatus.rumoNative, metricSourceStatus.rumoNative e os contadores de olx_session_check.
3. Comparar com node tools/orbit/cli.mjs preflight --runtime rumo --state --live-health. Manter desconhecido quando a janela vier vazia.

**Esperado:** Separar disponibilidade de fonte, saúde operacional e situação da conta.
**Observado:** Na consulta local de 24 horas em 26/12 o OAM devolveu resposta parcial com 18 eventos amostrados. A fonte de eventos e a de métricas do Rumo responderam. O componente olx_session_check teve zero observações. Estado efetivo da sessão desconhecido. O preflight indicou BLOCK, divergent e NOT_VERIFIED.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P14_EVIDENCE.json

## 2. Reproduzir o delta de expiração e escopo
- Modo: fixture
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/rumo-olx-oam.postgres.test.mjs
- Critérios: R20, R20-fixture
- Pré-condições:
  - PostgreSQL 16 nativo em ORBIT_TEST_PG16_BIN, dependências locais do Forge e Rumo e conta sem privilégio. Ambiente DEV isolado.

Passos:
1. Rodar o comando local em série na raiz. A fixture inicia e confere um socket privado.
2. Conferir a amostra vazia, os três resultados e os contadores, depois validar a recusa por escopo.
3. Para reproduzir a prova complementar de aviso e privacidade, executar fixtures.driver do recibo com Node em modo ESM pela entrada padrão e ORBIT_TEST_PG16_BIN definido. O banco é migrado localmente e o transporte é simulado.

**Esperado:** Expiração explícita dispara alerta. Falha inconclusiva permanece desconhecida. Nenhuma consulta a conta ou envio ao fornecedor.
**Observado:** O coletor registrou três recibos sintéticos em banco descartável. O snapshot nativo preservou as classes valid, expired e unknown. O OAM contou três eventos e duas falhas. Uma ACL limitada a um Card aleatório retornou zero eventos e zero linhas de métrica. Um teste de ponta a ponta no banco e seis testes de classificação, privacidade e transporte passaram. Zero skips.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P14_EVIDENCE.json

## 3. Escopo dispensado
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P14_RELATORIO.md
- Critérios: R20
- Pré-condições:
  - Dispensa de provedor vigente.

Passos:
1. Ler os limites do aceite.
2. Conferir o motivo de dispensa e a ausência de conclusão sobre sessão do ator. Não abrir navegador neste host.

**Esperado:** Qualquer leitura autorizada futura deve se limitar aos metadados.
**Observado:** A decisão do operador dispensou conta real na OLX e comprovação interativa até segunda ordem. Válido para a leitura e as verificações locais em DEV. Qualquer atestado de sessão vigente ou implantação operacional fica fora deste aceite.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P14_EVIDENCE.json
