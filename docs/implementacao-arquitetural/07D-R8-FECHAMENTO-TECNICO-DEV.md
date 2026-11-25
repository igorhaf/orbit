# ORBIT — 07D-R8 | Fechamento técnico e preparação operacional do DEV

Revalidação em 20/11/2026. Escopo desta execução: toggle de configurações de plugins no Forge/DEV. Não houve deploy, restart, mudança operacional no banco, alteração em PROD/outros produtos, commit, push, limpeza Git ou ativação editorial.

## 1. Resumo executivo

- **Prontidão técnica do toggle DEV: PRONTO COM RESTRIÇÕES.** A composição `legacy`/`paused`/`participant`, writer SQL restrito, CAS, atualização entre processos e recuperação foram novamente exercitados em PostgreSQL 16 descartável com credenciais sintéticas. Builds API e Web do Forge passaram.
- **Prontidão de implantação no banco DEV: PENDENTE DE APROVAÇÃO E INFRAESTRUTURA.** A leitura atual confirma que o login geral continua owner e pode escrever nas tabelas protegidas. Migrations 157, 158 e 212 não estão no ledger do DEV.
- Discovery Review permanece indisponível. Nenhuma migration, ACL, credencial ou configuração foi aplicada ao DEV real.

## 2. Baseline e estado Git

- Branch `main`, igual a `origin/main`, HEAD `cd673be` (`new arquiteture alpha2`). O relatório anterior citava `48b3328`; esse baseline estava desatualizado.
- Core **1.16.8**; UI **1.4.5**.
- A árvore já continha alterações em documentação e nos runtimes. Foram preservadas. Nesta retomada, além deste relatório, foi corrigida uma fixture de paginação em `records.spec.ts`; nenhum código do toggle/produção foi alterado.
- Sem `reset`, `clean`, `restore`, rebase, commit ou push.

## 3. Arquivos diretamente relacionados

Código/composição mantidos conforme baseline: `forge/app/apps/api/src/main.ts`, `db.ts`, `plugins/plugin-settings.ts`, `plugin-settings-host.ts`, `plugin-settings-boundary.ts` e `check-core-projections.mjs`.

Procedimento e testes: `tools/orbit/dev-db-cutover/README.md`, scripts `r6-*`, `r6-clone.postgres.spec.ts`, `transition.postgres.spec.ts`, `forge/app/experimental/plugin-settings-http.postgres.spec.ts` e fixtures HTTP. A integração funcional está implementada desde R7; esta execução a revalidou. Em `forge/app/apps/api/src/plugins/records/records.spec.ts`, corrigiu-se o índice do cursor usado pela fixture de paginação e os asserts correspondentes.

## 4. Composição do host

A API Forge seleciona `legacy`, `paused` ou `participant`. O modo participante requer arquivos privados distintos, regulares, absolutos, UID esperado e modo `0600`; verifica banco, papéis, ACLs, migration 212/guard/triggers, domínio e revisão no startup. O pool privado fica encapsulado no serviço; falha de verificação não faz fallback ao pool geral. O shutdown drena operações e fecha o pool.

Esses controles técnicos não autorizam o cutover. Código executado com o UID da API continua dentro da fronteira de confiança do host.

## 5. Fronteira de escrita

O toggle participante usa pool geral sem DML protegido e identidade privada separada para o writer. A escrita usa geração SQL e lock consultivo, CAS, transação e reconciliação após resultado incerto. A auditoria não promove a identidade SQL a autoridade editorial. O clone confirmou que DML legado continua recusado após o corte simulado.

## 6. Ambiente de testes

Os ensaios PostgreSQL usaram PostgreSQL 16 descartável, identidades e dados sintéticos, socket privado, serviços externos desligados e, no bootstrap, executor Codex falso. Nenhum teste escreveu no DEV real. O clone usa a exportação de schema local apenas por conexão previamente identificada e somente leitura.

## 7. Fluxos homologados

