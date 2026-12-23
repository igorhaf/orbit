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
- skills/orbita-ux/SKILL.md
- skills/orbita-context/SKILL.md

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

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T32 | Modificar um contrato/regra e executar um Card que o afeta | OKE/OKP atualizam somente conhecimento/páginas dependentes, links para evidências e histórico; anotação humana preservada |

**Roteiro visual/operacional:** Abrir árvore, histórico, comparação, evidência e anotação humana; testar alteração afetando apenas uma página.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G28_RELATORIO.md e G28_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G28
```
O script valida o checkpoint declarado, gera `G28_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G29 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.1 Terra | Esforço: High | Standard.**
