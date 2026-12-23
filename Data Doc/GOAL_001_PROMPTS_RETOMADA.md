# Goal 001 | Prompts para retomar o Órbita

Preparado em 23/12/2026. A matriz de 22/12 registra 62 de 67 seções validadas. Restam §§1, 32, 42, 56 e 57. Os 22 passos do fluxo integrado já têm evidência no caminho determinístico. O ramo assistido segue parcial. A contagem de seções não estima esforço ou cotas.

## Como usar

Copie um bloco por sessão na mesma máquina. Cada bloco remete às regras abaixo. Comece por P01. P02 → P03, P04 → P05 → P06 → P07 e P08 → P09 → P10 → P11 são sequências independentes entre si. P12, P13 e P14 podem ser feitos em qualquer ordem após P01. Reserve P15 e P16 para o final. Evite sessões escrevendo simultaneamente no Core, nos registros ou nos catálogos da mesma árvore. Se faltar acesso externo, registre o bloqueio e prossiga nos blocos independentes.

## Regras comuns

- Execute só o bloco indicado no repositório `/home/meada/projetos/orbit`. Confira AGENTS.md, branch, HEAD, alterações locais e a seção pertinente de `Data Doc/GOAL_001_COVERAGE_MATRIX.json`. Base anterior em main, ded17d51 com alterações locais. Confira o estado atual antes de editar.
- Original em `/home/meada/.codex/attachments/1d688a45-e6b2-4e35-8242-2a236beaf7bb/Pasted text.txt`. Consulte apenas os trechos necessários. Se indisponível, use a matriz e as evidências referenciadas. Não refaça entregas já comprovadas.
- Priorize CLI local, OKE e testes focados. Use IA somente quando necessária. Mantenha o Core agnóstico e as regras do Gastro intactas. Se mudar código compartilhado, siga o fluxo oficial de versão, projeções, catálogo, testes, DSR e conciliação. Preserve dados, alterações existentes, histórico e serviços. Sem push, descarte de alterações, inspeção visual, exposição de segredos ou ações externas com efeitos reais.
- Ao encerrar, registre o ID deste bloco em `Data Doc/PROGRESS.md`, testes, resultados, evidências, Git e o que falta. Atualize a matriz, cobertura, base de conhecimento e relatório conforme o impacto. Use provas sanitizadas. Diferencie implementação, teste isolado e operação real. Não encerre o Goal por conta de um bloco. Responda em até 15 linhas com status, alterações, testes, pendências, documentos e Git.

## P01 | Conciliar o registro pendente

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P01.
Rode node tools/orbit/cli.mjs knowledge review-plan --all --limit 100. Na pausa, shared/integrated-run-result estava desatualizado por integrated-evidence.mjs e seu teste em tools/orbit/architecture/. Revise o diff e o recibo GOAL_001_ASSISTED_REVIEW_EVIDENCE.json. Rode node --test tools/orbit/architecture/integrated-evidence.test.mjs. Concilie a revisão pelo fluxo KR oficial, preservando o histórico. Repita o plano e informe atuais, obsoletos e indisponíveis. Aceite quando o registro apontar para as fontes verificadas. Não aprove outros grupos sem revisão.
```

## P02 | Diagnosticar a consulta lexical MCP

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P02.
Investigue Invalid knowledge query do run d87240dd-31ca-46c8-90bc-41cd89180ee8 em packages/orbit-core/src/execution/context-bridge-mcp.ts e context-bridge-knowledge.spec.ts. Compare o esquema anunciado com query, limite em bytes UTF-8 e maxResults do binding. Teste acentos, vazio, limite omitido e fronteiras. Corrija divergências comprovadas e torne os motivos distinguíveis sem registrar a consulta. Preserve limites, escopo e autorização. Aceite com casos válidos e inválidos cobertos. Se faltarem argumentos históricos, registre a causa original como indeterminada.
```

