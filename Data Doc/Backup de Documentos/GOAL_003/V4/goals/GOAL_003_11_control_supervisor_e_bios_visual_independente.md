# GOAL 003.11 — [Execução] CONTROL supervisor e BIOS visual independente

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Supervisor independente com autoridade real, APIs e isolamento têm risco de operação; Sol High.  
**Dependências fortes:** G02, G06, G10.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/infra.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar repositório/serviço isolado, supervisor, API, UI e bootstrap. Manter ações do Workspace via autoridade única. Isolar/dev/homol sem privilégios. Não acionar publicação real.

### Skills locais
- skills/orbita-git-release/SKILL.md
- skills/orbita-security/SKILL.md

## Implementação e requisitos
## 5. CONTROL — supervisor e BIOS visual independente

O antigo CONTROL deixou de existir como estrutura independente. Não pressupor que esteja operacional. Criar ou reaproveitar uma estrutura nova, mínima e isolada, com sua fonte no repositório orbit-control, registrada na gestão de ambientes do Órbita.

### 5.1. Control Supervisor
Motor determinístico responsável por bootstrap, iniciar/parar/reiniciar processos, diagnósticos, health checks, gestão de recursos, verificação de baselines, portas, logs operacionais, implantação autorizada e recuperação de ambientes. Supervisionar o ACM. Não depender do funcionamento do Forge, Workspace, versão candidata do Core, IA, RAG, OKE, Cards ou banco desses produtos.

Quando Docker estiver em uso, somente CONTROL PROD ou backend de supervisão estritamente autorizado pode operar a interface administrativa do daemon para os alvos registrados; não montar docker.sock em Forge, Workspace ou candidatos. Preferir um serviço local leve com mecanismos nativos de supervisão, persistência mínima de estado quando necessária e comandos de contingência. Não exigir Next.js, NestJS ou PostgreSQL para as funções essenciais de recuperação. Não incorporar execução arbitrária de código no supervisor. Operações expostas devem ser específicas, autenticadas, autorizadas, auditáveis e limitadas aos alvos registrados.

### 5.2. Control API
Contrato único de operações administrativas, com identificadores de alvo, permissões, pré-condições, idempotência, trava, estado, timeout, diagnóstico e resposta estruturada. Não manter dois gerenciadores concorrentes de processos.

### 5.3. Control UI
BIOS visual própria, leve, acessível mesmo quando Forge e Workspace estiverem indisponíveis. Pode ser HTML/CSS/JavaScript simples com API local do supervisor; não usar dependência obrigatória de versão mutável do Core. Exibir:
- Matriz de componentes, repositórios e DEV/HOMOLOG/PROD.
- Branch, commit, tag, release, baseline, versão desejada e efetiva.
- Serviços, processos, portas, disponibilidade, saúde, CPU, RAM, disco e logs operacionais quando observáveis.
- Operações de início, parada, reinício, recuperação, sincronização e promoção autorizada.
- Conexões do ACM, autenticação, disponibilidade, capacidades, limites e informações conhecidas, sem expor segredos.
- Histórico de operações e estados de falha, confirmação apropriada para ações sensíveis.

Não criar uma réplica do Workspace nem do OAM. CONTROL mostra saúde e administração de infraestrutura; OAM representa arquitetura e fluxos de engenharia/IA.

### 5.4. Preservação da tela atual de ambientes do Workspace
Reutilizar o gerenciamento já existente e manter a interface atual (cards de ambientes, branch, commit, Core, serviços, abrir aplicação, ver dados/plugins, detalhes técnicos, reiniciar, parar, validar código e entrega). Extrair as operações de processos para a autoridade do CONTROL e consumir a Control API pelo Workspace. Validar código, conciliar, preparar release e analisar evidência são responsabilidades do Forge/Integration Gate; Product Registry mantém dados de produtos e plugins; GVM fornece referências Git; CONTROL executa operações sobre ambientes e promoção já autorizada.

Não duplicar as regras da tela do Workspace na BIOS. Mostrar indisponibilidade da Control API explicitamente, sem recorrer a um segundo gerenciador invisível. Permitir acesso direto à BIOS por endereço independente.

### 5.5. CONTROL DEV e HOMOLOG — exclusivamente candidatos
O CONTROL é desenvolvido pelo próprio Órbita: o Workspace registra demandas, o Forge modifica o repositório em control-dev, valida em control-homolog e prepara a promoção para control.
- Apenas CONTROL PROD possui autoridade sobre ambientes reais, sessões reais do ACM e operações de promoção/recuperação.
- DEV/HOMOLOG são estados Git versionados, com preview visual e testes sob demanda, sem runtime permanente e sem autoridade operacional.
- Previews devem usar dados sintéticos, fixtures e adaptadores isolados; bloquear operações reais por arquitetura, autorização e isolamento de recursos, não apenas por botões desabilitados.
- Testar as operações do supervisor candidato em alvos descartáveis/inertes.
- Mostrar os três estados no Workspace/Control UI, distinguindo candidato de supervisor efetivo.

### 5.6. Control Bootstrap
Mecanismo mínimo externo ao processo substituído capaz de iniciar, parar, instalar uma versão autorizada e restaurar o último CONTROL funcional. Utilizar gerenciador nativo de serviços e/ou script pequeno, determinístico, protegido e testado. A versão candidata não ganha autoridade por simplesmente existir. Exigir aprovação aplicável para a própria atualização e assegurar que apenas o supervisor autorizado controla alvos reais. O CONTROL participa do desenvolvimento pelo Órbita, mas não depende dele para se recuperar.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T07 | Forge e Workspace indisponíveis | CONTROL continua acessível e permite ações autorizadas de recuperação; verificar interface e API |
| T08 | Abrir CONTROL DEV/HOMOLOG ou executar suas verificações | Não controla ambientes/conexões PROD; UI identificada como candidata/simulação; testes negativos de autoridade |
| T09 | Acionar reinício pela tela existente do Workspace | Mesma autoridade/API do CONTROL, sem gerenciador duplicado; resultado e logs consistentes nas duas interfaces |

**Roteiro visual/operacional:** Em DEV descartável, parar Forge/Workspace e abrir BIOS; testar autorização negativa e recuperação; reinício pela tela existente.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G11_RELATORIO.md e G11_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G11
```
O script valida o checkpoint declarado, gera `G11_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G12 — GPT-6.2 Sol (gpt-6.2-sol) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
