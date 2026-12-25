# G34 — Revisão transversal parcial

Base main 518473bc11643a85a1e9bbf6e93067cfc0470c92. Candidato feature/G34. Consultar o fechamento com `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G34_CHECKPOINT.json"`. Sem release, UI ou promoção. Arquivos e critérios no checkpoint. Hashes e tempos em G34_EVIDENCE.json.

Corrigido o executor de regressão. O snapshot inclui package-lock.json e pnpm-lock.yaml dos runtimes selecionados. O preflight recusa busca relativa antes do npm e outro npm em node_modules/.bin do aplicativo ou ancestral, pois o lint de workspace pode voltar ao pnpm recursivamente. É uma proteção de resolução de caminho, sem autenticação de pacotes. Wrappers alternativos podem ser recusados.

107 testes focais passaram em série. Dez critérios R com prova delimitada, vinte T/U/N bloqueados. P02 preserva a causa indeterminada. P03 é o run assistido arquivado, sem nova chamada. P07 e as negativas atuais vinculam o Gate à revisão testada. P15/R22 confirma cobertura estática, com cinco seções parciais. P06/R10 permanece parcial até conciliação histórica. Catálogo DEV, registros obsoletos e ausência de recibos OAM do cenário P15 seguem em R21. A recuperação isolada R19 supera o risco histórico de duplicação no cenário exercitado.

## Preparação

Para repetir as fixtures a partir da raiz, use Bash em DEV sem privilégios. Defina NODE_BIN como diretório absoluto do Node 24.20.0 com npm 11.19.0 e PG16_BIN como diretório absoluto dos binários PostgreSQL 16 funcionais com ambiente limpo. Usamos 16.2 privado apenas em fixtures locais. A cópia temporária utilizada fica em /var/tmp/orbit-g34-IbYUoWz5 e pode expirar. Para reconstruir com binários equivalentes e cache npm ou acesso ao registro, execute

```bash
set -eo pipefail
: "${NODE_BIN:?}" "${PG16_BIN:?}"
DEV=$(mktemp -d /var/tmp/orbit-g34-XXXXXXXX)
ln -s "$PG16_BIN" "$DEV/bin"
git archive 518473bc11643a85a1e9bbf6e93067cfc0470c92 forge/app/package.json forge/app/package-lock.json forge/app/apps/web/package.json forge/app/apps/api packages/orbit-observability/sql/migrations tools/orbit/{credential-migration.postgres.test,p10-retention.postgres.test,p11-loss-recovery.postgres.test,pg16-test-bin}.mjs | tar -xf - -C "$DEV"
cd "$DEV/forge/app"
env PATH=$NODE_BIN:/usr/bin:/bin nice -n 16 timeout 110s npm ci --prefer-offline --ignore-scripts --no-audit --no-fund --maxsockets=2 --fetch-retries=1
cd "$DEV"
```

Execute os três comandos de Forge isolado do roteiro nessa mesma sessão. Para usar a cópia já preparada, defina DEV com o caminho temporário acima, NODE_BIN com a versão indicada e entre em "$DEV". O primeiro ensaio de R17 exigiu incluir as migrações do mesmo commit, já contempladas acima. Nenhuma instalação no checkout. Sem banco de produto.

## Pendências

- T37 — Ambiente focal recuperado. Faltam API completa, lint, build e e2e por runtime. G33 deve usar npm nativo, PG16 e dependências limpas em DEV, um runtime por vez.
- T35 U11 U14 N12 N14 — MCP e transporte têm negativas. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial. G06/G24/G30/G32 devem exercitar dois atores e revisões concorrentes sem fechamento indevido.
- N04 N06 N09 — Ciclo já recusado em Core 506 histórico. P07 cobre impacto, mas faltam decisão de destino e bloqueio contínuo. G07/G08 devem rejeitar regra de produto no Core, ciclos e API incompatível no pipeline.
- T05 T36 T40 T44 N16 N17 — Gate local rejeita prova obsoleta. Faltam jornada completa, composição multi-repo e versão observada. G12/G16/G25 devem testar dois repositórios alterados e um intacto, promoção simulada com hash e contador zero, recusa sem prova.
- T15 — Recuperação OAM e de cadernos não comprova outbox SQL, Git e índice. G09 deve interromper entre destinos e comparar versões, tags e estado do painel após replay.
- T27 T28 N19 N21 — O run P03 não comprova seleção determinística, ACL da biblioteca ou limites de transferência. G16/G18/G20/G26 devem simular fornecedor proibido, erro transitório, limite de tentativas e retomada sem efeitos duplicados.
