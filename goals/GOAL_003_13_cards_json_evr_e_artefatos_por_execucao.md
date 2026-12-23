# GOAL 003.13 — [Execução] Cards JSON, EVR e artefatos por execução

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Histórico Git/SQL e EVR exigem integração funcional; Sol Medium com contratos já definidos.  
**Dependências fortes:** G04, G05, G09.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar subplugin contextual de Cards, histórico e execução autorizada, diffs e ligação não circular com commit, integridade e recuperação. Cards Base continua PG; não exportar material privado.

### Skills locais
- skills/orbita-context/SKILL.md
- skills/orbita-contracts/SKILL.md

## Implementação e requisitos
## 9. Cards JSON — subplugin opcional do Cards Base

Preservar a diretriz Everything is a Card no escopo de engenharia do Workspace: Cards representam demandas e vinculam capacidades, skills, knowledge, rules, automações e resultados. Card especializado não transforma todo produto em sistema de Cards. O Cards Base mantém PostgreSQL como persistência operacional padrão, com ou sem versionamento no banco. Cards JSON é um subplugin específico de serialização e histórico contextual/versionado, ativado em escopos de desenvolvimento e demais capacidades explicitamente elegíveis. Workspace necessita dessa capacidade para o histórico de engenharia, independentemente de o produto gerenciado possuir IA interna.

Responsabilidades: serializar estado e revisões de Cards, registrar artefatos de execuções, diffs, relações, evidências, proveniência, contextos efetivamente consultados, commit/tag/release, disponibilizar recuperação histórica e alimentar OKE, UCS e HCE.

Não incorporar a infraestrutura JSON/Git como dependência obrigatória do Core ou do Cards Base. Não fazer tarefas domésticas ou registros de domínio gerarem arquivos em Git por padrão.

### 9.1. Artefatos versionados
Utilizar a área canônica do repositório (ex.: .orbita/, reaproveitando a estrutura efetiva já existente, inclusive .orbit se for a fonte estabelecida; não criar uma segunda área concorrente). Estrutura conceitual:

    .orbita/
      manifest.json
      cards/<id>/
        current.json
        versions/v003.json
        executions/<execution-id>.json
      agents/
      architecture/
      knowledge/
      decisions/
      releases/
      schemas/

Os nomes são exemplos a conciliar com o estado real. Cada artefato possui schema versionado, ID, escopo, referências, integridade, origem, vigência e tipo de evidência. Não copiar toda a árvore a cada commit. Usar o histórico Git, deltas, snapshots seletivos, referências e deduplicação. Registrar o resultado completo permitido, sem falsificar conteúdo não disponibilizado pelo fornecedor.

### 9.2. EVR — Execution Version Registry
Registro canônico das execuções, vinculado ao CVM e ao histórico do agente. Uma versão de Card pode gerar várias execuções, cada uma com tentativas e resultados. Persistir:
- Identidades de projeto, Card, versão, execução e tentativa.
- Baseline, repositório/worktree, estado inicial/final, parâmetros, políticas efetivas, agente principal e colaboradores.
- Provedor, conexão identificada sem segredo, modelo real, nível de esforço e configuração; referência ao catálogo econômico da época.
- Prompt compilado autorizado, mensagens e eventos efetivamente retornados por Codex CLI/Claude Code/SDK/adapters; ferramentas, entradas e saídas autorizadas, resultados, erros, checkpoints e evidências.
- Context Manifest, chunks/referências, hashes, proveniência e políticas, resoluções/decisões, diffs, testes, artefatos de saída, commits e versão implantada quando aplicável.
- Métricas medidas/estimadas/indisponíveis, início/fim e estados.

Registrar execuções sem mudança, falhas, cancelamentos e transferências entre fornecedores. Não assumir acesso ao raciocínio privado do modelo ou dados não expostos oficialmente. O histórico integral permitido pode permanecer no PostgreSQL ou armazenamento protegido, com referência ao artefato versionado. JSON no Git deve ser sanitizado, elegível e autorizado por escopo. Não versionar tokens de sessão, segredos, dados clínicos/financeiros pessoais, conteúdo de usuários ou logs brutos indiscriminadamente. Registrar redacções/lacunas sem divulgar o conteúdo protegido.

### 9.3. Vínculo entre artefatos e commits
O hash final de um commit não pode ser inserido no conteúdo que calcula esse próprio hash. Resolver de forma canônica e reconstruível: exemplo preferencial, gravar IDs de execução, commit de origem e hashes dos artefatos elegíveis; commit/trailers e tags relacionam o commit resultante aos IDs; índice determinístico reconstruído do histórico, podendo usar referências posteriores ou artefato de metadados separado quando justificado. Documentar coexistência de commits de código e metadados se utilizada. Não criar ciclos de commits para atualizar o próprio hash. Referenciar commits completos alcançáveis. O banco pode materializar a relação para busca, sem substituir a autoridade de historicidade Git.

### 9.4. Diff de cada execução
Gerar representações distintas de:
- Código, configuração, contratos, migrations e projeções.
- Estado do Card e sua versão textual/estrutural.
- Cards influenciados, dependências, regras e referências.
- Memória/conhecimento elegível, Architecture Registry, versões e manifests.
- Resultado de testes e execução.

Registrar explicitamente ausência de alterações. DA calcula os diffs; PCE interpreta impactos; DSR concilia; CVM cria versões de Card somente quando necessário; KR concilia conhecimento. Não gerar explosão de diffs recursivos dos próprios artefatos de histórico. Delimitar escopo, base de comparação, arquivos elegíveis e referências. Para execução interrompida preservar as diferenças parciais sem declarar integração.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T12 | Executar múltiplas versões do Card, incluindo execução sem mudança | Registrar snapshots/execuções e diffs, commits e tags conforme política; rastreio histórico sem hash autorreferente |
| T16 | Capturar uma execução CLI/SDK com ferramentas, mensagens e resultado | EVR rastreia conteúdo disponibilizado e autorizado, diffs, teste, commit e contexto; lacunas e redações identificadas |

**Roteiro visual/operacional:** Abrir Card, executar em DEV, consultar snapshots, histórico, evidências, commits e resultado inclusive execução sem mudança.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G13_RELATORIO.md e G13_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G13
```
O script valida o checkpoint declarado, gera `G13_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G14 — GPT-6.1 Terra (gpt-6.1-terra) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
