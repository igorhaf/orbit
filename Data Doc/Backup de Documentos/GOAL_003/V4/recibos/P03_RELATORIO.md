# P03 — Validar o caminho assistido após P02

Estado: parcial. Inspecionei o recibo existente do run `d87240dd-31ca-46c8-90bc-41cd89180ee8` via CLI local, somente leitura. O binding associa o run ao Workspace/Forge, card e manifesto. O recibo registra agente/modelo manuais, orçamento, uso agregado observado e escopo disponível.

O log registra emissão e resposta preparada de `context.describe`, além de uma entrega não verificada. Não há resposta de `knowledge.search`; o uso agregado de tokens não pode ser atribuído àquela ferramenta. Portanto R05 permanece parcial. Não fiz nova chamada assistida.

Para retomar R05, obter revisão assistida autorizada com orçamento limitado, chave idempotente nova e ambiente apropriado. Correlacionar no mesmo run autorização, emissão, entrega e consumo das duas capacidades. Evidência sanitizada em `P03_EVIDENCE.json`. Nenhum teste automatizado foi repetido, pois esta etapa foi inspeção read-only do recibo.

Git: baseline `5f8ad167`; mudanças e checkpoint serão registrados no fechamento desta etapa.

## P03 — Revisão assistida de 24/12/2026 (R05 parcial)

knowledge.search recebeu autorização e excedeu 2.000 ms em 2.001 ms. O canal foi revogado antes da emissão da resposta. A execução 59da2a60-6078-489b-a42f-79513a48223c terminou com zero arquivos alterados. Evidência em Data Doc/GOAL_003_MODULAR_V4/P03_RETRY_EVIDENCE.json. Investigar a latência da recuperação lexical em ambiente isolado, preservar as verificações de acesso e validar o ajuste no host. Exigir orçamento finito e novo recibo autorizado com ambas as respostas no mesmo run.

Baseline main `27b32c22e372c851c7a8ba0e6ee869cd8ddb0e6b`. O operador confirmou GPT-6.2 Sol Medium Standard para a retomada. A revisão do cartão usou o modelo registrado pelo Forge, GPT-6 Luna. O recibo anterior e o checkpoint inicial estão em P03_EVIDENCE.json e P03_ANTERIOR.json. O baseline correto da primeira inspeção é 5f8ad167, conforme o Git.

O Workspace aceitou uma revisão somente leitura com chave nova, cartão e faceta na revisão 1. O acompanhamento previa cancelamento após 120 segundos. A execução durou 40,4 s. Disparei a revisão com limite de tempo e de quantidade mesmo após identificar a ausência de teto de tokens no projeto. O recibo indica unlimited. Uso observado de 191.842 tokens de entrada (164.142 em cache) e 568 de saída. Escopo disponível e zero arquivos modificados. O CLI confirmou agente, modelo, plano de orçamento e MCP. OAM correlacionado pelas fontes locais de plano e uso do run. Ingestão central pendente de prova.

A leitura dos dez eventos vinculados ao manifesto aponta context.describe emitido em 617 ms (1.381 bytes), entrega sem confirmação e consumo por ferramenta desconhecido. knowledge.search chegou à autorização e terminou em bridge_request_timeout. O recibo anterior permanece independente. O status success do executor admite falha da ferramenta.

O prazo capturado foi 2.000 ms. O host aceita ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS até 30.000 ms. O callback em packages/orbit-core/src/execution/knowledge-bridge.ts revalida catálogo, autorização e fontes. Faltam medições internas para atribuir o atraso a uma dessas operações. Para a próxima prova, medir primeiro em fixture com o corpus autorizado e avaliar prazo no ambiente isolado. O P03 permite uma revisão nesta execução. Não houve repetição. A fixture do P02 cobre parâmetros e limites, com alcance restrito ao contrato local.

Arquivos desta retomada conforme files no checkpoint. Histórico anterior em 27b32c22. A referência final é o commit de fechamento do P03.

Fixture local D13/D14 na retomada, 1 aprovado e 0 falhas em 591 ms no TAP. Verifica supressão de conteúdo após expiração ou cancelamento. Comando reproduzível em P03_COMO_TESTAR.md.

Proposta de correção e critérios de reentrada em P03_CORRECAO.md.

## P03 — Ajuste local de orçamento e prazo de busca

Aplicado teto de 220.000 tokens por execução de review-code no projeto Orbita. A consulta local levou 1.807 ms para 12 fontes. Com atraso simulado de 40 ms por autorização, expirou aos 2 s e terminou em 2.965 ms com prazo de 5 s. Os dois hosts ainda usam o prazo configurado de 2.000 ms. O recibo de 59da2a60 continua sem resposta da busca. A fixture com 5.000 ms passou. Evidência em Data Doc/GOAL_003_MODULAR_V4/P03_CORRECAO_EVIDENCE.json. R05 parcial.

Baseline main 2d4b19330e2981038f395168de58f7c0a8bac6e0. A retomada aprovada aplicou a alternativa Sol Medium Standard e conservou o checkpoint anterior em P03_ANTES_CORRECAO.json. Arquivos listados no checkpoint. O commit de fechamento registra o delta.

