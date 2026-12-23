# P12 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P12_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Consultar OAM operacional sem efeitos externos
- Modo: cli
- Local/comando/rota: raiz do monorepo; node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 24
- Critérios: R18
- Pré-condições:
  - Acesso local autorizado ao OAM e bootstrap do ator disponível.
  - Consulta limitada a dados de observabilidade; não iniciar processos ou alterar configuração externa.

Passos:
1. Executar `node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 24`.
2. Conferir status e latência das quatro fontes, número de conexões instrumentadas/observadas e amostras por componente.
3. Tratar zero amostras como ausência de observação, sem inferir saúde ou indisponibilidade.

**Esperado:** Fontes, amostras e status/latência/falhas de gateways e Cloudflared correlacionados com origem; lacunas identificadas explicitamente.
**Observado:** Consulta disponível; quatro fontes responderam (1678/767/591/504 ms), nove relações instrumentadas, zero conexões e zero observações de componente. Estado operacional dos gateways e Cloudflared não comprovado.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P12_EVIDENCE.json

## 2. Rodar fixtures focais existentes
- Modo: fixture
- Local/comando/rota: forge/app; cloudflare-tunnel.spec.ts e execution.integration.spec.ts
- Critérios: R18
- Pré-condições:
  - Dependências locais Forge instaladas.
  - Fixture PostgreSQL isolada com configuração válida; nenhum banco de produto ou serviço real deve ser alterado.

Passos:
1. Executar `cd forge/app && TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/cloudflare-tunnel/cloudflare-tunnel.spec.ts apps/api/src/execution/execution.integration.spec.ts`.
2. Separar fixtures sintéticas de Cloudflared de qualquer evidência de saúde operacional.
3. Se falhar na conexão PostgreSQL, corrigir apenas o setup isolado e repetir esta suíte focal.

**Esperado:** Fixtures determinísticas aprovadas; caso PostgreSQL conectado ao cluster temporário e encerrado sem afetar bancos de produto.
**Observado:** 24 aprovados, 4 ignorados, 1 falha de conexão SCRAM porque a senha do cliente não era string; duração 65137 ms.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P12_EVIDENCE.json

## Bloqueios / como retomar
- The authenticated OAM query returns zero component observations and zero observed connections for the 24-hour interval; local preflight is not a probe of these components. The focused PostgreSQL integration fixture cannot connect because the configured password value is missing or non-string. — escopo R18 gateway and Cloudflared operational correlation; PostgreSQL-backed focused integration case; retomar quando When an authorized, current, read-only OAM sample for forge_gateway/workspace_gateway/cloudflare_ready is available with source and status/latency/failure fields, and the isolated test PostgreSQL setup supplies a textual password, rerun only the OAM query and focused fixture command. Do not start a tunnel or mutate DNS.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P12_EVIDENCE.json
