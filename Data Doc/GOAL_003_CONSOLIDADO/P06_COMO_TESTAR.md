# P06 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P06_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Reproduzir o recorte histórico de R10
- Modo: cli
- Local/comando/rota: node scripts/p06-replay.mjs
- Critérios: R10
- Pré-condições:
  - Raiz do monorepo, Git com d2c63cd9 e ded17d51, Node 24.20.0 e TypeScript 5.9.3 instalado em forge/app.

Passos:
1. Confirmar as versões com node -v e node -p "require('./forge/app/node_modules/typescript/package.json').version".
2. Executar node scripts/p06-replay.mjs.
3. Conferir os grupos 1, 3, 5 e 7 e as demais linhas em Data Doc/GOAL_003_CONSOLIDADO/P06_CONCILIACAO.md.

**Esperado:** R10 OK, 29 grupos, 4 candidatos e 4 módulos. Qualquer divergência deve falhar.
**Observado:** Correspondência exata com 249af1f24ad9136e29bfe63a998937b369888cf0892ae633fc04c86d9f05e90b. Todos os 29 grupos identificados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P06_REPRODUCAO.json

## 2. Testar vínculos e regras locais sem inspeção visual
- Modo: fixture
- Local/comando/rota: scripts/p06-bindings.cjs e workspaces/workspace-branding.spec.ts
- Critérios: R10
- Pré-condições:
  - Na raiz, Bash, Node 24.20.0, dependências nativas com tsx nos quatro apps e loopback local disponível.

Passos:
1. Usar somente fixtures. O procedimento dispensa provedores, DNS externo e banco real.
2. fixture="$PWD/scripts/p06-bindings.cjs"; for d in forge workspace products/rumo products/gastro-oceanica; do (cd "$d/app" && node_modules/.bin/tsx --tsconfig apps/api/tsconfig.json --test --test-concurrency=1 apps/api/src/workspaces/workspace-branding.spec.ts "$fixture") || break; done
3. Conferir o resumo de cada runtime e a seção de autorização na conciliação.

**Esperado:** Por runtime, 9 testes de produto e 5 de vínculo passam, sem falhas nem skips.
**Observado:** 56 aprovações em quatro runtimes, em duas rodadas seriais. Nenhuma falha ou skip.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P06_VERIFICACAO.json
