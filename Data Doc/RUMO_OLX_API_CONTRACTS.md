# Contratos da API — parcial

O controller `RumoOlxController` oferece GET `/olx/overview`, GET/POST `/olx/products`, PATCH `/olx/products/:id`, GET/POST `/olx/listings` e PATCH `/olx/listings/:id`. Exige usuário autenticado, plugin ativo e permissão, e nega acesso em simulação. Entradas aceitam apenas campos listados nos validadores; não é permitido definir estado externo pela API. Não há endpoint operacional para publicar ou enviar mensagens.

Continuação: `GET /olx/chats`, `GET /olx/chats/:id/messages`, `POST /olx/chats/:id/drafts`, `POST /olx/chats/:id/read`, `GET /olx/operations` e `POST /olx/operations/:id/cancel`. Todos seguem autorização do controller e escopo do proprietário. São operações locais: não importam nem enviam mensagens. Não há rota de enfileiramento publicada nesta etapa.


## Rotas de sessão presentes no código

GET /olx/session lê estado e intervalo sem expor storage state; POST /olx/session/connect inicia navegador somente se DISPLAY/Wayland existe; POST /olx/session/complete captura cookies/origins OLX e cifra; PATCH /olx/session/settings aceita intervalo inteiro de 5–1440 min; DELETE /olx/session revoga storage local. O controller verifica autenticação, plugin, permissão e simulação.

A verificação consulta https://conta.olx.com.br/anuncios sem seguir redirects: 401 ou redirect para /acesso classificam expiração; HTTP 200 na rota exata /anuncios classifica sessão válida; demais respostas permanecem desconhecidas. A mudança ainda não passou por validação funcional e não prova autorização OAuth.

O editor persiste external_category e selected_image_ids. publicationReadiness(owner,id) confere título, descrição, preço positivo, categoria, imagens pertencentes ao produto e disponibilidade. Ainda não há endpoint operacional de enqueue porque não existe executor OLX registrado.



## Enfileiramento operacional — incremento 3

POST /olx/listings/:id/operations aceita {request_id, kind, confirmed}; o kind ainda precisa estar entre publish/update/sync no validador, mas controller implementa somente publish e retorna 409 para update/sync. confirmed precisa ser true, request_id é UUID idempotente, sessão deve estar validada e readiness exige título, descrição, preço positivo, categoria, imagem válida selecionada e produto available. POST /olx/operations/:id/cancel cancela somente queued; POST /olx/operations/:id/retry reexecuta apenas estado intervention e até três tentativas; POST /olx/operations/:id/reconcile registra uma declaração humana confirmada de publicado com ID/URL ou não publicado. URL precisa ser HTTPS em domínio OLX. Operações ambíguas não são repetidas automaticamente.

## Adendo 2026-12-15 — contratos implementados nesta retomada

- `GET /olx/api-connection`: estado sem expor segredo, token ou URL secreta; `requested_scopes` são pedidos, não declaração dos scopes concedidos.
- `POST /olx/api-connection/connect`: cria `state` OAuth de uso único, expira em dez minutos e devolve URL oficial.
- `GET /olx/oauth/callback`: callback aberto somente para o redirect OAuth, consome o estado uma vez, troca o code e grava o token criptografado; redireciona à página `/olx` com resultado genérico.
- `POST /olx/api-connection/webhook`: registra endpoint HTTPS público na OLX e persiste hash do segredo somente após confirmação `200/201`.
- `DELETE /olx/api-connection`: tenta desativar webhook e remove token/segredo local.
- `POST /olx/inbound/:secret`: ingresso público restrito ao plugin ativo, IPs permitidos e rate limit; não aceita autenticação do usuário no lugar do segredo de webhook.
- `POST /olx/operations/:id/diagnostic`: usa só contexto seguro do ledger e exige `ai.write`; não altera o estado da operação.
- `POST /olx/chats/:id/suggestions`: sugere resposta com base em até 20 mensagens e dados do anúncio, sem enviar.
- `POST /olx/chats/:id/messages/:messageId/send`: exige `confirmed: true`, envia rascunho pela API oficial. Resultado ambíguo é persistido como `inconclusive` e não repetido automaticamente.
- `POST /olx/chats/:id/messages/:messageId/reconcile`: exige confirmação explícita do usuário para resolver mensagem inconclusiva como enviada ou não enviada.
- Operações de anúncio `publish`, `update`, `sync`: requerem chave `request_id` e `confirmed: true`; sync exige vínculo externo e é leitura pública sem exigir sessão autenticada.

Os contratos não foram exercitados contra a OLX nem com migrations aplicadas. Ver pendências e pré-requisitos em `RUMO_OLX_PENDING_ITEMS.md`.



## Adendo — agenda de sync e comparáveis de preço (2026-12-15)

- `GET /olx/settings` retorna `{sync_interval_minutes}`. `PATCH /olx/settings` aceita somente esse campo; `0` desliga e `15..10080` define intervalo em minutos. A agenda só busca anúncios com ID e URL externos já vinculados; sincronização é leitura pública.
- `GET /olx/products/:id/price-observations` retorna até 100 referências e resumo de até 90 dias, por região, com count/min/mediana/max e tipo `asking_price`. A amostra inclui somente condição compatível (ou não informada) e exclui o próprio anúncio OLX vinculado.
- `POST /olx/products/:id/price-observations` registra referência manual (`source_url`, `title`, `price_cents`, opcional `item_condition`, `region`, `observed_at`), valida HTTPS/domínio OLX e id numérico do anúncio, limita texto e evita URL duplicada por produto/proprietário.
- `DELETE /olx/price-observations/:id` remove somente observação do proprietário. A UI não transforma resumo em preço local ou publicação.
- Consulta pública 404 vira estado `not_found` + divergência sem apagar o vínculo/cadastro local. Erros de rede e demais falhas não são classificados como 404.

Rotas e migrations não foram verificadas com DB; migration `255_rumo_olx_scheduled_sync.sql` e `256_rumo_sale_price_observations.sql` precisam ser aplicadas antes de uso.


## Transporte da leitura pública

A operação `sync` usa internamente `secureWebRequest` do Spider com GET HTTPS, host exato da URL já validada, DNS pinado para a conexão, timeout 10 s, corpo até 1 MiB, sem redirect/retry e `Accept` de HTML. Resposta 404 é distinguida; HTTP não-2xx, redirecionamentos, tipos inesperados e falhas de rede não são tratados como anúncio inexistente.


- `POST /olx/listings/:id/link` aceita `{external_url}` em HTTPS de domínio OLX e ID numérico reconhecido no path. A operação associa ao rascunho owner-scoped como `pending_verification`, sem importar conteúdo nem sobrescrever valores locais. Após o vínculo, acionar `sync`; somente leitura pública validada marca `published` e atualiza snapshot. URL 404 marca não localizado, preservando registro.
