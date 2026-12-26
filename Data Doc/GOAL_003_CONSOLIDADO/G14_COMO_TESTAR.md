# G14 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G14_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T14 · Exercitar o algoritmo e a renderização do comparador
- Modo: cli
- Local/comando/rota: node --import ./forge/app/node_modules/tsx/dist/loader.mjs --test packages/orbit-ui/src/lib/json-tree-diff.spec.ts
- Critérios: T14
- Pré-condições:
  - Na raiz do monorepo DEV, usar Node e dependências locais instaladas. Rodar os comandos em série.

Passos:
1. Executar o comando para conferir inclusão, remoção, null, tipos, listas, reordenação, chaves distintas e texto.
2. Executar node --test tools/orbit/json-tree-comparison.test.mjs e conferir a renderização React dos controles e do ancestral recolhido.
3. Para inspeção visual futura em navegador autorizado, abrir um cartão em Workspace, expandir Histórico de alterações, escolher duas revisões e usar Comparar versões. Conferir expansão sincronizada, filtros, pesquisa, anterior/próxima e JSON bruto em larguras móvel e desktop.

**Esperado:** Controles sincronizados e diferenças acessíveis, com ancestral alterado identificado mesmo recolhido.
**Observado:** Quatro casos do algoritmo e um teste de renderização passaram. Interação e contraste no navegador aguardam ambiente autorizado.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json

## Bloqueios / como retomar
- Navegador interativo desautorizado neste host após travamento. A renderização SSR não prova interação, sincronização de rolagem, responsividade ou contraste. Executar T14 em ambiente autorizado. — escopo T14 interativo; retomar quando Ambiente de navegador autorizado e execução visual registrada. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json
- A API de revisões consulta CVM com autorização do quadro e nega cartões do cofre. G13 fornece adaptador experimental fora do host, ainda sem integração operacional com Workspace. As ligações de EVR, commit, tag, repositório, HCE e PCE dependem da montagem e das integrações previstas em G16/G18. Não declarar integrações operacionais. — escopo Integração de histórico de execução; retomar quando Host e integrações G16/G18 disponíveis e autorizados. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json
