# Orbita · ambientes e produtos

Esta é a raiz do monorepo Orbita e da instalação local. O código está na branch única `main`; as aplicações rodam diretamente no host, com serviços nativos e bancos PostgreSQL isolados. A pasta `products/` contém os produtos; `forge/` e `workspace/` contêm os runtimes-base.

## Mapa dos ambientes

| Ambiente/produto | Código-fonte | Branch | Web / API | Uso |
| --- | --- | --- | --- | --- |
| Orbita Forge | [`forge/app`](../../forge/app/) | `main` | `3001` / `4001` | Execução e conciliação do desenvolvimento |
| Orbita Workspace | [`workspace/app`](../../workspace/app/) | `main` | `3000` / `4000` | Registro de demandas e interface diária |
| Safdoulas | [`products/safdoulas/app`](../../products/safdoulas/app/) | `main` | `3002` / `4003` | Produto Safdoulas |
| Suindá | [`products/suinda/app`](../../products/suinda/app/) | `main` | `3003` / `4004` | Plataforma de cursos |
| Gastro Oceânica | [`products/gastro-oceanica/app`](../../products/gastro-oceanica/app/) | `main` | `3011` / `4011` | Gestão clínica |
| Rumo | [`products/rumo/app`](../../products/rumo/app/) | `main` | `3012` / `4012` | Gestão de projetos e tarefas |
| Orbita Control | [`products/control/app`](../../products/control/app/) | `main` | `3013` / `4013` | Cadastro, monitoramento e plugins |
| Adope | [`products/adope/app`](../../products/adope/app/) | `main` | perfil local | CMS |
| Core | validação | `main` | — | Referência limpa sem runtime ou banco |

Cada ambiente possui processos, configuração, banco e dados próprios. As fontes comuns registradas em `orbit.workspace.json` ficam em `packages/` e são projetadas nas aplicações com versão e hash. Outros módulos ainda têm variantes locais e exigem revisão de integração entre os ambientes.

## Por onde começar

- [Desenvolvimento acelerado: pacotes, geradores, catálogo, contexto, verificações e entregas](../acceleration/README.md)
- [Arquitetura da instalação, isolamento, portas e operação nativa](../architecture/README-ARCHITECTURE.md)
- [Ambiente Suindá e documentação específica](../products/suinda/README.md)
- [Decisões de domínio e plugins do Suindá](../products/suinda/app/docs/suinda/ARQUITETURA.md)
- [Requisitos e estado reconciliado do Suindá](../products/suinda/app/docs/suinda/REQUISITOS.md)
- [Checklist de cenários sintéticos e limites de homologação](../products/suinda/app/docs/suinda/INTEGRACOES-DEMO.md)

## Regras de trabalho

- Abra esta raiz como projeto principal: o repositório e a branch `main` abrangem todos os runtimes, produtos e documentação.
- Use os caminhos de cada produto para respeitar diferenças de código e execução. Configuração, serviços e dados privados permanecem isolados por ambiente.
- Não copie segredos ou dados de negócio entre ambientes. Arquivos locais de configuração e dados persistidos são específicos de cada ambiente.
- Leia [`AGENTS.md`](../../AGENTS.md) antes de desenvolver. Delegação não amplia escopo nem autoriza commit ou deploy.
