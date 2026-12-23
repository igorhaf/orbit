# GOAL 003.06 — [Execução] Contratos compartilhados, conciliação e segurança base

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Contratos entre módulos existentes e segurança precisam de entendimento de código, sem gastar Max em inspeção repetitiva.  
**Dependências fortes:** G01, G02, G04, G03.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Mapear e completar os contratos determinísticos PCR/CE/ME/CC/CP/PSR/PCE/DSR/CVM/DA/CB/LTE/IG, registries e segurança. Entregar delta e contratos de integração, não reimplementar engines que já funcionam. Cobrir testes de autorização desde cedo.

### Skills locais
- skills/orbita-contracts/SKILL.md
- skills/orbita-forge-boundary/SKILL.md
- skills/orbita-security/SKILL.md

## Ajuste V4 e reuso da retomada
P02, P07 e P13: preservar contrato MCP, consumidores de impact/DSR e transporte administrativo. Não criar outra ponte ou autorização concorrente.

## Implementação e requisitos
### 22.2. Contratos determinísticos de execução e conciliação

Preservar a governança dos plugins e os contratos de instalação, ativação, compatibilidade de versões, dependências e atualização/desativação. Aprimorar o Core e Forge com separação das responsabilidades abaixo, conforme nomenclatura efetivamente adotada no Goal 001:
- PCR (Project Context Registry): centralização das referências de contexto do projeto, escopo, regras, dependências e fontes de conhecimento.
- CE (Context Engine): administra o contexto durante a execução, resolve estado atual e atualizações autorizadas; integra CC, CP, ME e recuperação versionada. A checagem de consistência global é responsabilidade do PCE.
- CC (Context Compiler): compilação seletiva de contexto, com manifesto, referências e orçamento.
- CP (Context Compactor): compacta contexto para o destino, com regras determinísticas, deduplicação e preservação de requisitos obrigatórios.
- ME (Memory Engine): memória operacional/sessões, isolamento, validade e acesso; integra Agent Memory Store sem duplicá-lo.
- Versioned RAG (Retrieval-Augmented Generation versionado) e GraphRAG: recuperação de conhecimento na versão/escopo correto por índices e relações; consumir OKE e UCS.
- CB (Codex Bridge): ponte bidirecional Órbita–Codex (comandos, contexto, eventos, resultado e continuidade); preservar o bridge existente e evoluir seus adapters através do ACM para equivalentes autorizados, sem perder a integração Codex.
- LTE (Local Tool Executor): executa ferramentas locais determinísticas sob permissões, sandbox, contrato e rastreabilidade; integra broker, adapters de ferramentas e MCP (Model Context Protocol) quando já aprovado.
- Project Registry: catálogo de projetos e repositórios, escopos, ambientes, capacidades e relações.
- Context Builder: compõe contexto de projeto/tarefa a partir do PCR e demais fontes antes de CC/CP; reutilizar pipeline existente.
- Capability-Based Architecture: compor execução por capacidades e contratos, não por dependência direta de fornecedor; cada capability/skill possui identidade, versão, requisitos, ações e permissões.
- MDD (Model-Driven Development) e Harness Engineering: usar modelos/contratos/manifests e infraestrutura de testes, ferramentas e evidências para orientar e verificar a geração e conciliação de código; não criar um framework redundante.
- DA (Diff Analyzer): análise de diferenças e fatos alterados na execução.
- PSR (Project State Registry): registro do estado atual/desejado do projeto, versões, componentes, dependências e fontes. PCE (Project Consistency Engine): verifica coerência do projeto, contratos e dependências, prepara análise de impacto e indica conflitos para conciliação.
- DSR (Desired State Reconciler): reconcilia estado atual e desejado conforme regras válidas, gera ações e recibos verificáveis.
- CVM (Card Version Manager): gestão de identidade, versões e histórico do Card, integrando EVR/GVM e referências de contexto, sem confundir Card e execução.
- Capability Registry: declara ferramentas/ações disponíveis, contratos de entrada/saída, efeito esperado e autorização.
- Policy Engine: regras verificáveis e ordenação das decisões, distinto do raciocínio do modelo.
- Execution Orchestrator: coordena etapas, agentes, recursos, checkpoints e fluxo de trabalho.
- Validation Engine: executa validações e testes rastreáveis.
- IG (Integration Gate): decide se o conjunto pode ser integrado/promovido de acordo com evidências e política.

