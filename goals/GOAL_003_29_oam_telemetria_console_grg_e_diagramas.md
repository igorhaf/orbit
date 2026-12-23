# GOAL 003.29 — [Execução] OAM: telemetria, console, GRG e diagramas

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Observabilidade atravessa serviços e eventos; Sol Medium para integração, renderização e testes.  
**Dependências fortes:** G12, G16, G20, G22, G23, G27, G28, G25, G26, G07, G08, P08.  
**Dependências de revisão:** P09, P10, P11, P12, P13, P14.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Integrar eventos reais, visualização em tempo (quando observado), console, todos nós e 15 diagramas; acrescentar GRG com revalidações/reuso, estados e métricas medidas. Fixtures não são estado real. Monitorar N02 (cache/reuso de inventário), GRG, Goal e branch/release, solicitações de contexto, decisões de encaixe Forge/Core, seleção de agentes e uso observado; atualizar os diagramas existentes, sem inventar métricas.

### Skills locais
- .agents/skills/orbita-observability/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md

## Ajuste V3 e reuso da retomada
P08–P14 e P15: reaproveitar correlator, CPU/memória/GPU, retenção e recuperação, gateways, transporte de credenciais e OLX. Ausência de acesso/métrica não é zero nem saúde; mostrar causa, origem e última evidência, sem duplicação. Nenhuma chamada externa real não autorizada.

## Implementação e requisitos
## 28. OAM — Orbita Architecture Monitor (monitoramento arquitetural)

Integrar a arquitetura de monitoramento anteriormente aprovada aos módulos novos. Preservar a AI Observability Layer, transversal e agnóstica a agentes/modelos/provedores, incluindo Tracing, Metrics, Logging, Auditability, AI FinOps, Evaluation e LLMOps (operações de modelos), como responsabilidades integradas às fontes existentes do OAM. O Workspace contém observabilidade aprofundada; ambientes de produto podem expor uma visão de saúde e custo proporcional às suas capacidades e permissões. CONTROL continua sendo supervisão independente de infraestrutura, não a ferramenta de monitoramento de engenharia.

### 28.1. Instrumentação e fluxo de eventos

Eventos estruturados e correlacionados, coletados de operações reais (sem segredos), contendo ID da execução, Card, componente/capacidade, projeto, ambiente, versão, timestamp, evento anterior, duração, estado, referência a entrada/saída, quantidade, resultado e fonte de medição. Reaproveitar o pipeline de observabilidade existente; mecanismo de atualização incremental/stream, com recuperação de perda e atraso.

Mostrar estado, origem, atualização e atraso da telemetria. Não apresentar fixtures, número inventado, ausência de instrumentação ou métrica indisponível como zero ou operação normal. Limitar cardinalidade e retenção sem perder capacidade de rastreio de execução; detalhes grandes ficam em artefatos autorizados.

### 28.2. Monitoramento por nó/camada

Cada nó do atlas operacional com I/O e detalhe pertinente:
| Nó | Sinais esperados |
|---|---|
| CONTROL/ACM | saúde, serviço, conexão, latência, indisponibilidade, erros, limites; sem credenciais |
| BSM/SEE/GVM | baseline, drift, referências, worktree, candidato, tag/release, conciliação, promoção/rollback |
| Cards JSON/EVR | eventos, execuções, snapshots, diffs, artefatos, gravação, falhas e retomada |
| Artifact Registry/Outbox | fila, recibos, pendências, duplicatas prevenidas, lag, reconciliação |
| UCS/Schema Registry | schema/versão, entradas/saídas validadas, rejeições, projeções e compatibilidade |
| PCR/CE/CC/CP/ME/RAG/HCE | referências, recuperação, conflitos, contexto, volume selecionado, versões e invalidações |
| DA/PSR/PCE/DSR/CVM | diff, impacto, dependências, plano, conciliação, mudança de versão |
| ARP/Agent Registry | agentes elegíveis, seleção, capacidade, sequência, sessões e handoffs |
| PDP/DMR | acessibilidade, catálogo, origem/frescor, preço/capacidade alterados, depreciação |
| MPR/APE/TBM | candidatos, decisão, política, esforço, alternativas, custo/quota, orçamentos e escalonamento |
| EPR/OCL | amostras, resultados, qualidade, custo, confiança, aprendizagem e versão da política |
| ESM/EHP | estado, transição, checkpoint, motivo de espera/falha, continuação |
| Validation/Integration Gate | testes, evidência, aprovação, falhas e versão validada |
| OKE/KR/OPA/OKP | fatos/versões, dependências, artefatos, indexação e atualização localizada |

