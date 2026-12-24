# GOAL 003.26 — [Execução] Biblioteca e administração de agentes de desenvolvimento

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Integração de catálogo, permissões, seleção por tags e UI administrativa é feature de engenharia delimitada; Sol Medium.  
**Dependências fortes:** G17, G20, G23, G24.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar catálogo/admin e seletor de agentes real; conectar ARP e Goal; testar seleção manual/auto determinística e auditoria.

### Skills locais
- skills/orbita-agents/SKILL.md
- skills/orbita-ux/SKILL.md

## Implementação e requisitos
## A2/A3 — Biblioteca de agentes, administração e seleção

Criar/evoluir biblioteca canônica de agentes de desenvolvimento, sem duplicar o Agent Registry/ARP. Separar definição versionada de agente de engenharia, instância operacional, capacidades/skills, política de autorização, modelo/fornecedor, escopo e memória. Catálogo inicial: BAA, TSA, QAA, Designer (DSA), e papéis de implementação/revisão de backend, UI, banco/migração, automação, integração, segurança, release e documentação quando houver necessidade real. Reusar agentes equivalentes existentes; não cadastrar agentes fictícios só para preencher lista. Os perfis em agents/ são referências de responsabilidade, não spawn automático; perfil de execução do Codex não é por si só agente publicado no produto.

Interface de administração: busca, filtros por capacidades/tags, detalhe de descrição, versão, ferramentas/autorização, escopos, entradas/saídas, disponibilidade, estado, histórico, evidências e uso observado. Permitir cadastro/edição/ativação/desativação/versionamento conforme autoridade existente e RBAC; mudanças de definição de engenharia publicadas por fluxo versionado/validado (catálogo canônico inicialmente estático, alterações administrativas não criam identidade a cada execução). Instâncias operacionais seguem PostgreSQL. Não permitir remoção que quebre execução/histórico, escalada de privilégios ou redefinição silenciosa de agente principal por versão. Dados e credenciais protegidos.

No Card/Feature Goal, seleção manual via campo de tags (chips pesquisáveis acessíveis), exibindo nomes e capacidades, principal e colaboradores sem ambiguidade, validar elegibilidade, conflito e escopo. Botão **Auto selecionar agentes**: ARP consulta requisitos/contexto, política do quadro, catálogo, capacidades, restrições, histórico e disponibilidade, dá proposta com ordem e razão, prefere regras determinísticas; sem IA automática se resolver por regra. Usuário confirma/ajusta apenas papéis elegíveis; persistir versões e razão, não trocar modelo por escolher agente. Agentes colaboradores seguem execução linear, políticas de orçamento e EHP. Se nenhuma opção adequada, mostrar lacuna, não criar agente privilegiado por IA.

Designer DSA: audita fluxos, hierarquia, acessibilidade, componentes existentes e regras de visual; propõe design e evidências de teste, sem alterar requisitos de negócio automaticamente. Usar esse papel no Goal de redesign WCX; não gerar chamadas só para abrir tela. Integração completa de BAA/TSA/QAA no Goal de autoria.

Entregar persistência/contratos, administração e campo de tags + auto seleção utilizáveis, testes de permissão/seleção/versionamento e demonstração com Goal de feature. Sem dependência obrigatória de IA para navegar/editar.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| N19 | Administrar biblioteca de agentes com e sem permissão | Campos e versões válidos, bloqueio de acesso, referências preservadas. |
| N20 | Selecionar agentes usando tags/chips | Principal e colaboradores elegíveis, versões/ordem e validações claras. |
| N21 | Auto selecionar em Goal conhecido sem IA | ARP determinístico produz proposta explicada; confirmar/ajustar conforme permissão; sem chamadas extras. |
| N22 | Usar designer e autores no Workspace | Papéis distintos do modelo, sugestões com prévia/aceite e limites; UI acessível, histórico. |

**Roteiro visual/operacional:** Abrir biblioteca, pesquisar tags, visualizar versões, editar com permissão, desativar, selecionar agentes por chips em Card/Goal, executar Auto selecionar e conferir proposta/ordem/razões.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G26_RELATORIO.md e G26_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G26
```
O script valida o checkpoint declarado, gera `G26_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G27 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
