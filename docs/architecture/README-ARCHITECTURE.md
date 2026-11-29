# Orbita — arquitetura dos runtimes-base e produtos gerados

O monorepo está na branch única `main`. Forge e Workspace são os nomes físicos
dos seis runtimes-base cujos identificadores persistidos incluem `dev` e `prod`;
esses IDs não devem ser renomeados sem migração explícita. Safdoulas, Suindá,
Gastro Oceânica e Rumo mantêm diretórios, configuração e dados próprios. Control
é um produto gerado adicional, com runtime e banco isolados.

| Produto | ID do runtime | Código | Portas Web/API reservadas | IA para desenvolvimento de código |
| --- | --- | --- | --- | --- |
| Forge | `dev` | `forge/app` | `3001` / `4001` | Sim; executor central |
| Workspace | `prod` | `workspace/app` | `3000` / `4000` | Interface encaminha ao Forge |
| Safdoulas | `safdoulas` | `safdoulas/app` | `3002` / `4003` | Não |
| Suindá | `suinda` | `suinda/app` | `3003` / `4004` | Não |
| Gastro Oceânica | `gastro-oceanica` | `gastro-oceanica/app` | `3011` / `4011` | Não |
| Rumo | `rumo` | `rumo/app` | `3012` / `4012` | Não |
| Orbita Control | `control` | `products/control/app` | `3013` / `4013` | Não no runtime; manutenção usa agente host |

As portas são reservas de configuração; não provam que exista um processo
ouvindo ou que o ambiente esteja operacional. A árvore mantém cópias de runtime
separadas. Fontes comuns registradas em `packages/` são canônicas e suas
projeções são sincronizadas e verificadas pelos comandos Orbita. Workspace é a
superfície diária para demandas e, por APIs autenticadas, operações de ambiente;
mantém quadros fixos para Core, Workspace e Control. A execução de desenvolvimento
no Forge é a regra canônica, mas ainda não foi transferida: o worker de cartões
e as sessões Codex do Workspace permanecem locais. O plugin visual Codex existe
somente no Workspace. Forge é a bancada de execução pretendida e a fonte de
verdade para plugins, subplugins e definições dos quadros técnicos. Control
cria/cadastra ambientes e monitora todos (inclusive Forge). Ainda não foi
comprovada uma Loja operacional de instalação/remoção de plugins por ambiente.
Core é a base limpa sem plugins, derivada das conciliações Forge, e permanece
sem runtime ou banco. O gerador atual ainda usa Workspace como scaffold técnico;
isso diverge do alvo. Os manifestos de linhagem de Rumo e Gastro registram sua
origem histórica Forge; não a reescreva sem reconciliação.

Abra a raiz `orbit/` como projeto no VS Code. Os diretórios `*/app` são limites
de runtime, não repositórios ou branches independentes. Compatibilidade de
plugins, configurações e permissões precisa ser verificada nos seis runtimes;
uma projeção de pacote comum não substitui revisão de diferenças intencionais.

## Isolamento e composição local

Os Compose versionados na raiz atendem os runtimes persistidos `dev` e `prod` e
o helper CONTROL. Safdoulas, Suindá, Rumo e Gastro Oceânica têm Compose e
Dockerfile próprios. Rumo e Gastro agora declaram bancos, volumes de dados,
redes e portas distintas, com Web/API limitadas a loopback. As aplicações ficam
no profile `application`; o Compose padrão não as inicia e migrations continuam
explícitas. Não use o Compose raiz para operar produtos com pilha própria.

Os exemplos de configuração reservam bancos distintos por produto. Isso não
comprova existência, estado ou conectividade de bancos operacionais. Nenhum
banco de produto deve ser compartilhado entre runtimes. Workers, schedulers e
Socket.IO pertencem ao processo API de cada runtime; não há fila externa comum.
Isso diverge do alvo de execução centralizada: o worker de cartões do Workspace
e as sessões Codex ainda executam no próprio runtime e precisam de um gateway
autenticado para um runner Forge independente antes de considerar a arquitetura
concluída.