## P03 | Validar o caminho assistido após P02

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P03 após P02.
Verifique se já existe prova completa. Se necessário, faça uma única revisão autorizada e somente leitura pelo Workspace → Forge, com orçamento limitado, chave idempotente nova e o cartão 9b71b4ff-7bb9-4392-aa81-afa9ba10aae8 se ainda compatível. Solicite context.describe e knowledge.search com consulta curta válida. Use node tools/orbit/cli.mjs architecture-run inspect --run-id UUID --actor-bootstrap --assisted. Confirme no mesmo run autorização, emissão por capacidade, agente, modelo, orçamento, uso, escopo e OAM. Preserve o recibo anterior. Separe emissão, entrega e consumo. Não force falha ou escalonamento. Registre o que ficou sem prova.
```

## P04 | Resolver módulos no Diff Analyzer

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P04, §32.
Revise tools/orbit/diff-module-targets.mjs e diff-analysis.mjs com GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json. Cubra resolução de pacotes, exports, aliases, configuração TypeScript, escapes e caminhos ambíguos. Compare com a resolução efetiva em fixtures isoladas. Não execute módulos analisados nem atravesse limites de leitura. Aceite com alvo e proveniência para casos inequívocos e motivo explícito de revisão para casos inseguros.
```

## P05 | Analisar efeitos e contratos

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P05 após P04, §32.
Parta de GOAL_001_DIFF_INITIALIZATION_EVIDENCE.json e GOAL_001_DIFF_MULTI_NAMESPACE_EVIDENCE.json. Trate ordem e efeitos da inicialização, acessos e chamadas dinâmicas, receptores, namespaces acima dos limites e contratos em execução. Use análise estática e testes de comportamento em fixtures controladas. Aceite quando mudanças de comportamento forem detectadas e incertezas forem encaminhadas à revisão sem promoção automática.
```

## P06 | Revisar os grupos de identidade visual

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P06 após P05, §32.
Recupere o recorte original de identidade visual a partir da matriz e de GOAL_001_DIFF_RELOCATION_EVIDENCE.json. Reconte os 29 grupos e quatro candidatos históricos a relocação. Para cada grupo registre símbolos, origem, destino, impacto, contratos, testes e decisão. Separe mudanças posteriores. Não altere a interface nem presuma equivalência por nome ou hash. Aceite com todos os grupos rastreados, inclusive os que exigem revisão.
```

## P07 | Integrar o resultado do Diff Analyzer

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P07 após P06, §32.
Rastreie a saída real de impact até PCE, DSR, Validation Engine, OKE e Integration Gate. Corrija lacunas de consumo. Teste um caso seguro e outro ambíguo, incluindo seleção de testes, riscos, migrações e projeções. Demonstre que a decisão usa a mesma revisão de origem e que casos incertos impedem promoção indevida. Reavalie §32 com evidências e registre os limites restantes.
```

## P08 | Correlacionar operações assíncronas

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P08, §42.
Parta de GOAL_001_TELEMETRY_THREAD_CPU_EVIDENCE.json. Rastreie contexto de correlação em filas, workers, tentativas e callbacks. Corrija perdas de vínculo entre operação, tentativa, produto e execução. Teste concorrência, sobreposição, erro e cancelamento. Aceite com eventos atribuíveis sem duplicação e métricas compartilhadas identificadas como agregadas quando não houver medição individual confiável.
```

## P09 | Medir recursos externos e GPU

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P09 após P08, §42.
Consulte GOAL_001_RUNTIME_RESOURCE_TELEMETRY_EVIDENCE.json. Verifique quais métricas de CPU, memória, GPU e serviços externos são realmente acessíveis aos provedores habilitados. Integre as disponíveis ao OAM com unidade, origem e janela. Reutilize recibos de embeddings válidos. Teste ausência de GPU, indisponibilidade e operações simultâneas. Não instale drivers nem force GPU. Aceite quando ausência de medição for distinguível de zero e não houver dupla contagem.
```

## P10 | Completar a retenção de telemetria

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P10 após P09, §42.
Parta de GOAL_001_LOSS_RETENTION_EVIDENCE.json e GOAL_001_RETENTION_BATCH_EVIDENCE.json. Inventarie fontes fora das sete tabelas e do diário SQLite já tratados. Defina ou reutilize políticas de retenção e agregação para cada fonte aplicável. Teste lotes limitados, expiração, deduplicação, preservação de evidências e isolamento em banco temporário. Use apenas simulação nos ambientes existentes. Aceite com cobertura por fonte e exceções justificadas.
```

