# G01 — Baseline, inventário e ferramentas de checkpoint

**Estado:** validado. **Modelo:** GPT-6 Luna (`gpt-6-luna`) / High / Standard.
**Baseline:** `main` em `1858b320bd0f46a9cda0bcd7ee5edc29fc748d06`.
**Objetivo:** acrescentar uma consulta local determinística para resumir estado do pacote, referências de evidência e deltas, reutilizando hashes sem reler conteúdo de evidências.

## Implementação

`python3 scripts/roadmap.py inventory --checkpoints "Data Doc/GOAL_003_MODULAR_V4" --baseline HEAD [--previous <snapshot.json>]` emite JSON versionado (`orbit-checkpoint-inventory/1`) com estado do checkout, checkpoints, referências, hashes e deltas. A operação é somente leitura. Códigos: `0` inventário válido, `1` referências ausentes/estado parcial e `2` entrada inválida. `--previous` permite comparar evidências, checkpoints e paths do working tree. O ledger mantém referências ausentes visíveis; não corrige nem apaga o estado local.

Foram adicionados testes unitários para índice/hash, delta reutilizável, extração de paths e baseline inválido; e a regressão de despacho agora confere P01→P02 e a guarda real de integridade de B00. Divergências de pacote observadas continuam preservadas.

## Validação e resultados

`python3 scripts/test_roadmap.py` — 15 testes passaram. `python3 scripts/test_dispatch.py` — 10 passaram. `python3 scripts/roadmap.py validate` — 52 etapas e 111 critérios válidos. `git diff --check` — passou.

As suítes unitárias de API dos quatro runtimes passaram antes e depois: Forge 622/627 (5 skipped), Workspace 605/609 (4), Gastro Oceânica 528/538 (10), Rumo 611/617 (6); zero falhas nas 2.391 verificações agregadas em cada momento. As suítes Web direcionadas por `impact` passaram com a configuração exigida `TSX_TSCONFIG_PATH=apps/web/tsconfig.json`: Forge 34, Workspace 58, Gastro 45 e Rumo 34; 171 no total. Os oito typechecks API/Web e `node scripts/verify-plugin-compatibility.mjs` passaram.

Duas execuções de inventário sobre entrada idêntica produziram o mesmo fingerprint. No snapshot anterior ao checkpoint G01 havia 12 checkpoints e 187 referências válidas, zero ausentes; o inventário final contém 13 checkpoints, 190 referências e zero ausentes. Uma comparação incremental reutilizou as 187 referências e 12 checkpoints, sem paths adicionados, alterados ou removidos entre os snapshots comparados. O teste reproduzível para essa consulta está descrito em `G01_COMO_TESTAR.md`, gerado pelo despacho após validação do checkpoint.

Os tempos completos API medidos foram 332,39 s antes e 317,02 s depois; a variação não é atribuída ao patch. Não há telemetria de tokens faturáveis disponível, portanto não se declara economia de tokens. Nenhuma UI foi alterada; o roteiro operacional real é CLI/read-only. Não houve acesso a banco de produto, serviço externo ou operação de publicação.

## Decisões e preservação

O inventário resume e aponta para evidências em vez de copiá-las. Conteúdo de evidências não é impresso pelo comando. Referências ausentes continuam sinalizadas. Não foram restaurados arquivos nem resolvidas divergências pré-existentes. O `.vscode/settings.json` local, não rastreado, foi preservado e não será incluído no commit.

## Referências e pendências

- Código: `scripts/roadmap.py`, `scripts/test_roadmap.py`, `scripts/test_dispatch.py`.
- Evidência detalhada: `G01_EVIDENCE.json`; contrato de checkpoint: `G01_CHECKPOINT.json`.
- Baseline registrada antes da mudança: `1858b320bd0f46a9cda0bcd7ee5edc29fc748d06`; commit final será registrado após o commit autorizado desta etapa.
- Próximo Goal será determinado exclusivamente por `python3 scripts/dispatch.py finish`; nenhum Goal seguinte é iniciado nesta sessão.
