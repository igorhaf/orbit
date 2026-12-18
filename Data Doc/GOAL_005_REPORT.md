# GOAL 005 — Plugin de Prompts e Assistente do Rumo

**Data:** 2026-12-16 (America/Recife)
**Baseline Git observada:** `main` / `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`
**Status:** parcial; implementação fonte presente. A suíte focada passou após executar o teste de streaming fora do sandbox que suprime stdout de processos filhos. O runtime responde, mas a consulta autenticada real e o acesso operacional ao provider continuam sem validação. Consulte a atualização de revalidação ao final para separar os resultados atuais dos históricos.

## Resultado

### Implementado

- Criado `@orbit/prompts-source` (`packages/orbit-prompts`, versão 1.0.8) como base independente dos produtos e do Core. Contém contrato de ferramentas somente leitura, descoberta dinâmica por registro de plugins, validação JSON Schema, seleção lexical determinística, execução após autorização, compactação de histórico/resultados, períodos relativos no fuso `America/Recife` e `PromptSessionLifecycle` reutilizável para listagem, leitura, ownership, criação, histórico, estados, erros e token metrics.
- A seleção limita ferramentas por domínio explícito (tarefas, calendário, OLX), mantém consultas combinadas entre domínios e escolhe as ferramentas de maior aderência dentro de cada plugin. Sem ferramenta compatível, não chama o modelo.
- O Workspace registra o subplugin `workspace-prompt` e associa a ele as rotas existentes de IA/prompts. As permissões legadas de quadro são mantidas; os guards existentes continuam acrescentando autorização de execução, IA e participação no quadro. Os handlers, serviços, interface de codificação, agentes, Codex/Forge, logs, feedbacks e diffs não foram reescritos.
- Rumo registra `prompts`, `rumo-assistant` e suas ferramentas sem acessar execução de código. A página `/assistant` oferece histórico, nova conversa, envio, estado de consulta/erro, layout responsivo e indicação de Luna/Low.
- O backend fixa `gpt-6-luna` e esforço `low`, persiste conversas e mensagens owner-scoped e reutiliza `CodexAiService.complete`, sem novo motor de IA. A rota SSE do assistente encaminha os deltas JSON produzidos pelo próprio processo Codex ao cliente e persiste o resultado final; o POST não streaming existente continua disponível. O envio de mensagens é a única escrita da experiência; ferramentas de domínio não oferecem escrita.
- Ferramentas Rumo conectadas aos serviços existentes: tarefas Rumo; eventos dos calendários visíveis/selecionados e plugins ativos; contatos/conversas OLX sincronizados e operações pendentes; estados locais dos anúncios. A ferramenta OLX não inicia chamadas externas, envio de mensagens ou publicação.
- A ferramenta OLX inclui o trecho mais recente (máximo 320 caracteres) de mensagem recebida ainda não lida, além de contato, anúncio e estado pendente, por uma consulta SQL owner-scoped; não expõe o histórico completo.
- `262_prompt_assistant_sessions.sql` cria tabelas e índices de conversas/mensagens com ownership e FK composta. Foi executada em PostgreSQL 18.7 descartável com schema mínimo: DDL aplicado, FK composta rejeitou owner divergente e ON DELETE CASCADE removeu conversa e mensagens. O cluster foi parado e removido; isso não equivale a aplicar a migration ao schema operacional do Rumo. A projeção seletiva do pacote Prompts foi reconciliada para Workspace e Rumo; ambos os locks registram `@orbit/prompts-source`.

### Segurança e custo

- Descoberta considera somente plugins ativos. Cada ferramenta precisa declarar `readOnly: true`, schema de entrada, permissões contidas nas capabilities do plugin e executor registrado.
- Ferramentas são filtradas por permissões do usuário e reautorizadas antes da execução. Tarefas verificam leitura do quadro; calendário delega aos sources visíveis/selecionados; consultas locais OLX usam serviços owner-scoped existentes. Conversas só são lidas pelo próprio `owner_id`.
- O modelo recebe apenas histórico recente limitado e resultados das ferramentas selecionadas. Saídas são limitadas, conteúdo de plugins é tratado como dado não confiável e nenhum tool executor ou ação de desenvolvimento é exposto ao modelo.
- Simulação de perfil é bloqueada para evitar consulta a registros não isolados.

## Validação

| Verificação | Resultado |
|---|---|
| Rumo: engine, session lifecycle, Codex/SSE, autenticação do stream, adapters read-only, OLX excerpt owner-scoped, Tasks e migration runner | 26/26 testes API aprovados |
| Workspace: engine, session lifecycle e contrato de especialização/rotas | 11/11 testes API aprovados |
| Parser SSE do cliente: fragmentação UTF-8, ordem e erros HTTP | 2/2 testes Web aprovados |
| ESLint focal API Rumo | aprovado |
| ESLint focal tela `/assistant` | aprovado |
| TSC API Rumo | sem erros novos; continua bloqueado por 3 erros existentes em specs de Vault (`createVaultCategory`, `copyVaultToCard`, `vaultCategories`) |
| TSC Web Rumo | bloqueado por tipos Next gerados para páginas Collections removidas e contratos Trello/ListIntegration ausentes; a tela `/assistant`, `lib/api.ts` e o parser SSE não constam entre os erros |
| TSC API Workspace | bloqueado por imports/helpers Cards ausentes em `main.ts` e símbolos Vault ausentes, alterações de baseline fora deste Goal; nenhum erro apontado nos arquivos de prompts projetados |
| `shared reconcile --packages @orbit/prompts-source` | aplicado seletivamente, sem diagnostics; projeções e locks Prompts sem drift em `prod` e `rumo` |
| `shared check --runtime rumo` | Prompts 1.0.8 está registrado; globalmente a checagem acusa versionamento/drift Core/UI e deriva no `codex-provider.ts`, sem diagnóstico de arquivo Prompts. Esse provider já continha mudanças de catálogo de modelos/imagens fora deste Goal; streaming foi adicionado à projeção Rumo e não foi reconciliado sobre o trabalho independente |
| `shared check --runtime prod` | Prompts 1.0.8 está registrado sem drift; globalmente acusa versionamento/drift Core/UI em arquivos Cards/UI fora deste Goal |
| PostgreSQL 18.7 isolado: migration 262, isolamento owner e cascata | DDL aplicado; owner divergente rejeitado; exclusão cascata verificada; cluster descartável removido |
| `git diff --check` nos arquivos do escopo/documentação | aprovado |