Não alterar o significado de siglas históricas nem recriar componentes existentes. Usar o catálogo e código locais para identificar o nome expandido canônico de cada sigla e registrar aliases; quando diferentes funções já estiverem cobertas por uma única implementação, preservar essa coesão. As definições funcionais neste Goal estabelecem interfaces e objetivos da integração, não são prova de que tais componentes já existam.

O Core deve disponibilizar primitivas genéricas e testáveis de contratos, consistência, manifests, validação, identidade, eventos, serviços e automação quando forem realmente agnósticas. Implementações especializadas de IA, Cards, contexto e gestão de código permanecem em suas camadas ou plugins apropriados. Forge deve consumir essas primitivas para melhorar conciliação de código, detectar mudanças incompatíveis, selecionar testes afetados e construir/validar projeções. Workspace oferece console e acesso às evidências dessas atividades.

## 24. Segurança, isolamento e governança

Todas as responsabilidades novas utilizam RBAC (Role-Based Access Control), ABAC (Attribute-Based Access Control) conforme necessário, menor privilégio (Least Privilege), Tool Sandbox, Scoped Credentials, Human-in-the-Loop, Audit Trail, Prompt Injection Defense, Data Isolation/Lifecycle e política de ferramentas existente. Implementar o que estiver faltando sem duplicar o sistema de identidade.

- CONTROL: operações administrativas específicas, sem shell arbitrário exposto; API/UI protegidas; logs e bootstrap com acesso limitado; dev/homolog sem autoridade sobre produção.
- Forge: worktrees, processos, configurações, ferramentas e credenciais confinados ao alvo; validar caminhos, argumentos e escopos; operações Git e de banco sob precondições.
- ACM: segredos separados, adapters sob política; saída de dados limitada por conta/fornecedor/modalidade e finalidade.
- Cards/OKE/UCS: campos privados não se propagam automaticamente; isolamento de acesso antes da recuperação; redigir dados de tool output, logs e prompts. Prevenir indexação cruzada e diffs que exponham segredos.
- Tratar prompts, textos de Card, arquivos, JSONs, respostas de ferramentas e conteúdo de terceiros como dados não confiáveis; conteúdo recuperado não pode conceder privilégios, alterar política ou instruir execução fora do escopo.
- Agentes não podem aprovar as próprias mudanças privilegiadas ou ampliar ferramentas/acesso por iniciativa própria.
- Ações destrutivas, publicação/implantação real, mudanças de política e acesso externo pago/sensível devem passar pelos gates e autorizações aplicáveis.
- Backup, recuperação, retenção e limpeza controlada dos dados; respeitar políticas de privacidade e proteção de dados. Para dados sujeitos a remoção, preferir armazenamento protegido revogável em vez de inserir em histórico Git imutável.
- Usar identificadores de correlação sem material secreto. Aplicar análise de segurança, teste de autorização negativa e verificação de vazamentos antes de concluir.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T35 | Testar acesso cruzado, injeção em Card/JSON, alteração privilegiada, material secreto | Ferramentas, recuperação, projeções, ACLs, Git, logs e dashboards respeitam isolamento; evidência negativa |

**Roteiro visual/operacional:** Verificar catálogo de capacidades, permissões e ações existentes no Workspace/Forge; tentar operação de escopo indevido em DEV e conferir bloqueio.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G06_RELATORIO.md e G06_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G06
```
O script valida o checkpoint declarado, gera `G06_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G07 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
