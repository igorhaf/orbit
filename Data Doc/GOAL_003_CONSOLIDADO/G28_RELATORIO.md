# G28 · OKP · Portal de conhecimento versionado

O painel Conhecimento reúne a autorização do OKE, o registro de arquitetura, os perfis de engenharia, documentos controlados por Git e os vínculos de execução dos Cards. Há busca, filtros, comparação por seção, versões por ambiente e anotações humanas separadas. A mudança de regra atualizou quatro documentos e conservou os demais.

T32 aprovado em DEV local. O ensaio de Card percorreu a revisão, checkpoint, EVR, EPR e OKE até o contrato atualizado no OKP. O navegador comparou as duas revisões, abriu JSON e registrou anotação com autoria. Consultas históricas e exportações exigiram permissão atual.

## Como a atualização é gerada

O adaptador recebe uma coleção de assuntos do OKE, a captura autorizada do Atlas e os perfis permitidos do registro G26. As seções têm assinaturas próprias. Uma nova edição reaproveita os elementos imutáveis do Atlas, aponta para a versão exata dos fatos e só executa os templates cujas entradas mudaram. A assinatura do documento inclui o contrato, os blocos e as referências. Uma alteração fora do recorte mantém a identidade do documento. O histórico identifica o compromisso do Git, o ambiente e o manifesto. As anotações têm tabela própria em PostgreSQL privado, revisão sequencial e controle de gravação concorrente. Uma revisão humana preservada em fonte alterada exige conciliação.

Cada navegação, comparação e exportação reconfere autoridade do host e o escopo do manifesto. A projeção histórica preserva a aprovação daquela versão e indica desatualização se a fonte avançou. A exportação estruturada inclui assinatura do documento, origem, notas, referências e hash do conjunto. O catálogo de perfis respeita o filtro do registro. O portal consulta o catálogo técnico mesmo nos ambientes sem contexto assistivo. A consulta por conteúdo usa apenas a edição já autorizada, sem provedor, worker de embeddings ou chamada semântica.

## Operação e interface

O menu Conhecimento na origem autenticada de jornadas abre a árvore por produto, domínio e camada. O mesmo componente de navegação mostra documentação derivada de projeto, módulo, API, capacidades, I/O, regra, contrato, Card, critérios, execução, testes, evidências, release, branch e agente. Os guias locais têm uma lista fixa de arquivos revisados. A fonte inclui caminho e objeto Git. O leitor publica só o sumário quando o arquivo possui seções reservadas, como o relatório operacional de bancos. O roteiro de entrega e reversão está disponível para leitura local. Cada comparação põe lado a lado os trechos diferentes e abre o vínculo autorizado no sentido apropriado.

## Limites observados

A rota, o versionamento das Edições e as anotações foram verificados em host DEV isolado com banco descartável. A fonte autorizada permanece nos sistemas de origem. A memória da sessão guarda manifestos e blocos reconstruíveis. A instância do produto e os ambientes externos precisam de integração explícita do host e das respectivas permissões. HOMOLOG e PROD são recortes da topologia e do Git declarados no Atlas. A projeção de laboratório nomeia fatos aprovados do ensaio, com provedores reais e inspeção pessoal dispensados. A primeira passagem de teclado mostrou um seletor de comparação associado a um rótulo incorreto. A correção conferiu os nomes dos oito controles e o cenário completo.

A prova de isolamento editorial foi ajustada durante o ensaio. A consulta a um fato de contrato que só existe na edição DEV foi corretamente recusada na projeção PROD. O teste de escopo passou a usar o mesmo guia de rollback nas duas capturas. As duas edições de DEV conservaram a nota. A composição PROD projetada seguiu com zero anotações para o mesmo guia.

No teste incremental com a regra 2 → 5, o catálogo tinha 951 documentos autorizados. Quatro páginas foram regeneradas e 947 reutilizadas. Três blocos de texto distintos mudaram. A recomposição com os mesmos recibos gerou zero documentos adicionais. A ocorrência causal 2 → 4 foi executada em um ensaio independente com o Card. A matriz final reuniu dez aprovações das suítes do host, de eventos e do registro de arquitetura e seis aprovações na suíte de portal. A execução serial limitou os testes a uma CPU e restringiu o Chromium a um processo de renderização.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G29 após o fechamento Git.

Base `00ab31df149fedd2b4b4db472f56f79e7a0264fa` na branch `feature/G28`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G28_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G28_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G28_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G28_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G28_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/atlas-workspace.mjs`
- `tools/orbit/epr-links.test.mjs`
- `tools/orbit/feature-laboratory.mjs`
- `tools/orbit/feature-workspace.mjs`
- `tools/orbit/knowledge-portal.mjs`
- `tools/orbit/knowledge-portal.test.mjs`
- `tools/orbit/portal-workspace.mjs`
