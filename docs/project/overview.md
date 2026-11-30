# Orbita · ambientes e projetos

Esta é a raiz do monorepo Orbita e da instalação local. Os ambientes e produtos permanecem em diretórios próprios para preservar seus Docker Compose e isolamento de execução. O código está na branch única `main`; o snapshot inicial está marcado por `orbit-monorepo-baseline-2026-11-10`.

## Mapa dos ambientes

| Ambiente/produto | Código-fonte | Branch | Web / API | Uso |
| --- | --- | --- | --- | --- |
| Orbita Forge | [`forge/app`](../../forge/app/) | `main` | `3001` / `4001` | Desenvolvimento da plataforma |
| Orbita Workspace | [`workspace/app`](../../workspace/app/) | `main` | `3000` / `4000` | Produção da plataforma |
| Safdoulas | [`products/safdoulas/app`](../../products/safdoulas/app/) | `main` | `3002` / `4003` | Validação do produto Safdoulas |
| Suindá | [`products/suinda/app`](../../products/suinda/app/) | `main` | `3003` / `4004` | Plataforma de cursos sobre Orbita |
| Orbita Control | [`control`](../../control/) | ferramentas operacionais | sem interface pública | Administração explícita dos ambientes |

Cada ambiente possui configuração, banco e volumes próprios. As fontes comuns registradas em `orbit.workspace.json` ficam em `packages/` e são projetadas nas aplicações com versão e hash. Outros módulos ainda têm variantes locais e exigem revisão de integração entre os ambientes.

## Por onde começar

- [Desenvolvimento acelerado: pacotes, geradores, catálogo, contexto, verificações e entregas](../acceleration/README.md)
- [Arquitetura da instalação, isolamento, portas e operação](../architecture/README-ARCHITECTURE.md)
- [Ambiente Suindá, Compose e documentação específica](../products/suinda/README.md)
- [Decisões de domínio e plugins do Suindá](../products/suinda/app/docs/products/suinda/ARQUITETURA.md)
- [Requisitos e estado reconciliado do Suindá](../products/suinda/app/docs/products/suinda/REQUISITOS.md)
- [Checklist de cenários sintéticos e limites de homologação](../products/suinda/app/docs/products/suinda/INTEGRACOES-DEMO.md)
- [Arquitetura e operação dos ambientes](../architecture/README-ARCHITECTURE.md)

## Regras de trabalho

- Abra esta raiz como projeto principal: o repositório e a branch `main` abrangem código, Compose, CONTROL e documentação.
- Use os caminhos de cada produto para respeitar diferenças de código e execução. Suindá permanece em `products/suinda/app`, com dados, Compose e serviços isolados.
- Não copie segredos ou dados de negócio entre ambientes. Os arquivos locais de configuração e os dados persistidos são específicos de cada ambiente.
- Leia [`AGENTS.md`](../../AGENTS.md) antes de desenvolver. Delegação não amplia escopo nem autoriza commit ou deploy.
