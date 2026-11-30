# Rumo

Rumo é um produto Orbita para projetos, quadros, listas e cartões. O diretório `app/` contém a aplicação versionada pelo monorepo; dados, banco e configuração local são isolados dos demais produtos.

## Execução local

A aplicação roda como processos nativos do host, sem Docker/Compose. Configure `DATABASE_URL` para o PostgreSQL dedicado do produto (`127.0.0.1:5435`), configure os segredos no arquivo local protegido e use o runner nativo/serviços do host para iniciar Web e API.

| Serviço | Porta reservada |
| --- | --- |
| Web | `3012` |
| API | `4012` |
| PostgreSQL | `5435` |

Portas são reservas de perfil, não prova de disponibilidade. Consulte o endpoint `/health` da API e o estado da unidade do sistema correspondente.

## Código e documentação

Para desenvolver, acesse `app/` e leia [`AGENTS.md`](../../../AGENTS.md), além das instruções locais do produto. Mantenha banco, segredos, backups e dados específicos deste produto fora dos demais ambientes. Documentação adicional fica sob `app/docs/`.
