# Arquitetura de autodesenvolvimento da Orbita

Revisão do briefing de 2026-11-28. Este documento separa o desenho aprovado do
estado que foi possível comprovar no código nesta revisão. Ele não declara o
fluxo pronto enquanto a execução ainda puder acontecer dentro do Workspace.

## Decisão de arquitetura

| Componente | Responsabilidade | Limite principal |
| --- | --- | --- |
| Workspace (`prod`) | Interface gráfica, quadros fixos Core/Workspace/Control, demandas, prioridades, revisões e feed autorizado de atividade de IA | Não executa ferramentas que alterem código ou checkout |
| Forge (`dev`) | Único executor de desenvolvimento; agentes por alvo; conciliação automática de código, plugins, subplugins, contratos, dependências e definições de quadros | Execução não equivale a aprovação, promoção ou deploy |
| Core | Baseline limpo, sem plugins nem features de domínio; produzido por conciliações aprovadas no Forge e usado na validação | Faixa/base sem runtime, aplicação ou banco próprios |
| Control | Único criador/cadastrador de ambientes; inventário e monitoramento de todos os ambientes, inclusive Forge; instalação/remoção de plugins | Consome catálogo reconciliado do Forge; não edita ou concilia fontes de plugins |

O catálogo canônico e os artefatos técnicos de quadros ficam versionados e
conciliados no Forge. Os três quadros fixos do Workspace são a superfície de
trabalho para as demandas de desenvolvimento. A associação entre o quadro e o
projeto de ambiente continua obrigatória em `boards.project_environment_id`.

O plugin gráfico Codex existe apenas no Workspace. Conversas, contexto
autorizado, instruções e execuções de cartões passam por um gateway autenticado
e são executados no Forge. A identidade do ator, o alvo, a revisão monotônica do
card, o manifesto de contexto, o escopo de escrita e o checkout devem ser
verificados de novo pelo Forge. O Workspace mantém a fila e o histórico de
demanda; o Forge mantém o estado técnico da execução e devolve atualizações
limitadas, sem copiar prompts, respostas completas ou segredos para o feed.

Os agentes `workspace-orchestrator`, `forge-reconciler` e `control-maintainer`
descrevem o domínio e a revisão de cada alvo. Eles não executam código em
Workspace ou Control: o serviço Forge seleciona o agente de acordo com o alvo.
Somente Control pode criar/cadastrar ambientes. Para scaffolds, Control autoriza
o produto e entrega a solicitação ao executor Forge; o gerador não ganha
autoridade de provisionamento por executar no Forge.

Plugins e subplugins têm fonte única no Forge. Uma execução no Forge reconcilia
o conjunto completo e bloqueia versões/dependências incompatíveis. O Control
instala ou remove um pacote versionado em um ambiente escolhido e trata código,
configuração e recursos como uma operação explícita. O estado do Forge não é
alterado pela Loja do Control.

## Regra de IA

Só produtos com capacidade de IA habilitada montam memória, RAG, indexação,
embeddings e caches de contexto. Dados, índices e caches permanecem isolados e
reautorizados por produto/runtime/Grupo/ator. Forge executa IA de desenvolvimento;
Workspace exibe a interface e os metadados autorizados; Control só lê métricas
operacionais. Suindá e Rumo mantêm apenas IA assistiva. Gastro e Safdoulas não
registram capacidades de IA.

## Estado verificado nesta revisão

- O painel lateral e o registro da API `codex-ide` foram removidos do shell e da
  composição de runtime do Forge e do Control. Workspace permanece com a única
  interface visual Codex.
- As regras persistentes, prompts dos sete runtimes e documentação de produto
  passaram a descrever Workspace como superfície de demanda e Forge como único
  executor.
- O registro persistido Control não inclui mais `codex-ide` como plugin
  desabilitado; o painel administrativo continua podendo consultar suas APIs de
  monitoramento de IA sem expor a interface Codex.
