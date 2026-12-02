# CMS do Adopê

O diretório `adope/` contém a implementação de referência do site. O produto Adopê mantém o site institucional em `/` e publica artigos em `/conteudos/<slug>`. O painel autenticado do Orbit administra conteúdo, mídia, classificações, menus e templates em `/site`; a equipe acompanha os pedidos de contato em `/crm/leads`. Quadros de gestão do Workspace não fazem parte do perfil deste produto.

## Composição

| Plugin | Responsabilidade |
| --- | --- |
| `cms-toolkit` | Âncora agnóstica de compatibilidade. Sozinha, não declara permissões, rotas ou recursos de produto. |
| `cms-content` | Páginas e artigos, pesquisa, filtros, rascunho, publicação, agendamento, link permanente, arquivamento e histórico de revisões. |
| `cms-media` | Biblioteca e seleção de imagem destacada, com texto alternativo. |
| `cms-taxonomy` | Categorias e tags ligadas ao conteúdo. |
| `cms-navigation` | Menus com links internos ou externos. |
| `cms-templates` | Templates padrão de página e artigo. |
| `crm-toolkit` | Âncora agnóstica do CRM, sem rotas ou recursos quando usada sozinha. |
| `crm-leads` | Recebe contatos consentidos e oferece uma caixa de entrada protegida para acompanhamento. |
| `adope-site` | Composição editorial e identidade visual próprias do Adopê, sobre os módulos CMS e CRM selecionados. |

O perfil `products/adope/product.profile.json` instala explicitamente essa composição e desativa os plugins de quadros e Grupos. Um ambiente que só registre `cms-toolkit` não recebe a interface do Adopê e não ganha capacidades CMS: cada subplugin declara suas próprias permissões, e o middleware exige que tanto a base quanto o módulo da rota estejam ativos.

## Funcionalidades atuais

- Lista pesquisável de páginas e artigos, com filtros por tipo e status.
- Editor de conteúdo com título, link permanente, resumo, corpo, template, imagem destacada, classificação e status editorial.
- Rascunhos, publicação, agendamento, arquivamento e snapshots de versões anteriores ao salvar.
- Artigos publicados no CMS aparecem na seção de saberes da home; as categorias vêm das taxonomias do conteúdo.
- A home seedada recebe a categoria **Institucional** e os artigos iniciais recebem suas categorias editoriais; a lista do CMS exibe as classificações e marca itens ainda sem categoria.
- Biblioteca para imagens PNG, JPEG, WebP ou GIF, por upload de até 8 MB ou URL, com texto alternativo.
- Categorias e tags reutilizáveis.
- Menus com localização e links internos ou externos.
- Templates básicos persistidos no banco isolado do produto.
- Página inicial pública `/`, lida do registro CMS `home` e composta com a identidade visual, imagens e seções institucionais da ADOPE.
- Navegação pública alimentada pelo menu `primary` do CMS.
- Artigos públicos `/conteudos/<slug>` e páginas publicadas, servidos somente quando publicados (incluindo agendamentos cujo horário já chegou).
- Formulários públicos de contato com consentimento explícito e caixa de entrada restrita em `/crm/leads`, com status de revisão.

A migration `326_adope_public_site_seed.sql` inclui o template da home, mídia de referência, menu principal, classificações iniciais e artigos. `327_adope_crm_leads.sql` cria a caixa de entrada isolada do CRM. `328_adope_content_classification.sql` acrescenta classificações somente a registros iniciais que ainda não tenham categoria, preservando escolhas editoriais existentes. As migrations preservam registros editoriais existentes; reexecutá-las não sobrescreve alterações feitas no painel. O corpo JSON do registro `home` é a composição consumida pelo componente público. Os dados do formulário não são encaminhados para fora do Adopê. Não aplique migrations manualmente em outros ambientes.

Uploads atuais são guardados como URI de imagem no PostgreSQL isolado do produto. Para uma biblioteca de produção com arquivos grandes, o próximo passo é um adaptador de armazenamento durável, mantendo o contrato de mídia do CMS.

## Forge, código e banco

As definições versionadas do CMS e CRM ficam em `forge/app/apps/api/src/plugins/`; Forge registra e valida o catálogo e as dependências. Adopê instala cópias físicas em `products/adope/app/apps/api/src/plugins/`. Os módulos CMS foram removidos das projeções compartilhadas do Core e dos demais runtimes. A migration compartilhada `225_cms_toolkit.sql` é um marcador sem DDL. O schema CMS é provisionado em `325_cms_toolkit.sql`, a publicação inicial em `326_adope_public_site_seed.sql` e os contatos em `327_adope_crm_leads.sql`, somente no banco isolado `orbit_adope`. Bases que já executaram a antiga versão da migration 225 mantêm suas tabelas e dados; esta mudança não apaga dados.

Para preparar uma instalação nova do Adopê, use os passos de `products/adope/README.md`. Essa documentação não autoriza aplicar a migration no banco de outro ambiente.

## Referência funcional

A composição segue o conjunto básico de conteúdo e administração documentado pelo WordPress: [tipos de conteúdo e registro](https://developer.wordpress.org/plugins/post-types/registering-custom-post-types/), [tela de Posts](https://wordpress.org/documentation/article/posts-screen/), [revisões](https://wordpress.org/documentation/article/revisions/), [taxonomias](https://wordpress.org/documentation/article/taxonomies/), [API REST](https://developer.wordpress.org/rest-api/reference/), [templates](https://developer.wordpress.org/themes/core-concepts/templates/) e [partes de template](https://developer.wordpress.org/themes/templates/template-parts/). Essa referência orienta o escopo; as permissões, contratos e persistência continuam sendo próprios da Orbita.
