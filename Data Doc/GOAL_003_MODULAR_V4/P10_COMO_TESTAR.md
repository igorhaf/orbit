# P10 — Como testar ou checar
Estado declarado: parcial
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

**Esperado:** Todas as fontes e políticas têm cobertura comprovada.
**Observado:** 46 candidatos classificados em quatro arquivos; escopo integral dos hosts e políticas específicas ainda não comprovados.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P10_INVENTARIO_CANDIDATOS.json

## Bloqueios / como retomar
- Inventário incompleto e políticas específicas de fontes históricas não demonstradas; deduplicação PostgreSQL do coletor não comprovada. — escopo R15 e parcela de deduplicação de R16; retomar quando Inventariar todos os hosts, estabelecer políticas autorizadas e testar idempotência do coletor em PostgreSQL isolado.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P10_INVENTARIO_CANDIDATOS.json