- O código atual do Workspace ainda inicia `CardExecutionService` como worker
  local e `CodexIdeService` inicia uma sessão Codex no próprio processo. Não foi
  encontrado o gateway autenticado Workspace → Forge nem um protocolo de
  atualização de status entre os bancos isolados. Portanto, a regra de execução
  centralizada está documentada, mas ainda não está aplicada no caminho de
  execução. O próximo marco obrigatório é implementar e validar esse gateway;
  não se deve considerar a arquitetura pronta nem iniciar um deploy pelo board
  antes disso.
- O gerador ainda copia Workspace como scaffold de produto; Core ainda não é
  uma fonte de scaffold gerado. Não declarar proveniência `basedOn: core` até a
  extração e validação desse baseline limpo.
- A existência operacional dos três quadros fixos e a inclusão do Forge no
  inventário ativo do Control não foram verificadas contra as bases em execução
  nesta revisão. Confirmar/seedar esses dados pela API autenticada, sem criar
  quadros soltos nem acessar bancos de outros runtimes diretamente.
- O Workspace agora contém rotas e telas para visão da plataforma, ambientes,
  provisionamento, RAG, economia, pipeline e spider; os endpoints proxy
  verificam permissão local e chamam a API do Control. A disponibilidade real
  depende da URL/credencial do Control e das permissões configuradas. Não foi
  iniciado nenhum runtime neste marco, então a integração ainda precisa de
  validação funcional com os dois serviços ativos.

## Integração das funções do Control no Workspace

O Workspace agora concentra as seguintes superfícies que antes estavam no
Control: inventário e saúde de ambientes, provisionamento de ambientes e
quadros, monitoramento RAG read-only, economia estimada de IA, pipeline Forge →
Workspace, visão de host e acompanhamento/intervenção de rastreios externos.
Também é possível solicitar início, parada e reinício de ambientes que aceitam
controle de processo; o Control ainda aplica suas próprias allowlists e rejeita
ambientes somente de monitoramento. As telas usam a API do Workspace; a fachada
valida `environments.read/manage` e encaminha as operações ao Control, que
continua sendo a autoridade e grava o estado no seu próprio diretório/banco. A
página de rastreios encaminha ao Control, e o Control continua consultando jobs
que pertencem ao Forge. Nenhuma tela conecta diretamente ao banco de outro
runtime.

A conexão é configurada pelo plugin `environment-management` no Workspace, com
URL privada da API Control e uma credencial dedicada. Sem essa configuração, a
fachada falha fechada e as páginas informam indisponibilidade; a experiência
central só está operacional depois que essa conexão e as permissões existem.
As telas consultam de novo em intervalos entre 2,5 e 30 segundos conforme o
fluxo; isso é polling, não um canal de eventos push.

Verificação operacional local em 2026-11-28: a URL e a credencial estão
presentes no `.env` da API Workspace, mas a URL aponta para `127.0.0.1:8787`.
O serviço nesse endereço responde ao healthcheck autenticado, porém as rotas de
inventário/overview do Control retornam 404 (`Recurso do CONTROL inexistente.`).
O runtime declarado para `products/control/app` usa `127.0.0.1:4013`, onde não
havia serviço escutando durante a verificação. Portanto, a configuração
existente não prova integração funcional: ela aponta para outro processo local,
e as telas do Workspace não conseguem obter os dados administrativos esperados.
O runtime versionado do Control foi então iniciado pelo launcher próprio do
produto (`npm run orbit:dev`): Web em `3013`, API em `4013`, banco `orbit_control`.
O healthcheck responde e a API mapeia as rotas de gestão. Contudo,
elas retornam `409` porque o `PluginRegistry` considera
`environment-management` desativado. A consulta read-only aos registros
persistidos mostra `environment-management`, `control-console`, `delivery` e
`spider-operations` habilitados, mas nenhum registro de instalação para
`delivery`. Esse plugin é uma integração externa e o registry corretamente o
oculta sem instalação explícita; como `environment-management` declara
`delivery` como dependência, sua cadeia também fica indisponível. A pipeline
nativa do Control usa `LegacyControlService`, não o plugin `delivery`, então
essa dependência é indevida. A correção deve atualizar e reconciliar a definição
versionada em Forge, preservar a regra de instalação explícita de integrações e
depois configurar o Workspace para falar com `4013` usando identidade válida
para esse Control. Nenhuma configuração Workspace foi alterada nesta revisão.

