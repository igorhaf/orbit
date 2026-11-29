# CMS do Adopê

O Adopê é composto em torno da publicação de sites. A home abre o painel editorial; a superfície **Site** concentra conteúdo, mídia, classificações, menus e templates. Quadros de gestão do Workspace não fazem parte do perfil deste produto.

## Composição

| Plugin | Responsabilidade |
| --- | --- |
| `cms-toolkit` | Âncora agnóstica de compatibilidade. Sozinha, não declara permissões, rotas ou recursos de produto. |
| `cms-content` | Páginas e artigos, pesquisa, filtros, rascunho, publicação, agendamento, link permanente, arquivamento e histórico de revisões. |
| `cms-media` | Biblioteca e seleção de imagem destacada, com texto alternativo. |
| `cms-taxonomy` | Categorias e tags ligadas ao conteúdo. |
| `cms-navigation` | Menus com links internos ou externos. |
| `cms-templates` | Templates padrão de página e artigo. |
| `adope-site` | Composição e identidade editorial próprias do Adopê; depende da base e dos módulos CMS usados pelo produto. |

O perfil `products/adope/product.profile.json` instala explicitamente essa composição e desativa os plugins de quadros e Grupos. Um ambiente que só registre `cms-toolkit` não recebe a interface do Adopê e não ganha capacidades CMS: cada subplugin declara suas próprias permissões, e o middleware exige que tanto a base quanto o módulo da rota estejam ativos.

## Funcionalidades atuais

- Lista pesquisável de páginas e artigos, com filtros por tipo e status.
- Editor de conteúdo com título, link permanente, resumo, corpo, template, imagem destacada, classificação e status editorial.
- Rascunhos, publicação, agendamento, arquivamento e snapshots de versões anteriores ao salvar.
- Biblioteca para imagens PNG, JPEG, WebP ou GIF, por upload de até 8 MB ou URL, com texto alternativo.
- Categorias e tags reutilizáveis.
- Menus com localização e links internos ou externos.
- Templates básicos persistidos no banco isolado do produto.
- Página pública `/site/<slug>` que entrega somente conteúdo publicado (incluindo agendamentos cujo horário já chegou).

Uploads atuais são guardados como URI de imagem no PostgreSQL isolado do produto. Para uma biblioteca de produção com arquivos grandes, o próximo passo é um adaptador de armazenamento durável, mantendo o contrato de mídia do CMS.

## Forge, código e banco

As definições versionadas dos plugins ficam em `forge/app/apps/api/src/plugins/cms/`; Forge registra e valida o catálogo e as dependências. Adopê consome a projeção em `products/adope/app/apps/api/src/plugins/cms/`. Os módulos CMS foram removidos das projeções compartilhadas do Core e dos demais runtimes. A migration compartilhada `225_cms_toolkit.sql` é um marcador sem DDL. O schema CMS é provisionado em `products/adope/app/apps/api/sql/migrations/325_cms_toolkit.sql`, no banco isolado `orbit_adope`; não é aplicado nos bancos dos outros ambientes. Bases que já executaram a antiga versão da migration 225 mantêm suas tabelas e dados; esta mudança não apaga dados.

Para preparar uma instalação nova do Adopê, use os passos de `products/adope/README.md`. Essa documentação não autoriza aplicar a migration no banco de outro ambiente.

## Referência funcional

A composição segue o conjunto básico de conteúdo e administração documentado pelo WordPress: [tipos de conteúdo e registro](https://developer.wordpress.org/plugins/post-types/registering-custom-post-types/), [tela de Posts](https://wordpress.org/documentation/article/posts-screen/), [revisões](https://wordpress.org/documentation/article/revisions/), [taxonomias](https://wordpress.org/documentation/article/taxonomies/), [API REST](https://developer.wordpress.org/rest-api/reference/), [templates](https://developer.wordpress.org/themes/core-concepts/templates/) e [partes de template](https://developer.wordpress.org/themes/templates/template-parts/). Essa referência orienta o escopo; as permissões, contratos e persistência continuam sendo próprios da Orbita.