A primeira medição de callback com autorização simulada simples levou 1.091 ms. O diagnóstico reproduzível em tools/orbit/p03-knowledge-probe.mjs usa a configuração local e 12 fontes do repositório com identidade de teste. Confere igualdade de hashes dos módulos compilados nos dois diretórios dist. A versão residente dos processos depende de recibo operacional. A simulação usa consulta curta de leitura lexical, sem banco, ranqueamento semântico ou provedor externo. Em 1.807 ms houve duas preparações de catálogo (523 e 543 ms), recuperação de 494 ms e 29 autorizações. A recuperação inclui revalidações. Os tempos aninhados se sobrepõem. A resposta do broker ocupou 2.171 bytes. A entrega segue sem confirmação. As medidas locais demonstram sensibilidade ao atraso acumulado, sem identificar a fase exata do incidente real.

O prazo de 5 segundos foi aplicado somente ao processo da fixture. Concorrência 1. A simulação adicional de 40 ms por autorização acionou bridge_request_timeout com 2 segundos e passou com 5 segundos. A fixture verificou revogação em curso e rejeição de orçamento excedido. Os arquivos de configuração dos hosts indicaram 2.000 ms. O teste D13/D14 passou. O runner TS sem decorators falhou ao carregar embeddings. Com os testes compilados do Workspace passaram cinco verificações focadas de orçamento, busca, integridade e revogação. O teste de supressão tardia e a fixture de política não demonstram emissão real. O teto escolhido dá margem de 27.590 tokens sobre a medição anterior e abrange todas as revisões review-code do projeto. A política central de tentativas segue independente. Nenhuma nova revisão externa ou reinicialização nesta retomada.

Ativar de forma coordenada ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS=5000 nos hosts autorizados do Workspace e Forge. Conferir prazo em novo manifesto, limite finito de review-code no catálogo e uma tentativa idempotente autorizada. Inspecionar as duas capacidades no mesmo run. O roteiro P03_COMO_TESTAR.md inclui o diagnóstico e a inspeção histórica. A ativação demanda o procedimento operacional dos hosts fora da trilha P.

## P03 — R05 validado na revisão de 24/12/2026

Recibo ac0adda9-065f-4410-8c78-6742d9b89e80. O Workspace autorizou e emitiu context.describe (1.381 bytes) e knowledge.search (3.685 bytes) no mesmo run. A busca levou 3.932 ms. Agente, modelo, orçamento, consumo agregado, escopo e cinco eventos OAM correlacionados. Entrega ao modelo sem confirmação e consumo por ferramenta desconhecido. O Forge registrou zero arquivos alterados. Uso de 154.946 tokens em um turno dentro do limite de 220.000. Evidência em Data Doc/GOAL_003_MODULAR_V4/P03_MAINTENANCE_EVIDENCE.json. As medições anteriores de expiração permanecem históricas.

### Janela operacional autorizada e retomada de R05

Baseline main 5b4d5785e3b315bab3f7a85f5ff1975dde96ea03. Operador aprovou manutenção separada dos serviços e retomada automática. As filas estavam vazias em ambas as consultas de preparação. A configuração privada de cada API recebeu apenas ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS=5000. O Forge excedeu o primeiro prazo de inicialização de 24 s e passou pela reversão. A checagem inicial lia o supervisor. Depois da recuperação, a inspeção confirmou o parâmetro no processo filho que executa dist/main.js. Encerrei o monitor de manutenção que aguardava o supervisor. O Workspace voltou em 30,7 s. Cada API passou em /health com HTTP 200 e o diagnóstico --check-hosts confirmou os dois prazos. Para reversão coordenada, aguardar filas vazias, remover somente a chave acrescentada de api.env nos ambientes orbit-dev e orbit, reiniciar uma API de cada vez e conferir saúde e manifesto novo.

O catálogo confirmou teto de 220.000 tokens para review-code, cartão e faceta na revisão 1. A prova usou um POST idempotente, uma tentativa, acompanhamento de 120 segundos e consulta posterior por ID. O limite de tentativas do plano do servidor aparece como null. A restrição de uma chamada foi aplicada pelo cliente desta prova. GPT-6 Luna executou review-code no Forge com agente fixado e modelo manual. O manifesto registrou 5.000 ms. O uso observado somou 154.460 de entrada (125.669 em cache) e 486 de saída. O escopo do executor tem hash e zero arquivos modificados.

A CLI oficial confirmou o vínculo Workspace → Forge. A consulta em transação somente leitura correlacionou os eventos pelo manifesto, fingerprint, ator, cartão, revisão, projeto e turno. Para cada capacidade, conferir bridge_id e request_id iguais, sequência crescente, autorização antes da emissão com status ok e hash presente. A duração vai de request_received a response_emitted. Os eventos delivery_unverified não atestam entrega. O total do provedor cobre o turno. R05 exige distinguir as etapas e demonstrar emissão de ambas. A projeção SQL local do OAM (agentResolutionEventsSql e modelBudgetEventsSql do Workspace) trouxe seleção de agente e modelo, plano, uso e medição por revisão ligados ao mesmo ID. A ingestão central permanece fora desta prova.

O checkpoint da correção foi preservado em P03_ANTES_MANUTENCAO.json. A revisão real ocorreu na janela operacional antes da reabertura formal do ticket. A retomada no modelo alternativo já confirmado validou os recibos em leitura. Arquivos desta etapa conforme checkpoint. Referência de fechamento pelo commit P03 subsequente. G33 e G34 devem usar a evidência atual ao revisar R05. A cobertura histórica do Goal 001 permanece sob P15/P16.
