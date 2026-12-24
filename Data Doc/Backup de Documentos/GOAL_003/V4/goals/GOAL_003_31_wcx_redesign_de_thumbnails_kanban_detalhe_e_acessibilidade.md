# GOAL 003.31 — [Execução] WCX: redesign de thumbnails, Kanban, detalhe e acessibilidade

**Modelo de execução: GPT-6.1 Terra (gpt-6.1-terra) | Esforço: High | Standard.**  
**Justificativa:** Terra High para reestruturação visual e testes reais sobre contrato prévio, não para refatoração transversal do backend.  
**Dependências fortes:** G14, G29, G30, G26.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/designer.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 5,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.1 Terra / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Refatorar as telas com divulgação progressiva, mínimo thumbnail, edição e navegação. Usar contratos G30 e UI existente. Verificar rotas e screenshots reais, não duplicar Card. Usar o papel Designer (DSA) e a skill orbita-ux; simular jornada usuário de analista/desenvolvedor. Incorporar visão consolidada de Feature Goal, cards relacionados, seleção por tags e status release sem poluir thumbnails.

### Skills locais
- skills/orbita-ux/SKILL.md
- skills/orbita-agents/SKILL.md

## Ajuste V4 e reuso da retomada
P06: usar decisões sobre grupos/símbolos como restrição de compatibilidade, sem substituir testes visuais WCX.

## Implementação e requisitos
## 37.3–37.4. WCX — interface e experiência de trabalho

Redesenhar thumbnails de Kanban/lista: ID sequencial, título claro, responsável se atribuído, prioridade relevante, bloqueio/execução quando aplicável. Projeto apenas quando a visão mistura projetos. Não repetir status que a coluna já representa. Retirar labels/badges excessivos, hash longo, modelos/fornecedores, telemetria, infraestrutura, campos vazios, informações repetidas e indicadores internos sem utilidade imediata. Manter acesso sob demanda a tudo que for necessário no detalhe/histórico/console/OAM.

Organizar detalhe em visão geral, Negócio, Desenvolvimento, Execução e Histórico (conforme aplicabilidade). Visão geral com resumo útil, situação e próximo passo. Hierarquia clara, criação rápida, edição direta, salvamento consistente, prevenção de perda, feedback objetivo, validação, teclado, acessibilidade, diferentes resoluções, legibilidade. Evitar modais encadeados, formulários longos e cliques desnecessários. Preservar tarefas antigas, versões e relacionamentos. Usar o modelo funcional do G30, não criar cadastros paralelos.

Ações de autoria assistida da G32 devem encaixar na UI de forma contextual. Implementar rotas e componentes reais; placeholders não são conclusão. Verificar visualmente o fluxo inteiro de analista de negócios e desenvolvedor em navegador, com dados de teste, sem inferência automática ao abrir, editar, mover, listar ou salvar.

A biblioteca, seletores e Feature Goal já entregues são fontes de verdade. Aplicar o perfil Designer (DSA) ao refinamento visual sob o modelo deste Goal; manter acesso a detalhes de contexto/branch/release e agentes em telas apropriadas, sem duplicar informação no thumbnail.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| U01 | Criar rapidamente demanda de negócio | Título, contexto e campos pertinentes; sem formulário burocrático. |
| U07 | Editar, salvar, mover, abrir e listar Card | Sem chamadas adicionais de inferência. |
| U08 | Navegar perspectivas do mesmo Card | Mesma identidade e fonte; status distintos, campos contextuais. |
| U09 | Visualizar thumbnail Kanban/lista | ID/título claros, sem excesso de labels, telemetria ou redundância. |
| U10 | Abrir Cards existentes e editar | Histórico/funcionalidades preservados, migração compatível. |
| U13 | Usar teclado, tamanhos de tela e contraste | Interface acessível e legível. |
| N22 | Usar designer e autores no Workspace | Papéis distintos do modelo, sugestões com prévia/aceite e limites; UI acessível, histórico. |

**Roteiro visual/operacional:** Percorrer fluxos de analista/dev, abrir/editar/mover Cards, teclado e responsividade; conferir ausência de labels e telemetria redundantes.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G31_RELATORIO.md e G31_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G31
```
O script valida o checkpoint declarado, gera `G31_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G32 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.1 Terra | Esforço: High | Standard.**
