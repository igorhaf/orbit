# Goal de produto e arquitetura Orbita

**Status da especificação** · requisitos e critérios de aceite para o próximo ciclo. O Marco 0 registra quais capacidades já têm evidência e quais precisam de implementação ou homologação.

## Goal

Concluir o Workspace como interface diária da Orbita para planejar, desenvolver, revisar, versionar, validar, publicar e operar os produtos e a própria plataforma. Forge executa o desenvolvimento de todos os ambientes e concilia os plugins. Core fornece a base limpa e a segunda etapa de validação. Toda mudança de código tem demanda vinculada, escopo, autorização, contexto rastreável, histórico e verificações. Integração e publicação exigem decisões explícitas.

O usuário deve conseguir conduzir esse ciclo dentro do Orbit sem depender do plugin Codex para Visual Studio Code ou do aplicativo externo como interface de trabalho. O console Codex incorporado ao Workspace permanece obrigatório e de primeira classe. Codex continua uma tecnologia viável para o executor de IA do Forge, atrás de uma interface de executor substituível. O console conversa, reconcilia demandas e altera cartões por APIs autorizadas; não altera diretamente checkouts nem substitui o executor Forge.

### Escopo ativo deste goal

Por decisão do usuário em 2026-12-07, o ciclo atual cobre Forge, Workspace, Rumo e Gastro Oceânica. Adope, Safdoulas e Suindá estão suspensos e preservados integralmente em `backups/paused-products-2026-12-07/`, com dumps locais de seus bancos. Não alterar, executar, migrar, validar compatibilidade, conciliar ou desenvolver plugins/subplugins específicos desses três produtos durante este goal. Preservar pacotes compartilhados, catálogo e histórico existentes; sua remoção não faz parte desta suspensão. Referências e resultados de sete runtimes obtidos antes do recorte são evidência histórica, não aprovação da matriz atual.

## Decisões arquiteturais

1. **Workspace é a superfície unificada.** Reúne demandas de desenvolvimento, console de IA, revisão/versionamento, saúde operacional, inventário, economia de IA, provisionamento, Loja, rastreios externos e operações administrativas autorizadas. Consome APIs autenticadas; não acessa diretamente os bancos ou checkouts de outros produtos.
2. **Forge é o executor exclusivo.** Toda execução de código, inclusive para Workspace, Forge e Core, acontece no Forge sob agente, ator, cartão, revisão, manifesto de contexto, projeto e escopo de escrita autorizados. Forge mantém os pacotes físicos e reconcilia contratos, dependências, permissões, eventos, schemas e versões.
3. **Core é uma base limpa e um gate, não um produto/runtime.** Após Forge reconciliar o conjunto completo, Core valida a base sem plugins de domínio e a compatibilidade do conjunto contra `@orbit/core-source`. Falha em Forge bloqueia Core; falha em Core bloqueia aprovação.
4. **Codex é a primeira opção de executor a homologar.** Um contrato do Forge separa o executor, os modelos que ele suporta e o provedor do modelo para permitir evolução independente da interface, da fila e das permissões. A adoção de um segundo executor depende de benefício demonstrado.
5. **MCP é uma integração opcional de ferramentas.** Só deve ser habilitado por capability, servidor, ferramenta e permissões explícitos. Não é sinônimo da arquitetura de plugins, não é requisito para o console alterar cartões e o Orbit Context Bridge atual não deve ser anunciado como MCP homologado.
6. **Monorepo e operação nativa permanecem canônicos.** O repositório e a branch canônica `main` são comuns a todos os ambientes. Checkouts isolados pertencem ao mesmo repositório. A operação é nativa, com processos, bancos, configuração, índices e dados isolados por runtime e produto.
7. **O goal é persistente até a conclusão verificável.** Corrigir erros reproduzíveis no escopo, regressões encontradas e falhas em verificações obrigatórias. Repetir os checks afetados. Se um bloqueio externo impedir uma etapa, registrar o problema e seguir nas frentes independentes. A etapa continua pendente até ser verificada.
8. **Legado sem função deve ser removido como parte do goal.** Inventariar código, arquivos, diretórios, configuração, documentação, migrations, rotas, assets e artefatos obsoletos. Remover os que não têm consumidores, dados, compatibilidade ou função operacional vigente; consolidar duplicações quando seguro. Não preservar lixo apenas por antiguidade, nem apagar por suposição: confirmar referências, imports, rotas, contratos, dados e histórico; distinguir artefatos gerados/ignorados, snapshots históricos necessários e cópias realmente mortas. Registrar remoções relevantes e validar que nenhuma capacidade ativa ou dado necessário foi perdido.

## Cartão com Gestão e Desenvolvimento

Todo cartão é uma entidade única com as abas Gestão e Desenvolvimento, mesmo vazias. Identidade, título, relações e histórico geral pertencem ao cartão; conteúdo, filtros, permissões e revisões das abas são independentes. A classificação exclusiva por tipo deixa de determinar o conteúdo ou a elegibilidade.

Gestão contém apenas informações de negócio e domínio. Schemas, campos sensíveis e autorização pertencem ao plugin responsável; a aba nunca inicia execução de código. Desenvolvimento contém objetivo técnico, critérios, ambiente, componentes, dependências, contexto, `write_scope`, execuções, checks, diffs e versionamento técnico. Somente Desenvolvimento pode solicitar despacho explícito ao Forge. O backend falha fechado e valida facet técnica presente e atual, critérios mínimos, revisão, ator, ambiente e `write_scope`; facet vazia ou incompleta não executa. Workspace registra e conversa; Forge é o executor exclusivo.

Alterações de Gestão não iniciam autorun ou filas de código nem incrementam a revisão técnica. Alterações técnicas versionam a facet e somente enfileiram quando autorizadas. Contexto e RAG são selecionados por finalidade: execução técnica não recebe conteúdo de negócio sensível por padrão; relações exigem ACL e seleção explícita. O versionamento existente `cards.card_revision` e seu histórico permanecem preservados, sem presumir que já implementem as revisões independentes futuras.

