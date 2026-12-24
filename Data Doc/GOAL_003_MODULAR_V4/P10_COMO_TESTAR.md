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

## Bloqueios / como retomar
- Fontes adicionais dos quatro hosts incluem registros de domínio e autorização; cobertura completa e políticas específicas não foram aprovadas ou comprovadas. — escopo R15: inventário integral e política por fonte; retomar quando Concluir classificação e política autorizada de cada fonte e comprovar abrangência dos hosts sem excluir evidências.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P10_INVENTARIO_CANDIDATOS.json
