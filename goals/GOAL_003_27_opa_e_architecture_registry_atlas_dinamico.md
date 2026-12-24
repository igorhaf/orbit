# GOAL 003.27 — [Execução] OPA e Architecture Registry: atlas dinâmico

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**
**Justificativa:** Atlas tem grafo, relações e fontes de versões; combinar engenharia e UI com Sol Medium.
**Dependências fortes:** G12, G15, G23, G03, G24, G25, G26.
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Gerar registry e grafo recursivo com arquitetura desejada/as-built/runtime, I/O, commit/tag dentro de nós, drill-down e comparação; preservar diagramas anteriores. Representar Goal(s), Cards relacionados, branch/release e registro de fitness Forge/Core no grafo por fontes autorizadas.

### Skills locais
- skills/orbita-observability/SKILL.md
- skills/orbita-context/SKILL.md

## Reuso de evidências
P06/P15: preservar e mapear oito diagramas originais aos 15 diagramas evoluídos por identidade e fonte, não criar 15 + 8 duplicados.

## Retomada consolidada

Consultar o delta das dependências no despacho. Executar somente os critérios pendentes ou cuja evidência tenha perdido validade.

## Implementação e requisitos
## 26. OPA — Orbita Project Atlas (atlas dinâmico do projeto)

Visão navegável da arquitetura, dependências e evolução de todo o ecossistema. Reutilizar e estender os mapas e diagramas do Goal 001: nenhuma camada aprovada deve desaparecer só porque este Goal introduz outras.

### 26.1. Architecture Registry — registro estruturado da arquitetura

Fonte computável das representações, com componentes/módulos/camadas recursivos, IDs, nomes e siglas, descrição, propósito, dependências, responsabilidades e contratos. Para cada elemento registrar:
- tipo, localização, escopo, projeto/repositório, componente pai e filhos;
- interfaces de entrada/saída (I/O), capacidades e consumidores;
- origem de código/configuração/manifest, dependências de build/release e versão;
- commit, tag, release e baseline quando aplicáveis; versão desejada, observada e efetivamente implantada, sem confundir uma com outra;
- estado arquitetural: planejado, parcial, implementado, validado, bloqueado, legado/inativo, não aplicável;
- disponibilidade em runtime: operacional, degradado, indisponível, não iniciado, não instrumentado ou desconhecido;
- evidências e data de atualização; links para testes, código, documentação, Cards e execuções.

Gerar/atualizar nós e relações a partir de manifestos, contratos, registros, conhecimento e telemetria efetiva. Distinguir arquitetura desejada de arquitetura as-built e estado operacional. Não usar apenas diagrama estático manual como fonte de verdade. Quando não for possível resolver versão de um componente, mostrar explicitamente desconhecido/não aplicável, não herdar automaticamente HEAD do host.

### 26.2. UI do atlas

- Visão ecossistema → ambiente → módulo → submódulo → componente → contrato/execução/evidência, com drill-down sem limite conceitual de profundidade; filtros, pesquisa, expandir/recolher, zoom e linhas de dependência.
- Seletores de projeto/produto, repositório, ambiente DEV/HOMOLOG/PROD, branch, commit, tag/release e data histórica.
- Dentro de cada caixa, exibir nome, sigla com significado acessível, commit abreviado e/ou tag real quando houver versionamento; fornecer hash completo e evidência em detalhe. Identificar divergência/desalinhamento e release efetivamente ativa.
- Indicar diferenças de nó, relação, versão e contrato entre snapshots, com navegação para diffs dos Cards e arquivos causais.
- Integração entre atlas, documentação OKP, telemetria OAM, histórico do Card, registro de ambiente e evidências de execução.
- Representar I/O e direção das relações; distinguir chamada de runtime, dependência de construção, fluxo de dados, autoridade, atualização de conhecimento e implantação.
- Manter diagramas compactos e legíveis, com subgrafos por responsabilidade e legenda. Não desenhar todas as conexões do sistema em uma única imagem impossível de operar.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T31 | Verificar atlas em duas versões/ambientes da mesma composição | Nós com commit/tag/release correto dentro da caixa, status real, drill-down, I/O e comparação histórica |

**Roteiro visual/operacional:** Selecionar ambientes/versões e inspecionar caixas, relações, evidências, ausência de versão e divergências.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_CONSOLIDADO/G27_RELATORIO.md e G27_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal G27
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
