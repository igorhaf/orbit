# P07 — Integrar o resultado do Diff Analyzer

**Validado no critério R11.** A decisão de integração usou a mesma revisão do analisador nos cinco consumidores. Os dois checks da importação ambígua passaram, e o Gate recusou o candidato por `computed-module-review`. O controle aprovou a alteração simples para o índice isolado. Nenhum cenário habilitou promoção. R10 segue pendente e §32 do GOAL 001 continua parcial.

## Corte, decisão e delta

Base local `main/9975e6c872cade28aa0e029e19bb29efe3bb163d`, árvore limpa antes de resume. Atestado do operador para GPT-6.2 Sol (gpt-6.2-sol) · High · Standard. Revisão goal003-consolidado-1. Contrato SHA-256 `1c8fa2b1e576d870937ac9eba8c9aa9d019261fcc96a7889888494df1b7fdb58`. Referência da entrega no histórico por `git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/P07_CHECKPOINT.json"`. A revisão do pacote é o baseline da análise. O commit que publica este relatório é posterior à gravação do checkpoint.

O commit auxiliar `4cf99431853b30cc2994d931816a2c9daa8095db` já implementou o consumo de impact. Preservei as interfaces e acrescentei duas provas de regressão. Em `tools/orbit/integration-gate.test.mjs`, o teste agora executa com cache habilitado em duas revisões de conteúdo idêntico. A segunda execução sobre HEAD reutiliza as mesmas chaves. A execução sobre HEAD^ mantém os checks e hashes de fontes, troca o digest e as chaves e executa os checks novamente. O importador rejeitou o digest adulterado. A revisão antiga foi recusada com `required-verification-missing` e a mudança após stage produziu `staged-content-mismatch`.

Em `tools/orbit/catalog.test.mjs` estendi a fixture de migração para inspecionar o Gate diretamente. A projeção de `packages/core/src/core.ts` em `forge/app/apps/api/src/core.ts`, a revisão da migração SQL e a seleção de testes chegaram intactas. O Gate recebeu dev:api:typecheck, dev:api:unit e reteve o candidato por falta de verificações importadas, revisão e condições locais. `migration-review` é o risco detectado. A fixture usa o plano e um arquivo SQL local.

## Atualidade e reuso

Comparei os recibos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. O checkpoint auxiliar confere com os SHA-256 do relatório e da evidência. Os cinco hashes de entrada originais conferem em 4cf99431. O manifesto e o checkpoint de P06 evoluíram. Reavaliei ambos no consolidado. As 12 fontes coincidem com a entrega auxiliar no início de P07. A diferença em tools/orbit desde aquela entrega até o corte é o caminho de documentação em reverse-inventory.mjs. Os hashes posteriores dos dois testes estão em `P07_EVIDENCE.json`. Node v22.22.1 e git version 2.53.0. A suíte de 153 aprovações, executada em série na etapa auxiliar, é referência histórica. As medições atuais abaixo correspondem aos dois recortes revalidados.

P05 validado, SHA-256 do checkpoint `9ed785f9d5191a5a49b4cffb291d2708ca93690c450acefd2c0687729932b526`. Revisão P06 exigida pelo manifesto:

- P06_RECONSTRUCAO.json — `67000a0fc45da38a5563bcc4e42723234e55ebe314a16d311dc79101ca77aadf`
- P06_CHECKPOINT.json — `7ff31779795749a21bd7fd77cb59d7b2c6b8b0f0d97eab2ef8d45a6f7a49e090`
- Confirmei os oito arquivos de destino e o analisador contra os hashes da reconstrução. Dos 29 grupos, os candidatos 1, 3, 5 e 7 (identidade visual, leitura pública, consulta, atualização e verificação) mantêm a exigência de revisão de vínculo. A comparação de referência produziu `5e5e81f5cf24137cf1a3350f53b0b9f2d55ef6b2621a6f26413b35f6012bf376` na reconstrução e `249af1f24ad9136e29bfe63a998937b369888cf0892ae633fc04c86d9f05e90b` no registro histórico. O inventário permite revisão atual. A equivalência histórica continua em aberto. A condição de R10 é recuperar a origem rastreável e conciliar os 29 grupos individualmente. O caso ambíguo de R11 usa uma importação computada independente da identidade visual.

## R11 por consumidor

O catálogo analisa a base Git, as fontes, as dependências, o diff estrutural e os testes. `impact-evidence.mjs` calcula o SHA-256 do plano antes da telemetria. Um digest igual permite comparar o escopo entre os consumidores. As execuções, a revisão funcional e o índice têm provas próprias.

