# G31 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G31_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. U01 U07 U08 U09 U10 · jornada de negócio e técnica
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/card-board.test.mjs tools/orbit/card-perspectives.test.mjs tools/orbit/version-comparison.test.mjs tools/orbit/agent-library.test.mjs tools/orbit/feature-goal.test.mjs
- Critérios: U01, U07, U08, U09, U10
- Pré-condições:
  - Checkout DEV isolado com dependências do Forge e Workspace e PG16 privado. Uma CPU, ensaios HTTP locais autenticados e Git temporário.

Passos:
1. Executar a matriz. Checar as respostas do Kanban e da lista e confrontar visualizações no caso WCX de HTTP.
2. Selecionar a coluna de destino pelo identificador aceito. Confrontar movimento, revisão do Card, versão da demanda e contadores de agentes.
3. Conferir o conflito de edição, o retorno do rascunho escapado e os casos de acesso sem escrita. Relacionar o resumo da entrega com a jornada ativa.

**Esperado:** Criar, editar e mover a mesma demanda com confirmação local. Garantir que o quadro, o refinamento, as tentativas e a entrega reflitam suas fontes de verdade.
**Observado:** 29 testes passaram na matriz. O movimento manteve número, vínculos e demanda v1. A edição seguinte gerou v2. O formulário v1 obsoleto recebeu 409. As quatro perspectivas e o resumo usaram o mesmo ID. Uma condição de revisão afastou o candidato DEV anterior.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G31_EVIDENCE.json

## 2. U09 U10 · identidade e seleção da jornada
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-board.test.mjs tools/orbit/workspace-identity.postgres.test.mjs
- Critérios: U09, U10
- Pré-condições:
  - Mesmo DEV isolado e carregador TypeScript do Workspace.

Passos:
1. Conferir os resultados N10 e T11. Comparar a seleção e a pesquisa depois da aplicação da migração 347.
2. Observar a reserva dos números e a abertura contextual de Cards já presentes.

**Esperado:** Uma referência por identidade, recuperável nas visões de lista e quadro.
**Observado:** As três verificações passaram com a migração efetiva e histórico de identificadores.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G31_EVIDENCE.json

## 3. U13 N22 · teclado, saída do formulário e proposta de design
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/card-board.test.mjs tools/orbit/card-perspectives.test.mjs tools/orbit/version-comparison.test.mjs tools/orbit/agent-library.test.mjs tools/orbit/feature-goal.test.mjs
- Critérios: U13, N22
- Pré-condições:
  - Mesma matriz DEV, biblioteca local, Processador CSS do Workspace e sessões autenticadas. A proposta de design usa papéis locais do catálogo.

Passos:
1. Ler os casos U13 e N22. Conferir a regra de mídia, o foco, os controles nativos e o cálculo de luminância. Acompanhar os eventos de edição e tentativa de saída.
2. Conferir o filtro por tag sem correspondência e a seleção determinística. Examinar o aceite da equipe e o comparativo de design. Tentar guardar a proposta sem confirmar e conferir o retorno após a confirmação.
3. Inspecionar o histórico de autoria, a demanda de origem e a contagem de despachos após a confirmação. Conferir acesso por membro revogado.

**Esperado:** Permitir navegação nativa com feedback, alterações recuperáveis e aceite humano de sugestões. Preservar a demanda e o modelo vinculados.
**Observado:** Foco destacado, reflow em grade e contraste calculado passaram. O aviso de rascunho bloqueou a saída sem aceite. A revisão comparou antes e proposta. O servidor recusou dois aceites implícitos e registrou o explícito. A versão da demanda e os contadores se mantiveram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G31_EVIDENCE.json

## 4. Percurso visual facultativo em DEV
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/card-workspace.mjs
- Critérios: U01, U07, U08, U09, U10, U13, N22
- Pré-condições:
  - Somente em ambiente DEV com autorização para interface e navegador. Configurar o binário PG16 privado local. Usar os dados de demonstração e o código temporário do ensaio.

Passos:
1. Abrir /workspace no endereço exibido e escolher Cards. Percorrer com Tab, ativar Lista e Quadro com Enter. Criar título e contexto. Verificar número e título ao retornar à lista.
2. Abrir o Card. Em Visão geral, editar o contexto, tentar trocar de tela com rascunho, cancelar a saída e salvar. Escolher Mover para e confirmar. Conferir a coluna e a revisão.
3. Abrir Negócio e preencher os critérios da demanda. Abrir Desenvolvimento e conferir os vínculos. Em Histórico examinar as versões e comparar duas revisões.
4. Abrir um Card da seleção inicial, expandir Cards relacionados e entrega. Conferir o principal e abrir a jornada. Em Equipe e revisão de design, abrir a biblioteca, buscar por tags e conferir a proposta. Confirmar a equipe sintética e abrir a prévia do designer. Consultar os campos Antes e Proposta e os limites, conferir o histórico após guardar a decisão.
5. Repetir com teclado a 320 e 1280 px, zoom de 200% e alto contraste. Conferir contorno de foco, acesso à movimentação e retorno, conteúdo longo e leitura de erro. Encerrar a sessão pelo terminal com Ctrl+C.

**Esperado:** Percorrer os fluxos do analista e desenvolvedor com identidade única, ações acessíveis, estados separados e aceite explícito.
**Observado:** Inspeção interativa e capturas dispensadas pelo operador. Sem autorização de navegador neste host. Sem medição visual em pixels.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G31_EVIDENCE.json

## 5. Provas remotas
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G31_RELATORIO.md
- Critérios: U01, U07, U08, U09, U10, U13, N22
- Pré-condições:
  - Dispensa contínua em vigor.

Passos:
1. Ler o ambiente de ensaio e as condições de reaplicação da matriz.

**Esperado:** Registrar a responsabilidade pelo ensaio visual e as fontes locais dos resultados.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G31_EVIDENCE.json

## 6. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G31_RELATORIO.md
- Critérios: U01, U07, U08, U09, U10, U13, N22
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G31_EVIDENCE.json
