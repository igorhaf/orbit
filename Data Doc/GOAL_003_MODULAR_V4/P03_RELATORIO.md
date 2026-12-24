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
