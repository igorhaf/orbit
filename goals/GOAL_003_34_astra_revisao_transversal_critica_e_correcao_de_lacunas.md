# GOAL 003.34 — [Execução] Astra: revisão transversal crítica e correção de lacunas

**Modelo de execução: GPT-6.3 Astra (gpt-6.3-astra) | Esforço: Medium | Standard.**
**Justificativa:** Astra é mais indicado a investigação complexa entre serviços; reservar Medium apenas para lacunas críticas e evidência filtrada.
**Dependências fortes:** nenhuma.
**Dependências de revisão:** G33.
**Perfil ativo:** agents/revisao.md — instruções do executor, sem spawn.
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.
**Referência econômica:** 45 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.3 Astra / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Ler somente resumo de riscos do G33 e evidências referenciadas. Verificar fronteiras de autoridade/sigilo, transações, segurança, identidade, promoção e fallback. Corrigir incompatibilidades críticas comprovadas dentro do escopo e revalidar afetados; se não houver pendência crítica, registrar revisão breve, sem refatorar por gosto. Proibido repetir a auditoria inteira ou usar Astra para gerar relatório volumoso. Incluir fronteiras Forge/Core e fitness check, agrupamento/contexto dependente, branch/release multi-repo e seleção de agentes. Revisar só recortes de risco do Goal de regressão.

### Skills locais
- skills/orbita-evidence/SKILL.md
- skills/orbita-forge-boundary/SKILL.md
- skills/orbita-security/SKILL.md

## Reuso de evidências
Usar riscos R04/R05/R07/R09/R11/R13/R16/R17/R19/R22 e somente deltas críticos; não pagar Astra para repetir a auditoria. Se P03 sem evidência real, não fabricar prova nem acionar fornecedor sem autorização. Corrigir só lacunas verificáveis; registrar parcial se necessário.

## Retomada consolidada

Partir dos bloqueios de G34 e da cobertura de G33. Conferir dependências do lock e versões de Node, npm e PostgreSQL no ambiente isolado. Reavaliar o consumo do impact no Gate com a revisão do candidato e registrar as lacunas por critério.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/G34_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

- O npm nativo está ausente e tooling exige PG16. O Forge tem dependências locais alteradas pelo pnpm. Faltam API, lint, build e e2e completos. Condição de retomada registrada: Restabelecer dependências do lock aprovado em DEV isolado, npm nativo e PG16. Validar um runtime por vez.

- Core 393, 407 e 457–460 cobrem identidade e escopo. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial da jornada. Condição de retomada registrada: Exigir testes G06/G24/G30/G32 de duas identidades e revisões concorrentes, sem fechamento indevido.

- Core 506 rejeita ciclo de plugin. Falta provar decisão de destino, impacto nos cinco consumidores e bloqueio contínuo no pipeline. Condição de retomada registrada: Confrontar a mesma revisão nos cinco consumidores de P07 e as negativas de G07/G08.

- G33 tem ok=false. Não há manifesto da jornada com hashes, seleção de repositórios e gate de promoção comprovado. Condição de retomada registrada: Exigir G12/G16/G25 com dois repos alterados e um intacto, rejeição de prova ausente, contador de inferência e versão observada.

- Migrações passaram. Falta comprovar outbox entre SQL, Git e índice, expiração, deduplicação, saturação e falha dupla. Condição de retomada registrada: Usar banco descartável em P10/P11/G09 e comparar efeitos após replay e perda de diário.

- Falta correlacionar o mesmo run autorizado entre Workspace e Forge. Não há prova de seleção, ACL da biblioteca, limite de tentativas ou recusa de transferência. Condição de retomada registrada: Exigir P03 autorizado e fixtures G16/G18/G20/G26 com fornecedor proibido e falha transitória.

- P08 evidencia atribuição em fixture. Mudaram lock e versão do Core. P15 registra 22 passos, cinco seções parciais e OAM sem eventos. Não há nova correlação integral. Condição de retomada registrada: Revalidar sobreposição no mesmo ambiente e comparar o run de P15 com recibos OAM correspondentes.

