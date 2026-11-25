# Validação da consolidação Orbit — seis ambientes

**Data:** 2026-11-25  
**Estado:** validação técnica concluída nos seis ambientes; limites históricos e testes visuais não executados estão descritos abaixo.

## Código e compatibilidade

- `npm test` na raiz, repetido após a publicação 1.17.69: 212/212 aprovados, 0 falhas (5m54s).
- Suítes unitárias das APIs, repetidas nos seis runtimes: Forge 402/402; Workspace 404 aprovados, 1 ignorado; Safdoulas 491 aprovados, 4 ignorados; Suindá 860 aprovados, 4 ignorados; Rumo 400 aprovados, 4 ignorados; Gastro Oceânica 401 aprovados, 4 ignorados. Nenhuma falha. Os skips são os cenários definidos pelos scripts para capacidades opcionais ou não habilitadas no runtime.
- Após a correção de tipagem do plugin de relatórios Gastro, sua suíte direcionada passou: 15/15.
- Builds de produção (lint, TypeScript e Next.js) passaram nos seis runtimes.
- `shared check`: aprovado após reconciliação oficial; Core 1.17.69 (278 mappings) e UI 1.4.62 (107 mappings), sem divergências ou atualizações pendentes. A atualização 1.17.69 publica somente os dois contratos de teste alterados e seus locks nos seis runtimes.
- `scripts/verify-plugin-compatibility.mjs`: “Compatibilidade de plugins alinhada em 6 runtimes.”
- Os typechecks da API passaram nos seis runtimes após a publicação compartilhada. `git diff --check` também passou.
- Ajustes que surgiram na validação: histórico de revisão sem atualização síncrona no efeito; importações ociosas removidas; correções de tipagem e estado por escopo no relatório Gastro; formatação financeira Gastro sem literais BigInt incompatíveis com ES2017.

## Bancos e migrations

Auditoria final dos seis bancos locais em PostgreSQL 16.15, com transações `READ ONLY`, timeouts e comparação dos checksums do ledger com os arquivos-fonte atuais. Todos estão isolados por banco e papel. Os papéis Rumo/Gastro foram criados sem `SUPERUSER`, `CREATEDB` ou `CREATEROLE`; são proprietários somente do próprio banco.

| Runtime | Banco / papel | Migrations aplicadas | Estado final | Backup local | Integridade |
| --- | --- | ---: | --- | --- | --- |
| Forge | `orbit_native_dev` / `orbit_dev_app` | 13 anteriores | 169 ledger / 128 fontes; sem migration-fonte ausente ou checksum divergente | `orbit-2026-11-25T13-12-44-379Z-9504b994.backup.enc` | `0e95dc6f1e9c98ef1041d6959c9b07a87cf7819922c151ce4329efd53f8b56e6` |
| Workspace | `orbit_native_prod` / `orbit_prod_app` | 14 anteriores | 126 ledger / 126 fontes; sem ausentes ou divergentes | `orbit-2026-11-25T13-12-58-422Z-bd4976dc.backup.enc` | `6f1ded3bdee7d537422932f6e4135404b7891c7b90b9d7d77084c901300eeef6` |
| Safdoulas | `safdoulas_native` / `orbit_safdoulas` | 14 anteriores | 139 ledger / 139 fontes; sem ausentes ou divergentes | `orbit-2026-11-25T13-13-10-413Z-f89ffc6c.backup.enc` | `3c9dec15a864212eaeadd97c017c2e818b3d18fd34898efad1b11e3fad0d3ef7` |
| Suindá | `suinda_native` / `suinda_dev` | 11 nesta validação | 178 ledger / 177 fontes; sem fontes ausentes ou divergentes; 1 registro histórico preservado | `orbit-2026-11-25T20-32-41-107Z-66bf1d33.backup.enc` | `9c461537ffe5afee3443f360653a75e922219627a6b9fe45a1333603e2df5df3` |
| Rumo | `orbit_rumo` / `orbit_rumo_app` | 128 em banco novo | 128 ledger / 128 fontes; sem ausentes ou divergentes | backup vazio pré-migration e snapshot pós-seed verificados | `f04694267aec13cec488a1d4df1ece57c9f0848fb651f087a48c639788427f34` |
| Gastro Oceânica | `orbit_gastro_oceanica` / `orbit_gastro_oceanica_app` | 138 em banco novo | 138 ledger / 138 fontes; sem ausentes ou divergentes | banco criado vazio; snapshot pós-seed criptografado verificado | `d870fabc6811c9358d98cceb7b9e922097ff48f6d6ae4f751059cf64` |

Backups verificados estão em `.orbit/local/migration-backups/{forge,workspace,safdoulas,suinda,rumo,gastro-oceanica}`. Forge, Workspace e Safdoulas mantiveram as contagens anteriores: respectivamente 10/11/433/13/3, 1/8/100/0/1 e 12/5/10/0/2 (usuários/quadros/cartões/anexos/workspaces). Suindá permaneceu em 4/2/1/0/1, com 3 listas, antes e depois das migrations.