Orbita Control é um produto Web/API administrativo em `products/control/app`,
com banco isolado. Ele mantém inventário, saúde, monitoramento RAG
somente-leitura, economia estimada, pipeline e operações de provisionamento. O
Workspace já apresenta esses fluxos por uma fachada autenticada quando a URL,
credencial e permissões do Control estão configuradas. A Loja ainda não tem
fluxo comprovado de pacote, instalação e remoção por ambiente; não descreva essa
capacidade como disponível. A criação de ambientes exige autorização Control;
os scaffolds não migram bancos nem iniciam runtimes implicitamente. O antigo
helper CONTROL do Compose, quando ainda presente em arquivos operacionais, não
substitui este produto. Para a análise detalhada do estado, consulte
[`ARQUITETURA-DE-AUTODESENVOLVIMENTO.md`](ARQUITETURA-DE-AUTODESENVOLVIMENTO.md).

## Portas e URLs

| Ambiente | Web | API | Banco |
| --- | --- | --- | --- |
| Forge (`dev`) | `3001` (loopback no Compose) | `4001` (loopback no Compose) | configuração própria |
| Workspace (`prod`) | `3000` (loopback no Compose) | `4000` (loopback no Compose) | configuração própria |
| Safdoulas | `3002` (loopback no Compose) | `4003` (loopback no Compose) | configuração própria |
| Suindá | `3003` (loopback) | `4004` (loopback) | configuração própria; Compose reserva `127.0.0.1:5434` |
| Gastro Oceânica | `3011` (loopback no Compose próprio) | `4011` (loopback no Compose próprio) | banco isolado; host reserva `5436` |
| Rumo | `3012` (loopback no Compose próprio) | `4012` (loopback no Compose próprio) | banco isolado; host reserva `5435` |
| CONTROL | sem porta pública neste repositório | CLI local | depende do Docker socket |

Forge e Safdoulas agora declaram bindings de Web e API em loopback nos arquivos
Compose. Workspace e Suindá também usam bindings locais explícitos. Revise o
binding de cada runtime antes de ativar a pilha. As URLs OAuth existentes que
usam `localhost:4000` ou `localhost:4001` foram mantidas. Se for adicionado um
domínio ou proxy, confira `WEB_ORIGIN`, `API_PUBLIC_URL`, URLs de callback do
Google, Microsoft, GitHub, Dropbox e webhooks antes da troca. Uma integração
externa que dependa de acesso público não funcionará sem um proxy ou publicação
planejada.

## Operação diária

Use `/home/meada/projetos/orbit/control/bin/orbit-env` (ou execute-o após `cd`). A ferramenta administra os ambientes Orbita/cliente cobertos pela configuração; Suindá tem Compose próprio em `suinda/compose.yml`:

```bash
./control/bin/orbit-env status
./control/bin/orbit-env health dev
./control/bin/orbit-env health prod
./control/bin/orbit-env logs dev
./control/bin/orbit-env logs prod
./control/bin/orbit-env start dev
./control/bin/orbit-env stop dev
./control/bin/orbit-env restart dev
./control/bin/orbit-env rebuild dev
./control/bin/orbit-env restart prod
./control/bin/orbit-env rebuild prod
./control/bin/orbit-env migrate dev
./control/bin/orbit-env snapshot prod
./control/bin/orbit-env restore dev <nome-do-snapshot-prod.dump>
./control/bin/orbit-env reset dev <nome-do-snapshot-prod.dump>
./control/bin/orbit-env destroy dev
```

Para consultar a configuração Suindá sem alterar serviços:

```bash
docker compose -f suinda/compose.yml config --quiet
docker compose -f suinda/compose.yml ps
```

Iniciar, parar, reconstruir ou reiniciar Suindá deve ser feito explicitamente
com esse Compose, apontando apenas aos serviços Suindá. Não use o Compose da
raiz para controlar a pilha Suindá.

