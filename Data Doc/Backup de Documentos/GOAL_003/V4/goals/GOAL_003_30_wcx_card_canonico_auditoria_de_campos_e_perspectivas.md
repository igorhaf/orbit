# GOAL 003.30 — [Execução] WCX: Card canônico, auditoria de campos e perspectivas

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Modelo de dados e migração das perspectivas requerem entendimento funcional e técnico; Sol Medium.  
**Dependências fortes:** G04, G13, G15, G17, G23, G29, G24, G26.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Reconciliar campos, contratos e tipos do Card, separar perspectivas e estados; migrar dados preservando histórico e plugin Base. Definir estrutura e contratos de UX sem criar entidades duplicadas.

### Skills locais
- skills/orbita-ux/SKILL.md
- skills/orbita-feature-journey/SKILL.md

## Ajuste V4 e reuso da retomada
P06: revisões de identidade visual são análise de relocação, não redesign. G30/G31 continuam sendo evolução WCX, preservando contratos.

## Implementação e requisitos
## 37. Workspace Card Experience — WCX (reestruturação funcional e visual)

### 37.1. Auditoria funcional
Avaliar todos os campos, labels, abas, botões, ações, estados, relacionamentos e informações atuais. Classificar cada elemento: essencial ao negócio/desenvolvimento/execução; rastreabilidade técnica; derivado automaticamente; redundante, inadequado ou obsoleto. Corrigir campos conceitualmente incorretos, remover redundâncias visuais, reorganizar informações, preservar dados e histórico. Não excluir dados sem verificar consumidores e migração.

### 37.2. Card canônico com perspectivas
Manter uma identidade, história e fonte operacional de verdade. Não duplicar entidades/documentos concorrentes. Perspectivas do mesmo Card:
- Negócio: título, contexto/problema, objetivo, comportamento esperado, regras, critérios de aceite, escopo/restrições, dependências funcionais, referências/anexos.
- Desenvolvimento: especificação técnica, componentes/arquivos afetados, dependências, contratos/interfaces, estratégia, tarefas técnicas, testes, riscos/restrições arquiteturais, diffs.
- Execução: agente/colaboradores, política efetiva, fornecedor/modelo/esforço, estado/progresso, console, checkpoints, validações/resultados, consumo/custo/métricas observadas.
- Histórico/auditoria: versões, diffs, execuções/tentativas, commits/tags/releases, evidências, decisões, conhecimento e contexto utilizado.
Reutilizar campos/contratos corretos; campos variáveis por tipo/complexidade, não impor especificação extensa a tarefa simples. Campos técnicos derivados são lidos de sua autoridade, não preenchidos manualmente em duplicidade.

### 37.7. Ciclo de refinamento
Registro inicial → refinamento negócio → especificação técnica → verificação de aceite → preparação → execução/validação → conclusão/conhecimento. Fluxo flexível: preenchimento manual, assistido ou reaproveitado; não burocratizar tarefas simples; validar prontidão conforme natureza, complexidade e política do quadro. Separar estágio de refinamento, status Kanban e estado de execução.
Preservar Cards Base e seus consumidores. Especialização de autoria/engenharia pertence ao Workspace, não a todos os produtos.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| U01 | Criar rapidamente demanda de negócio | Título, contexto e campos pertinentes; sem formulário burocrático. |
| U08 | Navegar perspectivas do mesmo Card | Mesma identidade e fonte; status distintos, campos contextuais. |
| U10 | Abrir Cards existentes e editar | Histórico/funcionalidades preservados, migração compatível. |
| U11 | Consultar históricos Cards JSON e versão | Diff, evidências e contexto corretos. |
| U14 | Usuário sem permissão tenta acessar/alterar outra demanda | Isolamento e autorizações respeitados. |

**Roteiro visual/operacional:** Criar/editar Card simples e complexo, observar campos essenciais e status corretos; testar leitura de históricos legados.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G30_RELATORIO.md e G30_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G30
```
O script valida o checkpoint declarado, gera `G30_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G31 — GPT-6.1 Terra (gpt-6.1-terra) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