Estender o catálogo para todas as demais camadas do Goal 001 e componentes reais descobertos, não apenas esta tabela.

### 28.3. Interface e console de execução

No Workspace:
- mapa arquitetural dinâmico com drill-down e fluxo de operações real; selecionar execução e destacar nós/arestas percorridos, sequência, duração, entradas/saídas, resultado e status;
- detalhes por camada com contratos, eventos, logs autorizados, versão e referências; link para agente, Card, artefato, teste, commit/tag e documentação;
- histórico de execução e replay visual de eventos registrados (não reexecutar operações);
- indicadores de tokens reais/estimados, custo, quota, latência, cache, contextos, falhas, retries, chamadas determinísticas e não determinísticas, por projeto, ambiente, modelo, agente e Card;
- distinguir economia medida de estimativa. Operação determinística local tem zero tokens de inferência externa apenas quando isso foi efetivamente observado na janela correspondente;
- filtros, timeline, comparação entre versões e execuções; saúde do pipeline, evidências ausentes e alertas;
- aprimorar o console do Workspace: apresentar fase atual, ferramenta, progresso verificável, mensagens e diffs, agente/modelo/fornecedor/esforço efetivos, uso conhecido, contexto recuperado e motivo de escalonamento. Permitir controles existentes de cancelamento/retomada autorizados sem criar processo paralelo;
- preservar componentes visuais, tema, navegação e experiência operacional existentes.

Em produto sem IA, não impor gráficos vazios de IA como requisito funcional. Exibir somente monitoramento pertinente. Em produto com IA, oferecer visão simplificada de operação, capacidades, chamadas determinísticas/não determinísticas, gasto conhecido e status, conforme escopo autorizado.

### 28.4. Diagramas entregáveis

Construir a partir do Architecture Registry, desdobrados e navegáveis, mantendo os diagramas anteriores atualizados:
1. Ecossistema, hierarquia modular, Core/UI/Forge/Workspace/CONTROL/ACM/produtos.
2. Repositórios, branches, worktrees, baseline, DEV/HOMOLOG/PROD e promoção/rollback.
3. Autoevolução de Workspace, Forge, Core e demais componentes.
4. Supervisor, API/UI, saúde, conexões e pontos de controle.
5. Identidades e histórico de Card/execução, Git, tags, artifacts e diffs.
6. PostgreSQL operacional, capacidades opcionais de contexto e projeções UCS.
7. Pipeline PCR/CE/CC/contexto/RAG/HCE e invalidações.
8. Agentes, instâncias, memória, ARP e handoff.
9. Conexões e adapters de IA, PDP e DMR.
10. MPR, APE, TBM, escolha de fornecedor/modelo/esforço e fallback.
11. EPR/OCL, circuito fechado de aprendizado, evidência e reuso.
12. OKE, KR, Atlas e Portal, fontes/derivações e conhecimento versionado.
13. ESM, conciliação determinística, validação, testes e gates.
14. OAM: coleta, correlação, estados, I/O, métricas, console e navegação.
15. Fluxo integrado ponta a ponta, da criação do Card à promoção, conhecimento e próxima execução.

Disponibilizar também representações exportáveis (ex.: Markdown/Mermaid ou formato canônico existente), geradas/validadas localmente. Diagramas devem identificar o estado e evidência de cada elemento, não afirmar implantação quando o elemento estiver apenas especificado.

## Como testar (obrigatório antes de retornar ao Principal)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T31 | Verificar atlas em duas versões/ambientes da mesma composição | Nós com commit/tag/release correto dentro da caixa, status real, drill-down, I/O e comparação histórica |
| T33 | Acompanhar execução pela arquitetura e console | Eventos reais percorrem módulos previstos; entradas/saídas autorizadas, duração, estado, uso e links correlacionados |
| T34 | Simular falha de telemetria ou ausência de medição | UI indica desconhecido/atrasado/não instrumentado, não apresenta zero ou sucesso fictício |
| T48 | Acompanhar GRG no OAM/OPA | Versões e revalidado/reusado, estado e consumo real visíveis; atraso/desconhecido explícitos. |

**Roteiro visual/operacional:** Traçar fluxo real, comparar dev/homol/prod, ver I/O e commit/tag; simular telemetria atrasada e testar evidência de zero inferência em GRG.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V3/G29_RELATORIO.md e G29_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **G30 — GPT-6.2 Sol / Medium / Standard**; arquivo `goals/GOAL_003_30_wcx_card_canonico_auditoria_de_campos_e_perspectivas.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.2 Sol | Esforço: Medium | Standard.**