No clone foram exercitados bootstrap da API real, autenticação/autorização, instalação e dependências de plugins, estados e configurações, workers/filas, usuários e acessos, quadros/listas/cartões, workspaces, Registros/protocolos, auditoria/triggers, sequência de migrations pelo migrador versionado, backup/restore e reaplicação de ACLs. O harness HTTP cobre duas APIs independentes, toggle, último quadro obrigatório, CAS, polling, hints duplicados/perdidos, instância offline, restart, revogação, falhas após COMMIT e ausência de replay automático.

SMTP, OAuth, entrega externa de webhook, backup criptografado, Codex real e escritores remotos não foram acionados ou comprovados.

## 8. Testes desta revalidação

**170 aprovados, 0 falhas de asserção.** Grupos: Core R02/R08 e snapshot 63; geração/R3C/R5-PRE/R5A 43; clone R6/R5C-A 18; HTTP multi-processo 11; webhooks 8; Registros 27. Não há repetição contada nos 170.

Comandos executados:

- `./forge/app/node_modules/.bin/tsx --tsconfig forge/app/apps/api/tsconfig.json --test packages/orbit-core/src/execution/{discovery-review-repository,editorial-authorization-snapshot}.spec.ts` — 63/63.
- `./forge/app/node_modules/.bin/tsx --tsconfig forge/app/apps/api/tsconfig.json --test packages/orbit-core/src/execution/editorial-authorization-generation.postgres.spec.ts` — 43/43.
- `ORBIT_R6_REHEARSE_DEV_SCHEMA=1 ORBIT_R6_BOOTSTRAP_API=1 ./forge/app/node_modules/.bin/tsx --tsconfig forge/app/apps/api/tsconfig.json --test tools/orbit/dev-db-cutover/{r6-clone,transition}.postgres.spec.ts` — 18/18.
- `./forge/app/node_modules/.bin/tsx --tsconfig forge/app/experimental/tsconfig.plugin-settings.json --test forge/app/experimental/plugin-settings-http.postgres.spec.ts` — 11/11.
- `./forge/app/node_modules/.bin/tsx --tsconfig forge/app/apps/api/tsconfig.json --test forge/app/apps/api/src/plugins/webhooks.spec.ts` — 8/8.
- `./forge/app/node_modules/.bin/tsx --tsconfig forge/app/apps/api/tsconfig.json --test forge/app/apps/api/src/plugins/records/records.spec.ts` — 27/27.

## 9. Regressão de Registros

Na primeira reexecução, a suíte expirou porque a fixture de paginação lia `args[2]` (tipo solicitado, sempre `null`) como cursor temporal, em vez de `args[3]`; o serviço então recebia repetidamente a primeira página de 100 itens e a promessa nunca terminava. O fixture e os slices dos asserts foram alinhados às posições reais dos parâmetros SQL. O teste focal passou e a suíte completa passou **27/27**, sem timeout. O scanner ClamD local também passou dentro da suíte.

## 10. Build e qualidade

- Forge API: `npm run build -w apps/api` — **passou**, exit 0; verificação das projeções Core, ESLint e TypeScript.
- Forge Web: `npm run build -w apps/web` — **passou**, exit 0; ESLint, compilação Webpack, TypeScript, 23 páginas e otimização.
- `git diff --check` — passou após a atualização final do código e do relatório.
- Builds atuais dos outros cinco runtimes não foram repetidos nesta revalidação. Os 147 erros de lint citados em R7 não bloqueiam o build atual do Forge e não foram reproduzidos nele.

## 11. Compatibilidade e projeções

- `node tools/orbit/cli.mjs shared check`: `ok: true`; Core 1.16.8, 244 mappings; UI 1.4.5, 79 mappings; zero atualizações, locks pendentes ou diagnósticos.
- `node scripts/verify-plugin-compatibility.mjs`: compatibilidade alinhada nos seis runtimes.
- `node tools/orbit/cli.mjs catalog --all`: exit 0, seis runtimes, resultado global `ok: true`, zero diagnósticos globais.

