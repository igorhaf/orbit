# GOAL 003.05 — [Execução] GVM: commits, tags, versões e manifests Git

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**  
**Justificativa:** Convenções, validação e templates de Git têm regras explícitas; Luna High executa automações sob preflight.  
**Dependências fortes:** G02, G04.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/automacao.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 0,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6 Luna / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar regras mecânicas de commit/traillers, tag formal, namespace, test/dry-run e indexação. Não inventar release nem alterar refs sem autorização. T12 completo no G13.

### Skills locais
- skills/orbita-git-release/SKILL.md

## Implementação e requisitos
## 8. GVM — Git Version Manager

Governança determinística de branches, worktrees, commits, tags, releases, associação entre alterações e demandas, manifests, baseline e integridade do histórico.

### 8.1. Padrão de commits

O padrão de commits de desenvolvimento originados de Cards deverá ser:

    [CARD][09909] - Descrição de negócio da demanda

A descrição virá da versão efetivamente executada do Card, não de uma interpretação posterior nem de um título alterado. Utilizar o número permanente e persistir os metadados necessários, sem adicionar segredos ao texto.

Corpo/trailers (exemplo conceitual; conciliar formato existente):

    Card: 09909
    Card-Id: <identidade técnica>
    Card-Version: 3
    Execution: <id da execução>
    Project: <id do projeto>
    Repository: <id do repo>
    Component: <ids afetados>
    Baseline: <commit de origem>
    Cards-Affected: <ids/versões>

Quando houver mais de um Card relacionado, indicar demanda principal e relações adicionais. Permitir manutenção/infraestrutura sem Card quando justificada e identificada. Validar commit e diff; não criar commits vazios sem propósito. Não incluir mudanças anteriores de terceiros indiscriminadamente.

### 8.2. Branches de ambiente
Aplicar a convenção da Parte I. Worktrees transitórias são permitidas para isolamento, recuperação e testes. A configuração de ambientes e o registro de baseline tornam os estados acessíveis sem necessidade de preservar branches fragmentadas por demanda. Preservar histórico por commits, artefatos e referências que permaneçam projetadas no histórico autorizado. Não remover refs quando a remoção tornaria execuções importantes inalcançáveis.

### 8.3. Tags, releases e versionamento
Toda nova versão formalizada de um elemento versionado deverá receber tag automática e rastreável, inclusive releases de componentes, plugins, agentes de engenharia e versões formais de Cards JSON. Não confundir cada alteração intermediária de código ou entidade operacional com uma versão formal. Não gerar tags para cada tarefa comum de produto sem contexto Git.

Exemplos de namespaces (ajustar ao catálogo vigente, manter convenção única):
- core/v2.0.0; ui/v1.8.0; forge/v2.4.0; workspace/v3.1.0.
- control/v1.0.0; acm/v1.0.0 (conforme localização fonte).
- plugin/cards/v1.2.0; plugin/ai/v2.1.0.
- rumo/v1.5.0; gastro-oceanica/v1.3.0.
- card/<escopo-ou-id-publico>/v3; agent/architect/v1.0.0.

Utilizar tags imutáveis e preferencialmente anotadas para versões formais; proteger contra colisões, reaproveitamento e movimento silencioso. Distinguir release candidata, homologada, publicada e efetivamente implantada. Versões candidatas podem possuir identificação própria compatível com SemVer e política do projeto. Não inventar uma versão quando não houve mudança de contrato/comportamento/artefato que a justifique.

Descrições de tags/releases:
1. Gerar fatos estruturados deterministicamente: commits, Cards, componentes, versões, diffs, contratos afetados e evidências.
2. Quando vantajoso, complementar com resumo não determinístico/híbrido da mudança de negócio.
3. Validar resumo contra fatos, sem inventar funcionalidades disponíveis.
4. Preservar metadata e proveniência, armazenar em Git/manifest/OKE e apresentar no OKP.

A mesma execução pode afetar vários componentes/versões no mesmo commit. Não gerar commits redundantes apenas para materializar tags.

**Precedência:** a regra de evitar branches por Card não proíbe branch filha do Feature Goal. Preparar trailers e manifests para Goal/feature e Cards associados. A branch/release por jornada será implementada no Goal específico após o agregador; não publicar nem criar tag falsa.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T12 | Executar múltiplas versões do Card, incluindo execução sem mudança | Registrar snapshots/execuções e diffs, commits e tags conforme política; rastreio histórico sem hash autorreferente |

**Roteiro visual/operacional:** Verificar IDs, commits e tags no detalhe do Card/ambiente quando disponíveis; neste Goal usar também git show e recibos locais.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G05_RELATORIO.md e G05_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G05
```
O script valida o checkpoint declarado, gera `G05_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G06 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6 Luna | Esforço: High | Standard.**
