# GOAL 003.07 — [Execução] Forge/Core: contratos de extensão e gate de valor

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Definir fronteiras e implementar verificações de arquitetura requer entendimento do código; Sol Medium com escopo reduzido.  
**Dependências fortes:** G03, G06.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar gate de localização/valor, regras de dependência e testes, com ADR do estado real. Não refatorar todos os domínios nesta etapa.

### Skills locais
- skills/orbita-forge-boundary/SKILL.md
- skills/orbita-contracts/SKILL.md

## Ajuste V4 e reuso da retomada
P04–P07: reutilizar classificação segura/ambígua e revisão de símbolos no gate; não inferir equivalência por nome/hash.

## Implementação e requisitos
## A7a — Forge enxuto, Core agnóstico e fitness functions

O Forge deverá ser o motor de engenharia mínimo e desacoplado, não um destino para toda regra, prompt, integração de produto ou funcionalidade. O Core guarda somente abstrações gerais estáveis, reutilizáveis, agnósticas de domínio/IA/Forge; não transferir inchaço do Forge para o Core. Dar preferência a contratos de capacidade, adapters, plugins/subplugins, estratégias, ferramentas locais e serviços já existentes. Forge coordena execução, conciliação e validação por interfaces; Workspace é UI/gestão; CONTROL é autoridade operacional; produto mantém regra de domínio. Separar API pública e implementação, dependências, composição e ciclo de vida. Evitar dependências circulares e mudanças de Core por customização de produto.

Antes de adicionar ou alterar trecho/capacidade em Forge ou Core, executar um **gate de valor arquitetural** dentro do pipeline/IG existente (nome conceitual, não serviço novo):
1. Comparar diff e baseline, identificar responsabilidade, dependências, acoplamento, impacto, duplicação, contratos, consumidores e benefício. Verificar se já existe capacidade equivalente.
2. Classificar localização: Core reutilizável e agnóstico; Forge exclusivamente engenharia; extensão/plugin/adaptador/ferramenta especializada; produto; rejeitar/reusar. Nenhuma alteração em Core/Forge só porque foi gerada no ambiente Forge.
3. Verificar substituição de raciocínio não determinístico por código, desempenho/latência, recursos, abstração e reutilização comprováveis, estabilidade de API, cobertura, impacto de release, tamanho/complexidade e segurança. Medir delta por scripts/benchmarks locais quando pertinente; não inventar melhoria ou usar LOC isoladamente como prova.
4. Validar regras de dependência/imports, contratos, testes afetados, limites de recursos, compatibilidade; rejeitar violação ou evidência obrigatória ausente. A semântica excepcional gera proposta com justificativa e aprovação, não inferência em toda promoção.
5. Registrar ADR, decisão/destino, evidência, custo/performance antes/depois quando disponíveis, impactos e risco; atualizar Registry/OKE/GRG. Nenhum agente aprova sozinho suas próprias mudanças privilegiadas.
Entregar fitness checks executáveis/CI e contrato de avaliação de valor, catálogo de fronteiras e testes positivos/negativos. Não exigir arquitetura de microserviços; módulos desacoplados podem permanecer no monorepo.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| N04 | Propor regra específica de produto dentro do Forge/Core | Gate detecta destino inadequado, sugere extensão/produto e bloqueia. |
| N05 | Propor capacidade geral reutilizável ou automação local | Gate aceita justificativa/evidência/testes ou aponta duplicação; nenhuma aprovação privilegiada autônoma. |
| N06 | Introduzir dependência circular ou API incompatível | Fitness check bloqueia e indica impacto/testes. |

**Roteiro visual/operacional:** No Workspace/console/evidência de validação, mostrar destino proposto, benefício/evidência, conflito de fronteira e bloqueio; OAM será ampliado posteriormente.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G07_RELATORIO.md e G07_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G07
```
O script valida o checkpoint declarado, gera `G07_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G08 — GPT-6.2 Sol (gpt-6.2-sol) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
