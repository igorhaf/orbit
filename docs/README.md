# Documentação Orbita

Esta pasta é a fonte central da documentação do monorepo. Os documentos estão agrupados por assunto e, quando pertencem a um produto, preservam em `products/` a árvore e o nome que já eram usados no runtime.

## Arquitetura e experiência

- [`arquitetura/`](arquitetura/) — inventários e visão dos componentes do sistema.
- [`architecture/ARQUITETURA-DE-AUTODESENVOLVIMENTO.md`](architecture/ARQUITETURA-DE-AUTODESENVOLVIMENTO.md) — Workspace como interface única, responsabilidades Forge/Control, estado verificado e gaps.
- [`architecture/README-ARCHITECTURE.md`](architecture/README-ARCHITECTURE.md) — runtimes, isolamento e operação local.
- [`implementacao-arquitetural/`](implementacao-arquitetural/) — contratos e etapas de implementação arquitetural.
- [`sondagem-arquitetural/`](sondagem-arquitetural/) — auditoria histórica de 13/11/2026; use a documentação de arquitetura para o estado atual.
- [`product-experience.md`](product-experience.md) — contrato de experiência dos produtos Orbita.

## Desenvolvimento e operação

- [`acceleration/`](acceleration/) — pacotes compartilhados, catálogo, geradores, contexto e validações.
- [`development/`](development/) — ferramentas e procedimentos de desenvolvimento.
- [`project/`](project/) — visão geral do monorepo e mapa dos ambientes.
- [`reports/`](reports/) — relatórios de migração e execução.

## Documentação por produto

O [índice de produtos](products/README.md) leva às principais referências. Cada pasta contém a documentação específica do produto. A estrutura `app/docs/` foi preservada dentro da pasta central para manter links e organização temática conhecidos.

- [`Forge`](products/forge/) — desenvolvimento e integração de plugins.
- [`Workspace`](products/workspace/) — runtime de produção e projetos.
- [`Safdoulas`](products/safdoulas/) — produto Safdoulas.
- [`Suindá`](products/suinda/) — produto Suindá e seus requisitos.
- [`Rumo`](products/rumo/) — produto Rumo.
- [`Gastro Oceânica`](products/gastro-oceanica/) — prontuário, agenda e domínio clínico.
- [`Control`](products/control/) — administração Orbita Control.
- [`Adope`](products/adope/) — ambiente Adope e toolkit CMS.

## Compatibilidade dos caminhos antigos

Para não quebrar scripts, links existentes e arquivos incluídos nos contextos de build, os caminhos antigos de documentação nos produtos permanecem como links simbólicos para esta fonte central. Ao editar documentação de produto, altere o arquivo dentro de `docs/products/`; não crie uma cópia divergente no runtime.

`AGENTS.md` e `CLAUDE.md` permanecem nos diretórios locais porque são instruções operacionais carregadas pelo tooling, não documentação geral do produto. O `README.md` da raiz também continua como entrada do repositório e aponta para este índice.
