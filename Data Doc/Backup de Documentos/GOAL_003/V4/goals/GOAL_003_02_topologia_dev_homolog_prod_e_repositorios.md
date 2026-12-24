# GOAL 003.02 — [Execução] Topologia DEV/HOMOLOG/PROD e repositórios

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Fronteira entre monorepo, repos externos, branches e runtimes exige engenharia multietapas, sem necessidade inicial de Astra.  
**Dependências fortes:** G01.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Consolidar monorepo e repos externos, branches/worktrees, isolamento e identidade dos alvos. Preparar migração local segura, não publicar/alterar produção sem autorização; mapear compatibilidade de gerações.

### Skills locais
- skills/orbita-git-release/SKILL.md
- skills/orbita-baseline/SKILL.md

## Implementação e requisitos
## 1. Self-Hosting Development Architecture — arquitetura de desenvolvimento autohospedada

O Órbita deverá poder desenvolver o próprio Órbita, utilizando uma geração estável para construir e validar a próxima.

Analogia de responsabilidades (não é uma hierarquia literal de dependências):
- CONTROL: a BIOS visual e o supervisor independente.
- Forge: o kernel de engenharia, executor, conciliador e validador.
- Core: fundação White Label, bibliotecas e contratos genéricos.
- Orbit UI: infraestrutura visual compartilhada.
- Workspace: a IDE e interface de gestão, orquestração, desenvolvimento e observabilidade.
- Plugins e subplugins: capacidades extensíveis.
- Produtos: aplicações que consomem capacidades opcionais do ecossistema.
- ACM: camada independente de conectividade com fornecedores de IA.

O Core permanece agnóstico de produtos, Cards, IA, contextualização, ACM, OKE e monitoramento especializado obrigatórios. Não transformar a fonte do Core em runtime de produção. Core DEV/HOMOLOG representam fontes candidatas e faixas de validação, não três serviços permanentes. Forge executa operações de engenharia; Workspace coordena e apresenta. CONTROL administra operacionalmente; não decide arquitetura nem executa raciocínio de desenvolvimento.

## 2. Repositórios, branches e ambientes

Consolidar o seguinte modelo de referência; auditar a situação local antes de migrar:
| Repositório | Componente | DEV | HOMOLOG | PROD |
|---|---|---|---|---|
| orbit (monorepo) | Workspace | workspace-dev | workspace-homolog | workspace |
| orbit (monorepo) | Forge | forge-dev | forge-homolog | forge |
| orbit (monorepo) | Core | core-dev | core-homolog | core |
| orbit-control (independente) | CONTROL | control-dev | control-homolog | control |
| rumo (externo) | Rumo | rumo-dev | rumo-homolog | rumo |
| gastro-oceanica (externo) | Gastro Oceânica | gastro-oceanica-dev | gastro-oceanica-homolog | gastro-oceanica |

Padronizar sufixo -homolog. Não criar branches permanentes de Card por padrão. Utilizar worktrees isoladas, referências temporárias ou branches transitórias apenas quando necessárias à execução segura. Preservar commits e artefatos, não o acúmulo de branches descartáveis.

O repositório orbit-control é independente do monorepo e registrado como componente nativo gerenciado pelo Órbita, não como produto comercial. O ACM possui ciclo de vida e contratos independentes, administrados por CONTROL; não precisa ser outro ambiente White Label completo. Registrar sua fonte e modelo de versionamento no catálogo. Definir sua localização física de modo a manter independência operacional e reutilizar código existente, sem criar repositório adicional por hábito.

Rumo e Gastro Oceânica deverão ser configurados e desenvolvidos em repositórios externos próprios. Se atualmente estiverem no monorepo, realizar extração/migração compatível, preservando histórico, autoria, referências, código, dados, configurações e integrações. Não remover as origens até verificar a migração, a rastreabilidade e o funcionamento. Se remotes ou credenciais necessárias não estiverem disponíveis, preservar uma preparação local testável, sem inventar acesso; registrar o passo remoto como bloqueado. Não sobrescrever repositórios externos existentes ou publicar conteúdo sensível.

O Workspace/Forge continuarão gerenciando esses produtos, relacionando-os ao Product Registry, projetos, quadros, capacidades e versões do Core/UI/plugins utilizadas. Reutilizar o provisionador, Core Scaffold, contratos de descobrimento, projeções físicas e automações de integridade existentes.

Cada ambiente possui identidade, repositório, branch, worktree/directório, baseline, commit desejado, commit montado, commit efetivamente implantado, artefato, versão, tag, configuração, portas, dados e permissões próprias quando aplicáveis. O estado Git não equivale automaticamente ao estado implantado.

Não iniciar todos os ambientes simultaneamente por padrão. PROD permanece operacional; DEV funciona quando necessário; HOMOLOG é inicializado sob demanda. Respeitar recursos locais. Isolar PostgreSQL, credenciais, dados, processos, portas e ferramentas. Utilizar dados sintéticos ou sanitizados para testes. Core é fonte versionada e ambiente de validação, jamais banco compartilhado entre produtos.

**Precedência das notas finais:** branches de ambiente permanecem; para feature, adotar branch filha por Feature Goal (agrupa Cards), não branch por Card nem branch permanente fragmentada. A implementação completa ocorrerá no Goal de branch/release; preparar contratos e identificação sem inventar release.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T10 | Registrar Rumo e Gastro Oceânica como projetos/repositórios externos | Branches, versões e escopos distintos, compatibilidade dos plugins; migração local validada ou remoto bloqueado comprovado |

**Roteiro visual/operacional:** Na gestão de ambientes, verificar repos, branches, commits, estados e link de cada alvo; testar separação de portas/bancos/processos.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G02_RELATORIO.md e G02_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G02
```
O script valida o checkpoint declarado, gera `G02_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G03 — GPT-6 Luna (gpt-6-luna) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