O launcher `products/control/runtime.mjs` não define `API_HOST`. A execução
inicial da API escutou em `0.0.0.0:4013`, embora o contrato do produto seja
loopback; o processo foi reiniciado com `API_HOST=127.0.0.1` e a escuta foi
verificada em `127.0.0.1:4013`. O binding precisa ser fixado no launcher
versionado para que futuras inicializações preservem esse limite. O processo
atual continua ativo com o override local; o `.env` do Workspace ainda aponta
para `127.0.0.1:8787` e seu token não autentica no Control versionado.

Estado de identidade consultado sem expor valores: os bancos Workspace e Forge
têm um ROOT cada, com o mesmo ID, e compartilham `JWT_SECRET`, mas o token
guardado como `ORBIT_ENVIRONMENT_CONTROL_TOKEN` responde `401 Sessão expirada`
nos dois runtimes. O banco isolado `orbit_control` está vazio (zero usuários) e
as três variáveis `ORBIT_BOOTSTRAP_ROOT_*` no processo atual estão vazias.
Assim, não há sessão válida para criar a demanda no Workspace/encaminhá-la ao
Forge, nem usuário Control para autorizar operações remotas. Não foi criada
uma sessão assinada manualmente nem copiada identidade entre bancos; a
ativação precisa ocorrer pelos fluxos de autenticação/bootstrap próprios de
cada produto.

### Revalidação posterior do estado local

Em nova checagem, Workspace (`127.0.0.1:4000`), Forge (`127.0.0.1:4001`) e
Control (`127.0.0.1:4013`) respondem ao healthcheck. Isso não significa que os
fluxos administrativos estejam disponíveis: `GET /environment-management` no
Workspace e `GET /environment-management/environments` no Control respondem
`409` porque `environment-management` ou uma dependência está desativada. A
definição versionada desse plugin declara `delivery` como dependência em ambos
os runtimes. No Control, a pipeline administrativa usa `LegacyControlService`,
portanto a dependência precisa ser revisada no catálogo do Forge antes de mudar
estado persistido no runtime.

Há ainda uma lacuna de conciliação: a busca pelas definições de
`environment-management` encontra cópias em Workspace e Control, mas nenhuma
definição correspondente no código do Forge ou em `packages/`. `control-console`
e `spider-operations` estão definidos somente no produto Control. Assim, hoje o
Forge não tem uma fonte registrada para reconciliar esse conjunto administrativo;
as definições precisam ser promovidas e validadas lá antes de atualizar as
projeções dos produtos. Os testes `core-compatibility.spec.ts` de Workspace e
Control também codificam a dependência de `delivery` e precisam acompanhar a
revisão do contrato.

O processo Workspace está configurado para encaminhar as solicitações a
`http://127.0.0.1:8787`; esse serviço responde ao healthcheck, mas as rotas
administrativas esperadas retornam `404`. O Control versionado está disponível
em `4013`, mas as rotas continuam em `409`. Os tokens presentes na configuração
local (`session-token`, `legacy-token` e a credencial da ponte) retornaram `401`
quando apresentados às APIs dos produtos. O token legado é aceito somente pelo
healthcheck do serviço antigo em `8787` (`200`); `/auth/me` e as rotas de
administração nesse serviço retornam `404`, então ele não substitui a API Control
versionada. Não há uma sessão ROOT válida disponível para criar ou encaminhar
cartões; a identidade ROOT não foi confirmada por autenticação suportada. Nenhum
token ou senha foi persistido neste relatório.

O gate de marco executado na árvore atual passou a verificação de compatibilidade
dos plugins, as projeções compartilhadas e os type-checks de Forge e Workspace,
mas interrompeu em Safdoulas API porque `main.ts` importa um módulo CMS ausente.
Type-checks individuais dos runtimes restantes totalizaram 7/12 aprovados:
Safdoulas, Suindá, Gastro e Rumo API mantêm imports de CMS inexistentes, e Rumo
Web contém referências a `index` indefinido. Adope e Control passaram nos
type-checks individuais. A suíte raiz de ferramentas passou anteriormente com
213/213 testes; isso não substitui os testes de API, lint e revisão funcional
que o marco completo ainda não executou.

