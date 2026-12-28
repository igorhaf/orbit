# Topologia Git dos produtos Orbita

## Repositório principal

O repositório principal contém a base operacional estável do Orbit, o supervisor e a BIOS na raiz, manifests de composição, contratos comuns e ferramentas de integração. Sua branch operacional é `main`. O Workspace e o Forge estáveis usam a referência aprovada do Core, que não possui processo ou banco próprio.

## Repositórios de produto

Cada componente versionado separadamente tem um checkout independente dentro de `products/`, um repositório Git próprio e três branches permanentes:

| Branch | Uso |
|---|---|
| `<produto>-dev` | Integração dos Goals e testes do próprio produto no ambiente DEV isolado. |
| `<produto>-hom` | Validação do candidato em HOMOLOG. |
| `<produto>` | Versão de produção. Equivale a `main` no repositório daquele produto. |

Aplicações e pacotes previstos incluem Workspace, Forge, Core, Gastro Oceânica e Rumo. Core é fonte compartilhada e faixa de validação, sem runtime de produto. O Workspace guarda o remote e os nomes de branches. A identidade de cada repositório fica no manifesto. Remotes de produto permanecem vazios até o operador os cadastrar.

O Git principal não rastreia outro repositório como pasta comum. O manifesto principal mantém identidade, localização, branch, remote opcional e commit fixado de cada componente. A base de produção prevista é `products/<id>`. As áreas de desenvolvimento e homologação ficam em `products/dev/<id>` e `products/hom/<id>`, separadas dos perfis de produto descobertos na raiz de `products/`. Não instalar por symlink, submodule ou projeção que oculte de qual commit veio o conteúdo.

## Fluxo de trabalho

O estágio da ferramenta e o estágio do código são independentes. O supervisor continua na raiz em `main`. As branches de produção dos componentes usam os nomes sem sufixo.

| Trabalho | Quem conduz | Onde validar |
|---|---|---|
| Evoluir a Orbita | Workspace e Forge estáveis, com o Core aprovado | DEV e depois HOM do componente nativo alterado |
| Evoluir a Gastro Oceânica | Workspace e Forge de produção, com o Core de produção | `gastro-oceanica-dev` e depois `gastro-oceanica-hom` |
| Evoluir o Rumo | Workspace e Forge de produção, com o Core de produção | `rumo-dev` e depois `rumo-hom` |

Somente a própria Orbita usa as faixas DEV e HOM de Core, Forge e Workspace para seus testes. O identificador histórico de runtime `dev` do Forge estável é independente da branch `forge-dev`. O Workspace organiza os cartões, o Forge executa e o Core fornece a referência de compatibilidade. Os ambientes HOM validam candidatos e ficam fora da execução de desenvolvimento.

### Do Goal à entrega

1. Confira o projeto do quadro, o repositório e as referências no manifesto. Crie uma branch isolada para o Goal a partir do commit de DEV. Para reproduzir um problema encontrado em HOM, pode-se usar o commit homologado como base da branch filha. Registre a origem exata.
2. Edite na branch do Goal. Preserve os checkouts permanentes. Se a base foi HOM, concilie a correção com o DEV atual, preservando os demais Goals. A integração sempre volta a DEV.
3. Teste o resultado integrado em DEV. Para promover o produto a HOM, o Control confere se Core, Forge e Workspace em HOM contêm as revisões nativas de DEV. Para promover a produção, confere as revisões nativas homologadas em produção. O produto passa pelos testes de compatibilidade com a composição do destino. Cada repositório conserva a própria história.
4. Se a homologação falhar, abra a correção em uma branch de Goal e repita o fluxo. Somente um pedido explícito do operador autoriza a promoção da versão homologada para produção.

O comando `node control/project-bindings.mjs --preflight` mostra em `policy` a rota exigida, as bases permitidas, a integração e as pendências por destino. Os campos `forge`, `workspace`, `linked` e `pinned` refletem os vínculos observados. O comando consulta a configuração e os projetos sem criar branches ou ativar o despacho. Um vínculo técnico com o checkout DEV identifica o destino de integração. A escrita exige uma branch isolada autorizada para o Goal. Enquanto o serviço ativo usar as fontes legadas, preserve essas cópias. Publicar DEV no GitHub mantém a versão ativa inalterada.

### Abrir uma branch de Goal pelo editor

Para um Goal autorizado, execute na raiz `node control/goal-branch.mjs --plan rumo dev revisar-agenda`. Substitua `rumo` pelo componente, `dev` pela base e `revisar-agenda` por um nome curto em minúsculas com hífens. Use `hom` somente para partir de uma revisão homologada em uma correção. Confira `source`, `integration` e `checkout`. O plano identifica a árvore e o commit de origem e o DEV que receberá a integração.

Use o campo `digest` do plano autorizado no comando `node control/goal-branch.mjs --prepare rumo dev revisar-agenda "$DIGEST"`. O supervisor verifica novamente as referências sob a coordenação física do Forge e cria `goal/rumo/revisar-agenda` em `.orbit/local/goal-worktrees/rumo/revisar-agenda`. A worktree pertence ao repositório do produto e compartilha seu histórico. Abra esse caminho no editor. A criação termina antes de qualquer edição, integração, publicação ou promoção. Uma mudança de referência exige novo plano. Se o caminho ou a branch já existe, confira a autoria e o trabalho pendente antes de prosseguir.

O comando atende ao operador local. Execuções automáticas por cartão continuam sujeitas ao vínculo Workspace → Forge, à revisão do cartão, às permissões e ao escopo de escrita. O recibo do comando não autoriza o executor da fila.

### Escrita de um cartão pelo Forge

Com o despacho de repositórios habilitado em uma versão aprovada do Forge, o worker valida o vínculo e a revisão DEV publicada. A ação `implement-feature` exige escopo explícito, permissões de leitura, escrita e execução e um DEV limpo. Antes de preparar a branch, o Forge pede nova autorização ao Workspace sob coordenação física. A criação e a execução usam duas reservas sucessivas que protegem o mesmo diretório Git compartilhado.

A proposta fica em `../orbit-repositories/goal-runs/<id da execução>/checkout`, na branch `goal/<produto>/run-<id da execução>`. O recibo privado `goal.json`, ao lado de `checkout`, vincula a origem ao cartão, à revisão e ao manifesto. Confira o nome da branch no andamento e as mudanças dos arquivos no resultado. O executor recebe o diretório isolado e a política de isolamento do Core. A captura de alterações usa essa mesma raiz. Um novo envio com o mesmo identificador preserva a proposta existente. A integração em DEV depende da revisão da equipe. Não há commit, publicação ou promoção automática pelo executor.

As leituras determinísticas permanecem no checkout DEV verificado. O limite de permissões do projeto técnico é conferido junto com as permissões do ator, do agente e da tarefa. Uma tarefa autorizada somente para leitura continua restrita a essa operação. A execução isolada recusa o Bridge dinâmico e verificações externas sem suporte no isolamento. Preserve as verificações obrigatórias e revise a política de execução antes de habilitar esses casos.


Depois de integrar uma mudança nas fontes referenciadas pelos cartões, execute `node control/card-evidence.mjs --write` na raiz e confira o diff em `products/dev/workspace/apps/web/plugins/card-layouts/card-sources.json`. O gerador atualiza somente o catálogo do Workspace DEV e recusa sobrescrever edições locais divergentes. O comando sem argumentos confere o resultado. A versão operacional recebe o catálogo junto com o Workspace promovido.

Promoções seguem DEV → HOMOLOG → produção. O Control na raiz prepara uma composição imutável com commit e árvore de cada repositório, versões, dependências, checks e recibos. Ele apresenta a ação de sincronizar os branches de produção dos produtos somente após homologação e autorização. Atualizações multi-repositório são retomáveis, registram sucesso ou falha por destino e preservam alterações concorrentes. Não fazem force-push nem movem branches silenciosamente.

Branches podem iniciar no mesmo commit-base. Após desenvolvimento, os commits divergem. Igualdade entre ambientes significa correspondência com os candidatos aprovados para cada estágio, não identidade permanente dos três branches.

## Configuração

O supervisor usa `igorhaf/orbit` em `main`. Os cinco repositórios privados no GitHub são `igorhaf/workspace`, `igorhaf/forge`, `igorhaf/core`, `igorhaf/gastro-oceanica` e `igorhaf/rumo`. A branch padrão de cada produto tem o mesmo nome do repositório. Os checkouts em `products/dev/` e `products/hom/` usam o mesmo remoto por produto. Publicar as referências existentes no GitHub preserva os estágios e as aprovações do Control.

Para conferir a sincronização, execute `node control/product-remotes.mjs --inspect` e confira os três indicadores de cada componente. Em seguida, compare `git -C products/dev/workspace ls-remote --heads origin` com `git -C products/dev/workspace rev-parse workspace workspace-dev workspace-hom` pelo nome de cada branch. Repita para os demais produtos. Verifique o despacho separadamente com `node control/project-bindings.mjs --preflight`. O vínculo operacional exige `forge`, `workspace`, `linked` e `pinned` verdadeiros para o mesmo commit.

O Workspace oferece configuração autenticada por operador para cada repositório e estágio. A tela registra nome lógico, destino DEV, remote opcional e branches. Estado de conexão e commit observado dependem da integração com o supervisor. Não coleta nem persiste credenciais nos manifests ou arquivos versionados. URLs de remote podem permanecer vazias. Com remote vazio, verificação e teste locais permanecem disponíveis e publicação externa aparece como não configurada.

## Migração do monorepo

Antes de extrair os repositórios, preservar uma cópia completa verificável da história e alterações locais. Extrair arquivos com histórico quando possível, registrar a correspondência entre commits antigos e novos e verificar os owners e projeções compartilhadas. Manter um manifesto global para identificar uma composição coerente através dos repositórios.

Não migrar dados operacionais entre ambientes. Cada produto mantém banco, portas, credenciais e processos próprios. Uma pasta de produto não implica permissão para acessar recursos de outro ambiente.

## Estado materializado e manifesto

`orbit.composition.json` é o manifesto inicial da composição desejada. Ele declara o repositório principal `orbit` em `main`, os cinco repositórios de componente, caminhos de checkout sob `products/`, branches DEV/HOM/produção e remotes vazios. `tools/orbit/composition-manifest.mjs` valida esse contrato. O manifesto não prova que os repositórios ou branches já foram extraídos.

Na fotografia anterior às migrações de 27/12/2026, em 26/12/2026, somente Rumo e Gastro Oceânica têm diretórios de produto em `products/`; Workspace continua em `workspace/app`, Forge em `forge/app`, e Core em `packages/orbit-core`. Os diretórios `products/workspace`, `products/forge` e `products/core` ainda não são checkouts Git. A ferramenta `tools/orbit/topology.mjs` ainda prepara apenas Orbit, Rumo e Gastro Oceânica e não executa a extração completa de cinco repositórios. A tela autenticada `/repositories` e as rotas `GET/PUT /environment-management/repositories` estão implementadas no Workspace. As migrações 348 e 349 armazenam os branches/remotes e ligam unicamente cada repositório ao ID do projeto de ambiente; remotes permanecem nulos por padrão. O código está no repositório, mas as migrações de banco ainda não foram aplicadas e os serviços não foram reiniciados. Portanto, a migração segue parcial: o contrato e a interface existem, mas checkouts Git e operação em runtime ainda estão pendentes.

Teste manual da configuração após aplicar a migração e disponibilizar a nova API: entrar no Workspace com `environments.read`, abrir `/repositories` e confirmar `orbit/main` e os cinco produtos. Com `environments.manage`, salvar um remote vazio e branches padrão; confirmar a resposta sem credenciais e que nenhum processo Git/publicação iniciou. Para testar uma edição, alterar um branch para outro nome Git válido, salvar, atualizar a página e confirmar persistência; restaurar o nome padrão depois.

