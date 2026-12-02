# Experiência de produto Orbit

Este documento define como criar experiências próprias para Safdoulas, Suindá e produtos futuros sem romper o modelo arquitetônico e os padrões de interação do Orbit.

## Nome visível

A marca apresentada nas interfaces dos produtos Orbita é **Orbita**. Use Orbita em cabeçalhos, login, títulos, mensagens e demais textos visíveis. Preserve `Orbit` nos identificadores técnicos, pacotes, APIs, eventos, rotas e dados persistidos de compatibilidade.

## Regra central

Cada produto deve parecer uma experiência Orbit contextualizada pelo seu domínio. Compartilhe a arquitetura e os padrões de uso do Orbit; expresse a identidade do produto pela hierarquia das tarefas, linguagem, composição das páginas, marca, tokens visuais e fluxos de domínio.

Padronização não significa copiar literalmente a mesma tela para todo produto. Identidade própria também não significa criar uma aplicação paralela com navegação, componentes, permissões ou regras duplicadas.

## Execução dos runtimes

Os produtos Orbita executam como processos nativos do host, gerenciados pelos serviços locais e conectados a bancos PostgreSQL isolados. Docker e Compose não fazem parte da arquitetura operacional nem devem ser adicionados a scaffolds, guias de instalação ou pipelines de produto. Configuração, processos, dados e backups continuam separados por ambiente.

## O que vem do Orbit

- O shell autenticado, os pontos globais de navegação e os controles persistentes devem reutilizar os componentes comuns do Orbit.
- Grupos continuam definindo o escopo organizacional dos dados; RBAC e permissões de recurso continuam sendo a fonte de autorização.
- Use os contratos de plugins, o registry, registros e revisões, quadros e cartões, documentos, auditoria, notificações e demais capacidades existentes quando forem adequados ao domínio.
- Use os padrões Orbit de pesquisa, filtros, listas, formulários, estados vazios, confirmações, foco, teclado, responsividade e feedback de ações.
- Páginas autenticadas ocupam toda a largura útil entre a navegação e as margens responsivas. Não limite o contêiner principal com `max-width`; use limites locais para diálogos, campos, textos longos e cartões quando isso melhorar a leitura. Em telas menores, reduza espaçamentos, reorganize colunas e mantenha tabelas/diagramas acessíveis sem comprimir o conteúdo.
- Mantenha plug-ins de produto desacoplados, declarando dependências e contribuições reais. O domínio do produto pode ter componentes próprios; não deve clonar serviços ou capacidades comuns do core.

## O que dá identidade ao produto

- Organize as páginas pelo trabalho que cada perfil precisa realizar e pela sequência real do domínio.
- Use nomes, exemplos, estados, indicadores, ícones, imagens, acentos de cor e conteúdo pertencentes ao produto. Quando aplicável, use os tokens e recursos de branding configuráveis do Orbit.
- Dê destaque visual aos objetos e decisões centrais daquele domínio. A identidade deve aparecer nas telas de trabalho, não apenas no login ou em uma página pública.
- Preserve a leitura, contraste, acessibilidade, responsividade e previsibilidade dos componentes Orbit. Não invente um segundo sistema visual sem necessidade funcional.
- Componentes compartilhados devem consumir propriedades CSS semânticas fornecidas pelo tema do runtime para cor, foco/estado, geometria, espaçamento e tamanho de ícones. Use fallbacks compartilhados quando um token não existir; não fixe no componente valores que apaguem a identidade do produto.
- Páginas públicas podem ter composição de marca própria quando a audiência e a finalidade forem distintas; autenticação, sessão, API, permissões e dados continuam integrados ao Orbit.

## Terminologia de grupos

Use **Grupo(s)** nas interfaces e na documentação de produto para a entidade organizacional que agrupa pessoas, quadros, registros e recursos. **Workspace** é o nome do produto/ambiente de runtime `prod`, e não deve ser confundido com essa entidade. Os contratos persistidos continuam usando nomes legados (`workspace_id`, `/workspaces`, `workspaces.*`) até uma migração versionada; não altere silenciosamente IDs, rotas, permissões, schemas ou dados ao ajustar os rótulos.

## Projetos de ambiente e quadros do Workspace

Todo quadro persistido no runtime Workspace precisa pertencer explicitamente a um projeto de ambiente. `boards.project_environment_id` é obrigatório e referencia `project_environments`; não existem quadros soltos. Cada projeto de ambiente pode ter no máximo um quadro canônico de desenvolvimento; Inbox e Coleções são quadros internos e ficam fora dessa unicidade. A API e o banco recusam duplicatas, inclusive concorrentes. A criação nunca escolhe `orbit` silenciosamente. A interface lista somente projetos ainda sem quadro. Somente a API autenticada do Workspace pode cadastrar ou renomear projetos; demais atores só podem usar projetos já existentes. Workspace valida o catálogo e persiste `project_environment_id` e `project_environment_name` pela própria API autenticada. O registro do ambiente e o quadro são gravados na mesma transação, com `boards.write` e `projects.write`. Cópias herdam o vínculo original; a API bloqueia a cópia de um quadro canônico para preservar um quadro por projeto.

