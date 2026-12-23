# P12 — Verificar gateways e Cloudflared

Estado parcial. Modelo GPT-6 Luna (`gpt-6-luna`), High, Standard. Baseline `main/087d90686ce1ba859c0bfa350c5ee1b990e87cee`; havia alterações locais anteriores, preservadas.

## Resultado

A consulta OAM autenticada e read-only de 24 horas respondeu para Forge, Workspace, Rumo e Gastro, com leituras de 1678, 767, 591 e 504 ms. Há nove relações instrumentadas, nenhuma conexão observada e zero eventos de componente na janela. Portanto, foi possível comprovar disponibilidade das fontes de consulta, mas não observar estado, latência ou falhas de `forge_gateway`, `workspace_gateway` ou `cloudflare_ready`. Zero eventos não equivale a serviço saudável ou indisponível.

O preflight local autenticado consultou os quatro runtimes: APIs responderam HTTP 200 em 12, 10, 10 e 9 ms. As quatro verificações de UI expiraram em quatro segundos; o estado agregado foi BLOCK/runtimeHealth divergent. A busca read-only de processo não encontrou `cloudflared`. Essas observações não substituem probes dos componentes. Nenhum túnel, processo ou endpoint foi iniciado ou publicado, e DNS não foi alterado.

As fixtures focais de Cloudflared e execução terminaram em 24 aprovados, 4 ignorados e 1 falha. A falha ocorreu na conexão PostgreSQL da fixture de integração (`SCRAM ... client password must be a string`). As fixtures de adaptador/process manager demonstram comportamento sintético, não disponibilidade real. Não foi alterado código de produto nesta etapa.

## Critério e bloqueio

R18 permanece parcial. Para completar, OAM precisa receber amostras atuais autorizadas de gateway e Cloudflared com estado, latência/falha, origem e janela; a suíte de integração precisa de configuração isolada válida que forneça senha textual ao PostgreSQL temporário. Depois, repetir apenas a query OAM read-only e a suíte focal, sem iniciar/tocar serviços reais.

## Git e arquivos

Referência de baseline: `087d90686ce1ba859c0bfa350c5ee1b990e87cee`; branch `main`. Sem commit criado durante a prova. Arquivos P12: `P12_EVIDENCE.json`, `P12_RELATORIO.md`, `P12_CHECKPOINT.json`, `P12_COMO_TESTAR.md`, além da atualização solicitada na regra Git de `GOAL_003_PRINCIPAL.md` e dos registros aditivos em `PROGRESS.md`, `ORBITA_KNOWLEDGE_BASE.md`, `COVERAGE_REPORT.md` e `GOAL_001_COVERAGE_MATRIX.json`. Alterações de outros Goals foram preservadas.