Ordem incremental: (1) manter e verificar o backup; (2) validar e publicar o manifesto sem mover os runtimes ativos; (3) implementar configuração autenticada no Workspace com remotes nulos por padrão e validação dos nomes/branches; (4) extrair e preservar histórico para cada checkout, com verificação de árvores, refs e owners; (5) executar compatibilidade Forge → Core e confirmar isolamento de processos/dados; (6) habilitar despacho para DEV e promoções aprovadas por Control somente após recibos por repositório. Cada etapa registra o estado observado, hashes e evidências, sem converter plano em estado implantado.

## Corte preservado

O backup pré-extração em `../backups-orbit/releases/orbita-monorepo-pre-split-2026-12-26` contém `orbit-history.bundle`, patch binário das alterações versionadas locais e arquivo compactado dos documentos não rastreados. O bundle foi validado por `git bundle verify`. A cópia externa não é um remote nem uma publicação GitHub.

SHA-256 observados: `orbit-history.bundle` `55f89d975613b43ddf8b2cb5392d2f5763c0fc1e087e7e2408a9124bc1e00495`; `local-changes.patch` `efa19b113f4289b28877d4b0f21173a6c8987bcf26db95789d04ab090f76bb97`; `untracked-documents.tar.gz` `1515d0bfc62aa29081f61b1e9fab46db96db84755a432cf878ed59f45fd71f2d`.

O release externo r6, registrado antes do despacho DEV, está em `../backups-orbit/releases/orbita-monorepo-pre-split-2026-12-26-r6`; contém bundle integral de refs, verificação e `SHA256SUMS`. O preparador está em `tools/orbit/repository-extraction.mjs`. A preparação inicial em `../orbit-repository-split-stage-20261226-r1` registrou baseline `44256bbf53042c4009850cfdbaf2a92c56c78b58`; a r2 registrou `47b26433cc1ae896d87039071761d66d9c652d33`. A preparação histórica em `../orbit-repository-split-stage-20261226-r3` usa baseline `93b349e4129dbf7ddd40e958bb0fe70a4e3f5ffe`; recalculou Workspace e reutilizou os outros quatro somente após conferir árvore e histórico iguais.

Verificação do candidato r3: Workspace 101 commits; Forge 88; Core 78; Gastro Oceânica 70; Rumo 70. O verificador conferiu a árvore extraída contra cada diretório-fonte, comparou metadados da linha histórica, confirmou os três refs, ausência de remotes e worktree DEV limpo. Os repositórios registram explicitamente o vínculo do projeto de ambiente: `orbit` → Workspace, `orbit-dev` → Forge, `core` → Core, e IDs próprios para Gastro Oceânica/Rumo. DEV/HOM/produção apontam ao mesmo commit-base por produto e somente DEV tem worktree montado. Isso valida a extração local, sem representar cutover dos runtimes ou execução das matrizes de produto. Os checkouts atuais em `workspace/app`, `forge/app` e `products/*` permanecem em uso e rastreados pelo monorepo.

### Recuperação isolada antes de homologar

O pacote de recuperação externo reúne o bundle r8 do monorepo, o incremento de `main`, os cinco bundles de produto, o recibo original da extração, os registros de teste citados em `control/verified-dev.json` e o plano DEV → HOM sem assinaturas. Guarde o SHA-256 de `recovery.json` separado do pacote.

Use `node control/rehearse-recovery.mjs <pasta-do-pacote> <sha256-do-índice>` com o código confiável do supervisor. O comando usa Git e Node locais, exige 2 GiB livres e restaura os objetos em repositórios temporários sem buscar dados na rede. Ele confere a ancestralidade de `main`, as árvores de origem, o histórico dos produtos, as 16 referências, as dez worktrees DEV/HOM e os hashes das evidências. As worktrees de produção permanecem desmontadas. Com as dependências do supervisor instaladas, acrescente `--compare-plan` para recalcular o plano de homologação a partir das referências restauradas e exigir igualdade com o plano arquivado.

O resultado esperado inclui `branches: 16`, `activated: false` e `approved: false`. O ensaio remove apenas sua própria pasta temporária. Não restaura bancos, credenciais, processos ou configurações privadas. Uma mudança de referência exige um novo plano antes da assinatura.

## Transição local em 27/12/2026

O Workspace de desenvolvimento recebeu as migrações 348 e 349 em uma só transação após backup local criptografado e verificado. Foram conferidos os cinco projetos com quadros e os remotes nulos. A página salva somente a configuração do catálogo. A correspondência com o Git é verificada no Forge. Renomear a branch no formulário por si só não move uma referência Git.

O contrato de execução e o mecanismo de reautorização são fontes do pacote `@orbit/core-source` 1.19.345. As implementações dos hosts ficam no Workspace e no Forge. O Workspace lê a configuração do quadro sob trava compartilhada durante o enfileiramento, inclui o alvo no digest e nos metadados da fila e o confere novamente ao reautorizar. O Forge exige que o projeto técnico autorizado já aponte para o mesmo checkout DEV. Confronta o destino com o manifesto, a raiz física, o repositório externo, a referência e o commit observado. A alteração da referência ou do commit durante a espera impede a execução. Core pode ser alvo de alteração de código pelo Forge, sempre sem runtime próprio.

O comando `node tools/orbit/cli.mjs repository-mount --directory ../orbit-repository-split-stage-<id>` valida histórico, árvores e destinos. Com `--apply` cria cinco repositórios independentes em `../orbit-repositories` e monta duas worktrees por produto. O comando recusa destinos ocupados. Use `--verify` para conferir a montagem inicial antes de qualquer desenvolvimento. O recibo inicial conserva os commits e árvores e deixa a branch de produção sem worktree nessa etapa. O comando não publica nem troca os processos ativos.

Para ativar o despacho, configure os projetos técnicos de origem e destino por ator e por quadro, confirme a equivalência do contexto e do escopo relativo ao novo checkout, drene a fila e configure `ORBIT_PRODUCT_REPOSITORY_DISPATCH=enabled` nos dois hosts. No Forge, `ORBIT_REPOSITORY_ROOT` é a raiz absoluta do supervisor. Enquanto a opção estiver desligada, o caminho anterior continua ativo. Configurações incompatíveis impedem a execução. A primeira prova deve ser uma leitura determinística de um arquivo conhecido de DEV, comparada com o hash do arquivo do próprio checkout. Verificar também a recusa de um alvo HOM e de um projeto técnico de outro produto.

O supervisor ainda precisa integrar os recibos de promoção e a observação das referências. A montagem por si só não transfere autoridade operacional. A autorização de produção permanece separada.

## Montagem verificada e Control na raiz

O corte r4 de `9f828ace` é a referência inicial dos cinco repositórios locais. A descrição de r3 é histórica. O arquivo `orbit.composition.lock.json` registra as árvores, commits, branches e montagens iniciais. O manifesto descreve a composição desejada e o campo `planned` segue indicando que a ativação dos runtimes está pendente. O diretório privado `../orbit-repositories` guarda os objetos e o recibo original. As referências de produção estão criadas, sem checkout ativo. Os processos atuais continuam usando as origens anteriores.

- Execute `node control/inventory.mjs` para confrontar o recibo com a revisão original do monorepo e conferir históricos, ancestralidade e os dez checkouts. O campo `advanced` informa quais branches avançaram após a extração.
- Execute `node control/bios.mjs > .orbit/local/orbita-bios.html` e abra o HTML local para comparar os commits das quinze branches com a referência do supervisor. Gere novamente após mudanças. A página não consulta dados dos produtos nem inicia serviços.
- Execute `node control/repositories.mjs workspace hom` para consultar o plano local DEV → HOM. Use `prod` para HOM → produção. A consulta não movimenta branches.

A aplicação pelo adaptador `productPromotions` exige coordenação física do supervisor, plano vigente, aprovações independentes, observação saudável, Integration Gate e GRG da composição resultante. Produção exige também a prova de HOM do mesmo artefato. Um avanço de outra branch invalida o plano. A atualização de HOM exige checkout limpo e avanço linear. Com produção sem montagem, o Control confere a revisão anterior na própria escrita da referência. Quando há montagem, a aprovação inclui o caminho `products/<id>` no plano. O Control exige uma única worktree limpa e desbloqueada da branch de produção, fora do índice do supervisor e ignorada por ele. Um plano emitido antes de montar ou desmontar a branch perde a validade. A operação gera recibo local e não publica nem implanta o produto. A conexão com a autoridade operacional e a implantação continuam pendentes. O teste usa apenas chaves de laboratório e repositórios temporários.

## Ensaio da fila do Forge

Para reproduzir com as APIs de Workspace e Forge compiladas e o PostgreSQL instalado, execute `env -i PATH=/usr/bin:/bin HOME=/nonexistent node control/verify-queue.mjs` na raiz. O teste requer os cinco DEV limpos. Os dois bancos temporários usam um socket Unix privado. O ensaio usa a seleção por quadro, o mapeamento de projeto, a fila, o coordenador físico, o executor de leitura e a verificação de hash do Forge. O transporte de autorização e as identidades de projeto são sintéticos. A saída deve conter cinco leituras verificadas, três autorizações por execução e cinco hashes distintos. HOM e o diretório DEV de outro produto devem ser recusados.

O arquivo `control/verified-dev.json` identifica as revisões testadas. Os primeiros perfis de Core, Gastro Oceânica e Rumo permitiam apenas leitura. Agora os perfis técnicos da raiz DEV permitem solicitar uma implementação com escopo obrigatório. As permissões de leitura, escrita e execução definem o limite do projeto. O cartão deve solicitar as permissões necessárias, e o ator e o agente precisam ter autorização. Os perfis em `app/.orbit/orbit.yaml` do Rumo e da Gastro Oceânica continuam em leitura. O desenvolvimento ocorre no Forge.

| Projeto técnico | Agente de implementação | Exemplo de caminho relativo ao projeto |
| --- | --- | --- |
| Workspace | `workspace-orchestrator` | `apps/api/src/runtime-identity.ts` |
| Forge | `forge-reconciler` | `apps/api/src/runtime-identity.ts` |
| Core | `core-maintainer` | `core-version.json` |
| Gastro Oceânica | `gastro-oceanica-developer` | `app/apps/api/src/runtime-identity.ts` |
| Rumo | `rumo-developer` | `app/apps/api/src/runtime-identity.ts` |

O exemplo indica a raiz de cada repositório. Para uma demanda real, selecione somente os arquivos que pertencem ao escopo do cartão. A criação desses perfis mantém os cartões existentes, os projetos em uso e as permissões de cada pessoa.

## Preparação dos projetos técnicos DEV

O supervisor produz um diretório de contexto privado de cada componente em `workspace/data/repository-context/<id>/<commit>`. A API do Workspace recebe o ID do componente e o commit, sem aceitar um caminho do solicitante. O Forge trabalha na árvore Git. O Workspace consulta os arquivos de contexto publicados pelo supervisor. O escopo de cada Card e o projeto de ambiente do quadro continuam obrigatórios.

1. Consulte `node control/scopes.mjs` para contar as configurações ativas por destino e identificar escopos que atravessam repositórios. A classificação usa os caminhos relativos ao projeto de origem de cada Card. Um único caminho inválido impede a conversão do conjunto. A classificação não altera configurações nem concede permissão de escrita.
2. Execute `node control/context-export.mjs` para verificar os descritores e `node control/context-export.mjs --write` para publicá-los em diretórios privados do Workspace. A fonte é o commit DEV. O recibo distingue hashes de origem e de entrega e registra as redações preventivas do filtro de segredos. O índice vigente só é publicado após conferir as referências. Um novo commit exige uma nova publicação.
3. Use `node control/project-bindings.mjs --inspect` para verificar os vínculos sem imprimir contas ou credenciais. O modo `--forge` cadastra pela API nativa somente os projetos técnicos ausentes. O modo `--workspace` exige a API de Workspace com o novo cadastro, configurada com `ORBIT_REPOSITORY_CONTEXT_ROOT` apontando para o diretório absoluto de contextos acima. O endpoint `POST /environment-management/repositories/:id/project` recebe somente `{"commit":"<SHA completo>"}`. Exige ROOT fora da simulação, `environments.manage`, `projects.write` e `ai.write`. O nome e o caminho são determinados pelo servidor.
4. Após a autorização operacional, use `node control/project-bindings.mjs --link` para acrescentar os cinco pares ao mapa local do Forge. Ambos os bancos devem ser de desenvolvimento, distintos, com titular ROOT verificado e coincidente. O comando preserva as entradas originais, rejeita conflitos e não liga o despacho. O reconciliador genérico não pode criar um projeto de execução dentro da cópia de contexto.
5. Com o Workspace DEV compilado, use `env -i PATH=/usr/bin:/bin HOME=/nonexistent node control/verify-queue.mjs --projects` para ensaiar dois cadastros simultâneos por componente em PostgreSQL privado. O controlador de Workspace e o serviço de fila do Forge são reais. A identidade, as permissões de teste e o transporte são simulados. O ensaio compara a leitura do checkout com a cópia entregue e não altera os quadros reais.
6. Execute `nice -n 15 node control/verify-composition.mjs dev` para compor os cinco commits em um diretório temporário e aplicar os verificadores de Forge e Core em sequência. Cada árvore deve corresponder ao seu commit. A composição usa dependências locais quando os manifestos e arquivos de lock coincidem. O comando não emite aprovação de produção.