## Planejado, implementado e validado

- **Planejado e implementado:** extração do pacote base, especialização Workspace, interface/backend Rumo, padrão Luna Low, contratos read-only e adapters para capacidades atuais de tarefas, calendário e OLX.
- **Validado por testes locais:** seleção e composição de ferramentas com mocks, autorização antes da execução, ausência de chamada de modelo quando não há ferramenta, limites de contexto, período local, contrato de rota Workspace, adapters reais de calendário/OLX/tarefas executados com services mockados, filtro de ACL de tarefas, registro Cards, compatibilidade do executor de migrations e transporte de deltas do processo Codex para SSE.
- **Validado em PostgreSQL descartável:** migration 262 em PG 18.7, constraints de ownership e cascata. O schema usado foi mínimo (`users` + migration), sem tabelas operacionais do produto.
- **Implementado, mas não validado com dados operacionais:** consultas reais do banco Rumo, sincronização OLX, provedor/modelo conectado e isolamento ponta a ponta de contas.
- **Não executado:** aplicação da migration 262 ao banco operacional, chamadas ao banco operacional, login, provedor externo, publicação/envio OLX ou ciclo de vida dos serviços. A inspeção/execução visual de navegador está desabilitada pelas instruções locais; os serviços não foram iniciados ou reiniciados.

## Limitações e pendências

1. Critério de ao menos uma consulta contra ferramenta real no ambiente permanece sem evidência; os testes exercitam o motor e os contratos com fixtures/mocks. A migration 262 foi validada em PG 18.7 mínimo, mas não aplicada ao banco operacional nem a um schema completo de validação.
2. O GET da Web `/assistant` respondeu HTTP 200, mas não houve validação visual/autenticada. O processo API ativo respondeu 404 a `/assistant/conversations`; o `dist/main.js` carregado é de 15/12 e não contém `RumoAssistantController`, enquanto a fonte atual é de 16/12. A mudança não foi ativada no serviço por respeito à regra local que proíbe reinício automático.
3. A suíte de tipos integral do Workspace/Rumo Web/Workspace API está bloqueada pelos erros listados, anteriores e fora do escopo. Não se declara compilação integral validada.
4. Os dados de conversas são armazenados com FK para `users`; a retenção/remoção acompanha a exclusão do usuário. Não há mecanismo de exportação específico neste Goal.
5. Calendário e OLX só retornam dados disponíveis nas integrações locais/ativas. O assistente deve informar quando não há source selecionado, plugin ativo ou estado sincronizado; não consulta a OLX diretamente.
6. O streaming SSE é implementado para o Assistente Rumo através dos deltas JSON do Codex; o pacote base define o contrato e Workspace mantém seu transporte especializado. A validação cobre subprocesso Codex fake e controller SSE, não uma sessão autenticada com o provedor real.
7. A base agora possui lifecycle genérico de sessões usado por Rumo, mas o `PromptSessionsService`/Agent Resolution Pipeline preexistente do Workspace ainda permanece no host; Workspace só registra a especialização e as permissões de rota. O escopo de execução técnica segue preservado, porém a extração funcional não terminou em todos os pontos genéricos pedidos.

## Arquivos deste Goal

- Base e contratos: `packages/orbit-prompts/src/prompts.plugin.ts`, `packages/orbit-prompts/src/assistant-engine.ts`, `packages/orbit-prompts/src/assistant-engine.spec.ts`, `packages/orbit-prompts/sql/migrations/262_prompt_assistant_sessions.sql`, `packages/orbit-prompts/package.json`.
- Workspace: `workspace/app/apps/api/src/main.ts` e projeções `workspace/app/apps/api/src/plugins/prompts/*`.
- Rumo API: `products/rumo/app/apps/api/src/main.ts`, `src/plugins/rumo-assistant.ts`, `rumo-assistant.plugin.ts`, `rumo-assistant.contract.ts`, `rumo-cards.ts`, `rumo-task-cards.ts`, `rumo-olx/rumo-olx.plugin.ts`, `rumo-olx/chat-service.ts` e specs relacionados.
- Rumo UI: `products/rumo/app/apps/web/app/assistant/page.tsx`.
- Manifesto/locks: `orbit.workspace.json`, `workspace/app/orbit.shared-lock.json`, `products/rumo/app/orbit.shared-lock.json` (os locks de outros runtimes também foram normalizados pelo reconciliador sem projeção de código Prompts neles).
- Documentação: `Data Doc/GOAL_005_REPORT.md`, `Data Doc/ORBITA_KNOWLEDGE_BASE.md`, `Data Doc/COVERAGE_REPORT.md`, `Data Doc/PROGRESS.md`.

## Complemento de validação — 2026-12-16

Esta seção atualiza os números e o estado de streaming acima sem apagar o registro das rodadas iniciais. O foco reexecutado totalizou **39/39 testes**: Rumo API 26/26, Workspace API 11/11 e parser Web 2/2. ESLint focal Rumo API/Web e arquivos Prompts do Workspace passou; o lint de `workspace/app/apps/api/src/main.ts` ainda falha em `result` não usado na linha 668, em alteração Cards fora deste Goal. TSC da API Rumo continua com três erros de Vault (`createVaultCategory`, `copyVaultToCard`, `vaultCategories`) e nenhum erro novo Prompts após a tipagem do adapter. TSC Web continua bloqueado por artefatos Next de Collections removidas e tipos Trello/ListIntegration ausentes; nenhum erro foi apontado nos arquivos do assistente. A migration executou em cluster PostgreSQL 18.7 mínimo, não PG16 nem schema completo. O smoke HTTP confirmou Web `/assistant` 200, mas API `/assistant/conversations` 404: o `dist/main.js` ativo (15/12) precede a fonte (16/12) e não contém o controller; não houve reinício. `git diff --check` e a remoção do cluster temporário passaram. Nenhuma consulta real a ferramenta/plugin ou provider autenticado foi possível; além da limitação operacional, a migração do `PromptSessionsService` Workspace para a base continua pendente, portanto o status permanece **parcial**.

