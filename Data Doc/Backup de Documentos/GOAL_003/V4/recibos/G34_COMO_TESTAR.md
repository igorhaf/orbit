# G34 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/G34_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Execução dos produtos
- Modo: fixture
- Local/comando/rota: nice -n 15 timeout 10s node --max-old-space-size=128 --test --test-concurrency=1 tools/orbit/regression.test.mjs
- Critérios: T37
- Pré-condições:
  - Linux, Git e Node 22 na raiz. Diff Analyzer usa TypeScript local do Forge.

Passos:
1. Executar somente o comando indicado.
2. Conferir os totais e os cenários no TAP.

**Esperado:** Seis testes passam. O lançador incompatível gera products blocked antes do banco.
**Observado:** 6/6, incluindo recibo bloqueado antes do banco. O npm nativo está ausente e tooling exige PG16. O Forge tem dependências locais alteradas pelo pnpm. Faltam API, lint, build e e2e completos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 2. Resolução de módulos
- Modo: fixture
- Local/comando/rota: nice -n 15 timeout 15s node --max-old-space-size=192 --test --test-concurrency=1 --test-name-pattern='relative target evidence|configured resolution refuses|cycle and hop exhaustion|multi-member namespace' tools/orbit/diff-analysis.test.mjs
- Critérios: R07, R09
- Pré-condições:
  - Linux, Git e Node 22 na raiz. Diff Analyzer usa TypeScript local do Forge.

Passos:
1. Executar somente o comando indicado.
2. Conferir os totais e os cenários no TAP.

**Esperado:** Conferir que a ambiguidade continua pendente de revisão.
**Observado:** 11/11 nas fixtures de caminhos ambíguos, alias externo, ciclos, namespaces e limites de leitura.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 3. Autorização MCP
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: R04
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Conferir os identificadores no extrato Core e P02_RELATORIO.md.

**Esperado:** Conferir os identificadores no extrato Core e P02_RELATORIO.md.
**Observado:** Core 198, 201, 206, 209 e 212 comprovam orçamento, escopo, recusa e sigilo. P02 conserva causa histórica indeterminada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 4. Identidade e jornada de Cards
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: T35, U11, U14, N12, N14
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Exigir testes G06/G24/G30/G32 de duas identidades e revisões concorrentes, sem fechamento indevido.

**Esperado:** Prova vinculada à mesma revisão para todos os cenários do grupo.
**Observado:** Core 393, 407 e 457–460 cobrem identidade e escopo. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial da jornada.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 5. Fronteira Forge e Core
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: N04, N06, N09, R11
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Confrontar a mesma revisão nos cinco consumidores de P07 e as negativas de G07/G08.

**Esperado:** Prova vinculada à mesma revisão para todos os cenários do grupo.
**Observado:** Core 506 rejeita ciclo de plugin. Falta provar decisão de destino, impacto nos cinco consumidores e bloqueio contínuo no pipeline.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 6. Promoção e composição
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: T05, T40, T44, N16, N17, T36
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Exigir G12/G16/G25 com dois repos alterados e um intacto, rejeição de prova ausente, contador de inferência e versão observada.

**Esperado:** Prova vinculada à mesma revisão para todos os cenários do grupo.
**Observado:** G33 tem ok=false. Não há manifesto da jornada com hashes, seleção de repositórios e gate de promoção comprovado.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 7. Persistência e recuperação
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: T15, R16, R17
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Usar banco descartável em P10/P11/G09 e comparar efeitos após replay e perda de diário.

**Esperado:** Prova vinculada à mesma revisão para todos os cenários do grupo.
**Observado:** Migrações passaram. Falta comprovar outbox entre SQL, Git e índice, expiração, deduplicação, saturação e falha dupla.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 8. Agentes e fornecedores
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: T27, T28, N19, N21, R05
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Exigir P03 autorizado e fixtures G16/G18/G20/G26 com fornecedor proibido e falha transitória.

**Esperado:** Prova vinculada à mesma revisão para todos os cenários do grupo.
**Observado:** Falta correlacionar o mesmo run autorizado entre Workspace e Forge. Não há prova de seleção, ACL da biblioteca, limite de tentativas ou recusa de transferência.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 9. Medições e execução integrada
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: R13, R22
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Revalidar sobreposição no mesmo ambiente e comparar o run de P15 com recibos OAM correspondentes.

**Esperado:** Prova vinculada à mesma revisão para todos os cenários do grupo.
**Observado:** P08 evidencia atribuição em fixture. Mudaram lock e versão do Core. P15 registra 22 passos, cinco seções parciais e OAM sem eventos. Não há nova correlação integral.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## 10. Transação de credenciais
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Critérios: R19
- Pré-condições:
  - Checkout com Data Doc e matriz V4.

Passos:
1. Localizar os IDs na seção de riscos e em roadmap/MATRIZ_ACEITE.md.
2. Exigir plano durável e prova de recuperação após COMMIT sem duplicação, em fixture sintética isolada, com recibos das duas pontas.

**Esperado:** Prova vinculada à mesma revisão para todos os cenários do grupo.
**Observado:** P13 e fonte do Core confirmam COMMIT antes do primeiro rename e liberação do lock transacional. A repetição pode duplicar cadernos.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json

## Bloqueios / como retomar
- O npm nativo está ausente e tooling exige PG16. O Forge tem dependências locais alteradas pelo pnpm. Faltam API, lint, build e e2e completos. — escopo T37; retomar quando Restabelecer dependências do lock aprovado em DEV isolado, npm nativo e PG16. Validar um runtime por vez.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Core 393, 407 e 457–460 cobrem identidade e escopo. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial da jornada. — escopo T35 U11 U14 N12 N14; retomar quando Exigir testes G06/G24/G30/G32 de duas identidades e revisões concorrentes, sem fechamento indevido.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Core 506 rejeita ciclo de plugin. Falta provar decisão de destino, impacto nos cinco consumidores e bloqueio contínuo no pipeline. — escopo N04 N06 N09 R11; retomar quando Confrontar a mesma revisão nos cinco consumidores de P07 e as negativas de G07/G08.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- G33 tem ok=false. Não há manifesto da jornada com hashes, seleção de repositórios e gate de promoção comprovado. — escopo T05 T40 T44 N16 N17 T36; retomar quando Exigir G12/G16/G25 com dois repos alterados e um intacto, rejeição de prova ausente, contador de inferência e versão observada.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Migrações passaram. Falta comprovar outbox entre SQL, Git e índice, expiração, deduplicação, saturação e falha dupla. — escopo T15 R16 R17; retomar quando Usar banco descartável em P10/P11/G09 e comparar efeitos após replay e perda de diário.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- Falta correlacionar o mesmo run autorizado entre Workspace e Forge. Não há prova de seleção, ACL da biblioteca, limite de tentativas ou recusa de transferência. — escopo T27 T28 N19 N21 R05; retomar quando Exigir P03 autorizado e fixtures G16/G18/G20/G26 com fornecedor proibido e falha transitória.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- P08 evidencia atribuição em fixture. Mudaram lock e versão do Core. P15 registra 22 passos, cinco seções parciais e OAM sem eventos. Não há nova correlação integral. — escopo R13 R22; retomar quando Revalidar sobreposição no mesmo ambiente e comparar o run de P15 com recibos OAM correspondentes.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
- P13 e fonte do Core confirmam COMMIT antes do primeiro rename e liberação do lock transacional. A repetição pode duplicar cadernos. — escopo R19; retomar quando Exigir plano durável e prova de recuperação após COMMIT sem duplicação, em fixture sintética isolada, com recibos das duas pontas.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G34_EVIDENCE.json