O avanço de um projeto técnico não reescreve o histórico dos Cards. Demandas que cruzam repositórios exigem escopos coordenados por componente na mesma Feature Goal. Arquivos comuns do supervisor não são transferidos para branches de produto. Antes de ativar a fila operacional, revalidar a identidade dos projetos, o commit publicado, a equivalência do contexto e as verificações e permissões de cada execução.

## BIOS e promoções locais no Control

A BIOS estática continua sendo um relatório de leitura. No Control em `main`, somente o operador prepara pedidos de homologação. O formulário de promoção exige uma proposta válida da fila privada ou da entrega do Forge. A origem é local, em `127.0.0.1`. A interface não recebe URLs, caminhos, comandos Git ou chaves de assinatura. O Forge e o Control compartilham o coordenador físico do Core. Os processos supervisionados de promoção têm acesso restrito à atualização Git prevista no plano.

### Entrega do Forge ao Control

O Forge concilia a composição e executa a validação Forge → Core. O Control confere a entrega, coordena a atualização das branches e supervisiona a troca de tráfego. Core participa da validação sem executar um serviço. O modo de operação do supervisor não altera os ciclos de Rumo ou Gastro Oceânica.

- Para conferir a atualização da Orbita, use `node control/repositories.mjs --orbita hom`. Somente as revisões diferentes de Core, Forge e Workspace entram no plano, nessa ordem. Os demais produtos permanecem na revisão do destino. O comando `--set` mantém a análise global.
- A etapa do Forge no host executa `node tools/orbit/forge-delivery.mjs hom`. O teste combina os nativos DEV com os demais produtos de HOM. Para a etapa seguinte use `prod` após homologar. O teste combina os nativos HOM com os demais produtos de produção. A composição fica em uma árvore descartável. Uma falha não publica um novo resultado.
- Na transição, se o commit e a árvore inteira do produto independente ainda coincidirem com o registro de extração, o Forge verifica cada projeção e lock desse produto contra os pacotes canônicos daquela revisão Git. Confere também a integridade das fontes recuperadas. O relatório identifica os produtos e a revisão histórica em `extraction`. Um produto que já avançou usa as fontes atuais. As verificações de contratos entre produtos e os testes de Core continuam na composição candidata. A validação global de DEV e a sincronização de fontes continuam usando os pacotes atuais para todos.
- O adaptador publica `compatibility-hom.json` ou `compatibility-prod.json` em `~/.config/orbit/forge-releases`. A matriz inclui o supervisor e os cinco produtos. Para entregar a proposta já autorizada, a etapa de release do Forge envia o JSON completo pela entrada padrão de `node tools/orbit/forge-delivery.mjs --publish`. O adaptador confere destino, prazo, referências e plano e publica atomicamente `promotion-hom.json` ou `promotion-prod.json`. O diretório usa modo 0700 e os arquivos usam 0600. O relatório de compatibilidade sozinho não libera uma promoção.
- O Control lê essas propostas diretamente, sem exigir que o operador copie arquivos. A fila privada existente tem prioridade. A revisão e a aplicação conferem a autorização, a composição completa, a observação atual e a homologação quando aplicável. Uma mudança na matriz requer nova avaliação. A seleção de tráfego permanece exclusiva do Control.
- Para conferir a continuidade em ambiente isolado, execute `node --test --test-concurrency=1 control/repositories.test.mjs control/traffic-switch.test.mjs`. Confira que a promoção nativa preserva as outras branches, que as conexões abertas no Forge e no Workspace terminam pela versão anterior e que as conexões novas usam a versão candidata. O teste não altera serviços instalados.

#### Montagem automática da proposta no host do Forge

O serviço `orbit-forge-release@hom.path` observa a conclusão da compatibilidade e a chegada dos dados de release. O monitor acompanha também a pasta para detectar a substituição atômica de arquivos. O processo `orbit-forge-release@hom.service` verifica somente a etapa selecionada, preserva saídas idênticas e termina. Não mantém um worker consultando a fila. Para instalar na máquina pessoal, copie os dois modelos `control/orbit-forge-release@.*` para `~/.config/systemd/user/`, execute `systemctl --user daemon-reload`, `systemctl --user enable --now orbit-forge-release@hom.path` e `systemctl --user start orbit-forge-release@hom.service`. Use a última chamada para processar dados que já estavam no disco. A instância de produção fica desabilitada até a solicitação da versão homologada.

A troca acontece em `~/.config/orbit/forge-releases/`. Cada produtor grava um temporário em modo 0600 e o renomeia atomicamente. O Forge lê apenas as identidades públicas `approver.pem` e `supervisor.pem` do diretório irmão `control-identities`. Não precisa das credenciais de acesso ao Control.

1. Com `compatibility-hom.json` atual, o serviço calcula `request-hom.json` com o plano Git, as revisões, os arquivos alterados, o resumo do diff de cada componente e os identificadores das autoridades. O identificador do pedido é `fingerprint(request)` de `tools/orbit/generation-baseline.mjs`.
2. Para cada componente alterado, o Forge gera `source-<componente>-hom.json`. Esse manifesto de origem identifica o pedido, a compatibilidade, o supervisor, o commit anterior, a branch, a revisão, a árvore Git, os arquivos e o resumo das diferenças. Ele documenta as fontes e não aprova a entrega.
   A etapa de conciliação envia `reconciliation-<componente>-hom.json` com quatro campos. `source` recebe o `manifestSha256` da origem. `reconciliation` contém o corpo da conciliação global e as duas provas independentes verificadas por `verifyTransition`. `live` contém a observação atual e o Integration Gate da revisão. `expires` indica o limite em milissegundos desde a época Unix. O Forge usa o menor limite do conjunto, confere a matriz e monta os manifestos de release em memória. O campo `missing` identifica os componentes sem retorno para a origem atual.
   O formato anterior `candidate-hom.json` continua aceito e tem precedência quando corresponde ao pedido. Seus campos são `request`, `expires` e `members` na ordem do plano, cada um com `manifest` e `live`. Os dois formatos exigem as mesmas verificações de conteúdo e validade antes da revisão.
3. O processo monta `review-hom.json`. O aprovador e o supervisor avaliam a mesma proposta de forma independente. Cada responsável fornece `approver-hom.json` ou `supervisor-hom.json` com `review` igual a `fingerprint(review)`, a prova do campo `intent` em `intent` e as provas das observações em `observations`, por identificador de componente. Cada prova usa o contrato existente de `verifyProof`. Nenhum segredo entra nos arquivos.
4. O Forge valida as respostas e o plano corrente, monta a proposta individual ou coordenada e publica `promotion-hom.json` uma única vez. O Control refaz as verificações operacionais quando o operador confirma. O serviço não executa promoção, mudança de tráfego ou push.

Confira `systemctl --user status orbit-forge-release@hom.path` e `journalctl --user -u orbit-forge-release@hom.service -n 10`. Os estados `awaiting-compatibility`, `awaiting-reconciled-components` e `awaiting-decisions` distinguem o resultado de compatibilidade, os manifestos com dados de execução e as decisões pendentes. `delivered` e `already-delivered` indicam entrega ao Control. Para validar com dados descartáveis, execute `node --test --test-name-pattern='via forge' control/repositories.test.mjs`.

No modo `local-owner`, **Preparar homologação** reúne as diferenças de DEV para HOM. Enquanto houver mudanças nativas, o pedido cobre apenas a Orbita. Depois disso, os demais produtos seguem seus próprios ciclos. O Control calcula o plano a partir do Git, confere os checkouts e a composição DEV, inclui os identificadores públicos dos revisores e vincula o pedido à observação do host. O formulário envia apenas o identificador da seleção por `POST /prepare-hom`. Um único produto recebe um plano individual. O conjunto segue a ordem das dependências nativas.

O arquivo `~/.config/orbit/control-git/hom-requests/<id>.json` fica no host em modo 0600. Em **Referências Git e bancos**, **Baixar pedido** usa `GET /v1/hom-requests/<id>` após reconferir o plano. O emissor pode ler a cópia local. O pedido tem `approved` e `activated` falsos. Não publique esse arquivo em `pending.json`. A fila continua reservada às propostas assinadas. Use **Verificar aprovação** após a resposta do emissor. O botão de homologação envia a confirmação explícita junto com o identificador e a prova da sessão. A confirmação de produção exige também a caixa de seleção. Uma edição sem commit no supervisor ou em um checkout DEV ou HOM do conjunto impede a preparação e o download até a revisão.

Para reproduzir o ensaio, use as dependências já instaladas do Forge, sua API compilada, Git, PostgreSQL nativo e Python. Execute na raiz como usuário sem privilégios.

```sh
env -i PATH=/usr/bin:/bin HOME=/nonexistent node --test --test-concurrency=1 control/*.test.mjs
```

O ensaio cria repositórios e bancos efêmeros, abre uma porta local temporária e envia uma confirmação de formulário por HTTP. Confira os casos de concorrência, assinatura, observação vencida, proposta alterada, origem indevida, confirmação única e recusa de produção sem prova de HOM. O teste não usa as credenciais operacionais.

### Contrato do host

- A instalação autorizada fornece `~/.config/orbit/control-git/` em modo 0700 e dois arquivos JSON em modo 0600, pertencentes ao usuário do serviço e sem links. O supervisor não cria credenciais nem assina propostas.
- Em `settings.json`, configure `port` local acima de 1023, `approver` e `supervisor` como chaves públicas Ed25519 distintas em PEM SPKI, `credentials.operator` e `credentials.observer` como segredos aleatórios independentes de 32 bytes em hexadecimal minúsculo. A seção `coordination` declara `host`, `port`, `database` e `user` para coordenação por socket local. O diretório padrão é `/var/run/postgresql`. O perfil nativo do Forge descrito abaixo também é aceito. A consulta de disponibilidade e as travas não exigem acesso a tabelas de produto.
- O emissor autorizado publica atomicamente em `pending.json` um vetor com até dez objetos. Cada objeto traz `intent`, `approval`, `control`, `manifest` e `witness`. O intent vincula plano, estágio da autoridade, hash do manifesto, hash da prova de homologação quando aplicável e validade. As duas assinaturas cobrem o mesmo intent. O manifesto inclui a conciliação global assinada. O campo `witness` leva uma segunda dupla de assinaturas sobre `body` no formato `orbit.control-observation/1`, vinculando operação, componente, destino, release, revisão do supervisor, composição e observação de saúde de até 60 segundos. Veja a montagem de laboratório em `control/repositories.test.mjs`. Na instalação real o estágio da autoridade é `prod`, inclusive para promover a HOM.
- `node control/native-promotions.mjs --check` verifica a configuração, a composição inicial, a árvore do supervisor e o formato geral da fila sem abrir porta. A falta de provisionamento resulta em saída 1. A validação de cada proposta ocorre na consulta e na aplicação. Somente após homologação e autorização específica do Control, `node control/native-promotions.mjs --serve` inicia o processo em primeiro plano. Uma alteração de configuração, revisão ou composição exige recarregamento.
- No endereço local informado pelo processo, autentique-se como `observer` para consultar as quinze referências ou como `operator` para conferir a origem, o destino e a validade. Confira os commits e confirme a promoção local. Para produção, marque também a caixa de confirmação. A confirmação do formulário vale por até um minuto. Recarregue a página se vencer. A API oferece `GET /v1/repositories` e `POST /v1/promotions`. A escrita exige Bearer do operador, cabeçalho `X-Orbit-Control: 1`, JSON com apenas `operation` e `confirm` igual a `true`, sem origem de navegador.
- O recibo privado `orbit-promotion-<operação>.json` pertence ao repositório bare do produto. Repetir a mesma aplicação com recibo íntegro e destino inalterado devolve o recibo. Se houver `orbit-promotion.pending`, suspenda a promoção desse componente e confira propriedade, branches e árvore com o responsável antes de reconciliar. Não remova marcadores automaticamente. A operação não dispara push, implantação ou reinício.

