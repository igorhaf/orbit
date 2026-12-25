# G03 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G03_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. N01 — inventário e tratamento de ausência
- Modo: cli
- Local/comando/rota: Raiz do monorepo; tools/orbit/cli.mjs reverse-inventory; snapshot G03_INVENTARIO.json
- Critérios: N01
- Pré-condições:
  - Node v24.20.0 local
  - HEAD 80f89e58e6a95f856bc7bc09d9a538c147f26b24
  - nenhum runtime precisa ser iniciado

Passos:
1. Executar node tools/orbit/cli.mjs reverse-inventory --directory ../orbit-g02-g03.
2. Conferir coverage: 4 runtimes, 18 targets, 3 ACM scopes e 84 facts desconhecidos.
3. Conferir plan.unknowns: owner, source, scope, revisão/corte e retry; confirmar authorizedActions=0 e promotionReady=false.

**Esperado:** Cobrir os alvos definidos e separar contrato/candidato de fatos operacionais; ausência fica unknown.
**Observado:** Snapshot no baseline 80f89e58 com fingerprint e9b3922e; 84 fatos continuam unknown e associados a owner/retry.
**Estado:** pass
**Evidência:** G03_INVENTARIO.json · coverage, environments e plan.unknowns; G03_EVIDENCE.json · inventory

## 2. N02 — repeat, fingerprint e cache PSR
- Modo: cli
- Local/comando/rota: Raiz do monorepo; snapshot temporário /tmp/orbita-g03-current.json
- Critérios: N02
- Pré-condições:
  - Conservar o snapshot frio e seu SHA-256
  - não alterar fonte entre as leituras

Passos:
1. Executar node tools/orbit/cli.mjs reverse-inventory --directory ../orbit-g02-g03 > /tmp/orbita-g03-current.json.
2. Calcular sha256sum /tmp/orbita-g03-current.json.
3. Executar o mesmo comando com --previous /tmp/orbita-g03-current.json --previous-sha256 01e58253c9a366b5053558d3cd0a80f9a2f89eb978122d7cd5dbe4ae9c554082.
4. Comparar fingerprint, delta e cache.

**Esperado:** Fingerprint igual, nenhum input alterado, quatro caches PSR reutilizados e zero rescan.
**Observado:** Fingerprint e9b3922e estável; 4 caches reutilizados, zero rescan, delta reusado.
**Estado:** pass
**Evidência:** G03_EVIDENCE.json · inventory.steady_repeat

## 3. N03 — divergências/artefato sem proprietário em fixture
- Modo: fixture
- Local/comando/rota: Raiz do monorepo; tools/orbit/reverse-inventory.test.mjs
- Critérios: N03
- Pré-condições:
  - Node v24.20.0
  - suite serializada
  - catálogo de ambiente legível

Passos:
1. Executar node --test --test-concurrency=1 tools/orbit/reverse-inventory.test.mjs.
2. Conferir os casos de divergência, órfão e artifact-without-owner.
3. Confirmar plan.applied vazio, zero ações destrutivas e catálogo byte a byte preservado.

**Esperado:** Dry-run relata divergências sem editar catálogo, histórico ou dados.
**Observado:** 4/4 testes passaram; fixture preservou os bytes do registry.
**Estado:** pass
**Evidência:** G03_EVIDENCE.json · tests[N03]

## 4. Topologia candidata local
- Modo: cli
- Local/comando/rota: Raiz do monorepo; candidato privado sibling ../orbit-g02-g03
- Critérios: N01, N02
- Pré-condições:
  - Diretório privado do operador e baseline main 80f89e58
  - não iniciar serviços nem bases de dados

Passos:
1. Executar node tools/orbit/cli.mjs topology --directory ../orbit-g02-g03 --apply somente se o destino ainda não existir.
2. Executar node tools/orbit/cli.mjs topology --directory ../orbit-g02-g03 para verificar sem escrita.
3. Conferir 18 targets, 3 mounts DEV, lineage dos dois repositórios de produto, promoção bloqueada e CONTROL planejado.

**Esperado:** Topologia de candidato local e refs/worktrees conferidas no commit pinado; sem promoção.
**Observado:** Candidato validado em 80f89e58; segunda execução reproduziu refs, árvores, histórico e mounts.
**Estado:** pass
**Evidência:** G03_EVIDENCE.json · topology

## 5. OAM read-only e limites das observações
- Modo: cli
- Local/comando/rota: Raiz do monorepo; endpoint OAM autenticado via CLI
- Critérios: N01
- Pré-condições:
  - Credencial bootstrap local configurada
  - comando de leitura sem modo record/write

Passos:
1. Executar node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 720.
2. Conferir status partial, fontes disponíveis, sampleEvents e targetMatches.
3. Não converter métricas/componentes em recibo de deployment; conferir fatos unknown preservados.

**Esperado:** Disponibilidade de fontes e cobertura são registradas sem atribuir estado operacional a target sem recibo.
**Observado:** Forge/Rumo/Gastro disponíveis, Workspace Native indisponível, 100 eventos e 0 targetMatches; status partial corretamente mantido.
**Estado:** pass
**Evidência:** G03_REVALIDATION.json
