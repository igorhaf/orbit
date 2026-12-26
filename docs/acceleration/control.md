# CONTROL em DEV

A fonte do supervisor fica em `orbit-control`, na árvore local `../orbit-g02-g03/trees/control-dev`. O registro em `tools/orbit/control/candidate.json` identifica a origem, a etapa e o SHA-256 de cada arquivo. A CLI confere o pacote `orbit-control.patch` e aplica a cópia em diretório privado temporário. Os estados de prévia e a versão estável têm referências distintas. A existência de uma cópia local concede zero permissões sobre serviços reais.

## Checagem no terminal

Use Linux, Node 22.22, Git e as dependências de desenvolvimento instaladas no Workspace. Na raiz do monorepo, execute um comando por vez.

```sh
node tools/orbit/control-candidate.mjs test
node --test --test-concurrency=1 tools/orbit/control-integration.test.mjs
```

O primeiro comando interrompe dois filhos HTTP descartáveis, consulta a BIOS, recupera os alvos, verifica a compensação após falha e ensaia a restauração do supervisor por um bootstrap separado. Valida também as duas prévias, a dupla aprovação e a recusa de operações indevidas.

O segundo aciona a confirmação da tela Ambientes com uma sessão de ensaio. A tela envia uma chamada ao controlador do Workspace. A Control API executa o reinício do Forge descartável. Compare os PIDs, o identificador da operação e o histórico na BIOS. A perda da conexão deve resultar em HTTP 503 e zero mutações nativas.

## Teste visual pelo operador

1. Execute `node tools/orbit/control-candidate.mjs laboratory`. Abra o endereço local de `endpoint` e entre como `operator` com o valor correspondente no arquivo privado `access`. Mantenha o terminal aberto. Use somente cartões do laboratório.
2. Em Forge e Workspace, use **Iniciar** e depois **Parar**. Confirme a ação quando solicitado. Recarregue a BIOS diretamente com os dois alvos fora do ar. Verifique a matriz, a condição dos processos e o histórico. Acione **Recuperar** para cada alvo e confira o retorno da saúde. O laboratório representa cada aplicação por um filho HTTP local.
3. Em uma sessão separada, use `observer` para conferir a restrição de escrita. Encerre o laboratório com Ctrl+C. Para as prévias, execute separadamente `node tools/orbit/control-candidate.mjs dev` e `node tools/orbit/control-candidate.mjs homolog`. Abra cada endpoint com o respectivo acesso temporário, confira a identificação do candidato e a matriz sintética. Encerre cada prévia com Ctrl+C.
4. Para verificar a tela do Workspace, inicie um novo laboratório. Use somente uma instância de testes isolada do Workspace com o mesmo usuário local, `ORBIT_ENV=test`, `ORBIT_CONTROL_MODE=laboratory` e `ORBIT_CONTROL_CONNECTION` apontando para o caminho absoluto privado de `link`. Restrinja o arquivo ao proprietário. Mantenha as credenciais fora de logs, URLs e Git.
5. Inicie o Forge descartável pela BIOS. Na instância de ensaio, com permissão de gestão, abra **Ambientes** em `/environments`. Verifique a indicação de ensaio, use **Reiniciar** em Forge e confirme uma vez. Compare o recibo no **Histórico do supervisor** com a BIOS em **Abrir BIOS**. Encerre o laboratório e atualize a página. Confira o aviso de indisponibilidade e o bloqueio das ações. Encerre o Workspace de ensaio.

## Autoridade e recuperação

O host vigente usa a gestão anterior até a transferência explícita. Assim que o processo do Workspace seleciona CONTROL, todas as ações de processo dependem dessa conexão, inclusive após perda do arquivo ou da API. A BIOS atende diretamente em loopback e usa acesso próprio. Cada operação exige alvo registrado, escopo, geração conferida, identificação e trava. Uma repetição válida recupera o recibo. Falhas de saúde acionam a compensação conforme a imagem conhecida.

O host estável exige unidade protegida, política, armazenamento privado e aprovações independentes. O bootstrap externo verifica a imagem e a sequência de atualização, troca o ponteiro e restaura a versão saudável se a substituição falhar. A instalação no host e a adoção operacional dependem da aprovação de release. A supervisão de processo do ACM admite apenas metadados recentes autorizados. A integração de provedores e quotas pertence a G18.