`restore dev` confirma o checksum, para DEV, limpa **somente o schema DEV**,
restaura o snapshot, executa as migrations DEV e reinicia DEV. Se falhar, DEV fica
parado para inspeção. `destroy dev` remove só o contêiner DEV; o volume do banco
permanece. Para recriá-lo, use `start dev`. `reset dev <snapshot>` é a operação
destrutiva explícita: remove somente o volume `orbit_db_dev_data`, recria o banco,
restaura o snapshot, executa migrations DEV e inicia DEV. Os snapshots ficam em
`control/snapshots/` com permissões restritas e incluem dados sensíveis. A cópia
inicial do PostgreSQL nativo está em `orbit-migration-backups/` fora desta árvore.

Para iniciar manualmente toda a plataforma após uma instalação nova, use
`docker compose -f compose.yml up -d`. Para inspeção direta, `docker compose ps`
e `docker compose logs <serviço>`. O Docker foi habilitado no boot e todos os
serviços usam `restart: unless-stopped`. Dependências saudáveis controlam o
primeiro start; em reboot, uma API que iniciar antes do banco será reiniciada até
o banco estar disponível. **`docker compose down` derruba toda a plataforma** e
não faz parte da operação normal; nunca use `down -v` para manutenção.

## Dados, migrations e segredos

Migrations são de schema e rodam na API do próprio runtime. Cada produto precisa
de banco e configuração isolados; não há replicação entre ambientes. A presença
de exemplos de configuração não comprova existência, estado ou conectividade de
bancos operacionais. Um snapshot é uma cópia pontual dos dados e do schema para
recuperação, seguida das migrations do código Forge após uma restauração no
runtime `dev`. Forge pode divergir de Workspace sem enviar dados de volta. Não
use seeds para copiar dados de negócio.

Classificação inicial das entidades reais do Orbit:

| Classe | Entidades ou arquivos | Regra inicial |
| --- | --- | --- |
| SYSTEM | `schema_migrations`, `users`, `workspaces` | Identidade e estrutura; revisar antes de sincronização seletiva. |
| BUSINESS | `boards`, `lists`, `cards`, `comments`, `attachments`, `comment_attachments`, `notebooks`, `vault_items`, `vault_categories`, `labels`, `checklists`, `planner_rules`, `focus_events` | Dados do usuário; comparar em snapshots. |
| ENVIRONMENT | Caminhos de `ai_projects`, `backup_cloud_settings`, endpoints e destinos de `delivery_*`, URLs públicas | Adaptar ao ambiente; nunca copiar cegamente em sincronização seletiva. |
| RUNTIME | `card_ai_runs`, `card_runs`, `card_run_logs`, `delivery_runs`, `oauth_states`, sessões `.orbit` | Não replicar automaticamente entre ambientes. |
| SECRET | `integration_connections`, `delivery_credentials`, `.env`, `db.env`, chaves de backup e OAuth | Proteger, criptografar e tratar por ambiente. |

Algumas tabelas misturam classes, como `ai_projects`, `plugin_settings` e
`integration_connections`; uma sincronização futura precisará separar campos.
As configurações ativas estão em `workspace/data/config/` e `forge/data/config/`. Os
atalhos `workspace/.env` e `forge/.env` apontam para os respectivos arquivos de API.
Credenciais dos bancos ficam em `workspace/db.env` e `forge/db.env`; CONTROL usa
`control/.env`. Todos são ignorados pelo Git e têm modo restrito.
Os diretórios de código são `workspace/` e `forge/`; os IDs persistidos/Compose
`prod` e `dev` permanecem estáveis e não representam nomes de diretório ou branches.
Os arquivos originais `apps/api/.env` permanecem nos diretórios de origem preservados. Nas
cópias de código, esses arquivos agora contêm as configurações ativas de cada
ambiente, sem credenciais do banco nativo. Em DEV, o backup
criptografado de configuração lê os arquivos ativos de `forge/data/config/`.
O Drive continua conectado à conta inicial, mas os novos backups DEV usam pastas
com prefixo `Orbit DEV` (banco, cofre, configurações e anexos) para não misturar
arquivos com PROD. As contas OAuth copiadas no snapshot devem ser revisadas antes
de liberar integrações externas no DEV.