A conciliação entre abas é bidirecional. Dados de Gestão geram um prompt técnico funcional que pré-preenche automaticamente, como rascunho versionado em Desenvolvimento, orientação funcional, objetivo, comportamento, critérios, componentes e dependências sugeridos e ambiente somente quando explicitamente informado. A descrição técnica explica o que o usuário ou produto precisa fazer e o resultado esperado, além dos detalhes técnicos. Edições em Desenvolvimento reconciliam em Gestão o status de entrega, o resumo funcional realizado e os impactos sobre escopo, sem silenciar mudanças em objetivos ou decisões de negócio. Cada aba mantém origem e proveniência, revisão ou hash da fonte, chave de requisição idempotente e trilha de conciliação para impedir loops. Divergências em decisões ou escopo geram conflito versionado e revisão explícita, sem sobrescrever silenciosamente campos manuais. Gerar, preencher ou consolidar dados não executa código; o despacho ao Forge continua ação explícita em Desenvolvimento.

A auditoria direta de banco encontrou 471 cartões em todos os ambientes persistidos. No escopo ativo (Core, Gastro, Workspace, Bancada e Rumo), 360 cartões agora têm facetas de Gestão e Desenvolvimento, cada uma com revisão e origem. O preenchimento usa somente título e descrição legados para objetivos e orientação/resumo funcional; não inventa critérios ou resultados e não torna um cartão elegível para execução. Os dados legados de Inbox e Coleções e os produtos suspensos foram preservados; a interface de Coleções foi retirada sem apagar registros existentes. A interface deixa de exigir uma escolha exclusiva de tipo ao criar demanda; layouts de plugins continuam sendo capacidades opcionais.

A migração compatível cria ambas as abas e mapeia `software-development` legado para Desenvolvimento e `business-management` para Gestão. Preserva IDs, descrição original, relações, `card_revision`, histórico e eventos, sem inventar ou descartar texto. Conteúdo misto pode permanecer em ambas com proveniência e revisão explícitas; conteúdo incerto permanece preservado em área de revisão, sem bloquear o cartão de negócio ou habilitar execução técnica. O histórico semântico anterior é evidência, não contrato futuro.

Esta decisão vale também para o Workspace: não apresentar Gestão e Desenvolvimento como tipos mutuamente exclusivos nem exigir classificação para um cartão cumprir ambos os papéis. A informação de impacto técnico por componente continua sendo metadado próprio, não um estado de classificação do cartão. A proteção da Gastro Oceânica incide sobre regras de negócio, campos, autorizações, dados sintéticos e fluxos de domínio; não congela a implementação. Código pode ser refatorado e conciliado com Forge/Core se a semântica e os dados de domínio forem preservados e nenhuma mudança de regra de negócio for introduzida neste goal.

## Composição inicial do Rumo e criação global

Rumo começa com a menor composição viável de plugins base reutilizáveis. Capacidades próprias de organização entram em subplugins de domínio, com dependências explícitas e sem duplicar serviços do Core. Integrações e plugins já usados não podem ser removidos até que sua substituição e compatibilidade estejam demonstradas.

Nos quatro runtimes ativos, a ação global de criação usa um botão flutuante circular com sinal de mais. Ao hover, foco ou ativação, o ícone gira e abre para cima um menu com as ações que o usuário está autorizado a criar naquela superfície. Os destinos e fluxos atuais de cada produto permanecem ligados às mesmas permissões e regras de negócio; no Gastro, os atalhos de pacientes, prontuários, históricos, bloqueios e agendamentos continuam disponíveis conforme as autorizações específicas.

## Console de IA do Workspace

O console conversacional em aba lateral permanece como superfície de trabalho de primeira classe. Seu propósito inclui entender e reconciliar contexto e demandas, e não apenas produzir código.

### Paridade com o plugin Codex para Visual Studio Code

O console deve oferecer paridade funcional com a versão de referência do plugin Codex para Visual Studio Code, com a interface própria da Orbita. A matriz de paridade registra capacidade, interface, API ou execução e verificação. O inventário inicial deve cobrir, entre outras opções documentadas e observadas na versão de referência:

- iniciar conversa, continuar sessão, compactar contexto e ramificar conversa;
- planejar antes de alterar e revisar mudanças;
- escolher modelo e esforço/profundidade de raciocínio entre opções realmente disponíveis;
- permissões, aprovações e perguntas pendentes do agente, respeitando a política do Forge;
- consultar e usar skills autorizadas pelo projeto;
- consultar servidores/ferramentas MCP conectados quando habilitados para aquela execução;
- consultar estado da execução, projeto e contexto;
- acompanhar mensagens, chamadas de ferramenta, saídas, alterações e diffs em tempo real;
- anexar/remover imagens quando suportado pela sessão e pelo executor;
- adicionar arquivos, trechos e conversas ao contexto, com equivalentes baseados nos recursos autorizados do projeto e do Forge;
- inspecionar mudanças por arquivo e solicitar ajustes, descarte ou reversão pelo mecanismo correspondente ao estado do artefato;
- aceitar, responder, rejeitar ou cancelar interações pendentes conforme a capacidade suportada;
- apresentar erros, retomada e estado de sessão sem perder o histórico.