O vínculo de ambiente é distinto de `workspace_id` (Grupo) e de `ai_projects` (contexto técnico de IA). Não use qualquer um deles como substituto. Gastro Oceânica mantém seu quadro de desenvolvimento já existente, sem duplicá-lo. A cardinalidade limita a um quadro por projeto, mas não cria quadros vazios automaticamente para ambientes sem demanda; esses ambientes continuam disponíveis para provisionamento explícito pelo Workspace.

## Navegação e fluxos

- A navegação primária apresenta áreas e tarefas reconhecíveis para as pessoas usuárias, não o mapa interno de plugins, migrations ou tipos de registro.
- Plugins contribuem links para uma hierarquia coerente. A mesma ação deve ter um ponto principal de entrada; use links contextuais para retomar o trabalho, sem criar hubs concorrentes.
- O que aparece deve ser determinado pelas permissões efetivas e pelo papel/contexto da conta. Ocultar um link não substitui a autorização no servidor.
- Quando várias operações compõem um único processo de domínio, ofereça uma jornada centrada no processo: estado atual, pendências, responsável, prazo e próxima ação. Preserve formulários e vistas especializadas onde sejam úteis, mas evite exigir que a pessoa conheça a decomposição técnica para completar a tarefa.
- Não misture painéis de públicos diferentes numa página longa sem hierarquia ou seleção clara. A entrada deve priorizar a próxima tarefa relevante para a pessoa e fornecer caminhos deliberados às demais áreas autorizadas.
- O catálogo, onboarding ou portal de um produto pode usar recursos próprios do domínio, mantendo shell, navegação, acessibilidade e componentes de interação Orbit compatíveis.

## Afetação arquitetural dos cards

Classifique demandas no Workspace pelo ambiente, Core, plugins e subplugins que serão alterados. O ambiente é determinado pelo vínculo obrigatório do quadro e permanece implícito para não repetir rótulos em todos os cards. Exiba etiquetas visíveis para Core, Plugin e Subplugin no card e no modal. Valide identificadores e versões pelo catálogo conciliado do Forge; registre a versão do impacto em histórico append-only separado das revisões do texto e da configuração de plugins do card. Alterações manuais prevalecem sobre sugestões de IA. A IA só classifica alvos com evidência da execução autorizada; não deve inferir plugin por nome ou contexto insuficiente. Componentes de domínio podem complementar a classificação, como as áreas clínicas da Gastro, sem substituir os alvos de arquitetura.

## Simulação de perfis ROOT

A simulação de perfil deve permitir validar o trabalho real que cada papel encontra em cada produto, não apenas remover permissões da conta ROOT. Ao selecionar um papel, preserve a sessão e a identidade de auditoria do ROOT e associe a requisição a uma persona de demonstração própria daquele runtime. A interface deve indicar claramente o produto, o perfil e o contexto de demonstração ativos.

A barra de controles ROOT com seletor de perfis fica no rodapé somente na home e permanece acessível ao ator ROOT durante a simulação. O contexto demonstrativo deve aparecer como painel recolhido no conteúdo da home, fora do rodapé e sem modal automático.

- Gere ou mantenha contexto para todo perfil global presente no catálogo de acesso do banco daquele runtime; não codifique uma lista incompleta de papéis. Papéis criados depois também precisam receber contexto.
- Cada persona e seus registros ficam isolados no banco, grupo e produto correspondentes. Não reutilize usuários, matrículas, processos, quadros ou dados pessoais reais como fixtures.
- A persona recebe as permissões do papel selecionado e registros de exemplo coerentes com as áreas e tarefas que esse papel pode consultar. Uma rota só pode ler ou alterar dados se estiver ligada a fixtures isoladas; qualquer rota ainda ligada ao banco normal deve falhar fechada durante a simulação. Enquanto não houver escrita isolada implementada, o contexto é somente leitura. Não provoque integrações externas, notificações reais, envios, deploys ou alterações de configuração do runtime.
- Retornar a ROOT restaura permissões e dados próprios da conta sem trocar token, sessão ou identidade. Requisições paralelas e abas diferentes precisam manter seus contextos independentes.
- A criação dos exemplos deve ser idempotente, identificável e reversível; usuários/personas de demonstração não podem autenticar, aparecer como contas reais no diretório, nem conceder acesso a dados fora do contexto.
- O contrato comum pertence ao core Orbit. Cada produto pode contribuir fixtures de domínio, por meio de plugins, sem mudar a semântica de simulação nem duplicar regras de autorização. Inclua exemplos de um plugin somente quando ele estiver efetivamente habilitado no registry daquele runtime; consulte o estado atual a cada leitura. As permissões efetivas do papel continuam determinando quais exemplos o plugin pode fornecer, e fixtures nunca concedem autorização.

### Requisito para produtos novos

O gerador de produtos deve carregar este contrato desde o início. Cada projeto novo precisa manter contexto genérico para todos os papéis e exigir que plugins específicos contribuam exemplos de domínio para seus papéis e tarefas. A cobertura de simulação por papel faz parte da revisão de produto; não é uma etapa opcional posterior. As instruções do produto gerado devem documentar o isolamento, o comportamento somente leitura e o fail-closed para rotas ainda não ligadas a fixtures.

