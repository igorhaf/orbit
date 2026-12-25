# P06 — inventário preliminar dos 29 grupos

Corte atual `19a62d6667ae5e25bf84a3b01db804601b57ad84`. A origem é a reconstrução histórica arquivada; identidade exata do evento original permanece indeterminada. Linhas abaixo se referem ao recorte histórico, não ao HEAD atual. A decisão ainda exige revisão individual de vínculos e contratos.

| ID | Símbolo | Origem: linha | Destino: linha | Impacto | Decisão inicial |
|---:|---|---|---|---|---|
| 1 | `PublicWorkspaceBrandingController.current` | 155 | 18 | conditions, returns, calls, initializers, receiverAccess | candidato; revisar contexto e binding |
| 2 | `PublicWorkspaceBrandingController.constructor` | ausente | 17 | assignments | revisar declaração e continuidade |
| 3 | `WorkspaceBrandingController.read` | 147 | 10 | returns, calls, initializers, receiverAccess | candidato; revisar contexto e binding |
| 4 | `WorkspaceBrandingController.constructor` | ausente | 9 | assignments | revisar declaração e continuidade |
| 5 | `WorkspaceBrandingController.update` | 148 | 11 | returns, calls, initializers, receiverAccess | candidato; revisar contexto e binding |
| 6 | `PublicWorkspaceBrandingController` | ausente | 15 | calls, initializers | revisar declaração e continuidade |
| 7 | `WorkspaceBrandingController.verify` | 149 | 12 | returns, calls, initializers, receiverAccess | candidato; revisar contexto e binding |
| 8 | `WorkspaceBrandingController` | ausente | 7 | calls, initializers | revisar declaração e continuidade |
| 9 | `module.imports` | ausente | 1,2,3,4,5 | moduleBindings | revisar declaração e continuidade |
| 10 | `PublicWorkspaceBrandingController.constructor` | 154 | ausente | assignments | revisar declaração e continuidade |
| 11 | `WorkspaceBrandingController.constructor` | 146 | ausente | assignments | revisar declaração e continuidade |
| 12 | `WorkspaceBrandingService.constructor` | 64 | ausente | assignments | revisar declaração e continuidade |
| 13 | `WorkspaceBrandingService.adminView` | 72 | ausente | conditions, returns, calls, receiverAccess | revisar declaração e continuidade |
| 14 | `WorkspaceBrandingService.publicForHost` | 132 | ausente | conditions, returns, calls, assignments, asyncControl, dynamicAccess, receiverAccess | revisar declaração e continuidade |
| 15 | `WorkspaceBrandingService.read` | 66 | ausente | conditions, returns, calls, assignments, asyncControl, receiverAccess | revisar declaração e continuidade |
| 16 | `WorkspaceBrandingService.update` | 79 | ausente | conditions, returns, errors, calls, assignments, asyncControl, dynamicAccess, receiverAccess | revisar declaração e continuidade |
| 17 | `WorkspaceBrandingService.verify` | 112 | ausente | conditions, returns, errors, calls, assignments, asyncControl, initializers, dynamicAccess, receiverAccess | revisar declaração e continuidade |
| 18 | `BrandingInput` | 23 | ausente | declaration-added-or-removed | revisar declaração e continuidade |
| 19 | `BrandingRow` | 18 | ausente | declaration-added-or-removed | revisar declaração e continuidade |
| 20 | `PublicWorkspaceBrandingController` | 152 | ausente | calls, initializers | revisar declaração e continuidade |
| 21 | `WorkspaceBrandingController` | 144 | ausente | calls, initializers | revisar declaração e continuidade |
| 22 | `WorkspaceBrandingService` | 62 | ausente | calls, initializers | revisar declaração e continuidade |
| 23 | `color` | 31 | ausente | conditions, returns, errors, calls, assignments, dynamicAccess, receiverAccess | revisar declaração e continuidade |
| 24 | `hostname` | 40 | ausente | conditions, returns, errors, calls, assignments, receiverAccess | revisar declaração e continuidade |
| 25 | `relativeLuminance` | 25 | ausente | conditions, returns, calls, assignments, dynamicAccess, receiverAccess | revisar declaração e continuidade |
| 26 | `safeLogo` | 50 | ausente | conditions, returns, errors, calls, assignments, receiverAccess | revisar declaração e continuidade |
| 27 | `module.exports` | ausente | 1,2,3 | moduleBindings | revisar declaração e continuidade |
| 28 | `module.imports` | 1,2,3,4,5 | ausente | moduleBindings | revisar declaração e continuidade |
| 29 | `workspaceBrandingPlugin` | 12 | ausente | conditions, returns, assignments | revisar declaração e continuidade |

