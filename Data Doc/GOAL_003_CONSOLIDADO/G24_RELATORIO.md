# G24 · Jornada de feature com vários Cards em um Goal

Um Goal de feature reúne os Cards selecionados, preserva o principal e vincula as revisões dos critérios ao projeto. A prévia no quadro permite aprovar escopo e alterações antes da execução em série. Os recibos guardam as tentativas, inclusive a falha em B e a retomada até D.

N10 a N14 passaram em DEV com PostgreSQL 16, Git temporário, HTTP autenticado e executor determinístico. Nove testes passaram. A alteração em A preservou a evidência de C e invalidou A, B e D. O quadro isolado reproduziu 42P01 com a projeção de identidade antecipada e recuperou o mesmo Card após 347. A correção do ambiente Workspace instalado permanece pendente.

## Contrato DEV

Os Cards e suas revisões continuam na origem. O agregador usa o escopo, a funcionalidade e o identificador estável do Goal. Um índice único protege o vínculo do Card. O manifesto por versão associa objetivo, principal, critérios, impacto, hashes, grafo e agente. Cada evento guarda a referência anterior. O hash do conteúdo, os controles de acesso e as dependências são conferidos na preparação e imediatamente antes do efeito.

O serviço em `tools/orbit/feature-goal.mjs` oferece prévia, aprovação, execução, histórico e intervenção. O seletor em `tools/orbit/feature-workspace.mjs` usa sessão temporária local, seleção explícita, aceite de escopo e confirmação individual de revisões. A tela abre pelo host de demonstração do Workspace DEV. A API exige um adaptador autorizado por projeto. O host sintético substitui o provedor e os recibos de catálogo, impacto, seleção e conhecimento. Foram reexecutadas as três suítes de Cards JSON, revisões e contexto histórico para os contratos alterados. As demais dependências em G07 e G15 servem somente de referência histórica. A montagem operacional no produto e a validação externa seguem pendentes. Os testes funcionais HTTP exercitam a interface sem inspeção visual pessoal.

Cada etapa usa contexto UCS e CC, snapshot e EVR de Cards JSON, checkpoint de execução e continuidade do agente principal. O revisor é sequencial e as provas exigem implementação, comportamento e compatibilidade para os critérios obrigatórios. Um checkpoint falho conserva a tentativa e impede despachar o dependente. A versão anterior continua consultável após o aceite de outra revisão. G25 é responsável pela branch e pela release.

## Quadro do Workspace

O ensaio executou as consultas reais do plugin contra um banco privado. O esquema 342 com a projeção de identidade ligada gerou 42P01 nas três consultas. Com projeção compatível, o quadro e as duas buscas localizaram o Card pelo título e restringiram o visitante. Após as migrações até 347 a identidade e o projeto receberam códigos, mantendo o UUID. O diagnóstico operacional é separado da aprovação DEV. O banco em uso exige conciliação própria do namespace e da versão. A execução deste roteiro usa somente socket local descartável.

## Recursos

O analisador selecionou dois testes locais para sete arquivos. Execução serial em uma CPU, prioridade reduzida, com duração e resultados no JSON. As provas anteriores permanecem vinculadas pelos hashes de entrada. A homologação pessoal e o acesso externo têm dispensa vigente.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G25 após o fechamento Git.

Base `8cac20e1c064560a4393132a754915dbe71260b6` na branch `feature/G24`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G24_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G24_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G24_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G24_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/feature-board.test.mjs`
- `tools/orbit/feature-goal.mjs`
- `tools/orbit/feature-goal.sql`
- `tools/orbit/feature-goal.test.mjs`
- `tools/orbit/feature-laboratory.mjs`
- `tools/orbit/feature-plan.mjs`
- `tools/orbit/feature-workspace.mjs`
