# Integração auxiliar do Diff Analyzer

## Integração auxiliar do Diff Analyzer

A etapa auxiliar foi validada em 935062cb com as alterações registradas no recibo. A CLI produziu o mesmo impactDigest para impact, PCE, DSR, Validation Engine e OKE. O Gate em Git isolado aprovou o candidato simples e bloqueou a importação dinâmica ambígua, mesmo após as verificações passarem. Os 153 testes focados passaram em série. P06/R10 segue parcial. O aceite de P07 e a liberação de G12 dependem do fluxo oficial V4. Relatório em Data Doc/GOAL_003_MODULAR_V4/GOAL_AUX_INTEGRACAO_DIFF_RELATORIO.md.

## Escopo e decisões

O pedido do operador autorizou uma etapa independente com GPT-6.2 Sol High Standard. O P05 validado fornece o analisador. O P06 precisa da identidade histórica dos grupos. O controlador aceita somente IDs do manifesto em finish. O fechamento auxiliar usa o checkpoint próprio e o estado oficial gravado no início. O relatório identifica trabalho reutilizável na etapa P07.

O catálogo já selecionava testes, seguia dependências e registrava migrações e projeções. O PCE já associava fontes afetadas aos registros do OKE. A chave anterior da verificação usava o comando e as fontes, o que permitia reutilizar um relatório de outra base com comandos iguais. A inspeção DSR escolhia escopo a partir dos registros solicitados. A decisão de integração não tratava a incerteza de módulos computados na seleção afetada.

Agora o catálogo calcula um SHA-256 sobre o resultado estrutural, caminhos, dependências, projeções, testes, verificações, impacto de modelos e cobertura conservadora. A inspeção DSR aceita --files e --base. A promoção fornece a mesma análise ao PCE e à DSR mesmo com lista vazia de registros. A sessão de verificação inclui o digest na chave, no cache e no recibo. O importador compara a revisão com a execução e revalida a procedência durante a leitura. O Gate exige o digest recalculado sobre o candidato e impede avanço com análise parcial ou módulos ambíguos no escopo. O recibo anterior ao novo campo precisa de nova verificação para autorizar a integração.

## Como conferir

Com Node, Git e dependências do Forge instalados, executar na raiz em série. Para reproduzir os valores do checkout, usar a base 935062cb6739168a9549753b238f95f920afa6ab e as 12 fontes do recibo sobre ela, incluindo o arquivo novo. Em outra revisão comparar a igualdade entre os resultados da mesma execução.

```sh
node tools/orbit/cli.mjs impact --files tools/orbit/catalog.mjs,tools/orbit/catalog.test.mjs,tools/orbit/cli.mjs,tools/orbit/desired-state.mjs,tools/orbit/desired-state.test.mjs,tools/orbit/impact-evidence.mjs,tools/orbit/integration-gate.mjs,tools/orbit/integration-gate.test.mjs,tools/orbit/knowledge-impact.mjs,tools/orbit/knowledge.mjs,tools/orbit/verification-runtime.mjs,tools/orbit/verify.mjs
node tools/orbit/cli.mjs pce inspect --files tools/orbit/catalog.mjs,tools/orbit/catalog.test.mjs,tools/orbit/cli.mjs,tools/orbit/desired-state.mjs,tools/orbit/desired-state.test.mjs,tools/orbit/impact-evidence.mjs,tools/orbit/integration-gate.mjs,tools/orbit/integration-gate.test.mjs,tools/orbit/knowledge-impact.mjs,tools/orbit/knowledge.mjs,tools/orbit/verification-runtime.mjs,tools/orbit/verify.mjs
node tools/orbit/cli.mjs dsr inspect --files tools/orbit/catalog.mjs,tools/orbit/catalog.test.mjs,tools/orbit/cli.mjs,tools/orbit/desired-state.mjs,tools/orbit/desired-state.test.mjs,tools/orbit/impact-evidence.mjs,tools/orbit/integration-gate.mjs,tools/orbit/integration-gate.test.mjs,tools/orbit/knowledge-impact.mjs,tools/orbit/knowledge.mjs,tools/orbit/verification-runtime.mjs,tools/orbit/verify.mjs
node tools/orbit/cli.mjs check --files tools/orbit/catalog.mjs,tools/orbit/catalog.test.mjs,tools/orbit/cli.mjs,tools/orbit/desired-state.mjs,tools/orbit/desired-state.test.mjs,tools/orbit/impact-evidence.mjs,tools/orbit/integration-gate.mjs,tools/orbit/integration-gate.test.mjs,tools/orbit/knowledge-impact.mjs,tools/orbit/knowledge.mjs,tools/orbit/verification-runtime.mjs,tools/orbit/verify.mjs
nice -n 15 timeout 100s node --max-old-space-size=384 --test --test-concurrency=1 tools/orbit/integration-gate.test.mjs tools/orbit/verify.test.mjs tools/orbit/desired-state.test.mjs tools/orbit/knowledge.test.mjs tools/orbit/catalog.test.mjs tools/orbit/diff-analysis.test.mjs tools/orbit/dsr-dispatch.test.mjs tools/orbit/dsr-telemetry.test.mjs
```

O CLI real produziu 7b7f0cfb2f41fcef7c567453e139b425f544d1441186a642a0013013475023db. O OKE registrou observed, a DSR retornou DECLARATION_SELF_CHECK e a validação planejou plugin-compatibility, orbit-tooling com 62 testes de ferramentas selecionados. O comando de testes focados executou 153 testes em 12519 ms de parede. O catálogo, as projeções e os checks de aplicação foram exercitados em fixtures. Os hashes Git dos repositórios temporários variam a cada execução. Conferir a igualdade dentro de cada caso.

Na fixture segura, os testes reais do projeto temporário, a importação, a revisão e o Gate aprovaram a árvore staged. Na ambígua, as verificações passaram e o Gate recusou a árvore por computed-module-review. As provas incluem adulteração do relatório, base Git diferente com comandos iguais, conteúdo divergente do índice, revogação de recibos desatualizados, análise incompleta, destinos ambíguos e importações além da amostra. A fixture de migração verificou migration-review, projeção e seleção de typecheck e testes de unidade. A autoridade da implantação real e a avaliação das migrações em banco permanecem externas à fixture.

## Referências

O arquivo GOAL_AUX_INTEGRACAO_DIFF_EVIDENCE.json contém medições, revisões e hashes. O inventário de arquivos está em GOAL_AUX_INTEGRACAO_DIFF_CHECKPOINT.json. Ferramentas locais em tools/orbit. A conclusão oficial de R11 requer a etapa P07 após resolução de R10. A próxima condição de retomada do programa é recuperar o snapshot com vínculos dos grupos ou deliberar sobre o critério histórico no controlador.
