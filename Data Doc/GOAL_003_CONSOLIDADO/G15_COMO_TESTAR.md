# G15 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G15_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T02 · Operação com contexto desligado
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/historical-context.test.mjs
- Critérios: T02
- Pré-condições:
  - Checkout DEV, Git, Node 22 e dependências locais do Forge.
  - Definir ORBIT_TEST_PG16_BIN para o diretório contendo initdb, pg_ctl e postgres do PostgreSQL 16 de ensaio. O teste cria banco e Git privados e descartáveis.

Passos:
1. Executar o comando a partir da raiz.
2. Conferir no primeiro teste o INSERT no inventário, a ausência das tabelas da capacidade e o Git vazio antes da ativação.

**Esperado:** Operação com contexto desligado
**Observado:** O PostgreSQL aceitou a operação e o Git ficou sem projeção. A execução integral de um produto sem IA permanece pendente.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G15_EVIDENCE.json

## 2. T13 · Restaurar conteúdo com histórico e impacto
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/historical-context.test.mjs
- Critérios: T13
- Pré-condições:
  - Checkout DEV, Git, Node 22 e dependências locais do Forge.
  - Definir ORBIT_TEST_PG16_BIN para o diretório contendo initdb, pg_ctl e postgres do PostgreSQL 16 de ensaio. O teste cria banco e Git privados e descartáveis.

Passos:
1. Executar o comando a partir da raiz.
2. No segundo teste, conferir a prévia de dependência contextual, o novo número da revisão e a recusa por revisão concorrente.

**Esperado:** Restaurar conteúdo com histórico e impacto
**Observado:** Restaurou o título da revisão 1 na revisão 3. As três revisões foram preservadas. O grafo marcou atualização de contexto dependente e a repetição obsoleta foi recusada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G15_EVIDENCE.json

## 3. T17 · Ativar posteriormente e repetir o backfill
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/historical-context.test.mjs
- Critérios: T17
- Pré-condições:
  - Checkout DEV, Git, Node 22 e dependências locais do Forge.
  - Definir ORBIT_TEST_PG16_BIN para o diretório contendo initdb, pg_ctl e postgres do PostgreSQL 16 de ensaio. O teste cria banco e Git privados e descartáveis.

Passos:
1. Executar o comando a partir da raiz.
2. No primeiro teste, comparar o digest da prévia ao recibo, confirmar replay e verificar a recusa de uma entidade fora da seleção.

**Esperado:** Ativar posteriormente e repetir o backfill
**Observado:** Dry-run sem escrita. Projeção autorizada com replay idempotente. Campo privado e dados operacionais permaneceram no PostgreSQL.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G15_EVIDENCE.json

## 4. T19 · Invalidar dependências e recuperar manifesto histórico
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/historical-context.test.mjs
- Critérios: T19
- Pré-condições:
  - Checkout DEV, Git, Node 22 e dependências locais do Forge.
  - Definir ORBIT_TEST_PG16_BIN para o diretório contendo initdb, pg_ctl e postgres do PostgreSQL 16 de ensaio. O teste cria banco e Git privados e descartáveis.

Passos:
1. Executar o comando a partir da raiz.
2. No primeiro teste, conferir selectiveInvalidations, historical, current, independentPreserved e revocation no diagnóstico.

**Esperado:** Invalidar dependências e recuperar manifesto histórico
**Observado:** Duas derivações invalidadas. Registro independente preservado. O valor vigente passou a 6 e o manifesto histórico recuperou 5. Desativação e revogação bloquearam replay.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G15_EVIDENCE.json

## Bloqueios / como retomar
- O T02 exige prova em um produto completo com a capacidade desativada. O laboratório provou apenas PostgreSQL operacional e zero projeções antes do opt-in. — escopo T02; retomar quando demonstrar um produto completo sem contexto em DEV isolado. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G15_EVIDENCE.json
- O adaptador está disponível para composição pelo host. Faltam montagem operacional, status visual, interface de restauração, consulta por Card, execução ou referências de release e aplicação da retenção nos destinos. A restauração de conteúdo foi provada em fixture com grafo e controle monotônico. — escopo Montagem e interface; retomar quando host autorizado expõe a capacidade e confirma o fluxo com dados de ensaio. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G15_EVIDENCE.json