## G12 · Conciliação global e validação incremental

O modo estável exige um comprovante global assinado pelos dois aprovadores e um inventário independente mantido pelo host. O bootstrap verifica a imagem selecionada. Para o processo de aplicação, o adaptador nativo vincula o grant ao alvo, tentativa, revisão, predecessor e artefato homologado. A API nativa do Workspace aceita a verificação local e recusa publicação direta. Ver [G12](global-reconciliation.md) e o README do candidato. A instalação no host real depende da transferência formal de autoridade.

## Contratos do ACM

O ACM recebe a política de autorização do supervisor, a configuração de conexões e o port de credenciais. Cada conexão fixa provedor, tipo de faturamento, geração, runtime, produto, projeto, Grupo e ator. Autorize a finalidade, a classe de dados e o orçamento de cada pedido antes de abrir o cofre ou iniciar transporte. O chamador escolhe explicitamente a conexão e o modelo. Um limite abre o circuito local. O ACM devolve a falha e o prazo observado ao chamador. O host deve confirmar efeitos antes de retomar uma operação interrompida.

Em laboratório, `node --test --test-concurrency=1 tools/orbit/acm.test.mjs` exercita contratos e respostas sintéticas dos APIs OpenAI/Anthropic e dois subprocessos de fixture Codex/Claude. O CONTROL de ensaio exibe apenas a observação filtrada no bloco Conexões ACM. Para checar a BIOS de prévia, use `node tools/orbit/control-candidate.mjs laboratory` e o endereço efêmero exibido localmente. A API de saúde de conexões usa observação sob demanda. Nas APIs, o probe consulta os metadados do modelo. O probe de CLI verifica somente autenticação no perfil provisionado.

O armazenamento de conexões guarda metadados e referências opacas em SQLite privado. A provisão de produção requer diretório pertencente ao serviço e arquivo preexistente, ambos privados. Credenciais de API são lidas do diretório protegido do serviço pelo port de cofre. Perfis CLI são identificadores opacos verificados pelo executor provisionado. Rotação de credencial e revogação avançam a geração. A administração visual de conexões e o executor de perfis CLI em produção dependem da montagem da autoridade do CONTROL.