## P11 | Validar falhas e recuperação

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P11 após P10, §42.
Simule em fixtures falha do banco, falha do diário, indisponibilidade simultânea, sobrecarga e retomada. Nunca interrompa serviços reais. Verifique limites de memória, sinalização de perdas, repetição idempotente e ausência de dados sensíveis. Corrija lacunas. Aceite quando eventos recuperáveis forem reproduzidos uma vez e perdas irrecuperáveis ou desconhecidas estiverem explícitas, sem prometer durabilidade inexistente.
```

## P12 | Verificar gateways e Cloudflared

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P12, §42.
Identifique gateways e túneis já configurados. Use somente consultas de saúde autorizadas e sem efeitos externos. Correlacione disponibilidade, latência, falhas e origem no OAM. Não abra túneis, publique endpoints nem altere DNS. Separe fixtures de evidências operacionais por serviço. Registre como bloqueado o que não puder ser observado e indique a condição exata para repetir a verificação.
```

## P13 | Verificar o transporte de migração de credenciais

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P13, §42.
Localize o transporte administrativo de migração de credenciais. Teste o caminho real em ambiente isolado com credenciais sintéticas, autorização, recusa de acesso, idempotência e recuperação. Confira telemetria sanitizada na origem e destino. Não copie credenciais reais nem faça migração operacional. Aceite com rastreabilidade e ausência de segredos nos recibos. Separe prova isolada de homologação operacional.
```

## P14 | Verificar Rumo e OLX

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P14, §42.
Verifique a saúde da integração OLX no Rumo por operação autorizada de leitura. Confira correlação no OAM, validade da sessão e alerta de expiração. Teste expiração em fixture sem invalidar sessão existente. Não publique anúncios, envie mensagens, exporte cookies ou automatize CAPTCHA e segundo fator. Se exigir autenticação humana, registre o ponto de retomada e conclua as verificações locais. Diferencie recibos reais de simulações.
```

## P15 | Revalidar arquitetura e produtos

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P15 após revisar os resultados P01–P14, inclusive bloqueios.
Rode shared check, catalog --functional --verify, knowledge review-plan --all --limit 100 e observability verify --hours 1 --actor-bootstrap via node tools/orbit/cli.mjs. Execute node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings e node tools/orbit/architecture/generate-diagrams.mjs --check-projection. Verifique o DSR vigente, Core, Forge, Workspace, Rumo e Gastro. Mapeie os oito diagramas originais aos fluxos atuais e confira console, mapa, dashboard e contexto por testes funcionais. Revalide as 22 etapas sem misturar execuções. Registre divergências, corrija regressões e atualize a cobertura real de §§1, 32, 42 e 52.
```

## P16 | Consolidar e decidir o encerramento

```text
Em /home/meada/projetos/orbit, siga as Regras comuns de Data Doc/GOAL_001_PROMPTS_RETOMADA.md. Execute só P16 após P15, §§53–57.
Consolide os resultados em Data Doc/GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md, ORBITA_KNOWLEDGE_BASE.md, COVERAGE_REPORT.md, PROGRESS.md e GOAL_001_COVERAGE_MATRIX.json. Preserve histórico, atualize o roteiro de homologação e vincule evidências, testes, limitações e Git. Recalcule a cobertura e confira cada critério do §56. Encerre somente com prova dos requisitos aplicáveis. Se houver pendências, deixe o status parcial e liste apenas o que falta com o respectivo bloco. Entregue a síntese do §57 em até 15 linhas.
```