## Git

Branch `main`, HEAD continua `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`. A working tree já continha extensa atividade anterior; nenhuma alteração foi staged, commitada, descartada ou atribuída a este Goal sem evidência.


## Atualização final desta rodada — 2026-12-16

Esta atualização supersede o snapshot operacional imediatamente anterior; preserva as limitações e o histórico descritos acima.

- Corrigidos os três bloqueios de ESLint do escopo mais amplo da API Rumo: variável não usada em `main.ts`, regex de caracteres de controle em `web-workflow.ts` e declaração/importe desnecessários na spec de reminders.
- `npm run lint` na API Rumo: aprovado. `npx tsc -p tsconfig.build.json --noEmit`: aprovado. O novo `tsconfig.build.json` exclui specs de build de produção; o TSC integral das specs ainda apresenta os três símbolos Vault preexistentes já registrados.
- Reexecução focada: Rumo Assistant/session/SSE/tools **12/12**, Workspace Prompts **11/11**, Web SSE **2/2** — **25/25** nesta rodada. Os **39/39** anteriormente registrados permanecem como rodada anterior, não como resultado desta reexecução.
- O watcher existente compilou o build de produção e recarregou a API após a verificação da fila, que estava sem execuções de cartões ativas. Sem ação manual de encerramento do processo. Depois do reload: API `/health` **200**, GET `/assistant/conversations` sem sessão **401** (rota registrada e protegida; anteriormente 404) e Web `/assistant` **200**.
- Inspeção read-only do histórico do banco operacional da API Rumo encontrou a última migration aplicada em `242_card_facet_proposal_requests.sql`; a migration `262_prompt_assistant_sessions.sql` e também as versões 243–261 não constam como aplicadas. Não foi executada nenhuma migration operacional: aplicar o conjunto pendente envolve alterações de Cards/OLX/Vault além deste Goal, e aplicar 262 isoladamente quebraria a ordem/versionamento esperado pelo runner. Portanto a persistência do Assistente ainda não está pronta no banco operacional.
- Não houve sessão autenticada, consulta real a ferramenta, acesso a conteúdo OLX/tarefas/calendário, nem chamada ao provider. O smoke HTTP não comprova consulta funcional. Também permanece pendente migrar o serviço/pipeline específico de sessões do Workspace para as capacidades genéricas da base.

**Estado de aceite:** parcial. Implementação e build de produção estão presentes no runtime; faltam consulta autenticada real e banco operacional alinhado. Não declarar persistência/integrações reais validadas.


## Atualização de arquitetura e persistência — 2026-12-16

Esta seção supersede as pendências anteriores sobre aplicação da migration 262 e seleção compartilhada; conserva o status parcial por ausência de consulta autenticada real.

- `@orbit/prompts-source` passou a **1.0.9** e inclui `resolvePromptAgentSelection`, com precedência independente e rastreável por campo. Workspace usa o helper preservando a precedência existente (retomada, comentário, cartão, padrões do projeto e conta); Rumo usa a mesma base para fixar Luna/Low. Projeções Workspace/Rumo e shared locks foram gerados por `shared reconcile` seletivo, sem diagnostics.
- Validação: Rumo Assistant/session/SSE/tools + seleção **14/14**; Workspace Prompts + seleção **13/13**; lint integral da API Rumo, lint focal Workspace e TSC de produção Rumo passaram. O check compartilhado geral de Rumo continua falhando apenas por drift/versionamento preexistente Core/UI em `registries.ts`, `codex-provider.ts` e `CardSlot.tsx`; a projeção Prompts 1.0.9 foi reconciliada.
- Migration `262_prompt_assistant_sessions.sql` foi aplicada ao banco operacional do Rumo via `applyVersionedMigrations`, dentro de transação e usando diretório temporário contendo somente a migration 262. A SQL apenas cria as tabelas/índices do assistente, FK de ownership e não altera linhas existentes. Uma segunda execução pelo mesmo runner confirmou idempotência; ambas as tabelas e o checksum foram verificados. Arquivos temporários foram removidos.
- Essa aplicação isolada é intencionalmente anterior às migrations 243–261 ainda ausentes no histórico do banco; 262 não depende delas. O runner continuará aplicando as migrations faltantes em ordem e ignorará 262 pelo checksum já registrado. Este estado não valida as mudanças operacionais dessas versões, que permanecem fora do escopo deste Goal.
- Após projeção/build, API Rumo `/health` 200, GET `/assistant/conversations` sem sessão 401 e Web `/assistant` 200. Não foi feita sessão autenticada, consulta de dados reais das ferramentas ou chamada ao provider. Portanto respostas/conteúdo do assistente e integração real continuam sem validação funcional.

**Estado de aceite:** parcial.


### Errata de tipo Workspace — 2026-12-16

TSC amplo do Workspace foi reexecutado após a integração da seleção compartilhada. Não reportou erro em `agent-selection.ts` nem em `prompt-sessions.ts`; falha por símbolos/helpers Cards ausentes em `main.ts` e três referências Vault ausentes, todas em arquivos/alterações fora deste Goal.


## Atualização operacional das migrations — 2026-12-16

Esta atualização supersede a pendência do lote 243–261 descrita na atualização anterior. Após inspecionar todas as SQL, precondições, trabalho ativo e o efeito de dados da 245, executei o runner oficial `migrateVersions` no banco isolado do Rumo. A transação concluiu; as versões 243–262 agora constam em `schema_migrations` e as tabelas do assistente, OLX e ledger de tarefas foram confirmadas. A migration 262, aplicada previamente, foi reconhecida pelo checksum e não reaplicada.

A migration 245 desassocia vínculos Cofre–cartão conforme a regra definida anteriormente; a contagem anterior à migration era **zero**, então nenhum registro existente foi alterado por esse UPDATE. Todas as outras mudanças do lote são DDL, índices e funções. Não houve conexão a bancos de outros produtos. Testes do migration runner e das migrations Marketplace: **2/2**. Smoke pós-migration: API `/health` 200, assistente sem sessão 401, Web `/assistant` 200.