## 12. Migrations e checksums

No DEV real, o ledger tem 156 entradas e o diretório de migrations do Forge contém 125 arquivos. `157_card_revisions.sql`, `158_workspace_coordination.sql` e `212_editorial_authorization_generation.sql` não estão registrados; os objetos da 212 não existem no banco. Há oito migrations locais pendentes (`155`, `156`, `159`, `160`, `207`, `208`, `209`, `213`) e 41 entradas do ledger sem arquivo local. Não se deve aplicar apenas 157/158/212 sem reconciliação do histórico.

Checksums locais conferidos: 157 `9b27fe92e7678e1e40cc7b1a0244ef26dfa0bc4ec24fbe886fe73093401cf6f5`; 158 `96782de43169df7f2acc280d147693ffb7079f5ff9d6c61aec16af89f5877d35`; 212 `2619740b0897181d8503f398bc37a16d054b581c83843c9ae4df2bc8dab9d8e9`. As cópias Forge de 157/158 coincidem byte a byte com Core. No clone, 157/158 foram executadas pelo migrador versionado; a 212 foi ensaiada no procedimento transacional. Nenhuma foi aplicada ao DEV real.

## 13. Diagnóstico somente leitura do DEV

Executado com `ORBIT_R8_INSPECT_DEV=1 node tools/orbit/dev-db-cutover/r8-inspect-dev.mjs`. O script leu apenas `forge/app/apps/api/.env`, validou antes da conexão o alvo fixo DEV e não imprimiu a URL nem senha. A sessão confirmou `orbit_native_dev`, `127.0.0.1:5432`, PostgreSQL 16.15, `orbit_dev_app`, transação `READ ONLY`, `statement_timeout=5s` e `lock_timeout=2.5s`.

O diagnóstico consultou apenas catálogo, ledger, ACL/ownership, configuração sanitizada e atividade visível. Não realizou DDL, DML, GRANT, REVOKE ou migration.

## 14. Privilégios observados

`orbit_dev_app` não é superuser, não cria roles/bancos, não tem memberships nem `BYPASSRLS`; herda privilégios e é owner do banco, pode `CREATE` em `public` e criar temporárias. É owner de 143 objetos de classe, uma extensão (`pgcrypto`) e 14 funções. É owner de `plugin_settings` e `plugin_installations`, com SELECT/INSERT/UPDATE/DELETE/TRUNCATE/TRIGGER efetivos; não há ACL explícita. Portanto, a escrita legada protegida **não** está cercada no DEV real.

O script não encontrou sessões concorrentes visíveis no instante da consulta. Isso não prova drenagem futura nem ausência de escritores em outras máquinas.

## 15. Configuração real do host

Modo observado: implícito (`legacy`); caminhos de aprovação e credencial privada ausentes. Foi verificada somente a identidade runtime geral. Writer, leitor e migrador distintos não foram autenticados no diagnóstico e sua ausência não foi inferida a partir disso.

## 16. R02, R06 e R08

- **R02 aberto:** a verificação de providers cobre o limite local antes do despacho de COMMIT, mas não estabelece sincronização entre processos após esse despacho. Discovery Review permanece `unavailable`.
- **R06:** clone, ACL e restore exercitados; identidade e schema reais impedem cutover.
- **R08:** ordem de locks foi corrigida nos writers comprovados; os 13 locks SHARE permanecem. Outros writers e contenção global seguem sem prova. Esses itens editoriais não ativam nem autorizam o toggle.

## 17. Gates G1–G7

