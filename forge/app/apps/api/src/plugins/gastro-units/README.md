# gastro-units

Plugin filho de `workspaces` para compor unidades/filiais da Gastro Oceânica sem alterar os IDs de escopo existentes. O Forge mantém a definição canônica; os endpoints de unidade e o metadado de banco são específicos do runtime Gastro.

Rotas ROOT: `GET /units`, `POST /units`, `PATCH /units/:id`, `GET /units/:id/members`, `PUT /units/:id/members/:userId` e `DELETE /units/:id/members/:userId`. Contexto autorizado: `GET /units/context`.