## Forge como ponto de integração

O monorepo contém seis runtimes-base de aplicação independentes e produtos gerados registrados: `forge/app`, `workspace/app`, `products/safdoulas/app`, `products/suinda/app`, `products/rumo/app` e `products/gastro-oceanica/app`. Eles compartilham a branch Git `main`, mas ainda têm cópias que podem divergir; bancos, arquivos, configuração, dados e serviços permanecem isolados por ambiente/produto.

Workspace (`prod`) é a superfície gráfica e o registro das demandas. Mantém quadros fixos para Core e Workspace, cada um vinculado ao projeto de ambiente correspondente. Workspace nunca inicia worker local de código, executor ou Codex app-server. Forge (`dev`) é o único executor de desenvolvimento, com agente específico do alvo, contexto autorizado e checkout identificado.

O gateway autenticado Workspace → Forge encaminha conversas de planejamento e execuções de cartões. Para um cartão, Workspace prepara a revisão, as permissões, o contexto e o manifesto; Forge valida o snapshot, mantém uma fila durável em seu banco e pede autorização ao Workspace antes da execução e novamente dentro do lease físico. O histórico no Workspace recebe status, etapas, logs e resultado por chamadas autenticadas. Workspace não inicia processo Codex nem usa execução local como fallback. Checkout remoto isolado e execuções com integrações ainda retornam conflito até serem conciliados e suportados no Forge. Simulações não são execuções.

Forge é a bancada de desenvolvimento e a fonte de verdade para conciliar código, plugins, subplugins, contratos, dependências, permissões, eventos, schemas, versões e definições dos quadros de desenvolvimento. Demandas operacionais aparecem nos quadros do Workspace; Forge conserva os artefatos técnicos das execuções que realiza. Uma execução bem-sucedida não implica aprovação nem deploy. Após a conciliação Forge, a faixa Core valida a composição mínima sem plugins de domínio.

Core é a referência limpa sem plugins ou features de produto, produzida a partir das conciliações aprovadas pelo Forge. Permanece sem runtime ou banco próprios. Capacidades de produto ficam em plugins e subplugins; somente contratos e primitivas transversais indispensáveis permanecem no Core.

Somente Workspace pode criar/cadastrar ambientes e monitorar todos os runtimes, incluindo Forge. O catálogo e a compatibilidade são publicados pelo Forge; Workspace não altera fontes nem reconcilia plugins. Orbita Control foi descontinuado e não existe como produto, runtime, API, banco ou quadro.

Workspace é a interface diária unificada para demandas, desenvolvimento solicitado e operações administrativas: inventário, monitoramento, provisionamento, rastreios e pipeline aparecem em suas páginas quando habilitados. As operações administrativas usam as APIs autenticadas do próprio Workspace. Forge continua executando desenvolvimento e administrando o catálogo de plugins; o Workspace não recebe autoridade para conciliar código nem acesso direto aos bancos dos outros produtos. A Loja só aparece como disponível quando o fluxo real de pacote, compatibilidade, instalação e remoção estiver implementado.

O ambiente de validação **Core** complementa o Forge em uma segunda etapa. Primeiro, Forge valida o conjunto de plugins e as projeções compartilhadas. Só após aprovação dessa etapa, Core valida todos os plugins desacoplados contra a versão mais recente da API canônica em `@orbit/core-source` e verifica a base sem plugins de domínio, para detectar regressões. Uma falha em qualquer etapa bloqueia a aprovação. Core é uma faixa de validação e uma base de referência, não um produto: não possui runtime servido, banco, dados ou migrações próprios.

Somente Workspace pode cadastrar ou gerar novos ambientes/produtos e criar seu registro operacional. A restrição deve ser aplicada no backend e nas permissões, não apenas na interface. Core é a referência arquitetural mínima para novos produtos, com configuração, arquivos, serviços e banco isolados; criação não instala dependências, migra bancos nem inicia processos automaticamente. Core não ganha runtime nem banco próprio para servir de template.

Há uma lacuna no gerador atual: `generate product` ainda usa arquivos do runtime Workspace (`prod`) como scaffold técnico e grava essa origem em `basedOn`. Até existir um scaffold extraído da base mínima Core e o provisionamento do Workspace passar a usá-lo, não declare que um produto foi criado a partir do Core. O registro de novos ambientes continua exclusivo do Workspace.

A Loja de plugins fica no Workspace e consulta pelo gateway autenticado o catálogo físico versionado do Forge. Cada habilitação ou remoção vira uma demanda em cartão ligada ao quadro/projeto e ao ambiente escolhidos. Workspace não altera checkouts nem bancos de produtos. Forge executa a demanda, concilia dependências e contratos e copia arquivos físicos para `products/<id>/app/plugins`, sem symlinks, submodules ou links de catálogo; plugins base e dependências também são arquivos físicos. A configuração pertence ao painel do produto. A exportação inclui arquivos e dependências transitivas, sem credenciais ou dados. Só confirme a operação depois da execução Forge e validação Forge → Core. A sincronização Trello de quadros/listas e as barras entre listas são específicas do Rumo: Forge mantém a fonte versionada para compatibilidade, mas somente Rumo expõe suas telas, endpoints e sincronização. Não projete essa feature no Workspace, no Core compartilhado ou nos demais produtos.

