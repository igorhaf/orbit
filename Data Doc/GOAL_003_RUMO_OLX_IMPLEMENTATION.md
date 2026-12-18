# Goal 003 — andamento da investigação Rumo/OLX

Estado em 2026-12-15: diagnóstico inicial, **implementação não iniciada**. A matriz preliminar está em `RUMO_OLX_COMPONENT_REUSE_MATRIX.md`. A base Git é `main` / `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, com alterações locais preexistentes; `git status --short --untracked-files=all` registrou 310 caminhos antes da matriz. Não houve commit, migração ou início de serviço.

A investigação de referência está sujeita à documentação oficial da OLX: [categorias e integrações](https://developers.olx.com.br/anuncio/home.html), [importação](https://developers.olx.com.br/anuncio/api/import.html) e [chat](https://developers.olx.com.br/chat/home.html). A lista oficial não demonstra suporte para toda categoria doméstica e a API de anúncios exige OAuth e condições de contratação. A disponibilidade real para a conta pretendida permanece não verificada. A existência de API oficial não prova que todas as categorias tenham suporte e não substitui o fluxo de confirmação, reconciliação e autorização solicitados.

## Evidência de baseline

- Forge, `spider.spec.ts` e `operations-route.spec.ts`: 7/7 passaram na API usando Node 24 e `tsx`; primeira tentativa na raiz de `forge/app` falhou ao carregar decorators por usar o diretório de execução incorreto, e foi repetida no diretório API.
- Rumo, `codex-provider.policy.spec.ts` e `queue-management.spec.ts`: 6/6 passaram, com simulações locais e sem provedor real.
- Não foram testados os demais módulos, banco, interface, integração real, nem funcionalidades OLX. Não interpretar as duas suítes focadas como validação integral de regressões.

## Estado dos requisitos

Diagnóstico e matriz: **parcial**. Infraestrutura de automação, domínio de produtos, estados, persistência, permissões de domínio, operações OLX, sessão, fila, reconciliação, chat, IA, interface, notificações e monitoramento: **planejados, sem implementação neste Goal**. Validação operacional: **pendente**. A integração requer confirmação de suporte da conta/categorias e autorização específica antes de publicar anúncios reais ou enviar mensagens a terceiros.

## Retomada

1. Completar inventário de plugin, persistência, arquivos e testes, preservando alterações locais; revisar a matriz.
2. Definir contrato executável para categorias OLX com base em fontes oficiais e capacidade de sessão, e decidir componente de automação a partir dos limites reais do spider público.
3. Implementar domínio Rumo e fluxo completo por etapas, com efeitos externos confirmados, isolamento por conta e testes isolados. Não anunciar integração baseada apenas em mocks.
4. Produzir a documentação restante solicitada pelo Goal e atualizar cobertura, progresso e base de conhecimento com evidências das alterações efetivas.

## Incremento posterior — evolução dos plugins

Implementado código parcial para rascunhos no Rumo e primitivas genéricas do spider, com registro dos plugins e tela. A migração não foi aplicada. Publicação, chat, autenticação, automação OLX e IA específica continuam pendentes. Ver arquivos `RUMO_OLX_*` e relatório de testes. Os parágrafos anteriores registram o estado histórico antes deste incremento.

## Continuação — imagens e sugestões

Criada migration `248_rumo_sale_images.sql` e endpoints autenticados para imagem de produto, com limite de 8 MB/20 imagens, verificação de assinatura e vínculo pelo proprietário. A migração não foi aplicada nem testada contra PostgreSQL. A interface permite anexar, visualizar e remover imagens.

Criado `RumoOlxAiAssistance` em `ai-assistance.ts`: chama `completeUntrustedText`, valida a resposta JSON, e entrega texto para revisão antes de usar. A chamada real ao provedor não foi executada. Requer `ai.write` e plugin IA habilitado. A informação de token não foi medida nesta revisão.

Os arquivos experimentais `olx-client.ts`, `operation-ledger.ts` e migration `247_rumo_olx_operations.sql` foram iniciados, mas ainda não foram integrados, validados ou ligados a um worker; não há publicação, reconciliação ou chat operacional. Não usar esses arquivos como prova de integração externa.

Testes focados Rumo: 7/7 passaram (incluindo sugestões e isolamento/validação de imagem), sem banco ou provedor real; ESLint do componente passou. TypeScript API aponta três erros anteriores de Vault. Nenhum serviço foi reiniciado.

Atualização de testes: o cliente OLX experimental passou em três testes com transporte simulado (submissão pendente, erro de rede inconclusivo e confirmação por status). Ele continua sem integração ao serviço, conta ou worker e não foi validado contra a OLX.

## Continuação — conversas e atributos

O incremento adiciona tabelas locais de conversas e mensagens (`250_rumo_olx_chat.sql`) com restrição por proprietário, leitura de conversas/mensagens, marcação de leitura e rascunho de resposta. A UI também consulta essas rotas e lista operações. Não há ingestão de conversas da OLX, envio, nem worker conectado; a criação de rascunho não envia uma mensagem. `251_rumo_listing_fields.sql` acrescenta tipo, características, valor pago e campos de categoria/atributos externos ao modelo. Migrations 246–251 não foram aplicadas nesta execução. A experiência ainda depende da implementação e verificação do adaptador externo, inclusive sessão e confirmação de efeitos.

A suíte unitária focada do Rumo com testes de chat, anúncios, sessão, IA e cliente simulado passou 13/13; ESLint focal da interface passou. Os testes não acessaram banco real, OLX, navegador ou IA real. O Goal segue incompleto.


## Retomada técnica registrada em 2026-12-15

A correção da sessão passou a reconhecer a tela autenticada /anuncios (HTTP 200) como positiva e o redirecionamento para /acesso/401 como expiração. Ao concluir a captura, o serviço faz uma verificação imediata; o worker, se usado, exige estado valid. A validação de prontidão agora verifica título, descrição, preço, categoria, disponibilidade e imagens selecionadas do produto. Overview calcula conversas não lidas e operações a partir das tabelas persistidas. Editor envia categoria e seleção de imagens.

Essas mudanças foram feitas no código, mas não foram testadas nesta retomada. Não houve uso de banco, browser, serviço ou OLX real. A auditoria ainda encontra o worker fora da lista de providers, sem adaptador de operação, sem rota de enqueue, sem sincronização e sem envio/recebimento de chat. O Goal 003 permanece incompleto. A API OLX pública consultada nesta retomada documenta OAuth e categorias Autos/Imóveis/Peças/Agro para anúncios; chat requer escopos e webhook/endpoints oficiais. Isso não valida anúncios domésticos pela API nem autoriza declarar automação web concluída.



## Incremento 3 — publicação assistida ainda sem validação

A fila está conectada ao controller e worker no Rumo; browser-adapter.ts usa sessão cifrada do proprietário, Playwright visível, escopo de rede fixo OLX, formulário/imagens, confirmação e reconciliação. Publicação é a única operação implementada; update/sync recusam 409. Após tentativa de envio sem prova suficiente, o estado é inconclusivo e só pode sair por reconciliação humana, evitando duplicação. Intervenções antes do submit podem ser repetidas até três vezes. Edição de produto/anúncio é bloqueada enquanto existe operação ativa.

O adaptador, a cobertura de tela real, migrations, captcha e conta não foram testados; nenhuma publicação real foi acionada. Chat ainda só armazena drafts/records locais. Goal permanece incompleto, e lacunas estão em RUMO_OLX_PENDING_ITEMS.md.


## Snapshot Git desta retomada

Branch main, HEAD 71ba64f82ce4b9f9f35295f04aca6b02c60906a5. Working tree tem 331 entradas de status no momento do snapshot, incluindo alterações extensas preexistentes fora do Goal 003; não houve stage, commit, reset ou descarte. Os arquivos Data Doc/ estão não rastreados na árvore compartilhada, e alterações em main.ts/runtimes coexistem com modificações anteriores, portanto não atribuir o conjunto inteiro desta árvore ao Goal 003.

## Critérios de aceite — situação atual

| # | Critério | Situação em código/evidência |
|---:|---|---|
| 1 | Interface de produtos/anúncios | Parcial: CRUD, imagens, editor, indicadores e operações focados; ainda sem experiência completa por categoria |
| 2 | Integração OLX específica | Parcial: adapter de publicação nova via Playwright; dependência de browser gráfico e selectors sem validação |
| 3 | Publicação/atualização com confirmação | Parcial: publish executável; sucesso requer URL/ID; atualização não implementada |
| 4 | Sync e reconciliação bidirecional | Parcial: conciliação humana de resultado incerto; importação e sync ausentes |
| 5 | Chat integrado | Parcial: modelo local e rascunhos; webhook/ingestão e envio externo ausentes |
| 6 | IA existente | Parcial: título/descrição estruturados; imagem, preços, mensagens e diagnóstico ausentes |
| 7 | Preço baseado em evidências | Pendente |
| 8 | Determinismo sem token desnecessário | Parcial: validação, estados, filas, contagens e browser são código; IA só na solicitação de texto |
| 9 | Diagnóstico e notificação de exceções | Parcial: códigos de erro e avisos de operação; diagnóstico IA não implementado |
| 10 | Rastreabilidade operacional | Parcial: ledger/eventos/leases implementados em migration e worker; banco não validado |
| 11 | Isolamento de sessão/dados | Implementado em código (owner-scoped + storage state cifrado); ainda não validado em banco/runtime |
| 12 | Compatibilidade componentes compartilhados | Parcial: spider/notification contracts projetados; reconciliação integral Forge/Core pendente |
| 13 | Regressões | Pendente; não rodadas nesta retomada |
| 14 | Testes aplicáveis | Parcial: lint focal aprovado; TS mantém falhas alheias descritas; sem suítes de teste |
| 15 | Documentação | Implementada/atualizada em Data Doc; documentação registra limitações |
| 16 | Validação operacional externa | Pendente: conta, 2FA, formulário, publicação e chat não usados |

O Goal 003 ainda não atende fechamento integral. O código de publicação assistida e a sessão podem ser testados pela pessoa usuária, mas não devem ser considerados validados antes disso.

## Incremento 4 — continuidade registrada como Goal (2026-12-15)

Este Goal permanece ativo até que todo trabalho implementável esteja concluído e as dependências operacionais estejam delimitadas. Foram acrescentados:

- Edição autenticada de anúncio pelo browser visível, com confirmação positiva; o formulário OLX real ainda precisa ser validado manualmente.
- Espera limitada de até cinco minutos para o titular resolver CAPTCHA/desafio no browser visível; a lease do worker foi ampliada para dez minutos. Resultado ambíguo após submit continua sem retry automático.
- Sincronização somente de leitura do anúncio público, extraindo metadados JSON-LD/Open Graph para `external_snapshot`, sem sobrescrever campos locais. Estado pode ser `partial`, `in_sync` ou `divergent`.
- Análise opcional de até três imagens locais, máximo agregado de 6 MiB, via capacidade Codex de texto não confiável com ferramentas de execução desabilitadas.
- Autorização OAuth oficial OLX, estado aleatório de uso único, token de acesso criptografado, ativação de webhook, ingestão idempotente de mensagens, rascunhos, sugestão de resposta sem envio e envio explícito pela API. Envio inconclusivo fica bloqueado para retry e oferece conciliação manual.
- Webhook isolado no subplugin, segredo aleatório guardado somente como hash, allowlist de IP configurável (padrão documentado pela OLX), limite de requisições e notificação pelo Core.

### Estado honesto dos critérios

O fluxo de cadastro, rascunho, publicação/edição, sincronização pública, operação/histórico, chat OAuth/webhook, sessão manual e sugestões de IA agora tem implementação no código. Isso não equivale a validação operacional. Não foram aplicadas migrations nem executados testes, build, browser ou chamadas OLX nesta retomada.

Foi acrescentado diagnóstico IA limitado ao código de erro e contexto fechado da operação; ainda não foi exercitado. Não há coletor confiável de anúncios comparáveis para recomendações de preço fundamentadas; snapshot de um anúncio não constitui amostra de mercado. A API oficial OLX exige que o integrador registre e receba credenciais da aplicação. A taxonomia dinâmica de categorias e os campos reais do formulário OLX precisam de conferência humana.


## Auditoria dos critérios de aceite do Goal 003 — 2026-12-15

| # | Critério | Estado | Evidência / limite |
|---:|---|---|---|
| 1 | Interface de produto e anúncio | Parcial | Página e controllers implementados; migrations ainda não aplicadas nem interface funcionalmente validada. |
| 2 | Integração específica OLX | Parcial | Browser adapter e API OAuth/webhook; falta credencial aprovada e validação na conta. |
| 3 | Publicação e atualização verificáveis | Parcial | Fluxos e evidências implementados; selectors e confirmação real ainda não validados. |
| 4 | Sync e reconciliação | Parcial | Sync público cria snapshot não destrutivo; leitura pode ser parcial, sem importação de anúncios sem vínculo. |
| 5 | Chat integrado | Parcial | OAuth, webhook, drafts, envio e conciliação implementados; dependem de app aprovada e validação operacional. |
| 6 | Autopreenchimento pelo plugin IA existente | Parcial | Reusa Codex existente com imagens e ferramentas desabilitadas; saída atual cobre texto, não todos campos estruturados. |
| 7 | Preço distingue estimativa e evidência | Parcial | Nenhum preço automático é inventado; falta fonte/amostra rastreável de comparáveis. |
| 8 | Processamento determinístico economiza IA | Parcial | Validação, ledger, idempotência e sync são determinísticos; nenhuma telemetria/integração foi exercitada. |
| 9 | Diagnóstico e notificação de exceções | Parcial | Diagnóstico IA limitado a erro/contexto fechado e notificações Core; sem execução real. |
| 10 | Rastreamento operacional | Parcial | Ledger/eventos e estados implementados; sem verificação no banco aplicado. |
| 11 | Isolamento de sessões/dados | Parcial | owner scope, cifra, hashes de webhook e allowlist no código; sem teste de isolamento. |
| 12 | Compatibilidade dos componentes compartilhados | Parcial | Mudança de Core limitada ao bypass explícito de callback/webhook; regressão Forge/Core não executada. |
| 13 | Regressões avaliadas | Pendente | Nenhuma suíte foi executada nesta retomada. |
| 14 | Testes aplicáveis executados | Pendente | Por instrução do usuário, testes funcionais OLX ficam para validação manual; esta rodada também não executou unitários. |
| 15 | Documentação atualizada | Implementado | Adendos em Data Doc e relatórios complementares desta etapa. |
| 16 | Capacidade externa validada ou classificada | Parcial | OAuth/aplicação, 2FA/CAPTCHA, migrations e browser estão explicitamente pendentes em `RUMO_OLX_PENDING_ITEMS.md`. |

**Estado integral do Goal:** não concluído. A implementação local foi ampliada e documentada, mas permanecem critérios parciais e validações operacionais/manuais descritas acima. Não marcar como validado antes da execução no ambiente Rumo autorizado.


## Incremento 5 — periodicidade e evidência de preços (2026-12-15)

Implementados endpoint autenticado `GET/PATCH /olx/settings` e intervalo de sincronização pública por proprietário (0 desativa; 15–10080 minutos habilita). O worker verifica anúncios externos já vinculados a cada 15 segundos, cria no máximo 20 operações por ciclo, usa `SKIP LOCKED`, respeita lease/estados ativos e agenda nova consulta apenas após o intervalo. Leitura 404 agora registra `external_state=not_found` e divergência sem apagar dados locais; outros erros recebem notificação distinta, sem rotulá-los como anúncio inexistente.

A migration `255_rumo_olx_scheduled_sync.sql` cria configurações e marcação de agenda. A migration `256_rumo_sale_price_observations.sql` adiciona observações owner-scoped. A tela aceita URLs públicas OLX, título, preço pedido, condição e região; exibe faixa/mediana de preços pedidos em janela de 90 dias, agrupadas por região e compatíveis com condição, exclui anúncio próprio vinculado, permite remover e não altera o preço cadastrado. As referências são inseridas manualmente; não existe coleta automática/crawler de comparáveis e mediana não equivale a preço de venda nem a recomendação automática.

ESLint focal API e `OlxPage.tsx` passou após estas mudanças. O primeiro `tsc` encontrou três erros novos de tipos/assinatura no registro manual de preços; foram corrigidos. A nova execução de `tsc` e ESLint está pendente deste ajuste final. Não executar testes funcionais, browser, migrations, serviços ou OLX; essas limitações e passos de validação manual estão abaixo.


## Incremento 6 — integração determinística do Spider

A leitura pública do adapter deixou de iniciar browser headless. Agora usa o helper genérico do Spider existente em Rumo, com DNS pinado, escopo de hostname exato, HTTPS, limite de corpo/tempo e sem redirects ou retries; extrai metadados estruturados e grava snapshot. Isso melhora latência e reduz consumo de memória. Publish/update ainda exigem browser autenticado visível. ESLint final API e UI aprovado; TSC API não acusa arquivos deste Goal, restando três falhas Vault; TSC web ainda falha em contratos/rotas preexistentes. Nenhum teste foi executado.

A UI de evidência agora habilita ação explícita para copiar a mediana ao campo “Valor pretendido” somente com três ou mais anúncios comparáveis na mesma região/condição. Nada é salvo/publicado sem o usuário acionar “Salvar produto”; com amostra menor, o botão permanece desabilitado.


## Incremento 7 — vínculo de anúncios existentes

Adicionado `POST /olx/listings/:id/link`: recebe URL HTTPS OLX, extrai ID, verifica escopo do proprietário, evita anúncio/operação já vinculados e registra `pending_verification` sem sobrescrever título, descrição, preço, produto ou categoria locais. A UI pode vincular ao rascunho atual e então solicitar sync. Só após leitura externa válida o ledger registra estado `published`, snapshot e divergência/compatibilidade; 404 marca `not_found` e mantém vínculo/dados para análise. Sem migration adicional.


## Status consolidado dos critérios de aceite — 2026-12-15

| # | Critério | Situação atual |
|---:|---|---|
| 1 | Interface de produtos/anúncios | Implementada em código; UI não exercitada em runtime |
| 2 | Integração específica OLX | Adaptadores browser/API e subplugin presentes; sessão/categoria reais pendentes |
| 3 | Publicar/atualizar com confirmação | Implementado com evidência de resultado e estado inconclusivo; não validado na conta |
| 4 | Sync/reconciliação | Link de URL, sync manual/periódico e snapshot implementados; sem descoberta automática e sem sobrescrita local |
| 5 | Chat | OAuth, webhook, deduplicação, sugestão, envio explícito e reconciliação implementados; operação real pendente |
| 6 | IA existente | Sugestão estruturada para título/descrição, imagens, resposta e diagnóstico; sem chamada real nesta tarefa |
| 7 | Evidência/preço | Comparáveis manuais com mediana determinística por região/condição e janela; não são preços vendidos nem coleta automática |
| 8 | Determinismo/economia de tokens | Sync, validações, comparações, agenda e mediana são determinísticos; IA só sob ação explícita |
| 9 | Erros/diagnóstico/notificações | Códigos e notificações presentes; diagnóstico IA acionado pela UI, não chamado automaticamente para todo erro |
| 10 | Rastreabilidade | Ledger/eventos/lease e histórico de operações no modelo; DB não aplicado/verificado |
| 11 | Isolamento | Escopo por proprietário e sessão cifrada implementados no código; DB/runtime pendentes |
| 12 | Componentes compartilhados | Spider HTTPS sincronizado entre Forge/Rumo; leitura pública Rumo usa DNS pinado; regressão Forge não executada |
| 13 | Regressões | Não executadas nesta retomada, conforme combinado para validação posterior |
| 14 | Testes aplicáveis | Lint e análise estática executados; suítes e cenários funcionais não executados |
| 15 | Documentação | Relatórios complementares atualizados sob `Data Doc/` |
| 16 | Operação externa | Pendente de migrations, conta/2FA, seletores/categoria, OAuth/webhook e validação autorizada |

A implementação está pronta para validação no ambiente do usuário, mas não deve ser descrita como integração operacionalmente validada. O vínculo de anúncio é explícito e não importa/mescla conteúdo por suposição; sync guarda snapshot separado.


### Evidência final do incremento 7

ESLint focal da API Rumo/Spider, da página OLX e da cópia Spider Forge passou. TSC API final reporta só três referências a métodos ausentes em specs Vault; TSC Web reporta Collections geradas sem as rotas correspondentes e tipos Trello/ListIntegration ausentes em componentes de quadro, sem apontar OlxPage. `git diff --check` passou. Sem suites de teste, DB/migrations, Chromium, OAuth/2FA ou operações reais.
