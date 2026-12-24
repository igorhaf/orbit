# GOAL 003.08 — [Execução] Refatoração incremental do Forge e isolamento de extensões

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Refatorar fronteiras sem quebrar consumidores e preservar compatibilidade exige Sol High; limitar o delta a duplicações/acoplamentos comprovados.  
**Dependências fortes:** G07, G06, G03.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar pelo menos os deltas necessários identificados no gate, validar consumo/compatibilidade e tornar as regras permanentes.

### Skills locais
- skills/orbita-forge-boundary/SKILL.md
- skills/orbita-contracts/SKILL.md
- skills/orbita-evidence/SKILL.md

## Ajuste V4 e reuso da retomada
P07: preservar consumo de impact, DSR, Validation Engine e Integration Gate no refactor; qualquer mudança relevante invalida evidências afetadas.

## Implementação e requisitos
## A7b — Desacoplamento efetivo, estabilidade e eficiência

Usar inventário REV e gate FIT para refatorar o Forge/Core em pequenos incrementos testáveis. Primeiro mapear capacidades e APIs usadas hoje, contratos de entrada/saída, implantação, dependências, ferramentas e consumidores. Escolher as mudanças de maior benefício demonstrável: remover duplicação por reutilização, externalizar regras de domínio e conectores, substituir inferências rotineiras por automações e evitar dependências rígidas entre runtime de produtos e kernel de engenharia. Aplicar interfaces estáveis, injeção de capacidades, adapters legados e migrações compatíveis.

Manter todas as funcionalidades, inclusive execução e conciliação do Workspace, migração e provisionamento. Não reescrever genericamente o Forge, deslocar tudo para Core ou empilhar abstrações sem benefício. Medir pelo menos um caminho real antes/depois (tempo, chamadas de IA quando observáveis, consumo/complexidade, fan-out de dependências, testes) com condições comparáveis. Testar plugin/adaptador especializado sem alteração no Core/Forge, e melhoria real de infraestrutura por capacidade comum. Se o estado já atende, reusar evidência e fechar com testes do comportamento, sem refatoração artificial.

Integrar gate de valor a DA/PCE/DSR/GRG e pipeline de mudanças futuras; registrar proposta de destino de novo código e causa de bloqueio. Preservar compatibilidade e rollout gradual. O projeto deve poder adicionar um plugin/produto sem obrigar rebuild/refatoração de Core e Forge, salvo dependência/contrato efetivamente alterado (verificar, não prometer isolamento impossível).

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| N07 | Executar operação existente antes/depois de refatorar | Sem regressão; medidas comparáveis e benefício/limitação documentados. |
| N08 | Adicionar extensão especializada | Preservar interfaces Core/Forge e evitar mudança/rebuild não necessário; comprovar isolamento ou explicar dependência real. |
| N09 | Forçar violação de fronteira após refatoração | Gate permanente no pipeline rejeita; recuperação e compatibilidade preservadas. |

**Roteiro visual/operacional:** Executar mesma operação de engenharia antes/depois em ambiente isolado; conferir logs/recibos comparáveis e bloqueio de extensão colocada em camada incorreta.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G08_RELATORIO.md e G08_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G08
```
O script valida o checkpoint declarado, gera `G08_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G09 — GPT-6.2 Sol (gpt-6.2-sol) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
