# G33 — Regressão integrada, automações e evidências finais

## Estado
Parcial. Nenhuma implementação de produto foi alterada. A execução foi feita com concorrência 1 e fontes estáveis (`sourceBefore == sourceAfter`). O receipt disponível cobre o gate Core e partes da matriz dos quatro runtimes, mas não comprova todos os 111 critérios T/U/N/R/B.

## Evidência executada
- `node tools/orbit/cli.mjs regression --run` — Core passou: 9/9 e 607 aprovações, 4 skips; fontes estáveis. Receipt: `.orbit/cache/regression/3919eaf9-043f-4064-b1ac-762119166011/receipt.json` (SHA256 `9d4c94e03b2f1b62b2923be12c7ba4efd71c076df2259ad12ce4cc9f87e4c704`).
- Web unit, API supplemental e typecheck dos quatro runtimes passaram conforme o receipt. Migrações efêmeras também passaram.
- As suítes base API e lint falharam antes de iniciar (`exitCode=null`, logs vazios): o ambiente não fornece `npm` no PATH. A tentativa controlada posterior foi interrompida após detectar recursão de pnpm e não gerou receipt novo.
- Tooling ficou bloqueado porque o teste exige PostgreSQL 16 e só há PostgreSQL 18 disponível. Não foi instalado outro runtime.

## Limites e retomada
O ciclo completo T01–T48, U01–U14, N01–N22, R01–R24 e B01–B03 não está comprovado. Nenhum resultado parcial foi promovido a PASS. Para retomar as lacunas, disponibilizar `npm` compatível com o workspace e binários nativos PG16, então rodar recortes individuais em concorrência 1; revisar os cenários visuais apenas com runtime e roteiro autorizados. Não repetir Core enquanto o snapshot de fontes e configuração permanecerem iguais.

## Checagem operacional
Com Node/dependências locais e recursos de teste instalados, executar `node tools/orbit/cli.mjs regression --run`. A execução é serial e usa banco PostgreSQL efêmero local. Esperado: receipt `ok: true`, `sourcesStable: true` e todas as etapas `passed`. Observado neste estado: Core passou; produtos incompletos pelas limitações acima. Não rodar até resolver a disponibilidade de npm/PG16 para evitar repetir a carga sem cobertura adicional.