Correções de compilação a encaminhar como cartão Workspace executado pelo Forge:
retirar dos runtimes Safdoulas, Suindá, Gastro e Rumo os imports, registros e
middlewares do toolkit CMS que não existe nesses produtos (mantendo CMS nos
alvos Forge e Adope); corrigir a variável `index` no quadro do Rumo; então
executar novamente a matriz completa. Essas referências são falhas atuais, não
lacunas a serem aceitas como exceções do marco.

Conclusão atual: o Workspace tem páginas e uma fachada para as operações do
Control, mas elas não estão operacionais no processo local; e a transferência
da execução de desenvolvimento ao Forge continua ausente. O estado não está
pronto para aprovação, commit/tag de release ou declaração de arquitetura
concluída. Após recuperar o acesso ROOT, encaminhar as correções pelo
Workspace/Forge, revisar a dependência `delivery` no catálogo e reconfigurar a
ponte para o Control versionado, repetir a matriz completa e validar as
operações ponta a ponta.

Isso reduz a necessidade diária de abrir as interfaces do Control e do Forge
para acompanhar trabalho. Ainda não significa que toda a administração esteja
concluída no Workspace: não há uma Loja funcional de pacotes conciliados com
operação explícita de instalação/remoção por ambiente; a criação de scaffold
encaminhada pelo Workspace ainda usa Workspace como base, e não Core; e a
execução Codex/cartões no Workspace ainda não foi transferida para o Forge por
um gateway autenticado. Também não há uma identidade federada de ator entre as
bases isoladas. A ponte atual valida a
permissão do ator no Workspace e autentica no Control com uma credencial
dedicada; o Control registra a identidade dessa credencial, não uma identidade
delegada comprovada do usuário original. Não existe ainda contrato de identidade
federada entre esses bancos isolados.

## Revisão de implementação em 2026-11-29

- O cabeçalho do Workspace agora oferece acesso direto a **Operações** no menu
  principal e no menu móvel, condicionado ao plugin e à permissão
  `environments.read`. A visão geral mantém os atalhos de ambientes, RAG,
  economia de IA e pipeline, e também expõe provisionamento e rastreios quando
  as permissões correspondentes existem. As telas usam a fachada autenticada
  do Workspace para consultar o Control.
- Essas rotas continuam identificadas como parte do Orbita Workspace, evitando
  que o usuário precise trocar para uma segunda interface para acompanhar as
  operações diárias.
- A dependência de `delivery` foi removida do contrato
  `environment-management` no Forge e em Safdoulas. O catálogo dos seis
  runtimes agora passa pela verificação de compatibilidade, e o teste do Forge
  confirma que desligar Delivery não desativa a gestão de ambientes.
- A migração `227_workspace_dispatch.sql` foi aplicada e verificada apenas no
  banco local de desenvolvimento do Forge (`orbit_native_dev`). O gateway local
  agora tem chave de serviço compartilhada, origem loopback e seis projetos
  mapeados nos `.env` ignorados pelo Git; identidade e propriedade dos projetos
  foram conferidas nos bancos isolados. Os processos não foram reiniciados, então
  falta validar o planejamento remoto com os dois serviços ativos. Produção
  ainda precisa de configuração HTTPS própria.
- A execução de cartões ainda retorna 503 no Workspace. Este continua sendo o
  próximo fluxo de desenvolvimento: despachar snapshot de origem e revisão,
  revalidar autorização no Workspace no limite do executor Forge e devolver
  estados/eventos duráveis ao cartão sem iniciar worker de código no Workspace.

Para completar a consolidação, Control precisa aceitar uma asserção de ator
delegado assinada (ou uma troca de credenciais de curta duração) e aplicar suas
próprias permissões ao ator mapeado. A Loja deve então chamar APIs versionadas
do Control, cuja fonte de catálogo é o Forge, exibindo compatibilidade e
resultado da instalação/remoção. O Workspace pode permanecer como única
interface diária enquanto Control e Forge continuam serviços independentes,
com credenciais, auditoria, persistência e autoridade próprios.