Para esta execução, a referência fixa é `OpenAI.chatgpt` `26.51201.41126`, versão lida do Visual Studio Marketplace em 2026-12-07. A matriz versionada em [docs/project/CODEX-VSCODE-PARITY.md](docs/project/CODEX-VSCODE-PARITY.md) compara a implementação atual de interface e backend, identifica autoridade e evidência funcional e separa capacidade executável de declaração. A paridade ainda não foi atingida: diferenças e limites ficam explícitos até sua implementação ou decisão de produto. [Documentação oficial da extensão Codex](https://learn.chatgpt.com/docs/codex/ide)

O seletor inicial mostra ambiente e quadro vinculados. A seleção limita o escopo permitido da conversa e das alterações. Uma sessão pode analisar dependências relacionadas que o ator esteja autorizado a consultar. Gravar uma demanda em outro quadro exige autorização e alvo explícitos. Planejamento, revisão e consulta de histórico conservam suas próprias semânticas de leitura. As opções de modelo, acesso, ferramentas e execução respeitam as capacidades do executor e a política do Forge.

### Modos de envio: reconciliar e executar

O compositor inclui um checkbox explícito, desmarcado por padrão, com rótulo que descreva a consequência: **“Executar no Forge após atualizar os cartões”**. Os modos são:

- **Desmarcado — somente reconciliar:** a IA altera/cria/arquiva/reconcilia os cartões pertinentes à solicitação, registra revisões e mostra os balões de resultado. Nenhum código é executado.
- **Marcado — reconciliar e executar:** primeiro realiza e persiste a reconciliação dos cartões; em seguida encaminha ao Forge a demanda de desenvolvimento solicitada e atualizada, usando a revisão resultante, contexto autorizado e `write_scope` validado. O resultado é uma execução normal, visível na fila e revisável; o checkbox não aprova diff, commit, integração ou deploy.

Enviar com a opção marcada autoriza executar a demanda técnica principal dentro das permissões vigentes. Se o alvo e o escopo estiverem claros, essa ação basta para iniciar o fluxo. Se o pedido admitir alvos distintos ou exigir aprovações próprias da operação, o console apresenta a pendência. O despacho exige reconciliação persistida, facet técnica ativa e completa, projeto válido, critérios mínimos, contexto suficiente e revisão atual. O vínculo entre envio, resultado da reconciliação e run deve sobreviver a retries. Uma repetição retorna o mesmo resultado ou a mesma execução.

Uma solicitação pode alterar vários cartões. O checkbox autoriza uma única demanda principal. Em caso de falha parcial, conflito ou cobertura incompleta que afete o pedido, mostrar o que foi aplicado e o que falta resolver antes do despacho. Se os cartões forem salvos e o Forge estiver indisponível, o console mantém os balões e oferece nova tentativa para a revisão ainda válida. Uma falha do run preserva as revisões já registradas como intenção da demanda.

### Apresentação da execução direta no console

Os dois modos de envio têm saídas distintas depois da reconciliação:

- **Somente reconciliar:** mostrar os balões dos cartões afetados e encerrar com o resumo da reconciliação. Não abrir nem simular um console de execução.
- **Reconciliar e executar:** mostrar primeiro os mesmos balões completos (links, ação, resumo/trechos, revisão e motivo) usados no modo somente reconciliação. Depois, no mesmo console lateral e logo abaixo desses balões, abrir a saída ao vivo da execução correspondente no Forge, equivalente ao acompanhamento de turn/run do plugin Codex para Visual Studio Code.

A saída ao vivo deve refletir eventos efetivamente recebidos do Forge e preservar sua ordem: início e estado do run; mensagens do agente em streaming; chamadas de ferramentas e respectivos argumentos/estado/resultado conforme política de visibilidade; pedidos de aprovação ou informação que aguardem o usuário; progresso e saída dos comandos; arquivos/diffs produzidos; verificações; erros, cancelamento e conclusão. Usar apresentação estruturada e legível, com itens recolhíveis para detalhes extensos e destaque de estado. Não fabricar atividade, não substituir a sequência por um resumo periódico e não apresentar logs do host como se fossem mensagens do agente. Segredos, credenciais e conteúdo que a política de autorização proíba devem ser redigidos antes da transmissão.

O stream precisa ser associado ao `run_id`, cartão e revisão executada; suportar reconexão/replay a partir de cursor ou sequência sem duplicar nem perder eventos; manter a execução consultável se o usuário fechar e reabrir o painel; e distinguir sessão conectada, reconectando, desconectada, aguardando usuário, falha e término. Ao reconectar, recuperar eventos persistidos do Forge e retomar o stream; se houver lacuna não recuperável, indicar claramente o intervalo perdido e buscar o estado final, sem inventar detalhes. A execução continua no Forge independentemente da visibilidade do painel. O console deve oferecer as mesmas interações ao vivo que o executor suporta — responder/aceitar/rejeitar aprovações e perguntas, cancelar e abrir diffs — sem conceder ações além da permissão do ator. Diffs completos abrem no modal de inspeção definido nesta especificação.

### Reconciliação de demandas impactadas por qualquer execução

Toda execução de código, iniciada no cartão, pelo console ou pela fila, termina com um resultado explícito de análise de impacto. Antes do despacho pelo console, os balões descrevem a reconciliação da intenção solicitada. Depois das verificações da execução, o Workspace usa a evidência do Forge para reconciliar as demais demandas realmente afetadas. Os novos balões aparecem após os eventos da execução e ficam disponíveis no histórico, inclusive para runs iniciados fora do console.

Cruzar o diff e os contratos afetados com relações entre cartões, componentes do catálogo, classificação manual e recuperação textual autorizada. Expandir o escopo da análise quando novas relações forem encontradas e o ator puder consultá-las. Registrar as fontes consideradas, limites, candidatos revisados e omissões. Busca truncada, fonte necessária indisponível, permissão insuficiente ou impacto ambíguo mantêm o resultado como pendente. A classificação manual prevalece sobre sugestões da IA. A cobertura declarada se limita ao escopo verificado.

- **Alteração persistida.** Atualizar pela API autorizada com `expected_card_revision`. O Core gera a revisão de conteúdo quando o snapshot da demanda muda. Metadados de impacto, relações, etiquetas e arquivamento seguem seus contratos próprios. Preservar as revisões, evidências e resultados anteriores, inclusive quando uma tentativa precisar ser refeita.
- **Intenção e estado do código.** Uma revisão pode registrar a mudança desejada e sua dependência de um resultado do Forge ainda em revisão. Uma execução falha, cancelada ou rejeitada pode produzir evidência e propostas pendentes. Somente a integração ou publicação confirmada atualiza o respectivo estado do código. Se o artefato revisado mudar ou for rejeitado, reavaliar as propostas e dependências ligadas a ele. Cartões dependentes aguardam a base de código requerida.
- **Próxima revisão.** Cada cartão técnico alterado apresenta sua última revisão como pendente de execução ou bloqueada com motivo. Resultados de revisões antigas ficam obsoletos em relação à revisão atual, com seu resultado técnico original preservado. Cartões de negócio seguem o fluxo do domínio. Cartões arquivados ficam disponíveis para consulta e bloqueados para execução até reativação autorizada.
- **Balões no console.** Cada demanda alterada tem um balão com link, ação, trecho antes/depois ou resumo, revisão anterior e atual quando houver, motivo e estado. Usar o plugin `labels` para indicar alterado em azul, arquivado em vermelho e mantido em verde nas reconciliações solicitadas. Exibir criação, reativação e pendências com seus próprios rótulos textuais. Mudança sem revisão de conteúdo exibe a ação e mantém a versão real.
- **Histórico recuperável.** Persistir resultados, balões e eventos com vínculo à solicitação ou ao run de origem. A aba lateral recupera os itens após reabrir, sem duplicação. Revalidar o acesso aos cartões e ao conteúdo dos balões em cada leitura.

O estado técnico do run, a atualidade da revisão, a reconciliação e a situação da integração ou publicação são independentes. O histórico pode mostrar execução técnica concluída com reconciliação pendente. O ciclo de entrega permanece aberto enquanto houver pendências obrigatórias.

### Acesso ao conteúdo do console

A conversa e a sessão ao vivo do run ficam disponíveis aos atores autorizados naquele projeto e cartão. O feed geral e as métricas de operação contêm apenas metadados permitidos. Filtrar segredos e conteúdo fora da autorização antes de persistir ou transmitir eventos. Revalidar acesso ao recuperar histórico, retomar a transmissão ou responder a uma interação pendente.

## Versionamento e proveniência na interface

A interface fornece uma visão coerente de demanda e código sem declarar que são o mesmo versionamento:

- **Revisões do cartão:** histórico monotônico do conteúdo coberto pelo contrato `cards.card_revision`; comparação de revisões, autor/origem, data, diff textual e relação com execuções. Não inventar revisão histórica para dados legados.
- **Execuções:** estado técnico separado da atualidade do resultado (`pending/current/stale/unversioned`), com revisão de entrada, manifesto imutável, logs/evidências e artefatos.
- **Git e revisão de código.** Navegar pelo histórico de commits e referências, comparar a base com o artefato do run ou um commit, ver arquivos alterados e verificações, e voltar ao cartão e à revisão de origem. Oferecer no Workspace ações autorizadas para revisar, integrar na `main` e preparar uma versão. Forge executa as operações Git e registra o artefato revisado, os commits efetivos e as evidências correspondentes. Ações incidem sobre a versão selecionada. Mudança da base ou do artefato exige revalidar checks e aprovação antes de integrar.
- **Publicação e recuperação.** Escolher separadamente o alvo e a versão integrada, acompanhar etapas e logs e identificar a última versão saudável. A interface permite operar a publicação e a recuperação pelos mecanismos autorizados do host. Uma versão é apresentada como publicada após evidência do alvo. Retorno operacional à versão anterior e reversão de código em Git são ações distintas.
- **Comparação e inspeção:** abrir uma revisão ou execução a partir do cartão, comparar resultados e identificar o que mudou desde a base. Uma revisão do cartão não é fingerprint de todos os campos, anexos, comentários ou contexto.
- **Diff em modal:** qualquer diff de código ou de conteúdo/versionamento do cartão deve abrir em um modal de inspeção dedicado, acessível e responsivo, com contexto de origem e destino, navegação por arquivos/trechos quando aplicável e ações seguras para fechar e retornar ao cartão. A lista/resumo pode permanecer inline, mas o diff completo não deve ser despejado na página nem exigir navegação para uma tela desconectada do cartão. O modal deve preservar scroll/estado do cartão e comunicar loading, vazio e erro; em telas pequenas pode ocupar a tela inteira mantendo comportamento de modal.

## Ciclo de autodesenvolvimento

Todos os cartões de desenvolvimento elegíveis usam um fluxo rastreável comum:

`demanda elegível → autorização da revisão atual → fila → execução no Forge → verificações Forge e Core → análise de impacto e reconciliação → revisão humana e integração → publicação autorizada quando aplicável`.

- O Workspace encaminha; não executa código localmente.
- O Workspace registra transacionalmente o run com a revisão do mesmo snapshot usado na preparação. Contexto, autorização, configuração e base de código têm evidências próprias. Forge revalida a autorização e a revisão com o Workspace antes de iniciar e dentro da coordenação física, e verifica a base e o escopo no próprio host. Se a revisão mudar antes do início, o run deixa de ser elegível e a nova revisão requer preparação própria. Se mudar durante a execução, preservar o resultado como evidência histórica e bloquear sua promoção automática como resultado atual.
- Harness, guardrails e permissões são aplicados no host/Forge e no Core, não somente na UI ou nas instruções do agente.
- Worktrees isoladas são opt-in do host e não permitem fallback para checkout original, integração automática ou descarte sem autorização. A coordenação física existente do Core continua obrigatória nos caminhos abrangidos.
- Checks obrigatórios e revisão funcional são gates. Evidência parcial nunca é apresentada como validação final.
- Agentes múltiplos são opcionais por cartão/política e só usados quando a estimativa honesta de ganho superar custo de coordenação; conservar um integrador único e respeitar `context.write_scope`.
- Falha, cancelamento ou perda de ownership preserva outputs/evidências e interrompe operações ambíguas com estado recuperável.

### Fila e autorun

O autorun assistivo existente é opt-in e usa `card_ai_runs` conforme seu contrato; alterações de Gestão não disparam autorun nem filas de código. Execução de código usa `card_runs`, roda no Forge e exige ação explícita na aba Desenvolvimento ou envio autorizado no console. Alterações técnicas versionam a facet e só enfileiram quando autorizadas. Revisão humana, integração e publicação continuam ações próprias.

Os dois modos do console preservam o significado do checkbox inclusive quando houver automações existentes. No modo somente reconciliar, as alterações de cartão ficam disponíveis como novas revisões pendentes, sem gerar execução de código por efeito indireto do autorun. Em execução direta, somente o alvo principal é despachado. Revisões secundárias originadas por uma execução, migração ficam na fila lógica para decisão posterior, sem disparo em cascata. Movimentações, etiquetas e mudanças operacionais conservam o comportamento previsto para seus contratos.

A fila mostra projeto, posição lógica, revisão, dependências e distinção entre demanda pendente, run efetivamente enfileirado e bloqueio. Retentativas da mesma ação recuperam a mesma execução. Revisões diferentes recebem seus próprios vínculos e contexto. A ordem visual da fila respeita dependências, hierarquia, listas e posições. A coordenação física do Core controla a escrita no checkout.

## IA, contexto, RAG, economia e roteamento

- Codex, modelos e provedores ficam atrás de um adapter comum do Forge, com capacidades explícitas para streaming, ferramentas, cancelamento, limites, uso reportado e erros. Seleção por tarefa pode considerar complexidade, qualidade observada, custo, latência, disponibilidade e limites configurados.
- RAG/Context Engineering são usados quando a ação depende de conhecimento do projeto. Contexto é específico por ação, ACL, runtime, Grupo, ator e revisão; inclui proveniência, validade, omissões, orçamento e hashes. Recuperação não é instrução privilegiada nem fonte de verdade acima de estado vigente/autoritativo.
- A reconciliação contextual usa primeiro fontes estruturadas e recuperação lexical autorizada, relações próximas e versões atuais. Revisão adicional por IA pode ser seletiva para ambiguidades de alto impacto; baixa confiança ou fontes conflitantes resultam em pergunta/proposta pendente, não em mutação silenciosa.
- Cache é determinístico e identificado por produto/runtime, escopo de ACL, ator quando necessário, feature, fontes/revisões, política, modelo e configuração. Reautorizar e revalidar antes de hit; invalidar por alterações relevantes. Cache semântico de respostas personalizadas requer avaliação e não cruza produtos, atores, Grupos ou dados sensíveis.
- Separar métricas reportadas pelo provider, tokens de embedding, estimativas locais, hits/misses, latência, qualidade/cobertura e taxa de conclusão. Bytes não são tokens faturados. Estimativa deve ser rotulada; não reintroduzir polling de quotas Codex ou barra global removida.
- Avaliar economia contra baseline e conjunto de tarefas versionado; aceitar somente se consumo observado cair sem degradar precisão, cobertura, segurança, citações e conclusão.
- IA assistiva de produtos tem contexto e adapters próprios por feature, distinto de `card_runs`. Não anexar RAG, histórico ou documentos por padrão; respostas geradas são rascunho até confirmação, não inventam fatos e preservam ACL.
- Ativar capacidades somente em produtos autorizados pelo catálogo e pelas políticas atuais do projeto. Produtos sem IA não inicializam endpoints, workers, índices, embeddings ou caches de IA.
- Manter a matriz de autorização de produto coerente com o contrato vigente. Suindá e Rumo podem oferecer IA assistiva. Safdoulas e Gastro Oceânica não registram nem expõem capacidades de IA no produto; os dados de desenvolvimento Gastro são somente demonstrações sintéticas, e o desenvolvimento de código por IA permanece desabilitado. Para os demais, a capacidade depende de declaração explícita e validação de permissões. Preservar agentes próprios do Workspace e Forge no desenvolvimento. A troca de provedor ou modelo respeita escopo, ferramentas, orçamento e histórico de autorização do run.

## Interface e usabilidade

A revisão de experiência cobre o ciclo real nos fluxos Workspace e Forge, com estados coerentes e responsivos. A interface deve reduzir ambiguidade entre demanda, negócio, execução, versão e publicação. Para cada fluxo crítico, cobrir carregamento, vazio, erro recuperável, conflito, permissão negada, execução ativa, cancelamento, stale e conclusão.

Superfícies necessárias:

- criação e edição por projeto com abas Gestão e Desenvolvimento independentes, incluindo template técnico para objetivo, critérios, componentes, dependências e evidências;
- quadro que preserve organização de negócio, hierarquia e ordem de execução sem misturar listas de operação com fila técnica;
- console lateral persistente, atualização em tempo real, links para cartões, propostas e conflitos;
- detalhe do cartão com abas/áreas para contexto, histórico, execuções, alterações, checks e relações, sem esconder ações principais;
- fila técnica com ordenação lógica, estado, bloqueio, revisão executada e ação disponível;
- revisão de código com diff acessível, checks e vínculo com cartão/commit;
- operação e promoção separadas da execução e protegidas contra acionamento acidental;
- navegação e feedback consistentes entre ambientes, preservando a identidade e as necessidades de cada produto.

**Inspeção de diffs.** A partir do cartão, da execução, de um balão ou do histórico, abrir o diff completo em modal. Mostrar a base, o resultado, os arquivos e trechos e o estado de validação. Exibir o commit quando existir. Diferenciar código, conteúdo do cartão e configuração. O modal suporta teclado, restaura o foco ao fechar e adapta a leitura a telas pequenas.

## Reconciliação dos cartões existentes

A migração futura abrange todo o acervo atual dos quadros e projetos no escopo ativo, inclusive cartões arquivados, títulos e descrições, campos customizados, checklist, comentários, anexos, etiquetas, responsáveis, links e contextos, relações e hierarquia, agendamento, metadados de execução, revisões e evidências. Cria ambas as abas sem perda, preservando IDs e proveniência e classificando e mapeando o conteúdo conforme este contrato. Adope, Safdoulas e Suindá permanecem intocados, fora do escopo ativo.

A migração do acervo precede qualquer afirmação de que “todos os cartões” seguem a arquitetura nova. Deve ser planejada, revisável, idempotente e auditável:

1. Inventariar quadros, projetos/ambientes, cartões, hierarquia, estados, campos, comentários, revisões, anexos, referências e automações.
2. Validar o vínculo explícito `boards.project_environment_id` em cada quadro e preservar os painéis internos previstos pelo contrato, os quadros de Core e Workspace e todos os quadros existentes de Gastro Oceânica. Vários quadros no mesmo ambiente são válidos; corrigir somente vínculos inválidos, preservando cartões, links e histórico. Novos quadros são criados conforme demanda de desenvolvimento.
3. Criar ambas as abas e mapear os tipos legados conforme o contrato acima, preservando texto e proveniência. Conteúdo misto pode permanecer em ambas; conteúdo incerto fica em área de revisão, sem bloquear Gestão nem habilitar execução técnica.
4. Para cartões de desenvolvimento, propor campos ausentes, critérios de aceite e impactos arquiteturais a partir de evidência existente. Não inventar regra de negócio nem registrar como fato informação inferida.
5. Produzir dry-run e relatório de alterações com contagens, amostras, ambiguidades, riscos e estratégia de rollback antes da escrita.
6. Migrar em lotes idempotentes, mantendo IDs, relações e conteúdo histórico. Mudanças de conteúdo usam APIs e revisões autorizadas. Arquivar cartões obsoletos pelo fluxo do Core. O processo de migração preserva as execuções antigas e impede criação de runs de código por efeito colateral.
7. Validar por quadro/projeto: vínculo explícito de cada quadro, abas, permissões, revisões, relações, fila e links; múltiplos quadros por ambiente são permitidos e cada cartão permanece ligado ao seu próprio quadro.

## Operações de plataforma e compromissos anteriores

O inventário inicial cruza os requisitos anteriores com as superfícies reais do Workspace. O aceite operacional cobre as capacidades abaixo.

- **Ambientes e arquitetura ao vivo.** Consolidar inventário, atualização manual, serviços e ações permitidas de iniciar, parar e reiniciar. O diagrama agrupa componentes por ambiente. Verde indica disponibilidade observada, vermelho indica indisponibilidade observada e branco indica estado sem evidência atual. Exibir componentes de IA apenas onde há dependência declarada e sinalizar no ambiente, em azul, quando IA está desabilitada. Diagnósticos distinguem disponibilidade de frontend e API, status de publicação e momento da última observação.
- **Provisionamento.** Somente o Workspace cadastra ambientes e seus vínculos com projetos. Usar a base limpa do Core quando sua geração for comprovada. Cadastro, preparação de dependências, migrações e ativação são passos operacionais distintos. Preservar namespace, configuração e banco isolados, além da simulação ROOT e das permissões do produto.
- **Loja.** Workspace abre demandas de instalação e remoção, vinculadas ao projeto. Forge resolve dependências, copia ou remove arquivos físicos e trata configuração e recursos dos plugins conforme seus contratos. Dependências ativas bloqueiam remoção. Exibir o resultado da instalação após confirmação do Forge e validação Forge → Core.
- **Publicação.** A área própria do pipeline mostra alvo, versão atual e candidata, etapas, falhas e logs ao vivo. Forge prepara os artefatos e o supervisor autorizado efetua a ativação. Uma falha de validação bloqueia a troca de versão. Exercitar publicação do Workspace e do Forge e recuperação por mecanismo que continue acessível durante sua indisponibilidade.
- **Wiki e exportação.** Disponibilizar documentação Markdown indexada no Workspace e vinculada ao quadro quando aplicável. Core e Forge usam fontes geradas, sem wiki manual por quadro. Exportar o ambiente em `.tar.gz` com código, plugins físicos, dependências transitivas e referências de configuração e schema necessárias, observando o contrato vigente de exportação sem credenciais ou dados.
- **Rastreios externos.** Usar fontes públicas autorizadas e revisão humana das evidências antes de gerar demandas vinculadas ao ambiente. Manter o plugin operacional de rastreio independente de IA.
- **Composição dos produtos.** Manter Control descontinuado. Preservar integrações de produtividade no Rumo e as de engenharia no Forge, quando aplicáveis. A autoria e a autorização dos dados de negócio permanecem nos plugins dos produtos.

## Lacunas e inconsistências a resolver antes do aceite

O estado real deve ser reavaliado no início do trabalho; documentação antiga e implementações podem divergir. No mínimo, verificar e fechar:

1. **Scaffold do Core:** o gerador ainda é documentado como baseado tecnicamente no Workspace (`prod`), não numa base Core extraída. Não afirmar que novos produtos derivam de Core até corrigir e validar esse fluxo.
2. **Executor isolado e promoção:** comprovar, em execução real controlada, o gateway Workspace→Forge, ownership/isolamento, cancelamento, checks, revisão e promoção. A existência de endpoint ou teste unitário não prova operação end-to-end; zero-downtime e rollback automático não são presumidos.
3. **Segurança do executor:** revisar a divergência documental sobre Codex CLI com acesso amplo do usuário host e as fronteiras efetivas de sandbox, filesystem, subprocessos, rede e rollback.
4. **Abas do cartão:** definir schema/API/UI, ACL e revisões independentes, migração compatível e isolamento de filas e contexto, preservando histórico e conteúdo misto.
5. **Versionamento visual:** verificar cobertura de revisão de cartão, diff de código, commit, checks e promoção; distinguir cobertura real de metadados meramente apresentados.
6. **Console Codex:** verificar reconciliação múltipla, revisão otimista, links/balões, estado em tempo real, conflitos, arquivamento reutilizável e que conversa não dispara código sem autorização.
7. **Cobertura da IA assistiva:** consolidar adapter de contexto, autorização, orçamento, proveniência, métricas de uso do provider e avaliação por feature; documentação atual identifica cobertura incompleta.
8. **RAG por produto:** reconciliar documentação contraditória de capacidades por produto usando catálogo e código atuais; não habilitar IA por suposição.
9. **Migrador do acervo:** implementar inventário, mapeamento, dry-run, lotes e validação sem alterar silenciosamente cartões ou quadros.
10. **Usabilidade transversal:** testar fluxos de ponta a ponta e estados de falha, e não somente presença visual de páginas.
11. **Métricas reais:** separar projeções de medições; estabelecer baseline reproduzível de custo, latência e qualidade antes de alegar ganhos.

## Plano de marcos e critérios de aceite

### Marco 0 — Inventário e referência

- Cruzar código, schemas, catálogos, documentação, requisitos anteriores e interfaces. Registrar estado por capacidade e produto, com fonte, evidência, marco responsável e critério de validação.
- Fixar a versão do Codex para VS Code a comparar. Identificar candidatos a remoção e as referências, dados e mecanismos de recuperação que precisam ser verificados.
- Registrar divergências entre documentação e implementação. O gateway é ponto de partida documentado. Despacho autenticado, execução real, checkout isolado remoto e recuperação operacional têm evidências próprias. [Contrato do gateway Workspace e Forge](docs/architecture/WORKSPACE-FORGE-GATEWAY.md)

### Marco 1 — Cartões, permissões e revisão

- Definir abas Gestão e Desenvolvimento, edição, filtros, autorização e revisões independentes. Validar projeto, quadro, componentes afetados e distinção entre revisão de conteúdo, metadados, manifesto e Git. [Contrato de versionamento de cartões](docs/implementacao-arquitetural/02-VERSIONAMENTO-CARDS.md)
- Demonstrar conciliação bidirecional com rascunho automático versionado, proveniência, idempotência, prevenção de loops e conflitos de decisões ou escopo sem sobrescrita manual; comprovar que gerar ou consolidar não executa código.
- Demonstrar backend fail-closed para facet técnica vazia, incompleta ou desatualizada, ACL separada, vínculo por projeto e conflitos de edição que preservem versões e histórico. Testar que edições de Gestão não alteram revisão técnica nem disparam filas de código, e que contexto sensível não é entregue sem ACL e seleção explícita.

### Marco 2 — Execução Forge, fila e revisão de código

- Validar o fluxo real Workspace → Forge → Core com agente, checkout e escopo autorizados. Demonstrar cancelamento, falha, retomada aplicável e perda de autorização. A infraestrutura de execução precisa estar funcional para o aceite do Marco 3.
- Demonstrar fila técnica separada da assistiva, tentativa repetida sem run duplicado, revisão alterada antes e durante a execução, checks sobre o artefato correto, aprovação e integração rastreável.
- Abrir os diffs em modal a partir do cartão, do run e do histórico. Confirmar comparação, vínculos, acesso ao conteúdo e ação apropriada quando a base muda.

### Marco 3 — Console e reconciliação contextual

- Demonstrar os dois modos em cartões híbridos com o mesmo pedido e a mesma estrutura de balões. Desmarcar o checkbox mantém zero execuções de código decorrentes do envio, inclusive com automações existentes. Marcar despacha apenas o cartão principal após persistir a reconciliação e validar a revisão.
- No modo direto, mostrar os primeiros balões seguidos dos eventos reais do Forge no mesmo console. Exercitar fechamento e reabertura, reconexão, ordenação, replay sem duplicação, lacuna, aprovação ou pergunta pendente, cancelamento e falha. Comprovar paridade pela matriz da versão de referência.
- Executar uma demanda a partir do cartão e outra pelo console. Validar o impacto nas demais demandas, os novos balões, o vínculo com revisões e a ausência de disparo em cascata. Demonstrar atualização pendente ou bloqueada quando há conflito, busca truncada, fonte necessária indisponível ou dependência de código ainda em revisão.

### Marco 4 — Migração do acervo

- Produzir prévia por quadro com contagens, ambiguidades e recuperação. Validar um lote piloto antes de expandir para o acervo completo.
- Comprovar a preservação de todo o acervo ativo enumerado acima, inclusive cartões arquivados, campos customizados, checklist, comentários, anexos, etiquetas, responsáveis, agendamento, metadados de execução e evidências, além de IDs, vínculos, histórico e registros de domínio, além do comportamento da fila durante e após a migração. Preservar descrição original, `card_revision` e eventos; criar ambas as abas, mapear tipos legados e registrar proveniência de conteúdo misto. Conteúdo incerto permanece em revisão sem bloquear Gestão ou habilitar execução técnica.

### Marco 5 — Contexto, IA assistiva e custo

- Validar o contrato de execução com Codex, as fronteiras de IA por produto e o contexto assistivo por capacidade. Homologar alternativas de executor, modelo ou MCP quando necessárias para um caso já definido.
- Publicar um baseline comparável para tokens, custo, latência, qualidade e conclusão. Separar estimativas e métricas desconhecidas do consumo observado. Exigir evidência de qualidade preservada para ganhos anunciados.

### Marco 6 — Operação, manutenção e autocorreção

- Demonstrar os fluxos da seção de operações com dados e estados reais. Incluir cadastro a partir da base Core comprovada, loja com instalação física, inventário, diagrama, serviços, pipeline, wiki, exportação e rastreio.
- Concluir pela própria interface uma mudança pequena do Workspace e outra do Forge, da demanda à publicação controlada e à recuperação exercitada. Demonstrar o comportamento do pipeline quando o serviço alvo fica indisponível. Medir e registrar a interrupção observada antes de assumir qualquer garantia de disponibilidade.
- Executar a limpeza legada ao longo dos marcos. Validar no fechamento que dependências, caminhos e rotas ativas continuam funcionais e que migrations aplicadas, dados, histórico e evidências necessários foram preservados.
- Sincronizar as regras adotadas nos canais canônicos conforme `AGENTS.md`, incluindo `docs/product-experience.md`, skills aplicáveis e os contratos `orbitArchitecturePrompt`. Registrar as alterações comuns nas fontes compartilhadas e suas projeções aplicáveis.

## Não objetivos e limites

- Não remover o console lateral Codex durante a refatoração.
- Não tornar Codex obrigatório como fornecedor único nem substituí-lo antes de comparação e homologação.
- Não executar código no Workspace e não misturar conversa/reconciliação de cartões com execução física.
- Não converter toda solicitação de negócio em código nem todo cartão em tarefa de agente.
- Migrações e limpezas não devem aguardar aprovação humana nem ficar bloqueadas por gates preventivos. Automatizar a execução e a correção; preservar dados e histórico quando isso for compatível com o resultado esperado.
- Não usar RAG, embeddings, MCP, multiagentes ou cache indiscriminadamente; habilitar por caso/capacidade e evidência.
- Não exigir aprovações humanas ou validações manuais como pré-requisito para avançar o goal. Operações de publicação continuam vinculadas ao fluxo técnico solicitado e devem ser executadas automaticamente quando fizerem parte do marco.
- Não tratar documentação, mock, fixture ou serviço local isolado como comprovação de integração real.
- Não remover arquivos só por parecerem antigos: a faxina precisa ser baseada em referências e uso demonstráveis, preservando migrations aplicadas, histórico/auditoria, fixtures ainda exigidas e evidências necessárias.

## Validação por impacto no ciclo do goal

Antes dos checks, consulte `impact` para identificar fontes, dependências, runtimes e verificações afetados. Execute imediatamente apenas os checks obrigatórios do escopo e os testes direcionados à falha ou regressão. Alterações exclusivamente documentais recebem `git diff --check` e validação Markdown pertinente, sem testes de produto, respeitando também os checks expressamente exigidos pelo cartão.

Não repita um check aprovado enquanto o hash das fontes verificadas e as demais condições de validade da evidência permanecerem iguais. Registre comando, resultado, fontes e hashes, versão e condições relevantes; mudança de fonte, configuração, ferramenta ou escopo que afete o resultado invalida a evidência. Não reutilize uma evidência sem comprovar sua validade.

Durante os marcos, use primeiro testes focados nas fontes e contratos alterados; não rode a suíte completa nem cenários de navegador a cada marco. Agrupe os cenários de integração e navegador por fluxo funcional e execute cada grupo uma única vez depois que suas mudanças relacionadas estiverem estabilizadas. Se houver falha, durante a correção repita somente o teste ou check falho; reexecute outros checks quando uma mudança invalidar suas evidências ou forem obrigatórios. Preserve a revisão funcional e os critérios de segurança e aceite.

Reserve para o fechamento uma execução da matriz completa dos quatro runtimes ativos e do gate Forge → Core, nessa ordem de validação: Forge reconcilia primeiro e Core só inicia após sua aprovação. Execute-os uma vez após estabilizar o código, salvo quando mudanças de contrato compartilhado ou impacto cruzado exigirem validação anterior. Checks posteriores exigidos pelo cartão continuam obrigatórios. A redução é de repetição, não de cobertura.

### Eficiência computacional sem redução de escopo

Minimize o tempo total até a entrega integral neste host de recursos limitados. Use `impact` para selecionar os componentes realmente afetados e priorize checks focados em mudanças locais. Reaproveite somente resultados cuja validade por hash, ambiente, ferramenta e configuração ainda possa ser comprovada. Não repita suítes ou compilações aprovadas sem mudança relevante; não remova cobertura para mascarar falhas. Preserve as suítes completas nos marcos de integração, mudanças transversais ou de alto risco e na validação final obrigatória.

Agrupe alterações tecnicamente relacionadas e priorize tarefas que desbloqueiem outras. Evite ciclos de execução fragmentados e análises repetidas. Use compilação incremental e caches existentes quando compatíveis com a configuração; não reinstale dependências, reconstrua imagens ou reinicie serviços sem necessidade demonstrável. O projeto usa execução nativa, sem Docker/Compose. Preserve isolamento entre produtos, bancos e testes mesmo ao reutilizar processos já iniciados.

Antes e durante operações pesadas, observe CPU, memória, swap, pressão de memória e disco; escolha concorrência conservadora e aumente-a somente quando a medição indicar benefício sem contenção. Limite subprocessos e encerre apenas processos comprovadamente travados, mantendo execução legítima e ownership intactos. Paralelize somente trabalhos independentes quando a redução medida de tempo total superar contenção e coordenação.

Registre tempos observados das operações mais relevantes — compilação, checks, testes, gates e fluxos end-to-end — e, quando útil, CPU/memória/swap/duração. Use `tools/orbit` metrics e evidências `.orbit/local` sem publicar conteúdo sensível. Identifique os maiores custos antes de otimizar. Mantenha scripts determinísticos reutilizáveis para verificações previsíveis; reserve raciocínio do agente para decisões arquiteturais, implementação, falhas inéditas e análise de risco. Use buscas direcionadas, evite releituras de fontes inalteradas e mantenha checkpoints compactos. Não reporte estimativas como medições nem declare otimização sem evidência observada.

## Definição de conclusão do goal

Encerrar o goal após concluir os marcos obrigatórios e registrar evidências reproduzíveis. O relatório de fechamento vincula cada requisito ao teste ou demonstração executado, à versão verificada e ao resultado observado. A demonstração final inclui os dois modos do console, reconciliação e balões por ambas as origens de execução, diffs em modal, migração do acervo, limpeza legada e entrega do próprio Workspace e do Forge.

Falhas reproduzíveis devem ser corrigidas e os checks repetidos conforme a política de impacto. Preserve validações e limites de segurança. Registre honestamente o que foi executado e o resultado observado; um check omitido não deve ser descrito como aprovado. Nenhum goal está concluído enquanto houver check obrigatório pendente. Se uma dependência externa estiver inacessível, tente alternativas autorizadas, conclua o trabalho independente e registre a limitação e os checks pendentes.

### Autonomia para remover bloqueios e corrigir erros

Conduzir o goal de ponta a ponta dentro das permissões e limites de segurança aplicáveis. Diagnosticar bloqueios, corrigir falhas e repetir checks conforme a política de impacto. Quando uma dependência externa ou dado indisponível impedir uma etapa, tentar alternativas autorizadas, concluir o trabalho independente e registrar objetivamente o que não pôde ser feito. Registrar resultados reais e não apresentar validações omitidas como aprovadas.

O inventário entre runtimes usa identidade de serviço HMAC em loopback, com audiência por runtime, apenas para `GET /plugins`; o segredo é externo e a sessão do ator não é encaminhada.

### Backfill explícito das facetas do Workspace

O CLI `workspace/app/apps/api/src/card-facet-backfill.ts` planeja o mapeamento legado por cartão sem alterar os dados originais. A prévia é somente leitura e identifica conflitos; a aplicação exige o hash da fonte, schema 240 e ausência de conflitos. Cada lote serializável bloqueia as tabelas de origem, recalcula o hash e insere somente facetas ausentes; facetas manuais são preservadas e a faceta oposta permanece pendente. Cada faceta migrada registra `source_hash` SHA-256 de ID, tipo, título e descrição. A ferramenta aceita somente conexão local ao banco `orbit_native_prod` e confirma `current_database() = orbit_native_prod` e `current_user = orbit_prod_app` e deve ser executada no diretório da API Workspace. Um lote anterior pode já estar confirmado se a fonte mudar entre lotes; nesse caso a ferramenta interrompe e exige nova prévia. O backup privado existente deve ser preservado.

Esta etapa implementa a ferramenta e testes sintéticos: ainda não houve prévia nem aplicação no banco Workspace, execução da migration 240 ou migração do acervo. Verificação em PostgreSQL, conferência do banco e reconciliação integral continuam pendentes.

### Estado da conciliação de facets

Conforme auditoria somente leitura informada na demanda: 471 cards, 470 facets de migração, 1 manual, 0 divergências de origem e 471 facets opostas pendentes. Os dados de origem foram preservados; a conciliação integral do lado oposto permanece requisito pendente. Propostas são rascunhos explícitos, sem cópia cega nem aceitação silenciosa. Os números não foram reconsultados nesta execução.
