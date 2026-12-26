# G25 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G25_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Branch compartilhada e repositórios afetados
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-release.test.mjs
- Critérios: N15, N16
- Pré-condições:
  - Node 22, PostgreSQL 16 com ORBIT_TEST_PG16_BIN configurado, Git disponível e diretório temporário DEV gravável.

Passos:
1. Executar a suíte na raiz e ler os cenários N15 e N16. Verificar a retomada da mesma identidade e a rejeição da worktree ocupada.
2. Checar as bases DEV, os quatro IDs e revisões nos trailers. Conferir que o catálogo conservou a própria versão e o arquivo concorrente.
3. Acompanhar o encerramento, a alteração de um Card e o aceite de uma revisão nova. Conferir a referência histórica e a segunda branch.

**Esperado:** Criar uma identidade comum nos dois repositórios alterados. Reusar o terceiro e bloquear concorrência com trabalho local.
**Observado:** Git criou duas worktrees com a mesma branch. A nova revisão preservou a anterior. A referência de produção em cada fixture permaneceu na base.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json

## 2. Composição, homologação simulada e rollback
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-release.test.mjs
- Critérios: N15, N16, N17, N18
- Pré-condições:
  - Usar as chaves efêmeras geradas no próprio teste e Git sem remotos. O comando usa banco DEV isolado.

Passos:
1. Executar a suíte e acompanhar N17 e N18. Conferir falha de GRG e assinantes repetidos antes de criar tags.
2. Verificar o conjunto de três componentes, os quatro EVRs e o hash do manifesto ligado às duas tags anotadas.
3. Comparar os bloqueios de manifesto adulterado, hash diferente, autorização ausente, prova vencida e repetição de recibo.
4. Conferir simulação autorizada, indicação da origem para rollback e ausência de alteração no cenário apenas diagnóstico.

**Esperado:** Apenas o conjunto exato com provas válidas e aprovações independentes pode passar pela simulação.
**Observado:** Nove testes locais aprovados. O ciclo simulado e o retorno ocorreram em DEV. O cenário sem delta manteve um commit inicial por repositório, zero tags e uma worktree original.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json

## 3. Prévia autenticada da entrega no Workspace DEV
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-release.test.mjs
- Critérios: N15, N16, N17
- Pré-condições:
  - Usar o laboratório sintético. O cliente HTTP local acessa o mesmo host e a mesma rota do roteiro opcional.

Passos:
1. Executar a suíte. Conferir que a rota exige uma sessão e que a prévia do Goal apresenta a entrega.
2. Conferir o nome da branch, os pares base e commit, a versão candidata, o hash e o estado simulado na resposta HTTP.

**Esperado:** O Workspace projeta o estado devolvido pelo supervisor para a versão autorizada.
**Observado:** A rota bloqueou a leitura anônima e devolveu a composição aprovada para a sessão autenticada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json

## 4. Verificação visual opcional da versão
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/feature-release-laboratory.mjs
- Critérios: N15, N16, N17
- Pré-condições:
  - Checkout DEV, binários PostgreSQL 16 locais e Git. Rodar o servidor no computador que abrirá o quadro.

Passos:
1. Na raiz executar o comando. Abrir a URL local /workspace e digitar o código efêmero mostrado no terminal.
2. Em /workspace/quadros/jornadas, manter os quatro Cards iniciais. Abrir a prévia e localizar Entrega da jornada.
3. Comparar a identidade da branch, as duas bases e os commits. Ler o código da candidata, seu hash e a indicação de simulação. Encerrar com Ctrl+C.

**Esperado:** Uma branch por jornada e dois pares de revisões em DEV. A versão candidata identifica a simulação.
**Observado:** Fluxo verificado por HTTP automatizado. Inspeção visual pessoal dispensada.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json

## 5. Delta de G24, IG, GRG e CONTROL
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-goal.test.mjs tools/orbit/integration-gate.test.mjs tools/orbit/global-reconciliation.test.mjs tools/orbit/control-integration.test.mjs
- Critérios: N15, N16, N17, N18
- Pré-condições:
  - Na raiz do projeto, com o binário PostgreSQL de laboratório e dependências locais já disponíveis.

Passos:
1. Executar as quatro suítes em série. Verificar o teste de bytes do índice e a invalidação dos consumidores por impacto.
2. Conferir histórico, autorização do quadro, firmas independentes, contrato de CONTROL e rejeição de plano legado.

**Esperado:** Os contratos afetados continuam válidos e exigem a evidência exata em cada transição.
**Observado:** 22 testes aprovados, zero falhas e zero omissões na regressão direcionada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json

## 6. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G25_RELATORIO.md
- Critérios: N15, N16, N17, N18
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json
