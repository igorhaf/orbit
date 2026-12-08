# Adope

Produto Orbita da ADOPE: a implementação de referência fica em `products/adope/app/`; o produto mantém o site público em `/`, administra conteúdo em `/site`, eventos da agenda em `/site/events` e solicitações de contato em `/crm/leads`. Este produto não inclui Grupos, sidebar de quadros, criação de quadros, Cadernos ou Cofre.

Execute os comandos abaixo na raiz deste produto.

1. Revise product.profile.json, copie .env.example para .env e configure os segredos próprios. JWT_SECRET precisa de pelo menos 32 caracteres. Em banco novo, configure ORBIT_BOOTSTRAP_ROOT_NAME, ORBIT_BOOTSTRAP_ROOT_EMAIL e ORBIT_BOOTSTRAP_ROOT_PASSWORD (mínimo 12 caracteres; máximo 72 bytes UTF-8). Contas ROOT existentes são preservadas.
2. Provisione o banco PostgreSQL isolado orbit_adope; nenhum banco foi criado pelo gerador.
3. Instale dependências com npm --prefix app ci.
4. Execute npm run db:prepare para aplicar migrations e seed somente no banco declarado no perfil.
5. Execute npm run profile:plan e npm run profile:apply para configurar os plugins.
6. Revise o resultado e inicie explicitamente com npm run dev. Web: 3014; API: 4014.

Os comandos db:migrate e db:seed também podem ser usados separadamente. O runner carrega .env e encaminha ORBIT_NATIVE_ROOT para a aplicação; o exemplo já aponta para app deste produto.

## Simulação de perfis ROOT

A simulação preserva a sessão e o ator de auditoria ROOT e apresenta contexto fictício para todos os papéis do catálogo, incluindo papéis de plugins. Mantenha personas e fixtures isoladas por produto. Rotas ainda ligadas aos dados normais devem falhar fechadas; o modo permanece somente leitura até que as escritas estejam restritas às fixtures. Siga `docs/profile-simulation.md` ao acrescentar fluxos de domínio.

Este produto usa IA assistiva. Seu perfil define aiPolicy=assistive-only e aiCodeDevelopment=false; não habilite os plugins codex-ide ou software-development. Use Forge ou Workspace para desenvolvimento de software com IA.

## Referências editoriais

- [Pesquisa e direção da proposta](PESQUISA-DIRECAO.md)
- [Voz editorial](VOZ-EDITORIAL.md)

O gerador não inicia serviços. Não copie .env, dados ou credenciais de outros produtos. Plugins filhos devem declarar parentPlugin e dependencies; regras específicas deste produto ficam em plugins próprios. As capacidades não selecionadas continuam no código reutilizável e são desativadas pelo perfil no banco isolado.

## Site e agenda

O perfil ativa os subplugins CMS e `crm-leads` sob as bases `cms-toolkit` e `crm-toolkit`, além dos plugins de composição `adope-site`, `adope-events`, `adope-homepage`, `adope-courses`, `adope-membership`, `adope-faq` e `adope-site-assets`. O site público mantém a home, artigos em `/conteudos/<slug>`, a agenda e os formulários de contato. `/site` administra as áreas estruturadas da home, páginas, artigos, mídia, classificações, menus e templates; `/site/events` é o CRUD da agenda. `/crm/leads` administra os contatos recebidos. Consulte [site-cms.md](docs/site-cms.md) para a arquitetura. As migrations `325_cms_toolkit.sql`, `326_adope_public_site_seed.sql`, `327_adope_crm_leads.sql`, `328_adope_content_classification.sql`, `330_adope_events.sql` e `331_adope_home_subplugins.sql` preparam a publicação, as classificações, o CRM, a agenda e as áreas editoriais da home no banco isolado do Adope. A migration compartilhada 225 é um marcador sem DDL.
