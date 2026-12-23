# P05 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P05_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Ordem de inicialização, efeitos e contrato de telemetria
- Modo: cli
- Local/comando/rota: raiz do monorepo, tools/orbit/diff-analysis.test.mjs e tools/orbit/architecture-observation.test.mjs
- Critérios: R08, R09
- Pré-condições:
  - Node.js, TypeScript e dependências locais do Forge disponíveis.
  - As fixtures são executadas em diretórios temporários ou VM controlada, sem serviço real.

Passos:
1. Executar node --test tools/orbit/diff-analysis.test.mjs tools/orbit/architecture-observation.test.mjs.
2. Conferir os cenários runtime initialization order, import and reexport dependency order e dynamic reads, bound receivers and computed public member names.
3. Conferir os cenários configured aliases, signature-only initializer effects e cycle and hop exhaustion, além dos casos multi-member namespace.

**Esperado:** 85 pass, 0 fail; ordem e efeitos divergentes observados; razões de revisão e contadores aceitos pelo validador Forge.
**Observado:** 85 pass, 0 fail. Mudanças observadas em fixtures; payloads do DA aceitos pelo validador Forge local.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P05_EVIDENCE.json

## 2. Revisão de conhecimento local
- Modo: cli
- Local/comando/rota: raiz do monorepo, OKE
- Critérios: R08, R09
- Pré-condições:
  - Artefatos P05 e registros imutáveis locais disponíveis.

Passos:
1. Executar node tools/orbit/cli.mjs knowledge review-plan --all --limit 100.
2. Conferir que os quatro registros compartilhados atualizados não estão entre os grupos stale.
3. Consultar P05_EVIDENCE.json para os digests e recibos das quatro entregas.

**Esperado:** Registros compartilhados P05 atuais; catálogos vinculados ao P02 e demais pendências explícitos.
**Observado:** 21 atuais, 8 stale, zero indisponíveis; quatro registros compartilhados conciliados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P05_EVIDENCE.json
