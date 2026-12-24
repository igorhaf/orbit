# GOAL 003.33 — [Execução] Regressão integrada, automações e evidências finais

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**
**Justificativa:** Executar matriz/CI e condensar resultados por script é trabalho repetível; Luna High, não revisão semântica extensa.
**Dependências fortes:** nenhuma.
**Dependências de revisão:** B00, P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11, P12, P13, P14, P15, P16, G01, G02, G03, G04, G05, G06, G07, G08, G09, G10, G11, G12, G13, G14, G15, G16, G17, G18, G19, G20, G21, G22, G23, G24, G25, G26, G27, G28, G29, G30, G31, G32.
**Perfil ativo:** agents/automacao.md — instruções do executor, sem spawn.
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.
**Referência econômica:** 0,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6 Luna / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Rodar e registrar a matriz integral T01–T48, U01–U14 e N01–N22 com scripts locais; validar fluxos de feature journey, release, biblioteca de agentes, Forge enxuto e ambientes. Reusar resultados válidos e repetir os afetados; corrigir só falhas mecânicas locais; entregar resumo de riscos referenciado para a revisão Astra.

### Skills locais
- skills/orbita-evidence/SKILL.md
- skills/orbita-feature-journey/SKILL.md
- skills/orbita-git-release/SKILL.md

## Reuso de evidências
Revalidar B01–B03 e R01–R24 além dos T/U/N no estado atual; reusar prova por revisão e entrada/contrato válidos, reexecutar apenas recorte afetado. Ramo assistido parcial e bloqueios externos continuam explícitos. Executar checks integrados de P15 se delta exigir; não misturar runs. Pode relatar parcial com blockers por critério; nunca marcar validado quando falhar.

## Retomada consolidada

Reabrir a regressão pelo inventário de deltas. Conferir npm nativo e ORBIT_TEST_PG16_BIN antes das suítes correspondentes. Executar os runtimes em série. Incluir R10 e R11 e demonstrar a rastreabilidade das conclusões do P06 e do P07. Preservar impedimentos quando uma prova depender de acesso externo.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/G33_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

- Ambiente local sem executável npm; execução via alias pnpm gerou recursão e foi interrompida. Condição de retomada registrada: Executável npm compatível disponível e execução serial por runtime com receipt novo.

- A etapa tooling requer PostgreSQL nativo 16; só PG18 está instalado. Condição de retomada registrada: Disponibilizar binários nativos PostgreSQL 16 via ORBIT_TEST_PG16_BIN.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação e requisitos
## 32. Fechamento do ciclo — invariantes arquiteturais

### 32.1. Registro de conceitos do fechamento do ciclo

As responsabilidades que foram sugeridas para fechar o ciclo deverão ter cobertura explícita no ledger e no Architecture Registry, usando seus nomes e descrições funcionais das seções anteriores. A conferência deve contemplar, sem exigir um novo processo para cada nome:

| Família | Conceitos a rastrear |
|---|---|
| Governança e execução | ADR, EBC, Capability-Based Architecture, PDP, APE, EPR, Execution Checkpoint, EHP, ESM, Idempotent Execution |
| Contexto e história | Knowledge Provenance, Context Authority, Context Invalidation, Knowledge Lifecycle, Context Contract, Global Identity, Context Projection, Schema Registry, Artifact Registry, State Reconciliation, Version Manifest, Outbox Pattern, Drift Detection, Historical Reconstruction |
| Release e recuperação | Immutable Release, Atomic Promotion, Last Known Good, Migration Compatibility, Rollback Strategy, Environment Lock, Control Bootstrap, Deployment Manifest |
| Segurança | RBAC/ABAC/Least Privilege, Tool Sandbox, Scoped Credentials, Human-in-the-Loop, Audit Trail, Prompt Injection Defense, Data Isolation/Lifecycle |
| Economia e aprendizado | Budget Policy, Cost Attribution, Semantic/Deterministic Cache, Selective Escalation, Retry Budget, Context Budget, Incremental Processing, Deterministic Substitution, OCL |

### 32.2. Circuito integrado

A arquitetura de destino não é um conjunto de siglas. Para concluir, provar as conexões abaixo e registrar cada responsabilidade com seu proprietário real:
- **Identificar:** entidades, agente, projeto, repositório, versão, execução e contexto.
- **Preparar:** baseline sincronizada, ambiente isolado, políticas, dependências e estado inicial.
- **Recuperar:** conhecimento autorizado, histórico e referências da versão apropriada.
- **Compilar:** contexto mínimo, determinístico, consistente, compatível e dimensionado.
- **Resolver:** agente/capacidades, fornecedor, modelo, esforço e estratégia conforme política.
- **Executar:** ferramentas locais, inferência necessária, estado, orçamento, tentativas e eventos.
- **Transferir/recuperar:** checkpoints, handoff, falhas, reconciliação de efeitos e rollback.
- **Verificar:** critérios de negócio, testes, evidências e aprovação independente.
- **Versionar:** Git, tags, artefatos, versões de Card/execução, diffs e decisões.
- **Conciliar/promover:** impacto, compatibilidade, composição, gates, versão implantada e saúde.
- **Conhecer:** OKE, autoridade, proveniência, invalidação, índice versionado e documentação viva.
- **Observar:** atlas/monitoramento de entradas/saídas, versão e estado, custo/qualidade/tokens.
- **Aprender:** EPR, política adaptativa, catálogo dinâmico e resultados comprovados.
- **Reutilizar:** próxima execução herda baseline e conhecimento válidos, não histórico bruto ou política desatualizada.

A saída de cada responsabilidade deve alimentar a entrada contratual da próxima quando aplicável. Eliminar lacunas de identidade, autoridade, proveniência, versionamento, validação, autorização e tratamento de falhas. As responsabilidades auxiliares e conceitos acima podem ser agrupados em módulos existentes; não criar serviços independentes para cada nome.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

Executar/registrar os 111 critérios de roadmap/MATRIZ_ACEITE.md (T01–T48, U01–U14, N01–N22, R01–R24, B01–B03); não copiar a matriz para o prompt.

**Roteiro visual/operacional:** Executar fluxo completo Card(s) → Goal contextualizado → branch → execução → validação/GRG → release candidata → OKE/OPA/OAM → próxima baseline; demonstrar biblioteca/tag/auto seleção, designer, UI WCX e validação Forge; registrar evidência visual real.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Critérios de retomada (R)
Ver a matriz; registrar cada ID listado no manifesto, sem repetir evidência atual. Se dependência bloqueada, relatório parcial com critério e causa.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md e G33_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal G33
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