Arquivos históricos por grupo e referências às quatro projeções estão em `P06_RECONSTRUCAO.json`, campo `currentReconstruction.groups`; hashes de destino no corte atual estão em `P06_DELTA_PRELIMINAR.json`. Testes históricos agregados não comprovam cada símbolo.

Vínculo atual observado no Forge: `apps/api/src/workspaces/workspace-branding.ts` reexporta service, controllers e plugin; `main.ts` registra service e controllers. O controller injeta o service. A extensão da mesma conclusão aos demais runtimes depende de verificação individual.

## Candidatos de relocação: contratos atuais

- **1 — `PublicWorkspaceBrandingController.current`:** `GET public/workspace-branding/host`, `req.secure` obrigatório, chama `publicForHost(req.hostname)` no serviço injetado. O use case normaliza host e consulta somente domínio verificado. Testes existentes cobrem conexão segura e cabeçalhos. A equivalência com o candidato histórico continua pendente de prova de binding.
- **3 — `WorkspaceBrandingController.read`:** `GET workspaces/:workspace/branding` passa ator e Grupo ao serviço injetado; o use case chama `host.authorize` antes da leitura, e o adapter chama `workspaces.shared(actor,workspaceId,true)`. Os testes incluem negação para outro Grupo. Não prova o binding histórico original.
- **5 — `WorkspaceBrandingController.update`:** `PUT workspaces/:workspace/branding` passa ator, Grupo e `BrandingInput`; o use case autoriza antes de validar e salvar e registra auditoria. Os testes existentes cobrem escopo, cores e isolamento; não identificam isoladamente o grupo histórico.
- **7 — `WorkspaceBrandingController.verify`:** `POST workspaces/:workspace/branding/domain/verify` passa ator e Grupo; o use case autoriza, verifica TXT e condiciona persistência ao mesmo domínio e token; teste cobre a mudança concorrente. A prova é de código/fixture, sem consulta DNS real.

As mesmas linhas de rota, injeção e chamada de autorização foram inspecionadas nos quatro runtimes. Fontes por runtime: `apps/api/src/workspaces/workspace-branding.controller.ts:7`, `apps/api/src/adapters/workspace-branding.ts:11` e `apps/api/src/application/workspace-branding.ts:4`. Ocorrências textuais localizadas por grupo e os caminhos históricos completos estão em `P06_GRUPOS_RASTREIO.json`. Uma ocorrência textual não comprova fluxo, exportação nem equivalência semântica. As evidências anteriores registram nove testes por runtime em builds compilados; sua validade precisa incluir hashes de todas as dependências, não apenas o arquivo de teste. Nenhuma execução nova foi declarada aqui.

Os cinco recibos `P06_RECONSTRUCAO`, `P06_FONTES_COMPLEMENTARES`, `P06_HASH_HISTORICO`, `P06_TESTES_RUNTIME` e `P06_CHECKPOINT` coincidem com o índice SHA-256 do backup. Nos três recibos de teste Workspace, Rumo e Gastro, o hash do teste fonte e do arquivo compilado coincide com o registrado; isso confirma esses dois arquivos, sem demonstrar atualidade de todas as dependências carregadas pelo build.
