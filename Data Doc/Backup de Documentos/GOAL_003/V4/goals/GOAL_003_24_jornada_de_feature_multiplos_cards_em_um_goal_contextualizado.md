# GOAL 003.24 — [Execução] Jornada de feature: múltiplos Cards em um Goal contextualizado

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Agrupamento, grafo de impacto, concorrência e versionamento de contexto exigem engenharia de domínio e testes; Sol High.  
**Dependências fortes:** G13, G15, G16, G17, G23, G07.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Criar/reusar agregador de Feature Goals, preparar contexto dependente antes da execução, teste de agrupamento e execução em fixture/DEV.

### Skills locais
- skills/orbita-feature-journey/SKILL.md
- skills/orbita-context/SKILL.md

## Implementação e requisitos
## A1/A4/A6 — Feature Goal como unidade de jornada e execução

Minimizar o número de Cards sem perder requisitos, decisões ou critérios de aceite. Vários Cards relacionados à mesma feature/jornada podem compor **um único Feature Goal** contextualizado. Um Card não deve virar automaticamente um Goal solto. Um Goal de feature é diferente do programa principal de implementação GOAL 003 e seus arquivos de trabalho: na plataforma, ele é unidade de demanda executável que agrupa Cards; no pacote, cada micro-Goal é uma entrega técnica independente.

- Reusar o modelo canônico de Card/Project/Goal e registros existentes. Definir identidade estável do Goal, projeto, título/objetivo, feature/jornada, Card principal, conjunto de IDs e revisões de Cards, relações/dependências, critérios de aceite por origem, escopo de repositório/componente, estado de refinamento/execução, políticas, agentes, snapshot UCS/Context Manifest, checkpoint, branch/release e evidências. Uma única autoridade operacional; não duplicar texto nem entidade.
- Criar jornada a partir de Cards selecionados pelo usuário e/ou sugestão determinística de agrupamento por feature, regras e dependências. Verificar permissões, pertencimento, concorrência e duplicatas. Não juntar demandas incompatíveis nem criar Cards artificiais para cada passo. Mostrar prévia e pedir aprovação de agrupamento/escopo; manter IDs/histórico.
- Antes de toda execução de Card, verificar grafo de dependências diretas/transitivas, tanto pré-requisitos quanto Cards que dependem dele. Solicitar/reconciliar atualização dos contextos afetados antes de montar/atualizar o Feature Goal. Gerar solicitações versionadas de revisão de contexto com Card/versão, motivo/diff e evidência; permitir atualização determinística de referências derivadas e prévia de alterações semânticas, com aprovação quando necessária. Se o impacto é nulo, registrar verificação e reutilizar provas. Não sobrescrever conteúdo humano/aprovado, não propagar todo texto nem cruzar escopos.
- Resolver ciclos, conflitos, pré-requisitos ausentes, tarefas concorrentes e dependências não autorizadas; bloquear com causa ou pedir intervenção, não executar com contexto obsoleto. Cards inalterados mantêm suas revisões.
- Consolidar o Goal em contexto UCS mínimo, critérios de aceite sem perder origem, manifesto de versões/hash e plano/etapas ordenadas. Usar DA/PSR/PCE/DSR/OKE/ARP/CC/CP; script para construção de grafo, dedup, seleção e invalidação. IA apenas para interpretação de escopo/decisões que não possam ser resolvidas por regra.
- Executar Goal com checkpoints ESM/EHP, EVR, agente principal e colaboradores sequenciais. Registrar progresso de cada Card e critérios; concluir a jornada somente com critérios obrigatórios e evidências, não por contagem de Cards. Uma revisão posterior não reescreve o Goal histórico.
Entregar serviço/contratos, persistência, fluxo básico de gestão e execução, API/UI real com seleção de Cards, impacto/revisões e Goal consolidado; conectar a branch/release no próximo Goal.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| N10 | Agrupar Cards relacionados em uma feature | Um Goal, identidade e origem dos critérios preservadas; sem Cards artificiais. |
| N11 | Alterar Card A com dependente B e pré-requisito C | Solicitar/reconciliar contexto afetado antes de execução; marcar B obsoleto, preservar C se compatível, registrar fontes. |
| N12 | Simular ciclo, conflito ou concorrência de Cards | Bloquear com motivo; sem sobrescrever revisão ou cruzar escopo. |
| N13 | Gerar novamente Goal sem mudanças | Contexto mínimo idempotente, reuso de evidências, nenhuma duplicação de Card/Goal. |
| N14 | Executar Feature Goal e falhar critério de um Card | Jornada permanece incompleta, checkpoint/retomada preservam evidência; não fechar todos falsamente. |

**Roteiro visual/operacional:** Selecionar Cards de uma mesma feature no quadro, abrir prévia do Goal com grafo e critérios por Card, alterar dependência e observar solicitação de contexto, bloqueio ou reutilização; executar em DEV.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G24_RELATORIO.md e G24_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G24
```
O script valida o checkpoint declarado, gera `G24_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G25 — GPT-6.2 Sol (gpt-6.2-sol) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
