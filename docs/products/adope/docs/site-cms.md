# Site, conteúdo e agenda do Adope

O diretório `adope/` contém a implementação de referência do site. O produto Adope mantém o site institucional em `/` e publica artigos em `/conteudos/<slug>`. O painel autenticado administra conteúdo, mídia, classificações, menus e templates em `/site`; a equipe acompanha os pedidos de contato em `/crm/leads`. A agenda pública é gerida em `/site/events` pelo subplugin `adope-events`. O produto não inclui sidebar, Grupos, quadros, criação de quadros, Cadernos ou Cofre.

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
| `adope-site` | Composição editorial e identidade visual próprias do Adope, sobre os módulos CMS e CRM selecionados. |
| `adope-events` | Subplugin de domínio para cadastrar, publicar e arquivar eventos da agenda pública. |
| `adope-homepage` | Formulários de marca, apresentação, sobre, percurso, chamadas editoriais e rodapé da home. |
| `adope-courses` | Cadastro estruturado das formações, tópicos e situação mostrada ao público. |
| `adope-membership` | Formulário da associação, benefícios e chamada para participação. |
| `adope-faq` | Perguntas frequentes e textos de privacidade da página. |
| `adope-site-assets` | Imagens da home, metadados editoriais e biblioteca com upload de arquivos. |

O perfil `products/adope/product.profile.json` instala explicitamente essa composição e desativa os plugins de quadros e Grupos. Um ambiente que só registre `cms-toolkit` não recebe a interface do Adope e não ganha capacidades CMS: cada subplugin declara suas próprias permissões, e o middleware exige que tanto a base quanto o módulo da rota estejam ativos.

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
- Administração da home separada em cinco áreas próprias, com formulários adequados ao conteúdo de cada seção. A página inicial não aparece no editor genérico de páginas e artigos; a API também bloqueia sua edição ou arquivamento por esse caminho.
- Cada área salva com revisão e detecção de conflito concorrente. O backend aceita apenas campos declarados para aquele subplugin.
- Upload contextual de imagens PNG, JPEG, WebP ou GIF de até 8 MB, seleção da biblioteca e edição de texto alternativo, legenda, dimensões e referência original. Arquivos ficam no banco isolado do Adope e são servidos por uma rota de mídia, sem duplicar o base64 dentro do JSON da home.
- Navegação pública alimentada pelo menu `primary` do CMS.
- Eventos da seção pública `#agenda` lidos de `adope_events`, com data, horário, período, local, descrição, referência e estado editorial.
- Cadastro e edição em `/site/events`; eventos em rascunho ou arquivados não aparecem na página pública.
- Artigos públicos `/conteudos/<slug>` e páginas publicadas, servidos somente quando publicados (incluindo agendamentos cujo horário já chegou).
- Formulários públicos de contato com consentimento explícito e caixa de entrada restrita em `/crm/leads`, com status de revisão.

A migration `326_adope_public_site_seed.sql` inclui o template da home, mídia de referência, menu principal, classificações iniciais e artigos. `327_adope_crm_leads.sql` cria a caixa de entrada isolada do CRM. `328_adope_content_classification.sql` acrescenta classificações somente a registros iniciais que ainda não tenham categoria. `330_adope_events.sql` cria o armazenamento da agenda e importa os eventos da seed inicial uma única vez. `331_adope_home_subplugins.sql` registra os subplugins de edição da home e suas permissões. Depois da migration de eventos, `adope_events` é a fonte de leitura e escrita das datas públicas; o corpo JSON `content.events` não alimenta a página nem o editor. Reexecutar migrations não sobrescreve alterações feitas no painel. O registro CMS `home` continua sendo a composição de publicação, mas sua edição é dividida em áreas e controlada pelos subplugins próprios. Os dados do formulário não são encaminhados para fora do Adope. Não aplique migrations manualmente em outros ambientes.

Uploads atuais são guardados como URI de imagem no PostgreSQL isolado do produto. Para uma biblioteca de produção com arquivos grandes, o próximo passo é um adaptador de armazenamento durável, mantendo o contrato de mídia do CMS.

## Forge, código e banco

As definições versionadas do CMS, CRM, agenda e editor da home ficam em `forge/app/apps/api/src/plugins/`; Forge registra e valida o catálogo e as dependências. Adope instala cópias físicas em `products/adope/app/apps/api/src/plugins/`. Os módulos CMS foram removidos das projeções compartilhadas do Core e dos demais runtimes. A migration compartilhada `225_cms_toolkit.sql` é um marcador sem DDL. O schema CMS é provisionado em `325_cms_toolkit.sql`, a publicação inicial em `326_adope_public_site_seed.sql`, os contatos em `327_adope_crm_leads.sql`, a classificação em `328_adope_content_classification.sql`, os eventos em `330_adope_events.sql` e os subplugins da home em `331_adope_home_subplugins.sql`, somente no banco isolado `orbit_adope`. Bases que já executaram a antiga versão da migration 225 mantêm suas tabelas e dados; esta mudança não apaga dados.

Para preparar uma instalação nova do Adope, use os passos de `products/adope/README.md`. Essa documentação não autoriza aplicar a migration no banco de outro ambiente.

## Referência funcional

A composição segue o conjunto básico de conteúdo e administração documentado pelo WordPress: [tipos de conteúdo e registro](https://developer.wordpress.org/plugins/post-types/registering-custom-post-types/), [tela de Posts](https://wordpress.org/documentation/article/posts-screen/), [revisões](https://wordpress.org/documentation/article/revisions/), [taxonomias](https://wordpress.org/documentation/article/taxonomies/), [API REST](https://developer.wordpress.org/rest-api/reference/), [templates](https://developer.wordpress.org/themes/core-concepts/templates/) e [partes de template](https://developer.wordpress.org/themes/templates/template-parts/). Essa referência orienta o escopo; as permissões, contratos e persistência continuam sendo próprios da Orbita.
