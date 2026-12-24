# GOAL 003.17 — [Execução] Agentes, instâncias, memória e ARP

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Separar instância, definição, memória e ARP requer implementação de domínio e permissões; Sol Medium.  
**Dependências fortes:** G09, G15, G16.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Preservar catálogo estático, instâncias PG, agente principal por versão, sessões e memória escopada; pipeline de seleção e colaboradores sequenciais. Sem criação indiscriminada de novos agentes.

### Skills locais
- skills/orbita-agents/SKILL.md
- skills/orbita-context/SKILL.md

## Implementação e requisitos
## 16. Agent Architecture — agentes como entidades independentes

Separar agente, instância, tarefa, sessão, execução, memória, ferramenta, política, estratégia de resolução e modelo de IA. Um agente descreve papel/capacidades/regras; um modelo fornece inferência. A seleção de modelo não altera a identidade do agente.

### 16.1. Armazenamento e ciclo de vida

- **Agent Definition Registry:** manter inicialmente o catálogo estático de agentes de engenharia, com definições e templates reutilizáveis, versionados quando formalmente publicados, com ID, capacidades, contratos, instruções, restrições, ferramentas autorizadas, requisitos, versões e proveniência. Git para configurações de desenvolvimento/artefatos de conhecimento elegíveis; PostgreSQL para configuração operacional; credenciais fora de ambos os artefatos.
- **Agent Instance Manager:** agentes operacionais criados/configurados na interface do produto ou Workspace, conforme permissões. Instâncias em PostgreSQL com schema estruturado, estado, referências, identidade e escopo. Registrar auditoria e versão de configuração usada por uma execução; não obrigar gestão de releases Git para cada alteração administrativa de agente.
- **Agent Lifecycle Manager:** habilitar, pausar, testar, configurar, revogar capacidades, arquivar ou substituir; manter referências de execuções antigas.
- **Agent Session Manager:** sessões, checkpoints, vínculo a Card/execução, continuidade e isolamento entre projetos/ambientes/usuários.
- **Agent Memory Store:** memória persistente e efêmera em banco, com classificação, retenção, acesso, validade, origem, vínculo à sessão/instância e limpeza. Utilizar JSONB/índice apropriado; pgvector opcional se houver benefício mensurado.
- **Agent Knowledge Bridge:** interface única para recuperar conhecimento aprovado via OKE/UCS; propor novo conhecimento pelo ciclo de validação. Não oferecer escrita irrestrita em Git, memória compartilhada ou banco.
- Registrar decisões, invocações, ferramentas, atualizações de memória, versões e evidências no EVR ou registro de execução existente. Não espalhar arquivos soltos para armazenar estado dos agentes.

Agentes não determinísticos lidam com semântica, planejamento, interpretação e decisões não resolvíveis por automação. A persistência, elegibilidade, controle de acesso, contratos, mutações autorizadas e validações continuam determinísticos.

### 16.2. ARP — Agent Resolution Pipeline

Preservar a sequência canônica de seleção de agentes da plataforma, personalizável pelo quadro. Um Card recebe agente principal imutável por versão e colaboradores elegíveis quando necessário. Uma mudança material de atribuição exige nova revisão explícita; handoff autorizado permite colaboração ou continuidade sem alterar a atribuição principal histórica, sem sobrescrever a configuração histórica. A IA pode sugerir agentes cadastrados; não criar agentes privilegiados arbitrariamente nem modificar seu escopo para contornar políticas.

Considerar capacidade exigida, objetivo, restrições, disponibilidade, histórico validado, ordem configurada e custo. Selecionar agentes pela configuração e por evidência, não pelo nome de um fornecedor. Agentes são executados de forma sequencial por padrão; colaboração paralela somente em atividades independentes com ferramentas, worktrees e orçamento isolados, se autorizada pelos mecanismos existentes. Toda conciliação final continua controlada.

Mudança de agente principal, quando indispensável, deve ser explicitamente registrada como transferência de responsabilidade, com evidência e contrato de handoff. Não trocar agente silenciosamente a cada modelo escolhido.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T20 | Criar/configurar agente, trocar seu modelo e retomar sessão | Definição/instância/memória independentes de fornecedor; auditoria de versão; sem duplicação de agente |
| T21 | Ativar política de ARP do quadro com múltiplos agentes | Ordem, elegibilidade, capacidade e handoff conforme política; sugere somente agentes permitidos; console mostra sequência |

**Roteiro visual/operacional:** Configurar agente operacional em DEV, alterar modelo de execução sem mudar identidade, observar sequência de agentes e handoff.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G17_RELATORIO.md e G17_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G17
```
O script valida o checkpoint declarado, gera `G17_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G18 — GPT-6.2 Sol (gpt-6.2-sol) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