| Consumidor | Uso observado |
|---|---|
| PCE | consistency.mjs e knowledge-impact.mjs relacionam fontes diretas e transitivas aos registros de conhecimento e preservam a base, os riscos e as projeções. |
| DSR | desired-state.mjs inclui a análise do PCE com a mesma base, inclusive sem registros alvo. Em promoção, o Gate entrega a análise ao reconciliador. A CLI local fez autochecagem declarativa. |
| Validation Engine | verify.mjs consome a seleção, transporta a revisão na chave, no cache e no recibo. No recorte atual selecionou compatibilidade e orbit-tooling com as duas suítes alteradas. |
| OKE | knowledge-impact.mjs liga o inventário observado ao digest e identifica revisão das fontes afetadas. A disponibilidade do inventário e a decisão sobre registros são separadas da igualdade do digest. |
| Integration Gate | knowledge.mjs verifica a importação e revalida a procedência. integration-gate.mjs recalcula sobre HEAD, exige recibos da mesma revisão e revisa alvos ambíguos mesmo após checks bem-sucedidos. A projeção, os riscos e a seleção constam na prova de migração. |

## Resultados e limites

| Prova | Resultado |
|---|---|
| CLI no escopo auxiliar | Base 935062cb6739 e 12 caminhos. Mesmo digest obtido anteriormente, `7b7f0cfb2f41fcef7c567453e139b425f544d1441186a642a0013013475023db`. OKE observado, DSR DECLARATION_SELF_CHECK, validação planejada, 62 testes de ferramentas selecionados. |
| CLI das alterações de teste | Base 9975e6c872ca. `3a8884bb1d308cf09500a1d615fee5376001c116586e11650aae9cd833fbe5f5` em impact, PCE, DSR, OKE e check. Seleção exata de catalog.test.mjs e integration-gate.test.mjs. |
| Mudança segura | Git temporário 7e6d6ffe13b1. Digest único nos cinco consumidores, verificações reais da fixture, índice aprovado, promoção desabilitada. |
| Importação ambígua | Git temporário a57fe770e566. Mesmo digest nos cinco consumidores dentro do caso. Após sucesso dos dois checks, bloqueio exclusivo por revisão de módulo calculado. |
| Migração e projeção | Digest `026f34c04f7bc303a78efcbd8bb883ba594df8133c9594a2e2b3f1ea711a2abe` reproduzido pelo Gate. Seleção conservadora, revisão de migração, projeção compartilhada e verificação obrigatória ausente. |
| Testes locais em série | Seis testes focados em 4284.385585 ms e 34 nas duas suítes do delta em 3301.387983 ms. Há sobreposição. Zero falhas. O verificador de compatibilidade passou nos quatro runtimes. |

A CLI real operou em leitura e planejamento. As fixtures Git isoladas exercitaram execução, cache, importação, revisão e Gate. O histórico de OKE observado não substitui aprovação de conhecimento. Nenhuma credencial, banco real, UI, serviço operacional ou promoção foi utilizado para validar R11. Os cenários finais de ambiente e promoção seguem nos respectivos Goals. G33/G34 devem revalidar o critério quando as entradas mudarem.

A seção 32 continua PARCIAL por R10, efeitos e resolução em tempo de execução e promoção integral. Mantive a contagem de 62/67 seções historicamente validadas. A matriz ativa tinha 49 referências a 38 caminhos para a pasta removida. Conferi o SHA-256 de cada destino no backup antes de corrigir as referências. Os recibos originais foram preservados. O GOAL 001 segue aberto até a revisão de P16.

## Como reproduzir

Usar `P07_COMO_TESTAR.md` e os campos `cli`, `focused`, `selectedSuites` e `inputs` de `P07_EVIDENCE.json`. Cada comando CLI usa `--base` e a lista exata de fontes. Os hashes das fixtures variam por commit temporário. Comparar dentro de cada cenário. O plano CLI do delta considera as fontes versionadas na entrega contra a base anterior. Para reproduzir a amostra auxiliar original, usar as fontes de 4cf99431 e a base indicada no recibo.

## Entregas

Alterados `tools/orbit/integration-gate.test.mjs` e `tools/orbit/catalog.test.mjs`. Em `Data Doc/` foram atualizados `PROGRESS.md`, `ORBITA_KNOWLEDGE_BASE.md`, `COVERAGE_REPORT.md`, `GOAL_001_COVERAGE_MATRIX.json` e `GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`. Em `Data Doc/GOAL_003_CONSOLIDADO/` foram criados `P07_RELATORIO.md`, `P07_EVIDENCE.json`, `P07_CHECKPOINT.json` e `P07_COMO_TESTAR.md`.

P08 já possui validação histórica. O checkpoint preserva o sucessor nominal P08 conforme schema. O despacho vigente aplica a prioridade efetiva e requer seleção do operador.
