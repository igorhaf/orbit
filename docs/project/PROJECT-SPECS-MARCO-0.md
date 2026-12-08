# PROJECT_SPECS — inventário inicial do Marco 0

**Data da verificação:** 2026-12-07<br>
**Branch:** `main`<br>
**Commit de referência:** `d009353a8e726e78e679ef5bac212a3c100d14fc`<br>
**Estado:** inventário inicial em andamento; o goal permanece aberto.

Este documento registra evidências observadas no código e nos comandos executados. Planejamento estático não é apresentado como execução funcional, e os itens ainda não auditados permanecem pendentes.

> Este é um snapshot histórico anterior às mudanças de tipos de cartão, console e replay incremental. O estado atualizado e as evidências mais recentes estão em [PROJECT-SPECS-EXECUTION-REPORT.md](PROJECT-SPECS-EXECUTION-REPORT.md).

## Evidências iniciais

| Área | Estado observado | Evidência e limite |
| --- | --- | --- |
| Workspace → Forge | Parcialmente implementado | `CardExecutionService` no Workspace cria `card_runs`, manifesto e despacho autenticado para o Forge; o Forge persiste a execução e logs. O modo de checkout remoto isolado é recusado como indisponível. Fluxo real ainda precisa de demonstração end-to-end. |
| Forge → Core | Gate executado com sucesso | `node tools/orbit/cli.mjs core verify --run` passou: conciliação de plugins em sete runtimes, projeções compartilhadas sem drift, 386 testes unitários (384 aprovados, 2 ignorados) e build/lint da API Adope. Core permanece uma faixa sem runtime/banco. |
| Projeções compartilhadas | Aprovadas após correção desta rodada | A primeira verificação apontou duas divergências intencionais do Adope. As condições de produto foram incorporadas às fontes canônicas de `@orbit/ui-source` e projetadas nos runtimes; versão atualizada para `1.4.99`. `node tools/orbit/cli.mjs shared check` retornou `ok: true`, sem atualizações nem diagnósticos. |
| Typecheck e lint dos runtimes | Passaram nesta rodada | `node tools/orbit/cli.mjs check --milestone --files packages/orbit-ui/src/components/access-management.tsx,packages/orbit-ui/src/components/profile-simulation-context.tsx,workspace/app/apps/web/plugins/environment-management/EnvironmentsPage.tsx --run` terminou com `verificationStatus: passed`: compatibilidade, typechecks web/API e lint nos sete runtimes registrados. |
| Revisão de cartão | Implementada em parte | A migração `157_card_revisions.sql` introduz revisão monotônica no banco e snapshots append-only; execução associa revisão de entrada e de conclusão. Contrato e limites estão em `docs/implementacao-arquitetural/02-VERSIONAMENTO-CARDS.md`. A cobertura visual e a migração do acervo inteiro ainda não foram comprovadas. |
| Console Codex | Incompleto frente ao goal | `Sidebar.tsx` mostra atividade e reconciliação de cartões com balões. A reconciliação chama `POST /codex-ide/reconcile-cards`. As rotas de sessões antigas respondem 410, e não existe checkbox para executar a demanda reconciliada nem saída ao vivo de execução no console. |
| Reconciliação de cartões | Parcialmente implementada | A API busca candidatos por texto e relações, expande cartões apontados pela revisão de risco, grava mudanças com revisão esperada, arquiva em vez de apagar e atribui etiquetas. Não foi encontrada persistência recuperável do conjunto de balões por solicitação/run, nem reconciliação pós-execução abrangente para execuções fora do console. |
| Tipos de cartão | Lacuna confirmada | Existe catálogo extensível em `card_plugin_layouts`; `software-development` é o único tipo padrão registrado pela migração `075_plugin_card_types.sql`. Quando há um único tipo autorizado, a API o atribui automaticamente. Cartões sem tipo não têm uma classificação de negócio persistida; o bloqueio atual só é garantido para o subtipo `Contexto` do layout de desenvolvimento. A migração deve adicionar um tipo de negócio neutro e classificar o acervo com dry-run antes de tornar a execução exclusiva de cartões técnicos. |
| Versionamento Git e diffs | Parcial, ainda sem aceite | Existem superfícies `git-card-panel`, `git-card-workflow` e histórico de revisões. A especificação exige inspeção completa de diff em modal e vínculos verificáveis entre revisão, run, commit, checks e promoção; o fluxo ponta a ponta não foi demonstrado. |
| Operações no Workspace | Inventário inicial, sem aceite funcional | A árvore contém páginas para ambientes, economia de IA e pipeline; a presença de rota/componente não comprova estado real, autorização, ações, métricas ou recuperação. Provisionamento, inventários, Loja, exportação, wiki e spider ainda precisam de auditoria por contrato e fluxo. |
| Legado | Pendente | Nenhuma remoção foi feita nesta etapa. A especificação exige inventário de consumidores e dados antes de apagar artefatos. |
| Testes de cartão e Codex | Passaram com tsconfig do runtime | Os testes de tipos, layouts e Codex IDE passaram: 20 testes, 19 aprovados, 1 ignorado. A primeira chamada manual sem `TSX_TSCONFIG_PATH` falhou ao transformar decorators; repetida com `TSX_TSCONFIG_PATH=apps/api/tsconfig.json`, passou. |