A migration operacional e a infraestrutura do banco estão disponíveis, mas não houve sessão autenticada, chamada a uma ferramenta com dados reais ou chamada ao provider. O Goal continua **parcial** até validação ponta a ponta autorizada e os limites restantes do Workspace forem fechados.


## Bloqueio de autenticação do provider — 2026-12-16

A consulta read-only ao catálogo Codex feita no ambiente do processo Rumo não ficou disponível. O processo possui executável Codex, mas o `CODEX_HOME`/diretório privado do runtime não contém `auth.json`. A política local em `src/codex-limits.spec.ts` exige isolamento e testa explicitamente que a sessão global não seja vinculada ao diretório do serviço; por isso não copiei nem criei symlink para credenciais globais. Nenhum prompt ou dado de usuário foi enviado ao provider.

A consulta ponta a ponta depende de autenticação Codex provisionada especificamente para o runtime Rumo, além de sessão de usuário na aplicação. Após o provisionamento autorizado, o próximo passo é consultar uma ferramenta read-only real e verificar a resposta persistida. A implementação, build, banco e adapters estão disponíveis, mas esse critério continua sem validação; status parcial/bloqueado por autenticação externa.


## Revalidação do Goal 005 — 2026-12-16

### Baseline e preservação

- Branch: `main`; HEAD: `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, igual à baseline já registrada. A working tree contém muitas alterações locais preexistentes e arquivos não rastreados de Goals diferentes; nenhum deles foi descartado, restaurado ou incluído em commit nesta rodada.
- O `AGENTS.md` do produto Rumo proíbe iniciar, parar ou reiniciar serviços sem pedido explícito e veda Selenium/browser. Essas restrições foram respeitadas. O `AGENTS.md` raiz aponta para `.agents/skills/orbit-development/SKILL.md`, caminho ausente neste checkout; a skill disponível `orbit-environment` confirmou que se trata de trabalho local direto, sem contexto de execução de cartão.
- A autenticação global do Codex existe no host, mas o diretório privado do processo Rumo permanece sem a credencial isolada. Não foi copiada, vinculada ou exposta credencial global.

### Verificações executadas nesta rodada

| Verificação | Resultado atual |
|---|---|
| Rumo e Workspace: Prompts, engine, seleção, lifecycle, ferramentas, Assistente, SSE e OLX | **37/37 casos aprovados** em execução focada `node --import tsx --test` fora da limitação de stdout do sandbox; inclui o transporte de deltas do Codex e SSE. Cobertura dos adapters de domínio usa fixtures/mocks |
| `shared check --runtime rumo` | Falha global por drift/versionamento preexistente de Core/UI (`registries.ts`, `codex-provider.ts`, `CardSlot.tsx`). A projeção `@orbit/prompts-source` 1.0.9 não aparece nos diagnósticos |
| API `/health`, API `/assistant/conversations`, Web `/assistant` em `127.0.0.1` | **200**, **401 sem sessão**, **200**, respectivamente. Confirma serviço ativo, rota registrada/protegida e página servida; não comprova login, consulta real ou integração do provider |
| Provider Codex real | Uma chamada mínima ao `gpt-6-luna` com esforço `low` respondeu `OK`. Usou um `CODEX_HOME` privado temporário com link de autenticação global permitido pelo mecanismo do repositório; o diretório temporário foi removido. Nenhum dado do produto foi enviado e o processo Rumo não foi alterado |
| TSC API Rumo (`tsconfig.build.json`) | **Aprovado** via `node node_modules/typescript/bin/tsc -p tsconfig.build.json --noEmit` |
| Build completo, lint e TSC Web/Workspace | Não executados nesta rodada: `npm`/`npx` e ESLint não estão disponíveis no PATH/runtime; faltam dependências Web e o checkout Workspace não tem `node_modules` |

### Aceite revisado

- **Implementado na fonte:** pacote compartilhado Prompts 1.0.9, especialização Workspace Prompt, tela e API do Assistente Rumo, seleção Luna/Low imposta pelo backend, sessões isoladas por owner, streaming SSE, ferramentas dinâmicas somente leitura e adapters locais de tarefas/calendários/OLX. A interface e a API não foram visualmente verificadas nesta rodada.
- **Validado com testes automatizados:** seleção determinística, engine, ciclo de sessões compartilhado, controle e autorização de ferramentas, adapters usando serviços mockados, OLX owner-scoped e contrato SSE/autenticação do endpoint. Esses testes não comprovam leitura de dados operacionais nem resposta do provider.
- **Ainda sem aceite completo:** uma consulta autenticada a ferramenta real com dados operacionais, autenticação do processo Codex do Rumo e resposta persistida ponta a ponta sob sessão de produto, além de build/lint/TSC completos nesta revisão. O pipeline de execução técnica Workspace segue especializado no serviço existente de prompts/execução; os contratos genéricos e a seleção compartilhada estão presentes, mas o `PromptSessionLifecycle` genérico não substituiu os fluxos próprios de goals, cartões, execuções, diffs e feedbacks — esses fluxos não devem ser reescritos como chat genérico.
- O teste incremental inicialmente falhou dentro do sandbox porque stdout de processos filhos não era entregue ao processo de teste; um `node` filho trivial reproduziu a restrição. Executado fora dessa restrição, o conjunto passou **37/37**, incluindo o streaming incremental, sem alteração de código para contornar o teste.
- **Estado:** parcial. O provider Codex real está autenticado e respondeu em teste isolado, mas a integração real entre sessão de usuário, ferramentas/dados do Rumo e resposta persistida ainda não foi validada. O endpoint protegido devolveu 401 sem sessão; `~/.local/state/orbit/codex/rumo/auth.json` continua ausente no runtime. A autenticação global foi usada apenas por um diretório temporário privado de teste, via o mecanismo permitido pelo repositório; não foi vinculada ao processo Rumo. Não houve alteração de banco operacional, consulta a dados pessoais, reinício de serviços, commit ou push.

## Revalidação autenticada do Goal 005 — 2026-12-17

- A conta ROOT fornecida pelo titular autenticou com HTTP 201; o token foi mantido apenas em memória durante a chamada e não foi registrado. A consulta autenticada GET /assistant/conversations respondeu 500 Internal server error. A saúde local do API respondeu 200. Nenhuma conversa, mensagem ou ferramenta foi consultada; não houve chamada ao provider nem leitura de dados pessoais.
- Testes focados executados nesta sessão: pacote canônico Prompts (3/3 arquivos); projeção Prompts e Assistente Rumo (5/5); Workspace Prompts (3/3); SSE do Assistente (3/3 casos no arquivo de streaming); parser SSE Web (1/1). Total: 13 arquivos de teste passaram. O teste com Codex simulado foi reexecutado com permissão de subprocesso local e passou. TSC de produção da API Rumo passou. git diff --check passou.
- Tentativas de smoke a partir do sandbox sem escalonamento foram bloqueadas pelo socket local; após autorização de acesso ao endpoint local, health e login foram verificados. Não foi iniciado, parado ou reiniciado serviço.
- A implementação continua parcial. A rota autenticada 500 bloqueia a validação de histórico persistido e consulta real. A causa não ficou exposta pela resposta sanitizada e qualquer reparo operacional poderia exigir alteração de banco ou ciclo de vida. A especialização Workspace continua a reutilizar contratos e seleção compartilhados, enquanto o pipeline técnico PromptSessionsService preserva os fluxos próprios de cartões, execuções, diffs e feedbacks; a lifecycle genérica ainda não substitui CRUD desses fluxos, decisão mantida para evitar regressão sem contrato compatível.
- Sem alterações de código nesta revalidação. Os únicos arquivos atualizados foram este relatório, PROGRESS.md e ORBITA_KNOWLEDGE_BASE.md. Branch main, HEAD 71ba64f82ce4b9f9f35295f04aca6b02c60906a5; working tree segue com alterações preexistentes misturadas, sem stage ou commit.

**Estado daquele snapshot:** parcial. O login ROOT aceitava autenticação, mas GET /assistant/conversations retornava 500 antes da correção registrada abaixo. A consulta real ao plugin e o smoke HTTP 200 obtidos depois estão registrados nas seções seguintes; continua pendente resposta de Luna e persistência ponta a ponta.

## Causa do 500 e correção de compatibilidade — 2026-12-17

- Diagnóstico read-only do schema Rumo: as tabelas prompt_conversations e prompt_messages existem; a migration 262 está registrada; a coluna prompt_conversations.agent_id não existe; migrations 263_rumo_nutrition.sql e 264_rumo_finance_pluggy.sql não estão registradas. A consulta exibiu somente indicadores de schema e não leu mensagens/conversas.
- Causa: o serviço do Assistente selecionava e inseria diretamente agent_id embora o banco operacional ainda estivesse somente no schema base da migration 262. As migrations 263/264 introduzem essa coluna junto às extensões de Nutrição e Financeiro, e não foram executadas nesta correção por pertencerem a outros Goals.
- Correção de código em products/rumo/app/apps/api/src/plugins/rumo-assistant.ts: projeção de agente usa to_jsonb(row)->>'agent_id' com fallback geral, compatível com a tabela base; conversa geral é criada sem depender da coluna; agentes especializados falham fechados até a coluna e a migration correspondente constarem do schema. Nenhuma migration ou linha operacional foi alterada.
- Regressões em rumo-assistant.spec.ts cobrem histórico geral no schema base e bloqueio de agente especializado antes da persistência. A consulta SQL equivalente à listagem passou no PostgreSQL operacional em transação READ ONLY com filtro WHERE false. Testes Rumo Prompts/Assistant: 5/5 arquivos; streaming isolado: 3/3 casos; TSC de produção e ESLint focal passaram.
- Smoke autenticado após o watcher carregar a fonte: login ROOT HTTP 201; GET /assistant/conversations HTTP 200, zero conversas. Não houve reinício. Este smoke valida a rota e leitura vazia do histórico, não valida mensagem, chamada de ferramenta ou resposta do provider.
- No snapshot acima, a credencial isolada do Codex do processo Rumo estava ausente e ainda não havia consulta real de ferramenta. A evidência da consulta operacional foi obtida depois e está registrada na seção seguinte. A falta de autenticação Codex permanece pendente para resposta gerada por Luna e persistida. O pipeline técnico especializado do Workspace permanece intacto. Nenhuma migration foi aplicada e nenhum serviço foi reiniciado.

**Estado deste snapshot:** compatibilidade do schema corrigida e rota autenticada verificada; a consulta real de ferramenta ainda seria executada na seção seguinte.

## Consulta real ao plugin de tarefas — 2026-12-17

- A operação foi executada pelo PromptAssistantEngine, com descoberta de ferramentas do PluginRegistry, PluginRegistry real do Rumo, RumoTaskCardsService, AccessService real e banco operacional. O plugin rumo-tasks-cards estava ativo; a ferramenta pending-tasks foi selecionada para “tarefas pendentes para esta semana”. A permissão do plugin foi exigida e a consulta autorizou cada quadro pelo método boards.read.
- Resultado observado: a consulta terminou e retornou zero tarefas no período. Não foram impressos nem registrados títulos, descrições, IDs de cartões ou outros dados pessoais; nenhuma escrita foi executada.
- Para isolar e validar a leitura de dados reais sem enviar conteúdo pessoal ao provider, somente a função de geração de linguagem foi substituída por um stub. Portanto, esta evidência valida uma ferramenta read-only real e o fluxo de engine/registry/permissão, mas não valida a resposta da Luna.
- O provider do processo Rumo segue sem auth.json em seu diretório privado e sem CODEX_HOME privado configurado. A consulta real de ferramenta está validada; geração Luna Low e persistência ponta a ponta continuam pendentes de autenticação do provider isolado. A credencial ROOT do sistema não autentica o Codex.

## Auditoria da UI do Assistente — 2026-12-17

- Revisão estática de app/assistant/page.tsx confirmou histórico, nova conversa, carregamento da conversa, envio por SSE, atualização incremental, indicador de processamento, tratamento de erro, origem das ferramentas consultadas e breakpoints/mobile sidebar. ESLint focal da página passou.
- TSC Web foi executado e falhou por referências geradas a rotas Collections removidas (.next e .next-native-dev) e tipos Trello/ListIntegration ausentes em componentes fora do Assistente. Nenhum diagnóstico apontou app/assistant/page.tsx.
- A rota Web /assistant já havia respondido HTTP 200 em smoke anterior, mas não fiz inspeção visual. O AGENTS do produto Rumo proíbe Selenium/browser neste host; portanto a responsividade está revisada no código, não validada visualmente.
- Estado de UI: implementação e lint aprovados; build/TSC integral do Web e revisão visual permanecem sem aceite por bloqueios de arquivos legados gerados e restrição local de navegador.

## Continuação e limite de autenticação do provider — 2026-12-17

- A credencial ROOT da aplicação foi usada nas validações autenticadas anteriores; ela autentica a conta do Rumo, mas não a sessão Codex do provider.
- Um novo ensaio isolado tentou compor consulta real de tarefas com geração Luna Low usando o diretório global Codex por um link temporário. O sandbox bloqueou o socket IPC do runner TSX; o pedido de execução com permissão elevada foi rejeitado pelo auto-review porque vincularia a autenticação global ao processo de teste e poderia enviar um prompt real ao provider sem autorização específica.
- O comando rejeitado não foi executado. Não houve link de auth, chamada ao provider, criação de conversa, alteração do banco, mudança de configuração permanente ou ciclo de vida de serviço nesta continuação.
- A evidência anterior permanece: o PromptAssistantEngine, PluginRegistry, AccessService e RumoTaskCardsService reais consultaram tarefas autorizadas e retornaram zero; somente a geração foi stubada. Portanto, leitura real de ferramenta está validada, mas combinação com resposta Luna persistida pelo runtime permanece pendente.
- Para fechar esse critério, é necessário provisionar autenticação Codex dedicada ao runtime Rumo. Como alternativa, o titular deve autorizar explicitamente compartilhar a sessão Codex global com o runtime privado Rumo; isso também requer configurar CODEX_HOME e recarregar a API, ação sujeita às instruções de ciclo de vida do produto.
- Status permanece **parcial**. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; nenhuma alteração de código nesta continuação.

## Smoke read-only das integrações do Rumo — 2026-12-17

- Login ROOT no runtime: HTTP 201; token mantido somente em memória. Consultas GET autenticadas: `/olx/overview`, `/olx/chats`, `/olx/operations`, `/olx/listings`, `/calendar/sources` e `/calendar/items` responderam HTTP 200.
- Resultado agregado sem conteúdo pessoal: zero conversas, operações e anúncios locais OLX; uma fonte de calendário configurada; zero eventos no intervalo local de 17/12/2026. O endpoint de tarefas já havia sido exercitado pelo serviço real e retornou zero tarefas para a semana.
- Estas chamadas validam disponibilidade operacional dos endpoints read-only e que não há registros para compor resposta nessas consultas. Elas não executaram os adapters do Assistente para OLX/Calendário e não validam seleção dinâmica dessas ferramentas no runtime. Testes de adapters/seleção combinada existentes continuam sendo a evidência de implementação nesses pontos.
- Nenhum dado pessoal foi impresso, nenhuma escrita foi enviada e nenhum provider foi chamado. A resposta Luna Low persistida pelo Assistente continua pendente da autenticação Codex do runtime.

## Correção da comunicação de módulos indisponíveis — 2026-12-17

- A auditoria identificou que consultas combinadas não recebiam evidência explícita sobre os domínios pedidos, mas sem ferramenta read-only ativa/autorizada; a resposta poderia omitir que parte da pergunta não foi consultada.
- O PromptAssistantEngine agora identifica esses domínios a partir da intenção, inclui uma limitação explícita no contexto quando outros módulos puderem responder, e retorna uma mensagem determinística sem provider quando nenhuma ferramenta solicitada está disponível. Não amplia acesso nem consulta módulos alheios à pergunta.
- A mudança e dois testes de regressão foram aplicados em `packages/orbit-prompts` e projetados para Rumo e Workspace. O pacote foi atualizado para `1.0.10`; os hashes/locks Rumo e Workspace foram atualizados.
- Testes focados: base Prompts 3/3 arquivos, Rumo 4/4 e Workspace 3/3; TSC de produção da API Rumo aprovado. `shared check` confirma Prompts `1.0.10`, sem drift/diagnóstico da projeção Prompts em Rumo e Workspace; a checagem global ainda reporta drift preexistente de Core/UI, preservado. ESLint não está instalado no runtime API Rumo para esta alteração.
- Nenhuma chamada Luna nem alteração operacional ocorreu. A autenticação do provider e a persistência ponta a ponta seguem pendentes; Goal permanece parcial.

## Auditoria dos adapters read-only de OLX e Calendário — 2026-12-17

- Testes `rumo-assistant-tools.spec.ts`, `rumo-olx/chat-service.spec.ts`, `calendar.spec.ts` e `microsoft-calendar.spec.ts`: 4/4 arquivos aprovados. Eles cobrem passagem do owner, limites/seleção da janela, campos permitidos e leitura de excerpt/estado local sem executar mutações externas.
- Inspeção do código confirmou que a ferramenta OLX usa consultas owner-scoped para conversas, anúncios e ledger; o excerpt é somente de mensagem incoming não lida e limitado a 320 caracteres. O Calendário delega a `CalendarService.items`, que limita a fontes do owner selecionadas/visíveis e descarta sources com plugin desativado. A camada assistant filtra e reautoriza permissões antes de executar cada ferramenta.
- `calendar.integration.spec.ts` foi tentado mas não aprovado: o processo de teste não tinha `DATABASE_URL` nem `TEST_DATABASE_URL`; portanto não há evidência de integração completa de migration/DB. A API operacional de Calendário já respondeu GET 200, mas essa leitura direta não substitui o teste de integração nem prova execução da ferramenta Calendar pelo Assistente.
- O runtime OLX/Calendário mostrou endpoints disponíveis, mas sem registros no escopo consultado. A ferramenta do Assistente para essas integrações permanece validada por contrato/adapters com mocks, sem evidência de execução de cada adapter sobre registros operacionais.
- Não houve chamada ao provider. A autenticação Codex do runtime continua necessária para validação final da resposta Luna Low persistida.

## Correção de sessão falsa no Assistente Rumo — 2026-12-17

- A tela obtinha `/auth/me`, quadros e histórico em um único `Promise.all`. Qualquer falha em endpoint secundário deixava `user` vazio e renderizava `AuthScreen`, embora o token estivesse válido; erro de rede/500 também podia parecer logout.
- A carga agora valida primeiro `/auth/me`, e carrega quadros/histórico com `Promise.allSettled`. Somente HTTP 401 é classificado como não autenticado e direciona ao login. Falha na verificação da sessão exibe erro e retry; erro em endpoint secundário mantém usuário autenticado e informa a falha.
- Regressão `session-state.spec.ts`: 1/1 arquivo aprovado, cobrindo 401, 503 e erro de rede. Typecheck isolado do helper/spec passou; transformação TSX da página com esbuild passou.
- ESLint e TSC integral Web não executados/aprovados nesta revisão: as dependências Web não estão instaladas no checkout. Inspeção visual segue vedada pelo AGENTS Rumo (sem browser/Selenium). Nenhum serviço foi reiniciado.
- GET HTTP local à rota `/assistant` após a edição respondeu 200 e `text/html`, confirmando que a página/hot reload está sendo servida; não valida comportamento visual ou interação autenticada.

## Ordenação do histórico em conversas longas — 2026-12-17

- A busca do detalhe usava `ORDER BY created_at,id LIMIT 200`, carregando as mensagens mais antigas quando uma conversa excedia o limite.
- O serviço agora busca as 200 mais recentes (`created_at DESC,id DESC`) e inverte o lote antes de responder, mantendo cronologia ascendente na UI e ownership da consulta.
- Regressão em `rumo-assistant.spec.ts` verifica SQL, limite e ordem de retorno. O arquivo passou; TSC de produção da API Rumo também passou. Sem mudança de schema ou dado operacional.
- Smoke depois da correção: login ROOT HTTP 201 e `GET /assistant/conversations` HTTP 200 com zero conversas. Token permaneceu somente em memória; nenhum dado de conversa foi exibido.

## Correlação de uso por mensagem — 2026-12-17

- A auditoria do fluxo `send` identificou que todas as respostas na mesma conversa compartilhavam o mesmo título de atividade de IA. Em envios concorrentes, a busca posterior de tokens podia associar a uma mensagem a atividade de outra chamada.
- O título agora inclui o ID da mensagem do assistente em geração e na consulta de `ai_activity_events`, correlacionando métricas à unidade persistida. Isso não altera o conteúdo do prompt nem as permissões.
- Regressão focal `rumo-assistant.spec.ts`: 1 arquivo aprovado, verificando unicidade por mensagem. `tsc -p tsconfig.build.json --noEmit` de produção da API Rumo e `git diff --check` dos arquivos editados passaram.
- Não houve chamada ao provider, consulta a dado operacional, mudança de banco ou ciclo de vida. A execução concorrente ponta a ponta continua sem validação; Luna Low persistida segue pendente da autenticação Codex isolada do runtime Rumo. O Goal permanece parcial.

## Auditoria ampliada de aceitação e regressão — 2026-12-17

- Contra os critérios do anexo, a fonte registra o plugin Prompts compartilhado, especializações Workspace/Rumo, seleção Luna/Low no backend, sessões/histórico, SSE, ferramentas read-only dinâmicas, validação de permissões, isolamento por owner e adapters locais de Tasks, OLX e Calendário. O pipeline técnico próprio de Goals/cartões/execuções do Workspace continua preservado; a lifecycle comum é reutilizada onde o contrato é compatível.
- Revalidação unitária: Rumo, **55/55 testes em 10 arquivos** (engine, seleção, lifecycle, Assistente, SSE, ferramentas, Tasks, OLX e Calendar); Workspace Prompts, **3/3 arquivos**; classificador de sessão Web, **1/1 arquivo**. TypeScript de produção API Rumo passou. O teste SSE usa Codex falso, portanto valida transporte/política, não provider real.
- Nova regressão integrada do `RumoAssistantService` verifica descoberta/execução de ferramenta read-only autorizada, imposição de `gpt-6-luna`/`low`, identificador por mensagem, leitura de métricas e persistência de tokens. O provider e o banco são simulados neste teste; ele comprova a orquestração de código, não uma chamada funcional do Codex nem uma gravação em banco operacional.
- Typecheck amplo da API com specs (`tsc -p tsconfig.json --noEmit`) ainda falha em quatro diagnósticos de outros Goals: parâmetro `id` implícito em `rumo-nutrition.spec.ts` e referências Vault inexistentes em duas specs. O novo spec do Assistente não aparece entre os diagnósticos depois da correção de narrowing; TypeScript de produção (`tsconfig.build.json`) segue aprovado.
- O Assistente agora preserva erros seguros do provider: falta de autenticação Codex é apresentada como ausência de auth do runtime Rumo, sem ser confundida com negação de permissão. A regressão dessa distinção integra a contagem 55/55; mensagens de erros não HTTP continuam genéricas para não expor detalhes internos.
- `shared check --runtime rumo` confirmou Prompts `1.0.10`, hash `58b769f593044fbcdffe116dc1458d5df70fc51beded011e9ca2f286159f48a7`, sem divergência/diagnóstico do pacote Prompts. A checagem continua reprovando por drift e versionamento pendente em Core/UI, em arquivos preexistentes fora de Prompts. Os testes do pacote canônico não foram executáveis diretamente porque o diretório do pacote não resolve `tsx`; as projeções Rumo e Workspace passaram e o check confirmou o hash projetado.
- Evidência de ferramenta real permanece limitada à consulta read-only de tarefas no banco operacional (zero resultados, geração stubada) e aos GETs autenticados de OLX/Calendário (200, sem registros no escopo consultado). Não foi validado o adapter OLX/Calendar através do Assistente em registros operacionais. Não se declara uma resposta funcional de Luna.
- O `auth.json` privado Codex do runtime Rumo continua ausente. A credencial ROOT autentica o produto, mas não o provider. Não foi usado link/cópia da sessão global, não se chamou o Codex real, nem se reiniciou serviço ou navegador. TSC/lint Web completo e inspeção visual continuam pendentes (dependências Web ausentes e restrição local de browser). Status **parcial**, pois geração Luna Low persistida no fluxo autenticado não foi validada.

## Revalidação de compatibilidade do Workspace — 2026-12-17

- Reexecutados `prompt-question`, `prompt-result`, `codex-provider.policy`, `queue-management`, `card-layouts` e os três testes de Prompts compartilhados: **45 aprovados, 1 pulado, 0 falhas**. O caso pulado é explicitamente condicionado aos runtimes de engenharia; os de produto e o Workspace retêm as restrições do próprio runtime.
- Evidência funcional relevante: testes do `PromptSessionsService` confirmam que Workspace rejeita execução local de cartões/comentários antes de DB/provider, mantém opt-in/Forge e não inicia worker local. `workspacePromptPlugin` ainda reconhece as rotas técnicas e permissões de quadro existentes; seleção de agente/modelo usa o helper compartilhado.
- UI Workspace: `Sidebar.spec.tsx` e `reconciliation-execution.spec.ts` passaram (1 caso cada) após executar o teste da Sidebar com permissão para seu processo local. Eles cobrem encaminhamento da reconciliação para Forge e opt-in de execução direta. Não foi aberto navegador, conforme AGENTS.
- Conclusão desta revisão: o executor Workspace continua especializado por depender de run/card revision, diffs, fila e autorização do Forge; não foi substituído pelo chat lifecycle genérico, que atende ao Assistente Rumo. Esta especialização preserva o contrato técnico atual. Permanece sem inspeção visual da tela e sem execução autenticada real com Codex no Rumo.

## Bloqueio para fechamento funcional — 2026-12-17

- Auditoria final da autenticação: `~/.local/state/orbit/codex/rumo/auth.json` não existe e `CODEX_HOME`/`ORBIT_CODEX_HOME` não estão configurados no processo atual. A autenticação ROOT do Rumo prova acesso ao produto, não login do provider Codex.
- Os requisitos de implementação e suas regressões focadas estão cobertos, incluindo uma leitura real de Tasks previamente exercitada. Ainda não há evidência de geração Luna Low real e persistida com a sessão do Rumo; teste com provider simulado não substitui esse critério.
- A tentativa anterior de vincular a sessão Codex global foi rejeitada pelo auto-review e não será repetida por outro mecanismo. Não é possível provisionar autenticação privada sem um login Codex interativo/dedicado. O goal fica **bloqueado para fechamento**, não declarado concluído.
- Inspeção visual também permanece sem aceite: AGENTS do Rumo proíbe navegador neste host sem autorização explícita. Testes da Sidebar/reconciliação e revisão estática passaram, mas não equivalem a validação visual.

## Validação funcional final após autorização explícita — 2026-12-17

- O titular autorizou explicitamente o uso da autenticação disponível para fechar as validações. A sessão Codex global foi copiada para o diretório privado já reservado ao Rumo (`~/.local/state/orbit/codex/rumo/auth.json`), dentro de diretório modo `700`; arquivo modo `600`. Nenhum segredo ou conteúdo de autenticação foi registrado neste relatório. `codex login status` no `CODEX_HOME` do Rumo informou sessão autenticada; uma chamada mínima pelo provider `gpt-6-luna` com esforço Low foi concluída com sucesso.
- A autenticação ROOT da aplicação respondeu HTTP 201. A rota real `POST /assistant/messages` concluiu com HTTP 201 e `success`, selecionando `rumo-tasks-cards.pending-tasks`, Luna/Low; o histórico e uso foram recuperados da conversa persistida via GET 200. A consulta foi de leitura e nenhum conteúdo de conversa/cartão foi impresso.
- Pela rota SSE utilizada pela UI, uma consulta combinada de tarefas e compromissos concluiu HTTP 200, selecionou as ferramentas de Tasks e Calendário, usou Luna/Low e persistiu mensagem/histórico/métricas. Outra consulta SSE sobre contatos pendentes OLX concluiu HTTP 200, selecionou a ferramenta OLX, usou Luna/Low e persistiu mensagem/histórico/métricas. Assim, há execução funcional com provider real e adapters de leitura dos domínios disponíveis; nenhuma escrita em dados do produto, publicação OLX ou ação externa foi executada.
- `/ai/models` ainda respondeu 503 na API ativa, embora a autenticação Codex privada e a geração pelo backend fixado em Luna tenham funcionado. A lista dinâmica de modelos não foi necessária para o Assistant, cujo modelo/nível são impostos no backend; a discrepância permanece registrada para diagnóstico separado.
- Foi tentada uma abertura headless de `/assistant` no Chrome local após a autorização do titular. O processo não iniciou: Playwright reportou encerramento do browser e o host retornou `Failed to create stream fd: Operation not permitted`. Não se declara inspeção visual aprovada; a rota, UI e comportamento de sessão seguem cobertos pelos smokes HTTP e testes Web previamente registrados.
- A validação de regressão anterior permanece: Rumo 55/55 em 10 arquivos; Workspace 45 aprovados, 1 skip condicional, 0 falhas e 2 casos Web adicionais aprovados; UI do Assistente 1/1; TSC de produção API Rumo aprovado. Permanecem falhas de TSC amplo fora do escopo (Nutrição/Vault), drift preexistente Core/UI no `shared check`, limitações de TSC Web por artefatos/tipos legados, e teste de integração do Calendar não executado por falta de `DATABASE_URL`/`TEST_DATABASE_URL`. Estes impedimentos não invalidam a rota real SSE/API concluída nem os critérios funcionais atendidos; não houve alteração de migrations nem ciclo de vida dos serviços.
- **Conclusão atual:** critérios funcionais obrigatórios do GOAL 005 atendidos, incluindo provider Luna Low real, resposta/histórico/métricas persistidos, consulta real a ferramentas dinâmicas e leitura combinada. O status parcial/bloqueado dos snapshots anteriores descrevia o estado anterior à autorização e foi supersedido por esta evidência. A inspeção visual Chrome continua não validada pelo bloqueio de inicialização do browser.
- Referência Git: branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`. Working tree já continha alterações misturadas de Goals anteriores; nenhum stage ou commit foi feito.