Workspace é exclusivamente a superfície de desenvolvimento e saúde operacional da plataforma. Conectores pessoais e de produtividade, como Trello, Gmail, Google Calendar/Drive, Outlook, Dropbox e Teams, pertencem ao Rumo. O backend do Workspace bloqueia esses conectores mesmo quando bancos ou perfis antigos ainda indiquem instalação. O Rumo pode expor somente os conectores que estejam no catálogo do Forge e instalados explicitamente para esse ambiente; autenticação externa continua dependendo de configuração própria.

A barra global de status de IA, limites e fila foi removida, junto com as consultas periódicas de quota do Codex e a pausa automática por quota. Não reintroduza o componente nem consultas que iniciem processos Codex para conferir cotas. Controles manuais da fila ficam na página própria. O Workspace mostra métricas operacionais e de economia por APIs autenticadas, sem executar IA para monitoramento.

O Workspace fornece a economia de IA em modo somente leitura por ambiente. Mostre média, total, volume de ações e cobertura de medição em uma janela selecionável. Economia baseada no Context Compiler é uma estimativa conservadora UTF-8, nunca uso faturável do provider; ações sem metadados de compilação ficam identificadas como não medidas, e fontes continuam isoladas entre ambientes.

Deploy do Workspace não pode depender de um worker que será encerrado pelo próprio deploy. O board deve disparar a orquestração do Forge e um supervisor do host fora do runtime-alvo deve construir ou promover release imutável, validar health checks e trocar tráfego com rollback. O pipeline atual reinicia API e Web em sequência e não faz rollback automático, portanto ainda pode interromper o serviço. Migrações seguem expand/contract e preservam compatibilidade entre versões. Até existir execução por card, supervisor blue/green e operação comprovada, a interface não anuncia deploy sem interrupção como disponível.

## Fronteira da arquitetura de IA

A pilha dedicada de memória, Context Compiler/Bridge, RAG, embeddings, indexação e cache só é montada em produtos com capacidade de IA explicitamente habilitada para seu domínio. Dados, corpus, índices e caches permanecem isolados por produto/runtime/Grupo/ator e são reautorizados a cada uso; cache não concede acesso. Produtos sem IA não expõem endpoints, workers, armazenamento de embeddings, indexação ou memória/RAG. Referências e hierarquia de cartões, revisão de demanda, autenticação e contratos genéricos do Core continuam disponíveis onde necessários, mas não são memória de IA.

O Core pode manter contratos e mecanismos genéricos reutilizáveis. Cada runtime decide, por perfil e permissões, se monta a pilha de IA; não inicialize armazenamento ou indexadores globais nem misture contexto entre produtos. Workspace não executa IA para monitoramento: lê métricas autorizadas dos ambientes que a habilitam. O perfil `workspace-orchestrator` é orientação de desenvolvimento fornecida pelo host e não instala capacidade de IA no produto.

Em cada ação assistiva, monte contexto por feature e por intenção: conteúdo-alvo e instrução atual primeiro; registros e regras autorizadas necessárias à tarefa em seguida; RAG apenas quando a tarefa depender de conhecimento recuperável. Maximize relevância e cobertura factual dentro do orçamento, não o volume bruto. Deduplicate, preserve proveniência e validade, reserve espaço para a resposta e explicite fontes insuficientes ou conflitantes. Transformações de escrita e preenchimento não inventam dados; retornam rascunho estruturado e só gravam após confirmação. Reutilize embeddings, chunks e compilações determinísticas quando suas fontes, política e escopo de acesso não mudaram; reautorize em cada hit e invalide por revisão, ACL, feature, modelo ou política. Respostas personalizadas não são compartilhadas por similaridade entre atores ou dados sensíveis. Compare tokens reportados pelo provider, embeddings, estimativas locais, cache hits, latência e qualidade em dimensões separadas. Economia só é considerada real quando o consumo observado cai em tarefas comparáveis sem degradar correção, cobertura ou segurança. Context Compiler, RAG de projeto e manifests de execução de código não se conectam automaticamente a chamadas assistivas independentes; elas precisam de adapter próprio com origem, revisão e resultado identificáveis. Consulte `docs/architecture/IA-ASSISTIVA-CONTEXTO-E-ECONOMIA.md` para os critérios e lacunas de implementação.

Antes de encerrar uma mudança que toque contratos ou capacidades comuns:

1. Identifique se a fonte canônica está em `packages/`; quando estiver, altere a fonte e sincronize apenas os runtimes aplicáveis pelo fluxo documentado.
2. Verifique compatibilidade e interação com os plugins que podem coexistir, não apenas com o plugin que motivou a mudança.
3. Confirme quais runtimes precisam receber a mudança comum e quais diferenças específicas devem ser mantidas.
4. Mantenha configuração, bancos, arquivos e dados isolados; não use dados de um produto para validar outro.
5. Registre o que foi validado no Forge e em cada runtime, sem inferir publicação ou validação visual que não ocorreu.

## Delegação responsável de trabalho

