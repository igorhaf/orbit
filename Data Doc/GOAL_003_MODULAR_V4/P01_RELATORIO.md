# P01 — Conciliar `shared/integrated-run-result`

**Estado:** validado no escopo P01. Nenhuma revisão de outro grupo foi aprovada.
**Modelo:** GPT-6 Luna (`gpt-6-luna`) / High / Standard.
**Contrato SHA-256:** `1de0b804f36b7bb6189c678db4f991a16e98799e94ad05e26d1d8a10e54d8546`.

## Baseline e análise

- HEAD de entrada: `24b08076219908f3bdfa3a705bb838aa6cc5b319`, branch `main`, com alterações locais preexistentes e alterações V4 de B00. Nenhum checkout, reset ou descarte foi feito.
- `knowledge review-plan --all --limit 100` encontrou inicialmente 27 registros atuais, 2 stale e zero indisponíveis. Os dois stale do alvo eram `integrated-evidence.mjs` e `integrated-evidence.test.mjs`; o terceiro stale global era README em `shared/knowledge-reconciliation`, fora do escopo e preservado.
- A revisão 37 tinha 22 fontes: 20 continuam com hash idêntico; os dois arquivos `integrated-evidence*` foram adicionados ao baseline depois do commit histórico `ded17d517cd657ca6363ebf0a7b045757d89a8fc`. O diff Git confirmou os arquivos como adições após esse commit (234 linhas de verificador e 85 de testes). Os hashes correntes foram verificados no checkout.
- `GOAL_001_ASSISTED_REVIEW_EVIDENCE.json` foi lido. Registra `context.describe` emitido, uma entrega não verificada e nenhuma resposta observada de `knowledge.search`. Essa limitação permanece explícita; o histórico não comprova consumo de busca.

## Conciliação e testes

A suíte `node --test tools/orbit/architecture/integrated-evidence.test.mjs` passou **25/25**, 0 falhas. O fluxo KR oficial criou uma entrega P01 focal, registrou hash corrente das 22 fontes e do recibo contextual, verificou os testes/sources, fez a revisão funcional e executou `knowledge reconcile --write` contra `Data Doc/GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json`.

Foi criada a revisão KR 38 de `shared/integrated-run-result`, digest `bc1772aa0fbdca4662c162ca68b1ce4cf7d627cd93a359e740824da2e17241af`, com `previousDigest` igual ao digest 37 `26854c1781a71b4cbc4c2d8ac7f60e3dec3923b17572e03fec0fca54fc5e93f3`. As 16 afirmações foram preservadas; os novos hashes de duas fontes e o recibo contextual foram incorporados sem fabricar histórico.

Após reconciliar, o plano OKE reportou **28 atuais, 1 stale e 0 indisponíveis**. O único restante é README em `shared/knowledge-reconciliation`; P01 não o aprovou nem alterou. As observações correntes de `integrated-evidence.mjs` e seu teste coincidem com os hashes da revisão 38.

## Documentação e arquivos

- Atualizados aditivamente: `Data Doc/GOAL_001_COVERAGE_MATRIX.json` (metadado `modularV4Retomadas`, sem mudar estados históricos de cobertura), `Data Doc/PROGRESS.md`, `Data Doc/ORBITA_KNOWLEDGE_BASE.md` e `GOAL_003_PRINCIPAL.md` (regra Git solicitada pelo operador). O hash de `GOAL_003_PRINCIPAL.md` foi reconciliado em `roadmap/PACKAGE_FILES.json`; o bootstrap voltou a confirmar 115 arquivos íntegros.
- Criados: `P01_RELATORIO.md`, `P01_CHECKPOINT.json`, `P01_COMO_TESTAR.md`, `P01_KR_DELIVERY.json`, `P01_KR_CHECK_EVIDENCE.json` e registro KR 38.
- Atualizado: `roadmap/PACKAGE_FILES.json`, somente para refletir o hash atual do controlador.
- `P01_KR_DELIVERY.json` e `P01_KR_CHECK_EVIDENCE.json` preservam no Data Doc o manifesto local da entrega e a saída verificável do comando de teste.
- Não houve alteração de código de produto, operação externa, inspeção visual ou mudança no status dos fluxos de produto da matriz.

## Git e continuidade

Baseline Git de P01: `main/24b08076219908f3bdfa3a705bb838aa6cc5b319`. Conforme a nova regra do operador no Principal, após `dispatch.py finish` executar `git add .`, commit com nome do Goal e `git push origin main`. Registrar o commit/push observado no handoff. Próximo Goal nominal/elegível: P02, sujeito ao despacho e confirmação próprios.