A implementação usa SSE no OpenAI Responses e Anthropic Messages e adapta os eventos públicos dos dois CLIs. Cancelamento encerra o transporte local, e confirmação remota depende do provedor. A capacidade de checkpoint nativo aparece como indisponível nesses adapters. Capacidade anunciada, acesso observado e quota são campos distintos. Consulte as referências oficiais do [Codex CLI](https://developers.openai.com/codex/cli/reference), do [Claude Code](https://code.claude.com/docs/en/cli-reference), do [OpenAI Responses](https://developers.openai.com/api/docs/guides/streaming-responses) e do [Anthropic Messages](https://platform.claude.com/docs/en/api/beta/messages/create). [Roteiro de G18](../../Data%20Doc/GOAL_003_CONSOLIDADO/G18_COMO_TESTAR.md).

### Verificação autorizada de metadados T22

Em uma conta de teste isolada e provisionada, use `node tools/orbit/acm-verify.mjs --grant /caminho/privado/t22-grant.json`. A aprovação deve identificar o provedor, a conta de teste, o modelo e o escopo. O grant é um arquivo privado do operador. Ele contém `provider` (`openai` ou `anthropic`), `model`, `reference` (nome do arquivo protegido da chave), `credentialDirectory` (caminho absoluto), `workspaceId`, `actorId`, `expiresAt` (UTC) e `releaseOfAuthorization` (SHA-256 do recibo de autorização). Proteja o grant e a chave com permissões `0600` ou `0400`. Use uma chave dedicada e guardada fora da árvore Git.

O comando faz um GET de metadados no endpoint oficial e emite somente o resultado reduzido. A prova cobre autenticação e acesso ao modelo. Os cenários de resposta, cancelamento e revogação rodam no ensaio de laboratório até existir autorização operacional para verificá-los no provedor.

### Conferir a sessão existente do Codex

O operador que já fez login pode executar `node tools/orbit/acm-codex-status.mjs` na raiz. Esse caminho usa a sessão do CLI no próprio perfil, confirma a autenticação por `codex login status` e consulta `account/read` e `model/list` no App Server com renovação desativada no pedido de conta. A saída mostra somente versão, confirmação de autenticação, contagem do catálogo e hora da observação. O acesso de inferência por modelo continua desconhecido. Este comando dispensa o arquivo de autorização da trilha de API.

Para a trilha de API de teste, `node tools/orbit/acm-provision.mjs DIRETORIO PROVEDOR MODELO REFERENCIA GRUPO ATOR ARQUIVO_DE_APROVACAO` prepara um grant privado com validade de 15 minutos no diretório controlado pelo operador. O arquivo de aprovação é o recibo privado da autorização e a referência identifica uma chave já provisionada separadamente. O comando recusa sobrescrever um grant existente.

### Painel de conexões do laboratório

Execute `node tools/orbit/acm-laboratory.mjs` na raiz. A saída indica a URL efêmera de loopback e o caminho do arquivo temporário de acesso privado. Use o papel operator no painel Conexões ACM. Cadastre a conexão laboratorio e clique em Conectar e Verificar. Observe o modelo sintético e o horário. Revogue e confira o estado Revogada. Reconecte para usar a nova geração. Encerre com Ctrl+C para remover a instância e o acesso temporário.

O formulário recebe uma assinatura temporária vinculada ao papel, à conexão, à geração e à ação. Apenas conexões previamente autorizadas pelo inventário do host podem ser cadastradas. A tela usa referências de cofre internas. O operador provisiona ou rotaciona as credenciais pelo fluxo oficial fora do formulário. A revogação fecha o acesso do ACM no ambiente. O responsável pelo provedor faz a invalidação da credencial na origem quando necessária.

O port de administração é opcional e o host deve fornecê-lo ao iniciar o supervisor. O modo do port precisa coincidir com a autoridade do supervisor. O laboratório usa somente metadados e contas sintéticos. DEV e HOMOLOG seguem com prévia de leitura. A instalação efetiva depende da aprovação da versão estável.

## Catálogo dinâmico de modelos

Na raiz DEV, use Node 22.22.1 e execute `node --test --test-concurrency=1 tools/orbit/dmr.test.mjs`. O servidor temporário e os perfis usam dados sintéticos. A prova T24 envia os formulários assinados de cadastro, conexão, verificação e revogação na interface do operador. T25 mostra os motivos de recusa e as diferenças entre custo desconhecido, preço zero comprovado e consumo de assinatura.

Para conferir a tela em laboratório autorizado, execute `node tools/orbit/acm-laboratory.mjs`. Acesse a URL de loopback com o acesso temporário de operator, abra Conexões ACM e cadastre laboratorio. Expanda Catálogo de modelos. A primeira tarifa usa a referência fixture-1. Conecte para ver o modelo recém-detectado e o custo desconhecido. Verifique para ver o modelo retirado e a tarifa fixture-3. Confira a vigência e o aviso de esforço. Encerre com Ctrl+C. Cada sessão recria as fixtures.

### Contrato de integração DEV

O host autorizado fornece a `modelRegistry` um ACM, uma conexão SQLite privada, um relógio opcional, TTL em milissegundos e autorização explícita por operação. Um armazenamento por autoridade, com permissões restritas e retenção geridas pelo host. Laboratório usa dados sintéticos. Em produção a ativação requer homologação independente. A chave do histórico depende do escopo, da geração e da modalidade da conexão. O painel só expõe a projeção do operador. A lista de descoberta pode conter modelos ausentes da política. A execução continua limitada à lista autorizada pelo ACM.

- Passe `{registry,preview}` como terceiro parâmetro de `controlConnections`. O perfil de prévia contém finalidade, classe de dados, política de gasto, capacidades solicitadas e limites de entrada e saída. A avaliação revalida o ACM sem executar inferência. Habilite as operações de catálogo e avaliação apenas para identidades autorizadas.
- `sync` aceita os gatilhos connection, configuration, periodic, manual, change e event. Conectar, reconectar, cadastrar e verificar usam o caminho assinado. O host pode chamar `refresh` para mudança ou evento e `schedule` com o intervalo em ms. Guardar a função de cancelamento. A leitura do painel usa o último registro em cache. O modo periódico pula assinaturas. O TTL padrão é de uma hora. Uma resposta parcial invalida a elegibilidade até uma leitura íntegra. O cliente Claude Code entrega páginas normalizadas de metadados observados em sessão autorizada. A interface de execução continua limitada às funções do adapter.
- `publish` importa uma revisão autorizada de perfil ou de preços. Use documento oficial ou contrato aprovado e registre uma referência opaca, origem, vigência e vencimento quando disponível. Use horários UTC em ms e uma única moeda por tabela. Os exemplos do laboratório são fictícios. O catálogo guarda desconhecidos como nulos. Um snapshot exato exige fonte explícita. Uma mudança de geração exige nova avaliação.
- `decide` registra a decisão. `execute` reavalia a versão da conexão antes de entregar o pedido ao ACM e fixa a tarifa anterior ao envio. `history` consulta uma geração autorizada e a identificação da decisão. `settle` recebe uso medido, cobrança observada e quota separadamente. Informar apenas medidores disjuntos, com unidade e nome exatos. A estimativa é informativa até aplicação do orçamento pelo consumidor. Preço, janela ou capacidades obrigatórios ausentes impedem seleção.
- O [relatório](../../Data%20Doc/GOAL_003_CONSOLIDADO/G19_RELATORIO.md) registra as origens consultadas e o limite da validação local.

## Decisões MPR, APE e TBM em DEV

Na raiz do monorepo rode `node tools/orbit/mpr-console.mjs --selector 50`. A saída indica preferência, origem, tetos, reservas, custo ou quota e motivo por oferta. A aplicação do console usa o MPR, o catálogo e o ACM em modo de laboratório, incluindo inferências de preparação exclusivamente sintéticas. O console calcula uma prévia. A integração do teste G16/G17 registra o envio e a passagem. Nunca informe dados, sessões ou credenciais ao laboratório.

| Comando adicional após o nome do arquivo | Conferência |
| --- | --- |
| `--selector 1`, `--selector 50`, `--selector 100` | basic, strong e expert no catálogo do ensaio |
| `--mode codex`, `--mode claude` | O recibo exclui as outras identidades de provedor. |
| `--mode preferred --choice strong --selector 100` | A preferência prioriza strong quando os limites permitirem. |
| `--mode manual --choice paid --scenario unknown-price` | A API fica sem seleção e exibe custo desconhecido. |
| `--mode manual --choice strong --scenario effort` | O console indica esforço indisponível. |
| `--mode off`, `--scenario quota`, `--scenario no-access`, `--scenario budget` | A rota permanece vazia e o trabalho determinístico pode prosseguir. |
| `--json` | A saída contém o plano estruturado simulado com motivos, pesos e fontes. |

### Contrato do executor

O host chama `providerRouter` com escopo assinado pelo servidor, principal autenticado, `modelRegistry`, SQLite particular da autoridade, `settings`, autorização e leitor de contexto síncronos. O contrato separa a identidade da instância do agente e a conexão por tentativa. A configuração do host deve confirmar projeto, quadro, tarefa, geração, modelo, evidências, limites verificados do perfil nativo, quota, ACL, ambiente e vigência. Defina `sharedLimits` por ambiente e projeto com períodos estáveis do host junto ao orçamento obrigatório por execução. Use o mesmo livro para todos os trabalhadores sob a mesma autoridade. A fronteira de produção requer um armazenamento coordenado para todos os emissores que compartilham essas reservas.

O compilador autorizado fornece blocos com texto e hash, obrigatoriedade, prioridade, indicação de diferença e identidade. O host homologa a margem por modelo. O serviço pode rejeitar qualquer passagem entre contas. O adaptador G16/G17 em `tools/orbit/mpr-checkpoint.mjs` recebe o coordenador autorizado, controle de agentes, escopo e verificação independente do pacote de retomada. Configure o provedor de autorização para validar principal, finalidade e ACL em cada operação. Use o fluxo G16 até a resolução de contexto e indique o titular do preparo quando houver concessão ativa. A primeira confirmação de efeito depende do livro independente do executor. Em caso de divergência, reconciliar comprovantes antes de liberar uma nova tentativa.

- `preview(task)` monta os candidatos de uma tarefa ainda sem despacho. `run(task)` tenta prova local, revisa o cache e conduz a execução mediante reserva de orçamento e concessão do checkpoint. O host valida o texto, as evidências e o critério de saída. A fase posterior de G16 mantém sua validação e conciliação obrigatórias.
- `explain(task)` verifica escopo e integridade do histórico. `renderPlan` e `renderTrail` produzem uma visão de operador a partir dos recibos. Nova conta, nova política ou revisão exige reautorização. O cache contém somente referências. O reaproveitamento exige verificar a atualidade da referência, ACL e prova de validação.
- Para repetir o teste de queda use `node --test --test-concurrency=1 tools/orbit/mpr-continuity.test.mjs` com ORBIT_TEST_PG16_BIN apontando para PostgreSQL 16 isolado. O teste usa um socket privado, um diretório temporário e nenhum endereço de banco operacional. O host da fixture observa um limite temporário, confirma o efeito, reinicia o roteador e transfere um bloco. O console reconstitui tentativas e hashes. Revise as evidências em [G20](../../Data%20Doc/GOAL_003_CONSOLIDADO/G20_RELATORIO.md).

## G21 · EPR, desempenho e atribuição de custo

Execute `node tools/orbit/epr-console.mjs layer` em DEV com Node 22 e SQLite. Para detalhar a atribuição, escolha `agent`, `project`, `card` ou `execution`. O console só usa o laboratório local. Verifique as contagens de recibos ausentes e a unidade antes de comparar custos.

O host monta `performanceRegistry` de `tools/orbit/epr.mjs` no banco privado do MPR, com `authorize`, `verify`, `describe` e escopo. Passe a instância na opção `performance` de `providerRouter`. Depois de concluir e confirmar os efeitos, use `executionLink` para vincular a história de G13 às provas de G16 e G17, reautorize no host e chame `ingest(job)`. Faça `reconcile` após a liquidação e `attest` para cada canal com revisão esperada. Uma falha pode ser retomada pelo ID. O modo operacional exige autoridade de produção no DMR e verificação pelo host. A leitura usa ACL inclusive para o agregado. Limite a consulta a 366 dias e 10 mil execuções por janela. Consulte [o roteiro de G21](../../Data%20Doc/GOAL_003_CONSOLIDADO/G21_COMO_TESTAR.md).

## G22 · OCL e painel de IA adaptativa do Workspace

Use Node 22 e rode `node tools/orbit/ocl-dev.mjs` no checkout de desenvolvimento. O terminal exibe a URL de loopback com porta efêmera e o código descartável. O menu Workspace → Desenvolvimento → IA adaptativa abre em `/workspace/ia-adaptativa` após a autenticação do laboratório. O preço, a disponibilidade, a qualidade e o consumo procedem de atividades simuladas. Encerre com Ctrl+C. Para uma conferência automática use `node --test --test-concurrency=1 tools/orbit/ocl-workspace.test.mjs`.

No host DEV autorizado, monte `workspacePolicyPanel` com a origem exata e a resolução de sessão do Workspace. Resolva o Card, a revisão, as permissões e o ciclo vinculado ao ator em cada acesso. O handler só recebe a política e os comprovantes permitidos. A conectividade continua com CONTROL. A opção de alteração exige direito de escrita e autorização específica no ciclo.

O executor cria `adaptiveCycle` para o mesmo escopo e principal do EPR, injeta um benchmark local aprovado, a invalidação de contexto e a política de acesso. Use `preview` para simular a escolha, `execute` para a tarefa autorizada, `feedback` para provas autenticadas, `inspect` para a proposta e `change` para o aceite. Após novos resultados, use `monitor` com um trabalho comparável ainda sem envio e autoridade para reversão. O registro preserva as versões anteriores e o componente de comparação exclui a tarefa atual. [Roteiro G22](../../Data%20Doc/GOAL_003_CONSOLIDADO/G22_COMO_TESTAR.md).

## G23 · OKE e KR, conhecimento vivo com histórico por execução

Para reproduzir em DEV, configure ORBIT_TEST_PG16_BIN com o caminho de binários locais do PostgreSQL 16 incluindo initdb, postgres e pg_ctl. Na raiz rode `node --test --test-concurrency=1 tools/orbit/oke.test.mjs tools/orbit/epr-links.test.mjs`. A suíte cria banco e repositórios temporários. Consulte [o roteiro de G23](../../Data%20Doc/GOAL_003_CONSOLIDADO/G23_COMO_TESTAR.md).

O host opt-in instala `tools/orbit/oke.sql` após as estruturas UCS e G15 em banco autorizado do próprio produto. O contrato `knowledgeEngine` recebe ACL, catálogo e adaptadores de fonte, confirmação e projeção. `publish` aceita apenas o identificador do evento, causa, data, tipo, escopo e recorte de assuntos. Cabe ao host verificar o evento e resolver cada origem no escopo. `inspect` e `reconcile` leem a versão e conciliam projeções. O reparo requer direito próprio. `slice` entrega fatos por execução, planejamento ou exportação com o manifesto do contexto. A seleção lexical usa apenas material autorizado. Para reproduzir, use `historical` com o hash da composição entregue. O histórico continua sujeito à autorização atual.

Ligue o callback do OCL à operação `invalidate` com o resolvedor autorizado das referências de contexto. Uma impressão de contexto por si só é insuficiente. Registre autoria e aprovação no host. O contrato devolve os afetados por escopo para atualização dirigida do portal. Registros privados de domínio só admitem campos definidos e concessão atual pelo dono do dado.

## G24 · Jornada de feature com vários Cards em um Goal

Para rever uma jornada em DEV, defina ORBIT_TEST_PG16_BIN com os binários PostgreSQL 16 e rode `node tools/orbit/feature-workspace.mjs`. Acesse o endereço local /workspace e use o código da sessão. Em /workspace/quadros/jornadas selecione A como principal e A, B, C e D como membros. Confira o grafo e os critérios, aprove o escopo, execute C, A, B e D e consulte o histórico. Ctrl+C descarta a base e o Git do ensaio. G25 recebe o identificador e a versão do Goal, a árvore e as provas.

## G25 · Branch e release rastreável por jornada

Para abrir a entrega de quatro Cards no Workspace DEV, defina ORBIT_TEST_PG16_BIN e execute `node tools/orbit/feature-release-laboratory.mjs` na raiz. Acesse /workspace pelo endereço local fornecido e use o código do terminal. Solicite a prévia da seleção inicial. Em Entrega da jornada confira branch, dois pares de commits, versão e promoção simulada. Ctrl+C encerra o host e descarta os repositórios de ensaio. Para operação por API em DEV use o supervisor de `tools/orbit/feature-release.mjs` com fontes autorizadas e a jornada de G24.

## G26 · Biblioteca e administração de agentes de desenvolvimento

Para testar a biblioteca em DEV, configure ORBIT_TEST_PG16_BIN e rode `node tools/orbit/agent-library-workspace.mjs`. Acesse /workspace pelo endereço de loopback e informe o código da sessão. Em Jornadas do quadro abra Agentes de desenvolvimento. Pesquise uma capacidade, use Auto selecionar agentes, confira a proposta e escolha os papéis. Confirme as versões. Quando o DSA estiver elegível, compare a prévia com o título original. A aceitação salva evidência. Volte à jornada para revisar o escopo e as etapas. Ctrl+C encerra e limpa o banco da demonstração.

## G27 · OPA e Architecture Registry

Acesse o Atlas do projeto a partir do quadro de jornadas no host DEV de ensaio. Compare os registros por componente, arquivo, commit e data. O hash do checkout identifica a fonte. O destino de implantação exige recibo verificado e atual para indicar versão instalada. Consulte o roteiro de G27 para reproduzir o fluxo.

## G28 · OKP · Portal de conhecimento versionado

O host de ensaio monta o Portal de Conhecimento em /workspace/conhecimento. As páginas são projeções por hash de artefato, versão de fonte e vínculos. Consulte o histórico do documento e o recibo da execução para atribuir mudanças de regra. O material humano tem revisão, autor e escopo próprios. O roteiro de G28 explica como reproduzir busca, comparação e exportação.

## G29 · OAM · Monitor, console de execuções, GRG e diagramas

O host autenticado de ensaio expõe o Monitor de execuções em /workspace/arquitetura/monitor. Utilize um único ensaio por vez e os controles de reprodução para rever recibos. A página de leitura autoriza mapa, console e ações separadamente. O Workspace continua lendo fatos, enquanto a autoridade de execução pertence ao host. Consulte G29 para os limites do ensaio, da observação e da exportação.

## G30 · WCX · Card canônico e perspectivas

O host de ensaio usa os gatilhos de revisão Base e o store de facetas da projeção do Forge, conferido contra a fonte em packages/orbit-core. Para verificar o delta use os comandos e os hashes do G30. Em alterações das facetas, incluir a jornada e a preservação de Cards JSON. Roteiro em Data Doc/GOAL_003_CONSOLIDADO/G30_COMO_TESTAR.md.

## G14 · Comparação de versões e evidências do Card

O G14 usa a árvore de packages/orbit-ui no laboratório DEV e valida a montagem junto com as perspectivas e a composição da jornada. Ao mudar a correlação com Tags, conferir o vínculo do recibo e o alvo Git registrado. Ver os comandos e entradas em Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json.

## G31 · WCX · Kanban, lista e detalhe acessível

Usar a matriz WCX do G31 para mudanças de ordem, miniaturas, permissões, aceite e release. Para dependências do quadro real, ativar o carregador TypeScript por comando e limitar PostgreSQL à instância privada. A matriz usa uma CPU e não aciona provedor. O roteiro local está em Data Doc/GOAL_003_CONSOLIDADO/G31_COMO_TESTAR.md.

## G32 · WCX e autoria revisada por campo

Para reproduzir a autoria, use o roteiro de G32 em Data Doc/GOAL_003_CONSOLIDADO. O ensaio isolado requer PostgreSQL 16 e executa em série. Revalide as entradas do G32_EVIDENCE.json ao alterar os contratos de Cards, autoria ou execução.

## G33 · Regressão integrada por delta

Para revalidar G33, reproduza a matriz com `python3 -B scripts/regression_matrix.py`. Use npm nativo, PostgreSQL 16 e checkouts DEV descartáveis com projeções versionadas, um runtime por vez. `node tools/orbit/cli.mjs regression --run --runtime dev` gera o recibo unitário e integrado do Forge. O gate de catálogo aceita somente as declarações de rotas e parâmetros de Next geradas em apps/web/next-env.d.ts. A suíte de API unitária remove os overrides de Card para respeitar o fallback do Bridge. A integração conserva os bloqueios de host. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.


## G34 · Revisão dos riscos de integração após G33

O manifesto conserva G34 parcial enquanto G33 aguarda R10, R20, R21 e R24. Os 30 critérios próprios têm prova no escopo declarado.

Na revisão de G34, confirmar o plano de impacto do candidato e os checks que o consomem antes de repetir suítes. Rever a distribuição e as negações com o comando focal do roteiro G34. Levar as fontes vencidas à reconciliação em P15. A elegibilidade depende dos critérios de cada etapa. Relatório de revisão em Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md.


## G33 · Conciliação dos recibos P14, P15 e P16

P14/R20 agora tem leitura dos metadados locais, sete testes sem saltos e escopo DEV. A conta atual da OLX permanece desconhecida e a prova externa foi dispensada. P15 corrigiu os quatro catálogos e os 25 fluxos, com 15 casos da projeção e 32 casos de topologia e catálogo. R21 continua aberto pelos 27 registros de conhecimento e pela falta de telemetria correlacionada do Workspace. P16 preserva a decisão parcial após nova prova da execução determinística. R10 permanece pendente. A revisão integrada tem 108/111 aceites no escopo de cada prova. R10, R21 e R24 pendentes. O checkpoint de regressão continua parcial. Ver `Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json` e o roteiro complementar do G33.


## G34 · Revisão dos 30 critérios depois da conciliação de P14 a P16

Os 30 critérios de G34 foram conciliados com a rodada G33 atual. Todas as 91 entradas estáveis do corte anterior tiveram hashes conferidos. Os seis insumos divergentes são recibos e relatórios posteriores. O aceite local de R20 elevou a matriz integrada para 108/111. Restam R10, R21 e R24 na dependência forte de fechamento. G34 conserva o estado parcial por revisão. Ver `Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md` e `G34_COMO_TESTAR.md`.

## GOAL 003 · G33 após P15 e P16 · 1d9bf904

Conferir no commit do checkpoint com `python3 -B scripts/regression_matrix.py --check`. Uma divergência exige revisão das entradas afetadas. G33 parcial com 108 de 111 critérios aceitos. R10 exige conciliação histórica, R21 depende de telemetria nativa do Workspace e R24 depende da cobertura global. Ver Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md e G33_EVIDENCE.json em deltaReview.

## GOAL 003 · G34 sobre b18e1ca5

Cinco testes do Gate passaram, incluindo a rejeição de uma prova de outra revisão com árvore idêntica. O plano de seis arquivos encontrou dez registros atuais e três alertas por dependência, com quatro fontes conferidas. Ver Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md e reviewUpdate em G34_EVIDENCE.json.
