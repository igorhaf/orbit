# Migração do Control para o Workspace

**Data:** 30/11/2026  
**Status:** aplicada no banco local do Workspace; runtime legado retirado do monorepo.

## Resultado

Orbita Control foi descontinuado. Não existe mais o produto `products/control`, seu registro de runtime, seu ambiente de projeto nem seu quadro no banco do Workspace. As capacidades administrativas foram incorporadas ao runtime e ao banco isolado do Workspace. O Forge continua sendo a fonte do catálogo de plugins e o executor de alterações.

## Demandas preservadas

- Quadro antigo: `Orbita Control · Requisitos de desenvolvimento`, ID `765c2b7d-1c57-4cb4-b083-c67b68cb2847`.
- Quadro de destino: `Workspace`, ID `046c6642-5b22-41fc-a764-a33407dbcdb3`.
- Lista de destino: `Backlog`, ID `9a986b4b-c7b7-4440-94da-10c9803f982e`.
- Os 7 cartões foram movidos conservando IDs, revisões, conteúdo e atividade. O quadro Workspace passou a ter 15 cartões ativos.
- Visitas e membros do quadro antigo foram transferidos. As referências a esse quadro foram redirecionadas ao Workspace.
- 14 eventos de automação que ainda estavam pendentes no quadro antigo foram encerrados durante a primeira movimentação; não foram reexecutados, pois apontavam para um quadro que deixou de existir.

A migration `workspace/app/apps/api/sql/migrations/229_retire_control_environment.sql` mantém essa conversão para bancos que ainda tenham o quadro antigo. A execução é transacional e falha se não encontrar o quadro Workspace canônico ou deixar cartões no quadro de origem.

## Capacidades que agora pertencem ao Workspace

Inventário e saúde dos ambientes, monitoramento RAG read-only, métricas de economia de IA, pipeline Forge → Workspace, provisionamento, rastreios externos e criação de quadros vinculados são atendidos por APIs autenticadas do Workspace. A tela de arquitetura em tempo real foi adicionada à navegação administrativa em **Arquitetura em tempo real** (`/architecture`); rastreios externos ficam em `/spider-operations`.

A criação de ambientes e quadros verifica as permissões administrativas do Workspace. A validação não depende mais do papel legado `control-service`. O produto Adope e Safdoulas não mantêm proxy ou tela que chame uma API Control antiga. O catálogo de plugins continua conciliado pelo Forge; `platform-operations` é definido no Forge e exposto como capacidade de interface no Workspace.

## Arquivos e configuração

- `products/control/` e `docs/products/control/` foram retirados da árvore do monorepo.
- O runtime antigo e seus arquivos de unidade desativados foram preservados fora do projeto em `/home/meada/.local/share/orbit/retired/control-2026-11-30`, com diretório privado. Isso não é uma cópia ativa do produto.
- Estado operacional e configuração foram movidos para o diretório privado do Workspace; credenciais não estão neste relatório.
- Credenciais antigas `ORBIT_ENVIRONMENT_CONTROL_*` foram removidas dos arquivos privados dos ambientes que as tinham. O token de acesso ao endpoint operacional do Forge agora usa `ORBIT_SPIDER_WORKSPACE_API_TOKEN` no Forge e `ORBIT_SPIDER_FORGE_API_TOKEN` no Workspace.
- O perfil `control-maintainer` e o plugin visual `control-console` foram removidos. Os plugins administrativos remanescentes de Adope/Safdoulas foram retirados de seus catálogos e registros.

O encerramento das unidades `native-control-api.service` e `native-control-web.service` foi aplicado sem reiniciar Workspace ou outros produtos.

## Verificação do banco

Consulta read-only após a migration `229`:

| Verificação | Resultado |
| --- | ---: |
| Quadros com `project_environment_id='control'` | 0 |
| Ambiente de projeto `control` | 0 |
| Cartões ativos no quadro Workspace de destino | 15 |
| Registro aplicado de `229_retire_control_environment.sql` | 1 |

## Validação

- `shared check`: passou; fontes Core/UI e locks estão alinhados nos sete consumidores ativos (`@orbit/core-source` 1.17.144; `@orbit/ui-source` 1.4.87; 294 + 108 arquivos).
- Catálogo do Forge: contém `environment-management` e `platform-operations`; não contém `control-console`.
- Compatibilidade de plugins: `scripts/verify-plugin-compatibility.mjs` passou, sem diagnósticos.
- Builds com lint e TypeScript: API Forge, API Workspace, Web Workspace, API Adope e API Safdoulas passaram.
- Testes completos da API Workspace: 406 aprovados, 1 ignorado, 0 falhas. Build final da API (ESLint + TypeScript) e Web (ESLint + Next.js de produção) passaram; as rotas `/architecture`, `/rag-monitoring`, `/plugin-store`, `/environments`, `/provisioning`, `/release-pipeline` e `/spider-operations` foram geradas.
- Catálogos estáticos de Workspace e Forge passaram sem `control-console`; compatibilidade dos plugins passou nos sete runtimes. Teste de host/runtime para os seis runtimes passou 4/4 depois de corrigir a descoberta do manifesto em aplicações aninhadas em `products/`.
- A suíte global `npm test` encerrou com 22 falhas entre 184 testes; a saída inclui falhas de harnesses de fila/contexto, imports do Core e PostgreSQL descartável. Duas falhas de descoberta de manifesto em runtimes aninhados foram corrigidas, e o teste correspondente passou 4/4 isoladamente; a suíte global não foi repetida, portanto não está declarada como aprovada.
- Consulta ao PostgreSQL: nenhum board ou ambiente `control`; 15 cartões no board Workspace; migration `229` registrada.
- Serviços `native-control-api` e `native-control-web`: inativos e unidades removidas do registro do systemd. Nenhum processo do runtime legado foi encontrado.

Não foi reiniciado Workspace nem os demais produtos. O código e as configurações foram preparados e validados; o processo Workspace em execução só carregará as mudanças de UI e as novas variáveis de ambiente quando for iniciado novamente. A árvore de build pode ser revisada sem interromper o serviço atual.