## Deploy do Workspace e do Control por cartão

O Control já possui pipeline próprio que compara Forge/Workspace, valida projeções,
executa lint/build e reinicia as unidades API e Web do Workspace em sequência,
depois espera health checks. O pipeline roda fora do processo Workspace, então
não encerra a si mesmo; porém, a troca por `systemctl restart` não é blue/green,
pode causar indisponibilidade e o código atual declara que não faz rollback
automático após o primeiro restart. A página atual do Control também não comprova
acionamento a partir de um card Workspace. O plugin genérico de delivery faz
`fetch/checkout/pull`, build e restart no alvo em uso; não deve ser usado para
auto-deploy do Workspace enquanto seu executor puder residir no próprio processo
alvo.

É possível acionar o deploy pelo board sem derrubar o Workspace, mas é necessário
trocar esse caminho por um supervisor/controlador externo ao runtime-alvo. O
Forge deve executar a orquestração iniciada pelo card e pedir ao Control (ou a um
supervisor host autorizado pelo Control) a promoção da release. O fluxo-alvo é:

1. Um cartão aprovado cria uma solicitação imutável com runtime, revisão, commit
   base, artefato e checks obrigatórios.
2. O runner Forge assume a solicitação por
   lease, checkout isolado e idempotency key. Perda de ownership interrompe o
   fluxo sem fallback ao checkout de origem.
3. O runner constrói uma release imutável fora do diretório ativo, executa
   verificações, varreduras e smoke/health checks, sem migrar a produção antes
   da aprovação do artefato.
4. Um supervisor/controlador do host, fora do Workspace e autorizado pelo
   Control, inicia a nova instância em paralelo,
   verifica readiness e troca o proxy/load balancer de forma atômica. A
   instância antiga permanece pronta para rollback durante a janela de saúde.
5. A falha de readiness reverte a rota para a release antiga, registra logs e
   mantém o cartão em falha; sucesso registra versão/artefato e só então conclui
   a etapa de deploy.

Para banco, usar migrações expand/contract: primeiro schema compatível com a
versão antiga e nova, depois deploy gradual, e a remoção de estruturas antigas
em outro cartão. Migração destrutiva ou mudança incompatível impede promessa de
zero downtime. Web/API precisam suportar sobreposição de versões e sessões; caso
uma mudança não aceite coexistência, classificar como deploy com interrupção e
programar janela. O próprio serviço Workspace não pode ser o único supervisor,
proxy, fila ou executor que realiza sua substituição. Control também precisa
continuar independente para observar ou reverter uma falha do Workspace.

### Ganho e custo de incorporar Control

Uma visão resumida no Workspace traz contexto operacional para o board, mas
fundir completamente Control aumenta o raio de impacto: um deploy da plataforma
pode simultaneamente interromper demanda, administração e observabilidade.
Manter Control separado com APIs versionadas fornece plano de controle fora do
plano de execução. O melhor equilíbrio é integrar a experiência e manter
serviços, bancos, permissões administrativas e ciclo de vida separados.

## Próximas etapas obrigatórias

1. Implementar o gateway autenticado Workspace → Forge com ator, escopo,
   revisão, contexto, cancelamento, status em tempo real e callbacks limitados.
2. Migrar sessões Codex e `card_runs` do Workspace para execução Forge; garantir
   que nenhuma rota alternativa inicie processo local e que filas e ownership
   continuem coordenados pelo Core.
3. Verificar/garantir os quadros fixos Core, Workspace e Control no Workspace e
   as definições conciliadas correspondentes no Forge, todos com vínculo de
   ambiente persistido.
4. Implementar identidade delegada assinada Workspace → Control e confirmar que
   as decisões de autorização e a trilha de auditoria atribuem ações ao usuário
   real, não à credencial de serviço.
5. Implementar a Loja do Control sobre o catálogo versionado do Forge, com
   instalação e remoção completas e limitadas ao ambiente selecionado.
6. Incluir e monitorar Forge no catálogo operacional do Control e verificar
   instalação/remoção de plugins por API, sem mutações diretas no banco.