### Preparação local da primeira instalação

O usuário do serviço executa o instalador fora do processo do supervisor. O diretório `~/.config/orbit` deve ser privado (0700), sem links e fora de árvores Git. O instalador usa GNU `mv` com `--no-copy` e `--update=none-fail` para publicar a pasta inteira sem substituir um destino existente.

1. Execute `node scripts/provision-control-git.mjs --prepare`. A pasta `~/.config/orbit/control-git-setup/` recebe uma fila `pending.json` vazia. Repetir a preparação preserva os arquivos. Se já existir `control-git/`, confira a instalação existente com `node control/native-promotions.mjs --check`.
2. Para o perfil nativo do Forge, execute `node control/native-promotions.mjs --check-peer`. Com o resultado `verified`, use `node scripts/provision-control-git.mjs --configure <aprovador.pem> <supervisor.pem>` com os caminhos dos dois arquivos públicos fora da pasta de preparação. O instalador cria `settings.json` em modo 0600, escolhe a porta local 19035 e gera os dois segredos de acesso. Ele recusa sobreposição. Para outro perfil autorizado, o responsável pela instalação fornece o arquivo com os campos do contrato acima. Mantenha as chaves privadas de assinatura com os respectivos emissores. Não passe credenciais por argumentos, mensagens ou arquivos do projeto.
3. Execute `node scripts/provision-control-git.mjs --inspect`. Confira separadamente com cada autoridade o SHA-256 hexadecimal da sua chave pública SPKI em DER. Para obter esse valor a partir do PEM público original, use `openssl pkey -pubin -in publica.pem -outform DER | sha256sum`. A ordem é aprovador e depois supervisor.
4. Após a conferência independente, execute `node scripts/provision-control-git.mjs --install <sha256-aprovador> <sha256-supervisor>`, substituindo os dois parâmetros pelas impressões confirmadas. A publicação exige somente os dois arquivos esperados e a fila vazia. Confira o resultado com `node control/native-promotions.mjs --check`. A instalação não abre porta, testa o banco ou aprova promoções.

Para testar com chaves temporárias e diretórios descartáveis, use `node --test scripts/provision-control-git.test.mjs`.

### Consulta independente da BIOS

O cadastro usa dois pares Ed25519 separados. O operador mantém a chave do aprovador cifrada com `systemd-creds` no escopo do seu usuário. A chave do supervisor pertence a uma conta de serviço sem login, em diretório privado. A configuração Git recebe apenas as chaves públicas de assinatura e os dois segredos de transporte. Cada identidade precisa de recuperação própria fora do Git. A credencial cifrada vinculada ao host não é um backup portável. Cadastrar uma identidade não emite uma assinatura de promoção.

Execute `scripts/control-observe.sh --check-host` como usuário da BIOS para conferir a instalação em uma porta temporária. O comando usa o Git local, Node e o Landlock do Linux via `setpriv`. O processo verifica a recusa de leitura da fila e, quando presente, da credencial cifrada do aprovador. Consulta a BIOS com o perfil de observador e a API com o perfil de operador, exige 401 sem autenticação e 403 nas duas rotas de promoção e compara as 16 referências antes e depois. Confira `authenticatedRoles: 2`, `writeRoutesDenied: 2`, `inboxAccess: false` e `listening: false`.

Para servir a consulta, use `scripts/control-observe.sh --observe`. A BIOS atende em `http://127.0.0.1:19035/` na configuração inicial. Use o usuário `observer` e o valor local de `credentials.observer` do arquivo privado `settings.json`. A página deve mostrar “Somente leitura” com os cinco produtos e suas branches. Os recibos de bancos são lidos como arquivos. A consulta funciona sem iniciar o Forge, o Workspace, o gerenciador de promoções ou uma conexão ao PostgreSQL. O lançador restringe a leitura ao sistema, ferramentas, dados Git, configuração e recibos necessários. A proteção de arquivos desse processo não isola outros programas da conta do operador.

Para executar em uma unidade transitória de usuário a partir da raiz, use `systemd-run --user --unit=orbit-control-bios --collect -p NoNewPrivileges=yes -p UMask=0077 "$PWD/scripts/control-observe.sh" --observe`. Confira o estado com `systemctl --user is-active orbit-control-bios.service`. A consulta e o modo operacional reservam a mesma porta. Uma futura mudança de modo exige encerrar a consulta e validar a autoridade de produção. Uma substituição de configuração ou de recibos pode exigir recarregar a unidade para reconhecer os novos arquivos.

### Coordenação no host do Forge

Neste host, o Forge usa o PostgreSQL nativo em `~/.local/share/orbit-dev-postgres/socket`, porta 5433 e banco `orbit_native_dev`. O Control usa o papel dedicado `orbit_control_git`, autenticado por `peer` somente nesse banco. O mapa local `orbit_control_local` vincula o usuário do serviço ao papel. As regras específicas recusam conexões desse papel a outros bancos e via TCP. O papel inicia em modo de leitura, sem senha, associação a papéis de administração ou privilégios em tabelas de produto.

O modo `--check-peer` confere a identidade local, a propriedade do socket, o papel, o banco, os privilégios e uma trava consultiva liberada ao fim da transação. A verificação pode ser executada antes da entrega das chaves. O modo `--serve` também verifica a conexão configurada antes de abrir a porta. As credenciais da BIOS permitem acessar a interface. A promoção ainda exige o manifesto, as provas e as assinaturas do aprovador e do supervisor sobre a mesma operação.

### Revisão das fontes para homologação

Execute `node scripts/p06-replay.mjs` e `node scripts/p06-replay.mjs --dev` com o histórico completo disponível. O programa original do commit `c6a43b38` é lido do Git e conferido contra o SHA-256 registrado em P06. O primeiro ensaio exige a reprodução exata do JSON histórico. Na segunda leitura, a ferramenta usa os arquivos físicos atuais do conjunto escolhido e refaz a análise das importações e dos registros. Apenas as posições de linha dos registros atuais podem mudar. O resultado deve indicar 29 grupos, quatro candidatos, quatro módulos e o mesmo hash de referência. A opção `--print` emite o detalhe atual. Os recibos de P06 e P07 permanecem intactos. A verificação histórica não representa aprovação operacional.

Com a árvore limpa, use `node control/hom-review.mjs <pasta-do-pacote> <sha256-do-índice>` para revisar o conjunto DEV → HOM. O comando compara o plano e as referências do backup com as seis origens Git, verifica os arquivos de evidência de DEV e monta as cinco árvores em uma área descartável. O inventário inclui o código do Control em `main` e as quinze branches de produto. A revisão registra o hash do plano, a composição, os contratos, as dependências e os impedimentos observados. Mantenha o relatório em diretório privado, fora da fila de aprovação.

Confira `compatibility.sameSupervisor` e `compatibility.sameTree`. Se algum valor for falso, o recibo atesta a composição anterior. É preciso comparar as entradas afetadas e renovar os testes pertinentes antes de atribuir o resultado à nova composição. O relatório sai sem assinaturas, com `approved: false` e `activated: false`. O procedimento não move branches, não atribui saúde ao ACM e não entrega a autoridade de produção ao supervisor.

### Identificação da versão estável

Execute `node control/stable-release.mjs` com a árvore limpa. O campo `targets` identifica o supervisor e as cinco fontes selecionadas pelo catálogo ativo. Em `monorepo`, os produtos ainda usam subárvores de `orbit/main`. Em `separate`, cada checkout precisa pertencer ao Git externo do produto e à branch de produção prevista. A lista `production` compara as referências de produção com os arquivos versionados em uso. `sameSourceTree` indica igualdade entre árvores Git. A identificação do artefato carregado exige evidência independente.

Para incluir essa conferência na revisão de HOM, acrescente `--stable` após a pasta e o SHA-256 em `node control/hom-review.mjs`. Sem essa opção o ensaio continua offline. A verificação online consulta oito portas locais, confere as identidades dos processos e retorna o resumo `hosts`. Uma troca de processo invalida a observação anterior. Core permanece uma referência de código.

O emissor autorizado pode fornecer `~/.config/orbit/control-git/stable-release.json`, privado, com permissão 0600. O campo `receipts` recebe os manifestos globais `global-reconciled` com assinaturas separadas de aprovação e Control. O registro `registry` deve coincidir com o calculado pelo supervisor. Cada uma das seis entradas de `releases` usa `id`, `repository`, `branch`, `commit` e `tree` de seu alvo, com versão, tag anotada local, artefato, contratos, migrações, scaffold e saúde verificada. Não use uma tag de backup como prova de implantação.

O campo `observation` contém `body`, `approval` e `control`. Os dois responsáveis assinam o mesmo corpo após conferir os artefatos carregados. O corpo usa o esquema `orbit.stable-observation/1`, estágio `prod`, `registry`, `hosts`, hash do manifesto em `manifest`, sequência em `sequence`, horário em milissegundos em `checkedAt`, `supervisor` com `commit` e `healthy`, e `artifacts` com o SHA-256 de cada artefato por identificador. A observação vence em 60 segundos. Sem evidência válida, a revisão mantém a pendência. Mesmo quando a versão é identificada, a autoridade operacional, o ACM e a autorização de promoção seguem independentes.

### Control na máquina do proprietário

Em uma instalação pessoal, o proprietário pode definir o campo opcional `authority` como `local-owner` em `~/.config/orbit/control-git/settings.json` (0600, diretório 0700). Preserve as demais configurações. Somente o arquivo privado do host seleciona esse modo. O Control atende em `127.0.0.1` e mantém os perfis de operador e observador. Não exige `stable-release.json` para iniciar ou revisar HOM. A conferência identifica a origem Git e os processos. A versão do artefato em execução permanece sem atestado.

1. Com a árvore limpa e os serviços ativos, execute `node control/native-promotions.mjs --check-handover`. Confira `authority` igual a `local-owner` e `coordination` igual a `verified`. O identificador `handover` vincula a revisão, o catálogo e os oito processos. Uma mudança de revisão, configuração ou processo exige nova conferência e reinicialização do Control.
2. Instale a unidade com `install -m 0644 control/orbit-control-local.service ~/.config/systemd/user/` e `systemctl --user daemon-reload`. Se a BIOS de consulta ocupar a mesma porta, execute `systemctl --user disable --now orbit-control-bios.service` para que ela também deixe de disputar a porta no próximo login. Execute `systemctl --user enable --now orbit-control-local.service`. Confira **Controle local** no painel autenticado. Mantenha uma única unidade habilitada para essa porta.
3. A revisão de HOM com `--stable` usa a opção do proprietário. Para cada proposta, as duas autoridades continuam assinando a conciliação, a intenção e a observação da operação. Informe o identificador local em `live.observed.control.handover` e o commit do supervisor em `live.observed.baseline` e `live.observed.control.commit`. A origem e a sequência da conciliação continuam vinculadas à proposta. A promoção exige confirmação no Control.
4. Para reverter, aguarde o fim de qualquer operação, execute `systemctl --user disable --now orbit-control-local.service`, remova somente `authority` e volte à BIOS de consulta ou ao fluxo assinado. O Control recusa novas operações se a configuração mudar durante a sessão.

