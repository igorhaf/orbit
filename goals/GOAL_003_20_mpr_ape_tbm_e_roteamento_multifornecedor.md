# GOAL 003.20 — [Execução] MPR, APE, TBM e roteamento multifornecedor

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Roteamento, política, quota, custo e retomada multi-provider exigem Sol High; função de decisão local.  
**Dependências fortes:** G16, G17, G18, G19.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar seletor 1–100, candidatos, scoring determinístico, orçamento, provider-only, fallback, modos e handoff. Não forçar ambos nem mudar para API paga sem autorização.

### Skills locais
- skills/orbita-routing/SKILL.md
- skills/orbita-security/SKILL.md

## Implementação e requisitos
## 19. MPR — Model & Provider Router (roteador de modelos e fornecedores)

Evoluir o Model Router existente, mantendo separação do ARP (qual agente) e ACM (como conectar). A decisão de inferência é a combinação de fornecedor + conexão + modalidade + modelo/versão + nível de esforço + política de execução. Não impor que Claude ou Codex seja sempre planejador, executor ou revisor. Escolher pelos requisitos da tarefa, capacidades, evidências, custo e disponibilidade.

### 19.1. Modos de operação

- Apenas Codex: aprende a escolher entre os modelos/esforços efetivamente oferecidos, inclusive replanejamento intra-fornecedor.
- Apenas Claude: mesma capacidade de otimização interna.
- Automático multifornecedor: compara alternativas elegíveis e escolhe uma; não obriga execução duplicada.
- Preferencial com fallback permitido: preferência não supera requisitos obrigatórios nem autorizações.
- Manual/restrito: seleção autorizada dentro de limites e capacidades.
- Sem IA: continuar tudo que puder ser resolvido deterministicamente; enfileirar, pausar ou informar bloqueio da inferência sem fingir conclusão.

A perda de um fornecedor não deve eliminar o aprendizado acumulado, invalidar agentes nem parar a plataforma toda. Se apenas um fornecedor estiver disponível, utilizar o melhor recurso elegível daquele fornecedor. Nunca usar fallback de API paga ou conta diferente sem autorização explícita de política.

### 19.2. APE — Adaptive Policy Engine e seletor de 1 a 100

Implementar uma camada de política adaptativa com seletor único de preferência:
- 1: máxima prioridade à economia, dentro dos mínimos de qualidade e segurança.
- 50: equilíbrio custo/consistência.
- 100: máxima prioridade à consistência comprovável, dentro dos limites e capacidades efetivos.

O seletor é uma preferência, não autorização ilimitada de gasto e não porcentagem garantida de precisão. Implementar uma função de ranqueamento transparente e reproduzível, inicialmente por regras e métricas:
1. Excluir candidatos incompatíveis, não autorizados, indisponíveis, depreciados, sem capacidade exigida, que violem orçamento ou nível mínimo obrigatório de validação e qualidade.
2. Estimar adequação/qualidade a partir de tarefas comparáveis, confiança amostral e requisitos; estimar economia a partir de custo efetivo/estimado, quota, duração, retries e custo esperado de falha. Normalizar valores apenas quando comparáveis e indicar incerteza.
3. Exemplo de política base: w = (seletor - 1) / 99; utilidade = w × qualidade + (1 - w) × economia, acrescida dos critérios de latência e risco definidos explicitamente, com desempate determinístico. Documentar fórmula implementada, escalas, limites, ausência de dados e versionamento.
4. Com dados insuficientes, usar heurística documentada de adequação e política conservadora, sem inventar superioridade, custo ou precisão.
5. Registrar candidatos, excluídos, motivos, versão da política, dados e decisão. Persistir snapshot da decisão antes de executar.
6. Ajustar tamanho do contexto, agente/capacidade e estratégia de validação conforme regras; não retirar evidências obrigatórias para caber no orçamento.

Usar configuração global e overrides autorizados por projeto/quadro/tarefa quando a plataforma já comportar isso; explicitar origem e precedência da política efetiva. Manter o ARP com sequência da plataforma e personalização por quadro, sem múltiplas hierarquias concorrentes.

### 19.3. TBM — Token Budget Manager, fallback e escalonamento

- Budget Policy: orçamento de tokens/contexto, custos monetários, quota, tempo e tentativas por execução; controles também por projeto e ambiente se disponíveis. Limites rígidos são superiores à preferência do seletor.
- Estimar custo e tamanho de contexto antes do envio; acompanhar consumo observado e reservar margem para validação. Respeitar janelas de contexto e reservas para resposta.
- Priorizar execução determinística, cache seguro, contexto seletivo, modelos/esforços menores adequados e processamento de diferenças.
- Selective Escalation: escalonamento progressivo somente diante de requisito ou evidência de insuficiência: reprocessamento local → ajuste de contexto → correção pelo agente → modelo/esforço mais apto → fornecedor alternativo permitido → intervenção. Não repetir prompts completos por padrão.
- Retry Budget distinto do Context Budget e Execution Budget; distinguir falhas temporárias, limite de quota, falta de permissão, erro de configuração, inconsistência de saída e falha de validação.
- Quotas e rate limits não garantem consumo futuro; não extrapolar disponibilidade com falsa precisão.
- Semantic/Deterministic Cache: cachear resultados determinísticos, snapshots e decisões válidas com chave de contexto/escopo/política/versão. Reuso semântico de saída de IA apenas quando autorização, validade, equivalência e verificação estiverem garantidas; não retornar saída antiga para tarefa alterada.
- Fallback em execução iniciada deve usar protocolo de handoff e reconciliar os efeitos anteriores, não reiniciar cegamente. Se o novo fornecedor não aceitar o formato de sessão, transferir apenas contexto autorizado e necessário, jamais credenciais ou estado opaco de autenticação.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T23 | Operar com somente Codex; somente Claude; com ambos; sem nenhum | Seleção intra/interfornecedor, aprendizado preservado; sem IA continua determinístico; UI explica indisponibilidade |
| T25 | Modelo com esforço ou capacidade indisponível e custo desconhecido | Não seleciona configuração inválida, não inventa custo zero; decisão e motivo visíveis |
| T26 | Alterar seletor 1, 50 e 100 em candidatos controlados | Scoring prioriza economia/consistência adequadamente, respeitando mínimos e orçamento; explicação reproduzível na UI |
| T27 | Atingir limite, receber erro transitório e provocar fallback no meio da tarefa | Circuit breaker, retry budget, handoff e retomada sem duplicar efeitos; console mostra motivo e contexto transferido |
| T28 | Proibir fornecedor/conta paga ou transferência de dados | Fallback não contorna política; bloqueio claro, nenhum gasto ou vazamento indevido |

**Roteiro visual/operacional:** Configurar 1/50/100, Codex-only, Claude-only, ambos, nenhum, dados econômicos distintos e observar decisão e motivos no console/UI.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G20_RELATORIO.md e G20_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G20
```
O script valida o checkpoint declarado, gera `G20_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G21 — GPT-6 Luna (gpt-6-luna) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
