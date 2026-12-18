# Gestão de processos e quadros

`process-board` oferece o componente de grupos e fases em Gestão estruturada e depende de `structured-view` e `versioned-records`.
Um adaptador declara `contributions.processBoards` com `id`, `name`, `href` interno e `permission`; os identificadores não podem se repetir no plugin.
O host inclui as contribuições autorizadas no catálogo de Quadros e no menu lateral.
A API de cada adaptador exige os privilégios `views.structured.use` e `plugin.process-board.read`, além da autorização de cada registro e da disponibilidade efetiva das dependências.
Os grupos e fases são projeções dos dados originais; o domínio mantém suas transições e seus formulários sem criar cópias de registros em cartões.
O componente `ProcessBoard` recebe grupos e carrega as fases por demanda, com pesquisa, filtro de fase, expansão e links para os registros.

## Coleções retiradas

O recurso Coleções foi removido da interface, das rotas, dos plugins e dos seeds em 2026-12-14. O aplicativo não cria novos quadros ou categorias de Coleções e não oferece acesso às antigas telas. Registros e estrutura já persistidos foram mantidos sem exposição pela aplicação; migrations históricas e os campos de compatibilidade permanecem para que a remoção do código não reescreva o histórico do banco.

## Criação de projetos e quadros

O plugin independente `project-boards` controla o menu Criar, os atalhos da página inicial, da lista de quadros e dos workspaces, o formulário de cadastro de projetos e a cópia de quadros. A interface verifica o estado efetivo do plugin e os privilégios `boards.write` e `projects.write`, sem depender da IA. O modal de criação pertence ao plugin e é carregado sob demanda.

## Composição no Rumo

O ponto de partida do Rumo usa plugins base para quadros, grupos, visualizações estruturadas, registros versionados, documentos, formulários, fluxos de trabalho, prazos, histórico e planejamento. Integrações externas permanecem como plugins independentes e são ativadas conforme a composição do produto. O subplugin `rumo-collections` foi removido junto com a capability base de Coleções.

No Rumo, workspace é o escopo de colaboração e quadro é a unidade de projeto de trabalho, organizada em listas e cartões. O cadastro técnico de contextos de IA continua separado e acessível nas configurações do perfil quando autorizado.
