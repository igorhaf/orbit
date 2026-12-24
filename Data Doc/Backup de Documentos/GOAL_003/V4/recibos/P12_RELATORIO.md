# P12 — Verificar gateways e Cloudflared

Estado validado no escopo observável. Modelo GPT-6 Luna (`gpt-6-luna`), High, Standard. Baseline `main/9ae491fedc6372ee8f05134cc87bed4eadbba13e`; alterações locais preexistentes preservadas.

## Resultado

A consulta OAM autenticada e read-only de 24 horas em 2026-12-24 16:28:10 UTC respondeu para Forge, Workspace, Rumo e Gastro (1002, 205, 177 e 194 ms). A agregação recebeu 12 eventos de componente: Forge `workspace_gateway` 7 eventos/1 falha, média 91 ms; Workspace `forge_gateway` 5 eventos/2 falhas, média 500 ms. As falhas incluem somente probes de desenvolvimento: um payload sem email ROOT (400) e dois `run_read` de UUIDs inexistentes (404); não são falhas das probes finais. O probe dedicado atual retornou HTTP 200 nos dois sentidos. Há nove relações instrumentadas e zero conexões persistentes observadas.

O preflight local autenticado consultou os quatro runtimes: APIs responderam HTTP 200; Dev/Gastro Web responderam e Workspace/Rumo Web expiraram em quatro segundos, mantendo `runtimeHealth=divergent`. O catálogo ativo do Forge mostrou `cloudflare-tunnel` instalado, porém desativado e configurado como desativado; não há processo `cloudflared`. Portanto `cloudflare_ready` não tem alvo ativo e é N/A nesta configuração, não saudável por inferência. O runtime-health consulta `/health`, não substitui as medições dos gateways. Nenhum túnel, processo ou endpoint foi iniciado ou publicado, e DNS não foi alterado.

As fixtures focais de Cloudflared e execução passaram com PostgreSQL temporário isolado (trust em socket Unix, sem rede) e `ORBIT_SECRET_KEY` sintética exclusiva da execução: 40 aprovados, 0 falhas e 1 ignorado; duração 12,2 s. A repetição eliminou a falha anterior de configuração SCRAM e confirmou as fixtures PostgreSQL. As fixtures de adaptador/process manager demonstram comportamento sintético, não disponibilidade real. Não foi alterado código de produto nesta etapa.

## Critério e bloqueio

R18 validado com probes dedicados: Forge e Workspace expõem `gateway_health`, autenticado por HMAC e `monitoring.read`, que retorna só schema/componente/status/runtime/horário; Forge também informa o booleano `cloudflareTunnelEnabled`. `tools/orbit/p12-gateway-probe.mjs --confirm-read-only` chama ambos os gateways e registra recibos nos coletores da origem. As duas chamadas finais retornaram HTTP 200 e `available`; o Forge reportou Cloudflare desativado. Corrigi também a chamada OAM Forge→Workspace para passar `INTEGRATION_OBSERVER`. A suíte local (40/0/1) e os typechecks Forge/Workspace passaram. Os processos ativos recarregaram pelo watcher existente, sem restart manual.

## Git e arquivos

Referência de baseline: `9ae491fedc6372ee8f05134cc87bed4eadbba13e`; branch `main`; sem commit ou push. Código: `forge/app/apps/api/src/main.ts` e teste focal `forge/app/apps/api/src/execution/execution.integration.spec.ts`; probe reproduzível `tools/orbit/p12-gateway-probe.mjs`. Documentação e checkpoint P12, `PROGRESS.md`, `ORBITA_KNOWLEDGE_BASE.md`, `COVERAGE_REPORT.md` e matriz atualizados. Alterações preexistentes fora de P12 preservadas.
