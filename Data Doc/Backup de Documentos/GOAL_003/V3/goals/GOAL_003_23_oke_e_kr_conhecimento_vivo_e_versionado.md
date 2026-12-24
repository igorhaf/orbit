# GOAL 003.23 — [Execução] OKE e KR: conhecimento vivo e versionado

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** OKE/KR conciliam fatos e fontes com autoridade; Sol Medium, reutilizando estruturas e projeções.  
**Dependências fortes:** G13, G15, G16, G21, G22, P01, P02.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Integrar eventos, autoridade, proveniência e reconciliação a conhecimento versionado e índice; atualização localizada; não duplicar conhecimento. T32 UI completa com G28.

### Skills locais
- .agents/skills/orbita-context/SKILL.md
- .agents/skills/orbita-reverse-engineering/SKILL.md

## Ajuste V3 e reuso da retomada
P01/P02/P03/P07: preservar KR, lexical MCP e origem de impact; revisar só revisões afetadas.

## Implementação e requisitos
## 25. OKE — Orbita Knowledge Engine (motor de conhecimento do Órbita)

Subsistema agnóstico de fornecedor, modelo e agente, responsável por gerar, organizar, versionar, recuperar e reutilizar conhecimento estruturado do Órbita e de seus produtos. Não criar um RAG separado e incompatível em cada produto.

Integrar OKE, KR (Knowledge Reconciliation), registro de conhecimento do OKE, UCS, CVM, HCE, recuperação versionada, grafo e Evidence-Based Execution. Receber eventos confiáveis de Cards, execuções, diffs, contratos, testes, decisões, releases, configurações, alterações de agente/modelo e projeções de domínio autorizadas.

Pipeline:
1. Capturar evento com escopo e referências.
2. Resolver alterações, validar schema, origem e classificação.
3. Processar deterministicamente identidade/diff/relações e impacto.
4. Utilizar interpretação semântica apenas quando exigida; gerar proposta com evidência, não verdade automática.
5. Validar e publicar as mudanças de conhecimento autorizadas.
6. Criar revisão/manifesto Git quando pertinente, registrar origem e atualizar índices derivados.
7. Atualizar artefatos/contextos dependentes, atlas e documentação viva somente onde houve impacto real.
8. Reutilizar conhecimento aprovado para execução e planejamento futuros.

Separar conhecimento da plataforma, compartilhado por contrato, de conhecimento privado de produto/projeto. O código/contrato versionado é autoridade para seu escopo; fatos operacionais podem ter autoridade no banco. Construir visões atuais e históricas, com detecção de conteúdo obsoleto. Permitir exportação compacta de conhecimento por recorte para sincronização com ChatGPT e outros consumidores autorizados.

## Como testar (obrigatório antes de retornar ao Principal)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T32 | Modificar um contrato/regra e executar um Card que o afeta | OKE/OKP atualizam somente conhecimento/páginas dependentes, links para evidências e histórico; anotação humana preservada |

**Roteiro visual/operacional:** Executar Card de alteração controlada, verificar fato/revisão, referência causal e invalidação; consulta offline/determinística.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V3/G23_RELATORIO.md e G23_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **G24 — GPT-6.2 Sol / High / Standard**; arquivo `goals/GOAL_003_24_jornada_de_feature_multiplos_cards_em_um_goal_contextualizado.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.2 Sol | Esforço: Medium | Standard.**