### Inicialização do Control e transferência de autoridade assinada

A BIOS funciona antes de existir uma versão certificada. A unidade de usuário `control/orbit-control-bios.service` usa o checkout em `%h/projetos/orbit`. Ela inicia a consulta em cada sessão do usuário e limita as tentativas de reinício. A instalação de referência usa `install -m 0644 control/orbit-control-bios.service ~/.config/systemd/user/` e `systemctl --user enable orbit-control-bios.service`. Se a unidade transitória estiver ativa, use `--no-reload` no comando de habilitação e preserve a instância atual até a próxima sessão. O serviço de consulta não recebe chaves privadas, acesso à fila ou autorização de escrita.

1. Confira `scripts/control-observe.sh --check-host`, `node control/native-promotions.mjs --check` e `node control/native-promotions.mjs --check-peer`. A sessão do Control independe da autenticação da interface do Workspace.
2. Com o backup verificado da revisão atual, execute `node control/bootstrap.mjs --request <pasta-do-backup> <sha256-do-índice>`. Guarde a saída em área privada. O pedido vincula os dois identificadores de chave pública, as seis fontes estáveis, as oito portas observadas por hash, o plano para HOM e os cinco commits DEV. A conferência recusa backup ou plano divergente. O pedido é informativo e nunca entra em `pending.json`.
3. O emissor de releases deve confirmar os artefatos efetivamente carregados e as tags anotadas. Para a primeira transferência, as duas autoridades incluem `supervisor.handover` igual a `orbit.control/git-and-traffic/1` no corpo da observação estável antes de assinar. A estrutura de `stable-release.json` está descrita acima. A ausência do campo preserva a certificação existente sem atribuir autoridade. O processo do Control só verifica as duas assinaturas.
4. Execute `node control/native-promotions.mjs --check-handover` com a observação de até 60 segundos. O comando verifica o vínculo com a revisão, a certificação, a transferência e o papel de coordenação sem abrir porta. O valor `handover` é o identificador da observação assinada. Use-o em `live.observed.control.handover` em cada testemunho assinado, mantendo o manifesto e a sequência da versão certificada.
5. Após a autorização da troca, retire a BIOS de consulta da porta antes de iniciar `--serve` nessa mesma porta. Mantenha os produtos ativos. A inicialização revalida a observação. Substituir ou retirar o registro privado revoga novas operações daquela instância. Para voltar ao modo de consulta, encerre o processo de administração após a drenagem e inicie a unidade da BIOS. Não remova marcadores de operações interrompidas.

### Preparação e conferência pelos emissores

Use o mesmo pacote e SHA-256 do pedido de transferência. Execute os comandos na raiz limpa do supervisor, com Node 24. Guarde entradas e saídas em uma pasta privada 0700 e use arquivos 0600. O utilitário consulta o host e as chaves públicas locais. Ele não recebe chaves privadas, não cria tags, não assina, não instala o registro e não inicia a promoção.

1. Execute `umask 077` e `node control/release-exchange.mjs --template "$backup" "$pin" > "$dir/fontes.json"`. O emissor confere os seis alvos, os processos e os artefatos carregados. Preenche a sequência da release e os campos nulos de cada alvo com a versão, tag anotada, hashes SHA-256 e estado de saúde verificado. Se não puder comprovar a versão carregada, preserve os campos em aberto. Uma substituição de processo exige atualizar a coleta.
2. Execute `node control/release-exchange.mjs --manifest "$backup" "$pin" "$dir/fontes.json" > "$dir/manifesto.json"`. Cada autoridade valida o conteúdo, recalcula o digest de `manifest` com `fingerprint` e assina os bytes UTF-8 do digest hexadecimal usando Ed25519. O emissor reúne `manifest`, `approval` e `control` em `recibo.json`. Cada autoridade entrega `digest` em hexadecimal e `signature` em base64.
3. Execute `node control/release-exchange.mjs --observe "$backup" "$pin" "$dir/recibo.json" > "$dir/observacao.json"`. Para solicitar também a transferência, acrescente `--handover` antes do redirecionamento. A opção é explícita e o corpo assinado determina a delegação. Os emissores conferem a observação ao vivo e assinam o digest de `body` pelo mesmo procedimento. Automatize a coleta com os dois emissores independentes para respeitar a janela de 60 segundos.
4. Monte `stable-release.json` com `receipts` contendo o recibo e `observation` contendo `body`, `approval` e `control`. Execute `node control/release-exchange.mjs --check "$backup" "$pin" "$dir/stable-release.json"` antes da instalação pelo emissor autorizado. Confira `expires` e `handover`. Uma observação vencida exige nova coleta e novas assinaturas. A conferência definitiva permanece em `--check-handover`.

### Conectividade por operação

Uma implantação local sem uso de provedor pode prosseguir com ACM indisponível quando a análise do Forge declara `connectivity: "local-only"` na política e na conciliação global assinada e o testemunho assinado confirma o mesmo valor em `live.observed.connectivity`. Omita `acm` nessa observação ou declare `acm.required` falso. O campo `files` precisa identificar os arquivos da mudança. Alterações em provedores, ACM, túneis ou OAuth exigem conectividade saudável mesmo com uma declaração local. A mudança isolada de um teste de política de provedor não altera sua implementação.

Sem as duas declarações ou em caso de indicação de dependência, continua obrigatória a observação de ACM saudável. A regra vale para o avanço de branches e para a troca de tráfego. O inventário geral informa a situação do ACM. A decisão ocorre ao conferir cada release. Este fluxo preserva o Integration Gate, a homologação do artefato, os controles de saúde, os recibos e a aprovação explícita para a produção.

### Promoção coordenada de componentes

Quando várias branches precisam avançar juntas para manter as versões compartilhadas compatíveis, execute `node control/repositories.mjs --set hom` para obter o plano DEV → HOM. Para HOM → produção use `--set prod`. A consulta só lê as referências. A promoção individual continua disponível para mudanças independentes.

O plano `orbit.product-promotion-set/1` inclui todas as branches com alterações, suas árvores, a matriz inicial, os passos e a matriz final. Confira a ordem de avanço de Core, Forge e Workspace antes dos demais produtos. Um conjunto exige pelo menos dois avanços. Para HOM, a instalação operacional confere também os cinco commits de DEV com `control/verified-dev.json`.

O emissor autorizado registra uma proposta em `pending.json` com os campos abaixo.

- `intent` contém `stage`, `plan`, `expires` e `releases`. Cada entrada de `releases` segue a ordem de `plan.steps` e contém `component`, `release` com o hash do manifesto individual e `homolog` com o hash do recibo de homologação para produção ou `null` para HOM.
- `approval` e `control` são as assinaturas independentes do `intent` completo.
- `manifests` contém os manifestos individuais na mesma ordem. Todos os GRGs assinados devem atestar a mesma matriz final de commits, artefatos e evidências.
- `witnesses` contém uma observação assinada por componente, indexada por seu identificador. Cada observação vincula o hash do mesmo `intent`, o componente, a versão, o destino e o estado vivo. As exigências de manutenção continuam valendo para cada checkout de produção montado.

Na BIOS, confira os commits e a ordem antes de confirmar o conjunto. O Control valida todas as propostas antes da primeira escrita e volta a verificar a autorização, o estado observado, as branches e a coordenação física de cada passo. Cada repositório avança separadamente. Uma interrupção pode deixar parte das branches atualizada. Enquanto existir `.git/orbit-promotion-set.pending`, as promoções ficam suspensas para revisão. Confira o plano, os recibos de cada repositório e as árvores reais com o responsável. Preserve o marcador e os commits. No sucesso, o diário passa a `.git/orbit-promotion-set-<operação>.json`. A publicação remota e a implantação são operações separadas.

Para testar sem alterar os repositórios reais, execute `node --test control/repositories.test.mjs`. Os ensaios usam bancos e repositórios descartáveis e verificam os dois saltos, assinaturas, expiração, interrupção parcial e confirmação pela API.

### Conferência dos Cards de um único produto

Use `node control/scopes.mjs --compare` depois de verificar a publicação dos contextos. A consulta do Workspace é somente leitura. Para os Cards classificados como `same-product`, o comando compara a árvore de origem e a DEV, os bytes e a permissão de execução dos arquivos, o diretório de trabalho, os perfis, as políticas e as verificações obrigatórias. As contagens de arquivos são por configuração. Um arquivo ausente nas duas árvores requer revisão como novo caminho. Arquivos acima de 2 MiB, links e leituras incompletas não contam como equivalentes.

O campo `reasons` agrega diferenças por produto. `checks-changed` indica que a mudança de projeto alteraria as verificações obrigatórias. `scope-setting-changed` identifica diferença na declaração do perfil. O Core continua exigindo um escopo explícito na execução. Preserve os projetos originais até compatibilizar as verificações, o contexto e a autorização do ator. A comparação não aprova o despacho. Execute `node --test control/scopes.test.mjs` para validar a classificação e o tratamento de divergências.

### Revisão por cartão

Execute `node control/scopes.mjs --review` na raiz do supervisor. A consulta usa o Workspace de desenvolvimento em modo de leitura, os cinco DEV limpos e os contextos verificados. Abra o HTML privado indicado por `path`. O arquivo fica fora dos repositórios, em `../orbit-repositories/`, com acesso somente pelo titular local. Contém códigos e links de cartões, nomes de arquivos, diferenças de configuração e revisões. Não publique esse arquivo. Os links usam o Workspace local na porta 3000 e exigem a sessão normal do operador.

1. Confira as referências de main e DEV. A página é uma fotografia. Gere outra após mudanças nos projetos, cartões ou branches. O nome deriva do conteúdo e uma repetição idêntica preserva o arquivo.
2. Use os atalhos no topo para revisar os cartões que citam cópias geradas sem incluir a fonte canônica. Expanda cada linha e confira o pacote, o arquivo relativo ao repositório e o caminho da fonte relativo à raiz. O catálogo de pacotes compartilhados e os locks determinam a origem de cada cópia. Contagens de caminhos são por cartão.
3. Confira o projeto de prompt que o cartão escolhe ou herda do quadro, separadamente do projeto de execução. A diferença entre eles pode ser intencional. Mudar o padrão do quadro também afeta cartões sem execução habilitada.
4. Em um projeto de contexto já publicado, a verificação exige o componente do quadro e a publicação exata do commit. Os caminhos permanecem relativos à raiz DEV. A classificação simples sem verificação retorna `unchecked-context`. A verificação não concede autoridade ao Forge e não amplia o escopo.
5. Rode `node --test --test-concurrency=1 control/scope*.test.mjs` para verificar classificações, divergências, acesso aos arquivos e renderização sem scripts.

## Remotes privados dos produtos

O manifesto do supervisor registra a URL aprovada de cada componente. O recibo de extração e o arquivo de lock continuam com os remotes vazios da montagem inicial. O supervisor conserva seu próprio `origin`. DEV e HOM compartilham um único `origin` por produto.

Após publicar os produtos, execute `node control/product-remotes.mjs --verify`. A consulta compara o cadastro autenticado do Workspace, o manifesto, as URLs de leitura e escrita e as três branches de cada produto no GitHub com os commits locais. O resultado deve indicar `branchesVerified: 3` em cada uma das cinco linhas. A consulta recusa repositórios vazios, branches extras ou ausentes e mudanças locais durante a conferência. Ela não cria repositórios nem altera referências.

Para SSH, o Control respeita o perfil local `core.sshCommand` do repositório em `../orbit-repositories` no formato `ssh -F /dev/null -i ~/.ssh/NOME -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=8`. Sem perfil local, usa o SSH padrão em modo não interativo. Se houver outro formato, o comando recusa a operação. Antes de criar um destino privado, confira se a identidade daquele repositório corresponde à conta proprietária.