Em demandas Orbit, avalie agentes paralelos somente quando houver frentes independentes e escopos de arquivo sem sobreposição. Delegue apenas quando a estimativa indicar redução do tempo total e dos tokens totais, incluindo coordenação e integração, sem perda de qualidade; use o menor número de agentes que atenda a esse critério. Caso contrário, trabalhe em sequência.

Mantenha um agente integrador responsável pelo objetivo completo, contratos, integração e revisão final. Defina requisitos, arquivos permitidos e critérios de aceite para cada frente. Em execuções por cartão, `context.write_scope` e as verificações obrigatórias continuam prevalecendo; delegação não amplia autorização. Não faça commit ou deploy por causa da delegação.

## Revisão de uma experiência

Antes de concluir uma tela ou fluxo novo, confirme:

- O fluxo começa e termina dentro do shell e da navegação esperados do Orbit?
- A pessoa encontra a tarefa pelo conceito do domínio, sem precisar saber qual plugin implementa cada etapa?
- A home ou página de entrada prioriza o contexto e a próxima ação do perfil ativo?
- Existe uma superfície principal para cada fluxo, sem duplicação de hubs ou caminhos contraditórios?
- A identidade do produto está visível nas áreas autenticadas e combina com o conteúdo e as ações daquele domínio?
- Grupos, permissões e políticas de dados são respeitados tanto na interface quanto no servidor?
- A solução reutiliza capacidades Orbit onde apropriado e mantém extensões de domínio desacopladas?
- O resultado funciona em desktop e mobile, por teclado e com feedback acessível?
- Se há contratos comuns envolvidos, a compatibilidade foi reconciliada no Forge e nos runtimes aplicáveis?

As respostas devem orientar decisões concretas de implementação; este documento não autoriza mudanças fora do escopo, serviços, commits ou deploy.

## Instruções também usadas pelo painel Codex

Este contrato orienta agentes em sessões diretas e o painel Codex incorporado ao Orbit. O painel inicia e retoma sessões com `orbitArchitecturePrompt`, enviado como `developerInstructions`, e atualiza esse contexto antes de cada novo turno; as execuções dos cartões também incluem esse contrato em seu contexto. Portanto, qualquer nova regra persistente sobre arquitetura Orbit, experiência por produto, compatibilidade ou fluxo de desenvolvimento deve ser sincronizada em `AGENTS.md`, nas skills aplicáveis e em `apps/api/src/orbit-architecture.ts` nos seis runtimes-base e em cada produto gerado que injete esse contrato, incluindo os produtos ativos em `products/`. O prompt incorporado reforça a leitura deste documento, o papel integrador do Forge e o isolamento de cada runtime. Atualize primeiro Forge, confira os contratos e então mantenha os runtimes aplicáveis alinhados. Não finalize uma instrução persistente apenas na documentação enquanto o contexto injetado nas ferramentas de IA permanecer diferente.

## Atualidade de resultados de cartões

Revisões de demanda pertencem ao core e funcionam com IA desativada. cards.card_revision é monotônica e gerida pelo banco; não a escreva manualmente nem invente revisão histórica para runs legados. Ao criar execução, capture a revisão do mesmo snapshot de título/descrição usado no input e valide-a transacionalmente. Preserve resultados antigos e distinga status de execução de freshness (pending/current/stale/unversioned). Para substituir a descrição usando um resultado, use expected_card_revision e trate conflito 409. A revisão base não versiona checklists, anexos, comentários, configuração independente, fontes ou contexto do projeto; não a apresente como fingerprint completo ou garantia de isolamento concorrente. A interface mantém o resultado disponível, indica a revisão capturada e a atual e impede substituir automaticamente a descrição por um resultado antigo ou sem revisão comprovada. Mover o cartão, marcar conclusão ou atualizar progresso não deve criar uma nova revisão da demanda base.

## Autorun e conciliação de cartões

No Workspace (`orbitContextRuntime=prod`), autorun assistivo continua opt-in por usuário e processa revisões de título/descrição na fila `card_ai_runs`; movimentações e mudanças operacionais não iniciam essa fila. Desenvolvimento de código usa `card_runs` e é despachado ao Forge, que revalida a autorização de origem no limite do executor e registra o progresso para consulta pelo Workspace. Cada run mantém revisão monotônica, manifesto de contexto e freshness próprios; não misture resultados de assistência e desenvolvimento. A fila visual deve respeitar a ordem lógica do quadro, hierarquia, listas e posições, sem substituir a coordenação física do Core. Quando uma mudança de código alterar regra de negócio documentada em cartões, identifique e reconcilie as descrições impactadas pelo fluxo autorizado com `expected_card_revision`; preserve o histórico e arquive cartões obsoletos. Se não houver capacidade autorizada de editar cartões, apresente os pendentes. Forge continua sendo a referência de conciliação antes de promover mudanças comuns.

Quando uma mudança de código altera uma regra de negócio documentada em cartões, identifique e reconcilie as descrições impactadas. Edite pelo fluxo autorizado com `expected_card_revision`; cada nova revisão passa pela fila do Workspace. Preserve o histórico e arquive cartões obsoletos em vez de apagá-los. Se a execução não tiver uma capacidade autorizada para editar cartões, não declare a conciliação concluída: apresente os cartões pendentes. O Forge (`dev`) continua sendo a referência para validar compatibilidade entre produtos e reconciliar mudanças comuns antes de promovê-las.

