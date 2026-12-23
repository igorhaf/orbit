# GOAL 003.25 — [Execução] Feature Goal → branch filha → release rastreável

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Governança Git multi-repositório, baseline, release e recuperação são fronteiras de integridade; Sol High.  
**Dependências fortes:** G24, G05, G10, G11, G12.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/infra.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar criação/reuso de branch lógica e candidato versionado, testar fluxo de promoção simulada com gate e sem IA.

### Skills locais
- .agents/skills/orbita-feature-journey/SKILL.md
- .agents/skills/orbita-git-release/SKILL.md

## Implementação e requisitos
## A1/A6 — Branch e release por jornada de feature

Cada Feature Goal executável com mudança de código deverá possuir uma identidade de branch filha de sua baseline DEV (convenção proposta goal/<project-id>/<goal-id>-<slug>, adaptar à existente), vinculada ao projeto e aos Cards agrupados. A branch é da feature/Goal, não de cada Card ou de cada tentativa. Se o Goal afetar múltiplos repositórios, utilizar a mesma identidade lógica em branches/worktrees apenas dos repositórios modificados e um manifesto integrado; não criar branches inúteis em componentes inalterados. Não alterar as branches PROD; preservar worktrees concorrentes, história, atribuição e escopo.

- Ao preparar execução: resolver baseline conciliada, locks, refs e dependências, validar snapshots de contexto e critérios, criar/reusar idempotentemente branch e worktree em DEV. Se branch suja/incompatível, bloquear ou reconciliar sem sobrescrever. Registrar Goal, Cards/versões, execução, origem e commits/artefatos; preservar convenções GVM e trailers. Retomada usa mesma identidade.
- Ao concluir a jornada: validar testes e critérios por Card, delta, contrato, GRG global incremental, manifesto candidato e evidência. Produzir release candidata da branch com tag/artefatos imutáveis e relações Goal → branch → commits → manifesto → release → Cards. Somente promover/publicar após HOMOLOG + IG + CONTROL PROD e autorização específica. Validar o mesmo hash; uma falha não publica release aprovada. Se não houver mudança de código, registrar resultado/versão existente e motivo de no-op, sem forjar tag/commit/release.
- Retenção, recuperação e encerramento da branch: preservar commits e contexto histórico; não apagar branch com dependências/trabalho concorrente. Reabrir demandará nova revisão do Goal/manifesto, com trilha. Rastrear promoção e rollback sem alterar dados operacionais entre ambientes.
- Nos micro-Goals de implementação deste pacote, usar a mesma disciplina de identidade e trabalho isolado quando houver escrita; enquanto GRG/release ainda não estiverem implementados, armazenar referência candidata e evidências sem publicar. Evitar release por tarefa somente diagnóstica.
Entregar integração GVM/SEE/BSM/IG/CONTROL/EVR/Workspace, testes com repos descartáveis e visualização de branch, release e estado de promoção por Goal; zero chamadas de IA para operações rotineiras.

## Como testar (obrigatório antes de retornar ao Principal)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| N15 | Criar branch a partir de um Goal com vários Cards | Uma identidade lógica de branch por Goal, baseline e rastros; reexecutar não duplica. |
| N16 | Goal com dois repos afetados e terceiro inalterado | Branches só nos repos afetados com composição única; preservar concorrência. |
| N17 | Concluir jornada e gerar release candidata | Tag/artefato/manifesto ligados a Goal, branch, Cards e testes; promoção só via gates e hash aprovado. |
| N18 | Falha de gate, hash divergente e Goal sem alteração | Bloquear publicação indevida e não criar release/commit falso; preservar histórico. |

**Roteiro visual/operacional:** Abrir Goal agrupado, iniciar em DEV, ver branch e baseline, completar testes, observar release candidata, tentativa de promover hash alterado bloqueada e eventual aprovação simulada.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V3/G25_RELATORIO.md e G25_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **G26 — GPT-6.2 Sol / Medium / Standard**; arquivo `goals/GOAL_003_26_biblioteca_e_administracao_de_agentes_de_desenvolvimento.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.2 Sol | Esforço: High | Standard.**
