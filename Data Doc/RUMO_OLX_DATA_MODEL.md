# Persistência implementada — parcial

`products/rumo/app/apps/api/sql/migrations/246_rumo_olx.sql` define `rumo_sale_products` e `rumo_sale_listings`, ambas associadas ao proprietário; a chave composta do produto impede associação de anúncio entre proprietários. A migração não foi executada. Dados de chat, imagens, histórico de operação e sessão ainda não possuem tabelas neste incremento.

Continuação: `248_rumo_sale_images.sql` adiciona imagens por produto e proprietário com chave composta, hash e limite de tamanho. Ainda não aplicada nem verificada em PostgreSQL. `247_rumo_olx_operations.sql` é rascunho de ledger ainda não integrado a worker.

`250_rumo_olx_chat.sql` declara conversas e mensagens vinculadas ao proprietário, com chave de deduplicação externa; rascunhos locais não são mensagens enviadas. `251_rumo_listing_fields.sql` amplia campos de produto e anúncio. As migrations ainda não foram aplicadas ou validadas em banco.


## Estado consolidado das migrations

- 246_rumo_olx.sql: produtos e anúncios por proprietário, relação composta.
- 247_rumo_olx_operations.sql: fila/ledger, lease, chave de idempotência, eventos append-only e bloqueio de operação ativa por anúncio.
- 248_rumo_sale_images.sql: blobs de imagem por produto, SHA-256 e limite de 8 MiB.
- 249_rumo_olx_session.sql: sessão cifrada por proprietário e intervalo de verificação.
- 250_rumo_olx_chat.sql: conversas/mensagens, deduplicação por ID externo e estados draft/queued/sent.
- 251_rumo_listing_fields.sql: tipo/características/valor original e categoria/atributos/imagens selecionadas no anúncio.

Todas permanecem arquivos pendentes de aplicação; nenhum banco foi alterado nesta retomada. selected_image_ids é array UUID sem FK por elemento; a validação de prontidão consulta IDs do mesmo produto/proprietário, mas a consistência da gravação ainda requer integração real de banco.



## Migration 252 — localização para anúncio

252_rumo_sale_postal_code.sql adiciona postal_code opcional ao produto Rumo, com 8 dígitos e restrição DB. O campo é owner-scoped, enviado somente ao formulário OLX como CEP e não é incluído no pacote de fatos enviado à IA. A migration ainda não foi aplicada.

## Adendo 2026-12-15

- `rumo_sale_listings.external_snapshot` guarda JSON público observado da OLX sem sobrescrever título, descrição ou preço local.
- `rumo_sale_listings.sync_state`: `unknown`, `partial`, `in_sync` ou `divergent`.
- `rumo_olx_api_connections` armazena access token cifrado, scopes pedidos, hash/expiração do state OAuth e hash do segredo webhook. Token de acesso e segredo de webhook não aparecem em consultas de status.
- Messages outgoing reutilizam `external_id` como nonce enviado ao endpoint OLX; estado `queued` ou `inconclusive` bloqueia nova tentativa automática. `sent` só ocorre no HTTP 200 documentado ou após conciliação manual.
- Migration adicional: `253_rumo_olx_external_snapshot.sql`, `254_rumo_olx_api_connection.sql`. Continuam pendentes de aplicação.



## Migrations 255–256 — agenda e evidência de preço

- `rumo_olx_settings`: uma configuração por `owner_id`; intervalo de sync automático `0` ou entre 15 e 10080 minutos.
- `rumo_sale_listings.scheduled_sync_at`: marca o próximo ciclo permitido e reduz duplicação de operações agendadas.
- `rumo_sale_price_observations`: referência de preço pedido por produto e proprietário, com ID externo extraído de URL OLX, título, centavos, condição, região e data de observação; chave única por proprietário/produto/URL e FK composta de produto/proprietário.
- Resumo ignora referências com mais de 90 dias, agrupa regiões, aceita condição compatível ou ausente e exclui o anúncio do próprio produto quando já vinculado. É evidência de preço anunciado, não preço transacionado.

Migrations 255–256 ainda não foram aplicadas nem validadas contra PostgreSQL.


O estado `external_state=pending_verification` indica URL vinculada manualmente ainda não confirmada. `external_state=published` só é gravado após evidência retornada pelo adapter; 404 mantém o cadastro e marca `not_found`. Não foi adicionada migration para essa associação.

O comparador exclui anúncios do próprio proprietário pelo ID externo em qualquer produto local, evitando que um anúncio próprio cadastrado sob outro produto distorça a mediana.