| Gate | Clone descartável | DEV real |
|---|---|---|
| G1 identidades/privilégios | papéis distintos e grants mínimos exercitados | **bloqueado:** login geral é owner; identidades separadas não comprovadas |
| G2 migrations/schema | sequência e 212 ensaiadas | **bloqueado:** 157/158/212 ausentes; ledger divergente |
| G3 escrita exclusiva | escrita legada recusada | **bloqueado:** escrita protegida ainda permitida |
| G4 fluxos da aplicação | fluxos descritos na seção 7 | **parcial:** sem cutover e sem integrações externas |
| G5 consistência | CAS, falhas, polling e restart aprovados | **parcial:** não exercitada no modo participante real |
| G6 contingência | rollback/restore isolado e ACL revalidada | **bloqueado/parcial:** restore operacional não comprovado |
| G7 multi-instância | duas APIs independentes aprovadas | **parcial:** topologia e writers remotos desconhecidos |

## 18. Cutover e rollback

`tools/orbit/dev-db-cutover/README.md` é a entrada canônica. Sequência: `r6-ownership-plan.sql` → `r6-preflight.sql` → `r6-prepare.sql` → `r6-validate.sql` → aprovação/montagem de host. Os arquivos anteriores sem prefixo `r6-` são identificados como fixtures/regressões, não como procedimento alternativo. Em COMMIT incerto, reconcilia-se por conexão nova; a contingência preserva a ACL protetiva; restore usa destino isolado e reaplica ACL. Scripts exigem condições de parada e aprovação; não foram executados no DEV.

## 19. Bloqueios e evidência exigida

DBA/operação ainda precisam reconciliar o ledger (156 registros versus 125 arquivos locais), aprovar plano de migrations, provisionar owner/migrador/runtime/writer/leitor distintos, validar ownership e ACLs, inventariar e drenar writers, comprovar backup/restore isolado e aprovar janela. A configuração de host só pode ser montada após essa prova e aprovação operacional. A observação local de processos não elimina escritores remotos.

## 20. Decisão e próximas ações

**Prontidão técnica do toggle DEV:** PRONTO COM RESTRIÇÕES. O teste completo de Registros passou 27/27; testes do toggle, regressões direcionadas e builds Forge passaram. Integrações externas e inventário de writers remotos não foram comprovados.

**Prontidão de implantação no banco DEV:** PENDENTE DE APROVAÇÃO E INFRAESTRUTURA.

1. DBA reconcilia schema/ledger e prepara plano aprovado para migrations.
2. Provisionar e validar identidades SQL separadas e matriz mínima de ACLs.
3. Operação inventaria writers locais/remotos, bloqueio, drenagem, backup e restore.
4. Após aprovação explícita, repetir preflight R6 em conexão nova e interromper diante de qualquer divergência.
5. Só depois dos gates SQL e de aprovação do host, montar uma instância participante e executar aceitação operacional.

## Anotação posterior de escopo

Após a revalidação R8, foi acrescentado um teste canônico que chama as oito rotas HTTP de execução de código e comprova que os quatro runtimes de produto retornam 403 antes de acessar ator/serviço; Forge e Workspace foram pulados por serem permitidos. Uma missão posterior de integração dos seis ambientes também alterou o registro de plugins para receber o runtime do host e ocultar plugins de programação nos quatro produtos, preservando-os no Forge/Workspace. A publicação oficial projetou o Core nos seis runtimes. Core atual: `1.16.17` (250 mappings); UI `1.4.5` (79 mappings).

Foi identificada e fechada uma lacuna adicional na fronteira do worker: jobs de código que já estivessem enfileirados antes da restrição agora são encerrados como falha antes de alcançar layout ou executor. Testes focados de rota e worker: 8 aprovados nos quatro produtos; 4 skips nos dois runtimes autorizados; 0 falhas. Em incremento posterior, as filas de webhooks nos seis runtimes passaram a compartilhar a consulta com teto de oito tentativas; testes direcionados passaram 51/51. As migrations forward compartilhadas `214_webhook_event_version.sql` e `215_auth_mfa_recent_index.sql` cobrem a coluna de versão de webhook e o índice de consulta MFA; testes de contrato passaram 12/12 e o PostgreSQL descartável confirmou idempotência e preservação de schema existente. Nenhum banco de produto foi acessado. TypeScript das APIs passou nos seis runtimes. `shared check`, compatibilidade de plugins e `git diff --check` passaram sem diagnósticos. Este incremento não executou lint ou build integral; builds integrais anteriores estão registrados acima.

