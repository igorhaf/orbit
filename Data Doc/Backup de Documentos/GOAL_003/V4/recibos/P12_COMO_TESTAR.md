# P12 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P12_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Confirmar correlação OAM dos gateways
- Modo: cli
- Local/comando/rota: raiz do monorepo; node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 24
- Critérios: R18
- Pré-condições:
  - Bootstrap autorizado para leitura OAM.
  - Ter executado a leitura signed Forge probe ou existir tráfego gateway recente; não iniciar túnel.

Passos:
1. Executar `node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 24`.
2. Conferir produto, componente, eventos, falhas, knownDurations e averageDurationMs para `workspace_gateway` e `forge_gateway`.
3. Interpretar o 404 da leitura com UUID inexistente como rejeição esperada e transporte respondente, sem afirmar leitura de run real.

**Esperado:** Amostras atuais dos dois gateways atribuídas à origem, com status/falha e duração; conexões persistentes permanecem distintas.
**Observado:** 2026-12-24 16:11:58 UTC: Forge workspace_gateway 3 eventos/0 falhas/média 92 ms; Workspace forge_gateway 2 eventos/2 falhas esperadas/média 597 ms; 5 métricas/eventos totais, 0 conexões persistentes.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P12_EVIDENCE.json

## 2. Gerar uma amostra assinada read-only de forge_gateway
- Modo: cli
- Local/comando/rota: raiz do monorepo; `node tools/orbit/p12-gateway-probe.mjs --confirm-read-only`
- Critérios: R18
- Pré-condições:
  - Workspace ROOT verificado, projeto mapeado e gateway Forge configurado.
  - A chamada cria nonce anti-replay e recibo OAM; usa UUID sintético inexistente, sem ler conteúdo ou criar run.

Passos:
1. Executar `node tools/orbit/p12-gateway-probe.mjs --confirm-read-only`.
2. Conferir somente componente, HTTP status e indicação de UUID sintético inexistente.
3. Executar a consulta OAM da etapa anterior após o flush do coletor.

**Esperado:** Uma resposta 404 esperada para o recurso sintético e um recibo OAM forge_gateway; nenhum run ou conteúdo de usuário alterado/lido.
**Observado:** HTTP 404 esperado; conteúdo descartado, run não criado; OAM agregado registra 2 eventos do componente forge_gateway com origem Workspace.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P12_EVIDENCE.json

## 3. Conferir estado real de Cloudflared
- Modo: cli
- Local/comando/rota: raiz do monorepo; `node tools/orbit/cli.mjs preflight --state --live-health` e `pgrep -x cloudflared`
- Critérios: R18
- Pré-condições:
  - Bootstrap local read-only disponível.
  - Não habilitar plugin nem iniciar processo.

Passos:
1. Executar preflight autenticado local.
2. Verificar ciclo de vida do `cloudflare-tunnel` em Forge.
3. Executar busca read-only por processo `cloudflared`.

**Esperado:** Estado explicitamente desativado/ausente classificado como N/A; nenhuma inferência de readiness.
**Observado:** Forge plugin instalado, enabled=false e configuredEnabled=false; processo ausente. Workspace/Gastro/Rumo não têm o plugin instalado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P12_EVIDENCE.json

## 4. Rodar fixtures e typecheck focais
- Modo: fixture
- Local/comando/rota: forge/app; cloudflare-tunnel.spec.ts e execution.integration.spec.ts; API tsconfig
- Critérios: R18
- Pré-condições:
  - Dependências Forge existentes.
  - PostgreSQL temporário isolado em socket Unix e segredo sintético apenas no processo.

Passos:
1. Executar a suíte focal com o cluster temporário e variáveis sintéticas conforme o recibo.
2. Executar `./forge/app/apps/api/node_modules/.bin/tsc -p ./forge/app/apps/api/tsconfig.json --noEmit`.
3. Encerrar o PostgreSQL temporário; não iniciar Cloudflared.

**Esperado:** Fixtures e TypeScript sem falhas, incluindo recibo synthetic workspace_gateway.
**Observado:** 40 aprovados, 0 falhas, 1 ignorado; typecheck --noEmit passou.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P12_EVIDENCE.json
