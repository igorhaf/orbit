# G30 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G30_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Criar demanda e alternar perspectivas
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/card-perspectives.test.mjs tools/orbit/feature-goal.test.mjs tools/orbit/cards-json.test.mjs tools/orbit/card-revisions.postgres.test.mjs tools/orbit/card-revision-ui.test.mjs
- Critérios: U01, U08
- Pré-condições:
  - Checkout DEV autorizado, dependências do Forge, Git e PostgreSQL 16 privado. A suíte levanta e encerra o laboratório.

Passos:
1. Executar a matriz com uma CPU. Conferir U01, U08 e WCX por HTTP.
2. Comparar a identidade nas quatro perspectivas. Observar a revisão, o aceite de complexidade e as alterações em disputa.

**Esperado:** Entrada por título e contexto. A complexidade governa os requisitos de preparação. Estado de quadro e execução independentes.
**Observado:** Criação em v1 sem outra entidade, quatro respostas HTTP com o mesmo ID, uma gravação concorrente aceita e conflito no formulário antigo.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G30_EVIDENCE.json

## 2. Legado, contexto e tentativas
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/card-perspectives.test.mjs tools/orbit/feature-goal.test.mjs tools/orbit/cards-json.test.mjs tools/orbit/card-revisions.postgres.test.mjs tools/orbit/card-revision-ui.test.mjs
- Critérios: U10, U11
- Pré-condições:
  - Mesma matriz DEV. Usar os casos U10 e U11 e os artefatos do ensaio em Git local.

Passos:
1. Examinar as diferenças de Base e faceta. Relacionar o snapshot ao hash do contexto e às três validações.
2. Editar o risco técnico após uma execução e conferir o bloqueio de aceite na demanda complexa.

**Esperado:** Conservar os dados da importação e apresentar o histórico por revisão. A versão editada pede revisão de preparo.
**Observado:** Texto e chave desconhecida preservados. A tentativa determinística registrou um arquivo, três validações e o mesmo commit do Git temporário. O recibo se tornou histórico após a edição.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G30_EVIDENCE.json

## 3. Revogação e segregação
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/card-perspectives.test.mjs tools/orbit/feature-goal.test.mjs tools/orbit/cards-json.test.mjs tools/orbit/card-revisions.postgres.test.mjs tools/orbit/card-revision-ui.test.mjs
- Critérios: U14
- Pré-condições:
  - Mesma sessão isolada dos casos U14, histórico e HTTP.

Passos:
1. Observar o acesso antes e depois de negar o Card. Conferir uma referência sem leitura e o estado somente leitura.
2. Mover o registro sintético para outra lista e para outro projeto. Conferir a sessão e o token de formulário.

**Esperado:** Bloquear leitura e alterações fora do escopo e preservar o conteúdo autorizado.
**Observado:** U14 passou. Sessão ausente, token inválido e revogação devolveram 403. Uma versão obsoleta devolveu 409.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G30_EVIDENCE.json

## 4. Percurso visual em DEV
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/card-workspace.mjs
- Critérios: U01, U08, U10, U11, U14
- Pré-condições:
  - Somente em host DEV autorizado para navegação. Usar dependências do Forge e o caminho do PostgreSQL 16 privado da máquina de teste.

Passos:
1. Abrir /workspace no endereço do comando e usar o código temporário. Entrar em Cards, criar título e contexto. Conferir o mesmo identificador em Negócio, Desenvolvimento, Execução e Histórico.
2. Escolher complexidade complexa, salvar os campos requeridos em cada perspectiva, confirmar o aceite e mudar um risco técnico. Conferir a nova revisão e o aceite pendente.
3. Voltar a Cards. Editar o título de um registro inicial e verificar o valor anterior em Histórico. Na jornada padrão aprovar a prévia e executar o primeiro passo. Consultar o Card C, conferir versão, evidência e contexto.
4. Encerrar o ensaio pelo terminal com Ctrl+C.

**Esperado:** Reproduzir o vínculo entre a demanda inicial, as decisões e a tentativa de execução.
**Observado:** Percurso visual dispensado. Leitura HTTP local automatizada passou.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G30_EVIDENCE.json

## 5. Escopo de validação
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G30_RELATORIO.md
- Critérios: U01, U08, U10, U11, U14
- Pré-condições:
  - Dispensa do operador ativa.

Passos:
1. Conferir o escopo DEV e os pontos de integração reservados para as etapas seguintes.

**Esperado:** Identificar medições e vínculos de entrega disponíveis em cada fonte.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G30_EVIDENCE.json

## 6. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G30_RELATORIO.md
- Critérios: U01, U08, U10, U11, U14
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G30_EVIDENCE.json
