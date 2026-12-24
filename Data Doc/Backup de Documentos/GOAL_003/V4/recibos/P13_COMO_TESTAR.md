# P13 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P13_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Verificar transporte e recuperação HTTP isolados
- Modo: fixture
- Local/comando/rota: Raiz do monorepo; tools/orbit/credential-migration.postgres.test.mjs
- Critérios: R19
- Pré-condições:
  - Node, dependências Forge, binários PostgreSQL nativos locais (pg_config ou ORBIT_TEST_PG16_BIN).
  - Fixture cria cluster próprio com socket privado e usa somente credenciais e arquivos sintéticos.

Passos:
1. Na raiz, execute `node --test tools/orbit/credential-migration.postgres.test.mjs` como usuário comum.
2. Conferir no JSON os indicadores preRenameRecovery, concurrentRefused, driftRefused, nonRootCommandRefused, secondaryFileRecovered, nonSecretFieldPreserved, sanitized com valor true.
3. Conferir oamPairs, originTransportReceipts com valor 20 e o HTTP 503 entre os status recebidos.

**Esperado:** Quatro cadernos após todas as repetições, acesso indevido negado e recibos das duas pontas sem conteúdo sensível.
**Observado:** R19 passou com HTTP e PostgreSQL isolados. Interrupção entre COMMIT e primeiro rename e falha HTTP 503 recuperadas com quatro cadernos. OAM correlacionou 20 pares de recibos sanitizados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P13_RECOVERY.json

## 2. Verificar retomada antes do primeiro arquivo e correlação OAM
- Modo: document
- Local/comando/rota: packages/orbit-core/src/migrate-integration-credentials.ts; P13_RELATORIO.md
- Critérios: R19
- Pré-condições:
  - Código e evidências P13 disponíveis; sem credenciais reais.

Passos:
1. Na fixture, localizar a exceção artificial antes do primeiro rename, após COMMIT e junto à tentativa concorrente.
2. Confira que o primeiro .env ainda é o original e que o teste rejeita uma alteração divergente.
3. Confira os pares por operation_id e id no coletor e o descarte do plano após o PATCH confirmado.

**Esperado:** Identidade recuperável e estável em interrupção após COMMIT, sem novos cadernos; recibos sanitizados correlacionados.
**Observado:** Os mesmos IDs foram reutilizados. A execução concorrente e a divergência foram recusadas. Todos os pares têm método, duração, status e falha. Os tamanhos de corpo são nulos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P13_RELATORIO.md

## 3. Conferir projeções e validação Forge → Core
- Modo: cli
- Local/comando/rota: Raiz do monorepo; .orbit/validations/core-latest.json
- Critérios: R19
- Pré-condições:
  - Dependências locais dos quatro runtimes; hashes atuais iguais às fontes da prova.

Passos:
1. Executar `node tools/orbit/cli.mjs shared check` para validar projeções.
2. Conferir recibo `.orbit/validations/core-latest.json` e P13_EVIDENCE.json.
3. Se os inputs mudarem, executar `node tools/orbit/cli.mjs core verify --run`.

**Esperado:** Projeções íntegras e sete comandos do gate aprovados.
**Observado:** Core 1.19.325 e Observabilidade 1.0.73 nos quatro runtimes. Sete comandos aprovados, 607 testes Core aprovados, quatro ignorados, nove scaffold aprovados, lint/build Gastro e typechecks Forge, Workspace e Rumo aprovados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P13_EVIDENCE.json