1. Use `node control/product-remotes.mjs --inspect` para comparar o Git local, o manifesto e a configuração autenticada do Workspace local. Uma divergência de branch, ambiente ou URL interrompe a operação. Os indicadores booleanos mostram se existe configuração em cada camada.
2. Com o GitHub CLI autenticado na conta proprietária, use `node control/product-remotes.mjs --prepare CONTA ssh`. Para HTTPS substitua `ssh` por `https` em ambas as etapas. A conta deve coincidir com o login do CLI e o transporte Git deve conseguir consultar os destinos. O comando cria somente repositórios privados ausentes, com o nome do componente. Recusa conflitos, forks, alvos arquivados, repositórios sem permissão de escrita e referências externas divergentes. Antes de criar o primeiro destino, o supervisor confere os cinco nomes, possíveis reescritas de URL pelo Git e as referências dos repositórios encontrados. Para criar destinos privados por SSH, a chave precisa identificar a conta proprietária. Para destinos existentes, uma chave de colaborador com acesso continua válida. Um erro durante a criação pode deixar repositórios privados vazios já criados. A repetição verifica esses destinos antes de prosseguir.
3. Revise o diff de `orbit.composition.json` e versione a configuração aprovada em main. Use `node control/product-remotes.mjs --apply CONTA ssh` para adicionar cada origin e registrar a URL via API do Workspace. Confira `--inspect` e a página `/repositories`. Repetir o comando preserva as entradas coincidentes. A configuração não transfere histórico, ativa automações nem promove branches.
4. Para validar sem contato externo, execute `node --test --test-concurrency=1 tools/orbit/composition-manifest.test.mjs tools/orbit/repository-extraction.test.mjs control/product-remotes.test.mjs`. Os testes usam repositórios temporários, respostas simuladas e as cinco identidades do catálogo.

## Cadastro pela API do Workspace DEV

Na raiz do supervisor, execute `nice -n 17 node control/verify-workspace-api.mjs` com Linux, Node 24, PostgreSQL local e as dependências do Workspace DEV instaladas. Os cinco commits precisam coincidir com o recibo DEV e seus contextos já publicados. A verificação compila a API em diretório temporário e usa um banco descartável, duas contas de teste e uma porta de loopback escolhida pelo sistema. Não usa o login do operador. O despacho fica desativado durante o ensaio.

Confira as cinco branches DEV no resultado. O membro comum deve receber 403. O administrador deve conseguir gravar os remotes e as branches do manifesto, vincular cada contexto e repetir o cadastro sem duplicar o projeto. A API deve recusar credenciais na URL, destino DEV igual à produção, caminho fornecido pelo cliente e commit desatualizado. A verificação também confere o ator da atualização no banco.

O Workspace usa `workspace/data/config/` dentro do diretório de dados privado de cada etapa para o relatório de compatibilidade e o marcador de manutenção. Confira `isolatedReport` e `maintenanceVerified` verdadeiros. O segundo resultado exige 503 durante a manutenção e login bem-sucedido depois de remover o marcador temporário. O resultado `activated: false` identifica o ensaio. Para conferir o cadastro no ambiente em uso, prossiga com a verificação dos vínculos.

## Vínculo da publicação DEV

Execute `node control/project-bindings.mjs --preflight` antes do cadastro. Esse modo consulta os dois bancos de desenvolvimento em leitura, exige os cinco destinos do Forge, confere os contextos publicados e mostra quais origens, pares e commits ainda faltam. Uma linha com `workspace: false` significa que o cadastro da origem continua pendente. O cadastro pelo supervisor e o vínculo exigem os cinco DEV limpos, na composição validada em `control/verified-dev.json`, e ambos os arquivos de configuração e evidência iguais aos de main.

Em seguida, execute `node control/project-bindings.mjs --check-registration`. O supervisor autentica a conta local no Workspace estável e compara o catálogo completo com o manifesto, incluindo ambientes, caminhos, branches e remotes. Envia `{}` à rota comum de cadastro, sem fornecer commit ou caminho. O resultado `route-not-found` (404) indica que a rota está indisponível. Preserve os vínculos existentes e aguarde a versão aprovada do Workspace. O resultado `invalid-input-rejected` (400) confirma apenas a rejeição do pedido incompleto. A validação dos contextos pelo serviço acontece no cadastro autorizado.

Os modos `--workspace` e `--link` conferem o catálogo antes do primeiro cadastro ou vínculo e novamente antes de concluir a verificação dos projetos. Se o catálogo mudar durante o cadastro, confira as origens já criadas com `--preflight`. Cada cadastro é independente e pode ser retomado na mesma revisão. O supervisor preserva o mapa em caso de divergência.

O modo `--link` de `control/project-bindings.mjs` publica também `../orbit-repositories/dispatch.json`. O arquivo é privado, somente leitura, e vincula cada projeto de origem a um único projeto do Forge, componente, branch e commit. O mapa antigo permanece disponível para consultar execuções históricas. Depois que DEV avançar, publique o contexto do novo commit e cadastre o novo projeto de origem antes de atualizar os vínculos. Não atribua outro commit ao identificador antigo. Revalide os escopos e as verificações de cada Card antes de trocar o projeto.

O supervisor grava primeiro os vínculos privados e só acrescenta os projetos ao mapa após nova conferência. As gravações são separadas. Se o mapa mudar durante a operação, preserve a edição concorrente e confira `--preflight`. É possível encontrar `pinned: true` com `linked: false`. Revise os conflitos e repita `--link` com os mesmos pares antes de ativar o despacho. O comando não reinicia o Forge.

### Verificação do commit pelo Forge

Na branch Forge DEV a validação das projeções usa o Core do mesmo estágio. No host do Forge, quando o despacho está habilitado, cada autorização do Workspace é conferida com a execução na fila, o par de projetos, o caminho, a composição, a branch e o commit da publicação privada. A conferência se repete sob a coordenação de escrita. Uma referência DEV que avançou antes da primeira autorização também impede o uso do contexto anterior.

Com as APIs de Workspace DEV e Forge DEV compiladas e os contextos publicados, execute `env -i PATH=/usr/bin:/bin HOME=/nonexistent node control/verify-queue.mjs --pinned`. O ensaio cria checkouts descartáveis dos cinco commits e bancos temporários. Primeiro tenta uma autorização com projeto de destino incorreto. Depois aplica os vínculos de teste e confere três autorizações por execução e os hashes dos cinco arquivos. Compare com o resultado de `--projects` para verificar as leituras nas montagens originais. Identidades e transporte de autorização são simulados. O arquivo operacional de vínculos não é usado nem substituído pelo teste.

### Teste dos gateways assinados

Com as mesmas pré-condições de `--pinned`, execute `env -i PATH=/usr/bin:/bin HOME=/nonexistent nice -n 16 node control/verify-queue.mjs --signed`. Os clientes e manipuladores HTTP das duas APIs DEV usam duas portas efêmeras em 127.0.0.1, uma chave descartável e tabelas de nonces em bancos temporários. O teste exige HTTP 401 nos dois caminhos sem assinatura, 403 no envio de projeto não mapeado e recusa de um vínculo com projeto de destino incorreto. Cada linha deve indicar `verified`, `signedEnqueue` e `signedRead` verdadeiros e três autorizações do worker, além da autorização no envio. O hash da leitura deve coincidir com o da publicação de contexto. Os serviços de gateway, mapeamento de projetos, fila, coordenador e executor de leitura são reais. O teste fornece as permissões, a disponibilidade de IA e o snapshot autorizado do cartão por fixtures. Nenhum serviço instalado recebe requisições neste ensaio.

Para conferir o isolamento, rode `env -i PATH=/usr/bin:/bin HOME=/nonexistent nice -n 16 node control/verify-queue.mjs --goals`. O ensaio cria um cartão por componente em PostgreSQL descartável e passa pelo Workspace, pelos gateways assinados e pelo worker do Forge. Uma função determinística substitui a chamada ao provedor. Cada proposta altera um arquivo em uma branch privada. O teste confere o recibo do Goal, o manifesto, a revisão e o escopo, além da integridade do DEV.

Confira cinco resultados com o agente do quadro, cinco autorizações cada e `isolatedWrite` e `devUnchanged` verdadeiros. Confira também `missingPermissionRejected`, `emptyScopeRejected` e `staleFacetRejected`. Esses campos registram a recusa do pedido sem permissão de escrita, do escopo vazio e da revisão de Desenvolvimento alterada durante a espera. O ensaio usa uma conta local de teste, sem consultar o provedor ou ativar o despacho operacional.


### Teste com cartões e revisões do Workspace

Com as mesmas APIs DEV compiladas e contextos de `--signed`, execute `env -i PATH=/usr/bin:/bin HOME=/nonexistent nice -n 17 node control/verify-queue.mjs --cards`. O teste aplica o schema e as migrações do Workspace em PostgreSQL descartável. Cadastra os cinco pares em arquivos temporários e cria um quadro, uma lista e um cartão por componente. A fila usa o serviço de execução e o manifesto do Workspace para autorizar cada leitura assinada no Forge. Repetir a mesma chave deve retornar a mesma execução. O arquivo lido no checkout descartável deve ter o mesmo hash do contexto publicado.

Confira cinco linhas com `status` igual a `verified`, quatro autorizações por leitura, `workspaceCard` e `staleFacetRejected` verdadeiros. Na segunda execução de cada cartão, a revisão de Desenvolvimento muda após o envio. O Workspace deve recusar a autorização com HTTP 409 e a fila deve encerrar a tentativa sem resultados. As identidades, as permissões de entrada nos gateways e a disponibilidade de IA são simuladas. Não há escrita de código, chamada de provedor ou alteração de quadro existente.

## Dados dos estágios DEV e HOM

O supervisor reserva um perfil por aplicação e etapa em `../orbit-stages/<produto>-<etapa>`, fora de todos os checkouts. O identificador interno do Forge continua sendo `dev` e o do Workspace continua sendo `prod`. A etapa Git é outro campo. O Core participa da verificação de fontes, sem aplicação ou banco.

| Aplicação | Web DEV | API DEV | Web HOM | API HOM |
|---|---:|---:|---:|---:|
| Workspace | 13000 | 14000 | 23000 | 24000 |
| Forge | 13001 | 14001 | 23001 | 24001 |
| Gastro Oceânica | 13011 | 14011 | 23011 | 24011 |
| Rumo | 13012 | 14012 | 23012 | 24012 |

As portas são previstas. O comando de preparação não abre portas TCP nem inicia as aplicações. O PostgreSQL usa um socket Unix privado por perfil. As variáveis da API e da web são construídas por lista explícita em `control/stage-layout.mjs`. Somente a API recebe a conexão do seu próprio banco. As chaves das aplicações e a ativação dos serviços ficam fora dessa preparação. A autenticação local por peer mapeia a conta do host ao papel restrito de cada banco. Os perfis compartilham o usuário do sistema operacional. Para executar código não confiável é necessário isolamento adicional do processo e do acesso aos diretórios.

1. Execute `node control/prepare-stages.mjs --plan` para conferir os oito perfis. A BIOS exibe o estado do recibo ao lado de cada branch. Use a verificação abaixo para conferir a configuração física.
2. Para preparar um perfil local inexistente, execute por exemplo `env -i PATH=/usr/bin:/bin HOME=/nonexistent nice -n 16 node control/prepare-stages.mjs --prepare forge-dev`. O comando exige os utilitários do PostgreSQL nativo, a árvore Git conferida e as dependências do Forge. DEV precisa corresponder ao conjunto verificado. HOM usa a referência inicial ou exige o recibo local do Control do commit e da árvore promovidos. Um recibo de preparação nunca concede permissão de promoção.
3. O supervisor cria o cluster em um diretório privado temporário, verifica que a conexão administrativa, o papel e o banco da outra etapa são recusados, aplica o schema e as migrações em banco vazio e compara os checksums. Não executa o seed de usuários nem restaura dados operacionais. O Workspace usa o prefixo de identidade de DEV ou HOMOLOG. O diretório final só aparece com o PostgreSQL desligado e os commits reconferidos. Uma falha mantém o diagnóstico no diretório temporário.
4. Execute `node control/prepare-stages.mjs --verify forge-dev forge-hom` para conferir o estado de desligamento, a identidade física dos clusters, os hashes das configurações e o destino da conexão, sem subir serviços. Use os demais identificadores do plano ou omita a lista para exigir todos. Um diretório ocupado ou um processo ativo exige conciliação. A ferramenta não substitui a base existente.
   Se o plano ou a BIOS indicar revisão diferente, use `--verify` para distinguir mudança de código compatível de migração necessária. O resultado `compatible-offline` identifica a revisão de preparação e a nova revisão verificada. O histórico precisa avançar em linha direta, mantendo perfil e árvore SQL completos. O código de migração precisa coincidir com a fonte compartilhada. A evidência DEV versionada deve cobrir os cinco commits e árvores presentes, inclusive Core. HOM continua exigindo a referência inicial ou recibo do Control. SQL diferente exige manutenção separada. O recibo original permanece imutável. Essa verificação offline não consulta o conteúdo atual das tabelas.
