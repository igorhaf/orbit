# G15 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G15_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T02 · Iniciar Gastro com contexto desligado
- Modo: cli
- Local/comando/rota: node --test tools/orbit/context-disabled-product.test.mjs
- Critérios: T02
- Pré-condições:
  - Checkout DEV, Git, Node 22 e dependências locais do Forge.
  - Definir ORBIT_TEST_PG16_BIN para o diretório contendo initdb, pg_ctl e postgres do PostgreSQL 16 de ensaio. O teste cria banco e Git privados e descartáveis.

Passos:
1. Executar com PostgreSQL 16 nativo de ensaio. O teste inicia a API em loopback com banco isolado e conta ROOT sintética.
2. Conferir health 200, login 201, Grupos 200 e recusa de IA 409. As chaves contextSchema e projectionPaths devem ser false.
3. Para verificar operações de domínio e composição da navegação sem IA, executar os três testes Gastro listados na evidência a partir de products/gastro-oceanica/app/apps/api com ORBIT_TEST_PG_BINDIR.

**Esperado:** Gastro atende operações autenticadas e consultas ao PostgreSQL sem capacidade, schema ou artefatos de contexto.
**Observado:** A API real respondeu a saúde, login e Grupos, recusou IA e manteve ausentes o schema UCS e as projeções. Dez casos de política, navegação e domínio passaram.
**Estado:** pass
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
**Observado:** Duas derivações invalidadas. Registro independente preservado. O valor vigente passou a 6 e o manifesto histórico recuperou 5. Desativação e revogação bloquearam replay. A busca pelo Card, execução e intervalo localizou o EVR, e sua tag permitiu reconstruir a composição original.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G15_EVIDENCE.json