7. Extrair o scaffold limpo do Core e fazer o gerador Control usá-lo.
8. Implementar o runner externo de deploy, supervisão blue/green, rollback,
   health checks, migrações compatíveis e evidências por card.
9. Só então executar uma validação de marco, registrar evidências reais e
   atualizar este relatório para `pronto`.

## Matriz de prontidão da interface unificada

Esta matriz descreve a operação local observada após as revalidações de
2026-11-28, separando interface visível de fluxo utilizável.

| Fluxo | O que existe no Workspace | Evidência operacional | Estado |
| --- | --- | --- | --- |
| Demandas e quadros | UI de boards, cartões, revisões e console Codex | ROOT confirmado em Workspace; quadro `Workspace` criado no ambiente `orbit`; quadros fixos `Core` e `Control` ainda ausentes | Parcial; execução via Forge não conectada |
| Desenvolvimento via Forge | UI Codex e execução de cartões ainda presentes no Workspace | `CardExecutionService` e `CodexIdeService` iniciam workers/sessões locais; não há gateway autenticado Workspace → Forge | Não conforme ao limite de execução definido |
| Inventário, saúde e monitoramento Control | Telas e proxy autenticado no Workspace | Rotas administrativas do Workspace e Control retornam `409`; o processo Workspace aponta para `127.0.0.1:8787`, cujas rotas esperadas retornam `404` | Indisponível no estado local |
| Provisionamento de ambientes e boards | Páginas e endpoints proxy implementados; autoridade prevista no Control | Endpoints Control bloqueados por plugin/dependência desativada; não houve criação autenticada para verificar projeto e board na mesma operação | Não verificado ponta a ponta |
| RAG e economia de IA | Páginas de leitura no Workspace e coleta no Control | APIs administrativas bloqueadas; nenhuma consulta funcional pôde ser validada | Indisponível no estado local |
| Deploy Forge → Workspace | Tela de pipeline e endpoints de planejamento/execução | Rotas bloqueadas; o desenho atual usa reinício de processos, não comprova blue/green nem rollback automático | Não aprovado para auto-deploy pelo board |
| Loja de plugins | Catálogo/gestão previstos na arquitetura | Não foi comprovada operação completa de pacote, instalação e remoção por ambiente; definições administrativas não estão conciliadas no catálogo Forge | Não operacional |
| Identidade e autorização entre runtimes | Proxy Workspace → Control com credencial de serviço | ROOT autenticado nos dois runtimes; credencial da ponte continua inválida e o Control não atribui a operação ao ator original do Workspace | Delegação de identidade ausente |
| Compatibilidade da árvore | Verificador de plugins, projeções e type-checks executáveis | Compatibilidade e shared check passam; a matriz completa falha em quatro APIs e no Web do Rumo | Gate de release reprovado |

O Workspace já reúne a composição visual necessária para ser a interface diária,
mas isso ainda não remove a necessidade operacional de entrar em outros serviços:
os proxies estão desativados, o desenvolvimento continua local e as operações
de Control não passam pelo runtime atual. A consolidação só pode ser considerada
concluída quando as linhas acima tiverem evidência operacional autenticada, sem
transferir para o Workspace a autoridade de execução do Forge ou de administração
do Control.

### Evidência após restauração do acesso ROOT

Em 2026-11-28, por solicitação explícita do operador, a credencial ROOT foi
redefinida diretamente nos sete bancos de runtime disponíveis: Forge, Workspace,
Safdoulas, Suindá, Gastro Oceânica, Rumo e Orbita Control. A operação usou hash
bcrypt, revogou sessões anteriores, reativou/verificou a conta e removeu somente
o bloqueio de tentativas do identificador correspondente. A credencial não foi
gravada neste repositório ou relatório. Login e `/auth/me` foram confirmados
como ROOT nas APIs de Forge, Workspace, Safdoulas, Suindá e Control. As APIs de
Gastro e Rumo recusaram conexão durante a validação; os respectivos registros
foram atualizados no banco, mas o login HTTP nesses dois serviços ainda precisa
ser conferido quando estiverem disponíveis.