5. Execute `node --test control/stage-layout.test.mjs` para conferir portas, isolamento dos parâmetros, recibos e recusa de um alvo Core. Para conferir o catálogo no Workspace DEV, execute `./node_modules/.bin/tsx --test src/plugins/environment-management/runtime/product-repository-settings.spec.ts` em `products/dev/workspace/apps/api` com `DATABASE_URL` apontando exclusivamente para PostgreSQL descartável.

### Conferir DEV com os serviços em uso

Execute `node control/prepare-stages.mjs --verify-dev` para verificar os quatro perfis DEV ou acrescente o nome de um perfil, como `workspace-dev`. O estado `verified-live-dev` identifica uma verificação do banco local em transação somente de leitura. Ela confere o socket privado, o processo do PostgreSQL, a identidade do cluster, o papel, o namespace, a configuração e as migrações da revisão DEV. No Workspace também verifica o prefixo dos códigos nativos. O resultado informa as revisões de preparação e de verificação. A versão do código carregado na API exige observação separada.

O modo `--verify` continua exclusivo para bancos desligados. A criação do candidato HOM aceita DEV verificado em uso e mantém o candidato desligado. A origem do schema é o Git, sem cópia dos dados de DEV.

### Instalação vazia do Workspace

A migração `348_workspace_repository_catalog.sql` fica entre a criação das configurações e a migração 349 na ordem por nome completo. Também é aplicada a instalações que já registraram a 349. A chave composta vincula cada configuração à identidade do catálogo, preservando remotes, branches e auditoria. A existência de um projeto operacional continua dependendo de um quadro, e o despacho exige o vínculo explícito desse quadro. O SQL original sem essa correção falha em instalação vazia após a migração 246. O supervisor identifica essa árvore como `migration-required`. Não criar quadros fictícios para contornar a falha.

### Banco candidato para o Workspace HOM

Se o perfil HOM ainda não existe e o SQL corrigido está no DEV verificado, execute `node control/prepare-stages.mjs --stage-hom workspace-hom` uma única vez. O supervisor compara o plano coordenado com as referências de origem e destino, inicializa um cluster vazio em pasta privada e aplica apenas o SQL do commit candidato. Usa o papel, o banco e o prefixo HOMOLOG do destino. O processo encerra o PostgreSQL e registra o hash dos arquivos, permissões e diretórios. Guarde o valor de `sha256` no pacote de recuperação externo. O banco fica fora da pasta do perfil HOM.

Para conferir o candidato, execute `node control/prepare-stages.mjs --verify-candidate workspace-hom "$SHA256"` com o valor guardado. Confira `candidate-offline`, o commit, a árvore, o total de migrações e `activated: false`. A BIOS continua exibindo o estado da branch efetiva. Alterar os arquivos, iniciar o cluster ou trocar de revisão invalida a conferência. Preserve o candidato para revisão se houver divergência.

Somente após a promoção aprovada pelo Control para o mesmo commit e a mesma árvore, execute `node control/prepare-stages.mjs --adopt-hom workspace-hom "$SHA256"`. O comando exige o recibo de conclusão, recusa transações pendentes e transfere o diretório desligado sem substituir um destino existente. Com os quatro DEV em uso, confira-os com `node control/prepare-stages.mjs --verify-dev` e execute `node control/prepare-stages.mjs --verify workspace-hom forge-hom gastro-oceanica-hom rumo-hom` para os quatro HOM desligados. A adoção não inicia o serviço, não movimenta branches e não concede aprovação para produção.

## Ensaio do layout de produção

### Inicialização nativa de Workspace e Forge

As unidades de usuário `native-orbit-api`, `native-orbit-web`, `native-orbit-dev-api` e `native-orbit-dev-web` iniciam o lançador `tools/orbit/run-native.mjs` a partir da raiz absoluta do supervisor. Para cada unidade, a configuração local em `~/.config/systemd/user/<unidade>.service.d/70-orbita-supervisor-root.conf` define `WorkingDirectory` na seção `[Service]`. Preserve o comando de inicialização, os limites de memória e os arquivos privados existentes. O lançador seleciona a pasta do processo filho pelo manifesto. O identificador histórico `orbit-dev` designa o Forge estável, que usa a branch `forge` após a separação.

Confira a instalação sem iniciar serviços com os comandos abaixo, na raiz do supervisor.

```bash
for host in orbit orbit-dev; do
  for kind in api web; do
    systemctl --user show "native-$host-$kind.service" -p WorkingDirectory -p ActiveState -p MainPID
    node tools/orbit/run-native.mjs "$host" "$kind" --check
  done
done
```

O diretório do systemd deve coincidir com a raiz do supervisor. O modo `--check` valida o caminho do executável, o diretório do produto e a configuração privada. No layout separado também confere a raiz Git, o repositório externo e a branch de produção. A configuração da aplicação permanece por produto. Um checkout em `products/workspace` ou `products/forge` não herda `products/.env`. Para exercitar os dois layouts com processos de teste, use `node --test tools/orbit/run-native.test.mjs`.

O lançador lê os parâmetros de despacho da configuração privada de cada API. Variáveis de despacho herdadas da sessão são descartadas. A web recebe o endereço da API e fica sem o mapa de projetos, os caminhos de despacho e a variável `ORBIT_API_ENV_FILE`. Cada API usa seu próprio `api.env`.

Para cadastrar os projetos antes da ativação, a API do Workspace pode receber `ORBIT_REPOSITORY_CONTEXT_ROOT` com o caminho absoluto de `workspace/data/repository-context` e manter `ORBIT_PRODUCT_REPOSITORY_DISPATCH=disabled`. Esse diretório deve ser privado, pertencer ao usuário do serviço e estar livre de links. Somente o Forge recebe `ORBIT_FORGE_CODEX_PROJECT_MAP` e `ORBIT_REPOSITORY_ROOT`. Ao ativar o despacho nas duas configurações privadas, o lançador exige o supervisor em `main` e confere a pasta externa dos repositórios. Ele deduz os caminhos canônicos quando omitidos e rejeita destinos divergentes. O teste `--check` não habilita o despacho nem substitui a conferência dos vínculos, das autorizações e da fila.

### Verificação das árvores

Antes de promover, use `node control/rehearse-split.mjs --dev --hosts` para ensaiar a reorganização com as cinco revisões de `control/verified-dev.json` e os checkouts DEV limpos. O ensaio monta os mesmos arquivos em dois diretórios descartáveis, primeiro nos caminhos originais e depois nos caminhos separados. Confere identificação dos componentes, árvores Git, projeções, compilador, ambientes e revisões arquiteturais. O resultado deve incluir `sourceStage: "dev"`, `activated: false` e cinco componentes. Para verificar o corte estável, execute novamente com `--hosts` sem `--dev`. A verificação de produção continua exigindo que cada árvore estável corresponda à respectiva branch de produção.

Execute `node --test control/rehearse-split.test.mjs` e `nice -n 17 node control/rehearse-split.mjs` na raiz, com as origens estáveis limpas e pelo menos 2 GiB livres. O ensaio usa índices e referências temporários com leitura dos objetos Git já existentes. Em um diretório privado, retira do índice do supervisor as cinco origens de produto, ajusta os caminhos do catálogo e monta uma worktree por branch de produção em `products/<id>`. A operação recusa diferenças de árvore entre a origem estável e a branch do produto. Somente campos de caminho são redirecionados, preservando os registros de revisão e as identidades de runtime.

O resultado deve listar cinco checkouts, quatro runtimes e `activated: false`. O teste usa a descoberta física do Orbit CLI e compara as fontes, os hashes das projeções e os arquivos de lock dos pacotes compartilhados. O diretório temporário é removido ao terminar. Não há opção de ativação. O ensaio não testa os serviços instalados, os arquivos locais ignorados, a movimentação de dados nem a publicação de uma versão. Antes da troca real, revisar os consumidores de caminhos fixos, manter os dados operacionais fora das árvores substituídas e validar a promoção do Control com o modelo de montagem adotado.


### Validação do Control nos dois layouts

Execute `node control/verify-stable-hosts.mjs` e `nice -n 17 node control/rehearse-split.mjs --hosts` após compilar a API do Workspace. A segunda operação importa os módulos do Control no candidato usando o JavaScript local da API e os caches de dependências. Compara os planos de oito perfis, a versão do compilador e um resumo por revisão do estado das evidências de responsabilidade. A igualdade preserva inclusive evidências desatualizadas. Os recibos originais e as decisões de linhagem mantêm os caminhos históricos. O carregador reconhece uma mudança de diretório do mesmo runtime e continua exigindo os hashes originais para aceitar uma decisão.

O catálogo seleciona em conjunto os caminhos estáveis de Workspace, Forge e Core. A falta de uma fonte ou uma combinação parcial bloqueia o carregamento. A raiz de configuração de cada um dos dois hosts de engenharia permanece individual. O caminho compartilhado `products/.env` é inválido. Cada vínculo externo termina em `api.env` no diretório do ambiente correspondente. `node --test tools/orbit/stable-sources.test.mjs tools/orbit/architecture/runtime-ownership.test.mjs` verifica esses limites.

Execute `node control/verify-composition.mjs dev --registry` para conferir a projeção do registro de arquitetura dentro da composição exata das cinco branches antes da verificação Forge → Core. O relatório precisa registrar a sincronização dos fluxos. O comando sem `--registry` preserva o fluxo anterior. A conferência direta `node tools/orbit/architecture/generate-diagrams.mjs --check-projection` usa o Workspace estável do catálogo, que pode estar em outra versão.

### Conciliação do monorepo e teste de retorno

Em uma árvore limpa, execute `node control/cutover-review.mjs`. Para revisar também os caminhos versionados e as identidades dos arquivos que mudaram, acrescente `--tracked` e mantenha o relatório em diretório privado. O comando compara cada produto no ponto de extração com a árvore da revisão atual de `main` e as três branches independentes. Inclui modos de arquivo e exclusões. Para arquivos ignorados, registra somente a quantidade de entradas informada pelo Git, agrupando diretórios inteiros. Essa quantidade não comprova backup de dados locais.

- `carried` conta as mudanças de `main` presentes no produto. `missing` identifica as mudanças ausentes e `conflicts` as edições divergentes do mesmo caminho.
- `added`, `modified` e `removed` identificam mudanças próprias do produto em caminhos que o supervisor manteve iguais ao ponto de extração. Revise cada diferença antes de promover.
- `devPreservesMain` exige que DEV preserve todas as alterações detectadas de `main` e não remova outros arquivos. A verificação compara bytes e modos. A compatibilidade funcional depende dos testes. `productionExact` exige igualdade integral das cinco árvores com a produção. Nenhum campo concede aprovação ou altera uma referência.

O ensaio descartável distingue uma edição feita sobre a cópia já conciliada de uma divergência sem revisão. Para cada produto, o Control percorre os recibos DEV na primeira linha de ancestralidade de `main`. Confere a árvore e a ancestralidade de cada revisão distinta até encontrar a base verificada mais próxima em que todos os arquivos sobrepostos coincidiam com as cópias operacionais, inclusive no modo 100644. Recibos consecutivos do mesmo commit descrevem uma única versão do código e prevalece o recibo mais recente.