## Checks executados

- `node tools/orbit/cli.mjs core verify --run` — passou em 2026-12-07: Forge, projeções, 386 testes unitários (384 pass, 2 skipped) e build/lint da API Adope; `approvedCoreApiVersion: 1.0.1`.
- `node tools/orbit/cli.mjs shared check` — passou após atualizar a fonte e sincronizar projeções.
- `node tools/orbit/cli.mjs impact --files packages/orbit-ui/src/components/access-management.tsx,packages/orbit-ui/src/components/profile-simulation-context.tsx` — identificou os seis runtimes e os produtos gerados afetados. Typecheck e testes correspondentes ainda precisam ser executados.
- `node tools/orbit/cli.mjs check --milestone --files packages/orbit-ui/src/components/access-management.tsx,packages/orbit-ui/src/components/profile-simulation-context.tsx,workspace/app/apps/web/plugins/environment-management/EnvironmentsPage.tsx --run` — passou em 2026-12-07 após corrigir o narrowing de `pluginCount` em `EnvironmentsPage.tsx`. A primeira tentativa detectou esse erro TS18048 e falhou no typecheck web do Workspace; a tentativa repetida passou em todos os passos listados pelo marco.

## Próximas verificações obrigatórias

1. Executar os checks direcionados da mudança compartilhada e o gate Forge → Core.
2. Fechar contrato, UI e filas de cartão de desenvolvimento versus negócio.
3. Completar o console, incluindo despacho explícito, eventos persistidos/reproduzíveis e balões antes/depois da execução.
4. Auditar o migrador de cartões e gerar dry-run revisável sem modificar o acervo.
5. Auditar versionamento, diff em modal, pipeline, inventário, economia e demais capacidades operacionais por fluxo autenticado.
6. Examinar candidatos a legado com busca de referências, contratos, migrations, dados e dependências; remover apenas o que estiver comprovadamente sem função.
7. Repetir validação funcional nos runtimes afetados e registrar resultados observados por marco.

## Decisão técnica a validar no Marco 1

O catálogo de tipos é atualmente uma contribuição de plugins, mas o tipo de desenvolvimento depende do plugin IA; por isso não serve como tipo universal de negócio. A evolução precisa disponibilizar um tipo de negócio independente de IA, manter `software-development` como único tipo executável e fazer a API de execução validar o tipo persistido, não somente o campo opcional “Contexto”. Antes de bloquear cartões legados, a migração deve separar candidatos comprováveis (por exemplo, configuração técnica e histórico de execução) dos cartões incertos e gerar relatório de prévia, sem inventar classificação.
