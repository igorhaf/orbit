# Gastro Oceânica

Gestão clínica administrativa construída sobre a arquitetura Orbit. O produto mantém identidade própria e reutiliza os contratos, permissões, workspaces, formulários e registros versionados do Orbit.

## Módulos do produto

- Cadastros administrativos de pessoas atendidas, profissionais, especialidades, serviços e contatos auxiliares.
- Agenda clínica de leitura integrada ao calendário Orbit.
- Ciclo administrativo de atendimento sem nota clínica ou assinatura.
- Inventário e financeiro administrativos por workspace.
- Registros pessoais protegidos e exemplos ROOT somente de leitura.

Consulte [cadastro de pessoas atendidas](docs/features/patient-registration.md), [contatos auxiliares](docs/features/auxiliary-contacts.md), [estoque](docs/features/inventory.md), [financeiro administrativo](docs/features/administrative-finance.md) e [ciclo de atendimento](docs/features/encounter-lifecycle.md).

Informações clínicas, prescrições, faturamento TISS e outras decisões reguladas não são simuladas por este MVP. Não use dados reais em desenvolvimento.

---

## Plataforma Orbit

A Gastro Oceânica reutiliza o shell, as áreas de trabalho, o RBAC e os componentes compartilhados do Orbit. Seus módulos específicos são compostos por plugins de domínio; os dados permanecem isolados por produto e workspace.

- Pessoas atendidas, profissionais, especialidades e serviços são cadastros administrativos.
- Agendamentos e agenda são integrados ao calendário Orbit, em modo de leitura.
- Estoque, financeiro e relatórios são administrativos; não executam contabilidade, emissão fiscal ou TISS.
- Modelos e configurações de comunicação ficam em rascunho e não enviam mensagens.
- Documentos podem ser associados somente aos cadastros autorizados, sem criar prontuário clínico.

## Desenvolvimento local

Este runtime é isolado de Forge, Workspace, Safdoulas, Suindá e dos demais produtos. Use configuração e banco próprios; não reutilize credenciais ou dados de outro ambiente.

- Banco deste produto: `orbit_gastro_oceanica`
- Web: `http://localhost:3011`
- API: `http://localhost:4011`
- Exemplo de configuração: `app/.env.example` (o runtime carrega `../.env`, na raiz do produto)
- Inicialização local: `npm run orbit:dev` (após preparar as dependências e a configuração do produto)

O script do runtime valida se `DATABASE_URL` aponta para o banco declarado no perfil e exige `JWT_SECRET` com pelo menos 32 caracteres. Migrações, início/parada de serviços e deploy devem seguir o procedimento autorizado do ambiente.

A IA pode apoiar documentação, redação, organização e pesquisa autorizada; geração, edição e execução de código por IA permanecem desativadas neste runtime. Os contextos ROOT são fictícios e somente para leitura. Dados de saúde usados no desenvolvimento devem ser sintéticos.

## Acessibilidade

Diálogos de aplicação usam o componente compartilhado com contenção/restauração de foco; consulte [o comportamento e limites de validação](docs/accessibility.md).

## Comandos

| Comando | Função |
| --- | --- |
| `npm run dev` | Inicia Next.js e NestJS em desenvolvimento |
| `npm run lint` | Verifica o código da API e do front, sem aceitar avisos |
| `npm run lint:fix` | Corrige automaticamente os problemas de lint possíveis |
| `npm run build` | Executa o lint e compila a API e o front |
| `npm run test -w apps/api` | Executa os testes unitários da API |
| `npm run test:integration -w apps/api` | Testa recursos integrados da API com PostgreSQL temporário |
| `npm run db:migrate` | Aplica o esquema SQL e prepara a conta inicial |
| `npm run db:backup -- create` | Cria e verifica um backup PostgreSQL criptografado |
| `npm run db:backup -- list` | Lista os backups locais |
| `npm run db:backup -- verify <arquivo>` | Verifica checksum, chave e integridade do arquivo |
| `npm run db:backup -- restore <arquivo>` | Restaura para um banco vazio diferente do banco de origem |
| `npm run start -w apps/api` | Inicia a API compilada |
| `npm run start -w apps/web` | Inicia o front compilado |

O SQL fica em `apps/api/sql/schema.sql`.

Consulte [o plano de backup e recuperação](docs/database-backups.md) para configurar cópias agendadas, validar uma restauração e recuperar o serviço.
