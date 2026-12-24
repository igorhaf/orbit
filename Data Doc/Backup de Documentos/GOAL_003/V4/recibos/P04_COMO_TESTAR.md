# P04 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P04_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Resolução TypeScript e limites de leitura
- Modo: cli
- Local/comando/rota: raiz do monorepo
- Critérios: R06, R07
- Pré-condições:
  - Node.js e TypeScript locais instalados.

Passos:
1. Executar node --test tools/orbit/diff-analysis.test.mjs.
2. Conferir os dois testes configured aliases e configured resolution refuses.
3. Consultar node tools/orbit/cli.mjs knowledge review-plan --all --limit 100.

**Esperado:** 66 pass, 0 fail; alvo TypeScript observado; casos inseguros em revisão; três registros KR compartilhados atuais.
**Observado:** 66 pass, 0 fail; três registros atualizados, 21 atuais,8 stale e 0 indisponíveis; catálogo prod e P02 permanecem pendentes.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P04_EVIDENCE.json
