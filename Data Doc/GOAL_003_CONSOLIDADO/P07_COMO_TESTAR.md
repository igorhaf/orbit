# P07 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P07_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Comparar a origem no CLI, PCE, DSR, OKE e validação
- Modo: cli
- Local/comando/rota: Terminal na raiz, sem --run. Saídas completas ficam no terminal local.
- Critérios: R11
- Pré-condições:
  - Raiz do repositório, dependências locais do Forge, Git e Node v22.22.1. Uma execução por vez.

Passos:
1. Usar os arquivos dos dois testes publicados em P07 e a base indicada. Executar as quatro linhas em série.
2. nice -n 15 timeout 60s node --max-old-space-size=384 tools/orbit/cli.mjs impact --files tools/orbit/catalog.test.mjs,tools/orbit/integration-gate.test.mjs --base 9975e6c872cade28aa0e029e19bb29efe3bb163d
3. nice -n 15 timeout 60s node --max-old-space-size=384 tools/orbit/cli.mjs pce inspect --files tools/orbit/catalog.test.mjs,tools/orbit/integration-gate.test.mjs --base 9975e6c872cade28aa0e029e19bb29efe3bb163d
4. nice -n 15 timeout 60s node --max-old-space-size=384 tools/orbit/cli.mjs dsr inspect --files tools/orbit/catalog.test.mjs,tools/orbit/integration-gate.test.mjs --base 9975e6c872cade28aa0e029e19bb29efe3bb163d
5. nice -n 15 timeout 60s node --max-old-space-size=384 tools/orbit/cli.mjs check --files tools/orbit/catalog.test.mjs,tools/orbit/integration-gate.test.mjs --base 9975e6c872cade28aa0e029e19bb29efe3bb163d
6. Comparar structural.base, impact.structural.base e consistencyEvidence.impact.structural.base com a revisão indicada. Comparar impactDigest nos quatro retornos e knowledgeImpact.impactDigest. Conferir testSelection.tooling e checks.

**Esperado:** Uma revisão por cenário. OKE observado, seleção dos dois testes alterados e checks de compatibilidade e tooling.
**Observado:** Mesma base e digest 3a8884bb1d308cf09500a1d615fee5376001c116586e11650aae9cd833fbe5f5. DSR DECLARATION_SELF_CHECK, OKE observed, check planned. Na amostra auxiliar, reproduzido 7b7f0cfb2f41fcef7c567453e139b425f544d1441186a642a0013013475023db.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P07_EVIDENCE.json · cli.testDelta e cli.auxScope

## 2. Comparar os cinco consumidores no caso seguro e bloquear a importação ambígua
- Modo: fixture
- Local/comando/rota: nice -n 15 timeout 100s node --max-old-space-size=384 --test --test-concurrency=1 --test-name-pattern='impact through verification and gate|impact carries migration risks|impact requires review|verification import consumes|verification plans commands' tools/orbit/integration-gate.test.mjs tools/orbit/verify.test.mjs tools/orbit/knowledge.test.mjs tools/orbit/catalog.test.mjs
- Critérios: R11
- Pré-condições:
  - Raiz do repositório, dependências locais do Forge, Git e Node v22.22.1. Uma execução por vez.

Passos:
1. Executar a linha acima na raiz. O teste cria repositórios Git temporários e executa os checks das fixtures em série.
2. Nas linhas TAP safe e ambiguous comparar os cinco valores de consumers com impactDigest do próprio caso. Comparar checks, decision, blockers e promotionReady.
3. Confirmar em migration a projeção de core.ts, migration-review e gateDigest igual ao digest. A aprovação do índice seguro vale apenas na fixture.

**Esperado:** Seguro aprovado. Ambíguo bloqueado por computed-module-review após checks. Migração com revisão, projeção, typecheck e unidade, bloqueada sem prova completa.
**Observado:** Seis aprovações focadas. Safe approved, ambiguous blocked e migration blocked. A base temporária varia por execução. Os dois candidatos não habilitaram promoção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P07_EVIDENCE.json · focused.scenarios

## 3. Conferir cache, importação, árvore staged e checks escolhidos
- Modo: fixture
- Local/comando/rota: nice -n 15 timeout 100s node --max-old-space-size=384 --test --test-concurrency=1 tools/orbit/catalog.test.mjs tools/orbit/integration-gate.test.mjs
- Critérios: R11
- Pré-condições:
  - Raiz do repositório, dependências locais do Forge, Git e Node v22.22.1. Uma execução por vez.

Passos:
1. Executar as duas suítes selecionadas pelo plano, em série. Acompanhar o caso safe change.
2. Verificar que HEAD usa cached. HEAD^ força passed com chave e digest novos para os mesmos sourceHash. O recibo adulterado deve falhar no import-check e a prova de revisão diferente deve ser recusada.
3. Executar separadamente na raiz nice -n 15 timeout 70s node --max-old-space-size=384 scripts/verify-plugin-compatibility.mjs

**Esperado:** Cache válido para a mesma revisão. Nova execução se mudar a base. Divergências recusadas, compatibilidade preservada.
**Observado:** 34 testes passaram. Hash de fonte idêntico, chave nova e verificação reexecutada na segunda base. Recibo adulterado recusado. Troca de conteúdo do índice detectada. Compatibilidade em quatro runtimes.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P07_EVIDENCE.json · cache, selectedSuites e compatibility

## 4. Conferir a procedência, a cobertura de §32 e o limite de R10
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs
- Critérios: R11
- Pré-condições:
  - Raiz do repositório, dependências locais do Forge, Git e Node v22.22.1. Uma execução por vez.

Passos:
1. Validar os SHA-256 em inputs do recibo e os dois vínculos do manifesto historical_review.P07.P06.
2. Conferir 29 grupos, quatro candidatos sob revisão, hashes históricos divergentes e P06 parcial.
3. Rodar o comando da matriz na raiz. Conferir §32 e a entrada R11 do consolidado.

**Esperado:** Matriz consistente, §32 parcial e R10 aberto. O status de R11 se restringe à integração local.
**Observado:** 62/67 seções validadas, cinco parciais. 104 subrequisitos e 22 etapas do fluxo validados. As 49 referências deslocadas foram corrigidas por hash. R10 permanece parcial.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P07_EVIDENCE.json · P06, inputs e GOAL_001_COVERAGE_MATRIX.json
