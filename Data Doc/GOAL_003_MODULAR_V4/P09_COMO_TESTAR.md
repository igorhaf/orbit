# P09 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P09_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Métricas observáveis, GPU ausente e concorrência sem dupla contagem
- Modo: cli
- Local/comando/rota: forge/app: env TSX_TSCONFIG_PATH=apps/api/tsconfig.json nice -n 15 timeout 90s node --max-old-space-size=384 --import tsx --test --test-concurrency=1 apps/api/src/infrastructure/interactive-process-resources.spec.ts apps/api/src/architecture-observability.spec.ts apps/api/src/runtime-resource-history.spec.ts apps/api/src/integration-observation-collector.spec.ts
- Critérios: R14
- Pré-condições:
  - Node e dependências Forge já instalados.
  - Não definir DATABASE_URL; nenhuma credencial ou serviço externo é necessário.

Passos:
1. No diretório forge/app executar o comando indicado.
2. Conferir o TAP final: 37 PASS, 0 FAIL e 15 SKIP PostgreSQL.
3. Confirmar que o teste OAM não publica gpuUtilizationPercent e rejeita um zero inventado; conferir os casos de unknown, missing data e overlap.

**Esperado:** CPU/RSS e metadados externos disponíveis preservam unidade/origem/janela; indisponibilidade não vira zero e operações simultâneas não duplicam atribuição. GPU fica sem valor (unknown), sem driver ou chamada externa.
**Observado:** 37 PASS, 0 FAIL, 15 SKIP. GPU não é exposta; ausência de processo e concorrência são classificadas como unavailable/overlap. Recibos históricos de embeddings foram reutilizados por hash compatível.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P09_RESOURCE_EVIDENCE.json