Cada revisão intermediária com sobreposição precisa da própria prova. O supervisor reconstrói o relatório completo de caminhos e identificadores Git de cada revisão contra a base conciliada e compara seu SHA-256 com o valor registrado no respectivo recibo. O Workspace preserva o formato histórico de `review-overlap.json`. Os demais componentes usam `review-overlap-<produto>.json`, com o nome do produto, a revisão de referência, o commit DEV e os identificadores dos arquivos revisados. Uma prova ausente, uma divergência de conteúdo ou modo, uma remoção sem conciliação ou um conflito adicional bloqueia o ensaio.

Confira `dev.reviewed` e `dev.unresolved` por produto. Os conflitos originais continuam em `dev.conflicts`. Somente `devReconciled` permite o ensaio de montagem temporária, exigindo zero conflitos pendentes, zero perdas e zero remoções. Os campos `devPreservesMain` e `productionExact` mantêm as comparações estritas. A conciliação não autoriza montagem real, transferência de autoridade ou promoção.

Para ensaiar o retorno, execute `node control/rehearse-recovery.mjs <pasta-do-pacote> <sha256-do-índice> --compare-plan --preview-mount`. O processo restaura o backup em uma área descartável e usa somente o código do supervisor que iniciou o comando. Em cada origem restaurada, cria um arquivo local fictício ignorado pelo Git. Move os diretórios inteiros para uma reserva privada e monta as cinco revisões DEV em modo destacado nos destinos finais. Confere o índice proposto, o Git de cada produto e a ausência dos arquivos fictícios nos novos destinos. Em seguida remove as montagens de teste e devolve os mesmos diretórios, com o índice, a configuração e as referências originais. Confira `detached: 5`, `ignoredFixturesRestored: 5`, `rolledBack: true`, `approved: false` e `activated: false`. Nenhuma credencial, sessão ou base real participa do ensaio. A montagem definitiva requer a conciliação de produção, o backup local verificado e a autorização operacional.

### Verificação antes da mudança de diretórios

Para executar Forge → Core já com as cinco worktrees nos caminhos finais, use `nice -n 17 node control/rehearse-split.mjs --dev --hosts --gate`. Reserve 5 GiB livres. O comando confere as revisões DEV, compara os hosts, copia as dependências locais após conferir os arquivos de pacote e executa a conciliação de plugins, projeções, ciclos, importações e limites arquiteturais. Somente após o Forge passar começam os testes de Core e as verificações dos produtos configurados. O log vai para a saída de erros. O JSON na saída padrão deve indicar `compatibility: "forge-core-passed"` e `activated: false`. As branches, as árvores e o índice do supervisor são conferidos novamente ao final. A operação não gera aprovação de release.

Com `--hosts`, o ensaio também gera o registro arquitetural nas duas disposições e compara os bytes. Somente os caminhos de evidências atuais, fontes de responsabilidade e contratos podem mudar. As citações históricas permanecem intactas. Em `projection`, `shipped` identifica o arquivo versionado no Workspace e `required` identifica o arquivo necessário para a montagem separada. Se `updateRequired` for verdadeiro, a troca de diretórios continua pendente mesmo que Forge e Core tenham passado.

Para revisar o arquivo da futura montagem sem alterar o produto, execute `node control/rehearse-split.mjs --dev --hosts --registry-json > .orbit/local/workspace-split-registry.json` e compare o SHA-256 do resultado com `projection.required`. O destino no repositório Workspace é `apps/web/public/architecture-registry.json`. A versão para os novos caminhos deve acompanhar a revisão destinada ao corte. Preserve a projeção vigente enquanto a montagem anterior continuar ativa. Depois de versionar uma mudança do produto, renove a validação dos commits, o contexto e os vínculos. O teste final continua exigindo `--check-projection` na montagem autorizada.

### Promoção com arquivos de produção montados

Além das duas assinaturas e das provas de integração, compatibilidade e homologação, a observação assinada do Control precisa conter `live.maintenance` com `component`, `checkout`, `previous`, `next`, `quiescent: true` e `verifiedBackup` com o SHA256 do backup verificado. O emissor da observação responde pela verificação da manutenção e do backup. O adaptador Git valida o vínculo da declaração assinada e registra seu hash. A BIOS informa quando haverá alteração dos arquivos locais. Somente o avanço linear é admitido, com proteção dos arquivos ignorados e coordenação de escrita. O adaptador não inicia nem interrompe aplicações.

Para validar em repositórios e bancos descartáveis, execute `node --test control/repositories.test.mjs`. O ensaio recusa plano elaborado antes da montagem, checkout local modificado ou bloqueado e observação ausente ou com outro destino. Depois verifica o avanço autorizado, o recibo e a repetição idempotente. A implantação continua exigindo autorização operacional própria.

### Troca conjunta de tráfego da web e da API

O adaptador `openTraffic` do Control nativo mantém duas portas estáveis em loopback e encaminha cada conexão TCP para uma versão do produto. O host fornece a identificação da operação. Antes de abrir as portas, `openTraffic(operation)` verifica a autorização e recupera o plano assinado do diretório privado. As seis portas devem ser distintas e explícitas. A API pública de promoções não escolhe o destino nem fornece a função de saúde. O supervisor verifica a saúde e a identidade das duas pontas antes da troca. Uma única seleção dirige as novas conexões da web e da API. Conexões abertas, inclusive fluxos longos, continuam na versão em que começaram. O adaptador não repete requisições nem encerra processos.

A operação `deploy` precisa de autorização própria no diretório privado. O aprovador e o supervisor assinam o mesmo `intent` com `stage`, `action`, `plan`, `promotion`, `receipt`, `release`, `homolog`, `coexistence` e `expires`. O plano `orbit.traffic-switch/1` vincula o componente, as portas de entrada e as versões anterior e candidata. Cada versão (`previous` e `next`) inclui `commit`, `artifact`, `api`, `web` e `listeners`. O objeto `listeners` contém os resumos SHA-256 da API e da web nos campos `api` e `web`. A autorização associa o recibo local da promoção HOM → produção, o manifesto, a prova de homologação e o hash da evidência de compatibilidade durante a coexistência. O emissor deve verificar migrações de banco, sessões compartilhadas, compatibilidade entre clientes e APIs e exclusividade dos workers antes de atestar essa evidência. O Control confere o vínculo com a observação assinada, o Integration Gate, o GRG e as cinco referências de produção.

Depois da troca, o Control volta a verificar saúde e autorização. Uma falha redireciona as novas conexões para a versão anterior e exige nova conferência de saúde. Mantenha as duas versões disponíveis enquanto `remaining` for maior que zero. O adaptador recusa outra troca durante a drenagem. O arquivo privado `orbit-traffic-<operação>.json` no Git bare registra o resultado. A presença de `orbit-traffic.pending` interrompe novas promoções do componente. Verifique as conexões, os dois processos, o plano e os recibos antes de reconciliar uma interrupção.

Para conferir os serviços que hoje atendem diretamente nas portas estáveis, execute `node control/native-traffic.mjs --check-hosts` no Linux com o usuário das unidades systemd. Confira oito entradas, uma por canal de Workspace, Forge, Gastro Oceânica e Rumo. O comando cruza o catálogo de runtimes com a composição, a unidade e o diretório efetivo. Faz um GET em `/health` da API e um GET em `/` da web sem credenciais, sem redirecionamento e com limite de tempo e de corpo. Ele não abre portas, altera serviços ou atesta o artefato.

Ao preparar duas versões em portas internas, o host coleta cada identidade com `inspectEndpoint({port,channel,expected:{cwd,unit}})` de `control/native-traffic.mjs`. As autoridades devem conferir o artefato efetivamente carregado por cada processo antes de assinar a associação. O Control usa `/usr/bin/ss` e `/proc` para observar o socket em 127.0.0.1 antes e depois de cada consulta de saúde. O resumo vincula boot, usuário, processo e início, executável, diretório, grupo de controle, porta e inode do socket. Uma reinicialização exige nova observação e assinatura. Essa verificação pontual não acompanha cada conexão nem detecta uma alteração de código dentro do mesmo processo.

Para testar, execute `node --test --test-concurrency=1 control/native-traffic.test.mjs control/traffic-switch.test.mjs control/traffic-service.test.mjs control/repositories.test.mjs`. Os ensaios usam portas temporárias, duas conexões HTTP mantidas abertas durante a troca, novas requisições em ambas as portas, falha de saúde e assinaturas de laboratório. O resultado esperado é a conclusão dos dois fluxos originais, novas respostas da candidata e retorno à versão anterior no teste de falha.

O adaptador é interno ao host. O comando `--serve` da API de promoções Git não abre as portas de tráfego. As aplicações atuais continuam atendendo diretamente nas portas estáveis. A instalação inicial do encaminhamento, a supervisão dos processos das duas versões e o teste de continuidade com clientes reais exigem a ativação autorizada do Control PROD. O ensaio não garante disponibilidade caso o próprio encaminhador ou os dois processos falhem.

### Processo independente para encaminhamento

Para cada produto em operação, o comando `node control/native-promotions.mjs --traffic <produto>` mantém em primeiro plano o encaminhamento conjunto da web e da API. Os valores aceitos são `workspace`, `forge`, `gastro-oceanica` e `rumo`. O serviço não cria processos de produto e não abre a API administrativa. Reserve as portas internas para as duas versões e as de entrada para o Control. A instalação nas portas hoje ocupadas exige um plano de transição autorizado.

1. Após validar o Control PROD e a coexistência das versões, publique a operação assinada na fila privada. No mesmo diretório, publique atomicamente `traffic-<produto>.json` em modo 0600, com o objeto `{"operation":"<sha256-do-intent>"}`. Esse arquivo só seleciona uma proposta. Não aceita portas, credenciais ou comandos.
2. Inicie o processo do produto identificado acima e aguarde o evento `listening`. Confirme o commit anterior em `active` e confira as duas portas. A abertura inicial já exige as assinaturas. Iniciar o processo não promove a candidata.
3. Para solicitar a troca, envie `SIGHUP` apenas ao processo de encaminhamento daquele produto. Em cada troca, o Control relê a seleção e confere a operação, o produto, as provas, as versões e as portas. O evento `switched` indica sucesso. Confira o recibo. Em `rolled-back`, confira a versão anterior e a drenagem da candidata. Em `review-required`, verifique estado e marcadores antes de qualquer nova ação. Uma solicitação durante a troca ou drenagem recebe `busy` e não fica na fila.
4. Envie `SIGUSR2` ao mesmo processo para consultar `active`, `draining`, `connections` e `remaining`. Antes de retirar a versão anterior, confira o resultado da troca e espere `remaining` chegar a zero. Para a próxima promoção, publique uma nova proposta assinada e substitua a seleção. O recibo anterior não autoriza reiniciar ou repetir a operação.
5. Somente ao desativar o encaminhamento, depois de redirecionar a entrada de clientes, use `SIGTERM` ou `SIGINT`. O processo espera uma troca já iniciada e deixa as conexões existentes terminarem. Fluxos longos podem prolongar essa espera. Uma queda do próprio processo exige reconciliação operacional antes de reabrir o tráfego.

O encaminhamento usa uma thread dedicada, sem credenciais repassadas pelo supervisor. A seleção de versão e a contagem de conexões compartilham uma palavra atômica. Cada versão aceita até 32.767 conexões simultâneas nesse contador, sujeitas também aos limites do sistema. O teste de concorrência mantém a thread de autorização bloqueada até que um cliente em outro processo receba respostas da web e da API. Os testes também cobrem a segunda porta ocupada, solicitações concorrentes e rollback com conexões nas duas versões.

### Dados de teste pelo Control local

O operador pode solicitar uma prévia por produto em **Sincronizar dados de produção**. O formulário local de `/stage-sync` usa as mesmas verificações de `control/refresh-stage.mjs` para DEV e HOM. A preparação de quadros do Workspace passa pela API do destino. Cada aplicação confere a prévia novamente e só escreve na base de teste selecionada. A amostra preserva códigos locais e exclui credenciais e prontuários. O Control autentica o operador separadamente do Workspace. O atalho local do Workspace abre `http://127.0.0.1:19035/` sem transferir sessão.