Adopê não consta na lista de runtimes de `orbit.workspace.json`. O perfil do
produto aponta para `orbit_adope`, banco que não existe neste PostgreSQL; a
configuração alternativa `adope_native` não contém a tabela `users`. Nenhum
desses bancos foi alterado para simular uma instalação funcional da aplicação.

Com uma sessão autenticada do Workspace, a consulta `/boards` confirmou um
Grupo e os quadros `Inbox`, `Semente`, `Meada Digital`, `Gastro Oceânica ·
Requisitos de desenvolvimento`, `SafDoulas`, `Muda`, `Adope` e `Coleções`.
Não havia quadros fixos `Core`, `Workspace` e `Control`. Foi criado pela API
autenticada o quadro `Workspace`, vinculado ao ambiente `orbit`, no Grupo já
existente, com listas `Backlog`, `Próximas`, `Em execução`, `Revisão` e
`Concluído`. O card `Gateway autenticado Workspace → Forge` registra a demanda
do objetivo ativo e permanece no Backlog; ele ainda não foi despachado nem
executado pelo Forge.

Nova leitura autenticada confirmou que `/environment-management/overview` e
`/environment-management/environments` no Workspace retornam `409`. O registro
do plugin Workspace está bloqueado pela dependência `delivery`, embora o proxy
faça chamadas diretas ao Control e não use o runner Delivery. No Control,
`/environment-management/environments` também retorna `409`, e tanto
`environment-management` quanto `control-console` aparecem desativados por essa
cadeia de dependência. A definição `environment-management` permanece ausente
do catálogo de código do Forge; a API `/plugins` do Forge atualmente lista
somente Delivery. Isso confirma uma lacuna de contrato/registro, não apenas uma
configuração inválida de token.

O Forge e o Workspace mantêm bancos diferentes e listas de quadros distintas.
O endpoint de execução do Forge não recebe a identidade nem o ID do card do
Workspace; assim, a autenticação ROOT restaurada e o novo card não demonstram
um despacho real. A execução Codex e os workers locais ainda existem no
Workspace e não há gateway autenticado Workspace → Forge. As linhas da matriz
que descrevem ausência de sessão ROOT ficam substituídas por esta revalidação;
as lacunas de execução, integração Control, catálogo e quadros Core/Control
continuam abertas.

### Atualização de execução Workspace → Forge — 2026-11-29

Esta atualização substitui as afirmações anteriores deste documento sobre a
ausência do gateway e sobre a execução de cartões no Workspace. O serviço agora
despacha execuções Codex para uma fila persistida no Forge. Workspace conserva
o run e seu histórico; Forge é o único worker e executor de código. O protocolo
assina o payload e a audiência com HMAC, consome nonces de uso único e mantém o
mesmo UUID da execução nos dois bancos, sem cartão sombra.

Antes de despachar, Workspace captura a revisão monotônica do cartão, o contexto
compilado, o manifesto, o ator, as permissões e o escopo de escrita. Forge
revalida a autorização no Workspace antes de executar e novamente dentro do
lease físico, imediatamente antes de chamar Codex. Mudanças no cartão, contexto,
configuração, permissões ou autorização cancelam a execução. Status, etapa,
logs, saída e cancelamento retornam ao Workspace por gateway autenticado. O
Workspace não inicia worker Codex nem faz fallback local.

Limites ainda explícitos: execução remota com checkout isolado não está
disponível e retorna conflito; executor de plugin e integrações também são
recusados até terem contratos e conexões conciliados no Forge. Os serviços
locais Workspace e Forge foram recompilados e reiniciados. Ambos responderam
200 em `/health`; sondagens com HMAC válido e payload incompleto chegaram à
validação de negócio e retornaram 400 nos dois sentidos, sem disparar Codex.
Durante a sondagem foi corrigida uma falha no callback do Workspace que enviava
headers de sucesso antes de aguardar a autorização; a regressão tem teste
dedicado.

As migrações 228 da fila Forge e do registro de nonces Workspace foram aplicadas
nos bancos locais isolados. O backup pré-migração do Forge foi criado e
verificado como arquivo local criptografado; a cópia em nuvem não foi enviada no
modo local-only de desenvolvimento. A permissão de leitura, inserção e remoção
da tabela de nonces foi concedida ao papel da aplicação Forge porque a tabela
existente pertencia ao papel PostgreSQL e impedia o backup e a operação do
gateway.

