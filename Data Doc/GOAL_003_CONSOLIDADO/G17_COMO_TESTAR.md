# G17 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G17_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T20 · Trocar modelo e retomar a instância
- Modo: cli
- Local/comando/rota: node --test tools/orbit/agent-continuity.test.mjs
- Critérios: T20
- Pré-condições:
  - Na raiz de um checkout DEV com Git, Node 22 e dependências locais do Forge.
  - ORBIT_TEST_PG16_BIN aponta para o diretório com PostgreSQL 16 de ensaio. O comando usa banco e Git descartáveis.

Passos:
1. Executar da raiz. Conferir instances=1, attempts=2, modelChanged e priorConfigurationIntact no diagnóstico.
2. Executar node --import ./forge/app/node_modules/tsx/dist/loader.mjs tools/orbit/operational-memory-postgres.mjs e conferir authorizedHistorySelected=2 e verifiedMembershipRevocation.
3. No Workspace, em DEV autorizado, abrir Plugins e Agentes operacionais para conferir a configuração existente. O recibo de retomada é verificado pela CLI desta etapa.

**Esperado:** A identidade e a definição persistem. O recibo anterior conserva a configuração e a memória só é acessada dentro do escopo atual.
**Observado:** Instância única, dois modelos, duas tentativas e configuração anterior preservada. A desativação bloqueou o contexto e o recibo histórico continuou acessível. A revogação zerou a memória elegível.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G17_EVIDENCE.json

## 2. T21 · Resolver agente e colaborador pela política do quadro
- Modo: cli
- Local/comando/rota: node --test tools/orbit/agent-continuity.test.mjs
- Critérios: T21
- Pré-condições:
  - Na raiz de um checkout DEV com Git, Node 22 e dependências locais do Forge.
  - ORBIT_TEST_PG16_BIN aponta para o diretório com PostgreSQL 16 de ensaio. O comando usa banco e Git descartáveis.

Passos:
1. Executar o mesmo ensaio e comparar initialStrategy e recoveryStrategy no diagnóstico.
2. Conferir o agente principal builder e o colaborador reviewer. As asserções recusam o agente restrito, a troca de configuração da tentativa e o acesso de outro ator.

**Esperado:** A resolução segue a ordem configurada. O agente principal fica fixado à revisão e o colaborador passa pela autorização após o handoff.
**Observado:** A resolução inicial foi determinística e a retomada conservou a atribuição. O colaborador elegível foi registrado na tentativa seguinte e o candidato restrito foi recusado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G17_EVIDENCE.json
