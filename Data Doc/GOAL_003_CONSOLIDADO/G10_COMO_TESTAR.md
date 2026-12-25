# G10 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G10_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T03 · Conferir o ambiente conhecido
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 145s node --max-old-space-size=640 tools/orbit/cli.mjs evolution inspect --directory ../orbit-g02-candidate
- Critérios: T03
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.
  - Para reproduzir a comparação de G02, conservar ../orbit-g02-candidate com as refs originais. O comando sem diretório permite verificar o plano sem essa comparação.

Passos:
1. Executar a inspeção na raiz DEV com o candidato irmão de G02 já existente. Na ausência do candidato executar node tools/orbit/cli.mjs evolution inspect e conferir apenas o plano e a origem.
2. Comparar head, current.hash, current.differences, observations e comparison. Ler baseline.reason e as duas autoridades.
3. Consultar versão e hash de cada runtime em current.runtimes. Verificar a integridade dos pacotes em current.sharedPackages.

**Esperado:** O inventário distingue alterações do checkout e ausência de prova global. Cada árvore preserva seus arquivos, referência e autoridade. Uma composição incerta retém a solicitação.
**Observado:** 21 alvos. Referência 3ca8afea4030. Cinco grupos divergentes e zero inconsistências internas atuais. Origem unproven, baseline nula, promoção desativada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G10_EVIDENCE.json

## 2. T03 · Desenvolver na geração isolada e identificar o candidato
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 145s node --max-old-space-size=640 tools/orbit/cli.mjs evolution demo
- Critérios: T03
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.
  - PostgreSQL 16 nativo com ORBIT_TEST_PG16_BIN apontado à instalação verificada, usuário sem privilégio de root, Git local e espaço para diretórios descartáveis. A fixture dá preferência exclusiva a socket Unix privado.
  - A suíte usa binários nativos initdb, postgres, pg_ctl, pg_dump e pg_restore. Executar em série. O banco é privado da fixture.

Passos:
1. Executar uma vez e guardar a saída da CLI. Reutilizar o mesmo JSON nos demais critérios. Conferir workspace, baseline, observed e development.targets.
2. Comparar o hash de partida dos três alvos. Ler candidate.files, checks, context, gate e service. Conferir a revisão em workspace.revision. Conferir o vínculo pelo digest em evidence.inputs.
3. Comparar commit, artifact, tag, manifest e migrationDigest em homolog e replica. Conferir evidence.status, next.revision, next.verified e next.idle.

**Esperado:** Demanda versionada, integração Core e consumidores verificados, origem reconciliada por duas assinaturas. Mesmos bits saudáveis nos dois destinos locais, ponteiro DEV ocioso sucessor e recibo consolidado.
**Observado:** Card 1 e recibo reconciled. Três alvos em c9a031807a17. Versão 1.0.1, commit 09501dfa3d3e, 9 verificações em quatro consumidores. Forge e Workspace saudáveis, escopo candidato, artefato 06f7535f82006d7b preservado na réplica. A geração ociosa foi preparada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G10_EVIDENCE.json

## 3. T04 · Comparar ocupação, rascunhos e histórico Git
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 145s node --max-old-space-size=640 tools/orbit/cli.mjs evolution demo
- Critérios: T04
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.
  - PostgreSQL 16 nativo com ORBIT_TEST_PG16_BIN apontado à instalação verificada, usuário sem privilégio de root, Git local e espaço para diretórios descartáveis. A fixture dá preferência exclusiva a socket Unix privado.
  - A suíte usa binários nativos initdb, postgres, pg_ctl, pg_dump e pg_restore. Executar em série. O banco é privado da fixture.

Passos:
1. Examinar conflicts.conflicts e conflicts.lease no JSON do ensaio. Verificar que os registros têm ações de preservação.
2. Conferir conflicts.preserved, next.previous, next.pending, next.eligible e next.observations. Comparar as origens, o trabalho sujo e as duas árvores atrasadas.
3. Usar a suíte serial do roteiro para conferir contenção entre conexões, interrupção, recusa da autorização vencida e avanço por sucessor.

**Esperado:** O trabalho concorrente permanece no local de origem. O gestor mantém o grupo ocupado, indica a conciliação e prepara a nova origem apenas no grupo ocioso.
**Observado:** Workspace DEV dirty, Forge e Core behind. Ocupação detectada à parte. Rascunho preservado. Grupo retido em c9a031807a17, nova composição em 09501dfa3d3e. Bloqueio e retomada aprovados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G10_EVIDENCE.json

## 4. T06 · Recuperar a versão saudável e preservar os dados
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 145s node --max-old-space-size=640 tools/orbit/cli.mjs evolution demo
- Critérios: T06
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.
  - PostgreSQL 16 nativo com ORBIT_TEST_PG16_BIN apontado à instalação verificada, usuário sem privilégio de root, Git local e espaço para diretórios descartáveis. A fixture dá preferência exclusiva a socket Unix privado.
  - A suíte usa binários nativos initdb, postgres, pg_ctl, pg_dump e pg_restore. Executar em série. O banco é privado da fixture.

Passos:
1. Em history conferir a ordem de intent com backupVerified, migrated, switched, verified e healthy. Comparar os seis itens em refused.
2. Localizar os erros em failures, o commit anterior restaurado, healthy, data.action e automaticRestore. Verificar ausência de healthy para cada tentativa falha.
3. Ler recovery e os dois recibos saudáveis finais. Conferir o mesmo hash da imagem, a revisão das duas sondas e a estratégia de dados em migration.

**Esperado:** A transação SQL falha de forma segura. Perda da confirmação e smoke negativo retornam à geração saudável. A interrupção exige recuperação e o replay é idempotente. O aceite final pertence às novas tentativas.
**Observado:** SQLSTATE 22012, perda da confirmação e erro de saúde compensados. Uma interrupção recuperada. Quatro reversões registradas em 26 eventos. Seis backups com restauração verificada. Seis recusas de admissão. LKG c9a031807a17 e expansão compatível preservados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G10_EVIDENCE.json

## 5. T04 · Tentar avanços conflitantes sem tocar o repositório do operador
- Modo: fixture
- Local/comando/rota: nice -n 16 timeout 145s node --max-old-space-size=710 --test --test-concurrency=1 --test-reporter=tap tools/orbit/evolution.test.mjs
- Critérios: T04
- Pré-condições:
  - Na raiz do checkout DEV, Node 22 com dependências de desenvolvimento do Forge instaladas e Git disponível.
  - PostgreSQL 16 nativo com ORBIT_TEST_PG16_BIN apontado à instalação verificada, usuário sem privilégio de root, Git local e espaço para diretórios descartáveis. A fixture dá preferência exclusiva a socket Unix privado.

Passos:
1. Rodar a suíte com o mesmo ambiente PostgreSQL 16 do ensaio. Conferir o resumo TAP e os três casos T04.
2. Acompanhar a interrupção com trava ocupada e a tentativa com prova nula. Comparar a retomada com a origem imutável e a repetição.
3. Conferir a preservação do índice e do commit adiantado, o bloqueio de divergência, a aprovação expirada e a sequência regressiva.

**Esperado:** Processos concorrentes não conseguem publicar gerações conflitantes. O conflito mantém a árvore e o índice no lugar. Um sucessor válido avança o ponteiro de modo idempotente.
**Observado:** Seis casos passaram, incluindo três de T04, zero omissões. O ponteiro resistiu à interrupção e à expiração do aval e passou à sequência 2 com a origem anterior preservada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G10_EVIDENCE.json
