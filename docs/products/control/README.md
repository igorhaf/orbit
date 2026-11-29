# Orbita Control

Gerado da base Orbit Workspace no commit d3baebb0e453f9b8e3ed075795fadd733f4a01f1. O runtime reutiliza os contratos do Workspace e declara `core` como faixa de validação obrigatória. Core não é runtime de produto; ele aprova o conjunto de plugins e compila este runtime contra a projeção canônica mais recente.

Execute os comandos abaixo na raiz deste produto.

1. Revise product.profile.json e use o `.env` próprio deste produto. Se ainda não existir, copie `.env.example` e gere chaves independentes para JWT, criptografia, vault, webhook e backup. Nunca copie `.env` de outro produto. JWT_SECRET precisa de pelo menos 32 caracteres. Em banco novo, configure ORBIT_BOOTSTRAP_ROOT_NAME, ORBIT_BOOTSTRAP_ROOT_EMAIL e ORBIT_BOOTSTRAP_ROOT_PASSWORD (mínimo 12 caracteres; máximo 72 bytes UTF-8). Contas ROOT existentes são preservadas.
2. Provisione o banco PostgreSQL isolado orbit_control; nenhum banco foi criado pelo gerador.
3. Instale dependências com npm --prefix app ci.
4. Execute npm run db:prepare para aplicar migrations e seed somente no banco declarado no perfil.
5. Execute npm run profile:plan e npm run profile:apply para configurar os plugins.
6. Revise o resultado e inicie explicitamente com npm run dev. Web: 3013; API: 4013.

Os comandos db:migrate e db:seed também podem ser usados separadamente. O runner carrega .env e encaminha ORBIT_NATIVE_ROOT para a aplicação; o exemplo já aponta para app deste produto.

## Simulação de perfis ROOT

A simulação preserva a sessão e o ator de auditoria ROOT e apresenta contexto fictício para todos os papéis do catálogo, incluindo papéis de plugins. Mantenha personas e fixtures isoladas por produto. Rotas ainda ligadas aos dados normais devem falhar fechadas; o modo permanece somente leitura até que as escritas estejam restritas às fixtures. Siga `docs/profile-simulation.md` ao acrescentar fluxos de domínio.

O perfil gerado mantém `aiPolicy=assistive-only` como limite superior, mas o Control não ativa nem expõe IA. O plugin `ai` fica desativado; `codex-ide` e `software-development` não podem ser habilitados. A área de economia apresenta métricas observadas das ações de IA nos produtos que as executam, sem gerar chamadas de IA no Control.

O gerador não inicia serviços. Não copie .env, dados ou credenciais de outros produtos. Plugins filhos devem declarar parentPlugin e dependencies; regras específicas deste produto ficam em plugins próprios. As capacidades não selecionadas continuam no código reutilizável e são desativadas pelo perfil no banco isolado.

## Control operacional

O painel incorpora a telemetria host, catálogo de ambientes, monitoramento RAG, economia estimada de IA e pipeline Forge → Workspace. As APIs são servidas pelo runtime Orbita Control e protegidas por `environments.read`/`environments.manage`. Não é necessário configurar URL ou token de um serviço Control separado.

A composição do painel usa `delivery` como plugin base de pipeline; `environment-management` depende dele e fornece as operações administrativas; `control-console` é o plugin filho que agrupa as páginas administrativas; `spider-operations` é um subplugin somente operacional, filho do console, que consulta e intervém em jobs executados no Forge. RAG permanece somente leitura. Não há executor de spider, Codex ou provider de IA no Control.

`control-applications.json` contém somente metadados de execução e portas locais. Para Forge, Workspace, Safdoulas e Suindá, as consultas RAG usam os arquivos de ambiente nativos já protegidos em `$HOME/.config/app-control/environments/<id>/api.env`; Gastro e Rumo usam seus `.env` locais. `ORBIT_CONTROL_RAG_ENV_*` pode apontar para um arquivo diferente, sem copiar credenciais para o Control. A consulta ao banco é somente leitura e retorna a telemetria como indisponível quando o arquivo, o banco ou a conexão local não estiverem acessíveis.

Para executar a validação de compatibilidade do produto: `npm run orbit -- core verify --run`. A etapa Core inclui conciliação Forge, projeções compartilhadas, testes Core e compilação da API Control.

## Provisionamento de produtos e quadros

A página **Provisionamento** é a autoridade para registrar novos produtos em `products/<id>`. O scaffold atual ainda usa Workspace como fonte técnica, embora Core seja a referência arquitetural mínima definida para novos produtos; essa divergência permanece aberta até a extração do scaffold Core. O Control registra o scaffold para monitoramento, mas ele permanece parado e sem permissões de processo até receber configuração, banco e supervisor próprios. O Control não executa `npm install`, migrations, seed, deploy ou inicialização durante a geração. `ORBIT_ROOT_DIR` precisa apontar para a raiz do monorepo.

A criação de quadros chama os endpoints normais do Workspace; o Control registra o ambiente selecionado no título e não conecta nem grava no banco Workspace. Configure `ORBIT_CONTROL_WORKSPACE_API_URL`, `ORBIT_CONTROL_WORKSPACE_WEB_URL` e `ORBIT_CONTROL_WORKSPACE_API_TOKEN` fora do repositório. Use uma conta de serviço dedicada com `boards.write` apenas no grupo de destino. A conexão não configura IA ou Codex no Control.

O plugin de acompanhamento de spiders é operacional e somente leitura por padrão. Rastreios e geração de rascunhos acontecem no Forge/Workspace, com proveniência e aprovação humana antes de criar cartões. Páginas autenticadas, conteúdo privado e dados pessoais não são rastreados. O Control pode solicitar ações limitadas ao serviço do Forge quando a conexão estiver configurada; a intervenção assistida por Codex permanece no Forge/Workspace.
