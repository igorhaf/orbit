# G27 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G27_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Registro e navegação do Atlas
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/project-atlas.test.mjs
- Critérios: T31
- Pré-condições:
  - Na raiz, Node 22, dependências de Forge e Workspace, Chromium local, Git e PostgreSQL 16 de ensaio.

Passos:
1. Executar o comando em DEV. Conferir que os mapas existentes são preservados e consultar um componente com commit, versão e contrato.
2. Comparar antes e depois dos Cards, seguir a execução até a evidência, abrir os arquivos da candidata e conferir a matriz Forge e Core.
3. Comparar ambientes, testar recibos vencidos e acesso revogado. Conferir zoom, recolhimento, filtros e largura móvel.

**Esperado:** Exibir origem e implantação verificáveis, diferenças históricas e escopo autorizado por sessão.
**Observado:** Oito testes passaram. Os 148 elementos, 286 relações e 25 mapas originais permaneceram navegáveis. Quatro Cards foram rastreados e nenhum ambiente recebeu promoção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G27_EVIDENCE.json

## 2. Percurso visual opcional do Atlas
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/atlas-workspace.mjs
- Critérios: T31
- Pré-condições:
  - Na raiz do checkout DEV isolado, disponibilizar PostgreSQL de testes e dependências locais. O código de acesso pertence à sessão temporária.

Passos:
1. Executar o comando, abrir /workspace no endereço de loopback anunciado e entrar com o código efêmero.
2. No quadro de jornadas, clicar em Atlas do projeto. Escolher Jornada e versões e clicar em Aplicar. Usar o zoom e abrir Jornada de funcionalidade.
3. Abrir Goal, Card, execução e EVR, inspecionar entradas e saídas. Recolher e expandir. Abrir evidências e conferir os recibos.
4. Comparar a última composição DEV com a anterior da mesma revisão. Selecionar a tag de ensaio e abrir o componente alterado. Conferir commit completo, arquivos e revisão.
5. Escolher HOMOLOG e PROD. Abrir o mapa de ambientes e conferir os destinos e as versões sem recibo. Encerrar com Ctrl+C.

**Esperado:** Mostrar o hash do componente, origem e diferenças. A implantação continua desconhecida enquanto faltar recibo vigente.
**Observado:** Chromium executou a navegação principal, login, tag, comparação e 360 px. A revisão pessoal está dispensada.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G27_EVIDENCE.json

## 3. Regressão do host e da observação
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-board.test.mjs tools/orbit/agent-library-ui.test.mjs tools/orbit/architecture-observation.test.mjs
- Critérios: T31
- Pré-condições:
  - Dependências do Workspace e PostgreSQL DEV isolado disponíveis.

Passos:
1. Conferir o resultado da biblioteca e das observações. O ensaio do quadro com TypeScript tem comando próprio no passo seguinte.

**Esperado:** Preservar a sessão local e as validações do OAM.
**Observado:** 15 aprovações. A carga do quadro exigiu o carregador de TypeScript registrado em G24.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G27_EVIDENCE.json

## 4. Quadros antes e depois da migração de identificadores
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 --test-reporter=spec tools/orbit/feature-board.test.mjs
- Critérios: T31
- Pré-condições:
  - Checkout DEV, PostgreSQL particular e carregador TSX do Workspace.

Passos:
1. Executar o comando com o carregador e verificar quadro, busca simples e busca avançada antes e depois da migração.

**Esperado:** Conservar os vínculos e o isolamento de visitante.
**Observado:** N10 passou com as migrações 342 e 347. O visitante viu zero Cards.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G27_EVIDENCE.json

## 5. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G27_RELATORIO.md
- Critérios: T31
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G27_EVIDENCE.json
