# G04 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G04_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T11 · Concorrência, reserva, histórico e recuperação
- Modo: fixture
- Local/comando/rota: Raiz do monorepo
- Critérios: T11
- Pré-condições:
  - PostgreSQL 16 local com ferramentas de backup e Node com dependências do Workspace.
  - Ajustar ORBIT_TEST_PG16_BIN ao diretório real dos binários PG16.

Passos:
1. ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin nice -n 15 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 tools/orbit/workspace-identity.postgres.test.mjs
2. Verificar os dois casos TAP e o relatório G04_EVIDENCE.json.

**Esperado:** 40 Cards distintos, numeração estável e acima das reservas após restauração.
**Observado:** 2/2 passaram. Reserva 100000 preservada inclusive após exclusão. Próximo número 100001. Histórico aceita vários commits e rejeita vínculos inválidos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G04_EVIDENCE.json

## 2. T11 · Quadro, detalhe e consultas
- Modo: fixture
- Local/comando/rota: Raiz do repositório e G04_OPERACAO.md
- Critérios: T11
- Pré-condições:
  - Mesmo cluster descartável criado pelo teste T11.

Passos:
1. Executar o comando do primeiro cenário.
2. Conferir o segundo caso de integração e comparar o procedimento DEV do manual.

**Esperado:** Número e projeto visíveis. Busca restrita. Hash completo para cópia quando existir.
**Observado:** Migrações, leitura da API, buscas com e sem acesso, histórico Git e renderização React passaram. Navegador autenticado não executado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G04_EVIDENCE.json

## 3. Compatibilidade dos contratos
- Modo: cli
- Local/comando/rota: Raiz do repositório
- Critérios: T11
- Pré-condições:
  - Dependências instaladas em workspace/app.

Passos:
1. node tools/orbit/cli.mjs shared check
2. nice -n 15 timeout 95s node --max-old-space-size=1290 workspace/app/node_modules/typescript/bin/tsc -p workspace/app/apps/api/tsconfig.json --noEmit --incremental false --pretty false
3. nice -n 15 timeout 95s node --max-old-space-size=1290 workspace/app/node_modules/typescript/bin/tsc -p workspace/app/apps/web/tsconfig.json --noEmit --incremental false --pretty false

**Esperado:** Projeções consistentes e compilação sem erro de tipos.
**Observado:** shared check íntegro, tsc API e web com saída 0.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G04_EVIDENCE.json

## 4. Conferência opcional em DEV
- Modo: ui
- Local/comando/rota: /board/<UUID-do-quadro>, /search e /architecture
- Critérios: T11
- Pré-condições:
  - Conta DEV autorizada no Workspace descartável migrado e recibo Git disponível para o cenário de commit.

Passos:
1. Abrir o quadro e copiar o código a partir do detalhe do Card.
2. Pesquisar o código, abrir o Card e verificar a versão e os commits no histórico Git.
3. Conferir os passos de telemetria no manual G04_OPERACAO.md.

**Esperado:** Referências disponíveis identificam o mesmo Card ao navegar. A cópia do commit contém o hash integral.
**Observado:** Navegador autenticado não executado. Evidência de interface por renderização do componente e consultas PostgreSQL.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G04_OPERACAO.md