Etiquetas são administradas pelo plugin base `labels`, desacoplado do Core e reutilizado para identificação de mudanças do Codex e classificação de cartões no Rumo. Em reconciliações de contexto explicitamente solicitadas, use azul para cards alterados, vermelho para arquivados e verde para mantidos. Etiquetas não substituem os snapshots imutáveis do versionamento Core: edições usam `expected_card_revision`, arquivamento usa o endpoint do Core e não se criam cards retroativos para representar versões.

## Espera e proteção do workspace

Escritas das filas card_runs e card_ai_runs usam o coordenador físico do Orbit Core durante preparação mutável, executor, verificações e drenagem. Não substitua essa proteção por status do job, projectId, TTL ou locks exclusivos do plugin IA. Execute subprocessos pelo supervisor do core e valide a área protegida; perda de conexão, identidade física incerta ou autoria de rollback não comprovada exigem interrupção e podem colocar o workspace em quarentena. Não apague marcadores de ownership nem restaure arquivos automaticamente para liberar uma fila. A proteção cobre os caminhos integrados, não editores humanos, APIs Git independentes ou ferramentas externas; não a apresente como isolamento por worktree. A experiência deve distinguir espera pelo workspace, execução ativa, conflito/quarentena, cancelamento e interrupção; esses diagnósticos não alteram a semântica de freshness da revisão base.

## Resultados em checkouts isolados

Worktrees por execução são opt-in do host e pertencem ao Core, com run/card/revisão/projeto/workspace e commit-base verificáveis. Solicitar isolamento nunca autoriza fallback para o checkout original, cópia de árvore suja, commit, integração ou descarte automático. Preserve resultados e evidências fora da árvore de origem; sucesso do executor não aprova integração. Mantenha common-dir serializado até haver prova isolada de separação segura, não retome sessão de outra worktree e bloqueie actions/checks externos sem autoridade homologada. Worktree não é sandbox universal nem versão integral do contexto. Consulte docs/implementacao-arquitetural/03B-WORKTREES-ISOLADAS-POR-EXECUCAO.md. A experiência deve distinguir execução, resultado preservado, espera por resposta, reconciliação, quarentena e integração ainda não realizada.

## Contexto versionado por execução

As regras desta seção e das seções Context Compiler, Context Bridge, recuperação lexical e Discovery Journal aplicam-se somente a execuções em produtos com IA habilitada. Core mantém contratos e mecanismos reutilizáveis, sem montá-los automaticamente em todos os runtimes. Produtos sem IA não inicializam endpoints, workers, índices, embeddings, memória/RAG ou caches de contexto.

Manifestos de contexto pertencem ao Core e registram fontes selecionadas, escopo, versões, hashes e material entregue por run/turno. Diferencie intenção vigente, estado observado e contexto entregue; demanda, contexto, execução e integração têm estados independentes. Não reescreva manifestos para fazê-los parecer atuais, não fabrique histórico para runs legados e não reutilize sessão quando fontes relevantes ou autorização forem incompatíveis. Revalide fontes antes de executar e registre mudanças posteriores separadamente, preservando outputs. Hash não concede acesso nem aprovação semântica; consulta de contexto exige autorização por recurso e não publica prompts, segredos ou caminhos físicos. Consulte docs/implementacao-arquitetural/04-PROJECT-CONTEXT-REGISTRY-E-MANIFESTO-VERSIONADO.md.

Cada runtime deve declarar orbitContextRuntime próprio; produtos gerados recebem seu identificador automaticamente e não devem herdar o namespace dev. Essa identidade é configuração do host, nunca texto escolhido pelo agente ou pelo prompt.

## Compilação e orçamento de contexto

O Context Compiler é determinístico e opt-in do host. Separe seleção autorizada, compilação e entrega; preserve as políticas de confiança e registre inclusões, omissões, deduplicações, orçamento e hashes. Material obrigatório que não couber bloqueia a execução, sem fallback silencioso ao legado. Estimativas locais de tokens não são consumo faturável nem controlam memória interna, ferramentas ou imagens do provider. Documentos e resultados continuam sendo dados com proveniência; não viram instruções privilegiadas. Manifestos antigos permanecem imutáveis, runs legados conservam seu modo e mudanças de política/material compartilhado impedem retomada silenciosa. Consulte docs/implementacao-arquitetural/05-CONTEXT-COMPILER-E-ORCAMENTO-DE-CONTEXTO.md.

## Consultas dinâmicas de contexto

O Context Bridge é uma consulta read-only vinculada pelo host ao runtime/projeto/workspace/ator/card/revisão/run/turno e ao manifesto compilado. Reautorize cada consulta, limite volume e concorrência, registre proveniência sem corpos ou credenciais e revogue o vínculo em término, pergunta pendente, cancelamento ou perda de ownership. IDs e fingerprints não autenticam. Não promova dados documentais a instruções, não altere manifestos para incluir leituras novas e não use o Bridge para escrita, Git ou integrações. O protocolo local orbit-context-bridge/1 foi criado para adapter restrito; não é MCP homologado com Codex. Preserve MCP vazio e sandbox/rede do modo isolado, sem fallback para permissões maiores. Consulte docs/implementacao-arquitetural/06-CONTEXT-BRIDGE-BIDIRECIONAL.md.

