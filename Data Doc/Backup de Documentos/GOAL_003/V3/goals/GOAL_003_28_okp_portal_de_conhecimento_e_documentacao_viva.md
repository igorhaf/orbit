# GOAL 003.28 — [Execução] OKP: portal de conhecimento e documentação viva

**Modelo de execução: GPT-6.1 Terra (gpt-6.1-terra) | Esforço: High | Standard.**  
**Justificativa:** Terra High para interface de portal e fluxos visuais delimitados sobre OKE/registry existentes.  
**Dependências fortes:** G23, G27.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/visual.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 5,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.1 Terra / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Usar templates e OKE para portal navegável versionado: busca, links, diffs, facetas, anotações humanas preservadas e exportação. Processamento incrementa só partes afetadas.

### Skills locais
- .agents/skills/orbita-ux/SKILL.md
- .agents/skills/orbita-context/SKILL.md

## Implementação e requisitos
## 27. OKP — Orbita Knowledge Portal (portal de conhecimento versionado)

Criar/evoluir no Workspace um portal de documentação viva do projeto, com organização semelhante à de uma wiki corporativa, mas interface própria do Órbita. Construído sobre OKE, Architecture Registry, JSONs e históricos autorizados; não um sistema isolado de páginas duplicadas e desatualizadas.

### 27.1. Conteúdo e geração

Gerar visões de:
- arquitetura e dicionário de módulos/camadas;
- descrição de negócio, funcionalidades e regras de cada produto;
- fluxos de execução, I/O, contratos, APIs, schemas e dependências;
- operação, ambientes, configurações não secretas, releases, migrações, rollback e runbooks;
- Cards, alterações, versões, tarefas e resultados;
- agentes, capacidades, ferramentas, políticas e modelos suportados;
- critérios de aceite, testes, evidências, cobertura e pendências;
- decisões arquiteturais, changelog e evolução histórica.

Usar templates locais determinísticos e referências estruturadas. Trechos que exijam descrição semântica podem ser produzidos híbrida/não deterministicamente, aproveitando o resultado já obtido por IA; ligar toda afirmação a fonte e estado. Não criar chamada de IA para cada página ou atualização rotineira. Atualizar somente páginas e seções afetadas.

### 27.2. Interface e funcionamento

- árvore hierárquica por projeto, domínio, camada e documento; pesquisa; navegação por links, tags e referências;
- versões atuais/históricas e documentação específica da composição DEV/HOMOLOG/PROD, commit, tag/release;
- comparação de versões lado a lado; destaque para mudanças de seção/rule/contrato; vínculo aos Cards, diffs, decisões e testes causais;
- indicação clara de informação aprovada, observada, proposta, desatualizada, incompleta ou conflitante;
- visualizar artefato JSON e suas referências sem exigir do usuário a leitura de JSON bruto;
- conteúdo humano complementar registrado separadamente, com versionamento/autoridade, sem sobrescrever silenciosamente texto manual a cada regeneração;
- exportação Markdown/JSON conforme escopo e permissões, com referências verificáveis;
- preservar navegação e consulta quando IA estiver indisponível. Produtos que não habilitarem contexto continuam funcionais e podem manter documentação técnica ordinária.

## Como testar (obrigatório antes de retornar ao Principal)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T32 | Modificar um contrato/regra e executar um Card que o afeta | OKE/OKP atualizam somente conhecimento/páginas dependentes, links para evidências e histórico; anotação humana preservada |

**Roteiro visual/operacional:** Abrir árvore, histórico, comparação, evidência e anotação humana; testar alteração afetando apenas uma página.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V3/G28_RELATORIO.md e G28_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **G29 — GPT-6.2 Sol / Medium / Standard**; arquivo `goals/GOAL_003_29_oam_telemetria_console_grg_e_diagramas.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.1 Terra | Esforço: High | Standard.**
