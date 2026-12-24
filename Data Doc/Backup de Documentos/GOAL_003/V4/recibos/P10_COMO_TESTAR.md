# P10 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P10_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Retenção em banco temporário
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 75s node --max-old-space-size=192 --test --test-concurrency=1 tools/orbit/p10-retention.postgres.test.mjs
- Critérios: R16
- Pré-condições:
  - Node, dependências Forge e PostgreSQL nativo com pg_config; usuário não root.
  - Nenhuma DATABASE_URL de produto necessária.

Passos:
1. Na raiz executar o comando.
2. Conferir 1 PASS e o resultado da fixture.

**Esperado:** Sete tabelas respeitam lotes e fronteira, preservando evidência sintética no banco temporário.
**Observado:** 1 PASS; 0 FAIL. Deduplicação do coletor em PostgreSQL não testada por esta fixture.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P10_INVENTARIO_CANDIDATOS.json

## 2. Revisar fontes e exceções
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/P10_INVENTARIO_CANDIDATOS.json
- Critérios: R15
- Pré-condições:
  - Acesso aos arquivos do repositório.

Passos:
1. Abrir o inventário e consultar classification e policyReferences.
2. Confirmar que fontes sem política comprovada permanecem preservadas.

**Esperado:** Fontes da projeção OAM têm política de preservação ou retenção, agregação e exceções identificadas.
**Observado:** 71 candidatos classificados, 13 hashes verificados; tabelas de domínio e auditoria preservadas, fontes dinâmicas registradas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P10_INVENTARIO_CANDIDATOS.json

## 3. Deduplicação do coletor em PostgreSQL isolado
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 75s node --max-old-space-size=192 --test --test-concurrency=1 tools/orbit/webhook-correlation.postgres.test.mjs
- Critérios: R16
- Pré-condições:
  - Node, dependências Forge e PostgreSQL nativo disponíveis; usuário comum.

Passos:
1. Na raiz executar o comando.
2. Conferir 1 PASS e recibos repetidos persistidos uma vez.

**Esperado:** O coletor real impede duplicação de recibos no banco isolado.
**Observado:** 1 PASS, 0 FAIL; fixture com coletor real e PostgreSQL de socket privado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P10_INVENTARIO_CANDIDATOS.json