Suindá teve locale `en_US.UTF-8` gerada no host e o PostgreSQL local reiniciado uma vez. A conexão foi então confirmada e as 11 migrations pendentes aplicadas pelo `migrateVersions`, em transação; o backup criptografado foi criado e verificado antes. Rumo e Gastro não tinham banco nem configuração de aplicação. Foram criados com os nomes dos perfis, locale `pt_BR.UTF-8`, roles isolados e `.env` local modo `0600` (arquivos ignorados pelo Git). Uma tentativa inicial de aplicar somente `migrateVersions` em Rumo vazio falhou por faltar o schema-base e foi revertida integralmente; a verificação confirmou que nenhum objeto parcial permaneceu. Como ambos eram bancos novos e vazios, o entrypoint oficial `src/migrate.ts` executou bootstrap de schema, migrations e seed; cada um ficou com ROOT fictício, workspace, quadros, listas e cartão demonstrativo. Rumo teve snapshot vazio pré-migration e ambos têm snapshot criptografado pós-seed. As credenciais dos ROOTs estão apenas nos respectivos `.env`; nenhum segredo foi registrado neste relatório.

Não foi usado Docker. Os bancos novos não tinham cópias, cofre ou anexos prévios para distribuir; as migrations e seeds não enviaram dados a serviços externos. O cluster temporário de integração continua separado dos bancos persistentes.

## Bancos sintéticos e integração

Por autorização explícita para usar dados fictícios coerentes, foi criado um cluster temporário PostgreSQL 16, sem Docker, limitado a `127.0.0.1:34675`. Cada runtime recebeu seu próprio banco e papel não-superusuário; nenhum `.env` de produto foi editado e os seis bancos reais permaneceram separados. Os bancos temporários começaram vazios e foram preparados pelo `db:migrate` oficial com registros sintéticos de demonstração (ROOT fictício, workspace/quadro e conteúdo de exemplo). Os papéis, banco e contagens foram conferidos por consultas `READ ONLY` após os testes:

| Runtime | Banco sintético / papel | Migrations no ledger | Registros sintéticos conferidos (usuários, quadros, cartões, workspaces) |
| --- | --- | ---: | --- |
| Forge | `orbit_verify_dev` / `orbit_dev_app` | 128 | 1, 2, 1, 1 |
| Workspace | `orbit_verify_workspace` / `orbit_prod_app` | 126 | 1, 2, 1, 1 |
| Safdoulas | `orbit_verify_safdoulas` / `orbit_safdoulas` | 139 | 1, 2, 1, 1 |
| Suindá | `orbit_verify_suinda` / `suinda_dev` | 177 | 2, 2, 1, 1 |
| Rumo | `orbit_verify_rumo` / `orbit_rumo_app` | 128 | 1, 2, 1, 1 |
| Gastro Oceânica | `orbit_verify_gastro_oceanica` / `orbit_gastro_oceanica` | 138 | 1, 2, 1, 1 |

As verificações de ledger contra os arquivos-fonte confirmaram os mesmos totais e nenhum checksum divergente nos seis bancos sintéticos. As suítes `test:integration` foram executadas com o harness local que fornece a conexão do banco ao mesmo host/porta/banco, sem chamar Docker:

| Runtime | Resultado final |
| --- | --- |
| Forge | 26 aprovados, 0 falhas |
| Workspace | 26 aprovados, 0 falhas |
| Safdoulas | 15 aprovados, 1 ignorado por política de código assistivo, 0 falhas |
| Suindá | 15 aprovados, 1 ignorado por política de código assistivo, 0 falhas |
| Rumo | 15 aprovados, 1 ignorado por política de código assistivo, 0 falhas |
| Gastro Oceânica | 15 aprovados, 1 ignorado por política de código assistivo, 0 falhas |

Nos quatro produtos assistivos, o caso de execução de código é ignorado nesta suíte porque a capacidade deve permanecer bloqueada; testes próprios da política de runtime cobrem a negação. Os cenários de coordenação usam diretórios temporários em filesystem separado de marcadores antigos e preservam qualquer raiz ainda referenciada por marcador de quarentena. Isso evita apagar evidência de ownership ou reutilizar o mesmo inode como se fosse uma execução nova. Os ajustes também fazem o teste do catálogo Git respeitar `ORBIT_HIDDEN_PLUGINS` do runtime.

## Reconciliação histórica e limites

- O harness `test:integration:dev` não foi usado, pois seu wrapper controla Docker. Em vez disso, as suítes `test:integration` foram executadas contra bancos sintéticos independentes, com identidade limitada ao próprio banco e sem provisionamento Docker. Testes de navegador não foram executados, conforme a restrição persistente de navegador/Chromium.
- A auditoria operacional `READ ONLY` dos seis bancos confirmou os totais registrados na tabela acima depois do restart do PostgreSQL. O cluster temporário de integração foi parado após seu uso; não foi usado para os bancos persistentes.
- Forge conserva 41 entradas históricas no ledger sem arquivo de migration no runtime atual; não há migrations-fonte ausentes nem divergências de checksum. A inspeção não encontrou tabelas com prefixos de Safdoulas, Suindá, Rumo ou Gastro nesse banco. Suindá conserva a entrada histórica `175_workspace_branding.sql`, ausente da fonte atual; a migration atual 176 está aplicada. Essas entradas foram preservadas, sem reescrever histórico.
- A suíte de navegador não foi executada, conforme a restrição persistente de Chromium. Os resultados funcionais documentados cobrem testes unitários, integração em bancos sintéticos, builds/typechecks e os checks de compatibilidade. Não houve mudança de código nesta etapa de bancos, portanto os testes completos já registrados não foram repetidos.
- As credenciais locais novas e as chaves de backup estão em `.env` ignorados pelo Git e com permissão `0600`; perder as chaves impede recuperar seus backups criptografados. Não foram enviados segredos a serviços externos.
- A árvore de trabalho continha alterações anteriores extensas, preservadas. Houve um reinício do PostgreSQL local para carregar a locale de Suindá. Não houve commit, push, deploy, Docker ou perda de dados.