Validação posterior de 20/11/2026: builds completos de API e Web passaram nos seis runtimes com Core `1.16.18`; após a última atualização para Core `1.16.19` (API), builds de API passaram nos seis. `shared check` confirmou Core `1.16.19`/253 mappings e UI `1.4.5`/79 mappings sem drift, o verificador de compatibilidade passou e `git diff --check` não encontrou erros. Isso não altera os gates operacionais do DEV descritos neste relatório.

Essas publicações, projeções e alterações nos pontos de inicialização dos seis produtos ultrapassaram a restrição explícita deste R8 de não publicar Core nem alterar outros produtos. A visibilidade de plugins de programação é parte da missão ampla de compatibilidade, mas está fora da homologação do toggle e não muda a decisão operacional acima. Registro a divergência de escopo para revisão; não houve commit, push, deploy ou operação no banco DEV.

## Revalidação dirigida em 20/11/2026

Na retomada, o harness R6 foi executado novamente com clone local descartável e leitura estrutural do DEV em sessão read-only: **18/18** resultados passaram, incluindo API real, dois processos independentes, RBAC, usuários, MFA sintético, filas, Registros, workspaces, backup/restore e reaplicação de ACLs. As regressões editoriais/R02/R08, R3C, R5-PRE/R5A e snapshot passaram **106/106**. O harness HTTP passou **11/11**; Registros e webhooks passaram **35/35**. Total desta rodada: **170 aprovados, 0 falhas, 0 skips** (comando agregado não contado novamente por suíte).

Builds do Forge repetidos após as alterações atuais: `npm run build -w apps/api` e `npm run build -w apps/web`, ambos aprovados com projeção compartilhada, lint e TypeScript. O Webpack/Next gerou as 23 páginas. `shared check` confirmou Core `1.16.19`/253 mappings e UI `1.4.5`/79 mappings, sem drift; `verify-plugin-compatibility` alinhou os seis runtimes; `git diff --check` passou. O estado Git continua na branch `main`, HEAD `cd673be`, com 179 caminhos já modificados/não rastreados; todos foram preservados. Nenhum serviço foi iniciado/reiniciado, nenhum banco operacional recebeu escrita e não houve commit/push.

Essa rodada não reduz os bloqueios de implantação do DEV: o clone comprova o comportamento do código, enquanto a role geral observada no DEV real ainda possui ownership e escrita protegida, o ledger segue divergente e falta aprovação/provisionamento operacional.

## Verificação suplementar da árvore atual

Após o incremento de compatibilidade realizado em paralelo à manutenção do DEV, a fonte compartilhada atual é Core `1.16.21` (253 mappings) e UI `1.4.6` (79 mappings). `shared check` e `verify-plugin-compatibility` passaram; catálogo validado nos seis runtimes, com zero diagnósticos. Os builds completos de API e Web e o PostgreSQL descartável do toggle já haviam passado nesta árvore; a verificação de tipo/API e Web dos seis runtimes também passou.

O check de impacto suplementar executou as suítes afetadas por runtime: **2.480 aprovados, 0 falhas, 5 ignorados** (Forge/dev: 328/2 skips; Workspace/prod: 312/3 skips; Safdoulas: 409; Suindá: 739; Gastro Oceânica: 363; Rumo: 329). Esses resultados são distintos dos 170 testes de regressão R8 e não são somados ao total da seção 8.

