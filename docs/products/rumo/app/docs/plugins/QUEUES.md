# Filas e controle manual

A página `/queues` mostra prompts, comentários, execuções de cartões e pipelines de deploy. Os controles de fila permitem pausar ou retomar manualmente as filas de IA do usuário; ROOT também pode administrar as filas de outros usuários. Delivery mantém controle independente.

Itens ativos e o histórico recente são exibidos por fluxo, respeitando as permissões do usuário. O catálogo não retorna prompts, respostas ou corpos dos comentários.

API: `GET /codex/queue`; `PATCH /codex/queue` com `paused` e `userId` opcional (outros usuários apenas ROOT); `GET /codex/queues` para o catálogo.

A barra global de status e a consulta de cotas do Codex foram removidas. Não há pausa nem retomada automática por cota; as filas continuam com controle manual.

Validação: `queue-management.spec.ts` cobre permissões, preferências e pausa manual.
