# G26 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G26_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Administração do registro de engenharia
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/agent-library.test.mjs
- Critérios: N19, N20
- Pré-condições:
  - Na raiz, Node 22, PostgreSQL 16 via ORBIT_TEST_PG16_BIN, Git e dependências locais dos hosts.

Passos:
1. Executar a suíte e conferir N19. Bloquear cadastro por ACL, ensaiar dois editores da mesma versão e verificar a edição seguinte.
2. Consultar o filtro de tag, o histórico, a evidência de origem e o bloqueio de campo de autorização extra.
3. Desativar o principal em DEV. Verificar que a referência já aceita permanece e que o contexto anterior fica obsoleto.

**Esperado:** Somente a decisão autorizada e atualizada cria uma versão. Preservar o histórico e o vínculo operacional.
**Observado:** Três testes aprovados. Um cadastro concorrente foi aceito, a edição gerou v2 e a pausa v3. Oito instâncias foram preservadas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json

## 2. Proposta ARP, confirmação e continuidade por revisão
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/agent-library.test.mjs
- Critérios: N20, N21, N22
- Pré-condições:
  - Mesmo laboratório. A configuração contém o catálogo .orbit e as decisões do quadro sintético.

Passos:
1. Executar os cenários N20 e N21. Comparar duas prévias e a equipe manual com os revisores em ordem distinta.
2. Remover acesso, capacidade ou disponibilidade. Examinar as lacunas. Confirmar a proposta autorizada e aprovar o agrupamento.
3. Executar a primeira etapa do Goal. Ler o recibo de continuidade e as evidências das revisões. Revogar a decisão e exigir nova revisão antes de trocar o principal.

**Esperado:** Preservar o principal, duas revisões em sequência, orçamento e perfil do modelo. Bloquear evidência inventada.
**Observado:** O desenvolvedor liderou e as duas revisões foram encadeadas. O perfil contract-test permaneceu. Mudança de revisão invalidou a seleção e a decisão posterior apontou para a anterior.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json

## 3. Navegação no Workspace e revisão do designer
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/agent-library-ui.test.mjs
- Critérios: N19, N20, N21, N22
- Pré-condições:
  - Usar Chromium já instalado com Playwright do Workspace e o PostgreSQL descartável. Sem serviços do produto em uso.

Passos:
1. Executar o comando. Observar bloqueio de acesso anônimo, login autenticado, busca de acessibilidade e controles com rótulo.
2. Conferir a proposta automática e a seleção manual com confirmação pelo teclado. Conferir os chips no acesso à jornada e os dois revisores.
3. Visualizar a comparação da revisão de design, aceitar a evidência e comparar o conteúdo e a versão dos Cards. Conferir a largura de 360 px.

**Esperado:** Navegação pelo teclado com principal identificável, proposta reversível e gravação mediante aceite explícito.
**Observado:** Chromium verificou 8 perfis, 1 principal, 2 revisores, aceite, histórico e largura de 360 px. Zero chamadas externas e zero Cards editados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json

## 4. Roteiro visual opcional da biblioteca
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/agent-library-workspace.mjs
- Critérios: N19, N20, N21, N22
- Pré-condições:
  - Raiz do checkout no DEV com banco PostgreSQL de ensaio e Git disponíveis. A sessão é local e descartável.

Passos:
1. Executar o comando e acessar /workspace no endereço fornecido. Usar o código efêmero exibido apenas no terminal.
2. Em /workspace/quadros/jornadas clicar em Agentes de desenvolvimento e buscar acessibilidade. Abrir os detalhes do DSA. Conferir permissões, histórico e escopo.
3. Na biblioteca, abrir Administrar perfil, editar nome e tags com motivo e salvar uma versão. Pausar e reativar um perfil antes da confirmação. Conferir a indisponibilidade na prévia enquanto pausado.
4. Usar Auto selecionar agentes, revisar o principal e a ordem dos colaboradores, ajustar via chips e clicar em Conferir seleção manual. Aceitar a versão e confirmar.
5. Abrir Revisar fluxo com DSA. Conferir a prévia e aceitar a sugestão como evidência. Voltar à jornada e conferir os chips. Fechar a sessão com Ctrl+C.

**Esperado:** Os papéis ficam vinculados por versão. O aceite do DSA conserva os requisitos do Card e grava uma evidência separada.
**Observado:** O percurso principal foi verificado por navegador automatizado. Conferência visual pessoal e leitor de tela ainda dispensados.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json

## 5. Regressão do resolvedor existente
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=spec packages/orbit-core/src/execution/agent-resolution.spec.ts
- Critérios: N20, N21
- Pré-condições:
  - Checkout atual, Node e carregador TSX locais na árvore do Workspace.

Passos:
1. Executar a suíte do Core. Conferir precedência por quadro, histórico, manual, rejeição de falta de acesso e fixação por revisão.
2. Verificar que o executor determinístico não atribui um agente por custo ou chamada automática.

**Esperado:** O catálogo pode restringir elegibilidade e conserva a regra canônica de escolha.
**Observado:** Seis testes passaram no resolvedor do Core.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json

## 6. Regressão das jornadas e continuidade
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-goal.test.mjs tools/orbit/feature-release.test.mjs tools/orbit/agent-continuity.test.mjs
- Critérios: N19, N20, N21
- Pré-condições:
  - Banco PostgreSQL 16 privado, Git descartável e binários já instalados.

Passos:
1. Executar as três suítes em série. Conferir a persistência de identidade e a retomada, as duas prévias e os casos de falha.
2. Verificar o quadro sem a extensão e a projeção de entregas, a autorização e as referências Git.

**Esperado:** Preservar a jornada e a continuidade das instâncias existentes quando o módulo está desabilitado.
**Observado:** 18 testes aprovados nas integrações G17, G24 e G25.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json

## 7. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G26_RELATORIO.md
- Critérios: N19, N20, N21, N22
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json
