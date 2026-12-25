# G08 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G08_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. N07 · Conferir o catálogo estático do Forge
- Modo: cli
- Local/comando/rota: nice -n 15 timeout 35s node --max-old-space-size=700 "Data Doc/GOAL_003_CONSOLIDADO/G08_MEDICAO.mjs" G08
- Critérios: N07
- Pré-condições:
  - Raiz do monorepo DEV, Node 22, Git, TypeScript do Forge instalado e espaço para dados temporários.

Passos:
1. Executar o comando na raiz com a carga serial indicada.
2. Conferir os campos fingerprint, reads, bytes e plugins contra measurement. Para repetir a base, levar só este instrumento ao checkout DEV isolado do commit 45b996710224a01a0edc21da26383ad0a86d768a e trocar o rótulo G08 por esse SHA.
3. Comparar com Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json.

**Esperado:** Manter o mesmo conteúdo e diminuir leituras no mesmo conjunto de fontes.
**Observado:** 786 → 676 leituras síncronas em 675 arquivos, 70 plugins e mesmo SHA-256 do catálogo. Sem erro.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json

## 2. N08 · Instalar a definição somente no produto de teste
- Modo: fixture
- Local/comando/rota: nice -n 15 node --max-old-space-size=600 --test --test-concurrency=1 --test-reporter=spec --test-name-pattern=N08 tools/orbit/catalog.test.mjs
- Critérios: N08
- Pré-condições:
  - Raiz do monorepo DEV, Node 22, Git, TypeScript do Forge instalado e espaço para dados temporários.

Passos:
1. Executar o comando na raiz com a carga serial indicada.
2. Conferir o perfil temporário, o plano de arquivos e a alteração de versão declarada. O teste remove sua pasta ao sair.
3. Comparar com Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json.

**Esperado:** O produto recebe o adaptador. Divergência de versão e registro no Forge impedem a aceitação.
**Observado:** O perfil new-shop foi descoberto. O plano selecionou somente new-shop:api:typecheck. O hash do cache de dev ficou estável e nove classes de divergência foram recusadas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json

## 3. N08 · Conferir os contratos reais em DEV
- Modo: cli
- Local/comando/rota: nice -n 15 node --max-old-space-size=700 scripts/verify-plugin-compatibility.mjs
- Critérios: N08
- Pré-condições:
  - Raiz do monorepo DEV, Node 22, Git, TypeScript do Forge instalado e espaço para dados temporários.

Passos:
1. Executar o comando na raiz com a carga serial indicada.
2. Conferir a saída de compatibilidade dos runtimes e depois rodar node tools/orbit/cli.mjs core verify.
3. Comparar com Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json.

**Esperado:** Compatibilidade de plugins aprovada antes do plano de Core.
**Observado:** Contratos alinhados em 4 runtimes; verificações funcionais de produto em 4. Core ok, scaffold planejado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json

## 4. N09 · Rejeitar regra de produto no Forge e corrigir o destino
- Modo: fixture
- Local/comando/rota: nice -n 15 node --max-old-space-size=600 --test --test-concurrency=1 --test-reporter=spec --test-name-pattern=N09 tools/orbit/architecture-value.test.mjs
- Critérios: N09
- Pré-condições:
  - Raiz do monorepo DEV, Node 22, Git, TypeScript do Forge instalado e espaço para dados temporários.

Passos:
1. Executar o comando na raiz com a carga serial indicada.
2. Conferir o caso N09. O teste altera fonte e índice em repositório descartável, simula uma validação com execução e move a regra para o produto.
3. Comparar com Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json.

**Esperado:** DA, PCE, DSR, validação e integração bloqueiam o mesmo delta. A correção pede nova revisão.
**Observado:** O Git temporário manteve o índice sem autorização de integração. O mesmo digest vinculou as cinco verificações. A correção removeu a objeção de propriedade e conservou a exigência de ADR.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json

## 5. N09 · Conferir a projeção do Workspace
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/generate-diagrams.mjs --check-projection
- Critérios: N09
- Pré-condições:
  - Raiz do monorepo DEV, Node 22, Git, TypeScript do Forge instalado e espaço para dados temporários.

Passos:
1. Executar o comando na raiz com a carga serial indicada.
2. Comparar o registro gerado e o JSON usado pelo diagrama.
3. Comparar com Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json.

**Esperado:** A projeção coincide com a fonte.
**Observado:** Architecture Registry: projeção sincronizada, 25 fluxos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G08_EVIDENCE.json