- P13 e fonte do Core confirmam COMMIT antes do primeiro rename e liberação do lock transacional. A repetição pode duplicar cadernos. Condição de retomada registrada: Exigir plano durável e prova de recuperação após COMMIT sem duplicação, em fixture sintética isolada, com recibos das duas pontas.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação e requisitos
Restrições específicas: confrontar evidências de alto risco já identificadas em G33; usar os requisitos e testes exatos do componente quando necessário. Não ler todos os Goals, nem reexecutar tudo como agente Astra.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T05 | Simular/validar promoção DEV → HOMOLOG → PROD isolado com mudança em componentes compartilhados | Gate exige composição compatível, promoção do artefato validado; versões reais e evidências na UI |
| T15 | Interromper gravação entre PostgreSQL, Git e índice e reexecutar evento | Outbox/reconciliação recupera sem duplicar versões, efeitos ou tags; painel indica pendente/reconciliado |
| T27 | Atingir limite, receber erro transitório e provocar fallback no meio da tarefa | Circuit breaker, retry budget, handoff e retomada sem duplicar efeitos; console mostra motivo e contexto transferido |
| T28 | Proibir fornecedor/conta paga ou transferência de dados | Fallback não contorna política; bloqueio claro, nenhum gasto ou vazamento indevido |
| T35 | Testar acesso cruzado, injeção em Card/JSON, alteração privilegiada, material secreto | Ferramentas, recuperação, projeções, ACLs, Git, logs e dashboards respeitam isolamento; evidência negativa |
| T36 | Executar fluxo integrado do Card à construção, conhecimento, validação, release candidata e próxima baseline | Cada fase gera evidência, diff, versão, histórico e reflexo no atlas/portal/OAM; próxima demanda reutiliza conhecimento |
| T37 | Executar build, typecheck, lint, unitários, integração, e2e e migrations necessárias em ambientes descartáveis | Resultados reais e regressões corrigidas ou bloqueio objetivo; compatibilidade de dados testada |
| T40 | Executar promoção rotineira sem conflito | Gate, validação local, manifesto e promoção simulada ocorrem com zero chamadas adicionais de inferência; comprovar contador/eventos. |
| T44 | Introduzir incompatibilidade ou evidência ausente | Promoção bloqueada com motivo e precondição. |
| U11 | Consultar históricos Cards JSON e versão | Diff, evidências e contexto corretos. |
| U14 | Usuário sem permissão tenta acessar/alterar outra demanda | Isolamento e autorizações respeitados. |
| N04 | Propor regra específica de produto dentro do Forge/Core | Gate detecta destino inadequado, sugere extensão/produto e bloqueia. |
| N06 | Introduzir dependência circular ou API incompatível | Fitness check bloqueia e indica impacto/testes. |
| N09 | Forçar violação de fronteira após refatoração | Gate permanente no pipeline rejeita; recuperação e compatibilidade preservadas. |
| N12 | Simular ciclo, conflito ou concorrência de Cards | Bloquear com motivo; sem sobrescrever revisão ou cruzar escopo. |
| N14 | Executar Feature Goal e falhar critério de um Card | Jornada permanece incompleta, checkpoint/retomada preservam evidência; não fechar todos falsamente. |
| N16 | Goal com dois repos afetados e terceiro inalterado | Branches só nos repos afetados com composição única; preservar concorrência. |
| N17 | Concluir jornada e gerar release candidata | Tag/artefato/manifesto ligados a Goal, branch, Cards e testes; promoção só via gates e hash aprovado. |
| N19 | Administrar biblioteca de agentes com e sem permissão | Campos e versões válidos, bloqueio de acesso, referências preservadas. |
| N21 | Auto selecionar em Goal conhecido sem IA | ARP determinístico produz proposta explicada; confirmar/ajustar conforme permissão; sem chamadas extras. |

**Roteiro visual/operacional:** Demonstrar apenas casos críticos corrigidos com teste reproduzível e evidência visual se houver UI. Preservar decisões estáveis e repassar evidência do delta.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Critérios de retomada (R)
Ver a matriz; registrar cada ID listado no manifesto, sem repetir evidência atual. Se dependência bloqueada, relatório parcial com critério e causa.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md e G34_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal G34
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
