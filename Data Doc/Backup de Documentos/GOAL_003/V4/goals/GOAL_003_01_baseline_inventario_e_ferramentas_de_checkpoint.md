# GOAL 003.01 — [Execução] Baseline, inventário e ferramentas de checkpoint

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**  
**Justificativa:** Busca, hashes, extração e scripts são tarefas delimitadas; Luna High é suficiente quando entradas e critérios estão claros.  
**Dependências fortes:** P01.  
**Dependências de revisão:** P16.
**Perfil ativo:** agents/inventario.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 0,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6 Luna / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Inventariar escopo e evidências do GOAL 001 local; construir/reusar scripts de delta, hash, ledger, snapshots e teste afetado; estabelecer baseline inicial por repo sem copiar relatórios enormes. Implementar automação útil, não só diagnóstico.

### Skills locais
- skills/orbita-baseline/SKILL.md
- skills/orbita-evidence/SKILL.md

## Ajuste V4 e reuso da retomada
P01–P16: ler apenas checkpoints e matriz atualizada; 62/67 é referência histórica, não meta do novo programa; inventário incremental do delta, não repetir 22 passos.

## Implementação e requisitos
## 30. Automação permanente e economia de tokens

As automações devem se tornar capacidades reutilizáveis do Órbita/Forge e não scripts descartáveis apenas para o relatório. Reaproveitar ferramentas CLI e scripts existentes. Onde faltar responsabilidade, desenvolver programa local determinístico com entradas, saídas JSON, códigos de retorno, logs redigidos, documentação, testes e dry-run para operações com efeito material.

Catálogo mínimo de responsabilidades automatizáveis:
- Inspeção incremental de código/contratos e estado dos ambientes; resolução de baseline, Git refs, worktrees e manifestos.
- Geração e validação de versões, commit messages, tags, snapshots, recibos, diff estrutural e mapeamento de dependências.
- Identidade de Cards e verificação PostgreSQL/Git; recuperação outbox e reconstrução de índices/manifestos.
- Validação, migração, canonicalização, compactação, projeção e orçamento de schemas/contexto; detecção de invalidação.
- Detecção de impacto de mudança e seleção de testes afetados; conciliação e conferência de versões compatíveis.
- Descoberta periódica de modelos/capacidades e preços a partir de fontes autorizadas; atualização de catálogo por mudança, não por inferência repetida.
- Cálculo de custo/tokens/quota quando houver dados, agregação de coortes, normalização, scoring e decisão reproduzível; teste de política.
- Auditoria de componentes, geração de atlas, documentação/diagramas, comparação de versões e atualização parcial de páginas.
- Coleta e correlação de telemetria, registro de evidência, geração de relatório e exportação de resumo para ChatGPT.
- Smoke tests, checks de autorização, regressão, consistência, recuperação e gates para candidato/release.

Cada ferramenta deve ter comando invocável isoladamente e via pipeline de engenharia, com parâmetros explícitos, exemplos e integração no console quando pertinente. Não exigir que a IA leia todos os resultados se um gate local puder condensá-los deterministicamente em PASS/FAIL com referências e apenas as divergências. Preservar detalhes em artefato local. Evitar geração massiva de documentação redundante; hashes, índices e mudanças incrementais devem conduzir os relatórios.

Criar ou atualizar suíte local e CI já adotada, compondo os checks antes de integrar. Medir custo/tempo da própria automação quando significativo; não usar serviços externos caros sem necessidade.

O catálogo acima é transversal ao programa: neste Goal entregar apenas a fundação de inventário/checkpoint e reutilização de evidências; as demais automações pertencem aos respectivos Goals responsáveis.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T01 | Executar features estáveis de Core, Forge, Workspace, plugins e produtos antes/depois | Sem regressão nas rotas, contratos, ações e regras afetadas; resultados comparáveis no relatório |
| T38 | Reproduzir artefatos/diagramas/relatório via script sem chamadas de IA | Saídas consistentes em mesma entrada/versão; mudanças incrementais e evidência de redução de retrabalho/tokens quando mensurável |

**Roteiro visual/operacional:** Mostrar estado real da baseline na tela de ambientes existente; quando a interface ainda não expuser o dado, registrar comando/recibo e a rota futura, sem alegar UI pronta.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G01_RELATORIO.md e G01_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G01
```
O script valida o checkpoint declarado, gera `G01_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G02 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6 Luna | Esforço: High | Standard.**
