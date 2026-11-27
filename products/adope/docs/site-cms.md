# Site e toolkit CMS do Adopê

O Adopê compõe os plugins base `cms-toolkit`, `cms-content`, `cms-media`, `cms-taxonomy`, `cms-navigation` e `cms-templates`, além do plugin filho `adope-site`. Eles formam uma superfície nativa chamada **Site**; a decomposição em plugins fica no catálogo e nas configurações ROOT, não na navegação editorial.

## O que a composição oferece

- Páginas e artigos com rascunho, publicação imediata, agendamento, arquivamento, links permanentes e revisões anteriores.
- Biblioteca de mídia com imagens por upload de até 8 MB ou URL pública, texto alternativo e seleção como imagem destacada.
- Categorias e tags vinculadas ao conteúdo.
- Menus com links internos e externos.
- Templates base de página e artigo, armazenados como configuração editorial.
- Página pública em `/site/<slug>` para conteúdo publicado.

Os arquivos enviados são aceitos como PNG, JPEG, WebP ou GIF e armazenados no banco isolado do produto como URI de imagem. Para volumes grandes, o próximo passo de operação é conectar o plugin de mídia a um armazenamento de objetos durável, sem trocar o contrato editorial.

## Plugins e autorização

Os módulos reutilizáveis vivem na fonte canônica `packages/orbit-core/src/plugins/cms/` e são projetados para os runtimes pelo mapa compartilhado. Forge registra o catálogo para validar compatibilidade. Workspace mantém os contratos reutilizáveis; só o perfil do Adopê ativa a composição completa. `adope-site` declara `parentPlugin: cms-toolkit` e dependências explícitas das capacidades que compõe.

As rotas privadas exigem `cms.content.*`, `cms.media.*`, `cms.taxonomy.*`, `cms.navigation.*` ou `cms.templates.*`. A rota de leitura pública retorna somente conteúdo publicado ou cujo horário agendado já chegou. Não há IA nem geração automática de conteúdo habilitada por esse toolkit.

## Referência de produto

A composição tomou como referência as capacidades básicas descritas pela documentação oficial do WordPress: [tipos de conteúdo](https://developer.wordpress.org/plugins/post-types/registering-custom-post-types/), [suporte REST a conteúdo e taxonomias](https://developer.wordpress.org/rest-api/extending-the-rest-api/adding-rest-api-support-for-custom-content-types/), [mídia](https://developer.wordpress.org/themes/classic-themes/functionality/media/), [menus](https://developer.wordpress.org/themes/classic-themes/functionality/navigation-menus/) e [templates](https://developer.wordpress.org/themes/templates/templates/). A implementação Orbit mantém seus próprios contratos, permissões e persistência.

## Banco e inicialização

A migration `225_cms_toolkit.sql` cria o schema apenas quando `npm run db:prepare` for executado no Adopê. O produto usa PostgreSQL próprio (`orbit_adope`), portas Web/API 3014/4014 e recebe perfis ROOT demonstrativos pela base Workspace. A criação do produto não provisiona banco, não aplica migration e não inicia serviços; veja o [README do produto](../README.md).