## Database Isolation

O PostgreSQL nativo 16.15 em `127.0.0.1:5432/orbit` é a fonte original e
permanece intacto como fallback. Seu backup canônico está em
`control/backups/database/original/2026-10-07_00-14-15/`, com `backup.dump`,
`metadata.txt`, `checksums.txt` e `validation.txt`. O dump foi restaurado em
banco temporário isolado e todas as 88 tabelas conferiram com a origem. O dump
usado na migração anterior foi comparado com esse backup: as 88 tabelas também
conferiram. PROD e DEV nasceram, portanto, do mesmo estado original. Não se
reaplicou o backup nos bancos já ativos, para preservar tokens renovados e
registros de backup criados depois da migração.

`orbit-db-prod` e `orbit-db-dev` têm volumes físicos, redes internas e senhas
administrativas diferentes. As APIs usam `orbit_prod_app` e `orbit_dev_app`,
respectivamente, sem superusuário. Cada papel de aplicação é dono apenas das
tabelas e sequências do próprio banco, para executar as migrations existentes.
As credenciais administrativas ficam no CONTROL e nos contêineres dos bancos;
não são montadas em DEV. O CONTROL acessa ambos os bancos somente para backup,
restore e administração explícita. DEV não resolve nem conecta ao banco PROD,
e suas credenciais são rejeitadas por ele.

```bash
./control/scripts/db-verify original ./control/backups/database/original/2026-10-07_00-14-15
./control/scripts/db-backup-prod prod
./control/scripts/db-verify prod <snapshot-prod.dump>
./control/scripts/db-restore-dev dev <snapshot-prod.dump>
./control/bin/orbit-env reset-data dev <snapshot-prod.dump>
./control/bin/orbit-env sync-data dev --from prod
```

`reset-data` exige `dev` e um snapshot PROD com checksum; recria somente o
volume DEV, restaura os dados, restabelece `orbit_dev_app`, aplica migrations e
inicia DEV. `sync-data` cria um snapshot de PROD e o restaura em DEV apenas por
solicitação explícita. Não há reset PROD ou fluxo DEV → PROD. Esses snapshots
integrais contêm hashes de senha, dados do cofre e credenciais OAuth
criptografadas; proteja os arquivos e revise integrações antes de usá-los em
outro ambiente. A futura sincronização seletiva deve separar schema, dados de
negócio, estado de execução e segredos.

O DEV não inicia automaticamente manutenção Google/Outlook, sincronização
Trello nem retomada de deploys copiados. Backups DEV ao Drive continuam ativos
em pastas próprias. Ações externas disparadas manualmente ainda são possíveis;
use contas e destinos de teste ao validar integrações. Para habilitar a
automação externa em DEV de forma deliberada, ajuste
`ORBIT_ALLOW_EXTERNAL_AUTOMATION` no Compose e recrie somente DEV.

## Histórico de recuperação da migração de outubro

As instruções de rollback da migração de 2026-10-06 foram substituídas pela
consolidação em monorepo descrita neste documento. Não renomeie esta árvore,
não procure ou restaure `orbit-dev`/`orbit-prod` e não execute os comandos de
parada/reversão daquele procedimento como forma de recuperar um runtime. Os
seis códigos permanecem em `*/app` dentro deste repositório; os dados e bancos
continuam isolados por produto.

Uma recuperação futura precisa identificar o runtime e o dado afetado, usar um
backup validado em destino isolado e comparar os resultados antes de qualquer
substituição. Este documento não autoriza operações em serviços ou bancos.
