# Rumo

Gestão visual de projetos e tarefas baseada no Orbit. Quadros, listas e cartões são o centro do fluxo; o produto reutiliza os contratos, permissões e componentes compartilhados do Orbit com composição própria. Roda diretamente na máquina, sem Docker.

## Funcionalidades desta etapa

- Acesso e perfis administrados pelo RBAC Orbit
- Perfil com nome, avatar, atividade, cartões atribuídos e preferências pessoais
- Temas claro e escuro, cartões compactos, atalhos e preferências de notificações
- Home com Up Next, Highlights, Your Items, conversas, quadros recentes e favoritos
- Quadros organizados por áreas de trabalho, favoritos reordenáveis e visitas recentes
- Cópia de quadros com listas, cartões, etiquetas, checklists e fundo; edição do nome e da descrição com links e menções
- Planos de fundo por cor ou imagem local (PNG, JPEG e WebP até 1,5 MB), guardada no PostgreSQL
- Atividade do quadro com filtro de comentários, link compartilhável e impressão de quadros e cartões
- Fechamento reversível de quadros, reabertura e exclusão permanente pelo proprietário
- Alternador de quadros com painel lateral fixável e pesquisa global de quadros e cartões
- Central de notificações por prazo e menção; alertas do navegador quando autorizados
- Desfazer/refazer de ações compatíveis durante a sessão (títulos, favoritos, movimentação, conclusão, descrição e prazos)
- Listas e cartões com arrastar e soltar, etiquetas, prazos, checklists, atribuições e comentários
- Listas com criação em qualquer posição, cópia e movimentação entre quadros, cores, recolhimento e arquivo reversível
- Ações em lote para mover, arquivar e ordenar cartões; restauração de cartões arquivados pela lista
- Cartões criados em qualquer posição ou em massa por colagem, com interpretação de datas no título
- Descrições em Markdown com barra de formatação e prévia de textos, links, listas, código e imagens
- Etiquetas com 30 cores e opção sem cor, editáveis no quadro; atribuição de membros do quadro
- Datas de início e vencimento com horário, lembrete opcional e recorrência diária, semanal, mensal ou anual
- Filtro de cartões por status e indicador de conclusão na pesquisa global
- Múltiplos checklists por cartão, cópia entre cartões do quadro, colagem em massa, arrastar itens entre grupos e conversão de item em cartão
- Responsável e prazo independentes por item; cinco tipos de campos personalizados por quadro, com valores próprios por cartão
- Arquivos no PostgreSQL, anexos por arraste ou colagem de imagem, links externos e internos, prévia, download e reordenação
- Links reconhecidos de Orbit, GitHub, YouTube e Figma; capas com cor ou imagem em tamanho parcial ou completo
- Cartões normais, modelos reutilizáveis, links de quadros, separadores, links externos com prévia visual e espelhos sincronizados com recolhimento próprio
- Mover e copiar cartões entre listas, quadros e Inbox; cópia com escolha de descrição, datas, etiquetas, membros, checklists, anexos, campos, comentários e capa
- Arquivar e restaurar cartões; exclusão definitiva somente após arquivar
- Seleção de até 20 cartões com Ctrl/Cmd, Shift ou modo de seleção por toque para mover, copiar, arrastar em grupo, arquivar ou mesclar; mesclagens podem ser desfeitas por cinco minutos
- Comentários com anexos de arquivos, cartões e quadros; links diretos, menções `@card` e `@board`, e acompanhamento de cartão, lista ou quadro
- A configuração de IA herda modelo, versão e esforço nesta ordem: global → projeto → quadro → cartão; cada nível substitui os anteriores, e campos sem configuração permanecem vazios até serem escolhidos
- Em cartões com projeto e configuração de IA resolvida, cada comentário enviado continua o chat daquele cartão e projeto; a resposta do GPT entra como próximo comentário, identificada pelo modelo, versão e esforço. Mensagens enviadas ao chat ficam preservadas como histórico
- Cada cartão exibe um endereço de comentário por e-mail. O recebimento exige configurar `COMMENT_EMAIL_DOMAIN` e um provedor para encaminhar mensagens ao endpoint protegido do Orbit

Arquivos podem ter até 10 MB; imagens para capa, até 2 MB. A prévia de links usa informações da URL; vídeos do YouTube também podem mostrar a miniatura pública. O link abre o serviço original.

Contas, perfis e permissões seguem o modelo de acesso Orbit; dados e sessões pertencem somente a este produto.

## Desenvolvimento local

Este runtime é isolado de Forge, Workspace, Safdoulas, Suindá e dos demais produtos. Use configuração e banco próprios; não reutilize credenciais ou dados de outro ambiente.

- Banco deste produto: `orbit_rumo`
- Web: `http://localhost:3012`
- API: `http://localhost:4012`
- Exemplo de configuração: `app/.env.example` (o runtime carrega `../.env`, na raiz do produto)
- Inicialização local: `npm run orbit:dev` (após preparar as dependências e a configuração do produto)

O script do runtime valida se `DATABASE_URL` aponta para o banco declarado no perfil e exige `JWT_SECRET` com pelo menos 32 caracteres. Migrações, início/parada de serviços e deploy devem seguir o procedimento autorizado do ambiente.

A IA auxilia organização, redação e documentação autorizadas; geração, edição e execução de código por IA permanecem desativadas neste runtime. Os exemplos da simulação ROOT são fictícios, isolados e somente para leitura.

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
