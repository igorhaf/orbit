# G24 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G24_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Composição e reconciliação da jornada
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-board.test.mjs tools/orbit/feature-goal.test.mjs
- Critérios: N10, N11, N12, N13, N14
- Pré-condições:
  - Na raiz, usar Node 22 e PostgreSQL 16 isolado com ORBIT_TEST_PG16_BIN apontando para os binários DEV.

Passos:
1. Executar a suíte em série. Conferir os cenários de prévia, ciclos, ACL e concorrência.
2. Acompanhar o erro no critério de B, o bloqueio de D e a retomada de B. Conferir a ordem C, A, B, B, D.
3. Comparar os EVRs depois de alterar A. Confirmar C reutilizado, impacto em B e D e a leitura histórica da v1.
4. Verificar o caso de mudança durante o despacho e a rejeição de prova de drenagem inválida.

**Esperado:** Uma jornada versionada respeita a origem de cada critério, a ordem, os acessos e os checkpoints.
**Observado:** Nove testes passaram na seleção de impacto e mais 14 no delta dos contratos. Um efeito concorrente, uma confirmação vencida e novo agrupamento duplicado foram impedidos. A falha de B manteve a jornada incompleta até nova evidência.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json

## 2. Quadro e busca antes e depois da numeração
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-board.test.mjs
- Critérios: N10
- Pré-condições:
  - Binários de teste disponíveis. As migrações são aplicadas somente ao PostgreSQL temporário.

Passos:
1. Executar o teste do quadro e ler o diagnóstico de 342.
2. Conferir o Card e a busca para o membro, o resultado do visitante e o ensaio após a versão 347.

**Esperado:** Reproduzir o erro com identidade prematura. A leitura compatível conserva o UUID e respeita autorização.
**Observado:** 42P01 confirmado nas três consultas. O quadro e a busca leram o mesmo Card. O visitante recebeu zero Cards e o esquema novo forneceu os códigos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json

## 3. Seleção e execução no quadro DEV
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-board.test.mjs tools/orbit/feature-goal.test.mjs
- Critérios: N10, N11, N12, N13, N14
- Pré-condições:
  - O teste HTTP cria uma sessão, Git descartável e banco sintético por processo. Usar a raiz do repositório.

Passos:
1. Executar a suíte e conferir o cenário HTTP. O login local libera o formulário, uma origem externa recebe 403.
2. Revisar a seleção e o grafo, confirmar o escopo, observar rejeição do formulário vencido e executar quatro etapas.
3. Alterar a descrição na fixture e conferir três evidências obsoletas. Tentar aprovar sem as revisões e depois com todas elas.

**Esperado:** O painel apresenta o histórico e quatro EVRs. Exige aprovação atual e bloqueia acesso revogado.
**Observado:** O ensaio HTTP passou. A seleção inicial, versão 2, bloqueios 403 e 409 e preservação da prova de C foram conferidos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json

## 4. Inspeção visual opcional do quadro local
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/feature-workspace.mjs
- Critérios: N10, N11, N12, N13, N14
- Pré-condições:
  - Usar PostgreSQL 16 local aprovado, com ORBIT_TEST_PG16_BIN definido, em DEV descartável.

Passos:
1. Rodar o comando e abrir o endereço local exibido com /workspace. Informar o código impresso no próprio terminal.
2. Na rota /workspace/quadros/jornadas escolher A, B, C e D e manter A como principal. Solicitar a prévia.
3. Conferir critérios e grafo, aceitar agrupamento e escopo e executar uma etapa por vez. Observar os hashes no histórico. Encerrar com Ctrl+C.

**Esperado:** Ver C, A, B, D nessa ordem e o estado final validado com quatro EVRs.
**Observado:** Interface verificada por HTTP automatizado. Inspeção visual pessoal dispensada pelo operador.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json

## 5. Contratos de Cards e revisões
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/cards-json.test.mjs tools/orbit/historical-context.test.mjs tools/orbit/card-revisions.postgres.test.mjs
- Critérios: N10, N11, N13, N14
- Pré-condições:
  - Mesmo checkout e binários PostgreSQL 16 locais. O ensaio usa bancos descartáveis.

Passos:
1. Executar as três suítes em série e comparar os hashes de entrada das dependências G07, G13 e G15.
2. Conferir o isolamento do histórico, o fechamento por permissão, revisão monotônica e proteção dos recibos EVR.

**Esperado:** Os contratos vigentes continuam aceitando eventos e restauração com revisão crescente.
**Observado:** 14 aprovações e zero falhas. O ensaio histórico conservou a origem e restaurou a revisão anterior como revisão nova.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json

## 6. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G24_RELATORIO.md
- Critérios: N10, N11, N12, N13, N14
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json
