# G03 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G03_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. N01 — inventário e tratamento de ausência
- Modo: cli
- Local/comando/rota: Raiz do monorepo; saída integral no terminal e snapshot G03_INVENTARIO.json
- Critérios: N01
- Pré-condições:
  - Node v24.20.0 local
  - HEAD e fontes do G02 disponíveis
  - nenhum runtime precisa ser iniciado

Passos:
1. Executar: node tools/orbit/cli.mjs reverse-inventory
2. Conferir coverage.registrado/targets/refs/worktrees e environmentDiff no JSON.
3. Inspecionar plan.unknowns: cada campo ausente precisa apontar owner, source, revision, scope e retry; confirmar promotionReady=false em cada ambiente e authorizedActions=0 na cobertura.

**Esperado:** Cobrir runtimes e alvos definidos; fatos sem fonte ficam unknown, sem inferência operacional.
**Observado:** 4 runtimes, 18 alvos, 3 escopos ACM, 15 refs e 3 worktrees. 84 fatos ausentes foram mantidos unknown; zero ações autorizadas.
**Estado:** pass
**Evidência:** G03_EVIDENCE.json · inventory.coverage; G03_INVENTARIO.json · environments e plan.unknowns

## 2. N02 — repeat, fingerprint e cache PSR
- Modo: cli
- Local/comando/rota: Raiz do monorepo; arquivo local de snapshot escolhido pelo operador
- Critérios: N02
- Pré-condições:
  - Conservar o snapshot produzido pelo passo cold
  - SHA-256 local disponível
  - não alterar fonte entre as duas leituras estáveis

Passos:
1. Executar node tools/orbit/cli.mjs reverse-inventory > /tmp/orbita-g03.json.
2. Calcular sha256sum /tmp/orbita-g03.json.
3. Executar node tools/orbit/cli.mjs reverse-inventory --previous /tmp/orbita-g03.json --previous-sha256 <sha256>.
4. Repetir usando o snapshot mais recente e conferir fingerprint, delta e cache.

**Esperado:** Delta real indica somente fontes alteradas; após estabilizar, fingerprint igual, cache PSR reaproveitado e zero rescan.
**Observado:** O primeiro repeat detectou o hash fonte diferente do CLI. O repeat subsequente teve fingerprint igual, zero changed inputs, 4 caches reutilizados e 0 rescans.
**Estado:** pass
**Evidência:** G03_EVIDENCE.json · inventory.first_delta e steady_repeat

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
2. Conferir o teste N03: orphan-fixture, port-divergence e artifact-without-owner.
3. Confirmar plan.applied vazio, destructiveActions igual a zero e o mesmo SHA do catálogo antes/depois.

**Esperado:** O dry-run gera somente relatos/propostas e preserva catálogo e histórico.
**Observado:** 4/4 testes passaram; a fixture produziu relato de porta e órfão e proposta de quarentena. Catálogo byte a byte preservado; zero ações aplicadas/destrutivas.
**Estado:** pass
**Evidência:** G03_EVIDENCE.json · tests[N03]

## 4. Verificar visualmente estados desejado/observado/implantado
- Modo: document
- Local/comando/rota: Saída JSON do comando reverse-inventory; UI/OAM de gestão não validada nesta etapa
- Critérios: N01
- Pré-condições:
  - Acesso read-only à raiz do repositório
  - nenhuma conexão de serviço

Passos:
1. Conferir lado a lado desired, candidate, facts.mount e facts.deployment por target no snapshot.
2. Tratar null/unknown como dado ausente; não atribuir estado ao vivo.
3. A comparação visual na UI e leitura autorizada OAM ficam para G27/G29.

**Esperado:** Separar plano, ref candidata e fatos observados; ausência não é apresentada como deploy atual.
**Observado:** Separação está disponível no JSON; nenhuma tela/consulta OAM foi testada.
**Estado:** pass
**Evidência:** G03_INVENTARIO.json · environments; limitação documentada em G03_RELATORIO.md

## Bloqueios / como retomar
- Não há export operacional autorizado de OAM/registry nem recibos sanitizados de mount/deployment para os targets externos; 84 fatos permanecem unknown. — escopo CONTROL, ACM, mount/release homolog e prod; nenhum acesso ao vivo foi feito.; retomar quando Disponibilizar fonte OAM/registro e recibos autorizados, sanitizados, pinados e com identidade/escopo/horário; reexecutar somente os targets afetados.. Evidência: G03_EVIDENCE.json · blockers[0] e G03_INVENTARIO.json · environments/plan.unknowns
- Refs, worktrees e árvores observadas diferem do recorte de extração G02 em alvos report-only; a proveniência de checkout não está completa. — escopo Candidatos locais G02 e fontes atuais do monorepo.; retomar quando Revisar divergências e estabelecer refs/worktree-base autorizados antes de qualquer conciliação mutável.. Evidência: G03_INVENTARIO.json · plan.changes, environments e evidence
