# rumo

Gerado historicamente da base Forge (runtime `dev`) no commit `48b332820ff271d8c407b2072c6a505af0462a75`. O manifesto preserva essa origem; `product.profile.json` agora usa Workspace (`prod`) como base corrente de comparação. Interface, permissões e lógica continuam reutilizando a base Orbita.

Execute os comandos abaixo na raiz deste produto.

1. Revise `product.profile.json`, copie `.env.example` para `.env` e configure segredos próprios. `DATABASE_URL` aponta à porta local `5435`; `DATABASE_URL_DOCKER` usa o hostname `db`. Mantenha o mesmo segredo do papel de aplicação em `ORBIT_DB_APP_PASSWORD` e nas duas URLs. `JWT_SECRET` precisa ter pelo menos 32 caracteres.
2. Copie `data/db.env.example` para `data/db.env` e configure a senha privada do administrador PostgreSQL. O script de bootstrap cria o papel de aplicação sem superusuário e um banco próprio `orbit_rumo`.
3. Instale dependências com `npm --prefix app ci` e inicie somente o banco com `docker compose up -d db` quando decidir usar esta pilha local.
4. Execute `npm run db:prepare` para aplicar migrations e seed somente no banco declarado no perfil. Esse comando é explícito e não é executado no startup do API. Em seguida, use `npm run profile:plan` e `npm run profile:apply` para configurar plugins.
5. Para executar em containers, inicie Web e API explicitamente com `docker compose --profile application up -d`; Web/API ficam em `3012/4012`, publicados em loopback. Para execução no host, use `npm run dev`. A aplicação não é iniciada pelo Compose padrão, que deixa apenas a configuração do banco disponível.

Os comandos db:migrate e db:seed também podem ser usados separadamente. O runner carrega .env e encaminha ORBIT_NATIVE_ROOT para a aplicação; o exemplo já aponta para app deste produto.

## Simulação de perfis ROOT

A simulação preserva a sessão e o ator de auditoria ROOT e apresenta contexto fictício para todos os papéis do catálogo, incluindo papéis de plugins. Mantenha personas e fixtures isoladas por produto. Rotas ainda ligadas aos dados normais devem falhar fechadas; o modo permanece somente leitura até que as escritas estejam restritas às fixtures. Siga `docs/profile-simulation.md` ao acrescentar fluxos de domínio.

Perfis com `boards.read` também recebem exemplos sintéticos de planejamento, quadro e tarefa, contribuídos pelo plugin Orbita `project-boards`. Esses exemplos são apresentados somente como contexto de simulação; não correspondem a registros persistidos e não habilitam operações.

O gerador não inicia serviços. Não copie .env, dados ou credenciais de outros produtos. Plugins filhos devem declarar parentPlugin e dependencies; regras específicas deste produto ficam em plugins próprios. As capacidades não selecionadas continuam no código reutilizável e são desativadas pelo perfil no banco isolado.

## Produto

Rumo compõe os quadros, listas e cartões da Orbita para gestão visual de projetos. A base inclui quadros de projeto, cartões com checklists, responsáveis, etiquetas, prazos, comentários, anexos e histórico, com busca e filtros do ambiente Orbita. A identidade visual usa tokens próprios e mantém o shell e componentes compartilhados. A geração/edição/execução de código por IA é bloqueada no backend; recursos de IA assistiva permanecem sujeitos às permissões do ambiente.