## Recuperação lexical de projeto

A recuperação lexical de projeto pertence ao Core e reutiliza o BM25 compartilhado. Use somente candidatos explicitamente autorizados pelo host, reautorize e revalide fontes por consulta; cache não concede acesso. Diferencie candidato, selecionado e efetivamente entregue pelo compilador. Capture política, corpus, consulta, versões e ranking no manifesto sem reescrever runs históricos. Conhecimento recuperado permanece dado documental opcional, nunca host_policy ou aprovação semântica. Preserve o opt-in do host e o isolamento runtime/projeto/workspace/ator; não habilite MCP, embeddings ou buscas globais como fallback. Consulte docs/implementacao-arquitetural/07A-RAG-LEXICAL-COMPARTILHADO-E-CONHECIMENTO-VERSIONADO.md.

## Consulta lexical dinâmica

A busca lexical dinâmica knowledge.search é opcional e exclusiva do binding autorizado: exige Compiler, recuperação07A, Bridge e opt-in host capturados. Pesquise somente os candidatos e versões evidenciados na preparação; revalide integralmente corpus, ACL, card, turno e checkout. Não amplie manifest.sources nem material histórico para incluir leituras posteriores. Compartilhe orçamento, timeout, concorrência, revogação e auditoria do Bridge; registre hashes e metadados limitados, nunca consultas ou corpos brutos. Anuncie orbit_knowledge_search somente quando o host conceder a capability. Bindings antigos continuam com cinco ferramentas. Consultas Core em worktree exigem manager03B ativo e verificação física de pin/ownership; isso não homologa MCP/UDS no sandbox nativo. Preserve os guards Codex e ausência de embeddings. Consulte docs/implementacao-arquitetural/07B-CONSULTA-LEXICAL-DINAMICA-CONTEXT-BRIDGE.md.

## Descobertas propostas por execuções

O Discovery Journal pertence ao Core e registra apenas propostas estruturadas, limitadas e vinculadas pelo host a runtime/projeto/workspace/ator/card/revisão/run/turno/manifesto. Capture sob lease e checkout autorizados; preserve outputs e status técnico quando a captura falhar. Propostas permanecem proposed/review_required, sem aprovação, injeção em outros cards ou indexação automática na recuperação07A/07B. Ingestão de texto livre exige política explícita por projeto e revisão de privacidade do envelope completo pelo host; hashes e citações não comprovam verdade, aprovação ou disponibilidade atual. Reautorize leituras, diferencie evidência histórica e observação atual, mantenha idempotência e histórico append-only. Não use o Bridge/MCP para escrever no Journal nem desbloqueie Codex nativo. Consulte docs/implementacao-arquitetural/07C-DISCOVERY-JOURNAL-MEMORIA-PROPOSTA-VERSIONADA.md.

## Capacidades de IA por produto

Somente Forge executa IA para desenvolvimento de software e alterações de código; Workspace mantém a interface Codex. Suindá e Rumo podem usar IA assistiva, sem geração, alteração ou execução de código. Safdoulas e Gastro Oceânica não registram nem expõem capacidades de IA no produto. Workspace e Forge têm perfis de agente próprios para manutenção; são instruções do host e não habilitam IA de produto. Plugins e permissões preservam essas fronteiras; bloqueios de interface são insuficientes. O subplugin Meta WhatsApp é instalado e ativo somente no Rumo, ligado à IA assistiva e limitado à lista autorizada por remetente; Forge mantém a definição versionada e compatível. Respostas livres respeitam a janela de atendimento da Meta, e lembretes proativos usam o template aprovado configurado no plugin. Produtos criados pelo gerador declaram `aiPolicy: assistive-only` e `aiCodeDevelopment: false`; o gerador recusa `codex-ide` e `software-development`, inclusive quando selecionados explicitamente ou incluídos por dependência. A configuração de projeto `.orbit` gerada remove agentes, skills e defaults de execução de código herdados e conserva somente leitura de arquivos, exceto perfis de manutenção host-controlados de Workspace e Forge. A simulação ROOT continua read-only, e contribuições de plugins podem fornecer exemplos sintéticos limitados sem conceder autorização.

