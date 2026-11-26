# gastro-oceanica

Gerado historicamente da base Forge (runtime `dev`) no commit `48b332820ff271d8c407b2072c6a505af0462a75`. O manifesto preserva essa origem; `product.profile.json` agora usa Workspace (`prod`) como base corrente de comparação. Interface, permissões e lógica continuam reutilizando a base Orbit.

Execute os comandos abaixo na raiz deste produto.

1. Revise `product.profile.json`, copie `.env.example` para `.env` e configure segredos próprios. `DATABASE_URL` aponta à porta local `5436`; `DATABASE_URL_DOCKER` usa o hostname `db`. Mantenha o mesmo segredo do papel de aplicação em `ORBIT_DB_APP_PASSWORD` e nas duas URLs. `JWT_SECRET` precisa ter pelo menos 32 caracteres; configure também `ORBIT_DATA_ENCRYPTION_KEY` antes de gravar campos administrativos protegidos.
2. Copie `data/db.env.example` para `data/db.env` e configure a senha privada do administrador PostgreSQL. O script de bootstrap cria o papel de aplicação sem superusuário e um banco próprio `orbit_gastro_oceanica`.
3. Instale dependências com `npm --prefix app ci` e inicie somente o banco com `docker compose up -d db` quando decidir usar esta pilha local.
4. Execute `npm run db:prepare` para aplicar migrations e seed somente no banco declarado no perfil. Esse comando é explícito e não é executado no startup do API. Em seguida, use `npm run profile:plan` e `npm run profile:apply` para configurar plugins.
5. Para executar em containers, inicie Web e API explicitamente com `docker compose --profile application up -d`; Web/API ficam em `3011/4011`, publicados em loopback. Para execução no host, use `npm run dev`. A aplicação não é iniciada pelo Compose padrão, que deixa apenas a configuração do banco disponível.

Os comandos db:migrate e db:seed também podem ser usados separadamente. O runner carrega .env e encaminha ORBIT_NATIVE_ROOT para a aplicação; o exemplo já aponta para app deste produto.

## Simulação de perfis ROOT

A simulação preserva a sessão e o ator de auditoria ROOT e apresenta contexto fictício para todos os papéis do catálogo, incluindo papéis de plugins. Mantenha personas e fixtures isoladas por produto. Rotas ainda ligadas aos dados normais devem falhar fechadas; o modo permanece somente leitura até que as escritas estejam restritas às fixtures. Siga `docs/profile-simulation.md` ao acrescentar fluxos de domínio.

O gerador não inicia serviços. Não copie .env, dados ou credenciais de outros produtos. Plugins filhos devem declarar parentPlugin e dependencies; regras específicas deste produto ficam em plugins próprios. As capacidades não selecionadas continuam no código reutilizável e são desativadas pelo perfil no banco isolado.

## Produto

Gastro Oceânica reutiliza o shell, workspaces, permissões, auditoria e motor de registros versionados do Orbit. Seu fluxo central é o prontuário, implementado pelo plugin `gastro-clinic` com histórico, antecedentes protegidos, tags, atendimento e vínculos à agenda; consulte `app/docs/features/prontuario.md` para o contrato observado e as lacunas específicas. Profissionais, agendamentos e demais cadastros pertencem ao mesmo contexto de workspace, com validação temporal e autorização de recurso.

O prontuário é o fluxo central do Gastro. A implementação e suas lacunas estão discriminadas em `app/docs/features/prontuario.md`; não trate a falta de especificação de um subfluxo como bloqueio do prontuário inteiro. Preserve histórico, antecedentes protegidos, tags, atendimento e demais comportamentos observados. Evolução clínica, assinatura, prescrição e exportação devem seguir as regras específicas existentes e ter suas lacunas validadas sem inventar decisões clínicas, protocolos ou efeitos legais. Use somente dados sintéticos de saúde. A geração/edição/execução de código por IA é bloqueada no backend; recursos de IA assistiva dependem das permissões do ambiente.
