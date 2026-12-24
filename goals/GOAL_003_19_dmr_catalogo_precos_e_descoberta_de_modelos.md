# GOAL 003.19 — [Execução] DMR: catálogo, preços e descoberta de modelos

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**
**Justificativa:** Fontes oficiais, parse/normalização, cache e testes são bem delimitados após ACM; Luna High, escalando somente incompatibilidade real.
**Dependências fortes:** G18.
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/automacao.md — instruções do executor, sem spawn.
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.
**Referência econômica:** 0,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6 Luna / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Usar adapters oficiais de catálogo e dados autorizados; implementações mecânicas de normalização, vigência, cache TTL, histórico, fixtures e controles de desconhecido/deprecado. Escalar apenas incompatibilidade de integração real.

### Skills locais
- skills/orbita-routing/SKILL.md
- skills/orbita-baseline/SKILL.md

## Retomada consolidada

Consultar o delta das dependências no despacho. Executar somente os critérios pendentes ou cuja evidência tenha perdido validade.

## Implementação e requisitos
## 18. DMR — Dynamic Model Registry (registro dinâmico de modelos)

Criar/evoluir catálogo descoberto e versionado, sem preços, modelo favorito ou lista estática de versões espalhados pelo código. Sincronizar novas versões, descontinuações, capacidades, esforço, custos e limites utilizando fontes oficiais e observações legitimamente acessíveis.

### 18.1. Fontes e atualização

Consultar documentação oficial e interfaces suportadas pelo cliente efetivamente instalado; confirmar endpoints, versões, permissões e formato antes de implementar. Exemplos de fontes de referência, sem presumir cobertura uniforme:
- Codex App Server: documentação oficial em https://learn.chatgpt.com/docs/app-server; catálogo de modelos e limites conforme métodos disponíveis na versão instalada, tais como model/list e account/rateLimits/read, quando suportados.
- OpenAI API: https://developers.openai.com/api/reference/resources/models/methods/list e documentação oficial de modelos, preços, uso e faturamento.
- Anthropic API: https://platform.claude.com/docs/en/api/models/list e documentação oficial de modelos, preços, usage/cost analytics.
- Claude Code: documentação oficial em https://code.claude.com/docs/; opções e configurações de modelo/esforço suportadas, observações da sessão e do cliente.

Nem toda API de modelos disponibiliza preço, esforço, disponibilidade comercial, custo de assinatura ou saldo de quota. Para campos ausentes, utilizar fonte oficial de preços/configuração contratual autorizada, com adapter testado ou atualização manual auditada. Não usar IA para navegar repetidamente em tabelas ou inferir preços. Não inventar endpoints, converter quota em dólares sem fundamento, presumir acesso livre ou ocultar ausência de dados.

Atualizar em conexão/alteração de configuração, periodicidade configurável, solicitação manual, mudança conhecida e eventos suportados. Cachear observações e atualização condicional; registrar falhas, última versão confiável, TTL e stale. Falha de sincronização preserva catálogo último válido marcado desatualizado.

### 18.2. Registro de modelo e custos

Cada registro contém ID canônico e ID do provedor, alias comercial, versão/snapshot efetivo quando disponibilizado, conexão/modalidade em que está acessível, PDP, níveis/controles de esforço reais, janela, ciclo de vida, status de disponibilidade, origem, vigência e data de sincronização.

Versionar tabelas de preços por moeda, data de vigência, unidade e tipo de tarifa (entrada, saída, cache, ferramentas, batch, demais encargos aplicáveis). Distinguir:
- custo real observado por uso, quando fornecido;
- custo calculado segundo tarifa e uso medido;
- estimativa pré-execução;
- quota, escassez ou consumo observado de assinatura;
- custo desconhecido.

Não registrar desconhecido como zero. Distinguir dinheiro marginal de API e disponibilidade de quota de assinatura. Preservar snapshot da tabela e perfil utilizados em cada decisão/execução. Atualização de preço nunca reescreve custo histórico como se fosse o preço vigente no passado.

Novos modelos entram como detectados; tornam-se elegíveis após confirmação de capacidade/acesso e política, com avaliação limitada baseada em evidências. Modelos retirados ficam inelegíveis para novas execuções, sem perder o histórico. Aliases mutáveis jamais serão tratados como versões imutáveis comprovadas quando a versão exata for desconhecida.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T24 | Introduzir novo modelo e atualizar custo/capacidade, simular retirada/stale | DMR descobre e revisa catálogo, elegibilidade, snapshot econômico antigo preservado; UI apresenta vigência e origem |
| T25 | Modelo com esforço ou capacidade indisponível e custo desconhecido | Não seleciona configuração inválida, não inventa custo zero; decisão e motivo visíveis |

**Roteiro visual/operacional:** Abrir catálogo: verificar fonte, data, modelo novo/descontinuado, custo desconhecido e preço versionado; usar fixtures claramente identificadas.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_CONSOLIDADO/G19_RELATORIO.md e G19_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal G19
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
