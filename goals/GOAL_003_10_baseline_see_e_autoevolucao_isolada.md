# GOAL 003.10 — [Execução] Baseline, SEE e autoevolução isolada

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Autoevolução e sincronização de gerações exigem precondições, recuperação e compatibilidade; Sol High.  
**Dependências fortes:** G02, G05, G06, G08.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/infra.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar sincronização de baselines, preparação/dev, construção, promoção candidata e recuperação. Até G12, não habilitar promoção sem gate global; use simulação/fixtures isoladas para validação de contratos.

### Skills locais
- skills/orbita-git-release/SKILL.md
- skills/orbita-baseline/SKILL.md

## Implementação e requisitos
## 3. BSM — Baseline Synchronization Manager

Gerenciador determinístico de sincronização de baselines. Entrada: registro de ambientes, commits/refs, manifests de releases, dependências e estado local. Saída: plano de sincronização, baseline resolvida, diagnósticos e recibo verificável.

- Identificar a última baseline global comprovadamente conciliada de produção, com releases e escopos reais.
- Garantir que Forge DEV e Workspace DEV iniciem a próxima demanda a partir do mesmo commit reconciliado ou mesma composição de commits formalmente aprovada. Core DEV deve partir da versão aprovada correspondente.
- Comparar versões, contratos, hashes, projeções, scaffold, manifests, worktrees e migrations.
- Detectar alterações locais, trabalhos em andamento, divergência, falta de origem e incompatibilidades; jamais sobrescrever trabalho alheio.
- Atualizar automaticamente os ambientes DEV ociosos quando seguro. Para ambientes com trabalho em andamento, registrar necessidade de reconciliação/rebase controlado conforme política.
- Registrar baseline de origem imutável de cada execução.
- Implementar dry-run, locks por ambiente, tratamento de interrupção, idempotência e recuperação.

**Cuidado de monorepo:** cada branch do Git descreve uma árvore inteira, não uma pasta. Não promover inadvertidamente alterações de outro componente. Utilizar a faixa de integração e o manifest global para validar Forge, Core, UI e Workspace em conjunto, coordenando as referências estáveis afetadas. Uma branch por ambiente é a convenção de acesso, não licença para divergência permanente. Preservar integração coerente e não fazer force update para resolver conflitos.

## 4. SEE — Self Evolution Engine

Motor lógico de autoevolução, reutilizando os componentes existentes de engenharia e governança.

### 4.1. Development Environment Manager
Preparação de worktrees, configuração isolada, dependências, builds, processos, bancos e inicialização sob demanda. Utilizar operações locais determinísticas. Integrar ao catálogo de ambientes e ao CONTROL.

### 4.2. Self Development Orchestrator
Especialização do Execution Orchestrator para demandas do próprio Workspace, Forge, Core, UI, plugins, CONTROL e ACM, sem duplicar o orquestrador. Resolve baseline, escopo, ambiente candidato, ferramentas, agentes, validação e aprovação. A geração estável deve permanecer capaz de concluir/recuperar uma tarefa mesmo se a versão candidata falhar.

### 4.3. Release Promotion Manager
Gerencia elegibilidade, aprovação, integração, composição de versão, publicação de artefatos e promoção autorizada. Forge valida/concilia; Integration Gate decide com base em evidências e políticas; CONTROL executa a transição operacional. Não tornar o processo candidato a única autoridade para sua própria promoção.

### 4.4. Recovery Manager
Preserva e recupera ambientes, execuções e versões após falhas. Utiliza informações de checkpoints, registros de implantação e Last Known Good. Distinguir retomada de uma execução, reversão de implantação e conciliação de nova versão.

### 4.5. Ciclo de autoevolução obrigatório
1. Workspace registra e versiona uma demanda.
2. BSM resolve e prepara a baseline.
3. Forge estável executa em worktree/ambiente isolado.
4. Gerar contexto, artefatos e evidências.
5. Forge DEV/Workspace DEV e/ou Core DEV são reconstruídos quando necessário.
6. Forge concilia contratos e componentes compartilhados; Core é validado; consumidores e produtos afetados recebem validação de compatibilidade.
7. A composição candidata é validada em HOMOLOG.
8. Validation Engine e Integration Gate autorizam a promoção.
9. Preservar o commit e o artefato exatamente validados; registrar aprovações e versões Git.
10. CONTROL executa promoção autorizada e verifica a saúde; atualizar o registro de implantação somente com evidência.
11. Consolidar OKE, Registry, OPA, OKP e OAM.
12. Sincronizar o próximo DEV à baseline nova, sem perder trabalho local.

## 6. Conceitos de promoção e recuperação

- **Immutable Release:** manifest e artefato aprovados, identificados por commit/hash/tag, não alterados entre homologação e produção; se houver mudança, revalidar.
- **Atomic Promotion:** tratar a troca operacional como mudança coordenada, com preflight, trava, etapas registradas, confirmação de saúde e compensação. Git entre repositórios, deploy e banco não possuem uma única transação; não alegar atomicidade global inexistente.
- **Last Known Good:** última composição efetivamente validada e saudável, com artefatos/refs e condições de recuperação.
- **Migration Compatibility:** aplicar mudanças compatíveis e reversíveis quando possível, com testes em banco isolado, backup verificável e plano de migração/convergência. Não prometer rollback de banco irreversível; separar reversão de código e recuperação de dados.
- **Rollback Strategy:** restaurar versão estável ou executar correção/compensação segura, conforme compatibilidade e permissões; preservar histórico.
- **Environment Lock:** trava por alvo e operação, incluindo promoção, sincronização, reinício, deploy e execução conflitante.
- **Deployment Manifest:** registro do commit, tag, artefato, composição, configuração não sensível, estado e momento efetivamente implantados.
- **Version Manifest:** composição de versões/commits por componente e repositório, dependências, contratos, hashes e compatibilidade. Publicar baseline global conciliada somente após aprovação e critérios aplicáveis.
- **Drift Detection:** comparar estado desejado, Git, projeções, dados/artefatos e estado reportado pelos runtimes; registrar drift, detectar erros, propor conciliação e não mascarar inconsistências.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T03 | Alterar código/contratos do próprio Workspace/Forge/Core usando geração estável | DEV isolado, baseline reconciliada, build, teste e evidência; tela de ambientes mostra commit e versão reais |
| T04 | Trabalhar simultaneamente em DEV e detectar branch suja/desalinhada | BSM não sobrescreve mudanças; registra conflito e ação segura; UI indica drift e motivo |
| T06 | Falha em smoke test/migration/promover versão e recuperar geração conhecida | LKG e rollback/migração compatível; falha não se transforma em sucesso; histórico operacional na BIOS |

**Roteiro visual/operacional:** Verificar drift, estado sujo preservado, commit candidato, LKG e recuperação em tela/registro de ambientes.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G10_RELATORIO.md e G10_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G10
```
O script valida o checkpoint declarado, gera `G10_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G11 — GPT-6.2 Sol (gpt-6.2-sol) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
