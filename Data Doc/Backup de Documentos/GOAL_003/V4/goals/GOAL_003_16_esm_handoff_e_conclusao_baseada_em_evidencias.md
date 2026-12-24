# GOAL 003.16 — [Execução] ESM, handoff e conclusão baseada em evidências

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Máquina de estados e transferências são trabalho de engenharia com contratos explícitos; Sol Medium e testes de falha.  
**Dependências fortes:** G06, G09, G13, G15, G07.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar máquina de estados, checkpoints, protocolo EHP e EBC; provar retomada idempotente por fixture, sem repetir efeitos. Integração multifornecedor final no G20.

### Skills locais
- skills/orbita-contracts/SKILL.md
- skills/orbita-evidence/SKILL.md

## Ajuste V4 e reuso da retomada
P03/P08: correlacionar run, operação, tentativa e produto; preservar distinção emissão/entrega/consumo.

## Implementação e requisitos
## 22. ESM — Execution State Machine (máquina de estados da execução)

Reutilizar a máquina de execução existente e formalizar transições, responsabilidades e recuperação. Estados conceituais mínimos: registrado, preparando, contexto resolvido, roteado, enfileirado, executando, aguardando/checkpoint, validando, conciliando, concluído, falhou, cancelado e requer intervenção. Não duplicar estados existentes por diferenças de nomenclatura.

**Execution Checkpoint:** materializar estado autorizado e referências exatas suficientes para retomada, sem reexecutar efeitos já confirmados. Cada transição valida precondições, executa operação idempotente quando possível, registra evento, sequência, tentativa, identidade e evidência. Garantir reentrada após reinício, lock/lease com expiração controlada, cancelamento, retries limitados e visibilidade no console. Não classificar uma execução concluída apenas porque o CLI retornou exit code zero. Não repetir operações externas potencialmente irreversíveis sem confirmação de estado.

### 22.1. EHP — Execution Handoff Protocol (protocolo de transferência de execução)

Possibilitar passagem de trabalho entre modelos, fornecedores, agentes e reinicializações sem depender da sessão privada de um fornecedor. Handoff estruturado, mínimo e versionado:
- objetivo, requisitos e critérios de aceite;
- IDs do Card/execução/tentativa, commit inicial e worktree;
- agente responsável, capacidades e política efetiva;
- estado atual, mudanças realizadas, diff e referências ao estado do código;
- resultados de ferramentas, testes, evidências e decisões com origem;
- contexto e dependências efetivamente validados;
- próximos passos, falhas, pendências, efeitos externos e operações em dúvida;
- orçamento restante, restrições e motivo da transferência.

Não repetir o histórico completo como prompt nem perder instruções essenciais. Recuperar detalhes por referências UCS e ferramentas autorizadas. O agente/modelo receptor verifica estado, precondições e escopo antes de continuar. Handoff não significa permissão automática para transferir dados confidenciais a outro fornecedor.



## 23. EBC — Evidence-Based Completion (conclusão baseada em evidências)

Conservar a arquitetura de execução baseada em evidências já aprovada e expandir a validação aos componentes novos:
- Cada requisito e critério de aceite aponta para contrato, código, teste, diff e resultado verificável.
- Separar evidência de implementação da evidência de funcionamento e compatibilidade.
- Testes locais têm entradas controladas, saídas comparáveis, versão do ambiente e identificação da execução.
- Falhas em testes não são ocultadas. Reparar a causa, revalidar, registrar limitação objetiva quando não puder ser resolvida.
- Verificação independente do agente que propôs a alteração, por testes determinísticos e regras de aprovação; usar revisão semântica adicional apenas quando necessária.
- Mudanças de arquitetura/contrato exigem análise de impacto e compatibilidade com consumidores, dados legados, plugins e produtos.
- Resultado de ferramenta, screenshot, execução real, teste simulado e inferência estática são tipos distintos de evidência.
- Aprovação de release só se refere ao artefato e à composição efetivamente validados. Mudança após aprovação invalida a evidência afetada.
- Confirmar o estado efetivo depois de iniciar, promover ou recuperar uma versão.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T27 | Atingir limite, receber erro transitório e provocar fallback no meio da tarefa | Circuit breaker, retry budget, handoff e retomada sem duplicar efeitos; console mostra motivo e contexto transferido |
| T36 | Executar fluxo integrado do Card à construção, conhecimento, validação, release candidata e próxima baseline | Cada fase gera evidência, diff, versão, histórico e reflexo no atlas/portal/OAM; próxima demanda reutiliza conhecimento |

**Roteiro visual/operacional:** Console mostra estados e retomada; simular interrupção e verificar recibo, evidência e não duplicação de efeitos.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G16_RELATORIO.md e G16_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G16
```
O script valida o checkpoint declarado, gera `G16_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G17 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
