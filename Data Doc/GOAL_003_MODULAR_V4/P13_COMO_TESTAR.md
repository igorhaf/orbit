# P13 — Como testar ou checar
Estado declarado: parcial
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
1. Executar `node --test tools/orbit/credential-migration.postgres.test.mjs`.
2. Conferir o JSON de resumo: 401/403, recusa ROOT, HTTP 503, duas repetições, quatro cadernos, referência do segundo arquivo recuperada.
3. Conferir 14 recibos de origem sanitizados, correspondência com status do destino e auditorias access.denied/root.request.attempt/vault.credential.resolved.

**Esperado:** Uma prova aprovada; nenhuma duplicação após PATCH interrompido; backup autenticado, sigilo dos recibos e retomada dos valores.
**Observado:** 1 aprovado, 0 falhas, quatro cadernos, 14 recibos de origem, 401/403 e 503 observados; backup 0600 e arquivo secundário recuperados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P13_EVIDENCE.json

## 2. Inspecionar limite de recuperação e telemetria
- Modo: document
- Local/comando/rota: packages/orbit-core/src/migrate-integration-credentials.ts; P13_RELATORIO.md
- Critérios: R19
- Pré-condições:
  - Código e evidências P13 disponíveis; sem credenciais reais.

Passos:
1. Localizar COMMIT SQL, primeira substituição atômica de arquivo e PATCH subsequente.
2. Conferir no relatório a janela não coberta e distinguir recibos locais de observabilidade OAM.
3. Para completar, reproduzir interrupção antes da primeira substituição após plano durável implementado.

**Esperado:** Identidade recuperável e estável em interrupção após COMMIT, sem novos cadernos; recibos sanitizados correlacionados.
**Observado:** Recuperação após persistência da primeira configuração testada; janela anterior e publicação OAM seguem pendentes.
**Estado:** blocked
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
**Observado:** Core 1.19.321, sete comandos passaram, 607 testes Core aprovados, 4 ignorados, 9 scaffold aprovados; typechecks Forge, Workspace, Rumo e build/lint Gastro aprovados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P13_EVIDENCE.json

## Bloqueios / como retomar
- A primeira referência de configuração ainda pode não estar persistida quando o COMMIT SQL termina; repetir nessa janela pode criar outro caderno. Os recibos de transporte não são publicados no OAM. — escopo R19, recuperação de interrupção antes da primeira substituição de arquivo; correlação OAM de status/latência/falhas na origem e destino.; retomar quando Persistir e validar plano/identidade de migração recuperável entre transação e arquivo, serializar até confirmação, reproduzir falha antes do primeiro rename e repetir sem novos cadernos. Instrumentar via contratos existentes a origem/destino e validar com fixture isolada e telemetria sanitizada. Operação real requer autorização separada.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P13_RELATORIO.md
