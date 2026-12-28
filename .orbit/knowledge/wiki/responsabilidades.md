# Por que algumas telas e APIs variam por produto

Na revisão de 28/12/2026, comparamos a cópia operacional do supervisor com os checkouts de desenvolvimento e de homologação. O nome de um arquivo pode ser comum a várias aplicações. A responsabilidade de cada cópia depende da função do produto.

| Área | O que conferir |
| --- | --- |
| Execução e observabilidade | O Workspace encaminha solicitações e apresenta resultados. O Forge mantém o processo de execução e coleta as medições. A presença de componentes visuais no código do Forge, por si só, não comprova exposição do painel. |
| Projetos e Grupos | O Workspace vincula o quadro ao projeto de ambiente. O Grupo continua identificando as pessoas e os recursos compartilhados. O Rumo organiza tarefas e integrações pessoais. |
| Prontuários | A Gastro Oceânica abre a visão de operações e substitui as páginas genéricas de quadros. A navegação inclui unidades e acessos clínicos. |
| Testes de integração | As suítes de calendário e contratos de Forge e Rumo verificam a convivência com Trello. O teste de webhooks do Workspace também verifica a seleção de assinaturas ativas. Os testes usam dados locais. |
| Rotas e identidade | Cada aplicação usa a porta da própria API. O Workspace DEV redireciona endereços antigos da Inbox e preserva a identificação nativa de cartões. A disponibilização dessas mudanças depende da promoção. |

## Como verificar

Na raiz do supervisor, execute `node --test control/product-boundaries.test.mjs` para conferir os papéis e a correspondência das cópias disponíveis. Execute `node tools/orbit/cli.mjs preflight --state --live-health --format json` para conferir a composição operacional. Verifique os campos `runtimeOwnership.pending`, `databaseIsolation` e `runtimeHealth`.

Cada registro em `runtimeOwnershipReviews` vincula um caminho aos hashes e papéis das cópias daquele conjunto. O verificador confere a evidência e o conjunto completo de arquivos. Uma alteração requer nova revisão quando não existe decisão válida para a combinação encontrada. Preserve as decisões anteriores. As verificações estáticas cobrem estrutura e versões. Para liberar tráfego, o Control ainda precisa conferir os artefatos carregados, as assinaturas independentes e a autorização de promoção.