Validação desta atualização: `shared check` aprovado em `@orbit/core-source`
1.17.132; TypeScript passou nas APIs de Forge, Workspace, Safdoulas, Suindá,
Gastro Oceânica, Rumo, Adope e Control; as suites completas anteriores de API
passaram no Workspace (401 testes) e Forge (414 testes). Testes focados do
gateway e da fila passaram em Workspace e Forge, incluindo a rejeição de
autorização sem queda do servidor. A verificação global de catálogo continua reportando uma
divergência pré-existente do contrato `environment-management` entre Forge e
Adope; ela não foi declarada aprovada por esta mudança. Os demais gaps da
matriz anterior — incluindo instalação e remoção de plugins pelo Control,
scaffold realmente derivado do Core e deploy resiliente pelo board — permanecem
em aberto e não são resolvidos pelo gateway de execução.

### Revalidação operacional Workspace–Control — 2026-11-29

Esta atualização substitui os diagnósticos anteriores deste documento sobre a
ponte e o monitoramento do Control. Workspace agora encaminha as operações de
ambiente por uma requisição HMAC de curta duração, com audiência, hash do corpo,
ID, nonce e allowlist de rotas. Control valida a assinatura e consome o nonce
na tabela `workspace_control_gateway_nonces` antes de despachar a operação. O
Workspace verifica `environments.read` ou `environments.manage` antes de assinar;
as rotas de escrita continuam submetidas às permissões locais do Control.

Para provisionar quadros, Control usa a API autenticada do Workspace com uma
identidade local de serviço que possui `workspaces.read`, `boards.read`,
`boards.write` e `projects.write`, além de participação nos Grupos existentes.
O token fica somente no `.env` privado do Control. A operação passa pela API
Workspace e mantém a validação e o vínculo `project_environment_id`; não acessa
o banco Workspace diretamente.

O Control local foi registrado como unidades de usuário
`native-control-api.service` e `native-control-web.service`, ambas limitadas a
loopback. O API usa `products/control/control-applications.json` e diretórios
isolados em `products/control/state/` e `products/control/backups/`. As variáveis
de runtime são aplicadas depois do ambiente importado pelo systemd para impedir
que overrides herdados de outro produto apontem o Control para catálogo ou
estado da Safdoulas. Workspace e Control responderam 200 nos healthchecks; a
Web do Control respondeu 200 em `http://127.0.0.1:3013/`.

A migration `226_workspace_control_gateway.sql` foi aplicada no banco isolado
`orbit_control`, e a tabela anti-replay foi confirmada. O ledger histórico da
migration `225_cms_toolkit.sql` não foi reescrito: a camada compartilhada aceita
somente o par de checksums antigo/atual explicitamente registrado e não reaplica
o SQL de uma migration já aplicada. O `shared check` passou em
`@orbit/core-source` 1.17.133 e `@orbit/ui-source` 1.4.85.

A verificação autenticada ponta a ponta retornou 200 para o inventário de oito
ambientes, compatibilidade do runtime, monitoramento RAG e métricas de economia
de IA. O endpoint de provisionamento consultou o Grupo existente pelo token de
serviço. A credencial bearer antiga do Workspace foi removida da configuração
local depois da migração para HMAC.

A conciliação também revelou registros CMS indevidos em Rumo e Gastro. Eles
foram removidos desses dois bootstraps; Forge mantém as definições da fonte de
verdade e Adope mantém a composição de CMS. `scripts/verify-plugin-compatibility.mjs`
voltou a passar. `npm run orbit -- core verify --run` passou nas duas etapas:
reconciliação Forge, projeções compartilhadas, 60 testes do Core sem plugins de
domínio e builds de Control e Adope. Os builds de API de Rumo e Gastro passaram.

Suites completas de API executadas nesta atualização: Control, 404 aprovados e
3 ignorados; Workspace, 408 aprovados e 1 ignorado. Os builds de API de Control
e Workspace também passaram. Serviços e endpoints foram conferidos novamente
após carregar as configurações locais atualizadas.
