# G09 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G09_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T15 · Acompanhar a recuperação no terminal
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 60s node --max-old-space-size=540 tools/orbit/cli.mjs ucs demo
- Critérios: T15
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.
  - PostgreSQL 16 nativo com ORBIT_TEST_PG16_BIN apontado à instalação verificada, usuário sem privilégio de root, Git local e espaço para diretórios descartáveis. A fixture dá preferência exclusiva a socket Unix privado.

Passos:
1. Executar o comando acima. Ler steps em ordem e comparar schemaVersion, revision, commit, gaps e desired.
2. Conferir a etapa de erro do índice após a escrita Git. Comparar o hash Git com o passo final.
3. Conferir os totais do replay e o estado final. O comando fecha o cluster de teste ao sair.

**Esperado:** O status parte de pending, exibe a falha e chega a reconciled. Mesma revisão e mesmo commit, sem lacunas, uma tag e quatro recibos.
**Observado:** pending → written → failed → reconciled. Schema 1, replay confirmado, uma versão SQL, um commit, uma tag, quatro destinos. DSR DESIRED_CHECKS_ALIGNED.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G09_EVIDENCE.json

## 2. T15 · Interromper o worker e verificar idempotência e conciliação
- Modo: fixture
- Local/comando/rota: nice -n 15 timeout 105s node --max-old-space-size=620 --test --test-concurrency=1 --test-reporter=tap tools/orbit/ucs.postgres.test.mjs
- Critérios: T15
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.
  - PostgreSQL 16 nativo com ORBIT_TEST_PG16_BIN apontado à instalação verificada, usuário sem privilégio de root, Git local e espaço para diretórios descartáveis. A fixture dá preferência exclusiva a socket Unix privado.

Passos:
1. Executar os três casos com PostgreSQL e repositório bare temporários. Conferir o processo filho que termina com código 73 imediatamente após gravar Git.
2. Conferir as linhas JSON de revisão, status e divergência. Comparar o caso de perda do índice com o de tag conflitante.
3. Verificar que o ensaio reconstrói os derivados autorizados e que o conflito conserva o alvo anterior.

**Esperado:** Rollback integral, recuperação da referência sem duplicação, bloqueio de revisão concorrente, retries limitados e conflito encaminhado para revisão.
**Observado:** Os três cenários passaram. Seis reenvios da mesma demanda produziram um Card e uma revisão inicial. Uma alteração concorrente venceu. O processo sucessor recuperou o commit preexistente. O índice foi reconstruído. Quatro falhas consecutivas interromperam o replay.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G09_EVIDENCE.json

## 3. T18 · Conferir tipos, compatibilidade e perfis
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs ucs registry
- Critérios: T18
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.

Passos:
1. Conferir os IDs de schema e a versão no campo schemaVersion. Para o envelope de Card conferir também a forma do payload.
2. Rodar node tools/orbit/cli.mjs ucs profiles e conferir as projeções de CC, OKE e RAG. Conferir o escopo mínimo nos demais perfis.

**Esperado:** Todos os tipos têm versão, schema, limite e exemplo. Todo consumidor registrado tem perfil.
**Observado:** 17 schemas distintos draft-07 e 10 perfis. Adaptadores exercitados por validação local.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G09_EVIDENCE.json

## 4. T18 · Comparar os compiladores de produto, pins, paginação e orçamento
- Modo: fixture
- Local/comando/rota: nice -n 15 timeout 105s node --max-old-space-size=620 --test --test-concurrency=1 --test-reporter=tap tools/orbit/ucs.test.mjs
- Critérios: T18
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.

Passos:
1. Rodar a suíte de contexto e localizar as duas linhas com product, cardHash e fingerprint.
2. Conferir o mesmo Card sintético em dois produtos por seus compiladores reais, depois os casos de negação por escopo, data, revisão e permissão.
3. Conferir o recibo accounting e o teste de orçamento insuficiente. O contexto obrigatório deve bloquear se o orçamento não cobrir seu fechamento.

**Esperado:** Envelope compatível e autorização separada por consumidor. Entrega incremental menor, evidência obrigatória íntegra e revisão desatualizada recusada.
**Observado:** Cinco cenários passaram. prod, rumo obtiveram ready sobre o mesmo SHA-256 de Card. 21584 bytes completos, 8695 entregues e 2293 incrementais. Compilação insuficiente bloqueada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G09_EVIDENCE.json