A suíte mais ampla `orbit-tooling` teve **179/194 aprovados e 15 falhas**, portanto a verificação ampliada do monorepo não está totalmente verde. As falhas observadas incluem fixtures ainda procurando `dev/app` e `prod/app`, testes que encontraram marcadores globais de ownership criados por outras execuções concorrentes, além de falhas em asserções de recuperação lexical e validação de evidência. Elas não exercitam o toggle de plugins nem invalidam os testes focados R8, mas precisam de uma rodada própria de reconciliação do tooling; não foram alterados aqui para manter o escopo do sprint DEV.

`git diff --check` passou após este registro. Estado observado: branch `main`, HEAD `cd673be`, 210 caminhos modificados/não rastreados já presentes e preservados. Não houve operação de ciclo de vida, escrita operacional de banco, commit ou push. A prontidão técnica permanece **PRONTO COM RESTRIÇÕES**; a implantação permanece **PENDENTE DE APROVAÇÃO E INFRAESTRUTURA**.

## Revalidação final do toggle e do DEV — 20/11/2026

Uma repetição adicional do clone identificou `permission denied for table card_custom_values` no `GET /boards` do `main.ts` real. O endpoint carrega campos personalizados e seus valores no bootstrap do quadro. Acrescentei somente `SELECT` nas tabelas `custom_fields` e `card_custom_values` ao script de ACL restrita `tools/orbit/dev-db-cutover/r6-runtime-acl.sql`; não concedi DML nem alterei o guard das configurações. O teste inicial falhou nesse fluxo; após a correção, o clone R6 passou 12/12 e a transição R5C-A passou 6/6.

Regressões finais direcionadas: contratos/editorial/R02/R08 e snapshot 63/63; geração/R3C/R5-PRE/R5A 43/43; clone R6 12/12; transição R5C-A 6/6; HTTP multiprocesso 11/11; Webhooks e Registros 35/35. Total final: **170 aprovados, 0 falhas, 0 skips**. A tentativa inicial com o grant ausente foi corrigida e não está incluída na contagem final.

O diagnóstico autorizado em modo read-only confirmou novamente DEV `orbit_native_dev` em `127.0.0.1:5432`, PostgreSQL 16.15 e login geral `orbit_dev_app`. O ledger tem 156 registros; há 127 arquivos locais, dez migrations locais não registradas (incluindo 157, 158, 212, 214 e 215) e 41 registros sem arquivo local. 157, 158 e 212 não constam do ledger e os objetos da 212 não existem. Não há divergência de checksum entre migrations locais e registradas. O login geral continua owner do banco e das tabelas `plugin_settings`/`plugin_installations`, com escrita, `TRUNCATE` e `TRIGGER`; é owner de 143 objetos de classe, pode criar no schema público e criar temporárias. O modo do host é implícito (`legacy`) e não há caminhos de aprovação ou credencial writer configurados. Apenas essa identidade geral foi autenticada; nenhuma conclusão sobre credenciais writer/leitor/migrador foi inferida.

Na árvore atual, `shared check` passou sem drift: Core `1.16.22`/253 mappings e UI `1.4.10`/80 mappings. A verificação de compatibilidade dos seis runtimes passou; catálogo global retornou zero diagnósticos. Builds completos Forge API e Web passaram, incluindo projeção Core, lint, TypeScript e 23 páginas. `git diff --check` passou após este adendo. Estado observado: branch `main`, HEAD `cd673be`, 257 caminhos modificados/não rastreados no total; todas as alterações anteriores foram preservadas. A única mudança de implementação desta revalidação foi o grant de leitura no script R6 acima. Nenhum serviço operacional foi iniciado/reiniciado, banco real recebeu escrita, nem houve commit/push.

As decisões finais não mudam: **toggle DEV — PRONTO COM RESTRIÇÕES**; **implantação no banco DEV — PENDENTE DE APROVAÇÃO E INFRAESTRUTURA**. O grant novo só integra o pacote para revisão e ensaio; não foi aplicado ao DEV. O cutover aguarda reconciliação e aprovação do plano de migrations, identidades SQL separadas, inventário/drenagem de writers, backup/restore comprovados e aprovação operacional explícita.
