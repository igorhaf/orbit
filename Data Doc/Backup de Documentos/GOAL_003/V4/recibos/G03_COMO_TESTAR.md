# G03 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/G03_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Inventário determinístico e reuso de entradas
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs reverse-inventory
- Critérios: N02
- Pré-condições:
  - Node e dependências locais instaladas.

Passos:
1. Executar duas vezes e comparar fingerprint.
2. Executar com --previous apontando ao primeiro JSON.

**Esperado:** Fingerprint igual e seis entradas reutilizadas.
**Observado:** Fingerprint idêntica; seis entradas reutilizadas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G03_EVIDENCE.json

## 2. Divergência sintética em dry-run
- Modo: fixture
- Local/comando/rota: node tools/orbit/cli.mjs reverse-inventory --previous /tmp/g03-final.json --fixture-orphan
- Critérios: N03
- Pré-condições:
  - Inventário base salvo em /tmp.

Passos:
1. Executar fixture de órfão.
2. Conferir plan.mode, changes e orphans.
3. Conferir que os hashes do registry não mudaram.

**Esperado:** Uma proposta report-only sem escrita.
**Observado:** Um orphan-fixture em dry-run; registry real sem alteração.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G03_EVIDENCE.json

## 3. Runtimes e estado incompleto
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/G03_EVIDENCE.json
- Critérios: N01
- Pré-condições:
  - Checkout no commit G03.

Passos:
1. Conferir runtimes e campos code/registry.
2. Conferir unknowns de CONTROL, ACM e deployment.

**Esperado:** Quatro runtimes observados e estados ausentes marcados desconhecidos.
**Observado:** Quatro runtimes registrados; CONTROL/ACM deploy e mount revision não observados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G03_EVIDENCE.json

## Bloqueios / como retomar
- Registro operacional e recibos de deployment de CONTROL, ACM e mounts homolog/prod não estão disponíveis no checkout. — escopo N01 classificação dos ambientes completos e estado implantado.; retomar quando Conectar fontes OAM/registro autorizadas e recibos de release/deploy, então executar a leitura incremental.. Evidência: Data Doc/GOAL_003_MODULAR_V4/G03_EVIDENCE.json
