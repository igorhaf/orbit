# P11 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P11_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Falhas do banco e diário, sobrecarga e reabertura
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 75s node --max-old-space-size=192 --test --test-concurrency=1 tools/orbit/p11-loss-recovery.postgres.test.mjs
- Critérios: R17
- Pré-condições:
  - Na raiz com Node 22.22.1, dependências do Forge e pg_config, initdb e pg_ctl locais, usuário comum.

Passos:
1. Executar o comando na raiz do monorepo.
2. Conferir TAP e o JSON de contagens.
3. Comparar os cinco relatórios e o campo afterRestartWithoutCheckpoint com a evidência.

**Esperado:** Uma fixture passa, sem duplicação, limite de 1.024 na fila, descarte sinalizado, dados privados omitidos e intervalo sem checkpoint desconhecido.
**Observado:** 1 PASS, 0 falhas. 2.048 entradas, fila de 1.024, 768 persistidas, 256 sem confirmação e 1.024 descartadas. Cinco relatórios únicos, três inválidos. Sem checkpoint durável, total desconhecido.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P11_EVIDENCE.json
