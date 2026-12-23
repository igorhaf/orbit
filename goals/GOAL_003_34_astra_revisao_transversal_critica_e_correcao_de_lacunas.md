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

## Ajuste V4 e reuso da retomada
Usar riscos R04/R05/R07/R09/R11/R13/R16/R17/R19/R22 e somente deltas críticos; não pagar Astra para repetir a auditoria. Se P03 sem evidência real, não fabricar prova nem acionar fornecedor sem autorização. Corrigir só lacunas verificáveis; registrar parcial se necessário.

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
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G34_RELATORIO.md e G34_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G34
```
O script valida o checkpoint declarado, gera `G34_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G35 — GPT-6 Luna (gpt-6-luna) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.3 Astra | Esforço: Medium | Standard.**
