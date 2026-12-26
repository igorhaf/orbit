# G32 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G32_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Estruturar e escolher campos
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/card-authoring.test.mjs tools/orbit/card-perspectives.test.mjs tools/orbit/card-board.test.mjs tools/orbit/agent-library.test.mjs tools/orbit/feature-goal.test.mjs tools/orbit/ucs.test.mjs tools/orbit/agent-continuity.test.mjs
- Critérios: U02, U03, U06, U07, U11, U14
- Pré-condições:
  - PostgreSQL 16 descartável e Node disponíveis. Usar a demanda sintética de card-authoring.test.mjs.

Passos:
1. Executar a suíte em série e conferir a prévia de negócio com lacunas e critérios.
2. Conferir edição, descarte, aceite, concorrência, acesso revogado e histórico nas asserções HTTP.
3. Conferir a movimentação e as contagens de execução do quadro.

**Esperado:** Apenas decisões autorizadas e atuais alteram os campos selecionados. O uso cotidiano mantém os contadores de inferência.
**Observado:** Passaram os casos de diff, recusa, edição, histórico, isolamento e movimentação.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G32_EVIDENCE.json

## 2. Revisar e executar a demanda
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/card-authoring.test.mjs tools/orbit/card-perspectives.test.mjs tools/orbit/card-board.test.mjs tools/orbit/agent-library.test.mjs tools/orbit/feature-goal.test.mjs tools/orbit/ucs.test.mjs tools/orbit/agent-continuity.test.mjs
- Critérios: U04, U05, U12, N22
- Pré-condições:
  - Usar os resultados da mesma suíte com equipe DEV local.

Passos:
1. Conferir o bloqueio de especificação antes de confirmar o negócio.
2. Verificar a proposta técnica, a qualidade, as restrições de design e o orçamento.
3. Conferir a revisão aceita e a equipe no envio ao Forge de teste.

**Esperado:** O manifesto usa o conteúdo revisado e mantém o vínculo com o Card autorizado.
**Observado:** A validação integrada passou. O teste de design exigiu evidência e a revisão vencida foi recusada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G32_EVIDENCE.json

## 3. Inspeção visual no laboratório DEV
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/card-workspace.mjs
- Critérios: U02, U03, U04, U05, U06, U07, U11, U12, U14, N22
- Pré-condições:
  - Somente em host autorizado para navegador, com PostgreSQL 16 disponível no caminho indicado ou ajustado ao host.

Passos:
1. Abrir o endereço local /workspace impresso pelo processo e inserir o código temporário da sessão.
2. Abrir Cards e criar um Card com título e descrição contendo Objetivo e Resultado esperado em linhas separadas.
3. Em Refinar com assistência, estruturar a demanda, revisar Antes e a proposta, descartar e repetir escolhendo os campos.
4. Salvar, sugerir critérios em Negócio e confirmar a versão. Em Desenvolvimento, propor especificação e cenários. Conferir Histórico e encerrar com Ctrl+C.

**Esperado:** Cada alteração mostra uma prévia antes do aceite e o histórico identifica os campos aceitos.
**Observado:** Dispensa de inspeção visual pelo operador. O ensaio HTTP automatizado passou.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G32_EVIDENCE.json

## 4. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G32_RELATORIO.md
- Critérios: U02, U03, U04, U05, U06, U07, U11, U12, U14, N22
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G32_EVIDENCE.json
