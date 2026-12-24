# Goal auxiliar — Integrar o Diff Analyzer com evidências atuais

## Autorização e limites

Etapa independente criada a pedido do operador para avançar enquanto P06/R10 permanece parcial. Modelo GPT-6.2 Sol (gpt-6.2-sol), High, Standard, em execução serial. A execução começa após seleção manual e confirmação do operador. Sem subagentes automáticos.

A etapa usa o P05 validado e o estado atual do repositório como entradas. O checkpoint P06 permanece parcial, e P07 continua sujeito à dependência forte estabelecida no manifesto. Este Goal não atribui identidade histórica aos 29 grupos nem altera o manifesto, o critério R10 ou checkpoints existentes. A aceitação oficial de P07 e a liberação de G12 seguem o controlador V4.

## Objetivo

Verificar e, quando houver lacuna comprovada, implementar o consumo da mesma revisão do resultado real de `impact` por PCE, DSR, Validation Engine, OKE e Integration Gate. Reaproveitar implementações e recibos ainda válidos. Preserve os contratos e mecanismos de segurança existentes.

## Execução

1. Consultar AGENTS.md, GOAL_003_PRINCIPAL.md, o checkpoint P05, o relatório P06 e os arquivos e catálogos diretamente pertinentes à integração. Observar branch, HEAD e alterações locais antes de editar.
2. Identificar entradas, consumidores e testes reais usando Orbit CLI, impact, OKE, catálogos e hashes. Distinguir implementação existente, ausência de integração e evidência vencida. Registrar o resultado sem fazer uma auditoria geral.
3. Implementar apenas as lacunas comprovadas da integração, preservando comportamentos existentes. Seguir o fluxo oficial de pacotes, versões e projeções se alterar fontes compartilhadas. Manter as decisões ambíguas em revisão e impedir promoção indevida.
4. Executar verificações determinísticas focadas para um caso seguro e um ambíguo. Correlacionar a mesma revisão entre consumidores, migrações, projeções, testes, riscos e decisões do gate. Registrar cobertura efetivamente obtida e limitações.
5. Atualizar documentação em Data Doc/ e documentação existente pertinente. Produzir GOAL_AUX_INTEGRACAO_DIFF_RELATORIO.md, GOAL_AUX_INTEGRACAO_DIFF_EVIDENCE.json e GOAL_AUX_INTEGRACAO_DIFF_CHECKPOINT.json neste diretório. Registrar baseline Git, hashes, comandos, saídas resumidas, decisões, testes, pendências, arquivos e instruções concretas de checagem. Distinguir fixture de operação real e declarar P06/R10 parcial enquanto faltarem evidências históricas.
6. Verificar o resultado e registrar o checkpoint como validado, parcial ou bloqueado com causa e condição de retomada. Após fechamento, aplicar a instrução Git do operador e informar o próximo modelo. Parar antes de iniciar outra etapa.

## Aceite da etapa auxiliar

Os cinco consumidores usam a revisão demonstrada pelo resultado de impact. Os cenários seguro e ambíguo têm evidências reproduzíveis. Não declarar o aceite de P07, R10 ou G12 com base apenas neste Goal. Se algum consumidor ou verificação estiver indisponível, preservar o resultado parcial e apresentar o ponto exato pendente.
