# GOAL 003.21 — [Execução] EPR: dados de desempenho e atribuição de custo

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**  
**Justificativa:** Coortes, cálculo, schema e agregação são processamento estruturado, portanto Luna High.  
**Dependências fortes:** G13, G16, G19, G20, P08.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/automacao.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 0,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6 Luna / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar coleta e agregação reproduzíveis por coorte, política, esforço e versão; custos, tokens, quotas e confiança com campos desconhecidos. Preparar estatística para OCL; T29 integral no G22.

### Skills locais
- skills/orbita-routing/SKILL.md
- skills/orbita-evidence/SKILL.md

## Ajuste V4 e reuso da retomada
P08/P09: manter correlação e unidades; ausência de medição nunca é zero; métricas agregadas não são atribuíveis a run individual.

## Implementação e requisitos
## 20. EPR — Execution Performance Registry (registro de desempenho)

Registrar indicadores por execução e coortes comparáveis, usando observações reais:
- tipo, escopo, complexidade, risco, tecnologia e perfil da tarefa;
- agente e definição utilizada;
- fornecedor, modo de conexão, modelo/versão e esforço efetivo ou solicitado;
- versão de contexto, política, ferramentas e validações;
- duração total e por fase, tokens de entrada/saída/cache e fonte da medição;
- Cost Attribution: custo observado/calculado/estimado, quota e modalidade; consumo e atribuição por Card/agente/camada/projeto;
- conclusão, aprovação independente, regressões, retrabalho, tentativas, escalonamentos, recuperação, intervenção e satisfação/aceite humano quando existente;
- motivo de falha, qualidade da evidência e limitações de comparação.

Não avaliar qualidade apenas por verbosity, quantidade de código, autodeclaração do agente ou taxa bruta de conclusão. Separar resultado de engenharia, testes, evidência de negócio e opinião. Não confundir tarefas fáceis com superioridade de modelo. Comparar coortes, controlar diferenças materiais, usar amostra mínima e confiança, suavizar resultados esparsos e distinguir desconhecido de medido. Uso antigo permanece consultável; mudança de modelo/versão/esforço não herda automaticamente métricas como se fosse idêntica.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T29 | Alimentar EPR com resultados comparáveis, falhas e dados escassos | Qualidade/custo vinculados a evidência, confiança e coortes; aprendizado muda parâmetros autorizados sem inferência extra |

**Roteiro visual/operacional:** Conferir métricas reais/fixture marcadas, amostra e fonte; não usar zero para dados ausentes.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G21_RELATORIO.md e G21_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G21
```
O script valida o checkpoint declarado, gera `G21_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G22 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6 Luna | Esforço: High | Standard.**