A interface visual do Codex IDE existe somente no Workspace. A conversa Codex reconcilia o contexto e as demandas do quadro canônico do ambiente selecionado: analisa todos os cards ativos e arquivados relevantes e devolve cada card afetado. Atualiza o card existente com expected_card_revision quando a mudança pertence à mesma demanda, mesmo se ela ainda não foi executada, criando uma nova revisão imutável. Cria card apenas para entrega realmente distinta; em caso de dúvida, deixa a mudança sem ação e explica a lacuna. Arquivar preserva o card e suas versões, bloqueia execução e permite reaproveitamento posterior por restauração, com ou sem nova revisão conforme o conteúdo mude. Os balões linkados mostram o estado, os trechos anterior e novo e a transição vN → vN+1; criações são “Novo card” e arquivamentos “Excluído · arquivado”. O histórico de revisões permanece imutável; cards alterados, novos e reconciliados recebem etiqueta azul, arquivados vermelha e mantidos verde pelo plugin base labels. A resposta apresenta resumo e balões clicáveis dos cards afetados. Essa conversa não executa código; a implementação começa somente pela ação explícita no modal do card e segue para o Forge. O Forge gera uma proposta estruturada sem ferramentas de arquivos/comandos, e o Workspace valida ambiente, quadro, revisão e permissões antes de aplicar as mudanças. A busca combina texto e relações do quadro; propostas de risco usam recuperação alternativa por título, lista e relações. IDs omitidos levam à recarga dos dados atuais, novo plano e segunda revisão. O Workspace bloqueia escrita se persistirem omissões ou limites excedidos e mostra fingerprint e contagens de contexto, sem alegar tokens faturados quando o gateway não os informa. O feed de atividade mostra metadados e referências autorizadas, nunca prompts, respostas completas, corpos de documentos ou credenciais.

Rumo organiza projetos de trabalho como grupo → quadro → listas → cartões, usando os componentes compartilhados de Orbit. O recurso técnico `ai_projects` permanece separado e não aparece como criação de projeto na navegação principal do Rumo. O prontuário é o fluxo central da Gastro Oceânica e organiza histórico, acompanhamentos, prescrições, atendimento, antecedentes e tags conforme as regras e evidências em `products/gastro-oceanica/app/docs/features/prontuario.md`. A lista de prontuários usa cards; criação, consulta/edição e ações de domínio acontecem em modais. Reutilize listas, formulários, modais e colaboração de cards do Orbit por composição de plugins. O card é uma projeção vinculada ao prontuário versionado, nunca uma cópia de conteúdo clínico. `gastro-clinic` mantém domínio, schemas, regras, campos sensíveis e autorização; `record-cards` fornece somente colaboração genérica vinculada. Reautorize no backend cada ação por ator, prontuário, grupo/unidade e permissão de escrita efetiva no registro de origem. Os dados e regras de negócio pertencem ao perfil correspondente; ROOT em simulação continua somente leitura. Recursos de domínio independentes podem ser subplugins Gastro; capacidades genéricas permanecem no Core/Orbit. Preserve a navegação e os comportamentos observados; lacunas de evolução, assinatura, prescrição e exportação devem ser validadas individualmente, sem bloquear o módulo inteiro. Não invente decisões clínicas, protocolos, elegibilidade, faturamento ou obrigações legais não especificados. Dados de saúde são sempre sintéticos no desenvolvimento.

## Componentes e impacto técnico nos cards Gastro

No quadro Gastro de desenvolvimento em Workspace, preserve as listas como fluxo de trabalho e ofereça a visão alternativa por componente do sistema. Um card pode aparecer em vários componentes e os não classificados ficam visíveis numa coluna própria. O plugin/layout selecionado no card é configuração de uso; nunca o confunda com alvos impactados por uma alteração. Registre impacto técnico em metadado próprio e versionado, separado de `card_revision`, com Orbit Core e IDs/versões de plugins validados pelo catálogo do Forge. A classificação manual prevalece; a IA só preenche ou atualiza classificações de origem IA, usando o resultado da execução existente sem chamada adicional. As regras Gastro no Workspace devem rastrear IDs, evidências, limites e estado inferido da fonte documental; não inferir comportamento clínico, não copiar dados clínicos e não declarar a importação atualizada sem comparar fonte e quadro persistido.

## Base para novos produtos

Produtos novos usam Core como referência mínima de composição e selecionam somente os plugins e capacidades necessários ao domínio. Forge (`dev`) reconcilia e valida a compatibilidade entre ambientes; Workspace é o único responsável por cadastrar e provisionar novos produtos. Cada produto mantém banco, dados, configuração e serviços próprios, além da identidade de runtime que o gerador atribui. O scaffold atual ainda parte tecnicamente do Workspace (`prod`); essa divergência precisa ser removida antes de declarar que a geração usa Core como fonte.

## Operações administrativas no Workspace

O Workspace reúne as capacidades administrativas que antes estavam no Control: inventário e saúde dos ambientes, monitoramento RAG somente leitura, economia de IA, pipeline Forge → Workspace, provisionamento e rastreios externos. Essas capacidades são nativas do runtime Workspace e usam APIs autenticadas, sem acessar diretamente os bancos dos demais produtos. O Workspace não executa desenvolvimento: toda alteração de código continua no Forge. O catálogo e a compatibilidade de plugins pertencem ao Forge; a Loja do Workspace cria demandas e o Forge executa instalações e remoções físicas após conciliar dependências.

O Control foi descontinuado. Não há produto, runtime, API, banco ou quadro de Control; não deve existir configuração ativa apontando para `products/control` nem uma ponte HTTP Workspace → Control. O monitoramento RAG respeita as capacidades declaradas por cada produto. O provisionamento pode gerar scaffolds e registrar ambientes sem instalar dependências, aplicar migrations ou iniciar processos. A criação de quadros usa a API autenticada do próprio Workspace e exige vínculo ao ambiente e ao Grupo. O plugin `spider-operations` não usa IA; rastreios precisam respeitar allowlist, limites, proveniência e revisão humana antes de converter propostas em demandas.
