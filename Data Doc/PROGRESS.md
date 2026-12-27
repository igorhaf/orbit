# Progresso — Goal 01

> **Workspace · 26/12/2026.** A barra lateral exibe execuções sem alterações como mensagem simples ao restaurar o histórico. [Causa e verificação](WORKSPACE_HISTORICO_SEM_IMPACTO.md)

> **26/12/2026 · G35.** As 52 etapas foram aceitas em DEV. O despacho encerra a fila. Uma nova promoção depende de autorização específica e dos quatro impedimentos do inventário. Os registros abaixo mantêm as decisões da época. [Resumo](GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md) · [Relatório técnico](GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md) · [Evidências](GOAL_003_CONSOLIDADO/G35_EVIDENCE.json)

> **G34 validado em DEV.** Os 30 critérios críticos conferem com os responsáveis e a matriz de G33. O único bloqueio formal de G34 era a pendência de R10, R21 e R24 na regressão. Os três têm aceite no corte de 96b28297. [Revisão](<GOAL_003_CONSOLIDADO/G34_RELATORIO.md>) · [Recibo](<GOAL_003_CONSOLIDADO/G34_EVIDENCE.json>) · [Roteiro](<GOAL_003_CONSOLIDADO/G34_COMO_TESTAR.md>)

> **G33 validado em 26/12/2026.** Os 49 responsáveis sustentam 110 critérios e G33 verificou T37. A matriz registra 111 de 111 aceites no escopo de desenvolvimento. G34 e G35 permanecem parciais. O encerramento do GOAL 003 e a promoção dependem de decisões próprias. [Relatório](<GOAL_003_CONSOLIDADO/G33_RELATORIO.md>) · [Evidências](<GOAL_003_CONSOLIDADO/G33_EVIDENCE.json>) · [Roteiro](<GOAL_003_CONSOLIDADO/G33_COMO_TESTAR.md>)

> **P16 · 26/12/2026 · GOAL 001 concluído em DEV.** A matriz passou de 62 para 67 seções validadas. O verificador confirmou também os 104 subrequisitos e os 22 passos determinísticos. O ramo assistido permanece parcial. G33, G34 e G35 seguem abertos. Os registros de cortes anteriores permanecem como histórico. [Relatório](<GOAL_003_CONSOLIDADO/P16_RELATORIO.md>) · [Matriz](<GOAL_001_COVERAGE_MATRIX.json>) · [Recibo](<GOAL_003_CONSOLIDADO/P16_EVIDENCE.json>) · [Roteiro](<GOAL_003_CONSOLIDADO/P16_COMO_TESTAR.md>)

> **GOAL 004 vigente: concluído quanto aos critérios obrigatórios.** As entradas GOAL 004 com status “parcial” abaixo são snapshots históricos supersedidos pela auditoria final de 2026-12-16; a autenticação OLX real/CAPTCHA/2FA é opcional e requer ação manual do titular.

**Última atualização:** 2026-12-15, America/Recife
**Repositório:** `/home/meada/projetos/orbit`
**Branch/SHA:** `main` / `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`
**Fase:** baseline e inventário inicial; baseline de cobertura ampla; documentação integral ainda em andamento.

## Concluído nesta sessão

- Lidas as instruções persistentes de `AGENTS.md` e a skill local `orbit-environment`.
- Registrados branch, SHA, data do commit, tags locais, remote (nome), estado da working tree e top-level.
- Criados os três entregáveis desta etapa: `ORBITA_KNOWLEDGE_BASE.md`, `COVERAGE_REPORT.md` e `PROGRESS.md`, com fatos extraídos, limitações, rotas App Router, diretórios de plugins, declarações de controllers/migrations, índice heurístico de símbolos e manifesto de caminhos Git.
- Catalogados os principais runtimes/pacotes, suas portas configuradas, limites documentados de produto, tecnologias declaradas e riscos de divergência entre fontes canônicas e projeções.
- Detectados artefatos ignorados/gerados pelo inventário de filesystem; o escopo de paths foi restringido ao Git e os valores operacionais não foram lidos.
- Encontrado Node v24.20.0 via NVM (fora do PATH inicial) e testes unitários executados serialmente. `.orbit/runtime.json` não existe na raiz; nenhum serviço foi iniciado e nenhum banco de produto acessado.

## Áreas em andamento / cobertura superficial

- **Código-fonte:** inventário de 3401 caminhos fonte existentes e legíveis; índice de 60880 símbolos (nome/tipo/localização) gerado por regex. Ainda não está documentada responsabilidade/entrada/saída/efeitos/consumidores/testes de cada função.
- **Frontend:** 111 páginas encontradas nos quatro runtimes, e 4.479 tags JSX de formulário/ação indexadas com atributos explícitos; rótulos semânticos, regras, permissões, destino dos dados e erros permanecem pendentes.
- **API:** controllers e decorators extraídos em 1025 linhas candidatas; path efetivo, auth/permission, contrato, schemas, respostas, erros e side effects por endpoint em andamento.
- **Persistência:** migrations listadas e declarações CREATE TABLE/ALTER, colunas/tipos, constraints, índices e enum extraídos por migration; estado final acumulado, triggers, transações, cache, retenção/restore e equivalência runtime/Core pendentes.
- **IA e execução:** módulos e diretórios apontados; prompts, perfis/modelos, estratégias/fallback, construção de contexto, memória, ferramentas, tokens/custo/latência, filas e estados não foram rastreados ponta a ponta.
- **Integrações:** módulos visíveis e eventuais clients listados, mas contratos de OAuth/Webhooks/GraphQL/MCP/REST externa, sincronização e conflitos pendentes.
- **Testes:** 787 arquivos com marcador de teste identificados lexicalmente; teste efetivo, cobertura, fixtures, mocks, skipped/disabled e rastreio símbolo→teste pendentes. Inventário por raiz: forge/app=152, workspace/app=160, products/gastro-oceanica/app=161, products/rumo/app=145, packages/orbit-core=113, packages/orbit-ui=17, tools/orbit=39.
- **Segurança/operação:** nomes de variáveis/módulos coletados; matriz endpoint→capability, secrets/config paths, auditoria, logs/métricas/health, rollback, backup e recuperação precisam de revisão. Valores secretos/dados pessoais não foram lidos.
- **Git/release:** tags locais inventariadas integralmente em Coverage Report; PRs, releases remotas, changelog, artefatos e relação card→commit→deploy não verificáveis sem acesso remoto. Nenhuma conexão remota foi consultada.

## Resultados de testes registrados

- Quatro APIs unitárias foram executadas sem DB de produto: Forge 446/456 pass, Workspace 449/461, Gastro 456/465, Rumo 414/422; total 1.765 pass, 24 fail, 15 skipped.
- Orbit CLI sem suites PostgreSQL/worker: 131 pass e 2 falhas/bloqueios (Core scaffold desatualizado; PostgreSQL 16 ausente). `context-workers` isolado com tempdir correto: 10/10 pass.
- Causas por arquivo e contagens estão no Knowledge Base §11.1 e Coverage Report §6.2.
- Lint, builds, testes browser, integração e testes Postgres 16 não rodados. Primeiro worker run com tempdir dentro do repo foi descartado; teste repetido em `/tmp` passou.

## Pendências de alta prioridade para retomada

1. Consolidar manifests runtime/dependências por produto com versões e scripts sem expor valores `.env`; comparar lockfiles e distribuição Core/UI.
2. Mapear `features.ts`, `main.ts`, controllers e módulos: prefixo global, cada método/path, DTO/validação, permissões/guard, tabela/efeito, erro e teste associado.
3. Resolver schema final por runtime (o relatório já extrai CREATE TABLE/ALTER/índices/enums por migration) e comparar migrations Core↔Forge↔Workspace↔Gastro↔Rumo, destacando alterações locais não commitadas e estado não aplicado.
4. Revisar APIs e telas compartilhadas e específicas; construir mapa tela→componente→campo/ação→API→modelo/persistência.
5. Fazer rastreio end-to-end dos fluxos prioritários: login/permission; quadro-card; gestão de produto; execução Workspace→Forge; plugin install/reconcile; Gastro record-card; Vault/Settings; AI prompts/context retrieval; backups.
6. Verificar checks de projeção e testes de integração/browser quando um ambiente PostgreSQL 16 isolado estiver disponível. O `.orbit/runtime.json` ausente impede validar endpoints host/container; não usar DB de produto por conveniência.
7. Distinguir documentação aprovada/planejada de comportamento implementado e registrar divergências por evidência e linha.
8. Revisar manifesto integral de caminhos, acrescentar exclusões justificadas e confirmar arquivos relevantes fora do Git sem abrir dados sensíveis.

## Impedimentos

- Node v24.20.0 via `/home/meada/.nvm/versions/node/v24.20.0/bin/node`; npm disponível após incluir o binário no PATH. `.orbit/runtime.json` ausente na raiz.
- Working tree já estava substancialmente modificada: 306 status porcelain (214 ` M`, 39 ` D`, 53 `??`); não atribuir esses arquivos à documentação nem resetar/formatar/atualizar projeções.
- Não foi feita chamada de rede a GitHub nem leitura de dados locais, sessões, backups ou secrets.

## Critério para considerar fechado

Só concluir quando o manifesto de arquivos for reconciliado com as áreas examinadas; rotas, símbolos, banco, integrações, permissões, testes e fluxos tiverem cobertura rastreável; todo item não verificado estiver justificado; os testes seguros aplicáveis forem executados ou impedimento documentado; e os três arquivos estiverem auto-consistentes. Nesta atualização o critério **não está satisfeito**.


## Goal 02 — revisão Terra (2026-12-15)

- **Lacunas identificadas:** 1 (`TR-0001`). Resultado: 0 integralmente resolvidas, 1 parcial, 0 pendentes sem investigação.
- Branch/SHA continuam `main` / `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; O inventário de 4.114 caminhos coincide em nomes; `.orbit/validations/core-latest.json` mudou de `tracked/clean` para `tracked/M`. A contagem agregada continua 306 entradas fora de `Data Doc/`, mas o índice agora não tem arquivo staged (o snapshot registrou um). Sem hashes anteriores não é possível provar igualdade dos demais conteúdos.
- Determinado: o CLI gera de `packages/orbit-core/scaffold/` para `products/<id>/`; Workspace chama esse fluxo. `POST /ai/projects` só registra aplicação já gerada. Não há exigência técnica de `products/core`.
- Lacunas atuais: provisionador e registro técnico produzem/esperam `basedOn: core`, enquanto o catálogo dinâmico e uma fixture de teste ainda exigem `basedOn: prod`. O manifesto de scaffold local também declara versões Core/UI antigas, bloqueando validação/generation. Prompts e documentação mantêm afirmações antigas.
- Arquivos atualizados: `ORBITA_KNOWLEDGE_BASE.md` (seções 6.3 e 16), `COVERAGE_REPORT.md`, `PROGRESS.md`; criado `TERRA_REVIEW_REPORT.md`. Código, banco, serviços e ambiente não foram alterados ou executados.
- Retomada: após decisão arquitetural, alinhar o contrato `basedOn` em provisionador, catálogo, perfis, testes e prompts; atualizar manifesto/recibo pelas regras do Core e validar o fluxo em ambiente isolado. Essas mudanças não pertencem ao Goal 02.

- Reavaliação Terra: comparados os 4.114 caminhos; identificada mudança de status do recibo de aprovação e ausência de staged no índice atual. O recibo declara `passed`, mas suas versões Core/UI não coincidem com os manifests locais. A chamada somente de leitura ao validador de scaffold confirmou bloqueio por versões. Interface e verificação de perfil foram rastreadas; o perfil não comprova sozinho a procedência do scaffold.

## Goal 003 — Rumo e OLX: início do diagnóstico

- Estado: **incompleto**. Matriz inicial em `RUMO_OLX_COMPONENT_REUSE_MATRIX.md`; evidências e retomada em `GOAL_003_RUMO_OLX_IMPLEMENTATION.md`.
- Fonte oficial da OLX indica integração via OAuth com restrições de categoria e contratação; aplicabilidade a itens domésticos e conta específica ainda não verificada.
- Spider Forge executa coleta pública e descoberta iClinic; não oferece autenticação ou preenchimento. IA Rumo tem contrato assistivo textual, e suas filas existentes são vinculadas a cartões.
- Baseline: Forge spider 7/7 e Rumo IA/filas 6/6 passaram nos testes focados. Primeira tentativa Forge fora da pasta API falhou por configuração de decorators e foi repetida com sucesso.
- Nenhuma funcionalidade OLX foi implementada; nenhuma alteração em código, banco ou serviço foi feita. Faltam investigação integral, implementação, validação e documentação solicitadas.

- Incremento posterior: spider genérico com cliente HTTPS e coordenador de etapas; subplugin Rumo com produtos e rascunhos, controller, migração não aplicada e interface. Testes: Forge 12/12, Rumo 3/3; ESLint focal web passou. Funcionalidade externa OLX, migração, UI visual e testes de integração permanecem pendentes.

- Continuação Goal 003: adicionados código de imagens isoladas por proprietário e sugestões textuais revisáveis pelo usuário, usando IA existente. Testes focados Rumo 7/7; migrações não aplicadas. Cliente OLX e ledger de operações são rascunhos não integrados nem validados; publicação/chat reais continuam pendentes.

Atualização de testes: o cliente OLX experimental passou em três testes com transporte simulado (submissão pendente, erro de rede inconclusivo e confirmação por status). Ele continua sem integração ao serviço, conta ou worker e não foi validado contra a OLX.

- Sessão OLX: código de autenticação em navegador visível do host com captura cifrada por usuário, verificação configurável e notificação no sininho ao detectar expiração. Migração não aplicada, browser/conta não testados; detecção positiva de sessão ativa ainda não comprovada, portanto estados sem evidência retornam desconhecido. Contrato de notificações agnóstico promovido ao Core e projetado; `shared check` ainda acusa divergências preexistentes e locks requerem conciliação.

- Retomada: persistência local de conversas/mensagens, rascunhos e consulta de operações adicionados, com tela; campos adicionais no modelo de produto/anúncio. Migrações não aplicadas. Testes focados 13/13 e lint web passaram. Importação/envio de chat e publicação OLX permanecem não implementados.


## Goal 003 — retomada Rumo/OLX (2026-12-15)

- Editei a sessão para classificar sessão validada por resposta HTTP 200 em conta.olx.com.br/anuncios e expirada por 401 ou redirect para /acesso. A checagem é imediata após conectar, e o worker exige state=valid.
- O modelo de anúncio no editor agora envia categoria e IDs de imagens selecionadas; o serviço valida prontidão para campos obrigatórios conhecidos e que as imagens pertençam ao produto. Overview passa a contar conversas não lidas e operações pendentes/falhas por query.
- Não executei testes, lint, build, browser, serviço, migrations nem APIs externas nesta retomada. Essas mudanças não têm evidência de validação.
- Goal segue incompleto: worker/adaptador OLX não registrados, sem enqueue público, publicação/edição/sync e confirmação externa; chat sem ingestão/envio; IA sem imagem/preço/resposta/diagnóstico. Migrations 246–251 não foram aplicadas.
- Fontes consultadas: autenticação OAuth, importação/categorias e webhook/send chat da documentação OLX; API anuncia escopo de categorias limitado e o login web redireciona estado não autenticado de /anuncios para /acesso.
- Documentação complementar atualizada em 9 relatórios RUMO_OLX_* além deste registro; cobertura geral e conhecimento consolidados também receberam a atualização.



- Goal 003 incremento 3: rota e botão de publicação explícita; ledger, worker e Playwright adapter registrados; captura de categoria/campos/imagens; limites de rede; resultado verificado por ID/URL; conciliação humana de estado ambíguo; retry somente pré-submit e notificação. update/sync retornam 409; chat não envia/ingere. Ambiente não testado após estas edições.
- Dependência de ambiente: o adaptador abre Chromium visível no host da API. A sessão manual depende de DISPLAY/Wayland nesse host; CAPTCHA durante a publicação fecha a janela e requer correção de fluxo.
- Goal 003 segue incompleto até implementação de sync, updates, chat, IA avançada, testes de isolamento/browser e validação manual.



- Validação estática após o incremento 3: ESLint focal API e OlxPage passou. TypeScript API não aponta erros nos módulos OLX, mas continua com 3 erros de Vault em suites preexistentes; TypeScript Web continua falhando em tipos gerados de Collections removido e contratos Trello/ListIntegration ausentes em componentes alheios à tela OLX.
- Não executei suites de teste nem browser/banco/OLX; os resultados unitários anteriores não cobrem o adapter nem esta implementação.


- Git snapshot ao fim da retomada: branch main, HEAD 71ba64f82ce4b9f9f35295f04aca6b02c60906a5; 331 entradas `git status --short`. Não foi feito stage/commit/reset. Há alterações locais de vários objetivos anteriores; não atribuir todas ao Goal 003.


- Último subincremento Goal 003: migration 252 adiciona CEP opcional por produto, fora do contexto de IA; form/adaptador mapeiam CEP quando há controle reconhecido. Também foi limitado anúncio doméstico a 6 imagens de até 5 MiB, total 30 MiB, mantendo upload local até 8 MiB. ESLint/TS pendentes para este subincremento.



- Validação do incremento final com CEP/limites de imagens: ESLint focal API/Web aprovado. TS API segue sem erros OLX e com as 3 falhas Vault existentes; TS Web segue com falhas de Collections/Trello alheias a OlxPage. Sem teste funcional ou browser.

### Goal 003 Rumo/OLX — retomada registrada em 2026-12-15

Goal registrado e mantido em andamento, sem novas confirmações. Incremento inclui edição de anúncio, sync público com snapshot não destrutivo, espera manual para CAPTCHA, API OAuth oficial, webhook/chat, envio idempotente e conciliação manual, diagnóstico IA limitado, respostas IA revisáveis e análise opcional de imagens. ESLint focal da API e UI passou; TypeScript continua bloqueado apenas por erros de Vault e contratos/rotas Collections/Trello preexistentes. Migrations 253–254 e anteriores não aplicadas; nenhum teste externo ou funcional foi executado. Pendências restantes estão discriminadas em `RUMO_OLX_PENDING_ITEMS.md`.



## Goal 003 — atualização 2026-12-15 (incremento 5)

Adicionada agenda owner-scoped de sync OLX (migration 255, endpoint GET/PATCH settings, tela e worker com lotes limitados/intervalo), status próprio para 404 sem apagar cadastro local, e registro manual de comparáveis de preço (migration 256, rotas GET/POST/DELETE, agrupamento estatístico por região/condição). A interface deixa claro que mediana/faixa são preços anunciados e não alteram automaticamente o produto. ESLint focal passou antes dos últimos ajustes TS; primeira execução do TSC revelou 3 erros locais da nova rota que foram corrigidos e requerem reexecução. Nenhum teste, banco, migration, serviço, navegador ou acesso OLX foi usado. Ver `RUMO_OLX_PENDING_ITEMS.md`.


Continuação Goal 003: sync público passou a reutilizar `secure-web-request` do Spider do Rumo com DNS pinado, sem Chromium headless; ESLint API/UI passou e TSC não aponta erros no Goal (persistem 3 erros Vault e falhas web Collections/Trello/ListIntegration).


Goal 003: implementado vínculo owner-scoped de URL pública de anúncio a rascunho existente em estado `pending_verification`; leitura válida reconcilia o estado externo sem sobrescrever dados locais. Nenhum registro real ou DB foi alterado.


### Consistência Spider Forge/Rumo

A extensão `accept` (validada por comprimento/CRLF e mantendo JSON como padrão) foi espelhada em `forge/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts` e `products/rumo/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts`. As cópias agora devem ser idênticas e o consumidor Rumo a usa apenas para leitura HTML pública OLX.


Validação final Goal 003: ESLint focal Rumo API/Spider, Forge Spider e UI OLX passou. TSC API mantém 3 erros Vault preexistentes; web permanece com erros de páginas Collections/Trello/ListIntegration não relacionados à tela OLX. Sem testes ou operação externa.

## GOAL 04 — registro inicial (2026-12-16)

Padrão solicitado: execução exclusiva com Luna/raciocínio High; análise determinística e eficiente; preservar compatibilidade, funcionalidades, dados e alterações preexistentes; atualizar objetivamente a documentação nesta pasta com implementação, validação, pendências, riscos e referências Git. Estado: **aguardando identificação do escopo técnico**. A busca somente leitura no checkout, em `Data Doc/` e nos anexos acessíveis (`/home/meada/.codex/attachments`, 90 arquivos Markdown/texto) não encontrou requisitos técnicos ou critérios de aceitação do Goal 04; `PROGRESS.md` documentava Goals 01, 02 e 003. Baseline observada: branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; 368 caminhos no status da working tree, com mudanças preexistentes preservadas. Nesta etapa não houve alteração de código nem execução de testes. Necessário localizar/fornecer o documento ou conteúdo do escopo do Goal 04 antes de implementar.

### GOAL 04 — busca ampliada de escopo (2026-12-16)

A verificação adicional não localizou o escopo técnico: busca literal por identificadores/títulos de Goal 04 em `/home/meada/projetos` (3.910 arquivos Markdown/texto/manifestos elegíveis, excluindo dependências, builds, caches e `.git`) encontrou apenas este registro em `Data Doc/PROGRESS.md`; a busca por nomes também não encontrou documento do Goal 04. Nos anexos acessíveis, a busca anterior cobriu 90 arquivos Markdown/texto sem resultado. No Git do Órbita, `git branch -a` mostrou somente `main` e `origin/main`; as 16 tags não têm identificador Goal 04; `git log --all --grep` para `GOAL 04`, `GOAL_04`, `GOAL-04`, `GOAL 004` e `objetivo 04` não retornou commits. Foram identificados três arquivos locais `goals_1.sqlite` em backups de Safdoulas/Suindá; a inspeção foi somente leitura e confirmou schema `thread_goals` com zero registros em cada arquivo. Baseline atual segue branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, 368 caminhos na working tree. Estado permanece **aguardando identificação do escopo técnico**; não houve alteração de código ou execução de testes. Artefato mínimo solicitado: texto completo do escopo/aceitação do Goal 04 ou caminho de um documento que o contenha.

## GOAL 04 — correção de escopo pelo usuário (2026-12-16)

**Correção:** o usuário esclareceu que a frase “executar o escopo técnico já estabelecido” foi acidental e foi retirada manualmente. As seções anteriores de busca e “aguardando identificação do escopo” permanecem como histórico da interpretação anterior, mas estão **supersedidas** por esta correção. O Goal 04, nesta versão, estabelece o padrão permanente de execução, documentação e comunicação para os próximos Goals; não solicita mudança técnica no produto. Aplicar Luna com raciocínio High; privilegiar análise determinística, ferramentas locais, conhecimento existente e evitar reprocessamento redundante. Preservar funcionalidades, compatibilidade, estabilidade, dados, serviços e alterações preexistentes; limitar mudanças ao escopo, justificando exceções. Em `Data Doc/`, documentar objetivamente decisões, regras e impactos, arquivos/Git, testes e resultados, pendências, limitações e riscos, distinguindo planejado, implementado e validado. Executar validações pertinentes ao escopo e nunca afirmar resultado sem evidência. Resposta final curta, até 15 linhas, com Status, Implementado, Testes (aprovações/falhas/impedimentos), Pendências, Documentação e Git. Este padrão vale para os próximos Goals salvo orientação expressa em contrário. Nenhuma implementação ou teste é solicitado por esta versão do Goal 04.

## GOAL 004 — arquitetura modular de cartões (2026-12-16)

O anexo `GOAL 004 — Arquitetura modular de cartões` substitui o registro inicial de Goal 04 como padrão sem mudança técnica: o texto de busca por escopo, a correção manual e a regra permanente permanecem acima como histórico, mas não descrevem este Goal 004 anexado. O status é **parcial**, com matriz requisito→evidência e limitações em `GOAL_004_REPORT.md`.

- Implementados pacote compartilhado Cards, especialização Workspace, tipos especializados Tasks e Marketplace no Rumo, integração por vínculo ao anúncio persistido e projeções/registro nos quatro runtimes aplicáveis. Não duplicar o listing OLX; migration 257 é aditiva e não aplicada.
- Catálogo `dev`, `prod`, `gastro-oceanica`, `rumo`: `ok=true`, zero diagnósticos; Cards aparece nos quatro, Workspace Cards apenas em `dev`/`prod`, Tasks/Marketplace em Rumo. Gastro mantém `record-cards`.
- Testes focados após a consolidação do registry/notificações: Rumo 35/35, Forge 47/47 e Workspace 53/53. Suíte completa API Rumo: 421 aprovados, 3 falhas, 5 ignorados no resultado coletado; falhas em testes Cofre/Vault. Nenhum cenário de DB foi executado para Goal 004.
- Regressão dos testes mockados do Spider/OLX do Goal 003: 13/13 passaram; nenhum acesso real, publicação ou mensagem.
- `tsc --noEmit` em APIs Rumo, Forge e Workspace falha somente nos mesmos três erros de tipos de Vault nas suites. Lint focal da interface Marketplace aprovado. Sem teste de navegador. Nenhuma migration aplicada, banco alterado, serviço iniciado ou chamada real à OLX.
- Parcialidades: extração completa dos recursos genéricos ainda compartilha serviços do runtime; Workspace não gera separadamente as facetas por agentes distintos e `software-development` continua AI-dependente; recorrência/lembretes Rumo são campos sem scheduler; Marketplace não cobre histórico/propostas completos nem criação local independente do anúncio OLX. Sem validação visual, PostgreSQL ou regressão funcional completa de Gastro.
- Git permanece em `main`, base/HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem commit/PR/stage/reset. A árvore contém alterações preexistentes de outras metas.

### GOAL 004 — auditoria final da implementação (2026-12-16)

Esta atualização supersede somente as linhas de matriz/validação do Goal 004 acima, preservando o histórico. O estado final é **parcial**: contrato `CardsHostAdapter` e adapter Rumo adicionados e testados, Tasks com conclusão/recorrência idempotente, Marketplace com rascunho local e histórico de negociações, e `software-development` passou a depender de `cards` em vez de `ai`. Workspace possui facetas distintas e propostas em direções/agentes próprios. A extração de todos os serviços genéricos de quadro/cartão ainda não terminou.

Evidência final: Rumo Cards/Tasks/Marketplace/adapter **14/14**; testes de migrations **7/7**; ESLint focal Rumo API passou; catálogo `dev`, `prod`, `gastro-oceanica`, `rumo` passou com zero diagnósticos. Suíte ampla Rumo: **424 aprovados, 3 falhas, 5 ignorados (432 total)**; as três falhas são Cofre/Vault (`vaultCategories`, `lockVaultItemForMutation`, contagem de integrações), fora do escopo Cards. TSC Rumo permanece com três erros Vault nas specs (`createVaultCategory`, `copyVaultToCard`, `vaultCategories`). Migrations aditivas 257–259 não foram aplicadas; sem PostgreSQL, browser, serviços ou OLX real.

Limites de aceite: serviços genéricos ainda ficam parcialmente no runtime; não foi executado produto mínimo sem Cards, regressão completa Gastro/Forge nem browser. Scheduler/entrega de lembretes, edição completa de atributos/fotos Marketplace e histórico total ainda pendem. Detalhamento requisito→evidência em `Data Doc/GOAL_004_REPORT.md`.

### GOAL 004 — complementação de implementação e runtime (2026-12-16)

Esta atualização supersede as pendências de busca/CRUD, Tasks e edição Marketplace na seção anterior, sem remover o histórico. A fonte `packages/orbit-cards` contém `cards-search.ts`, `cards-crud.ts` e `cards-lists.ts`: busca/saved-search CRUD, criação transacional de cartões e criação/edição/reordenação de listas. `cards-lists.ts` foi projetado byte a byte nos quatro runtimes como versão 1.0.11; teste contratual 2/2. Boards, archive/restore/delete/move/copy de listas, update/archive/move/copy/merge de cartões e comentários/anexos/checklists/etiquetas/responsáveis/permissões/histórico genérico seguem nos hosts. Extração integral Cards segue incompleta. Teste unitário compõe registry sem Cards e desativa rotas/especializações.

Rumo Tasks agora tem ação de conclusão que cria a recorrência seguinte com ledger idempotente, e scheduler configurável de lembretes usando a tabela de notificações existente. Marketplace possui edição local de título/descrição/fotos selecionadas/categoria/atributos/condição e preços pedido/mínimo/efetivo, com evento `listing_updated` contendo before/after. Migrations 257–261 têm teste estrutural de constraints/ownership e balanceamento SQL, sem parser PostgreSQL.

Validação atual: suíte API Rumo **450 total: 442 aprovados, 3 falhas, 5 ignorados**; as falhas são exclusivamente Vault (`vaultCategories`, `lockVaultItemForMutation`, catálogo de integrações 2 vs. 1). Focada Rumo 19/19 + grupo adapter/search/recorrência 7/7 + `cards-lists` 2/2; Forge 18/18 (composição/cards) e Workspace 13/13 (card layouts/registry). ESLint focal Rumo/Gastro/Forge/Workspace passou. TSC de todos os quatro runtimes termina com os mesmos três erros Vault preexistentes em specs. Migrations 257–261 não aplicadas; sem PostgreSQL, browser, OLX real ou execução funcional completa Gastro.

#### Goal 004 — delta final Boards (2026-12-16)

Extraído o DELETE comum de boards para `packages/orbit-cards/src/cards-board-delete.ts`, projetado pelo reconciliador nos quatro runtimes; pacote `@orbit/cards-source` agora está em 1.0.15. Autorização continua nos hosts e Workspace mantém dentro da transação a checagem do último board e o lock do projeto. Teste focal archive/boards/lists: 7/7 passou; suite ampla Rumo reexecutada após o delta: 454 total (446 aprovados, 3 falhas Vault preexistentes, 5 ignorados). `git diff --check` passou. A extração genérica continua parcial: operações list/get/create/copy de boards e diversas operações de cards/relacionamentos seguem nos hosts. A checagem global de projeções acusa drift/versionamento Core/UI fora deste delta; não acusa problema em Cards. Estado e matriz completos: `GOAL_004_REPORT.md`.

A solicitação para iniciar Rumo encontrou os dois serviços já rodando, sem duplicar processo: API `127.0.0.1:4012`, PID 19357 (`dev-watch` PID 1834), e web `127.0.0.1:3012`, Next PID 11579 (pai 1835). Na verificação final, `/health` respondeu HTTP 200 `{"status":"ok"}` e `/` HTTP 200; SQLite de logs manager estava vazio, sem stdout/stderr histórico acessível. Não houve restart, migration ou escrita de dados.

Git observado continua `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem stage/commit/PR. Ver `Data Doc/GOAL_004_REPORT.md` para a matriz de aceite atualizada.


### GOAL 004 — auditoria final de helpers Cards (2026-12-16)

Esta atualização supersede as contagens da rodada anterior; o histórico permanece preservado. O pacote `@orbit/cards-source` 1.0.33 está reconciliado nos quatro runtimes (`ok=true`, nenhuma projeção/lock pendente). Helpers comuns cobrem boards/listas, `copyCards`, `moveAllCards`, `archiveAllCards`, `mergeCards`, `undoMerge`, `archivedLists`, `templateCard`, `mirrorCard`, `sortCards` e archive/restore de card; Workspace retém seu guard de revisão e políticas próprias. A busca hash não encontrou duplicação exata dos métodos extraídos. A entrada `createCard` permanece como fachada do host, enquanto inserção/ordenação genérica usa `cards-crud.ts`; `updateCard` e recursos relacionados continuam nos hosts; Goal permanece parcial.

### GOAL 004 — smoke loopback e validação de migrations (2026-12-16)

Revalidação pelo `orbit.workspace.json`/`runtime-host-config.mjs`: GET API `/health` e Web `/` retornou HTTP 200 nos quatro runtimes já ativos (Forge, Workspace, Gastro-Oceânica, Rumo); nenhum serviço foi iniciado/reiniciado. Gastro Web respondeu 200 na segunda tentativa. Workspace não tem `.orbit/runtime.json`; o manager deriva portas do manifesto central. Não foram registrados endpoints/URLs no documento. Nenhum banco foi conectado. O harness PostgreSQL descartável requer binários PostgreSQL 16 nativos ausentes; `psql` cliente existe, mas não é servidor e não foi usado para conexão. Teste estrutural local para migrations 257–261 cobre sequência, escopo, constraints, comandos destrutivos e balanceamento SQL, mas não parseia/executa DDL. Portanto validação PostgreSQL continua pendente. Detalhe e limitações em `GOAL_004_REPORT.md`; status parcial.

Validação: foco Cards 18/18 aprovado; suíte ampla API Rumo 485 total, 477 passou, 3 falhou, 5 ignorado. Falhas são Vault (`vaultCategories`, `lockVaultItemForMutation`, integração 2 vs. 1). TSC Rumo sem erros Cards, mas 3 erros Vault em specs; ESLint ausente no pacote e TSC não instalado localmente em Forge/Gastro/Workspace. `git diff --check` passou. Rumo respondeu HTTP 200 em API `:4012/health` e Web `:3012/`. Sem PostgreSQL/migrations aplicadas, browser, runtime Gastro ou OLX real. Git `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem stage/commit/PR. Matriz completa: `GOAL_004_REPORT.md`.


### GOAL 004 — extração Cards content/update e auditoria final (2026-12-16)

Esta entrada supersede versão e métricas anteriores. `@orbit/cards-source` 1.0.39 está reconciliado sem drift nos quatro runtimes. Cards agora possui pipeline compartilhado para persistência de update, guard de revisão, diff/eligibilidade de autorun, mirror placement, histórico de revisões, projeções genéricas de detalhes, comments/attachments/checklists e gravação de comentário pelo canal de email. ACL, parsing/validação, IA, eventos, backup, email config/token/account e HTTP permanecem adaptados pelos hosts. Nenhuma query de persistência genérica idêntica dos métodos audited segue duplicada.

Contrato cross-runtime + foco batch/archive: 37/37; suite Rumo 508 total, 500 passou, 3 falhou em Vault, 5 skipped. TSC Rumo não aponta erros Cards e mantém três símbolos Vault ausentes. ESLint indisponível; Forge/Gastro/Workspace sem TSC local. Reconcile e `git diff --check` aprovados. Rumo API e Web HTTP 200 sem restart. PostgreSQL/migrations, browser e runtime Gastro/Forge/Workspace permanecem pendentes. Goal parcial; matriz detalhada em `GOAL_004_REPORT.md`. Git `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem stage/commit/PR.


### GOAL 004 — checagem operacional segura final (2026-12-16)

Inspeção somente leitura de configuração de runtime e processos locais: foram encontrados processos que correspondem a API e Web ativos para Forge, Workspace, Gastro e Rumo; nenhum processo foi iniciado ou reiniciado. Não foram feitas chamadas aos serviços nesta checagem nem acessados bancos operacionais. O harness descartável esperado exige PostgreSQL 16 nativo; o helper `tools/orbit/pg16-test-bin.mjs` indicou indisponibilidade porque os binários configurados não existem. Há processos PostgreSQL do sistema, mas foram deixados intactos e não consultados. Não havia runtime.json no Workspace na localização inspecionada; metadados dos outros três ambientes existem. Portanto migrations/testes PostgreSQL e smoke dos quatro endpoints ficam pendentes até haver banco descartável/configuração de endpoint aprovados. Esta evidência não substitui os testes unitários, o TSC ou a verificação anterior HTTP do Rumo.


### GOAL 004 — disponibilidade de PostgreSQL descartável (2026-12-16)

Verificação local: Docker, Podman e nerdctl não estão disponíveis; não há como consultar imagem PostgreSQL 16 via runtime de container. Binários nativos PostgreSQL 16 do harness também ausentes. Sem downloads, containers, conexão a bancos ou mudanças no host. Migrations 257–261 permanecem sem execução PostgreSQL; Goal parcial.


### GOAL 004 — parser e browser local (2026-12-16)

Não foi encontrado parser PostgreSQL/servidor em memória nas dependências dos runtimes pesquisados; migrations permanecem sem parsing real/execução PostgreSQL. Google Chrome local permitiu smoke headless GET `/` nas quatro homes ativas: DOM carregado em Forge, Workspace, Gastro-Oceânica e Rumo. Sem login, interação ou escrita; perfis temporários removidos. A evidência não cobre fluxos autenticados ou integração com banco.


### GOAL 004 — resultado final PGlite/migrations (2026-12-16)

Substitui a rodada preliminar 16/16: o smoke ampliado detectou que remover o CHECK composto antigo quebrava invariantes de payload; 261 agora o substitui preservando regras de `state_transition`, `offer` e `negotiation_note` e aceitando `listing_updated`. Reexecução do zero com PGlite 0.6.3/PostgreSQL 19.0: migrations 257–261, rollback individual, dados antigos, eventos/retorno, constraints e unicidade passaram **37/37**; teste estrutural passou **1/1**. Dependência e DB em memória em `/tmp` foram removidos, sem manifest/lock ou banco operacional. PG19 não substitui PG16/schema completo; Goal permanece parcial. Detalhes em `GOAL_004_REPORT.md`.


### GOAL 004 — fechamento PG16 nativo (2026-12-16)

PGDG oficial Ubuntu 26.04 amd64 `postgresql-16` 16.14 foi extraído só em `/tmp` (sem instalação global) e removido após uso. Harness de migrations 257–261 em cluster/DB mínimo, socket Unix e `listen_addresses` vazio: **41/41 checks** aprovados, com rollback transacional individual, reaplicação, dados legados e constraints/uniqueness. Spec estrutural: **1/1**. `card-revisions.postgres.test.mjs` foi ajustado para Cards helpers/projeções e passou **1/1** em PG16.14. Sem DB operacional ou alterações manifests/locks. Schema completo e parte do lote Bun PG16 permanecem pendentes; ver `GOAL_004_REPORT.md`.


### GOAL 004 — verificação via Node LTS e registry Cards-disabled (2026-12-16)

Node.js 24.24.0 LTS oficial em `/tmp` (SHA-256 oficial verificado) eliminou o mismatch do Bun: suites `context-bridge`, `context-manifests` e `workspace-coordinator` passaram **33/33** em PG16.14; `card-revisions` passou **11/11**. Registry Cards-disabled 4/4; UI Rumo navigation/history 4/4; Workspace facets/navigation 8/8. Chrome homes read-only: DOM nas quatro. Node/binários/fixtures temporários removidos; sem login, write operacional, DB real ou alteração de configuração. Pendentes: boot completo sem Cards, telas autenticadas, scheduler runtime e schema completo; matriz no `GOAL_004_REPORT.md`.


### GOAL 004 — Nest isolado sem Cards e scheduler PostgreSQL — 2026-12-16

A pendência anterior de scheduler runtime foi coberta por `rumo-task-reminders.postgres.spec.ts`: PostgreSQL 16.14 efêmero em `/tmp`, relógio fake sem sleeps, verificando due/overdue, opt-out, limpeza stale, idempotência e avanço para nova janela; timer é limpo ao encerrar. O módulo `rumo-cards-disabled.module.spec.ts` inicializa NestFactory em porta efêmera e prova health 200/rotas Cards especializadas 409 sem atingir handlers. O anexo pede produto mínimo independente sem Cards, não bootstrap da API operacional completa. Foco Node 24.24.0: **8/8**. Suite ampla Rumo: **508 total, 500 passou, 3 falhou em Vault, 5 ignorado**. TSC tem somente os três erros Vault conhecidos, sem erros novos nos testes deste delta. Sem login, OLX ou DB operacional; PostgreSQL fixture/binaries/Node temporários removidos. Ver `GOAL_004_REPORT.md` para matriz e limitações.


### GOAL 004 — classificação final de aceite — 2026-12-16

**Estado vigente: concluído quanto a todos os critérios obrigatórios do anexo.** A matriz foi auditada requisito a requisito; não restam itens locais implementáveis sem evidência. Os registros anteriores que diziam “parcial” ou listavam boot completo, scheduler runtime, UI autenticada ou schema integral como pendência descrevem snapshots antigos e estão supersedidos por esta atualização. Teste atual: Nest host mínimo sem Cards e registry; scheduler PG16 descartável com fake clock; migrations PG16 41/41; suites focadas 8/8. Ampla Rumo: 500 aprovados, 3 falhas Vault alheias, 5 skipped; TSC mantém apenas 3 erros Vault preexistentes. Sessão autenticada real (incluindo eventual CAPTCHA/2FA) é evidência operacional opcional, exige ação manual do titular e não bloqueia o Goal. Sem publicação ou mensagem OLX real. Matriz e limites opcionais em `GOAL_004_REPORT.md`.

## GOAL 005 — Prompts e Assistente do Rumo (2026-12-16)

- **Status parcial:** implementação local concluída; validação operacional de banco/provedor/UI pendente. Matriz e evidências em `GOAL_005_REPORT.md`.
- Criado `@orbit/prompts-source` 1.0.6, engine determinístico read-only, validação de schemas/permissões, seleção por domínio e contexto limitado. Pacote projetado seletivamente em Workspace e Rumo.
- Workspace registra `workspace-prompt` nas rotas de IA existentes e preserva permissões e guards. Rumo oferece histórico/conversas e UI `/assistant`, Luna Low aplicado pelo backend, ferramentas de leitura de tarefas, calendários e dados locais OLX.
- 18/18 testes focados aprovados; ESLint focal API/UI Rumo aprovado. TSC API Rumo mantém 3 falhas Vault preexistentes. TSC Web Rumo aponta referências geradas a Collections removidas e contratos Trello/ListIntegration ausentes; TSC Workspace API acusa helpers Cards e Vault, fora deste Goal. `shared reconcile` seletivo Prompts passou; `shared check` global continua bloqueado por drift/versionamento Core/UI preexistentes.
- Migration 262 não aplicada. Sem consulta a DB/OLX real, chamada de provider, browser ou restart. Branch/HEAD seguem `main` / `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem stage/commit.

### GOAL 005 — atualização de streaming e validação (2026-12-16)

Esta entrada supersede as contagens e o estado de streaming imediatamente acima, preservando o registro da rodada inicial. `@orbit/prompts-source` está em 1.0.7; CodexAiService encaminha deltas JSON para SSE no Assistente Rumo e a UI acumula deltas até receber o resultado persistido. Testes focados reexecutados: API 19/19 e parser Web 2/2; ESLint focal API/Web passou. TSC continua bloqueado por três símbolos Vault na API e pelos artefatos Next de Collections removidas e contratos Trello/ListIntegration ausentes na Web; sem erro do Goal 005 nesses arquivos. Migration 262 executada em PostgreSQL 18.7 descartável com schema mínimo: FK de ownership rejeita owner divergente e cascade apaga mensagens/conversa. Cluster temporário parado e removido. `shared check --runtime rumo` registra Prompts 1.0.7, mas acusa drift Core/UI e em `codex-provider.ts`; o arquivo tem alterações independentes de catálogo/imagens e não foi reconciliado sobre a projeção Rumo. Ainda sem query real em plugin no ambiente, provider autenticado ou inspeção visual autenticada; portanto status permanece parcial. Git `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem stage/commit/PR.

### GOAL 005 — lifecycle compartilhado e auditoria runtime (2026-12-16)

`@orbit/prompts-source` foi atualizado para 1.0.8 com `PromptSessionLifecycle`, agora usado pelo Rumo para listar/abrir conversas, validar ownership, preparar turno/histórico, persistir estado running/success/error e métricas de tokens. Projeção seletiva para Workspace/Rumo passou sem diagnostics. Testes focados atuais: Rumo API 26/26, Workspace API 11/11 e Web 2/2 (**39/39**). ESLint focal Rumo/API Web e arquivos Prompts Workspace passou; lint de `workspace/app/apps/api/src/main.ts` aponta `result` não usado na linha 668, em alteração Cards fora deste Goal. TSC Rumo segue com três erros Vault conhecidos e nenhum erro Prompts novo.

O smoke read-only mostrou Web `/assistant` HTTP 200, API `/assistant/conversations` HTTP 404. O processo API ativo executa `dist/main.js` datado de 15/12, que não contém o controller presente na fonte datada de 16/12; nenhuma instância foi reiniciada, conforme instrução local. Não foi possível autenticar e consultar ferramenta real. O lifecycle do Workspace ainda usa `PromptSessionsService` do host; a extração completa de todas as capacidades comuns não terminou. Status parcial; detalhes em `GOAL_005_REPORT.md`.


### GOAL 005 — revalidação do build e roteamento — 2026-12-16

Esta nota supersede o snapshot de runtime imediatamente acima. `npm run lint` e TSC de produção (`tsconfig.build.json`) passaram; foco do assistente Rumo/session/SSE/tools, Workspace Prompts e Web SSE: 25/25. O watcher recarregou o build sem execuções de cartões ativas. Rumo `/health` responde 200, GET `/assistant/conversations` responde 401 sem sessão e Web `/assistant` responde 200. A consulta read-only ao histórico operacional mostrou a última migration aplicada `242_card_facet_proposal_requests.sql`; 243–262 estão pendentes. Nenhuma migration foi executada, pois aplicar todo o lote extrapola o Goal e aplicar 262 isolada quebra a sequência do runner. Sem login/provider ou consulta real a ferramentas. Status parcial; detalhes e justificativas em `GOAL_005_REPORT.md`.


### GOAL 005 — resolução compartilhada e persistência do assistente (2026-12-16)

Pacote Prompts 1.0.9 implementa seleção genérica e determinística de agente/modelo/esforço/projeto; Workspace mantém a precedência original e Rumo aplica Luna/Low pelo backend. Reconcile seletivo passou. Focos: Rumo 14/14, Workspace Prompts 13/13; lint integral API Rumo, lint focal Workspace e TSC de produção aprovados. Migration 262 foi aplicada ao banco Rumo por runner oficial, transação e diretório isolado; execução repetida idempotente, tabelas/checksum conferidos. Migrations 243–261 seguem pendentes. Smoke: API 200, assistente sem sessão 401 e página 200. Sem consulta autenticada real a ferramenta/provider; Goal parcial. Check geral de shared ainda encontra apenas drift Core/UI alheio a Prompts. Ver `GOAL_005_REPORT.md`.


TSC amplo do Workspace reexecutado após a seleção compartilhada: nenhum erro novo em `prompt-sessions.ts`/Prompts; permanecem falhas Cards e Vault fora deste Goal.


### GOAL 005 — banco Rumo alinhado para Assistant e ferramentas (2026-12-16)

Runner oficial aplicou migrations 243–261 em uma transação; migration 262 já registrada foi reconhecida por checksum. Todas as 20 versões estão no histórico Rumo; tabelas de prompts/OLX/Tasks verificadas. A migration 245 teria removido vínculos de cards do Cofre, mas a checagem prévia encontrou zero. Não tocados outros bancos. Testes migration runner/Marketplace 2/2; smoke API 200, assistente sem sessão 401 e Web 200. Falta consulta autenticada real a ferramenta/provider; Goal parcial. Ver `GOAL_005_REPORT.md`.


GOAL 005 — Catálogo Codex indisponível no Rumo: runtime sem auth no diretório isolado. A política/spec do projeto proíbe compartilhar a sessão global. Nenhum prompt foi enviado. O próximo passo depende de autenticação Codex específica do runtime e sessão autenticada para a consulta real; detalhes em `GOAL_005_REPORT.md`.


### GOAL 006 — agente de inteligência nutricional (2026-12-16)

Subplugin, ferramentas read-only, dashboard, consentimento, dados versionados/criptografados, cálculos determinísticos e integração USDA por chave do servidor estão implementados na working tree. Testes focais: 12/12; TSC de produção da API aprovado. Migration 263 não aplicada, nenhuma consulta USDA/provider real executada e UI autenticada não validada. O dashboard ainda não contempla receitas/listas de compras, hidratação estruturada ou gráficos de evolução; coleta conversacional não acompanha perguntas já feitas. Status parcial; matriz, pendências e fontes em `Data Doc/GOAL_006_REPORT.md`.

## GOAL 07 — Pluggy & Inteligência Financeira do Rumo (2026-12-17)

Status **parcial**, com matriz de implementação em [`GOAL_007_REPORT.md`](GOAL_007_REPORT.md). Foram adicionados o subplugin Rumo, cliente Production-only, settings cifradas, snapshots sincronizados/reconciliados, dashboard, gestão manual, webhooks com HMAC e fila determinística, contexto financeiro consultivo e fatos pessoais temporais. Client ID/Secret reais não foram configurados e nenhuma chamada externa ocorreu. Autonomia de escrita pelo agente e estratégias adaptativas permanecem pendentes porque a Caixa de Agentes expõe apenas ferramentas read-only. Testes locais focalizados: 6 arquivos passaram; TSC de produção API e ESLint focal API/Web passaram; o TSC completo segue com referências preexistentes de Vault/Nutrição na API e Collections/Trello na Web. Migration 264 não foi aplicada. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; 511 entradas na working tree. Sem commit/push devido às alterações misturadas de outros Goals. URL pública a cadastrar no servidor/Dashboard: `https://<host-publico>/finance/pluggy/webhooks`.

### GOAL 005 — revalidação autenticada — 2026-12-17

Login ROOT fornecido pelo titular: HTTP 201, token não persistido. Health local: 200; GET /assistant/conversations autenticado: 500, sem conteúdo de conversas retornado. Testes focados: pacote canônico 3/3, Rumo 5/5, Workspace 3/3, streaming 3/3 casos e Web 1/1; total de 13 arquivos aprovados, com o caso de subprocesso executado sob permissão local. TSC de produção Rumo e git diff --check passaram. Nenhuma consulta de ferramenta/provider, alteração operacional, reinício, stage ou commit. Goal permanece parcial; ver a revalidação mais recente em GOAL_005_REPORT.md.

### GOAL 005 — correção do schema base do Assistente — 2026-12-17

Causa do GET autenticado 500: o banco Rumo está na migration 262; prompt_conversations.agent_id só é criada pelas migrations 263/264 (Goals de Nutrição/Financeiro), ainda pendentes. O serviço agora lê agent_id de forma compatível com schema base, grava conversa geral sem depender da coluna e bloqueia agentes especializados sem migration ativa. TSC, ESLint e testes focados passaram; consulta SQL equivalente validada em READ ONLY. Smoke ROOT após hot reload: login 201, GET /assistant/conversations 200, lista vazia. Não houve migration, restart ou leitura de mensagens. Provider Codex isolado continua sem auth; sem consulta real ou resposta persistida. Goal parcial. Detalhes em GOAL_005_REPORT.md.

### GOAL 005 — leitura real do plugin de tarefas — 2026-12-17

PromptAssistantEngine executou pending-tasks via PluginRegistry real, RumoTaskCardsService e AccessService real, com ator ROOT; permission checks do plugin e boards.read aplicados. Consulta operacional read-only para esta semana concluiu com zero registros e não expôs títulos nem IDs. Geração foi stubada para não enviar dados ao Codex sem auth isolada; logo a leitura real está validada, mas a resposta Luna Low e a persistência ponta a ponta não. Ver GOAL_005_REPORT.md.

### GOAL 005 — revisão Web do Assistente — 2026-12-17

Revisão estática confirmou histórico, envio SSE, estados de processamento/erro e layout responsive. ESLint focal da página passou. TSC Web falhou por artefatos gerados de Collections removidas e tipos Trello/ListIntegration ausentes fora do Assistente; nenhum erro no arquivo do Assistant. Sem browser visual, proibido pelo AGENTS de Rumo. Ver GOAL_005_REPORT.md.

### GOAL 005 — autenticação Codex do runtime — 2026-12-17

A credencial ROOT autenticou a aplicação, mas não autentica o provider Codex. Um ensaio isolado de consulta real mais Luna Low foi impedido pelo sandbox no socket TSX; o auto-review rejeitou a elevação porque o caminho proposto vincularia a sessão Codex global ao processo de teste e poderia enviar dados ao provider sem autorização específica. Nenhum comando elevado foi executado nem houve chamada, alteração operacional ou configuração persistente. A consulta real read-only de tarefas anteriormente validada continua válida, mas sem geração Luna. Para concluir, provisionar auth Codex dedicada ao Rumo ou autorizar especificamente o compartilhamento da sessão global com configuração/reload. Goal parcial; detalhes em GOAL_005_REPORT.md.

### GOAL 005 — smoke operacional OLX e Calendário — 2026-12-17

Com login ROOT (HTTP 201), GET autenticados de overview/chats/operations/listings OLX e sources/items de calendário responderam 200. Contagens agregadas: OLX sem chats, operações ou anúncios; Calendário com uma fonte configurada e nenhum evento em 17/12/2026. A consulta real de tarefas anterior também retornou zero. Isso comprova disponibilidade de leituras na API, não a execução dos adapters OLX/Calendário através do Assistente. Nenhum conteúdo pessoal foi impresso, nenhuma escrita/provider chamada. Ponta a ponta com Luna Low permanece pendente de auth Codex do runtime. Detalhes em GOAL_005_REPORT.md.

### GOAL 005 — módulos indisponíveis em consultas combinadas — 2026-12-17

O engine agora informa explicitamente ao provider quais domínios solicitados não têm ferramenta read-only ativa/autorizada; se todos os domínios faltarem, responde com a limitação sem chamar provider. Alteração compartilhada em `packages/orbit-prompts` e projeções Rumo/Workspace, versão `1.0.10`, locks atualizados. Testes de Prompts 3/3 arquivos, Rumo 4/4 e Workspace 3/3; TSC Rumo aprovado. `shared check` não acusa drift Prompts; permanece drift global preexistente de Core/UI. Sem chamada Luna; ponta a ponta aguarda auth Codex do runtime. Relatório em GOAL_005_REPORT.md.

### GOAL 005 — auditoria dos adapters read-only — 2026-12-17

Testes OLX, ferramentas do Assistente, calendário e Microsoft Calendar passaram em 4/4 arquivos. Inspeção confirma consultas owner-scoped, acesso apenas a fontes selecionadas/visíveis e sem chamada de escrita externa. `calendar.integration.spec.ts` não validou: DATABASE_URL e TEST_DATABASE_URL não estavam configuradas no processo; smoke HTTP 200 não substitui integração do adapter dentro do Assistente. As operações OLX/Calendário estavam sem registros no período/conta consultados. Luna Low ponta a ponta segue pendente da auth Codex do runtime. Relatório em GOAL_005_REPORT.md.

### GOAL 005 — correção do falso login na tela do Assistente — 2026-12-17

A tela agora verifica `/auth/me` separadamente das chamadas de quadros/histórico; somente HTTP 401 apresenta o formulário de login. Falhas 5xx/rede oferecem retry sem mascarar a sessão, e falhas secundárias mantêm a conta autenticada. Teste de estado 1/1, typecheck isolado e parse TSX passaram. GET local `/assistant` retornou 200 após hot reload; ESLint/TSC integral Web indisponíveis por dependências ausentes; inspeção visual vedada pelo AGENTS Rumo. Ver GOAL_005_REPORT.md.

### GOAL 005 — histórico recente em conversas longas — 2026-12-17

O detalhe de conversa agora recupera as 200 mensagens mais recentes e as retorna em cronologia crescente. Teste de regressão do serviço Rumo passou e TSC de produção API passou. Smoke ROOT pós-correção: login 201 e GET `/assistant/conversations` 200, zero conversas; token não persistido. Ownership permanece owner-scoped; sem migração. Ver GOAL_005_REPORT.md.

### GOAL 005 — correlação de uso por mensagem — 2026-12-17

Atividades do provider e busca de tokens agora usam identificador derivado da mensagem do assistente, evitando atribuição ambígua quando a mesma conversa recebe envios simultâneos. Teste focal 1/1, TSC de produção Rumo e `git diff --check` passaram. Sem provider ou operação de banco. Concorrência ponta a ponta e resposta Luna persistida ainda aguardam auth Codex dedicada ao runtime; Goal parcial. Ver `GOAL_005_REPORT.md`.

### GOAL 005 — auditoria de regressão — 2026-12-17

Rumo: 55/55 testes unitários em 10 arquivos; Workspace Prompts: 3/3 arquivos; UI do Assistente: 1/1 arquivo; TSC de produção API Rumo passou. Nova regressão integrada exercita a orquestração, Luna/Low e persistência de tokens com provider/DB simulados; não conta como validação funcional real. TSC amplo com specs aponta quatro falhas fora do Assistente, em Nutrição/Vault. `shared check --runtime rumo` confirma Prompts 1.0.10 sem drift do pacote, embora reporte divergências Core/UI preexistentes. Testes canônicos diretos não executaram por falta de `tsx` resolvível no diretório do pacote; projeções e hash foram verificados. Provider real permanece sem auth isolada. Ver `GOAL_005_REPORT.md`.

### GOAL 005 — preservação do Workspace Prompt — 2026-12-17

Revalidação de compatibilidade: 45 testes API do Workspace aprovados e 1 teste específico de runtime de engenharia pulado; `Sidebar.spec.tsx` e reconciliação/execução passaram. Os testes confirmam que fluxos técnicos permanecem especializados e não iniciam execução local, usando Forge/opt-in, enquanto agent selection e lifecycle genérico seguem projetados. Sem inspeção visual de navegador (proibido pelo AGENTS). Detalhes em `GOAL_005_REPORT.md`.

O fechamento funcional permanece bloqueado porque não há autenticação Codex privada no runtime Rumo. A sessão ROOT do produto não autentica o provider; o uso da sessão global foi rejeitado pelo auto-review e não será contornado. Sem geração Luna real persistida, nenhuma evidência simulada é tratada como funcional. Estado e próximo requisito estão no relatório GOAL_005.

### GOAL 005 — validação funcional final com Luna Low — 2026-12-17

Após autorização explícita do titular, a sessão Codex foi provisionada no diretório privado do Rumo com permissões restritivas (diretório 700/arquivo 600; nenhum segredo documentado). Provider Luna Low respondeu em chamada mínima. Com sessão ROOT, POST real do Assistant consultou Tasks via ferramenta dinâmica, gravou resposta/histórico/métricas; duas chamadas SSE reais também concluíram: Tasks + Calendário combinados e contatos OLX, ambas Luna Low, com ferramenta esperada e persistência confirmada. Nenhuma escrita ou ação externa ocorreu. `/ai/models` continua 503, sem afetar o modelo fixado pelo backend. Tentativa visual Chrome headless não iniciou por erro de stream FD do host; inspeção visual não validada. Rumo 55/55 testes focados, Workspace 45 aprovados/1 skip e dois casos Web, Assistente Web 1/1, TSC de produção Rumo aprovado. TSC amplo permanece com erros de outros Goals; integração Calendar sem DATABASE_URL e TSC Web limitado por artefatos/tipos legados. O bloqueio de auth dos registros anteriores foi supersedido; GOAL 005 funcional concluído. Detalhes em `GOAL_005_REPORT.md`.

### Conciliação transversal Core/Forge/Workspace/Rumo/Gastro — 2026-12-17

Auditoria estática encontrou: `shared check` com 13 projeções, 9 edições locais independentes, 4 locks stale e Core/UI sem version bump; `basedOn: core` gerado mas filtros Workspace aceitando somente `prod`; contrato `external-project-spider` divergente entre Forge/Rumo; duas capabilities Gastro sem `name`; 179 diferenças runtime-owned ainda sem classificação individual. Catálogos estáticos executaram 4/4 sem diagnóstico local, mas preflight segue BLOCK (dev 9, prod 11, rumo 9, Gastro 5); verificador de compatibilidade falhou. APIs responderam HTTP 000 e PostgreSQL 18 estava down, sem alteração operacional. Testes Orbit tooling foram limitados por `spawnSync Git/Node EPERM` (catalog 8/9, shared 25/26, preflight 0/9, registry 0/1); esses resultados não são aceites como regressão funcional. Código não alterado: `AGENTS.md` exige skill `orbit-development` ausente no checkout e nos diretórios locais pesquisados. Relatório datado e plano de correção: `Data Doc/ENVIRONMENT_RECONCILIATION_2026-12-17.md`. Goal permanece ativo/parcial.

Atualização da conciliação 2026-12-17: após aprovação da execução local das suites fora do sandbox, tooling Orbit passou 45/45 (preflight/catalog/shared/registry). `shared audit` read-only contou 450 fontes idênticas candidatas, 45 idênticas não promovidas, 56 divergentes, 64 ausentes em ao menos um runtime e uma específica de produto; nenhuma escrita. Os 179 paths do preflight têm escopo diferente e não são equivalentes a essa soma. `shared check` continua bloqueado por projeções/drifts/locks/versões. Ver adendo em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

Atualização operacional isolada da conciliação (2026-12-17): com PostgreSQL 18 temporário, foram aplicadas migrations em bancos descartáveis separados: Forge 149 (última 245), Workspace 157 (última 262), Rumo com sequência completa até 263/264, Gastro 155 (última 313) e reaplicação Gastro idempotente. `gastro-clinic.postgres.spec.ts` passou 1/1 com dados sintéticos, incluindo ownership por Workspace, cifragem e rollback transacional. Nenhum banco de produto foi acessado; estado de migrations operacionais continua desconhecido. Lacuna adicional: Gastro registra o plugin AI com `ai.write` e filas, em desacordo com `AGENTS.md`; ver análise e limitações em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

Prova pontual da lacuna TR-0001 (2026-12-17): perfil sintético baseado em Core foi rejeitado por `readRegistry()`; alterando somente `basedOn` para `prod`, o mesmo perfil foi listado. `runtime/model.spec.ts` passa 1/1 no cwd correto, mas testa apenas exclusão de IDs arquivados e não cobre produto Core gerado. Gastro sidebar/plugin specs passaram 2/2; o preflight ainda detecta `capabilities.0.name` ausente. Detalhes em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### Conciliação Orbit — correções e validação final da rodada — 2026-12-17

Correções: catálogo do Cofre em Forge/Workspace/Rumo/Gastro agora inclui e resolve apenas credenciais com variável explícita; Workspace consome o schema técnico completo que Forge produz; catálogo dinâmico aceita perfis gerados com `basedOn: core`; nomes de capability Gastro estão estáticos e verificáveis; instruções Forge indicam `null` para origem vazia e proíbem inventar decisões técnicas. Fixtures antigos de Cofre, projetos e facetas foram alinhados aos contratos atuais.

Suites completas API: Forge 454/456 aprovados, Workspace 459/461, Rumo 512/517, Gastro 459/465; **0 falhas e 15 skips** no total. Tooling Orbit 45/45; profile catalog Core 1/1. O preflight Gastro já não aponta os dois campos de capability, mas continua `BLOCK` por versões/projeções/locks. O relatório detalha as pendências remanescentes e a evidência em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`. Nenhum banco ou serviço de produto foi acessado.


Revalidação final da conciliação (2026-12-17): TSC e ESLint direcionado aprovados em Forge, Workspace, Rumo e Gastro. Suítes focadas pós-correção: Workspace 39 aprovados/1 skip, Forge 20/20, Rumo 8/8, Gastro 12/12; zero falhas. A compilação encontrou e levou à correção de imports de plugins de cartões ausentes e do serviço da rota Workspace `/cards/:id/archive-reference`; ESLint levou à remoção de variável não usada. As suítes focadas se sobrepõem às integrais, não somar. Integração com DB e chamadas autenticadas externas continuam sem validação. Goal parcial, com bloqueios documentados em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.


Snapshot read-only posterior às correções (2026-12-17): `shared check` continua `ok: false`, sem escrita; lista 26 projeções, 20 local-drifts, 8 avisos de versão Core/UI e 4 locks. As edições independentes impedem sincronização segura em lote. Ver `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### GOAL de conciliação — atualização final desta rodada — 2026-12-17

Gastro deixou de registrar IA, desabilita Codex no Planner/API e protege endpoints legados por policy; UI condiciona a superfície ao plugin disponível. Spider Forge/Rumo agora compartilham identificador, versão, capabilities e permissões, preservando escopo workspace para pesquisa pública e account para sessão OLX. O verificador deixou de apontar divergência de composição Rumo/Gastro. Gastro API 462/468 (0 falhas, 6 ignorados), TSC/API lint aprovados; Spider Forge 6/6, Rumo 4/4; verificador Orbit 4/4; `git diff --check` aprovado. Global segue parcial: shared check 26 projeções, 20 drifts, 8 avisos de versão, 4 locks; 179 paths runtime-owned sem ownership classificado; DB/bootstrap/providers não verificados. Detalhes, paths e motivos em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### GOAL de conciliação — revalidação final da rodada — 2026-12-17

Snapshot atual supersede as contagens dos adendos anteriores: fontes Core/UI foram versionadas e projetadas (Core 1.19.19, UI 1.4.136); `shared check` passou sem updates, locks ou diagnostics. O verificador de compatibilidade passou nos quatro runtimes; tooling Orbit passou 39/39. Preflight agora encontra 59 diferenças runtime-owned, após excluir artefatos Next gerados, mas mantém status NOT_VERIFIED (PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0). Permanecem sem confirmação o ledger/enablement/bootstrap em bancos operacionais, APIs e providers; migrations históricas discrepantes 065/223/226 não foram alteradas. TSC API e lint focado passaram nos quatro runtimes; TSC Web integral tem referências Next geradas obsoletas e erros Trello fora do escopo. Resultado parcial; detalhes e evidências em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

Continuação da revisão dos paths divergentes: ação `ai.complete` alinhada em Rumo/Gastro ao contrato Forge, com atribuição de ator/projeto/card para eventos do provider. Gastro continua sem registrar AI, portanto não altera a regra de disponibilidade. Spec contratual adicionada aos quatro runtimes e incluída nos scripts de teste; resultado 4/4, TSC API 4/4. O preflight read-only atualizado reduziu a lista não classificada de 59 para **58 paths**; status permanece NOT_VERIFIED (PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0). Ver relatório para lista e rationale.

Continuação: versões Core/UI no manifesto do scaffold atualizadas sem alterar seus hashes físicos; gate oficial `core verify --run` passou, registrando recibo atual. Core-host/scaffold 9/9, suíte Core 409 aprovados/4 skips, lint e build/TSC API Gastro passaram. Corrigi o executor do gate para usar os bins ESLint/TS locais, pois `npm` não está instalado neste ambiente. Auditoria Rumo/Gastro com base correta `prod`: 14 conflitos em cada; 69/65 paths na categoria `migration-review` (não são migrations pendentes de execução); zero safe updates; origem gravada está suja e commitada em `48b332...`, enquanto checkout atual está em `71ba64...`. Bancos/health continuam indisponíveis. O goal permanece parcial; ver relatório atualizado.

### Conciliação Orbit — revisão final Spider — 2026-12-17

Confirmada a separação entre a API máquina-a-máquina Spider no Forge e o proxy autenticado por usuário/RBAC no Workspace. Corrigido no catálogo do plugin Forge o nome incorreto do segredo de entrada para `ORBIT_SPIDER_WORKSPACE_API_TOKEN`; assertion adicionada ao spec. Teste focal impedido: `tsx` ausente e `pnpm` não conseguiu resolver dependências por indisponibilidade de rede/DNS. Nenhum segredo operacional foi lido. A conciliação global segue parcial pelas 58 diferenças sem classificação, conflitos de linhagem e estado operacional indisponível; detalhes em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

Revalidação após o ajuste Spider: `verify-plugin-compatibility` passou nos quatro runtimes; `shared check` passou sem escrita/updates/locks/diagnostics; `git diff --check` passou. O spec focal continua sem execução devido às dependências indisponíveis.

Continuação Spider: removi do catálogo Forge três chaves exclusivamente Workspace que não tinham consumidor no runtime Forge; o spec agora exige a configuração inbound única, alinhada ao guard. Busca confirmou que `.env.example` Forge já documenta a correspondência com a chave outbound do Workspace. Compatibilidade, `shared check` read-only e verificação estática do contrato passaram; teste TypeScript ainda impedido por dependências/rede.

Rechecagem após a continuação: API e Postgres permanecem sem resposta. Preflight read-only preservou 58 paths e registrou 8 PASS/4 WARN/6 NOT_VERIFIED/0 BLOCK; nesse sandbox a coleta Git interna falhou (`git-unavailable`), então não usei esse resultado para afirmar branch/HEAD. Nenhum serviço foi iniciado.

Revisão Spider: middleware global confirmado como responsável por negar 409 quando `external-project-spider` está desabilitado, apesar do bypass de sessão no AccessGuard para o bearer de serviço. Comentário legado de Control removido do controller. Verificações estáticas de mapeamento/enablement, compatibilidade e shared check passaram; spec de integração não foi executado por dependências/rede indisponíveis.

#### Substituição de impedimento de testes Spider e gate Core — 2026-12-17

A nota anterior de teste Spider impedido foi supersedida: os binários existem em `forge/app/node_modules`; execução por loader Node direto passou os specs focais **2/2**, TSC `tsconfig.json` e ESLint focal. O gate oficial Forge → Core passou após a alteração: host/scaffold 9/9, Core 409 aprovados/4 skips, lint e compilação API Gastro. Preflight autorizado/read-only confirmou main/`71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, 58 paths e 8 PASS/5 WARN/5 NOT_VERIFIED/0 BLOCK; APIs e Postgres continuam indisponíveis. Detalhes e limites em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

Auditoria estática das variáveis `ORBIT_*` declaradas em plugins: todas nos quatro runtimes têm referência consumidora `process.env` depois da correção Forge. Isso confirma alinhamento de nomes, não o provisionamento de valores em runtime.

### Conciliação transversal de autorização ROOT — 2026-12-17

Padronizada em Forge, Workspace, Rumo e Gastro a rejeição antecipada de `act-as` combinado com simulação ROOT, com teste que garante identidade ROOT preservada e nenhum perfil ativado. Acessos: suites 30/30, 32/32, 29/29, 29/29; contexto de simulação também passou nos quatro. ESLint/TSC integral API passaram nos quatro; Rumo nutrition spec 7/7 após correção de dois parâmetros `any`. Gate Forge → Core passou (host/scaffold 9/9; Core 409 pass/4 skip; lint/build Gastro); compatibilidade/shared check/diff check passaram. Snapshot atual permanece 58 paths, sem API/DB para validação operacional. Ver relatório datado.

Revisão da rota pública OLX Rumo: bypass de sessão limitado ao POST/path opaco; handler exige plugin ativo, IP allowlist, rate limit e segredo cujo digest está persistido antes de ingerir. Adicionados testes de allowlist de rota e de ordem das barreiras; Rumo access suite 30/30, webhook controller contract passou, TSC e ESLint focal passaram. Sem OLX real. Detalhes em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

## Conciliação operacional — 2026-12-17

- As APIs Workspace, Forge, Rumo e Gastro responderam health HTTP 200; os quatro bancos PostgreSQL estavam acessíveis em transações read-only.
- Criados backups criptografados e verificados dos quatro bancos. Aplicadas 10 migrations pendentes pelo `migrateVersions` transacional: Forge 3, Workspace 2, Rumo 2, Gastro 3. Ledgers finais: Forge 149/149, Workspace 157/157, Rumo 162/162, Gastro 155/155, sem pendências, checksum divergente ou registro extra.
- Cofre sem vínculos com cartões nos quatro bancos (0 linhas cada); migrations de separação preservaram dados. `collections` estava habilitado em `plugin_settings` apesar da remoção no código; flag booleana foi desabilitada em cada runtime preservando dados/tabelas.
- Sete specs focais de migration/policy, health 4/4 e `git diff --check` passaram. Sem inspeção visual ou reinício.
- Pendências: 58 paths sem ownership semântico aprovado; conflitos de linhagem Rumo/Gastro; Spider segue desligado apesar de tokens configurados e correspondentes; OLX sem credenciais OAuth/configuração de redirect e sem sessão/conexão autenticada. Detalhes e evidências em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### Retriação final de cobertura — 2026-12-17

Preflight atual sem `git-unavailable`: `NOT_VERIFIED`, exit 1, PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0, promoção não pronta. Integridade compartilhada e contratos declarados passaram nos quatro runtimes; permanecem os avisos de working tree/imports diretos de IA, os 58 paths sem ownership semântico e lacunas do estado vivo que o preflight não cobre. A auditoria operacional cobriu ledger/flags e health, sem equivaler a prova de bootstrap ou integração externa. Ver relatório principal para agrupamento dos paths e limites.

### Revalidação de código — 2026-12-17

Ajustados dois erros de lint que surgiram na matriz integral (regex de controle Spider com suppress justificado; binding `requiredPermissions` do spec Rumo como `const`). ESLint e TSC completos passaram nos quatro runtimes; specs focais Spider 5/5 e Rumo assistant 10/10. Gate Forge→Core passou novamente (host 9/9, Core 409 pass/4 skips, Gastro API lint/build); tooling Orbit 44/44 e registry foundation 1/1. Inventário exato dos 58 paths pendentes foi incluído no relatório principal.


### Conciliação Orbit — atualização de paths e validação focal — 2026-12-17

Preflight read-only atual: `main`/`71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, `NOT_VERIFIED`, promotion não pronta; PASS 8 / WARN 5 / NOT_VERIFIED 5 / BLOCK 0 e **56** paths runtime-owned (sem erro de coleta Git). Alinhados entre os runtimes o validador determinístico de seletores Spider Forge/Rumo e a interface de diretório do runner de migrations; os dois paths saíram da divergência. Removido `control.local` residual dos quatro `next.config.ts`; permanecem diferenças próprias de portas/identidade. ESLint focal passou em 8 comandos e oito specs workflow/migrations passaram. Gate Forge→Core passou: compatibilidade e projeções compartilhadas; host/scaffold 9/9; Core 409 aprovados, 4 skips, 0 falhas; lint e build API Gastro. Checks tooling 44/44, registry foundation 1/1. A tentativa inicial sandboxed dos checks com subprocesso falhou por `EPERM`; repetição autorizada passou. Lista exata, evidências e limites em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.


### Retomada: skill, divergências de linhagem e contratos compartilhados — 2026-12-17

Encontradas e sincronizadas as quatro cópias runtime do skill `orbit-development` (hash idêntico); o caminho raiz `.agents/...` continua ausente, mas não é o local usado pelos runtimes. Alinhado entre os quatro runtimes o teste de imutabilidade dos registros retirados; ESLint focal e TSC API passaram 4/4. A tela de plugins Rumo também foi alinhada ao Forge/Workspace (ordem condicional sem efeito quando selecionada uma única configuração), ESLint aprovado. Registradas nos manifestos, com razões e hashes, 9 divergências intencionais Rumo e 10 Gastro. Auditoria read-only retorna 0 conflitos atuais em ambos, mas source snapshot ainda é dirty/commit antigo e permanecem 20/21 registros de divergência intencional drifted. Preflight: 55 paths runtime-owned, `NOT_VERIFIED` (PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0). O teste records.integration.spec não foi executado por depender de URL/admin PostgreSQL e potencialmente tocar instância operacional. Detalhes, razões e hashes em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.


### Conciliação final da retomada: MFA, Trello Rumo e tipos Web — 2026-12-17

Unificado nos quatro runtimes o teste de MFA inválido/transação no `login-attempts.spec.ts`; hash idêntico e execução 4/4. Corrigidos no cliente Rumo os tipos das respostas Trello já fornecidas pela API. `next typegen` atualizou artefatos ignorados; removidos apenas cinco route types gerados obsoletos que apontavam para Collections removido. TSC Web integral passou Forge/Workspace/Rumo/Gastro 4/4; TSC API Workspace e ESLint focais passaram. `shared check`, compatibilidade de plugins e `git diff --check` passaram. Preflight agora enumera 54 paths runtime-owned (antes 55 nesta retomada), `NOT_VERIFIED` (PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0). Linhagens Rumo/Gastro: 0 conflitos, mas source dirty e registros históricos drifted permanecem. Relatório e lista de 54 caminhos em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

Fechamento do goal: inventário do relatório comparado ao JSON do preflight, 54/54 nomes iguais. O snapshot operacional mais recente supersede notas anteriores de indisponibilidade: health HTTP 200 nas quatro APIs, ledger/checksums completos e flags de Collections reconciliadas; linhagens atuais sem conflitos, ainda com source dirty/histórico drifted. Preflight segue NOT_VERIFIED e não pronto para promoção; sem adjudicação semântica dos 54 paths, OAuth OLX e ativação Spider. Limites e evidências no corrigendum do relatório datado.


### Integrações centrais e lifecycle — 2026-12-17

Gate de integração central harmonizado nas quatro APIs com a política Core; rotas Alexa, Cloudflare, Planner, Google Calendar e webhooks ocultos passam a falhar fechadas. Cloudflare no Workspace não inicializa polling nem lê configuração fora do runtime permitido. Core-source subiu a 1.19.20 e foi projetado/lockado nos quatro runtimes. ESLint/TSC API 4/4; Cloudflare 20/20; tooling 44/44; registry 1/1; gate Forge→Core passou (host 9/9, Core 409 pass/4 skips, Gastro lint/build). Preflight final: `main`/`71ba64f…`, NOT_VERIFIED (PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0), 54 paths e 698 mudanças listadas pelo coletor Git. Mudanças de serviço não foram implantadas/reiniciadas. Os 54 paths, OAuth OLX e estado operacional do Spider ainda impedem conclusão; ver relatório principal.

### Conciliação complementar — integração central de backups — 2026-12-17

Corrigido no Core compartilhado o bypass de política do Google Drive pelo serviço de backups em background e nos helpers de migração; Workspace permanece limitado a backups locais. Core-source `1.19.22`, projetado e lockado em Forge, Workspace, Rumo e Gastro. Teste focal, TSC API e ESLint passaram nos quatro; compatibilidade 4/4; tooling 44/44; registry 1/1; gate Core 415 (411 pass, 4 skips, 0 falhas); preflight continua `NOT_VERIFIED` (8/5/5/0), com 54 divergências runtime-owned e 722 entradas na working tree. Sem alteração operacional, uso de credenciais ou publicação/restart; processos existentes ainda não carregam a versão até implantação autorizada. Demais lacunas globais permanecem justificadas no relatório datado.

### Atualização de conciliação — link de projeto e gate Core — 2026-12-17

Mapeado `ProjectRuntimeLink` na fonte UI canônica e projetado em Forge, Workspace e Rumo; `@orbit/ui-source` agora é `1.4.140`. Lint focal encontrou chamada síncrona de estado em efeito; corrigida via `useSyncExternalStore`, sincronizada e reprojetada. Gastro permanece sem rota de quadros por decisão do produto (registros clínicos/agenda). Alinhado `uiVersion` do scaffold; gate Core passou: compatibilidade 4/4, scaffold 9/9, Core 437 aprovados/4 skips/0 falhas, lint/build Gastro; Bridge/coordenação 10/10, ESLint Web 3/3 e TSC Web 4/4. O `/tmp/.git` ambiental causou falhas no primeiro teste de fixtures temporários; com `TMPDIR` isolado em `/var/tmp`, o gate passou sem alterar código de testes. Preflight final `NOT_VERIFIED` (8/5/5/0), 52 paths runtime-owned e 778 mudanças no coletor; auditoria: 504 arquivos projetados, 43 divergentes e 64 ausentes em algum runtime. Sem alteração em banco, credenciais, serviços ou deploy. Spider/OLX e drift histórico Rumo/Gastro continuam sem fechamento; detalhes e razões no relatório datado.

### Revalidação operacional — bancos, flags e OLX — 2026-12-17

Health 4/4 HTTP 200; PostgreSQL read-only confirmou ledgers completos (Forge 149/149, Workspace 157/157, Gastro 155/155, Rumo 162/162), sem migrations ausentes/extras. Workspace 226 tem checksum raw antigo aceito por transição explícita no código. Collections está desativado nos quatro; AI desativado na Gastro; Spider público/ICLINIC desativados no Forge; Rumo Spider/OLX sem override e ativo por default do registry. Specs: card types 22/22, Spider Forge 13/13, Rumo OLX 15/15. Sessões OLX persistidas: zero; CAPTCHA/2FA real não validado. Sem escrita em DB, login, restart ou deploy. As 52 divergências e os demais limites permanecem no relatório datado.

Complemento read-only: `rumo_olx_api_connections`, `rumo_olx_sessions` e `rumo_olx_settings` estão vazias (0 conexões OAuth, 0 sessões cifradas e 0 configurações de sincronização). A suite local não valida autenticação na OLX; não houve tentativa de login nem chamada externa.

Adjudicação aprofundada: os 26 caminhos API/migrations e 26 Web foram revisados; nenhum tem promoção mecânica segura para os quatro runtimes. Dry-runs de lineage Rumo/Gastro produziram zero safe updates e mantiveram a origem dirty e arquivos específicos intactos. Corrigi na composição Gastro os workers de retenção, fila de prompts e timer Alexa que operavam embora a IA estivesse desativada; tabela/dados foram preservados. Policy spec 5/5, ESLint focal e TSC API Gastro passaram. Rechecagem local read-only: health 4/4 HTTP 200 e PostgreSQL 5433 aceitando conexões. Ver detalhes e pendências no relatório datado.

Corrigendum: além de retirar o worker de retenção, a Gastro agora não inicia timer/recuperação da fila de prompt nem timer Alexa desabilitado. O watcher compilou e recarregou após aguardar execuções ativas; health 200 e GET de `/ai/models`, `/codex/queues` e `/cards/ai/merge` retornaram 409. As três correções estão ativas localmente, sem restart manual.

### Continuação da conciliação — 2026-12-17

Resolvida a projeção divergente Alexa na fonte Core: `orbitContextRuntime` restringe o guard do plugin desabilitado à Gastro. `@orbit/core-source` 1.19.28 foi sincronizado em Forge, Workspace, Gastro e Rumo; `shared check` passou com zero drift/diagnostics. O teste focal/ESLint/TSC já aprovado antes da promoção cobre o mesmo comportamento, mas não foi repetido após o movimento para a fonte canônica: não há `npx`/dependências instaladas e o registry falhou por DNS durante `pnpm exec`, que foi interrompido. Não foram escritos dados nem operados serviços. `shared audit` não executou nesta sessão por `EPERM`; a CLI também não oferece `shared impact`. Permanecem 52 paths estruturalmente divergentes classificados, linhagem dirty/drift histórico, OLX sem OAuth/2FA real e preflight geral `NOT_VERIFIED`. Ver `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### Revalidação/correções posteriores — 2026-12-17 13:20 UTC

Correção: o runner local existe em `node_modules/.pnpm`; invocação direta funcionou sem rede. A matriz encontrou TS2367 em Rumo, corrigido na fonte Core; `@orbit/core-source` passou para **1.19.29**, sincronizado nos quatro hosts e `shared check` voltou a passar. O scaffold foi alinhado para 1.19.29. Testes Alexa **76/76**, Gastro AI policy **5/5**, suites focais Rumo Goal 006/007 **45/45**, typecheck API **4/4**. `shared audit` passou (504 projetados, 0 idênticos pendentes, 43 alvos divergentes). Preflight global: `NOT_VERIFIED`, PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0, 52 diferenças, 783 entradas Git. Embora o preflight Forge continue não verificado, a etapa Forge do gate oficial passou; `core verify --run --no-receipt` passou (host/scaffold 9/9, Core 441 tests, 437 pass/0 falhas, lint/build Gastro). Health 4/4 HTTP 200. Os ledgers read-only estão alinhados: Forge 149, Workspace 157, Gastro 155, Rumo 162; migrations Rumo 263/264 aplicadas com checksums iguais. Rumo mantém zero consentimentos nutricionais, zero configurações/conexões Pluggy e processo sem chave USDA/credenciais Pluggy. Nenhum dado pessoal foi lido/escrito, nem houve login ou chamada externa. Detalhes e limitações em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`, `GOAL_006_REPORT.md` e `GOAL_007_REPORT.md`.

## GOAL - 001 arquitetural — checkpoint 2026-12-17

- **Status:** em execução, parcial. Baseline `main` / `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, com 696 entradas já alteradas no início desta frente. Sem descarte de dados ou mudanças preexistentes.
- Implementados: Architecture Registry com 102 nós e 25 fluxos gerados, mapa navegável no Workspace, consulta de telemetria de execução no Forge e proxy autenticado, dependência Cards → Record Cards com Core 1.19.30, seleção de modelo do assistente Rumo pelo catálogo ativo e auditoria/snapshot lexical de fontes.
- Evidências: `shared check` limpo, compatibilidade de plugins em quatro runtimes, TypeScript Forge/Workspace e lint focal web aprovados; Record Cards 4/4, Rumo Assistant 11/11, conhecimento 15/15. A consulta real ao banco DEV do Forge retornou 0 eventos na janela e não prova tráfego integrado.
- Gate Forge → Core: manifesto do scaffold foi corrigido após o bump. Uma execução seguinte encontrou 13 falhas de temporários Git sem `TMPDIR` dedicado; repetição com `TMPDIR=/var/tmp/tsx-1000` passou (scaffold 9/9, Core 437/441 aprovados, 4 ignorados, lint/build Gastro aprovados). Executado com `--no-receipt`.
- Pendências centrais: PSR/PCE/DSR, ARP/TBM, KR/OKE operacional integral, correlação e retenção de telemetria, fluxo integrado de 22 passos, auditoria de 52 diferenças entre runtimes, integração e validação operacional dos quatro produtos. A classificação detalhada e os critérios de encerramento estão em `GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md`.
- Validação operacional posterior: quatro APIs `/health` HTTP 200; Workspace `/architecture-observability` sem autenticação HTTP 401; Forge e rota compartilhada antiga HTTP 404. Proxy autenticado e tráfego por Card ainda não demonstrados.
- Snapshot de fontes `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json`: 1.760 referências atuais, 0 alteradas/indisponíveis, aprovação `not-reviewed`; índice final reutilizou 3.885 fontes e atualizou 15.

### GOAL - 001 — filtro contextual de Card e estágios de execução

O Forge agora lê metadados de quatro registros persistidos, incluindo `card_run_logs` sem expor mensagens, e aceita filtros opcionais por UUID de Card e execução no gateway assinado. A interface `/architecture` mostra a trajetória cronológica da amostra e preserva estados vazios/indisponíveis. A primeira consulta SQL detectou incompatibilidade UUID/texto no `UNION`, corrigida; a repetição read-only no PostgreSQL DEV retornou `available` com 0 eventos sem filtro, por Card e por execução. TypeScript Forge API/Workspace API/Web, ESLint focal e `git diff --check` passaram. O proxy autenticado e um Card com tráfego real seguem sem validação. Os 102 nós do registro têm caminhos de evidência existentes para os estados não planejados; os 25 fluxos estão projetados e sincronizados.

O snapshot final de conhecimento contém 3.904 referências atuais de todos os escopos, zero divergências e aprovação `not-reviewed`. Quatro arquivos novos sem rastreamento Git foram incluídos explicitamente; o indexador ignorou 261 caminhos por política. Reindexações futuras precisam repetir esses `--include` até o rastreamento Git. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem commit/PR deste Goal. A working tree reúne alterações anteriores e atuais; nenhum descarte foi realizado.

Acrescentado `preflight --summary` como recibo compacto de estado estático conhecido; nove testes isolados passaram. No repositório real retornou `NOT_VERIFIED` (PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0) e 53 fontes runtime-owned divergentes, uma a mais que no checkpoint anterior após novas fontes de observabilidade. PSR foi marcado parcial no Architecture Registry; PCE/DSR e estado operacional não foram inferidos do resumo.

### GOAL - 001 — grafo navegável de observabilidade

As 25 vistas do Architecture Registry agora são representadas no Workspace por nós únicos e arestas selecionáveis, com detalhes de entradas/saídas, expansão/recolhimento por ramo e zoom. A volta `validação → recuperação → execução` do fluxo anexo de agentes foi preservada e sinalizada como ciclo de layout aproximado. A UI não atribui tráfego a uma aresta sem evidência direta. Três testes de layout, TypeScript Web e ESLint focal passaram. Permanecem sem validação a navegação visual pelo usuário e uma execução autenticada com eventos reais.

O snapshot global atualizado cobre 3.906 fontes atuais, sem alterações ou indisponibilidade; duas fontes novas de layout foram adicionadas com `--include`.

Correção de cronologia: `card_run_logs` representa evento `observed` no seu timestamp, e o resumo de `card_runs` usa o timestamp do estado corrente disponível. O painel invalida visualmente snapshot de filtro anterior e limpa telemetria em falha de consulta. SQL somente leitura no Forge retornou `available` com zero eventos; TypeScript Forge/Web, lint focal e layout 3/3 passaram. Sem tráfego real, não se declara ordenação temporal ponta a ponta validada.

### GOAL - 001 — fontes adicionais de telemetria

Ampliada a consulta Forge de quatro para sete tabelas persistidas, incluindo `card_ai_runs`, `delivery_runs` e `delivery_step_runs`. A trajetória mostra modelo/esforço quando presentes e tentativa/código de saída nas etapas de entrega; nenhuma coluna de conteúdo sensível é selecionada. A vista de observabilidade agora inclui os nós de Prompt Engine, Delivery, Bridge e Context Compiler; Architecture Registry 104 nós/25 vistas. O quadro agregado do Workspace calcula eventos, falhas e duração média apenas da amostra limitada a 100 eventos. SQL read-only disponível, porém zero eventos atuais; TypeScript Forge/Web, lint focal e testes de grafo/métricas 4/4 passaram. Integração autenticada e observação com tráfego real seguem pendentes.

### GOAL - 001 — filtros adicionais e reconciliação da projeção

O Workspace passou a aplicar filtros de componente, agente, modelo e período no Forge, com validação em ambas as APIs e eco dos parâmetros na resposta. A projeção do Architecture Registry foi regenerada após a inclusão das conexões `bridge`/`cc` com telemetria; `--check-projection` passou nos 25 fluxos. A consulta SQL read-only retornou `available` em três combinações de filtros, sempre sem eventos atuais. TypeScript Forge API/Workspace API/Web, ESLint focal e testes de grafo/métricas 4/4 passaram. Sem eventos reais, seleção efetiva e jornada autenticada seguem pendentes; retenção, correlação de produto/quadro e o ciclo completo do Goal continuam parciais. O snapshot global de hashes em `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` é a referência de contagem vigente; as contagens anteriores acima são históricas.

### GOAL - 001 — recibo PSR parcial

`preflight --state` e `GOAL_001_PROJECT_STATE.json` registram estado conhecido das fontes para os quatro runtimes: 238 plugins com hashes SHA-256 de origem e 1.990 projeções, todas sincronizadas. O formato compacto preserva digest por runtime e lista somente projeções divergentes; inclui configuração declarada e marca saúde/banco/plugins ativos como não inspecionados. Resultado real `NOT_VERIFIED`, 53 diferenças runtime-owned; saída 1 preservada. Testes do preflight 10/10 passaram. Não há comparação de estado desejado, avaliação semântica de Cards nem reconciliação automática: PSR parcial, PCE/DSR pendentes.

### GOAL - 001 — impacto estático entre plugins

O PSR marca fontes alteradas pela working tree e calcula dependentes transitivos apenas a partir das dependências explícitas de plugins. Captura atual Forge 9+1, Workspace 11+0, Gastro 10+1 e Rumo 18+2 (alterados + dependentes adicionais). O PCE fica parcial para esse recorte; Cards e DSR permanecem pendentes. Testes do preflight 11/11, registro/diagramas 25/25 sincronizados. Nenhum estado operacional foi inferido.

### Continuação GOAL - 001 — análise de dependências de Cards

O pacote canônico Cards 1.1.0 ganhou `card-dependency-graph.ts` e foi projetado para Forge, Workspace, Gastro e Rumo. O analisador puro cobre quatro tipos de vínculo, diagnóstico de referência ausente/desatualizada, duplicata, autodependência e ciclo bloqueante, e propagação transitiva com fontes causais. Testes focais 4/4 e TypeScript das quatro APIs passaram; `shared check` passou sem drift. O Architecture Registry agora aponta a implementação parcial do PCE nessa fonte; 25 fluxos/JSON sincronizados. Sem persistência/API/consumidor, autoridade contextual, precedência ou versionamento seletivo, a validação é apenas do módulo isolado. O registro `card_contexts` e os dados clínicos Gastro não foram alterados. Um gate inicial passou todas as etapas mas retornou `core-input-changed` porque a projeção do Architecture Registry mudou durante sua execução; a repetição em estado fixo está em andamento e seu resultado deve ser acrescentado antes de qualquer declaração de aprovação.

Correção e validação final desta etapa: a segunda tentativa do gate revelou escrita contínua de `apps/web/.next-dev/dev/trace` no hash de aprovação. `tools/orbit/core-scaffold.mjs` passou a excluir `.next-*` como saída transitória, preservando fontes/configurações. Teste do scaffold 9/9 e gate oficial Forge → Core **aprovado** na terceira tentativa, sem receipt persistido: reconciliação de plugins e projeções Forge, contrato do host, Core 437 aprovações/4 skips/0 falhas, lint e build Gastro. As duas tentativas anteriores continuam registradas como inválidas por mudança de entrada, apesar das etapas individuais aprovadas. PSR read-only renovado em `GOAL_001_PROJECT_STATE.json`: 238 plugins, 1.994 projeções sem divergência (497 Forge, 502 Workspace, 491 Gastro, 504 Rumo), working tree com 819 entradas na captura, status `NOT_VERIFIED`. Índice de conhecimento: 3.910 fontes, 0 alteradas/indisponíveis, 11 atualizadas; snapshot `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` com aprovação `not-reviewed`. Não houve migration, alteração de dados, autenticação externa ou validação funcional de Cards.

### Continuação GOAL - 001 — Cards 1.2.4 com API e migration

A migration 314 e o serviço `cards-dependencies.ts` foram projetados do pacote Cards 1.2.4 para os quatro runtimes; o plugin Cards passou a 1.1.0 e os quatro `main.ts` registram serviço/controlador. As rotas autenticadas leem/substituem links tipados e consultam impacto transitivo e anomalias. A escrita protege revisões e ciclos, preserva links existentes inacessíveis e não altera revisão quando não há mudança. O impacto percorre somente o subgrafo que o ator pode ler, inclusive elos intermediários. PostgreSQL DEV com tabelas temporárias confirmou migration idempotente/restrições e fluxo real de edição, no-op, revisão obsoleta e impacto antes desse filtro, sem dados persistidos nesses testes. Os bancos Forge e Workspace tinham somente a 314 pendente; ela foi aplicada e verificada em ambos. Rumo/Gastro 5435/5436 não responderam, permanecendo com migration somente projetada. Sem autenticação, Forge e Workspace retornaram 401 na nova rota. Testes focais grafo 4/4 e serviço 5/5; TypeScript das quatro APIs e `shared check` aprovados. Architecture Registry 105 nós/25 vistas, `card_dependencies` parcial. Gate oficial em execução durante este registro; não declarar a execução integral concluída sem seu resultado. A UI, CVM/DSR, OAM de PCE, Rumo/Gastro operacionais e a jornada de 22 etapas ainda carecem de integração/validação.

Resultado de fechamento deste incremento: gate oficial Forge → Core **aprovado** após Cards source 1.2.3/plugin 1.1.0 e Architecture Registry 105 nós, sem receipt persistido: compatibilidade/projeções Forge, scaffold 9/9, Core 437 aprovações/4 skips, lint e build API Gastro. O PSR read-only atualizado em `GOAL_001_PROJECT_STATE.json` marca 238 plugins e **2.002 projeções sem drift** (Forge 499, Workspace 504, Gastro 493, Rumo 506), branch `main`, HEAD `71ba64f`, working tree 830 entradas no instante da captura, 53 diferenças runtime-owned e status `NOT_VERIFIED` por limites estáticos/operacionais. O índice lexical foi refeito com **3.913 fontes atuais**, 0 alteradas/indisponíveis e 15 atualizadas; snapshot `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` com aprovação `not-reviewed`. Este resultado não comprova a API autenticada nos quatro produtos, aplicação da migration Rumo/Gastro, integração de versões CVM ou jornada de 22 etapas.

Leitura final sem inspeção visual: `/health` respondeu HTTP 200 em Forge e Workspace após a migration e o reload automático. `git diff --check` e `generate-diagrams.mjs --check-projection` passaram; a projeção contém 25 vistas. Rumo e Gastro não foram iniciados nesta etapa.

Correção de privacidade e recibos finais desta iteração: Cards source **1.2.4** limita o impacto ao subgrafo legível pelo ator, sem atravessar um Card intermediário oculto; retorna anomalias relevantes com contagem e truncamento em 100 itens. Testes do serviço **5/5** e do grafo **4/4**, TypeScript das quatro APIs, `shared check`, projeção 25/25 e gate Forge → Core passaram novamente (Core 437 aprovados/4 skips; scaffold 9/9; lint/build Gastro). `GOAL_001_PROJECT_STATE.json` foi atualizado: 238 plugins, 2.002 projeções sem drift, 53 diferenças runtime-owned, `NOT_VERIFIED`, working tree 830 entradas na captura. Índice de conhecimento final: 3.913 fontes atuais, 0 alteradas/indisponíveis, 8 atualizadas; snapshot `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` com aprovação `not-reviewed`. A migration 314 segue aplicada somente a Forge/Workspace; Rumo/Gastro permanecem sem banco disponível nesta sessão. A alteração posterior à captura PSR nos documentos não muda os hashes de código nela registrados.


### Continuação GOAL - 001 — Cards 1.2.5, histórico e bancos dos produtos

@orbit/cards-source 1.2.5 adicionou a migration 315 e histórico transacional imutável dos vínculos, com rota GET /cards/:id/dependencies/history. O histórico expõe apenas destinos ainda legíveis pelo ator e contabiliza os omitidos. A implementação canônica, SQL e locks foram projetados para Forge, Workspace, Rumo e Gastro. A investigação dos processos ativos corrigiu a antiga suposição de que Rumo/Gastro dependiam das portas 5435/5436: os quatro bancos efetivos estão no PostgreSQL local 5433. Migrations 314/315 aplicadas e presentes no ledger dos quatro bancos, sem alteração de registros preexistentes. Quatro APIs: health 200 e rota nova sem autenticação 401. Testes focais 7/7 serviço + 4/4 grafo; TypeScript das quatro APIs, shared check, 25/25 diagramas e gate Forge → Core aprovados, sem receipt persistido. PSR recapturado: branch main, HEAD 71ba64f, 238 plugins, 2.006 projeções sem drift, 53 diferenças runtime-owned, 835 entradas na working tree no instante, NOT_VERIFIED. Teste autenticado, CVM/execução, UI, OAM PCE/DSR e jornada integral permanecem pendentes; o Goal não está concluído.


Índice de conhecimento refeito após o histórico: 3.918 fontes atuais, 0 alteradas e 0 indisponíveis; 13 atualizadas no índice. GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json renovado com autoridade source-evidence-only e aprovação not-reviewed. O PSR continua estático e a working tree pode mudar após a captura.



### Continuação GOAL - 001 — OAM para revisões Cards

Forge architectureSnapshot passou a consultar card_dependency_history como oitava fonte, emitindo apenas metadados de revisão; conteúdo, ator e vínculos não são selecionados. Filtro card_dependencies foi aceito no gateway e Workspace API/UI, com o nó ligado à vista de observabilidade. Teste SQL real no banco Forge inseriu evento em transação revertida: status available e evento correspondente selecionado. TypeScript Forge API, Workspace API/Web; ESLint focal; testes do grafo 3/3 e métricas 1/1; projeção do Architecture Registry 25/25; e gate oficial Forge → Core passaram sem receipt. O evento de teste não comprova tráfego de usuário; associação a execução/projeto e métricas por aresta seguem pendentes. PSR renovado: 238 plugins, 2.006 projeções sem drift, 53 diferenças runtime-owned, NOT_VERIFIED.



### Continuação GOAL - 001 — associação de dependências à execução

Core source 1.19.33 recebeu contrato opcional para contribuidores de snapshot de execução, mantendo Core desacoplado de Cards. Cards source 1.2.7 fornece captura atômica de revisão/quantidade/hash das dependências no run, sem gravar IDs dos destinos em input. A captura valida o histórico e recusa referências relevantes desatualizadas; a autorização Workspace→Forge e a execução local revalidam o descritor, falhando fechado se o contribuidor registrado desaparecer. A ordem de lock em Cards foi ajustada para evitar inversão com o enfileiramento. Quatro main.ts registram o contribuidor. O manifesto candidato do scaffold foi alinhado à versão do Core após uma primeira tentativa de gate bloqueada por versão; a repetição passou. Testes: Cards 10/10, execução Core 13 pass/1 skip, PostgreSQL Forge captura+verificação sem persistência, TypeScript das quatro APIs, shared check e gate oficial (Core 438 pass/4 skips). PSR recapturado: branch main/HEAD 71ba64f, 238 plugins, 2.006 projeções alinhadas, 53 diferenças runtime-owned, working tree 850 entradas, NOT_VERIFIED. Ainda faltam run real autenticado, sucessão/versionamento seletivo e PCE/DSR completos.

### Continuação GOAL - 001 — UI de dependências

UI source 1.4.141 passou a mostrar e editar relações tipadas na aba Desenvolvimento dos Cards comuns dos quatro produtos. O painel usa a lista de quadros legíveis, mantém rascunho em conflito 409, permite reconciliar revisão capturada e consulta impacto e histórico sem expor vínculos ocultos pela API. `packages/orbit-ui/src/components/card-facets.tsx` foi projetado nos quatro Webs; `packages/orbit-core/scaffold/product-manifest.json` registra a nova versão da UI. TypeScript Web 4/4, `shared check`, `git diff --check`, 25 vistas sincronizadas e gate oficial Forge → Core passaram. A primeira tentativa do gate foi bloqueada somente pela versão 1.4.140 do manifesto candidato; após 1.4.141 passou. PSR estático recapturado: `NOT_VERIFIED`, branch main, HEAD 71ba64f, 850 entradas da working tree no instante da captura. Sem teste autenticado ou visual; GOAL - 001 continua parcial.

### Continuação GOAL - 001 — sucessão CVM e observabilidade

Implementação: Cards source 1.2.10 recebeu `cards-succession.ts` e migration 316 aditiva; os quatro `main.ts` registram serviço e controlador. GET retorna a linhagem com ocultação do outro Card/motivo quando não legível. POST registra sucessora existente com motivo e revisões de ambos os Cards, valida escrita em ambos e ciclo, e mantém o ledger imutável. UI source 1.4.143 permite criar e revisar a relação em Desenvolvimento. O Forge consulta `card_successions` como nona fonte OAM, sem motivo/ator/ID da outra ponta; o Workspace aceita o filtro `card_succession`. Architecture Registry: 106 nós e 25 vistas, documentos de diagramas e JSON da interface regenerados. Manifesto candidato do scaffold alinhado à UI 1.4.143.

Validação: migration e checksum verificados nos bancos `orbit_native_dev`, `orbit_native_prod`, `orbit_gastro_oceanica` e `orbit_rumo` no PostgreSQL local 5433. Gatilho de imutabilidade testado contra UPDATE/DELETE com rollback; consulta OAM com linha temporária retornou evento para predecessora e sucessora, também com rollback. Testes de serviço 6/6; TypeScript API/Web 8/8; lint focal 4/4; quatro rotas GET sem autenticação retornaram 401; `shared check`, `git diff --check` e 25 diagramas aprovados. Gate oficial final: 438 aprovações/4 skips no Core, sem bloqueios. PSR recapturado: main, HEAD 71ba64f, 238 plugins, 2.014 projeções alinhadas, 53 diferenças runtime-owned, working tree 861 entradas no instante, `NOT_VERIFIED`. Sem reinício manual, commit ou PR.

Pendências: escrita autenticada e interação visual sem teste; OAM coleta apenas o banco Forge para esta fonte; vínculo de sucessão não substitui versionamento seletivo nem decisões completas de execução; PCE/DSR e jornada de 22 passos seguem incompletos. O ledger não oferece operação de correção de vínculo já criado: uma correção futura precisará de evento compensatório versionado para preservar auditabilidade.

### Continuação GOAL - 001 — decisões vinculadas ao run

Core source 1.19.35 adicionou recibo `execution_decision` a cada novo run de Card, com revisão do Card/faceta, agente configurado, executor, ação, hash da configuração, manifesto e referências/hash das fontes de contexto. A gravação ocorre na transação de enqueue; execução local e autorização remota conferem novamente o recibo. Migração 317 impede alteração posterior do recibo. O adaptador Codex não fornece o modelo efetivo: estado registrado `unverified_by_codex_adapter`, sem inventar uso. Runs legados continuam sem recibo.

Validação: três testes focados; TypeScript API 4/4; migração/checksum 4/4 bancos locais; teste de gatilho com rollback 4/4; `shared check`, 25 fluxos e `git diff --check` passaram; gate oficial Core 441 aprovações, 4 skips, zero falhas, com scaffold e lint/build Gastro aprovados. Sem execução autenticada real, prova de consumo do modelo, reinício manual, commit ou PR. CVM permanece parcial; PCE/DSR e o fluxo integrado de 22 passos não foram fechados.

Recibos atualizados: `GOAL_001_PROJECT_STATE.json` marca `NOT_VERIFIED`, main/71ba64f, 876 entradas na working tree no instante, 238 plugins, 2.026 projeções sem drift e 53 diferenças runtime-owned. `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` contém 3.944 fontes atuais, zero alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`; o índice reutilizou 3.912 fontes e atualizou 32. Os documentos posteriores à captura podem alterar a contagem Git, sem invalidar hashes de código do recibo.

OAM Forge agora emite a vista `orchestrator/decision_captured` a partir de runs com recibo, sem payload sensível. A consulta real com tabela temporária filtrada por Card e run retornou `decision_captured` e `queued`; rollback confirmou ausência de dado persistido. TypeScript e lint focal Forge passaram. Contagem de eventos inclui as duas vistas do mesmo run; cobertura interproduto e consumo real do modelo continuam pendentes.

### Continuação GOAL - 001 — seleção de modelo no run

Core source 1.19.38 e UI source 1.4.145: a faceta Desenvolvimento consulta o catálogo `/ai/models`, envia revisão técnica obrigatória e modelo explícito ao enfileirar; Core vincula a seleção ao replay, persiste no run/recibo e encaminha `--model` ao Codex CLI ou no despacho Workspace→Forge. O OAM Forge filtra eventos de run pelo modelo selecionado. O replay aceita ausência legada de `selected_model` como NULL e rejeita troca de modelo na mesma chave. O CLI instalado anuncia `--model`; não há prova de uso efetivo pelo provedor. Sem catálogo, o CLI usa o padrão, sem atribuir modelo.

Validação: testes focais de recibo 4/4, repositório remoto 9 aprovados/1 ignorado, política do executor 3/3; TypeScript API/Web 8/8; filtro OAM em tabela temporária e transação revertida; gate Forge → Core aprovado com 443 testes Core aprovados/4 ignorados, scaffold 9/9 e lint/build Gastro. `shared check`, 25 diagramas e `git diff --check` aprovados. Primeira tentativa de gate bloqueada por hash desatualizado do manifesto; segunda detectou comparação `undefined` versus NULL no mock de replay; ambas corrigidas antes do gate aprovado. Sem execução autenticada, teste visual, consumo de modelo comprovado ou commit/PR. GOAL - 001 segue parcial.

Recibos finais desta etapa: `GOAL_001_PROJECT_STATE.json` registra main/71ba64f, 911 entradas Git na captura, 238 plugins, 2.026 projeções sem drift, 53 diferenças runtime-owned e status `NOT_VERIFIED`. Índice lexical refeito: 3.944 fontes atuais, zero alteradas/indisponíveis, 3.875 reutilizadas e 69 atualizadas. `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` foi renovado com autoridade `source-evidence-only` e aprovação `not-reviewed`. As edições documentais posteriores à captura podem alterar a contagem Git.

### Continuação GOAL - 001 — telemetria remota Workspace e ACL Cards

Forge OAM agrega `workspace_codex_runs` e logs persistidos para execuções encaminhadas pelo Workspace, com origem `product=workspace`, filtros por produto/modelo/agente e metadados de correlação. O Core 1.19.39 transporta o agente configurado no snapshot assinado; a UI Workspace e o registro arquitetural mostram a origem. O OAM não lê ainda runs nativos do banco Workspace nem telemetria dos bancos Rumo/Gastro.

Foi encontrada falha real de permissão: a credencial Forge não lia `card_dependency_history`/`card_successions` e o OAM retornava `unavailable`. O script idempotente `tools/orbit/dev-db-cutover/goal001-cards-runtime-acl.sql` concedeu apenas as operações Cards necessárias aos papéis de API nos quatro bancos. Verificação posterior: 4 bancos × 14 afirmações de privilégio aprovadas; histórico/sucessão sem UPDATE/DELETE para a API. As permissões mais amplas já existentes nas tabelas 314 de Forge/Workspace foram preservadas. Consulta SQL temporária com rollback confirmou duas fases remotas sob filtros combinados e zero sob Forge; consulta viva agregada retornou `available`/0 eventos nas duas origens em 24 h. Sem dado sintético persistido.

Validação: teste focal do despacho 9 aprovações/1 ignorado; TypeScript API Forge, Workspace, Gastro e Rumo mais Web Workspace 5/5; lint focal 3/3; `shared check`, 25 fluxos e `git diff --check` aprovados. Gate oficial Core 443 aprovações/4 skips/0 falhas, scaffold 9/9, lint/build Gastro. Não houve reinício, teste autenticado ou inspeção visual. GOAL - 001 continua parcial.

PSR recapturado: main/71ba64f, 912 mudanças Git na captura, 238 plugins, 2.026 projeções alinhadas, 53 diferenças runtime-owned e `NOT_VERIFIED`. Índice lexical: 3.945 fontes atuais, zero alteradas/indisponíveis, 3.912 reutilizadas e 33 atualizadas; snapshot `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` renovado com aprovação `not-reviewed`.

A revisão final conectou o novo nó do mapa aos eventos `orchestrator` marcados `product=workspace`; sem esse mapeamento, o nó mostraria zero mesmo quando a execução remota fosse observada. TypeScript e lint focal Web passaram. PSR foi recapturado com os mesmos totais (912 entradas Git, 2.026 projeções); índice/snapshot lexical final: 3.945 fontes atuais, zero divergências, 3.944 reutilizadas e 1 atualizada. Não houve nova consulta funcional de navegador.

### Continuação GOAL - 001 — OAM federado com fonte nativa Workspace

Implementado adaptador SQL somente leitura para runs/logs/IA nativos do Workspace, gateway assinado com `monitoring.read`, fusão limitada de metadados no Forge, deduplicação dos despachos remotos e estado parcial explícito na UI. Core source 1.19.40 contém apenas cliente genérico do gateway e foi projetado aos quatro produtos; registro de arquitetura e JSON Workspace sincronizados em 25 vistas.

Validação: PostgreSQL temporário com rollback (2 eventos nativos, remoto excluído); leitura assinada do Workspace; identidade inexistente rejeitada com 401; cadeia Workspace→Forge→Workspace com `available` nas duas fontes e amostra vazia em 24 h; fusão 2/2 testes; TypeScript Forge/Workspace/Gastro/Rumo APIs e Workspace Web; lint focal; `shared check`, projeção 25/25 e `git diff --check` aprovados. Rumo/Gastro ainda não alimentam OAM, não há run real de usuário na janela ou prova de UI visual. GOAL - 001 segue parcial.

Gate oficial Forge → Core passou após alinhamento do manifesto candidato a 1.19.40: scaffold 9/9, Core 443 aprovados/4 ignorados/0 falhas, reconciliação de plugins/projeções, contrato host e lint/build Gastro. A primeira tentativa foi bloqueada somente por versão antiga do manifesto; a execução com Git liberado passou. PSR atualizado: main/71ba64f, 919 mudanças Git na captura, 238 plugins, `NOT_VERIFIED`. Índice lexical: 3.945 fontes atuais, 3.927 reutilizadas e 18 atualizadas; auditoria 0 alteradas/indisponíveis; snapshot em todos os runtimes com autoridade `source-evidence-only` e aprovação `not-reviewed`.

Correção focal posterior: a deduplicação do Workspace preserva execuções remotas cujo despacho falhou antes de existir registro no Forge (`forge_remote.state=dispatch_failed`). Probe SQL revertido: quatro eventos esperados, espelho excluído; TypeScript e lint API Workspace aprovados. Índice/snapshot recapturados: 3.947 fontes atuais, 2 novas explicitamente incluídas, zero alteradas/indisponíveis, `not-reviewed`. PSR final: `NOT_VERIFIED`, 919 entradas Git, 238 plugins, main/71ba64f.

### Continuação GOAL - 001 — fontes federadas Rumo e Gastro

Implementado `@orbit/observability-source` 1.0.0 com adaptador de metadados e contrato assinado opcional. Rumo/Gastro montam leitor privado com conta ativa, `monitoring.read` e nonce persistido; Forge agrega as duas fontes e retorna estado por produto. Workspace oferece filtros e nós Rumo/Gastro no mapa; 25 vistas regeneradas. Core 1.19.42 expõe transporte genérico e migration 318, sem depender da telemetria especializada. Segredos independentes foram configurados localmente em arquivos protegidos; nenhuma credencial consta dos relatórios.

Validação: gateway 3/3, fusão 4/4, TypeScript 5 alvos, lint focal, SQL sintético 3 eventos por produto com rollback, SQL real read-only 0 eventos em 24 h, migration 318 com checksum e privilégio nos quatro bancos, `shared check`, 25 vistas e gate Forge → Core (scaffold 9/9, Core 443 aprovados/4 ignorados, lint/build Gastro) passaram. Tentativa assinada no serviço vivo de Rumo/Gastro retornou 403: os processos existentes ainda não carregaram as variáveis novas. Sem reinício manual, não declarar o tráfego federado vivo validado. GOAL - 001 permanece parcial.

Recibos atualizados: PSR `NOT_VERIFIED`, main/71ba64f, 946 alterações Git na captura, 238 plugins e cinco pacotes compartilhados; índice/snapshot lexical 3.957 fontes atuais, 0 alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`. Parser do contrato: 5 casos aprovados, incluindo quatro recusas. Sem commit ou PR.

### Continuação GOAL - 001 — métricas reais por janela no OAM

O Forge, o Workspace e o adaptador opcional `@orbit/observability-source` 1.0.2 passaram a agregar, na mesma consulta SQL dos eventos, contagens persistidas por produto, componente e hora/dia na janela filtrada. A resposta mantém a amostra recente limitada a 100 eventos para trajetória; as métricas incluem volume de eventos, estados de falha, duração média conhecida e série temporal, sem transportar prompts ou payloads. Forge valida métricas das fontes assinadas e informa indisponibilidade de métricas por fonte. O painel Workspace exibe tabela e histórico com rótulos que distinguem eventos de operações distintas e cobertura parcial.

Validação focal: projeção compartilhada sem drift; TypeScript das quatro APIs e Web Workspace 5/5; lint dos arquivos alterados 4/4; fusão Forge 5/5 e agregação Web 2/2; SQL de Rumo/Gastro com tabelas temporárias e rollback 3 eventos/3 métricas por produto, exclusão de duração negativa da média e caso de volume com **152 eventos agregados contra 100 na amostra** em ambos; SQL real somente leitura Forge/Workspace em 1 h e 720 h, incluindo 12 eventos Workspace em 720 h; `git diff --check` passou. PSR recapturado com `NOT_VERIFIED`, main/71ba64f, 946 entradas Git na captura e pacote de observabilidade 1.0.1. Índice lexical recapturado: 3.957 fontes, 3.946 reutilizadas, 11 atualizadas na recaptura final; snapshot com zero fontes alteradas/indisponíveis, `source-evidence-only` e `not-reviewed`. A execução viva federada ainda depende de carregar as variáveis novas nos processos Rumo/Gastro e de verificar a nova versão do código em serviço. Não houve reinício nem persistência de dados sintéticos. GOAL - 001 continua parcial.

### Continuação GOAL - 001 — integração viva federada

O diagnóstico da resposta 403 encontrou unidades `native-rumo-api.service` e `native-gastro-oceanica-api.service` com `EnvironmentFile` correto, porém watchers iniciados em 16/12/2026, antes da adição das variáveis de observabilidade em 17/12. Os processos filhos herdavam o ambiente inicial dos watchers. As quatro bases tinham zero execuções `card_runs` e `card_ai_runs` ativas. As duas unidades foram reiniciadas, concluíram o build e voltaram a escutar em 4012/4011. Consultas assinadas Forge→Rumo/Gastro retornaram 200 e schema esperado; a cadeia assinada Workspace→Forge→quatro fontes retornou `available` para eventos e métricas. Um login local autorizado seguido de GET autenticado `/architecture-observability?hours=24` retornou 200/4 fontes disponíveis; em 720 h retornou 12 eventos recentes e 12 eventos agregados em um bucket, todos da origem Workspace. Não foram exibidos tokens ou credenciais; nenhuma execução sintética foi persistida.

O 403 descrito nos checkpoints anteriores é histórico e está resolvido para a configuração atual. Esta prova cobre disponibilidade e agregação reais do endpoint; não comprova renderização visual, eventos ainda não ocorridos em Rumo/Gastro ou os demais critérios integrais do GOAL - 001. PSR continua `NOT_VERIFIED` por escopo mais amplo.

### Continuação GOAL - 001 — verificador permanente do OAM

`node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 720` passou a verificar de forma determinística a cadeia assinada Workspace→Forge→quatro fontes. O comando usa o e-mail de bootstrap somente para autorização `monitoring.read`, não precisa de senha, não imprime ator, segredo, payload ou eventos, e devolve estados por fonte, amostra e total de eventos na janela. Também aceita `--actor-email <email>` para ator autorizado. Testes locais 2/2 cobrem assinatura HMAC/origem e resumo sem campos sensíveis; a execução viva retornou `ok:true`, quatro fontes e métricas disponíveis, 12 eventos recentes e 12 agregados em 720 h. Isso substitui a repetição de scripts temporários para o monitoramento de contrato; não valida a interface renderizada. O rótulo dos nós do mapa foi ajustado para “Eventos recentes”, coerente com a amostra.

### Continuação GOAL - 001 — proteção da conciliação de watchers

A auditoria Rumo←Forge identificou `apps/api/dev-watch.mjs` como atualização automaticamente elegível, apesar de a alteração de Forge consultar `workspace_codex_runs`, tabela ausente nos produtos Rumo/Gastro. O reconciliador agora trata esse watcher como caminho gerido pelo produto. Além disso, uma allowlist explícita inválida é rejeitada mesmo quando não há atualizações elegíveis; antes retornava sucesso com zero escritas. Nenhum watcher ou banco de produto foi alterado. A nova auditoria Rumo←Forge mostra 10 caminhos geridos pelo produto, zero `safeUpdates` e 23 divergências intencionais com drift; o restante exige adjudicação própria. Testes de conciliação 9/9, testes do verificador OAM 2/2 e `git diff --check` passaram. A classificação evita uma propagação incompatível, mas não conclui a conciliação integral de produtos.

O verificador OAM também restringe os estados de origem à enumeração esperada (`available`/`unavailable`); valores inesperados viram `missing` no resumo, sem eco de conteúdo remoto. O teste focal 2/2 e a consulta viva 4/4 passaram novamente após essa proteção.

Recibos após o ajuste: PSR `NOT_VERIFIED`, main/71ba64f, 950 entradas Git na captura e quatro runtimes; índice/snapshot de 3.959 fontes atuais, zero alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`. A captura é estática; não promove o projeto a estado validado.

Auditoria adicional Gastro←Forge: zero `safeUpdates`, 10 caminhos geridos pelo produto, 27 divergências intencionais com drift, 4 conflitos e 23 migrations para revisão. Essa saída é somente leitura; nenhum dado/regra do Gastro foi alterado.

### Continuação GOAL - 001 — telemetria de operações OLX do Rumo

O OAM passou a ler transições persistidas em `rumo_sale_operation_events` por meio de um adaptador local Rumo (`rumo-marketplace-observability.ts`). O componente `marketplace` expõe apenas ID do evento/operação, tipo da operação, estado, instante e vínculo opcional Card/projeto; não transporta anúncio, imagem, mensagem, sessão, credencial ou código externo. O projeto efetivo vem do Card ou do quadro. A amostra recente continua limitada a 100 eventos, enquanto os agregados abrangem a janela consultada e contam `failed`, `intervention` e `inconclusive` como falhas operacionais. O Core e o adaptador genérico permanecem desacoplados de OLX.

O filtro foi conciliado nas validações do Workspace, Forge e contrato opcional `@orbit/observability-source` 1.0.3; o mapa relaciona `marketplace` ao nó OLX. O primeiro probe SQL encontrou referência incorreta a `cards.project_id`; após usar `COALESCE(card.ai_project_id, board.ai_default_project_id)`, a leitura real passou. Em transação com tabelas temporárias e rollback, 2 eventos foram lidos, 2 agregados, 1 falha, vínculo Card/projeto correto e nenhum campo privado. Teste focal Rumo e teste de fusão Forge passaram; TypeScript de Rumo, Forge, Workspace API/Web, lint focal e `shared check` passaram. Os watchers carregaram o novo código: gateway assinado Forge→Rumo HTTP 200 e rota autenticada Workspace→Forge→Rumo HTTP 200 com fonte/métricas disponíveis. A janela real tinha zero eventos OLX, portanto não há prova de operação externa OLX ou renderização visual. GOAL - 001 permanece parcial.

Recibos deste incremento: `GOAL_001_PROJECT_STATE.json` permanece `NOT_VERIFIED` em main/71ba64f, quatro runtimes e 952 entradas Git na captura. O índice/snapshot de conhecimento contém 3.961 fontes atuais, incluindo explicitamente o novo adaptador e teste Rumo, zero alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`. A consulta de regressão do OAM manteve 4/4 origens/métricas disponíveis e 12 eventos Workspace em 720 h.

### Continuação GOAL - 001 — histórico de estados do chat OLX no OAM

A migration Rumo `319_rumo_olx_message_telemetry.sql` criou `rumo_olx_message_events` e dois gatilhos transacionais para INSERT de mensagem e UPDATE com mudança real de status. O ledger persiste somente ID da mensagem, direção, estado e instante; não replica corpo, contraparte, ID externo, sessão ou token. Eventos seguem a exclusão da mensagem por FK com cascade, preservando a política de remoção do dado de origem; não é retenção independente. Um índice temporal também foi acrescentado ao ledger de operações OLX. A migration foi a única pendente do Rumo, aplicada em transação com advisory lock e checksum, após confirmar zero operações OLX ativas; o ledger agora mostra 168 migrations aplicadas e nenhuma pendente.

O adaptador local Rumo une transições de operações e chat; mensagens têm `run_id=null` porque uma conversa não é execução, e associam Card/projeto apenas quando existe link de anúncio. O mapa atribui fases `olx_chat_*` ao nó Chat Service e as demais ao nó Operation Ledger. Prova isolada da migration em schema revertido: `draft`→`queued` produziu duas linhas, atualização idêntica nenhuma; colunas restritas a cinco metadados. Prova SQL em tabelas temporárias revertidas: três eventos (duas operações e uma transição de chat), três agregados, duas falhas, vínculo Card/projeto e nenhum corpo/ID externo. Leitura real, gateway assinado e rota autenticada responderam HTTP 200, mas sem eventos OLX reais na janela. TypeScript Rumo/Web e lint focal passaram. Não se afirma publicação/chat externo nem renderização visual.

Recibos após a migration: PSR `NOT_VERIFIED` em main/71ba64f, 953 entradas Git na captura; índice/snapshot 3.962 fontes atuais, zero alteradas/indisponíveis, `source-evidence-only`, aprovação `not-reviewed`. Essas evidências não encerram PSR/PCE/DSR nem o fluxo integrado de 22 etapas.

### Continuação GOAL - 001 — comparação declarativa de estado desejado

`tools/orbit/desired-state.mjs` introduz uma fatia somente leitura do DSR. `node tools/orbit/cli.mjs dsr inspect` deriva a intenção exclusivamente das versões e portas em `orbit.workspace.json` e compara com o recibo PSR atual; `--spec <caminho relativo.json>` permite uma especificação explícita com autoridade `proposal` ou `approved`, versões e contratos de plugins, dependências e capacidades. O resultado separa `state` de `liveState`, traz cada discrepância com evidência de origem e somente ações de revisão (`executionAllowed:false`). Contratos ausentes no PSR e projeções alteradas independentemente exigem inspeção; nenhuma mudança é executada automaticamente. A designação `approved` é declarada pelo arquivo de entrada, não é verificada pelo DSR.

Validação: cinco testes focais aprovaram alinhamento, divergências, incertezas, rejeição de especificações inválidas e ordenação das revisões de plugins por dependência, com ciclo explícito. O CLI com acesso Git respondeu `DECLARATION_SELF_CHECK` para os campos declarados no workspace, zero discrepâncias, `liveState:NOT_VERIFIED`, main/71ba64f e 955 entradas Git na captura. A declaração padrão e o PSR partem do mesmo arquivo, portanto esse estado não é comparação independente do objetivo. Isso não demonstra que portas, plugins ou serviços estão ativos. O Architecture Registry/25 diagramas foram atualizados para DSR **parcial**. A primeira execução do teste pelo runner `node --test` falhou por restrição de subprocesso do ambiente; execução direta do arquivo passou 5/5. Uma tentativa com `--test-isolation=none` falhou porque Node 22 não reconhece a opção; nenhum desses dois comandos invalidou os cinco resultados diretos. O DSR ainda não lê demandas aprovadas dos Cards, não compara regras/funcionalidades observadas, não constrói ações de migração nem executa o ciclo de convergência. GOAL - 001 continua parcial.

Recibos finais desta fatia: `GOAL_001_PROJECT_STATE.json` registra `NOT_VERIFIED`, main/71ba64f e 955 entradas Git na captura; índice e `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` registram 3.964 fontes atuais, zero alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`. O CLI DSR também preserva `psrStatus:NOT_VERIFIED`; `DECLARATION_SELF_CHECK` não é certificado de prontidão.

### Continuação GOAL - 001 — telemetria federada das dependências e sucessões

As fontes nativas Workspace, Rumo e Gastro agora leem `card_dependency_history` e `card_successions`, como o coletor Forge já fazia. A emissão usa apenas ID técnico, Card, revisão, fase, estado e instante, sem texto da demanda, motivo da sucessão, autor ou dados clínicos. Cada sucessão gera duas observações para que o filtro por predecessor ou sucessor a encontre; não representa duas sucessões distintas. O contrato e os filtros `card_dependencies`/`card_succession` já existiam no gateway e na UI. `@orbit/observability-source` foi lançado localmente em 1.0.4 e projetado em Rumo/Gastro sem drift. Workspace mantém sua fonte própria. Nenhuma regra de negócio foi alterada.

Validação: TypeScript das APIs Rumo, Gastro e Workspace 3/3, lint focal 3/3 e `shared check` sem atualizações; SQL em tabelas temporárias e rollback nos três bancos retornou, por produto, 3 eventos, 2 agregados e 1 evento ao filtrar pelo Card sucessor. Os artefatos compilados dos três serviços contêm as novas consultas. O verificador vivo Workspace→Forge→quatro fontes retornou `ok:true`, fontes e métricas 4/4 disponíveis, 12 eventos anteriores na janela de 720 h; não havia eventos reais de dependência/sucessão na amostra para demonstrar a trajetória viva. O primeiro probe não executou por formato CJS, o segundo por caminho `.env` incorreto; o probe corrigido passou integralmente. O lint inicial foi invocado no diretório sem configuração e passou ao executar nas três APIs. `git diff --check` passou. GOAL - 001 segue parcial por ausência dos demais componentes e da jornada integral.

Recibos atualizados: PSR `NOT_VERIFIED`, main/71ba64f, quatro runtimes e 955 entradas Git na captura; índice/snapshot com 3.964 fontes atuais, zero alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`.

### Continuação GOAL - 001 — PSR observado e comparação DSR com intenção independente

`preflight --state --observe --actor-bootstrap` incorpora ao PSR o recibo higienizado do verificador OAM. Por runtime informa fonte, disponibilidade de eventos e métricas, janela e horário; `serviceHealth`, `livePluginState` e `databaseState` continuam `not-inspected`, e o PSR geral segue `NOT_VERIFIED`. A observação é opt-in e usa o gateway assinado já existente; o comando estático mantém comportamento anterior. O DSR passou a aceitar exigências explícitas `telemetry.sourceAvailable`/`metricsAvailable` e `--observe`, distinguindo ausência de observação de fonte indisponível. Um alinhamento de verificações específicas retorna `DESIRED_CHECKS_ALIGNED`, sem promover prontidão.

`GOAL_001_OBSERVABILITY_DESIRED_STATE.json` declara a exigência de disponibilidade das fontes e métricas nos quatro runtimes, extraída das seções 41–44 do GOAL - 001. O campo `authority:approved` expressa a origem no Goal do usuário; não é uma verificação automática de governança. A comparação viva em `GOAL_001_OBSERVABILITY_RECONCILIATION.json` encontrou zero discrepâncias, com 4/4 fontes e métricas disponíveis às 23:59:04 UTC, mas `psrStatus:NOT_VERIFIED`, `liveState:OAM_PARTIALLY_OBSERVED` e `promotionReady:false`. `GOAL_001_PROJECT_STATE_OBSERVED.json` registra outra leitura às 23:59:24 UTC, também 4/4, com escopo e limitações separados do PSR estático.

Validação: preflight 12/12 e DSR 6/6 testes aprovados; os testes do preflight precisaram de execução liberada para criar repositórios Git temporários (a primeira tentativa sandbox falhou por `spawnSync git EPERM`). Os comandos vivos retornaram os recibos esperados; o exit code 1 do preflight é intencional pelo status `NOT_VERIFIED`. Não houve mutação de produto ou teste visual. O GOAL - 001 ainda não tem PSR completo, comparação de demandas e regras de negócio, nem ciclo DSR de convergência.

Recibos finais desta etapa: PSR estático atualizado em `GOAL_001_PROJECT_STATE.json` com main/71ba64f, 958 entradas Git na captura e `NOT_VERIFIED`; índice/snapshot de 3.964 fontes atuais, zero alteradas/indisponíveis, `source-evidence-only` e `not-reviewed`. Os recibos observados registram instantes anteriores ao snapshot de fontes; não são uma observação contínua.

### Continuação GOAL - 001 — configuração persistida dos plugins

`preflight --state --plugin-config` passou a consultar, em transação `READ ONLY`, as tabelas `plugin_settings` e `plugin_installations` de cada runtime. O recibo separa essa configuração persistida do estado efetivo do `PluginRegistry`, que continua `not-inspected`; também pode ser combinado com `--observe` para a telemetria OAM. As configurações nativas Forge/Workspace usam os links de configuração do deploy, e Rumo/Gastro usam seus arquivos locais, com destinos de link limitados aos diretórios aprovados. Nenhum segredo é emitido. O teste focal do resumo passou 1/1 e o preflight 12/12.

A leitura viva de 2026-12-18 00:08 UTC encontrou configurações disponíveis nos quatro bancos (Forge 10, Workspace 8, Gastro 9, Rumo 8 registros em `plugin_settings`), além de telemetria disponível nas quatro fontes. Em todos há `collections` desativado sem definição correspondente no catálogo atual: resíduo legado, não plugin ativo. Nenhuma linha foi excluída. O recibo `GOAL_001_PROJECT_STATE_PLUGIN_CONFIG.json` mantém proveniência `database-overrides-only` e status geral `NOT_VERIFIED`. Faltam inspeção autenticada do registro em memória e confronto de capacidades executadas; o GOAL permanece parcial.
Índice/snapshot renovados: 3.966 fontes atuais, zero alteradas ou indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`.

### Continuação GOAL - 001 — catálogo vivo de plugins autenticado

`preflight --state --live-plugins` agora usa as credenciais ROOT de desenvolvimento já configuradas em cada API para ler `/plugins`; email, senha, JWT e resposta bruta não entram no recibo. O resumo contém somente IDs, versões, estado e flags de habilitação do catálogo visível, com proveniência `authenticated-api-catalog`. `--plugin-config` adiciona comparação entre overrides do banco e flags do processo, sem confundir os instantes de leitura ou alegar saúde de providers. MFA ou erro de autenticação deixam o runtime `unavailable`. O login de teste foi autorizado pelo usuário; nenhum serviço foi reiniciado.

Consulta viva: Forge 61 plugins visíveis/43 ativos, Workspace 35/35, Gastro 31/31 e Rumo 37/37. Os 25 overrides visíveis nos quatro runtimes coincidiram com o catálogo em memória; nenhuma versão comum diferiu da fonte estática. `filesystem` apareceu em todos os catálogos vivos fora do inventário estático porque `ExecutionService` o registra a partir de `packages/orbit-core/src/execution/registries.ts`. `collections` permaneceu desativado no banco e ausente da fonte/rota. Overrides de `alexa-orbit`/`meta-whatsapp-assistant` (Forge/Workspace) e `ai`/`vault` (Gastro) têm fonte estática, mas não estavam visíveis na rota: não foram classificados como órfãos. Recibo: `GOAL_001_PROJECT_STATE_LIVE_PLUGINS.json`. Testes focais 3/3 e preflight 12/12; APIs/bancos/OAM 4/4 disponíveis. O PSR geral continua `NOT_VERIFIED` por não provar providers, instalações ocultas e jornada integrada.

### Continuação GOAL - 001 — DSR com estado observado de plugins

`dsr inspect --live-plugins` passou a consultar o PSR autenticado. Uma especificação independente pode exigir `plugins[].enabled` booleano; plugin não observado, oculto e observado em estado divergente geram discrepâncias distintas com proveniência e, quando aplicável, ação apenas de revisão. A comparação não altera instalação nem configuração. Sete testes DSR passaram, incluindo ausência de observação, estado alinhado, divergência e plugin oculto. A proposta delimitada `GOAL_001_PLUGIN_STATE_PROPOSAL.json` exige Cards habilitado nos quatro runtimes como preservação da composição atual; não é aprovação para mutação. O recibo `GOAL_001_PLUGIN_STATE_RECONCILIATION.json` retornou zero discrepâncias, `DESIRED_CHECKS_ALIGNED`, `PLUGIN_CATALOG_PARTIALLY_OBSERVED`, PSR `NOT_VERIFIED` e `promotionReady:false`. Restam a comparação de outras capacidades/regras e o ciclo integral do DSR.
Índice/snapshot final deste checkpoint: 3.966 fontes atuais, zero alteradas/indisponíveis, autoridade `source-evidence-only`, aprovação `not-reviewed`; `git diff --check` passou.

### Continuação GOAL - 001 — consistência transitiva antes da execução

O pacote `@orbit/cards-source` 1.2.12 amplia o snapshot do contribuidor `card_dependencies` para schema 2. Além da revisão/hash dos vínculos diretos, registra contagem e SHA-256 da cadeia transitiva de dependências obrigatórias, contextuais e de execução, incluindo revisões capturadas e atuais. O caminho é percorrido por CTE recursiva com `UNION`, que encerra ciclos contextuais. Ramos informativos ficam fora da cadeia transitiva. A execução recusa referências obsoletas e, ao revalidar schema 2, mudanças no hash da cadeia mesmo se os vínculos diretos continuarem iguais. Snapshots schema 1 seguem legíveis e recebem a verificação de obsolescência atual, embora não possuam o hash transitivo histórico. O contrato existente do executor consome os snapshots nos pontos de captura e revalidação. A consulta não exige migration nem persiste IDs dos nós no snapshot.

`card-dependency-graph.ts` entrega uma referência causal determinística por origem afetada, com predecessor, tipo e distância do menor caminho. O percurso usa índice de fila para evitar deslocamento de arrays. A interface `@orbit/ui-source` 1.4.146 exibe impacto direto/indireto e predecessor na análise do Card. O manifesto Core Scaffold foi alinhado à versão da UI. O Architecture Registry passou a representar o snapshot transitivo entre dependências e orquestrador nas vistas de consistência e execução.

Validação: 15/15 testes focais de grafo e serviço, SQL real em quatro bancos com tabelas temporárias revertidas (cadeia de três vínculos, ciclo contextual terminado, ramo informativo excluído, revisão indireta obsoleta rejeitada e hash revisado), TypeScript e lint focal API/Web 8/8 alvos, projeção dos 25 diagramas e `shared check` aprovado. Artefatos `dist` das quatro APIs contêm o novo código. A sondagem autenticada retornou health 200 nos quatro. Workspace retornou 200 na rota de impacto com zero afetados. Os catálogos de quadros de Forge, Rumo e Gastro não continham quadro elegível para a conta usada; a primeira seleção direta de Card retornou 404 nesses três. Os quatro bancos tinham zero vínculos existentes, portanto não há prova de trajetória real de dependências na interface ou de execução real de Card. A próxima etapa precisa de uma jornada instrumentada e de evidências de execução.

A primeira execução do gate Core encontrou 430 aprovações, 13 falhas e 4 skips na suíte de 447 testes, além de 9/9 no scaffold. As falhas coincidiram com a descoberta Git em diretórios temporários sob `/tmp`, que contém um marcador `.git` residual. A repetição das quatro specs afetadas com `TMPDIR=/var/tmp` passou 22/22. A repetição completa com `TMPDIR=/var/tmp node tools/orbit/cli.mjs core verify --run` passou nos seis comandos: 443 aprovações/4 skips na suíte Core, 9/9 scaffold, lint e build Gastro, recibo de aprovação Core API 1.0.1 renovado. O PSR estático foi recapturado em main/71ba64f, 964 entradas Git, sem divergência de projeções, `NOT_VERIFIED`. O OAM vivo em 720 h respondeu 4/4 fontes e métricas disponíveis, 12 eventos; o índice/snapshot tem 3.966 fontes atuais, zero alteradas/indisponíveis, `source-evidence-only` e `not-reviewed`. GOAL integral permanece parcial.

### Continuação GOAL - 001 — Knowledge Reconciliation versionado

O CLI `knowledge reconcile` passou a converter uma entrega revisada em um registro estruturado e versionado, com chave e escopo de runtime. O conteúdo vem das afirmações `--change` cobertas pela revisão funcional. A publicação exige status `completed`, evidências atuais de requisitos, checks verificados e cobertura dos arquivos nos escopos testados. Uma baseline de fontes permite comparar hashes do código e contratos. O recibo guarda hashes de critérios, requisitos, revisão, checks e referências de contexto, além do HEAD e da indicação de fontes dirty. O histórico utiliza digest por arquivo e predecessor, com publicação idempotente. O índice comum exclui o diretório `Data Doc/Knowledge Records/`; `knowledge query` e `knowledge context` leem a revisão mais recente com fontes declaradas vigentes, filtrando pelo runtime. A autoridade é `delivery-review-receipt`. A vigência por hash é independente de aprovação canônica de uma decisão arquitetural.

Validação real: entrega local `goal001-knowledge-reconciliation`, dois requisitos, dez associações de evidência, suíte `knowledge.test.mjs` 16/16 e check da projeção arquitetural, ambos com fingerprints estáveis. A revisão `Codex integrador` concluiu a entrega e a publicação criou `Data Doc/Knowledge Records/shared/knowledge-reconciliation/378a4c6ea47fa02cf22d80df05bd1db7d9d3fbc5fc89f427f3361d97d99a5e64.json` (revisão 1, quatro fontes alteradas e uma adicionada ao inventário). A baseline anterior foi preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_KR.json`. Repetir a publicação retornou `idempotent:true`, sem gravação. Recuperação real `knowledge context --runtime dev --path 'Data Doc/Knowledge Records' --query 'Knowledge Reconciliation entrega revisada JSON versionado' --fresh --tokens 1000` retornou um registro, 158 tokens estimados, autoridade correta e fonte vigente. Consulta Rumo reconheceu a revisão compartilhada; a suíte comprovou isolamento de registro privado, histórico, obsolescência e rejeição de adulteração. O Architecture Registry marca KR parcial e integra o nó de registros versionados ao OKE; 25 vistas sincronizadas.

A entrega cobre conhecimento de engenharia no CLI, com revisão do agente integrador registrada no manifesto local. O Context Engine dos serviços ainda não consome diretamente esses novos registros. Os quatro arquivos de configuração de API consultados têm flags de Context Compiler e recuperação lexical sem valor explícito. A vinculação a Cards/execuções reais, a interpretação de regras funcionais, decisões canônicas e GraphRAG permanecem pendentes. A documentação e a validação delimitada não concluem o GOAL.
Validação complementar: layout do Architecture Registry 3/3 com `tsx` (a primeira execução pelo Node direto não reconheceu `.ts`). O recibo final de entrega continua `completed` com dois checks vigentes; `knowledge records --all --history` confirma a revisão compartilhada `current`. PSR atualizado em main/71ba64f, 967 entradas Git na captura, projeções sem drift, `NOT_VERIFIED`; índice/snapshot 3.967 fontes atuais, zero alteradas/indisponíveis. `git diff --check` passou.

### Continuação GOAL - 001 — registros KR no Context Engine e Context Bridge

`@orbit/core-source` 1.19.45 inclui o contrato puro `knowledge-record-contract.js` compartilhado entre CLI e API, e `knowledge-record-host.ts`, que resolve chaves explícitas de `knowledge_retrieval.records` dentro da raiz autorizada do projeto. O contrato de hash e predecessor é único. O host limita a seleção ao escopo compartilhado ou runtime local, verifica toda a cadeia de revisões e hashes das referências, rejeita links simbólicos e depende de `filesystem.read`. Novos contextos omitem uma revisão ausente ou obsoleta. Fontes capturadas e reautorizadas pelo Project Registry precisam corresponder à revisão vigente; o mecanismo de revalidação do Bridge recompõe o mesmo corpus. Os candidatos dizem respeito às linhas das afirmações revisadas, preservando a referência de arquivo e digest, sem anexar o registro inteiro ao prompt. O limite de arquivo de contexto é 64 KB, enquanto referências verificadas apenas por hash aceitam até 1 MB. Catálogos anteriores sem chaves mantêm sua identidade de política. O monorepo declara `shared/knowledge-reconciliation` em `.orbit/orbit.yaml`; o Architecture Registry inclui o nó do adaptador e as relações com o Context Engine em 25 vistas.

Validação: testes focais de conhecimento/Bridge 54/54. Gate inicial Core: 445 testes aprovados, 4 skips, 9/9 scaffold; lint Gastro rejeitou `require` no contrato JS. A função de hash foi injetada no módulo puro, as quatro APIs passaram em TypeScript/lint focal e a repetição integral do gate, registrada na entrega `goal001-record-context-host`, passou nos seis comandos com 445 aprovações/4 skips e 9/9 scaffold. Suíte CLI 16/16 e check dos 25 fluxos passaram com fingerprints estáveis. A entrega tem dois requisitos, 17 associações de evidência e três checks vigentes; a falha inicial segue no histórico como superseded. O Core Scaffold foi alinhado a 1.19.45, o recibo de Core API 1.0.1 foi renovado e as quatro projeções estão compiladas.

A revisão 1 ficou obsoleta quando três referências mudaram; o projeto monorepo autorizado no banco real Workspace omitiu o registro antes da republicação. A revisão 2, com 11 fontes, um contexto e três checks verificados, foi publicada em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/1616656882c9fdab840fcfc8b84e95a7bc0c6317dac435c19808b679bb7144d8.json`, encadeada à revisão 1 histórica. A baseline anterior está em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_RECORD_HOST.json`. A sondagem seguinte usou o `ProjectRegistry` Workspace, a conta ROOT autorizada, uma transação PostgreSQL `READ ONLY` e consulta sintética sem Card persistido. Selecionou um candidato da revisão 2 com autoridade `delivery-review-receipt`, compilação `ready`, manifesto íntegro e busca dinâmica do Context Bridge com corpus idêntico e nove reautorizações. A prova ativou as flags somente no processo temporário. Nos quatro processos servidores, a leitura das flags continua `unset`; nenhuma ativação geral ou reinício foi feito. Não havia Card ativo vinculado ao projeto monorepo da conta testada. O OAM vivo continuou com 4/4 fontes e métricas disponíveis, 12 eventos em 720 h. A jornada de Card em serviço com flags homologadas e demais requisitos do GOAL permanecem pendentes.
Recibos finais deste checkpoint: PSR em `main`/`71ba64f`, 1.000 entradas Git na captura, Core 1.19.45, zero divergências de projeção e `NOT_VERIFIED`. Índice/snapshot com 3.982 fontes atuais, zero alteradas/indisponíveis, `source-evidence-only` e `not-reviewed`. A entrega local segue `completed` com três checks vigentes, revisão 1 histórica e revisão 2 vigente. `shared check` e `git diff --check` passaram.


### Continuação GOAL - 001 — cartão determinístico real e conhecimento pós-execução (2026-12-17 22:59 -0300)

- Core 1.19.48 aceita ao lado do Codex a action `filesystem.read` encaminhada pelo Workspace ao Forge, com contrato, fingerprint e faceta vinculados. O executor recebe apenas `filesystem.read`, valida o projeto e o plugin no destino e compara cada saída com uma leitura independente. O fluxo legado Codex continua compatível. As skills implícitas de implementação deixam de ser herdadas pelo executor de plugins, enquanto skills selecionadas exigem suas permissões. As contas verificadas são correlacionadas pelo serviço assinado e os IDs locais continuam distintos.
- O mapa do Gateway já continha o projeto técnico do monorepo, mas faltava seu registro no Forge. A conta correspondente foi autenticada e o registro restaurado no UUID previsto pelo mapa em transação de inserção idempotente. As flags host `ORBIT_CONTEXT_COMPILER_ENABLED=1` e `ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=1` foram ativadas no Forge e Workspace. Os watchers nativos aplicaram as projeções, sem comandos manuais de ciclo de vida. O cartão de validação foi criado na lista `testando` da Bancada de desenvolvimento e permanece disponível para revisão.
- Card `65b30c70-c729-4e9e-b949-56c9a45236d1`, revisão de cartão 1, facetas Desenvolvimento e Gestão na revisão 1. Run `d1ac24be-c496-44ec-ab54-c5ad3062ac6f` com `success` efetivo nos dois bancos, digest e manifesto iguais, resultado de leitura de `README.md` com 207 bytes e SHA-256 conferido. PCE schema 2 capturou e revalidou a cadeia vazia de dependências. O manifesto `edb31e0d-38d7-4a91-bb87-429cd74d2a55` ficou `compatible`, com sete fontes e recuperação lexical `matched` de um registro KR corrente. O orçamento registrou 42.997 tokens estimados pelo limite superior UTF-8, sem envio a um modelo. O recibo real está em `Data Doc/GOAL_001_CARD_EXECUTION_EVIDENCE.json`.
- OAM 1.0.5 trata dependências e sucessões como componentes válidos das fontes assinadas. A decisão, compilação, recuperação lexical e seleção de registro no Workspace, leitura no Forge e validação de resultado surgem de persistência real. O endpoint do painel retornou 14 eventos, nove do orquestrador e um de cada componente adicional (`context-compiler`, `lexical`, `knowledge_record_host`, `tools`, `independent_validation`). Os cinco filtros adicionais estão disponíveis nas quatro fontes após a propagação. Duração observada do run remoto de 2.424 ms.
- A entrega `goal001-workspace-deterministic-execution` recebeu revisão funcional e checks atuais. A revisão 1 de `Data Doc/Knowledge Records/prod/workspace-deterministic-execution/ccbfc0316bf4ebf1e0894e53f362289219dd37b2698ab38b695c4aeecb77e3a8.json` está corrente em `knowledge records --runtime prod` e é recuperada por `knowledge query`. A revisão 2 compartilhada de KR segue corrente.
- Validação final Core/Pacotes: 448 testes Core aprovados, quatro skips, nove scaffold aprovados, sete OAM focais aprovados. TypeScript e lint das quatro APIs, TypeScript web Workspace, integridade das 2.048 projeções, e verificações de recibo e projeções da entrega aprovados. A primeira tentativa de check combinado falhou ao analisar a saída do subprocesso e foi substituída por checks independentes aprovados. A primeira tentativa de enfileirar o cartão exigiu os controles de IA do próprio cartão, habilitados pela API, e a execução efetiva usou o plugin sem modelo. Os filtros OAM tiveram indisponibilidade transitória enquanto os watchers de produtos propagavam o contrato, resolvida na observação final.
- PSR com telemetria, configuração persistida e catálogos autenticados disponíveis nos quatro runtimes, 2.048 projeções íntegras, 1.014 entradas Git na captura e 53 diferenças próprias de runtime inventariadas. DSR de observabilidade `DESIRED_CHECKS_ALIGNED`, zero discrepâncias e ações. Estado PSR `NOT_VERIFIED`, promoção global pendente e inspeção visual ainda reservada ao usuário. A execução determinística comprova o percurso com contexto e OAM. Integrações remotas arbitrárias, Bridge dinâmico para Codex, captura de diff de implementação e aprovação de integração ficam como responsabilidades adicionais do Goal.


### Continuação GOAL - 001 — desenvolvimento pelo Órbita e Context Bridge MCP real (2026-12-17 23:33 -0300)

- Core 1.19.53 vincula a entrega compilada e a política de verificações obrigatórias ao fingerprint remoto. A origem confirma o envelope antes do Codex iniciar e persiste recibo idempotente de entrega. As permissões do projeto de destino são verificadas. O Forge executa os checks capturados e autoriza o Bridge remoto somente com vínculo único do run, ator, manifesto, digest e owner da proteção física. Consultas seguem o gateway interno assinado, orçamento e revalidação do contexto na origem. O transporte stdio MCP utiliza peer Linux associado à descendência do processo supervisionado, identidade do processo, sigilo de chave de assinatura e catálogo descoberto pelo cliente. A sessão é fechada e revogada ao final. A ativação host passou a ser específica de execuções de cartões (`ORBIT_CARD_CONTEXT_BRIDGE_*`) em Forge e Workspace, preservando a política das sessões de prompt existentes.
- O projeto técnico Forge API foi restaurado no UUID que já existia no mapa de execução, após verificar as contas e o diretório autorizados. O catálogo lexical desse projeto seleciona `knowledge/architecture`; o projeto exige TypeScript e, após a validação do trabalho, consulta OAM real em PostgreSQL em transação somente leitura. A operação é limitada ao projeto mapeado.
- Card real `e6a2e155-29a9-4016-a2dc-15df16c497c4`, faceta Desenvolvimento revisão 1, agente `forge-reconciler`, Luna `gpt-6-luna` selecionado no catálogo ativo. A tentativa 1 foi recusada pela versão antiga ainda carregada do Forge. A tentativa 2 registrou entrega/abertura do Bridge e encerrou sem cumprir aceite porque a negociação do catálogo MCP não estava disponível ao modelo. A negociação aceita metadados do protocolo e registra descoberta do catálogo antes de reconhecer sucesso. A tentativa 3, run `5cb185b3-4e17-4648-bd9b-ae4f77651ba6`, executou as consultas MCP `context.describe` e `knowledge.search`, recebeu respostas autorizadas e recuperou um trecho lexical. O Codex modificou exclusivamente `forge/app/apps/api/src/architecture-observability.ts`, com diff e hashes antes/depois selados no ledger. O manifesto `98f3a3a6-20ce-4033-ae38-56219f3a8663` teve recibo `delivered` compatível durante a execução e estado `changed` após a modificação autorizada.
- A execução terminou `success` nos dois bancos, com digest e manifesto coincidentes e verificação TypeScript obrigatória executada no Forge. Uma consulta independente detectou precedência JSONB inválida durante a edição, que foi corrigida pelo próprio Codex antes do estado terminal. O arquivo final passou na regressão PostgreSQL real. A nova consulta independente integra a configuração de checks do projeto. Consulta assinada depois do encerramento do Bridge retornou HTTP 403. O run real produziu 51 eventos no endpoint do Workspace, sendo 36 de orquestração, dois de compilação/entrega, um de recuperação lexical e 12 de Bridge, com três filtros específicos e quatro fontes disponíveis.
- A regressão do cartão determinístico anterior, run `a28d6427-8ffe-484f-9a10-f7c3a942bcf6`, terminou `success` na versão 1.19.53, com SHA-256 e saída de leitura conferidos, modelo inaplicável e recuperação lexical corrente. O recibo estruturado de ambas as jornadas está em `Data Doc/GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json`. O impacto conservador cobre 833 arquivos. As entregas revisadas publicaram `Data Doc/Knowledge Records/dev/forge-codex-mcp-execution/1fbe53530ce149b9d657d3e4f0525153bbf8672830d35190c9816731bc526861.json` (Forge, revisão 1 corrente, recuperação lexical confirmada) e `Data Doc/Knowledge Records/prod/workspace-deterministic-execution/80d7e832a1de530147bc826d5e735d0c1684fdc633d443acff187c7fa11452c3.json` (Workspace, revisão 2 corrente), mantendo a revisão anterior no histórico.
- Gate Core final aprovado com 454 testes aprovados, quatro skips, nove scaffold aprovados. Suite OAM 8/8, inclusive PostgreSQL real. Testes focais MCP e contratos passaram; TypeScript e lint pertinentes aprovados. A primeira matriz intermediária falhou por tipagem de eventos MCP, corrigida. Uma segunda matriz intermediária recusou fontes que mudaram durante a validação. A matriz final foi executada com fontes estáveis e aprovada. PSR registrou 2.048 projeções íntegras, 1.064 entradas Git na captura e 53 diferenças próprias de runtime. DSR observabilidade `DESIRED_CHECKS_ALIGNED`, zero discrepâncias e ações. A promoção global permanece pendente, assim como gate de integração de código em fluxo próprio, extensão do MCP às sessões de prompt, demais responsabilidades ainda parciais no registro arquitetural e validação visual pelo usuário.


## GOAL - 001 — controle de integração baseado em evidências (2026-12-17 23:47 -0300)

Implementado `integration inspect` e registro da decisão no workflow de engenharia. Verificação final do candidato do run `5cb185b3-4e17-4648-bd9b-ae4f77651ba6`: 22/22 testes focais, três checks de impacto aprovados, revisão vigente e 25 fluxos sincronizados. Recibo `25d26cac-9907-4a04-866e-8991b57ec1d4` bloqueia integração pelas duas diferenças runtime-owned. A próxima etapa é conciliar essas diferenças e ligar o IG aos caminhos reais de Git/Delivery e ao OAM. Detalhes no relatório de consolidação e em `GOAL_001_INTEGRATION_GATE_EVIDENCE.json`.


## GOAL - 001 — Integration Gate no Git, Delivery e OAM (2026-12-18 00:12 -0300)

Core source 1.19.56 e Observability 1.0.6 projetados nos quatro runtimes. O Gate revisa a árvore preparada, vincula aprovação ao pai e à árvore do commit e registra o SHA efetivamente certificado no ledger de Delivery. Push, pull e merge fast-forward do monorepo verificam as revisões certificadas; tags e promoção verificam aprovação de promoção. O Git e Delivery passaram para 1.1.0. O workflow passou a ser acessível pelo CLI e concluiu demanda somente leitura com evidência operacional.

No Forge real, cadastrado o repositório da raiz no projeto de engenharia existente. A chamada autenticada sem candidato foi recusada, auditada (`forge_integration:1`) e observada no OAM Workspace (HTTP 200); HEAD/índice preservados. Teste isolado publicou commit aprovado e bloqueou publicação de sucessor sem certificação. Validações em `GOAL_001_RUNTIME_INTEGRATION_GATE_EVIDENCE.json`; PSR 2.064 projeções íntegras e 53 diferenças de propriedade pendentes, DSR de observabilidade alinhado. Seguem pendentes a conciliação dessas diferenças, validação de candidatos em escopos parcialmente sujos, transferência inter-runtime de certificação, integração de worktrees e demais metas do Goal.

Conciliação do conhecimento: `Knowledge Records/dev/runtime-integration-gate/c20a84b6fe66400a9bca0a1afd5f7c21bfe67908f288b8c85faa7fb75375822e.json` (revisão 1 atual). O índice incremental contém 4.009 fontes atuais, zero alteradas ou indisponíveis; a baseline anterior foi preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_RUNTIME_GATE.json`. Os registros anteriores de execução Codex, execução determinística e conciliação KR permanecem históricos, com suas últimas revisões sinalizadas como obsoletas por alterações de fontes observadas. A republicação exige checagem das referências atuais.


## GOAL - 001 — conciliação de fontes e propriedade por runtime (2026-12-18 00:43 -0300)

- Core source 1.19.58, UI source 1.4.147 e Cards source 1.2.13. Extraídos os contratos de arquitetura, validação de requisição, marca e normalização do seed de produto, CRUD de cadernos, adaptador opcional de caderno para Card, descritores de Codex, gestão de ambientes e Spider, política local de configuração de plugins, transporte SSE e tipos de integração da API web. Mantidas as identidades, limites MFA, políticas de quadro e unidade clínica, composição de plugins e integrações específicas.
- Preflight e Integration Gate distinguem divergências com propriedade revisada por hashes atuais de divergências pendentes. Oito caminhos aproveitam revisões de linhagem de produtos ainda válidas, dezesseis possuem decisão arquitetural explícita, vinte e seis permanecem pendentes. As decisões ficam em `orbit.workspace.json` e referenciam `GOAL_001_RUNTIME_OWNERSHIP_EVIDENCE.json`. A mudança de conteúdo ou evidência invalida a revisão. Não se altera migration histórica aplicada. Auditoria de 644 registros nas quatro bases: 643 correspondências exatas e uma equivalência reconhecida para `226_board_project_environment.sql` no Workspace, zero divergências não reconhecidas.
- Validação: TypeScript das quatro APIs e das quatro interfaces (fontes, sem artefatos Next), 18 testes de preflight/Gate, 10 testes de branding e SSE nos produtos, 10 verificações de caderno/autorizações/cópia em tabelas temporárias PostgreSQL com rollback. Core final aprovado: nove scaffold, 454 testes aprovados e quatro skips, lint e build Gastro. A primeira tentativa do gate detectou versão UI antiga no scaffold e a segunda detectou verificadores estáticos desatualizados para as fontes extraídas; ambos foram corrigidos. O sandbox bloqueou inicialmente o IPC de tsx e as operações Git dos testes; a execução com loader direto e a matriz Git temporária autorizada passaram.
- PSR registra 2.110 projeções alinhadas, 238 plugins declarados e catálogos autenticados, configuração persistida e fontes OAM disponíveis nos quatro runtimes. DSR de observabilidade `DESIRED_CHECKS_ALIGNED`, zero discrepâncias e ações. PSR global permanece `NOT_VERIFIED`; 26 caminhos de propriedade pendente, extração incremental adicional, conclusão dos componentes parciais e validação integrada restante. Preservados HEAD, índice e dados existentes. O registro arquitetural contém 113 nós (34 implementados, 73 parciais e seis planejados) e 25 vistas. Estimativa de esforço restante informada ao usuário: 35%–45%, sujeita à complexidade das lacunas.

- OKE: índice lexical atualizado para 4.230 fontes, 10.792 trechos, 3.966 fontes reutilizadas, 264 atualizadas, snapshot com zero alteradas ou indisponíveis. Baseline anterior preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_RUNTIME_OWNERSHIP.json`; snapshot corrente em `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json`, autoridade `source-evidence-only`, aprovação `not-reviewed`. `git diff --check` limpo, índice Git vazio e HEAD preservado.


## GOAL - 001 — serviços de acesso, Cards e provisionamento compartilhados (2026-12-18 01:02 -0300)

- Core source 1.19.62: `access-engine.ts` concentra identidade, RBAC, ownership e escopo de recursos, simulação e guard. As políticas de composição locais preservam as autorizações Spider/Trello/OLX, os aliases históricos de simulação do Workspace e os endpoints públicos do produto. `access-contract.spec.ts` concentra as verificações comuns, e os hosts preservam testes das integrações próprias. A suíte ampliada detectou uma exceção pública de POST `/auth/social/providers`, sem controller correspondente, em três hosts; a exceção foi removida e os caminhos OIDC passaram a exigir o formato da rota publicada.
- Cards source 1.2.14: `card-types-base.ts` oferece configuração, seleção e rotas comuns; Workspace estende o serviço e o controlador com reconciliação/auditoria/migração. Os metadados Nest comprovaram a presença das rotas herdadas e adicionais. Seed canônico com `seed-policy.ts` e adaptadores locais preserva ROOT existente, personalização de marca, Inbox administrativo e Matriz/unidades Gastro. UI source 1.4.148: parser do fragmento OAuth e confirmação MFA comuns, com precedências, mensagens, tratamento de falha de sessão e interfaces específicas preservados.
- A revisão acrescentou 13 decisões arquiteturais vinculadas a hashes, totalizando 37 caminhos revisados e 14 pendentes entre 51 divergentes. Novas diferenças correspondem às políticas locais extraídas. A lista explícita, evidências e decisões estão em `GOAL_001_RUNTIME_HOST_RECONCILIATION_EVIDENCE.json`.
- Validação final: 154 testes de acesso, 23 de tipos de cartão, oito de OAuth/MFA; TypeScript API/Web 8/8; 24 verificações de seed (seis por runtime, tabelas temporárias e rollback); 28 verificações HTTP reais, incluindo ROOT, RBAC, catálogos de tipo e aliases. A primeira expectativa HTTP de rota inexistente foi 401, corrigida para 404 e reexecutada com resultado aprovado. Core 492 aprovações, quatro skips, nove testes scaffold e seis etapas aprovadas, incluindo lint/build Gastro. As contagens das suítes focais e da matriz Core têm interseção.
- PSR `NOT_VERIFIED` com 2.147/2.147 projeções, 238 plugins declarados, catálogos autenticados, sobreposições persistidas e telemetria disponíveis nos quatro runtimes; DSR observabilidade `DESIRED_CHECKS_ALIGNED` sem discrepâncias. `GOAL_001_RUNTIME_HOST_VALIDATION.json` reúne resultados. Continuam 14 caminhos de propriedade sem decisão, responsabilidades arquiteturais parciais/planejadas e validação integrada remanescente. Os dados e regras de negócio Gastro foram preservados; HEAD e índice Git permanecem intactos.

- OKE atualizado para 4.283 fontes correntes e 10.888 trechos, com 4.199 fontes reutilizadas e 84 atualizadas. Snapshot sem fontes alteradas ou indisponíveis. Baseline anterior preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_RUNTIME_HOSTS.json`. `git diff --check` limpo, HEAD `71ba64f` e índice Git vazio.


## GOAL - 001 — resolução de agentes e conciliação de interfaces (2026-12-18 01:36 -0300)

- Core source 1.19.67, UI source 1.4.149, Cards source 1.2.14, Observability source 1.0.8 e Prompts source 1.0.11. O enfileiramento técnico consulta regras determinísticas, agente anterior, padrão de projeto/quadro, sugestão semântica opcional e fallback, com precedência configurável e seleção manual autorizada. A decisão selada no manifesto inclui estratégia, política, tentativas e hash do agente. Revisões atuais preservam a seleção capturada e rejeitam conflitos. A política de impacto por componente histórico foi deslocada para configuração injetada pelo host, opcional no Core.
- A prova PostgreSQL isolada confirmou seleção determinística, reaproveitamento da revisão anterior, preservação do agente na mesma revisão e rejeição de conflito, além de três eventos ARP. Os resultados terminais prévios foram preparados sinteticamente para o teste. A execução real Workspace–Forge `9cf216a6-5a34-4b7c-beab-a68aa31c2aed` terminou com sucesso, sem modelo, registrando a estratégia `unassigned` por executor determinístico e a correlação observada no OAM.
- Material do prompt e seleção de agente/modelo/esforço passaram a rotinas compartilhadas. Orbit UI distribui 13 novos arquivos de fluxo comum, abrangendo login/MFA, RBAC, sessão e busca, filtros e ferramentas de quadros, perfil, notificações, calendário e anexos. Anexos em lote são pré-validados antes de upload. Foram preservadas as composições específicas dos produtos e a experiência clínica. A revisão de propriedade fechou os 51 caminhos inventariados, com 16 decisões atuais registradas ou revalidadas e zero pendentes. CSS, wrappers e orquestração de prompts conservam dívida de extração explícita.
- Validação focal 173 aprovados, zero falhas, dois skips, TypeScript API/Web 8/8, compatibilidade em quatro runtimes e 25 fluxos de arquitetura sincronizados. PSR com 2.235/2.235 projeções válidas, 238 plugins declarados, catálogos autenticados, configuração persistida e telemetria disponíveis. DSR de observabilidade alinhado, nenhuma discrepância. O PSR global permanece `NOT_VERIFIED` e a promoção permanece condicionada às verificações pendentes.
- Inventário do Architecture Registry com 114 nós, 34 implementados, 76 parciais e quatro planejados. A etapa de ownership foi concluída. Permanecem GraphRAG, banco de conhecimento, operação de modelo/semântica externa, automatização DSR, validação operacional e demais critérios de conclusão do Goal. O editor de política ARP por quadro é uma dívida de interface, enquanto a configuração YAML está disponível. Evidências e testes em `GOAL_001_AGENT_AND_UI_RECONCILIATION_EVIDENCE.json` e `GOAL_001_AGENT_AND_UI_VALIDATION.json`.

- Gate Core concluído com seis etapas aprovadas, 498 testes Core aprovados, quatro skips e nove testes scaffold aprovados, incluindo lint e build da API Gastro. As suítes focais e do gate têm interseção.

- OKE atualizado para 4.390 fontes correntes e 11.063 trechos, com 4.176 fontes reutilizadas e 214 atualizadas. Snapshot sem alterações ou indisponibilidade no momento da captura. Baseline anterior preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_AGENT_UI.json`. HEAD e índice Git intactos.


## GOAL - 001 — GraphRAG e consulta de impacto (2026-12-18 01:56 -0300)

- Core source 1.19.72 e Observability source 1.0.9. A recuperação lexical passa a expandir relações comprovadas do catálogo quando há espaço no limite de resultados. `knowledge-graph.ts` representa fontes com versão/hash, relações direcionadas e proveniência, com travessia determinística resistente a ciclos. A expansão é limitada a dois saltos; o impacto percorre o conjunto autorizado de até 60 fontes. `knowledge_retrieval.relations` admite referências `document:`, `file:` e `record:` do catálogo e tipos `depends_on`, `implements`, `documents`, `governs` e `relates_to`. A ativação `graph: true` também relaciona registros revisados com referências de fonte vigentes e autorizadas. Configurações legadas sem relações preservam o hash lexical.
- O catálogo do monorepo possui relações reais entre README e os dois documentos diretamente referenciados. A API `GET /cards/:id/execution/knowledge-impact` revalida a autorização do Card, projeto, agente/configuração e fontes. `source_id` retorna caminhos de impacto e recuperação relacionados. O painel OAM Workspace permite visualizar e selecionar a fonte e consultar o impacto sem chamadas de IA. O Context Compiler registra a proveniência do trecho e o Bridge preserva/revalida o grafo capturado e os identificadores opacos.
- Prova PostgreSQL isolada: expansão relacional `file:api-guide.md` → `file:zinnia.md`, inclusão do bloco no contexto, impacto inverso e evento `related_recovered` real do Forge, sem modelo. A consulta autenticada da demanda Workspace `65b30c70-c729-4e9e-b949-56c9a45236d1` retornou o grafo real de três fontes/dois vínculos e `README.md` como impacto da documentação. A execução Workspace–Forge `7368c2d7-365a-43e3-be6c-7dff4d5a3446` teve sucesso sem modelo, com manifesto `58cb97d4-3720-46f8-bd32-80775c881fc9` e evento `graph_considered` (seleção lexical suficiente nessa demanda).
- Testes focais finais nos quatro runtimes: 179 aprovações, zero falhas, cinco skips. O teste adicional de arquitetura/Bridge anterior teve 85 aprovações, zero falhas e quatro skips, com sobreposição. Os testes iniciais dos produtos assistenciais falharam por usar documentos de engenharia restritos, corrigidos para arquivos autorizados; o teste de recusa dos documentos de desenvolvimento foi mantido. TypeScript API Forge/Workspace e web Workspace aprovados. O lint dos watchers detectou imports/escapes desnecessários, corrigidos na fonte canônica; as APIs continuaram ativas e foram recarregadas pelo mecanismo nativo.
- 2.239 projeções, 51 caminhos de propriedade revisados e zero pendentes. Architecture Registry com 116 nós, 35 implementados, 78 parciais e três planejados, 25 fluxos sincronizados. A consulta do OAM e a fonte do impacto foram integradas sem mudanças nas regras de negócio do Gastro. A análise automática de relações de todos os componentes e o versionamento dos Cards afetados continuam em conciliação. Recibos `GOAL_001_GRAPH_RAG_EVIDENCE.json` e `GOAL_001_GRAPH_RAG_VALIDATION.json`.

Gate Core final 506 aprovações, quatro skips, nove testes scaffold e seis etapas aprovadas, incluindo lint/build Gastro. O gate intermediário invalidou seu recibo por alteração concorrente do painel web embora todos os testes tivessem passado; a repetição sobre fontes estáveis aprovou a matriz final. O KR publicou a revisão 3 vigente de `shared/knowledge-reconciliation` em `Knowledge Records/shared/knowledge-reconciliation/52a69aab9c21436ddeaf35639d469599dc3a77f1c5ac83507b0c8cb6750a5da7.json`, preservando as revisões 1 e 2 históricas. A recuperação lexical do OKE retornou esse registro com autoridade `delivery-review-receipt` e a consulta autenticada do Workspace após publicação retornou quatro fontes e cinco relações, incluindo o registro revisado como fonte de impacto. Recibo em `GOAL_001_GRAPH_RAG_KNOWLEDGE_RECEIPT.json`.

- OKE atualizado para 4.399 fontes correntes, 11.121 trechos, 4.313 fontes reaproveitadas e 86 atualizadas. Snapshot sem fontes desatualizadas ou indisponíveis no momento da captura. Baseline anterior preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_GRAPH_RAG.json`. PSR `NOT_VERIFIED`, DSR de observabilidade alinhado, catálogos e telemetria disponíveis nos quatro runtimes.


## GOAL - 001 — banco de conhecimento e recuperação SQL determinística (2026-12-18 02:22 -0300)

- Core source 1.19.73 e CLI com banco SQLite local (`tools/orbit/knowledge-bank.mjs`). A projeção relacional separa fontes, referências de trechos, corpos deduplicados e frequências de termos por corpo e caminho. As atualizações usam transação, reaproveitam corpos/posts vigentes e retiram referências removidas. O índice JSON de compatibilidade permanece disponível, vinculado por assinatura de configuração e identidade de geração. Consultas e inventários utilizam o banco quando sua geração coincide, com retorno explícito ao JSON quando necessário. O BM25 compartilhado calcula os escores com as mesmas frequências e normalização, mantendo filtros, aliases, citações, truncamento e vigência dos registros revisados.
- Medição real em 4.399 fontes e 11.121 trechos, três consultas DEV com `--fresh` e limite 6. Resultados integralmente iguais ao JSON. Tempos JSON 1,01/0,98/0,99 s e SQL compacto 0,35/0,35/0,33 s; RSS máximo JSON 240.380/239.772/239.104 KiB e SQL 101.044/99.292/95.192 KiB. Os corpos únicos são 4.544. A primeira materialização ocupou 236.109.824 bytes; a migração transacional para identificadores inteiros reduziu o banco a 53.235.712 bytes (50,8 MiB). O índice JSON permanece como compatibilidade. A medição cobre tempo e memória de consulta, com os serviços em atividade e testes locais concorrentes na rodada compacta.
- O painel Monitoramento RAG Workspace consulta metadados efetivos do banco local, versão, data, fontes, trechos e contagens por escopo, sem iniciar subprocessos ou IA. A API real confirmou os quatro runtimes e o escopo compartilhado. A verificação autenticada também detectou três fontes RAG indisponíveis por exigir PostgreSQL 5432 enquanto a configuração real usa 5433. A validação passou a respeitar a porta configurada, permanecendo estrita quanto a loopback e nome do banco. Após recarga automática, Forge, Workspace e Rumo responderam com recuperação, busca dinâmica, assistente e economia disponíveis. A política de ausência de IA de desenvolvimento dos produtos foi preservada.
- Testes focais Workspace 51 aprovados e zero falhas, incluindo contrato de porta, identidade da base e recuperação. TypeScript API/Web e lint focal aprovados. Testes do CLI/lexical 25 aprovados, zero falhas. Registry com 116 nós: 36 implementados, 78 parciais e dois planejados. As fontes e medidas estão em `GOAL_001_KNOWLEDGE_BANK_EVIDENCE.json`.

Gate Core final: seis etapas aprovadas, 506 testes Core aprovados, quatro skips e nove testes scaffold aprovados, incluindo lint/build Gastro. O Knowledge Reconciliation publicou a revisão 4 vigente de `shared/knowledge-reconciliation` em `Knowledge Records/shared/knowledge-reconciliation/3950fd372a8eee5435b579dcf41d132adbb6669fbd496b44772ca5069dfa2b45.json`, com revisões 1–3 preservadas como históricas. A consulta SQL recuperou esse registro com autoridade `delivery-review-receipt` e a consulta viva de impacto Workspace o incorporou às quatro fontes e cinco relações do grafo. Evidências em `GOAL_001_KNOWLEDGE_BANK_VALIDATION.json` e `GOAL_001_KNOWLEDGE_BANK_RECEIPT.json`.

- Índice final: 4.404 fontes, 11.145 trechos e 4.568 corpos únicos, com 4.376 fontes reaproveitadas e 28 atualizadas, apenas 68 corpos novos materializados. A atualização incremental levou 2,21 s, pico RSS de 438.708 KiB. Snapshot com zero fontes alteradas ou indisponíveis no momento da captura. Baseline anterior em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_BANK.json`. PSR global `NOT_VERIFIED`, DSR de observabilidade alinhado, 2.239 projeções e 51 caminhos revisados.


## GOAL - 001 — Roteamento e orçamento de execução (2026-12-18)

- Core 1.19.76, Observability 1.0.10. Roteador de modelos ligado ao catálogo real e à fila Codex, plano de orçamento capturado no manifesto e no contrato remoto, medições reais do CLI tratadas de forma conservadora, limites por revisão e revalidação do agente automático corrigida. OAM recebe eventos `router` e `budget`.
- Prova PostgreSQL isolada com catálogo/executor sintéticos e worker real aprovou seleção por custo, idempotência e eventos. API de modelos autenticada retornou nove itens atuais. 37 testes focais aprovados. Pendem política de escalonamento, orçamento cumulativo entre execuções, integração transversal de agentes e compactação semântica. Detalhes em `ORBITA_KNOWLEDGE_BASE.md` e recibos `GOAL_001_MODEL_ROUTING_BUDGET_EVIDENCE.json`, `GOAL_001_MODEL_ROUTING_BUDGET_VALIDATION.json`.

Gate Core aprovado, com 513 aprovações, quatro skips, nove testes scaffold e seis etapas concluídas. As quatro fontes OAM estão disponíveis, inclusive métricas. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, 2255 projeções íntegras, 51 caminhos de ownership revisados e zero pendentes. Evidência `GOAL_001_MODEL_ROUTING_BUDGET_VALIDATION.json`.

KR publicou a revisão 5 de `shared/knowledge-reconciliation` em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/6fc3080716177b19f671de9f045936d1b16e9a76176b0e9b3f1394b0f955bca4.json`, com as quatro anteriores preservadas. Recibo em `GOAL_001_MODEL_ROUTING_BUDGET_RECEIPT.json`.


### Escalonamento e orçamento cumulativo (2026-12-18)

Core 1.19.78 e Observability 1.0.11. O Model Router usa falha de janela de contexto comprovada para selecionar maior capacidade no mesmo material e configuração. O TBM captura histórico por revisão, limita tentativas, reservas acumuladas e consumo real acumulado, e registra medições incompletas. Prova isolada do worker e CodexExecutor com CLI sintético aprovou escalonamento, 600 tokens observados em duas de três tentativas e bloqueio da quarta. OAM projetou os eventos persistidos. 16 testes focais aprovados. Detalhes no Markdown principal e em `GOAL_001_REVISION_BUDGET_ESCALATION_EVIDENCE.json`. Pendem escalonamento por qualidade semântica comprovada, orçamento transversal de agentes operacionais, compactação semântica e conciliação integral dos produtos.

Validação do provedor real em schema PostgreSQL isolado com o CodexExecutor, modelo `gpt-6-luna` explicitamente selecionado e material sintético. A confirmação requerida foi retornada, com execução aprovada e medição efetiva de 21.937 tokens de entrada, 8 de saída, 6.656 de cache (incluídos na entrada) e 21.945 no total. O OAM observou `manual`, `estimated`, `observed` e `revision_observed`, sem acessar dados pessoais. O cenário de escalonamento permanece validado com transporte sintético para reproduzir a falha de janela sem desperdício de tokens.

Gate Core aprovado com 517 testes, quatro skips, nove testes scaffold e seis etapas aprovadas. As 2.255 projeções estão íntegras e 51 caminhos de propriedade revisados, zero pendentes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED` e as quatro fontes operacionais OAM e respectivas métricas disponíveis. Evidência `GOAL_001_REVISION_BUDGET_ESCALATION_VALIDATION.json`.

KR publicou revisão 6 vigente de `shared/knowledge-reconciliation` em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/fa9fc907219da181928fbd400a09d3d2dfee31b605ca98082287601c2d2038a7.json`. As cinco revisões anteriores permanecem históricas. Recibo `GOAL_001_REVISION_BUDGET_ESCALATION_RECEIPT.json`.


## GOAL - 001 — Agentes operacionais dos produtos (2026-12-18)

- Prompts 1.0.14, UI 1.4.150, Observability 1.0.12. Configuração vigente protegida em PostgreSQL, execução linear, autorização, critérios textuais, acionamentos e auditoria de configuração/entrada/saída por etapa. Forge e Workspace montam o host textual genérico e editor compartilhado no plugin IA. Rumo integra seu assistente, ferramentas de leitura e agentes especializados. Gastro conserva a ausência de IA. OAM e mapa incluem agentes operacionais.
- Migrations 320 e 321 aplicadas aos três runtimes de IA com backups locais criptografados verificados. Chaves de proteção local independentes adicionadas ao Forge/Workspace. Executável e sessão privada Codex existente configurados no Rumo, com recarga apenas da API após verificar filas ociosas. Catálogos reais disponíveis e configuração protegida validada pelas três APIs.
- Prova isolada Rumo aprovou três execuções, cinco etapas, autorização, ferramentas, replay de evento e OAM. Forge aprovou operação com Luna real, 28.296 tokens observados, replay e OAM. Os detalhes e limitações estão em `ORBITA_KNOWLEDGE_BASE.md` e `GOAL_001_OPERATIONAL_AGENTS_EVIDENCE.json`.

Gate Core aprovado, 517 testes aprovados, quatro skips, nove testes scaffold e seis etapas aprovadas. Conjunto focal Rumo 30 aprovações, zero falhas; TypeScript API e web nos três hosts de IA. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, 2.273 projeções íntegras, 51 caminhos de ownership revisados e zero pendentes. Architecture Registry contém 117 nós, 36 implementados, 79 parciais, dois planejados e 25 fluxos. As quatro fontes OAM e métricas estão disponíveis. Recibo `GOAL_001_OPERATIONAL_AGENTS_VALIDATION.json`.

KR publicou a revisão 7 do conhecimento compartilhado em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/b143266142a63c66c9272b553df459d767988d933f5d0a3043cbae6f220dc002.json` e a revisão inicial específica do Rumo em `Data Doc/Knowledge Records/rumo/operational-agents/f80680071ccfedd2c9d5a95041439127eaaefc4806ce57fe516e8cb7741d5626.json`. As seis versões anteriores do conhecimento compartilhado permanecem históricas. Recibo `GOAL_001_OPERATIONAL_AGENTS_RECEIPT.json`.


## GOAL - 001 — Orçamento e eventos de agentes operacionais (2026-12-18)

TBM operacional integrado, política de limites por cadeia, migração 322, inscrições e despacho idempotente da conclusão de tarefa Rumo, recuperação e histórico autorizado. Prova isolada de PostgreSQL e chamada real Luna aprovadas. Ver seção do Markdown principal.

Gate Core aprovado (517 testes, quatro skips, nove testes scaffold, seis etapas aprovadas). Rumo focal 32 aprovações, sem falhas. TypeScript API e web nos três hosts de IA aprovado. As rotas autenticadas de histórico foram verificadas nos três ambientes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED` sem divergências, 2.279 projeções verificadas, 51 caminhos de ownership revisados, zero pendentes. As quatro fontes OAM e de métricas estão disponíveis (138 eventos na janela de 24 horas no instante da consulta). Os 25 fluxos do Architecture Registry estão sincronizados. Evidência em `GOAL_001_OPERATIONAL_BUDGET_EVENTS_EVIDENCE.json` e `GOAL_001_OPERATIONAL_BUDGET_EVENTS_VALIDATION.json`.

KR publicou a revisão 8 de `shared/knowledge-reconciliation` e a revisão 2 de `rumo/operational-agents`, preservando as anteriores. Os caminhos e referências estão em `GOAL_001_OPERATIONAL_BUDGET_EVENTS_RECEIPT.json`.


## GOAL - 001 — Métricas consolidadas de orçamento no OAM (2026-12-18)

Agregação transversal TBM no Forge, fontes nativas assinadas, interface Workspace e registro arquitetural conciliados. Prova sintética no gateway real sem chamada ao provedor e provas PostgreSQL isolado aprovadas.

11 testes focais aprovados, zero falhas, dois skips de provas preexistentes condicionadas a `DATABASE_URL` (as provas independentes PostgreSQL isolado passaram), TypeScript API nos quatro runtimes e web Workspace aprovados, lint das fontes Gastro alteradas aprovado, compatibilidade em quatro runtimes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, 2.279 projeções íntegras, 51 caminhos de propriedade revisados, zero pendentes. Architecture Registry sincronizado com 117 nós (38 implementados, 77 parciais, dois planejados) e 25 fluxos. Evidências em `GOAL_001_BUDGET_WINDOW_METRICS_EVIDENCE.json` e `GOAL_001_BUDGET_WINDOW_METRICS_VALIDATION.json`.

KR publicou a revisão compartilhada 9 e o primeiro registro de `prod/budget-window-observability`; caminhos em `GOAL_001_BUDGET_WINDOW_METRICS_RECEIPT.json`.


## GOAL - 001 — Conciliação do Prompt Engine, ARP, roteamento e orçamento (2026-12-18)

Prompt Engine: registro base ativo no Forge, ARP e roteador integrados, orçamento compartilhado da revisão, migração 323, recibos por turno e telemetria. Provas PostgreSQL isoladas e provedor real aprovadas.

Gate Core aprovado após correção de declaração de ownership, seis comandos aprovados, 517 testes Core, nove scaffold, quatro skips, nenhuma falha. Testes focais Forge 55 aprovações, três skips condicionais, nenhuma falha. TypeScript API nos quatro runtimes (Gastro validado pelo gate). Compatibilidade em quatro runtimes e 2.285 projeções verificadas, 51 caminhos revisados e zero pendentes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, zero divergências; fontes OAM dos quatro runtimes disponíveis, projeção dos 25 fluxos sincronizada. Evidência `GOAL_001_PROMPT_ENGINE_RECONCILIATION_EVIDENCE.json` e validação `GOAL_001_PROMPT_ENGINE_RECONCILIATION_VALIDATION.json`.

KR publicou a revisão compartilhada 10 e os registros iniciais `dev/prompt-engine-reconciliation` e `rumo/card-prompt-policy`. Os caminhos estão no recibo `GOAL_001_PROMPT_ENGINE_RECONCILIATION_RECEIPT.json`.

Regressão complementar do Rumo com o executor TypeScript autorizado: 36 testes aprovados, zero falhas ou skips. A primeira revisão automática expirou e a tentativa em sandbox retornou falha do processo de teste do provedor; a repetição autorizada passou. Resultado no recibo complementar.


## GOAL - 001 — Console de engenharia e despacho versionado do Workspace (2026-12-18)

A reconciliação direta transmite o `expected_card_revision` e o `expected_development_facet_revision` registrados na resposta persistida. Alteração posterior da faceta, ausência de versão histórica ou faceta vazia impedem o despacho. A migração Workspace 324 registra revisão de Desenvolvimento e data de captura na fila de autorun. O trabalhador verifica a versão, mantém a chave de idempotência existente e recupera execuções registradas; pendências anteriores à migração capturam a primeira revisão elegível antes do despacho. A aplicação no banco foi precedida de backup cifrado verificado; havia zero entradas na fila.

O console acompanha a etapa, o agente, o executor, a ação, o modelo, o manifesto, fontes e consumo observado quando há recibo. Falha de transporte pausa o acompanhamento e preserva o status conhecido. Cancelamentos têm estado próprio. Consulta OAM sob demanda, com permissão, filtra Card e execução, exibe eventos correlacionados e fornece link ao fluxo interativo com o mesmo recorte.

Validação final da etapa: 48 testes aprovados, um skip condicional, zero falhas após reexecução; TypeScript API/Web e projeções vigentes. PostgreSQL isolado confirmou agendamento, captura legada, conflito de faceta e idempotência. Navegador automatizado confirmou requisição versionada, pausa/retomada, consumo registrado e filtro OAM em cenário controlado. OAM real confirmou as quatro fontes e suas métricas; PSR `NOT_VERIFIED` com 51 diferenças de ownership revisadas e zero pendentes; DSR `DESIRED_CHECKS_ALIGNED`. A execução completa do console com um provedor real ainda requer prova complementar. Código-fonte em `main`, HEAD `71ba64f`, alterações locais sem promoção.

Evidências `GOAL_001_WORKSPACE_CONSOLE_EVIDENCE.json` e `GOAL_001_WORKSPACE_CONSOLE_VALIDATION.json`. KR revisão 1 `prod/workspace-engineering-console`, com caminho e recibo no JSON de validação. A extensão MCP do fluxo histórico de prompts e demais critérios integrados do Goal continuam pendentes.


## GOAL - 001 — MCP dos prompts técnicos e conciliação do registro arquitetural (2026-12-18)

Core 1.19.87 consolida o bootstrap MCP autenticado em ambos os adaptadores Codex. O fluxo histórico de `card_ai_runs` passa a aceitar o vínculo capturado e homologado do Context Bridge no Forge, com lease, reserva de contexto e processo descendente supervisionado. Mantém a recusa de MCP em checkout isolado e produto assistivo. A configuração do host continua controlando a ativação independente de `card_runs` e `card_ai_runs`; a política histórica preserva as capturas anteriores.

A prova em schema PostgreSQL descartável revelou um problema de concorrência no protocolo. Quando a notificação `initialized` e o pedido de catálogo chegavam juntos, a notificação ocupava a única vaga de consulta. O transporte agora processa as notificações de ciclo de vida sob os próprios limites e permite revogação durante uma consulta. Respostas de limite conservam o ID do pedido. Testes de regressão confirmaram inicialização agrupada e cancelamento com resposta tardia suprimida.

A fila técnica, o manifesto, a seleção de agente/modelo, o orçamento, o processo supervisado, o transporte MCP autenticado e a auditoria real foram exercitados com um cliente local sintético. A consulta `context.describe` produziu sete eventos observados no OAM, incluindo autorização, preparação, emissão e encerramento. O marcador de resultado e a idempotência foram confirmados, com arquivo de fixture preservado. As 120 unidades reportadas pelo cliente são sintéticas, não medição de consumo externo. A prova real anterior do caminho de `card_runs` está registrada em `GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json`.

Gate Forge → Core aprovado, com 518 testes Core, nove de scaffold, quatro skips condicionais e zero falhas; 47 focais aprovados e um skip. TypeScript das quatro APIs aprovado e projeções vigentes. O registro arquitetural passou a apontar as fontes físicas de snapshot externo e API oficial OLX, ambas parciais até homologação operacional. Os 25 fluxos foram regenerados de sua fonte canônica.

A revisão automática impediu a prova externa do prompt histórico por risco de egress de dados do repositório. A prova exclusivamente sintética com o provedor real foi oferecida para autorização específica. As três flags do Bridge histórico no Forge seguem desativadas enquanto esta homologação continua. A integração de código está pronta para validação no host, sem alteração de dados nem regras de negócio dos produtos. Evidências `GOAL_001_PROMPT_MCP_EVIDENCE.json` e `GOAL_001_PROMPT_MCP_VALIDATION.json`. HEAD `71ba64f`, branch `main`, fontes locais sem promoção.

KR publicou a revisão compartilhada 11 e a revisão 2 de `dev/prompt-engine-reconciliation`, com recibo `GOAL_001_PROMPT_MCP_RECEIPT.json`.


## GOAL - 001 — Evals determinísticas de agentes, modelos e contexto (2026-12-18)

O Orbit CLI dispõe de um avaliador de casos versionados, baseado em critérios objetivos sobre evidências JSON vinculadas por SHA-256. A suíte e o conjunto de observações têm vínculo de versão; a avaliação identifica aprovação, falha e evidência ausente. Compara resultados individuais somente quando a entrada, a configuração, o agente, o esforço e a proveniência são compatíveis. Recomendações de revisão por caso de modelo exigem provedores reais, execuções distintas e, para economia, recibos consistentes de tokens observados. A saída é higienizada, sem copiar os resultados textuais dos provedores, e não autoriza promoção nem modifica a política do roteador.

Executar na raiz do repositório:

```bash
node tools/orbit/cli.mjs evals compare --suite 'Data Doc/GOAL_001_EVALS_SUITE.json' --observations 'Data Doc/GOAL_001_EVALS_OBSERVATIONS.json'
```

A suíte inicial aprovou oito casos: quatro com evidências retrospectivas de provedores reais, três de cliente sintético e um de recuperação determinística. Abrange execução Codex e diff, assistência Rumo, prompt histórico, orçamento por revisão, seleção de agente e continuidade, escalonamento por capacidade, MCP e GraphRAG. O replay gerou JSON idêntico. Três testes do avaliador e três do grafo arquitetural passaram; o registro mantém 25 fluxos e agora expõe Evals conectado ao Model Router e à validação. Projeções vigentes, PSR `NOT_VERIFIED` com 51 diferenças revisadas e zero pendentes, DSR `DESIRED_CHECKS_ALIGNED`; OAM confirmou as quatro fontes reais.

A suíte ainda possui apenas um conjunto de observações. O resultado `no_second_candidate` registra a ausência de comparação real de modelos em casos equivalentes. Os testes controlados validam a detecção de regressão e o tratamento de proveniência, sem simular resultados ou economia reais no painel. O Goal exige avaliações comparativas reais quando houver observações autorizadas equivalentes. Fonte `tools/orbit/evals.mjs`; artefatos `GOAL_001_EVALS_SUITE.json`, `GOAL_001_EVALS_OBSERVATIONS.json`, `GOAL_001_EVALS_REPORT.json` e `GOAL_001_EVALS_VALIDATION.json`.

KR publicou a revisão compartilhada 12, com histórico preservado e recibo `GOAL_001_EVALS_RECEIPT.json`.


## GOAL - 001 — Execução determinística do DSR (2026-12-18)

O DSR usa o estado desejado aprovado como autoridade independente e produz plano com dependências. O CLI atualiza projeções desatualizadas de versão canônica autorizada e seus locks, com hashes, precondições, gravação por runtime, recuperação de falhas e nova observação. Divergências locais independentes, arquivos ausentes ou versões não autorizadas exigem investigação. Dois ciclos reais de `node tools/orbit/cli.mjs dsr reconcile --spec 'Data Doc/GOAL_001_PROJECTION_DESIRED_STATE.json' --write --observe --actor-bootstrap --live-plugins` confirmaram `DESIRED_CHECKS_ALIGNED`, sem escrita, ações ou encaminhamentos necessários.

O encaminhamento por `--dispatch --actor-bootstrap --write` exige vínculos expressos em `desired.demands` entre divergência e Card aprovado, com quadro, ambiente e revisões do Card e da faceta de desenvolvimento. Usa a API autenticada do Workspace, execução versionada do Forge, chave idempotente por autoridade e Card, ordem de dependências, observação limitada e nova avaliação do estado. A perda de acesso ao acompanhamento conserva o identificador e último estado observado. A existência de um resultado terminal não basta para declarar a divergência resolvida.

Validação: 61 testes focais e três do grafo aprovados, zero falhas ou skips. Fixtures temporárias confirmaram reparação, idempotência e preservação de divergências independentes; fixtures HTTP confirmaram despacho e reobservação. OAM real confirmou quatro fontes e métricas. PSR `NOT_VERIFIED`, 51 diferenças de ownership revisadas e zero pendentes. O registro arquitetural mostra DSR → projeção e DSR → Workspace → Forge. Falta evidência de despacho DSR para Card real associado a divergência real e telemetria operacional própria. Sem promoção. Evidência e hashes em `GOAL_001_DSR_EXECUTION_EVIDENCE.json`. Branch `main`, HEAD `71ba64f`.

KR publicou a revisão compartilhada 13, recibo `GOAL_001_DSR_RECEIPT.json`, com o histórico preservado.


## GOAL - 001 — Memória operacional versionada (2026-12-18)

Orbit Core 1.19.89 incorpora recuperação limitada de memória operacional no Context Engine. Reutiliza os manifestos imutáveis e resultados terminais de `card_runs` e `card_ai_runs`. Cada seleção exige o mesmo runtime, projeto, workspace, ator, Card e autorização vigente no quadro. Recupera até seis referências de revisões anteriores, verifica integridade e identidade e registra a proveniência no manifesto atual. O conteúdo entregue é limitado a identificadores, revisão, resultado e metadados operacionais higienizados. Histórico da revisão corrente continua disponível aos contratos de agente e orçamento, mantendo a equivalência da demanda para o escalonamento por capacidade do Model Router. O histórico estatístico de modelos agora exige o mesmo ator, workspace, projeto, runtime e ação.

O corte temporal é capturado uma vez na preparação e reutilizado na entrega e revalidação; manifestos antigos preservam a ausência de memória. A compilação inclui os blocos como históricos opcionais, dentro do orçamento de contexto. Execução técnica Codex utiliza a memória conforme a política de compilação vigente; prompts assistivos dos produtos exigem ativação expressa `operational_memory: true` na configuração do projeto. A memória transitória continua no contexto da conversa/turno; decisões operacionais vêm das capturas de execução; conhecimento consolidado é publicado por KR/OKE conforme suas políticas de autoridade. Não há nova tabela ou armazenamento cruzado de dados.

O contrato de Observabilidade 1.0.17 fornece eventos derivados de manifestos reais (`history_included`, `history_empty`, `history_omitted`) nas quatro fontes, com filtro Memória operacional no Workspace. O Architecture Registry liga as capturas de revisões anteriores ao Memory Engine e o componente à telemetria; os 25 fluxos foram regenerados. A primeira validação do grafo detectou um ciclo de representação temporal e foi corrigida com o nó explícito de manifestos anteriores. A validação em PostgreSQL 18.7 isolado executou consulta e evento reais sobre dez runs sintéticos, selecionou dois históricos autorizados, rejeitou sete candidatos inelegíveis e confirmou revogação de membro. Reexecutável a partir de `forge/app` por `TMPDIR=/var/tmp node --import tsx ../../tools/orbit/operational-memory-postgres.mjs`. Nenhuma chamada externa foi realizada.

O Gate inicial detectou seis falhas de fixtures do Context Bridge que chamavam o builder sem seleção de memória; a recuperação passou a depender da seleção explícita capturada na execução, mantendo compatibilidade do builder e dos manifestos anteriores. Assistência Rumo e Gastro conserva seleção restrita ao propósito configurado. Resultados finais, fontes, hashes e limites permanecerão em `GOAL_001_MEMORY_ENGINE_EVIDENCE.json`. Branch `main`, HEAD `71ba64f`.

Validação final: Gate Forge → Core selado, 520 testes Core e nove de scaffold aprovados, quatro skips condicionais e zero falhas. Lint e build da Gastro aprovados, quatro APIs compiladas, TypeScript Web e seis testes de grafo e métricas aprovados. A recarga manual inicial do Forge atingiu um limite de espera de 20 s; restaurou-se o dist anterior e o watcher recompilou a versão vigente. Workspace também foi recarregado pelo watcher com prazo ampliado. Após a recarga, as fontes OAM e métricas Forge, Workspace, Rumo e Gastro responderam; o filtro autenticado `component=memory` retornou HTTP 200 e zero eventos de memória em 24 h. A emissão `history_included` foi demonstrada com a consulta real no PostgreSQL isolado. Estado desejado `DESIRED_CHECKS_ALIGNED`, nenhuma ação ou divergência pendente nos critérios observados. O PSR continua `NOT_VERIFIED`.

KR publicou a revisão 1 de `shared/operational-memory` com as fontes canônicas verificadas. Adaptações de runtime constam na evidência da entrega; recibo `GOAL_001_MEMORY_ENGINE_RECEIPT.json`.


## GOAL - 001 — Contrato e hierarquia do Architecture Registry (2026-12-18)

O catálogo passou a registrar 120 componentes, 197 relações de fluxo e 25 diagramas. Identidade, sigla, responsabilidade, composição recursiva, fonte canônica, proprietário, versão, runtime, projeções, interfaces esperadas, contratos mapeados, dependências conhecidas, recibos históricos e instrumentação são disponibilizados de forma estruturada. O controle administrativo figura sob Workspace, de acordo com a descontinuação do runtime Control. As relações de fluxo conservam identidade comum entre diagramas e permanecem distintas das dependências e dos eventos operacionais. O dicionário `ARCHITECTURE_DICTIONARY.md` é gerado deterministicamente do registro.

Na interface `/architecture`, a árvore recursiva permite navegar e selecionar componentes independentemente do fluxo selecionado. O painel apresenta metadados, filhos, fonte canônica, contratos e referências de entrega. A vinculação dos componentes de telemetria agora deriva do catálogo. A validação do navegador real autenticado percorreu DEV → Forge → Execution Orchestrator → Context Engine → Memory Engine, confirmou os detalhes e consultou OAM com todas as quatro fontes disponíveis. Sete testes do grafo e métricas aprovados, typecheck e lint focal aprovados. As referências individuais de contratos e dependências incompletas são explícitas e o evento de memória ainda não foi observado na janela de 24 h. Evidência `GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json`.


## GOAL - 001 — Matriz de verificação dos requisitos (2026-12-18)

O arquivo `GOAL_001_COVERAGE_MATRIX.json` registra os 67 requisitos numerados e subseções da fundação, 104 sub-requisitos detalhados e as 22 etapas da execução integrada. As evidências e limitações estão ligadas individualmente ao escopo. O comando `node tools/orbit/architecture/check-goal-coverage.mjs` confirma referências, numeração, estados, justificativas e correspondência com o Architecture Registry. A opção `--markdown` gera a tabela humana quando necessário.

A classificação rigorosa por requisito resultou em 17 validados, 1 implementado com prova operacional pendente e 49 parciais entre as 67 linhas principais. No fluxo integrado, 13 etapas possuem evidência concreta e 9 continuam parciais; os registros pertencem a execuções e entregas distintas. A contagem de requisitos amplos e suas dependências representa cobertura de evidência, sem equivalência direta com porcentagem estimada de esforço. O critério de conclusão permanece aberto.

Prioridades verificáveis: comprovar produto mínimo gerado com banco e HTTP isolados, emitir telemetria real do DSR e vincular o ciclo integrado a uma demanda, concluir as lacunas de recuperação/avaliação e as referências individuais do catálogo, e consolidar o roteiro de validação. Os impedimentos de provedor externo permanecem identificados pelos recibos correspondentes.

A trajetória da execução Codex real `5cb185b3-4e17-4648-bd9b-ae4f77651ba6` foi reaberta diretamente no Workspace autenticado por Card e run. O navegador renderizou 51 eventos persistidos, exatamente o retorno da API OAM, todos correlacionados com a demanda. Os componentes observados incluíram orquestrador, compilador, recuperação lexical e Context Bridge. As quatro fontes permaneceram disponíveis. Essa prova complementa a etapa 22 do §52 e a observabilidade contextual; a execução integral do console novo ainda está pendente.


## GOAL - 001 — Produto mínimo em operação real e descarte automático (2026-12-18)

Aprovado o Core 1.19.89 e executado o gerador real com `--plugins none` em árvore temporária, sem cadastrar produto nos runtimes. Os 26 arquivos do manifesto foram conferidos por SHA-256. PostgreSQL 18.7 independente em socket Unix privado, cinco tabelas de acesso, build da API e da web, health, catálogo de plugins vazio, autenticação obrigatória e ausência das rotas de Cards, IA e OAM especializado foram comprovados. O navegador automatizado efetuou login, verificou a composição vazia e realizou logout. A tentativa inicial comprovou as funções, mas expôs um erro no encerramento de um processo já sinalizado. A fixture foi removida e o harness corrigido. Na repetição, todos os checks passaram, o processo terminou com código zero e os diretórios temporários foram removidos automaticamente. O Gate Forge → Core teve 520 testes aprovados, quatro skips, nove testes scaffold e seis comandos aprovados.

O comando permanente `TMPDIR=/var/tmp node tools/orbit/minimal-product-smoke.mjs` usa o gerador efetivo e exige o recibo atual do Core; é reproduzível sem chamada de IA e reutiliza dependências locais. Evidência `GOAL_001_MINIMAL_PRODUCT_EVIDENCE.json`. Os requisitos 3.1, 3.6 e 51.18 foram atualizados na matriz. A desativação de plugins já instalados em produtos de negócio continua tratada como verificação distinta.

A matriz atualizada contém 19 requisitos principais validados e 48 parciais, com 104 sub-requisitos detalhados. Treze etapas do fluxo integrado possuem evidência concreta em seus recortes; nove ainda são parciais, sem prova do fluxo integral em uma única demanda. O registro e o dicionário foram verificados byte a byte também via pipe, após correção de finalização da escrita. O OAM real confirmou 138 eventos nas métricas agregadas em 24 h, 24 grupos e amostra de 100 eventos, com quatro fontes disponíveis. A prova do produto mínimo terminou e o ambiente sintético foi removido.

KR publicou a revisão 1 de `shared/architecture-registry-and-scaffold` com referência aos artefatos verificados; recibo `GOAL_001_ARCHITECTURE_REGISTRY_RECEIPT.json`.


## GOAL - 001 — Telemetria real do Desired State Reconciler (2026-12-18)

Observability 1.0.18 acrescenta o componente DSR ao contrato federado. O CLI encaminha um recibo reduzido de conciliação aplicada ao gateway assinado existente do Forge, usando o ator autorizado com `environments.manage`. A entrada aceita somente identidade, hash da autoridade, escopo, duração e contadores numéricos. O Forge registra a observação em `delivery_audit`, serializa replays por identificador e rejeita conflito de conteúdo. A ausência de ator ou indisponibilidade de telemetria é informada no recibo sem alterar o estado da conciliação; inspeções de leitura preservam seu comportamento.

A operação real `node tools/orbit/cli.mjs dsr reconcile --spec 'Data Doc/GOAL_001_PROJECTION_DESIRED_STATE_V3.json' --write --observe --actor-bootstrap --live-plugins` encontrou `DESIRED_CHECKS_ALIGNED`. O evento `forge_dsr:ff45dfb4-7864-49a0-a38e-81758a175962` foi observado no OAM com uma conciliação, uma convergência, duração de 10.134 ms, zero divergências iniciais e restantes e zero lotes ou despachos. A repetição autenticada conservou um único evento; uma alteração conflitante e um campo não permitido foram rejeitados. O filtro e os indicadores do DSR foram confirmados no navegador autenticado. O filtro federado inicialmente identificou versões em execução desatualizadas no Rumo e Gastro; ambos foram recarregados após verificação de filas vazias. As quatro fontes e métricas responderam na prova final.

Validação focal: 18 testes CLI aprovados, 10 testes Forge aprovados e dois skips condicionais, oito testes do painel aprovados, typecheck e lint focais aprovados; projeções íntegras. O registro liga DSR à telemetria e a matriz de cobertura referencia o evento observado. O PSR segue `NOT_VERIFIED` e a prova real ainda trata conciliação alinhada, sem necessidade de despacho corretivo. O gate Core será selado novamente após os próximos ajustes, evitando reexecutar toda a suíte a cada mudança localizada. Recibo `GOAL_001_DSR_TELEMETRY_EVIDENCE.json`; branch `main`, HEAD `71ba64f`.


## GOAL - 001 — Hybrid RAG e recuperação semântica autorizada (2026-12-18)

Core 1.19.90 centraliza o fallback semântico de recuperação do contexto. Lexical e GraphRAG mantêm prioridade. Quando não há correspondência, o adaptador reutiliza `OrbitKnowledgeRetrievalService` e `OrbitEmbeddingsService` com limite de 16 chunks. O host precisa habilitar `ORBIT_KNOWLEDGE_SEMANTIC_ENABLED=1`, a configuração deve conceder `ai.read` e declarar em `knowledge_retrieval.semantic_sources` os documentos `document:knowledge/<id>` já catalogados. Respeitam-se as restrições de recursos dos runtimes; os documentos técnicos continuam exclusivos de Forge/Workspace. O cache usa o workspace e a combinação de runtime, projeto e ator. Consulta e corpo passam pelo mascaramento de segredos antes da chamada ao provedor. A seleção registra hashes de consulta, corpus e elegibilidade, modelo, estado, referências e escores. A revalidação dos dois fluxos reaproveita a captura com as permissões e o corpus atuais; contextos históricos sem captura preservam o comportamento anterior. Consultas dinâmicas do Bridge continuam lexical-relacionais.

Observability 1.0.19 deriva eventos semânticos de manifestos persistidos e expõe o filtro no Workspace, com ligação ao Architecture Registry de 120 nós, 199 relações e 25 fluxos. A primeira consulta real encontrou HTTP 400 por processos ainda com o contrato anterior; com filas vazias, os quatro serviços locais foram recarregados. O navegador e a API confirmaram o filtro, quatro fontes e quatro fontes de métricas disponíveis, zero eventos reais na janela. Todos os ambientes estão com embeddings e fallback desativados e sem chave de embeddings configurada. Nenhum dado foi enviado a provedor externo.

Validação focal: 50 testes aprovados; Core oficial: 522 aprovações, quatro skips condicionais, nove aprovações do scaffold, lint/build Gastro aprovados. Prova de host com HTTP sintético e PostgreSQL 18 isolado confirmou um registro de cache, reuso de vetor, evento vinculado ao run, reexecução estável, ausência de chamadas por correspondência lexical ou falta de permissão, revogação e redação. A homologação da qualidade de embeddings reais continua pendente de configuração do provedor. Evidências e hashes em `GOAL_001_SEMANTIC_RETRIEVAL_EVIDENCE.json`; matriz em `GOAL_001_COVERAGE_MATRIX.json`. Branch main, HEAD `71ba64f`.

A observação DSR V4 em leitura retornou `DESIRED_CHECKS_ALIGNED`, zero pendências de conciliação, `PSR NOT_VERIFIED` e nenhuma alteração ou solicitação de despacho.

KR publicou a revisão 1 de `shared/semantic-retrieval-and-dsr-telemetry` com os recibos históricos e os artefatos atuais. Referência em `GOAL_001_SEMANTIC_DSR_RECEIPT.json`.


## GOAL - 001 — Métricas de estado, impacto e conhecimento (2026-12-18)

Observability 1.0.20 registra operações locais autorizadas de PSR, KR, OKE e impacto (DA) por gateway assinado com `environments.manage`. Os contratos aceitam apenas contadores delimitados por operação, hash de referência, escopo e duração. O Forge persiste os recibos em `delivery_audit`, serializa replay e rejeita conflito do mesmo identificador. A leitura padrão das ferramentas permanece sem escrita de telemetria; `preflight --state --observe --record --actor-bootstrap`, `impact` com ator e `knowledge index/query/reconcile` com ator registram operações explícitas. KR exige `--write`. O OAM deriva o diff do run Workspace remoto diretamente da captura persistida e apresenta contadores distintos com medições conhecidas. PSR exibe a captura mais recente, com histórico preservado na série.

A primeira observação PSR identificou 51 pendências de propriedade. Três razões históricas de `prompt-sessions.ts` excediam o limite de 1.000 caracteres e invalidavam toda a classificação. As justificativas foram condensadas preservando originais no artefato de evidência. O PSR recapturado verificou 2.297 projeções, zero divergências, 51 propriedades revisadas, zero pendências, quatro catálogos, 147 plugins ativos observados e quatro fontes OAM disponíveis. O gateway ficou temporariamente indisponível durante reload e o mesmo recibo foi reenviado com sucesso. O navegador confirmou zero pendências na última captura, sem apagar o primeiro evento. PSR mantém `NOT_VERIFIED` devido aos limites da observação e à árvore de trabalho com alterações.

Resultados reais: impacto de um arquivo com três arquivos afetados e três verificações recomendadas; DA do mesmo Card/run Codex histórico com um arquivo capturado e captura completa; KR criou a revisão 1 `shared/architecture-operations`, com dez fontes; OKE indexou 4.547 documentos, reaproveitou 4.513 e atualizou 34, depois recuperou um trecho vigente do registro revisado, com 186 tokens estimados. A jornada no navegador confirmou os quatro filtros, os contadores em quatro fontes federadas, replay idempotente, rejeição 409 e 400 e pesquisa DA por Card/run. Os quatro serviços retornaram HTTP 200 após reload sequencial com filas vazias.

Validação focal: 26 testes CLI, 12 Forge e dois skips, dez testes do painel, typecheck API Forge/Web Workspace e projeções sincronizadas. O registro arquitetural possui 120 componentes, 203 relações e 25 fluxos. Ainda faltam a associação automática das operações de PSR, KR e OKE à mesma demanda, a análise completa de contratos/símbolos, métricas específicas restantes e retenção. Evidências em `GOAL_001_ARCHITECTURE_OPERATIONS_EVIDENCE.json` e recibo `GOAL_001_ARCHITECTURE_OPERATIONS_RECEIPT.json`. Branch `main`, HEAD `71ba64f`.

O gate oficial Core foi renovado com 522 aprovações, quatro skips condicionais e nove aprovações no scaffold, além de lint e build Gastro. DSR V5 em modo de leitura reportou `DESIRED_CHECKS_ALIGNED`, `PSR NOT_VERIFIED`, zero pendências e nenhuma escrita.


## GOAL - 001 — Percurso integrado determinístico e identidade da execução (2026-12-18)

Foi criado um Card técnico de validação explícita na Bancada de desenvolvimento, vinculado à demanda anterior de leitura por dependência obrigatória. O gateway privado verifica a identidade do proprietário no Workspace, confronta os recibos de execução, projeto, revisão e manifesto no Forge e concede a vinculação exclusivamente ao ator autorizado por `environments.manage`. `architecture-run inspect/link` consulta a identidade real e associa observações já persistidas por registro imutável em `delivery_audit`, preservando seus horários originais. O vínculo é idempotente e não permite que o mesmo evento seja atribuído a outro run. A entrega KR aceita `--run-id` com ator explícito, integra a identidade verificada ao conteúdo do registro e associa a telemetria. OKE permite indexação e consulta vinculadas; o OAM projeta as identidades autorizadas e a captura PCE da própria execução.

A demanda `e9f75a92-659a-47c8-b294-80388418739c`, revisão de Card e faceta 1, executou o run `0880cec8-2c18-4327-8d2d-e839ce05856c`. A análise PCE registrou causa obrigatória de distância 1, revisão 1 e snapshot v2 com uma dependência direta e uma transitiva. PSR observou 2.297 projeções sem divergência, 51 propriedades revisadas, zero pendências e quatro fontes. O DSR convergiu antes e depois, sem ações ou despacho necessário. Os três recibos PSR, DSR e consulta OKE anteriores foram vinculados com relação `before`; replay permaneceu único e vínculo incompatível recebeu 409.

O registro vigente `shared/integrated-execution-read` foi incluído no catálogo explícito do projeto em `.orbit/orbit.yaml`. O manifesto real `5c551f1c-9716-4f34-912d-84bf78f83490` permaneceu compatível, com quatro candidatos autorizados, seis trechos selecionados e incluídos e um registro de conhecimento revisado. A decisão registrada escolheu executor `plugin`, ação `execute`, modelo não aplicável; a leitura independente dos 207 bytes do README coincidiu com o hash e o conteúdo esperado. Git observou `main/71ba64f`. A operação não altera código, portanto consumo IA, Codex Bridge de engenharia assistida, diff de escrita e integração Git são condicionais não aplicáveis nesta demanda. O KR criou a revisão 1 de `shared/integrated-run-result`, vinculada à identidade e ao manifesto do próprio run; o OKE indexou e recuperou a referência pós-run com recibos vinculados.

O navegador, sem inspeção visual, confirmou 24 eventos correlacionados e quatro fontes federadas, mostrou o registro efetivamente utilizado e a trajetória no console. O diff histórico do run Codex `5cb185b3-4e17-4648-bd9b-ae4f77651ba6` também foi aberto no console. O primeiro acesso ao run histórico retornou 404 pela diferença das identidades locais dos bancos; a autorização passou a consultar a origem Workspace. A abertura isolada por URL era sobrescrita pelo carregamento de histórico; o modo de acompanhamento existente foi isolado dos fluxos de reconciliação. A prova final registrou zero novas solicitações de reconciliação assistida.

A matriz registra 20/22 etapas individualmente validadas e o fluxo determinístico integral demonstrado. As duas etapas específicas de IA ainda exigem a homologação integrada da seleção/escalonamento de modelos e do orçamento medido por provedor. O catálogo arquitetural contém 120 nós, 210 relações e 25 vistas. A cobertura geral segue parcial, com 20/67 requisitos principais integralmente validados e 47 parciais. Testes focais: 22 CLI, 14 Forge, dois skips, um Workspace de identidade e 15 Web aprovados, typechecks API Forge/Workspace e Web Workspace aprovados. Recibos `GOAL_001_INTEGRATED_RUN_RECEIPT.json`, `GOAL_001_INTEGRATED_RUN_EVIDENCE.json` e `GOAL_001_INTEGRATED_KR_RECEIPT.json`. Branch `main`, HEAD `71ba64f`.

Gate oficial Core renovado após os vínculos e ajustes do console, com 522 aprovações, quatro skips condicionais, nove aprovações de scaffold e lint/build Gastro. Ambos os registros de conhecimento da demanda integrada permanecem vigentes.


## GOAL - 001 — Evals com dois modelos reais, roteamento e orçamento por revisão (2026-12-18)

Aprovados dois runs reais com modelos selecionados automática e manualmente, mesma revisão e prompt sintético. Ambos satisfizeram a regra fictícia, 12 critérios de avaliação aprovados, consumo cumulativo de 42.467 tokens e bloqueio da terceira tentativa antes da inferência. Fixture PostgreSQL e Git removida ao fim. A primeira preparação foi corrigida por ausência de vínculo organizacional. A comparação determinística foi reproduzida byte a byte. Matriz 22/22 etapas individualmente validadas, 22/67 requisitos principais validados e 45 parciais. O fluxo assistido completo ainda requer associação a uma demanda operacional e MCP autorizado. Detalhes em `GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md`, recibos `GOAL_001_LIVE_MODEL_EVALS_EVIDENCE.json` e `GOAL_001_LIVE_MODEL_EVALS_REPORT.json`. Branch `main`, HEAD `71ba64f`.

Gate Core renovado: 522 aprovados, quatro skips, nove aprovações de scaffold, lint e build Gastro aprovados. KR consolidou `shared/live-model-evals`, revisão 1; recibo `GOAL_001_LIVE_MODEL_EVALS_KR_RECEIPT.json`.


## GOAL - 001 — Product Registry, provisionamento e PSR operacional (2026-12-18)

Conciliados os quatro cadastros nativos, APIs e web, versões Core compatíveis, catálogos autenticados, quatro bancos distintos e históricos de migração alinhados. O PSR passou a registrar contratos, ações e capacidades e projetar seis contadores de saúde no OAM real. Projetos e quadros validam a presença de instância física. O endpoint de provisionamento gerou scaffold limpo de teste, descobriu e repetiu a operação, excluiu projeto sem quadro e removeu a fixture. Cinco projetos atuais, sete quadros ativos, cinco registros legados arquivados, nenhum órfão. Gate Core 522 aprovações, quatro skips, scaffold nove, testes focais 15 aprovados e typechecks. O primeiro gate perdeu validade por alterações de fonte durante a execução e foi renovado. Evidência `GOAL_001_PRODUCT_REGISTRY_EVIDENCE.json`. Cobertura 23/67 requisitos validados, 44 parciais. Branch `main`, HEAD `71ba64f`.

KR consolidou `shared/product-registry-health`, revisão 1, após verificação das evidências e hashes. Recibo `GOAL_001_PRODUCT_REGISTRY_KR_RECEIPT.json`.


## GOAL - 001 — Inventário assinado do Core Scaffold e conciliação do Product Registry (2026-12-18)

Core 1.19.91 e gerador incluem o inventário HMAC canônico no host mínimo. Produto real isolado comprovou assinatura, proteção de rota e replay, versões/saúde observadas pelo consumidor Workspace e login web. O filtro do Workspace passou a aceitar cinco identificadores antes omitidos no Forge, total atual de 165 plugins visíveis. Gate Core final aprovado com 522 testes, quatro skips, nove scaffold, nove gerador e quatro Workspace aprovados. O build inicialmente falhou por lint no teste, depois corrigido. Requisito 3.8 validado; matriz 24/67 requisitos validados e 43 parciais. Detalhes `GOAL_001_SCAFFOLD_INVENTORY_EVIDENCE.json`.

KR publicou `shared/scaffold-inventory`, revisão 1. O gerador permanece referenciado por hash na evidência, pois não passou pelo filtro de elegibilidade de fonte do OKE. Recibo `GOAL_001_SCAFFOLD_INVENTORY_KR_RECEIPT.json`.


## GOAL - 001 — Diff Analyzer estrutural e seleção determinística de testes (2026-12-18)

DA passou a comparar baseline Git e AST, detectar símbolos, mudanças de assinatura/implementação, migrações, projeções, riscos e trilha causal. O OAM exibiu dez contadores do evento real. O caso focal Model Router selecionou 24 arquivos unitários e seis de integração; nove checks efetivos nos quatro consumidores passaram (177 testes aprovados, 18 skips). Integration Gate aprovou o candidato sem promoção. Gate Core 522 aprovações, quatro skips, nove scaffold, 27 CLI e quatro Forge aprovados. A regressão inicial de módulo projetado removido foi corrigida. Evidências `GOAL_001_STRUCTURAL_DIFF_EVIDENCE.json`, `GOAL_001_STRUCTURAL_DIFF_VERIFY.json`, `GOAL_001_STRUCTURAL_DIFF_GATE_RECEIPT.json`. Sub-requisito 50.14 validado; 67/104 sub-requisitos integralmente validados. Branch `main`, HEAD `71ba64f`.

KR consolidou `shared/structural-diff`, revisão 1, com verificação cruzada dos recibos de validação, gate e fontes. Recibo `GOAL_001_STRUCTURAL_DIFF_KR_RECEIPT.json`.

## GOAL - 001 — Conciliação real de conhecimento PCE/DSR (2026-12-18)

`orbit pce inspect` cruza a análise estrutural do DA e os registros revisados pelo hash observado de cada fonte. O contrato opcional `knowledgeRecords` de DSR exige registros vigentes e permite ao Integration Gate reutilizar sua análise de impacto. O caso real Model Router apresentou 68 relações causais, 11 registros atingidos (oito desatualizados, três vigentes com dependência afetada). A exigência independente `GOAL_001_KNOWLEDGE_DESIRED_SPEC.json` identificou divergência real em `shared/product-registry-health`. KR publicou revisão 2 com histórico preservado; a nova inspeção da mesma proposta encontrou dois registros vigentes e zero divergências. Saúde atual dos quatro runtimes alinhada e bancos distintos; PSR global permanece NOT_VERIFIED. 50 testes aprovados, zero falhas finais e zero skips. Uma falha inicial de inspeção sem recibo PCE foi corrigida. Arquitetura projetada com 120 nós, 213 relações e 25 fluxos. Sem novas execuções IA ou alterações em Cards. Evidências `GOAL_001_PCE_DSR_EVIDENCE.json` e `GOAL_001_PCE_DSR_RECONCILIATION.json`.

Registro revisado `shared/project-consistency`, revisão 1, publicado com recibo `GOAL_001_PCE_DSR_KR_RECEIPT.json`; `shared/product-registry-health` revisão 2 e ambos vigentes. O Workspace ativo retornou HTTP 200 para o Architecture Registry e o JSON servido coincidiu byte a byte com a projeção de 213 relações. Índice de conhecimento atualizado com 4578 fontes, zero alteradas ou indisponíveis na auditoria. Branch `main`, HEAD `71ba64f`, entrega local sem commit ou promoção.

## GOAL - 001 — PCE de conhecimento selecionado e planejamento determinístico interno (2026-12-18)

A rota de consistência da última execução bem-sucedida compara somente os registros revisados selecionados no manifesto, com autorização atual, identidade do projeto, revisão-base, faceta e digest de evidência. O POST pode registrar uma nova revisão de Desenvolvimento com proveniência da observação, preservando conteúdo, Gestão e execução histórica. O teste PostgreSQL isolado verificou rejeição de indisponibilidade, revisão seletiva, replay idempotente, nova observação e freshness. O Workspace ativo comprovou HTTP 409 para fonte indisponível, HTTP 201 sem mudança para seleção vazia, e aplicação real após KR de `shared/integrated-execution-read` revisão 2 no Card sintético do Goal. Desenvolvimento 1→2, Gestão 1, revisão-base 1, hash de conteúdo preservado e execução anterior `success/stale`. Core fonte 1.19.94 sincronizado nos quatro runtimes; cinco typechecks e lint focal passaram. Gate Core 522 testes aprovados, quatro skips e nove testes de scaffold, também com lint/build dos runtimes previstos. Teste PostgreSQL 1 aprovado e foco conhecimento/controlador 15 aprovados, dois skips (cobertura sobreposta ao gate). As dificuldades iniciais de fixture, tipagem e versão do scaffold foram resolvidas. Arquivos `GOAL_001_CARD_KNOWLEDGE_CONSISTENCY_EVIDENCE.json`, `GOAL_001_CARD_KNOWLEDGE_CONSISTENCY_RECEIPT.json`.

O planejamento determinístico passou a ser uma capacidade reutilizável dentro do workflow do Órbita. `plan --coverage ... --classification ...` calcula e agrupa pendências a partir de requisitos e estratégias fornecidas; o workflow interno admite essa ação somente leitura dentro do projeto autorizado. Quatro testes aprovados, incluindo rejeição de escopo externo. Workflow real `goal001-deterministic-planning` concluído em modo read-only, sem alteração de fontes nem chamada de modelo. A classificação atual contém 28 pendências predominantemente determinísticas em oito lotes, sete mistas e duas de validação semântica externa; 75,7% das 37 pendências. A cobertura condicional após os 28 itens é 91,3%. A economia projetada de 37,8–53,0% dos tokens restantes assume pesos iguais e redução de 50–70% nesse grupo, sem medição de economia efetiva. Evidências `GOAL_001_DETERMINISTIC_CLOSURE.json`, `GOAL_001_DETERMINISTIC_PLAN_RECEIPT.json`. Guia de aceleração e prompt de preparação do workflow atualizados. Branch `main`, HEAD `71ba64f`; sem commit ou promoção. O gate de Core anterior à alteração exclusiva de ferramentas locais passou; os novos testes de ferramentas foram executados separadamente.

O registro `shared/deterministic-coverage-planning`, revisão 1, foi publicado mediante revisão local e recibo `GOAL_001_DETERMINISTIC_PLAN_KR_RECEIPT.json`. A automação foi integrada ao workflow do executor do próprio Órbita, para que os próximos Goals e demandas possam reutilizar a estratégia revisada e recalcular os lotes em vez de repetir interpretação. A prioridade de execução determinística permanece subordinada à cobertura e às verificações de cada requisito.


## GOAL - 001 — Descoberta de plugins e registro de eficiência determinística (2026-12-18)

Core fonte 1.19.95 e Prompts 1.0.20 sincronizados nos quatro runtimes. O catálogo de capacidades e ações filtra dependências, plugins efetivamente habilitados, permissões do ator e projeto. A execução revalida a disponibilidade após as operações assíncronas de autorização e aquisição. Guardas de rotas compartilhadas consideram todos os proprietários declarados e as exceções explícitas do adaptador de host. A configuração verifica dependências transitivas antes de persistir. Os catálogos autenticados e a negação de rotas indisponíveis foram observados nas APIs reais; as transições de remoção, desativação e reativação foram verificadas em registro isolado. A seção 5.6 foi validada. Lifecycle integral e extensões opcionais de interface e eventos permanecem em conciliação.

O inventário de agentes Rumo reutiliza uma descoberta e uma avaliação efetiva de permissões para três domínios. A fixture de duas ferramentas verificou redução de 3→1 consultas ao catálogo (66,67%) e 2→1 avaliações da interface de permissões (50%); a reautorização da execução permanece. São contagens de operações equivalentes, sem medição de SQL total, latência comparativa ou tokens evitados. `orbit metrics efficiency --spec <registro.json>` calcula diferenciais por unidade e base da comparação, com evidência vinculada. O executor interno pode usar `workflow action` com `command: metrics` e argumentos `efficiency --spec <registro.json>` dentro do projeto autorizado, em modo somente leitura. O teste confirmou a rejeição de evidência fora do escopo. O registro cumulativo permite reutilizar as medições e estratégias nos próximos Goals.

Cobertura vigente de 68/104 sub-requisitos (65,4%), 36 pendentes, dos quais 27 predominantemente determinísticos (75%), sete mistos e dois externos/semânticos. Cobertura condicional de 91,3% após os lotes determinísticos. O cenário anterior de 37,8–53,0% de economia de tokens restantes continua condicional. Testes focais 50 aprovações, zero falhas finais, dois skips, quatro typechecks API aprovados. Corrigida a configuração mínima ausente na fixture do workflow; quatro testes finais de métricas e planejamento aprovados. Dois registros KR vigentes publicados sob `shared/plugin-lifecycle-discovery` e `shared/deterministic-efficiency`; a fonte específica Rumo permanece na evidência por hash devido ao escopo compartilhado do segundo registro. Branch `main`, HEAD `71ba64f`.

Referências `GOAL_001_PLUGIN_LIFECYCLE_EVIDENCE.json`, `DETERMINISTIC_EFFICIENCY_REGISTER.json`, `GOAL_001_DETERMINISTIC_EFFICIENCY_RECEIPT.json`, `GOAL_001_PLUGIN_EFFICIENCY_KR_RECEIPT.json`, `GOAL_001_DETERMINISTIC_CLOSURE.json`.

Gate Core final aprovado com 526 testes, quatro skips e nove testes de scaffold, lint e build Gastro aprovados. O primeiro gate ficou desatualizado durante a projeção do registro arquitetural e foi renovado. Projeção vigente de 120 nós, 215 relações e 25 fluxos, servida pelo Workspace com HTTP 200 e identidade byte a byte. Recibo `GOAL_001_PLUGIN_LIFECYCLE_GATE_RECEIPT.json`.

Workflow real `goal001-efficiency-review` concluído em 8.137 s (ação de comparação 0.753 s), zero chamadas a modelo, quatro comparações reproduzidas e nenhuma alteração de fonte. Recibo `GOAL_001_DETERMINISTIC_EFFICIENCY_WORKFLOW_RECEIPT.json`. Os tempos são observações desta execução, sem contraparte comparativa anterior.

Índice vigente de 4598 fontes, zero alteradas ou indisponíveis no snapshot. Os novos registros de lifecycle e eficiência estão vigentes. Os registros históricos `shared/deterministic-coverage-planning` e `shared/integrated-execution-read` ficaram desatualizados por alteração das fontes compartilhadas; os recibos anteriores permanecem históricos e a conciliação de seus hashes seguirá junto à revisão das respectivas capacidades.


## GOAL - 001 — Catálogo de contexto autorizado, retenção e reuso determinístico (2026-12-18)

Core fonte 1.19.97 conciliado com os quatro runtimes. `GET /execution/catalog?project_id=...&include_context=true` apresenta referências autorizadas com versão, hash, dependências, configuração e fontes de conhecimento. A listagem comum conserva metadados mínimos; a consulta ampliada explicita registros revisados indisponíveis. Forge e Workspace responderam HTTP 200, 11 recursos e seis candidatos atuais em cada projeto após KR, com hashes reproduzidos. Rumo e Gastro mantêm a negação HTTP 403 do desenvolvimento. A seleção explícita de regras e conhecimento verifica as permissões declaradas, e a consulta de consistência do Card valida as permissões vigentes do ator. A revalidação de referências de Cards usa uma consulta autorizada em lote.

A política compartilhada `context-retention.ts` rege cache vetorial de 30 dias de inatividade, varredura diária e recuperação de até seis referências de memória operacional anteriores e autorizadas. O histórico de manifestos, verificações, descobertas e conhecimento revisado permanece protegido pelos respectivos contratos de imutabilidade e versão. O teste com as migrations 144 e 160 em schema PostgreSQL descartou somente o vetor expirado, comprovou repetição idempotente e impediu truncamento das evidências. Não houve expurgo de registros dos bancos operacionais.

O registro de eficiência acumulou duas novas comparações equivalentes. Na fixture de sete documentos e três agentes, 10→7 leituras de documentos (30%); na fixture de três Cards, 3→1 consultas PostgreSQL de revalidação (66,67%). Contagens determinísticas confrontadas com o código anterior e os testes atuais. A economia de tokens permanece uma projeção, sem comparação observada equivalente. A capacidade `metrics efficiency` calcula os percentuais pelo registro cumulativo.

Requisitos 15.1 e 15.9 validados. Cobertura 70/104 (67,3%), 34 lacunas, 25 predominantemente determinísticas (73,5%), sete mistas e duas externas/semânticas. 24/67 seções principais validadas, 43 parciais. Testes finais focais 35 aprovados, mais um PCE PostgreSQL; gate Core 529 aprovações, quatro skips, scaffold nove, lint/build Gastro, typechecks Forge, Workspace e Rumo. O gate sobrepõe parte dos testes focais. Durante recarga automática, o Rumo retornou HTTP 500 por pool encerrado; a consulta foi repetida após o supervisor concluir e respondeu conforme esperado. A divergência entre manifestos de projeção foi corrigida antes do sync final. Registro arquitetural 121 nós, 219 relações, 25 fluxos, projeção HTTP idêntica. Branch `main`, HEAD `71ba64f`, alterações locais.

KR publicou `shared/context-governance` revisão 1 e renovou `shared/integrated-execution-read` revisão 3. O catálogo explícito do monorepo também inclui `shared/deterministic-efficiency`, permitindo que OKE recupere esse aprendizado junto à demanda pertinente. Conciliação ampla de `shared/knowledge-reconciliation` permanece pendente, identificada explicitamente como indisponível enquanto suas fontes históricas divergem. Continuidade de todo o percurso assistido, consumo pelos demais componentes e homologação do Discovery Journal/Review seguem na matriz.

Referências `GOAL_001_CONTEXT_GOVERNANCE_EVIDENCE.json`, `GOAL_001_CONTEXT_GOVERNANCE_GATE_RECEIPT.json`, `GOAL_001_CONTEXT_GOVERNANCE_EFFICIENCY_RECEIPT.json`, `GOAL_001_CONTEXT_GOVERNANCE_KR_RECEIPT.json`, `DETERMINISTIC_EFFICIENCY_REGISTER.json`.


## GOAL - 001 — Discovery Journal e telemetria das descobertas (2026-12-18)

Core fonte 1.19.99 e Observability 1.0.22 reconciliados. O Journal aceita a saída estruturada explicitamente tipada, incluindo um documento JSON integral retornado como texto pelo executor, preservando a saída original. O envelope permanece limitado, exige autorização do host e revisão de privacidade pelo hash completo. Referências à mesma fonte compartilham a observação durante a captura, com nova autorização em cada execução. O cenário de três referências reduziu três observações para uma (66,67%), sem inferência de economia de tokens.

Teste com worker real do Forge, executor determinístico e schema PostgreSQL isolado confirmou captura persistida, um registro proposto, evidência verificada no manifesto, consulta repetível e ocultação da declaração quando a revisão de privacidade é retirada. A telemetria de propostas, recibos terminais e decisões persistidas apresenta metadados sem declarações nem motivos privados. A tabela editorial 210 não está provisionada nos bancos operacionais; a fonte é consultada somente quando disponível, preservando as demais métricas. Testes direcionados 29 aprovados e três PostgreSQL finais aprovados, zero falhas finais. A fixture inicial precisou informar revisões esperadas e escopo de escrita; a consulta inicial da tabela editorial ausente foi corrigida. Nenhum registro clínico ou de negócio foi alterado.

Requisito 15.10 validado no caminho operacional do worker. 15.11 permanece pendente de autoridade editorial e percurso autorizado de publicação. 71/104 sub-requisitos validados (68,3%), 33 pendentes, 25 predominantemente determinísticos (75,8%), seis mistos e dois externos/semânticos. Cobertura condicional 92,3%. Diagrama arquitetural 123 nós, 223 relações, 25 vistas. A main recebeu o commit local preexistente `af19d58` durante a execução; alterações seguintes conciliadas para o push solicitado.

Evidências `GOAL_001_DISCOVERY_JOURNAL_EVIDENCE.json`, `GOAL_001_DISCOVERY_JOURNAL_EFFICIENCY_RECEIPT.json`, `DETERMINISTIC_EFFICIENCY_REGISTER.json`.

Gate Core final aprovado em `af19d58`: 530 testes Forge, quatro skips, nove scaffold, lint/build Gastro e typechecks Forge, Workspace e Rumo aprovados. Consulta autenticada da observabilidade retornou HTTP 200 nos dois novos componentes; fonte assinada Rumo permaneceu indisponível em duas observações, embora ambas as consultas diretas ao adaptador tenham sido bem-sucedidas em transação somente leitura. Disponibilidade federada permanece em conciliação. Recibo `GOAL_001_DISCOVERY_JOURNAL_GATE_RECEIPT.json`.


## GOAL - 001 — Observabilidade federada e supervisor compartilhado (2026-12-18)

Core fonte 1.19.101 e Observability 1.0.23 conciliados. O supervisor de APIs foi extraído para uma fonte comum com observação do lock de projeções, exclusão de verificações concorrentes e reaproveitamento da revisão compilada quando o reinício aguarda a fila. O Forge mantém proteção das execuções remotas. O Rumo tinha a fonte atualizada e o dist anterior, embora a autenticação e a consulta SQL isolada funcionassem. Os quatro supervisores foram recarregados sequencialmente com filas livres e responderam à observabilidade federada.

O dashboard agrupa eventos persistidos por período e componente, filtra produto, subsistema, quadro autorizado, Card, execução, agente, modelo e modalidade comprovável da rota. O Workspace resolve os IDs de Cards do quadro sem incluir itens do cofre. As fontes aplicam o escopo antes da amostragem e agregação. Eventos com rota desconhecida são explicitados. Indicadores levam aos componentes e aos eventos com acesso à execução correlacionada.

Consulta autenticada da execução existente confirmou 24 eventos e 14 agregados no modo determinístico, zero no assistido e no quadro distinto, e 13 eventos no subsistema de execução. As quatro fontes retornaram disponíveis. Modo inválido recebeu HTTP 400 e quadro inexistente HTTP 404. Testes focais Forge 15/15 e Marketplace Rumo 1/1. A primeira rodada revelou uma coluna ausente na tabela temporária de auditoria do fixture; corrigida conforme o schema real. Preflight de responsabilidade identificou 51 diferenças revisadas e nenhuma pendente.

Os locais de alteração manual da lógica de build caíram de quatro para um, redução determinística de 75% nesse cenário de manutenção. Não há medição comparável de tokens ou tempo. A matriz passou a 73/104 sub-requisitos validados (70,2%), 31 remanescentes, 23 predominantemente determinísticos (74,2%), seis mistos e dois externos/semânticos. Cobertura condicional 92,3%. Registry com 124 componentes, 226 relações e 25 vistas. Permanecem a homologação das variantes assistidas e os indicadores de custo e I/O não medidos.

Evidências em `GOAL_001_OBSERVABILITY_FILTERS_EVIDENCE.json`, `GOAL_001_OBSERVABILITY_FILTERS_EFFICIENCY_RECEIPT.json`, `GOAL_001_COVERAGE_MATRIX.json`, `GOAL_001_DETERMINISTIC_CLOSURE.json` e `DETERMINISTIC_EFFICIENCY_REGISTER.json`.

Gate Core aprovado: 530 testes Forge, quatro skips condicionais, nove scaffold, lint/build Gastro, seis testes direcionados de indicadores Workspace e typecheck web aprovados. A validação HTTP e o ledger PostgreSQL dos quatro runtimes estão alinhados, com quatro bancos distintos. Todas as 655 ocorrências de migrations esperadas aparecem aplicadas, sem divergência não aceita ou ausência. Requisito 51.7 validado no universo operacional atual. Preflight geral permanece NOT_VERIFIED por árvore de trabalho e verificações genéricas de plugins/IA; o estado live-health retornou aligned. Cobertura atual 74/104 (71,2%), 30 pendências, 22 predominantemente determinísticas (73,3%), seis mistas e duas externas/semânticas. Recibo `GOAL_001_OBSERVABILITY_FILTERS_GATE_RECEIPT.json`.

KR publicou a revisão 2 do registro `shared/deterministic-efficiency`, recuperável pelo catálogo de contexto autorizado do projeto. A revisão preserva as afirmações anteriores, inclui o supervisor e os filtros determinísticos e vincula os recibos atuais. Referência `GOAL_001_OBSERVABILITY_FILTERS_KR_RECEIPT.json`.


## GOAL - 001 — Inventário determinístico de dependências de código (2026-12-18)

O CLI `catalog --dependencies` reutiliza a análise de imports de fontes com bytes idênticos e resolve cada referência no seu caminho físico. A opção `--path` retorna a vizinhança limitada de um arquivo, `--details` apresenta arestas individuais e `--architecture` agrega observações por escopo de fonte do Registry. A ação de workflow `catalog --dependencies --path` exige filesystem.read, restringe os resultados ao projeto autorizado e é sugerida antes da alteração de módulos com dependências incertas.

O inventário real examinou 2387 arquivos, reutilizou 1642 resultados de parsing e executou 745 análises únicas, redução de 68,79% nas chamadas dessa operação. Foram identificados 3329 nós de arquivo e 9080 arestas: 6192 imports, 2309 projeções, 403 imports conciliados por projeção e 176 dependências declaradas de plugins. As 209 referências locais inicialmente não resolvidas na fonte canônica foram conciliadas pelos imports observados nas cópias projetadas de hash idêntico, sem pendência local no escopo integral. A interface arquitetural mostra contagens, amostras de entradas e saídas e data da captura para seus 124 componentes. A classificação de camadas é estrutural e não constitui certificação de aderência arquitetural.

Requisito 50.3 validado; 16.6, 39.3 e 54.3 avançaram, mantendo relações de domínio, dependências dinâmicas e contratos públicos pendentes. Cobertura 75/104 (72,1%), 29 remanescentes, 21 predominantemente determinísticos (72,4%), seis mistos e duas lacunas externas/semânticas. Cobertura condicional 92,3%. Evidências `GOAL_001_DEPENDENCY_INVENTORY_EVIDENCE.json` e `GOAL_001_DEPENDENCY_INVENTORY_EFFICIENCY_RECEIPT.json`.

Validação final do inventário: 17 testes de catálogo/workflow aprovados, typecheck Web Workspace aprovado, projeção Registry sincronizada, gate Core 530 aprovações, quatro skips condicionais e nove aprovações scaffold, lint e build Gastro aprovados. O workflow interno real terminou em 12,13 s, com ação de consulta em 2,95 s e zero chamadas a modelo ou mudanças de código. O fingerprint reproduz o inventário CLI. KR publicou revisão 3 de `shared/deterministic-efficiency` e revisão 2 de `shared/architecture-registry-and-scaffold`, preservando o histórico. Recibos `GOAL_001_DEPENDENCY_INVENTORY_GATE_RECEIPT.json`, `GOAL_001_DEPENDENCY_INVENTORY_WORKFLOW_RECEIPT.json` e `GOAL_001_DEPENDENCY_INVENTORY_KR_RECEIPT.json`.


## GOAL - 001 — Lifecycle, contratos públicos e inventário consolidado (2026-12-18)

Core fonte 1.19.103 conciliado. Os quatro hosts observam instalação e ativação de plugins em uma única consulta SQL coerente. O Workspace reutiliza o adaptador legado de configuração e autorização; os três demais preservam seus adaptadores editoriais e políticas de produto. A desativação protege a última visualização de quadro efetivamente instalada por transação e lock. O catálogo calcula o índice reverso de dependentes uma vez. Extensões de visualização, conexões, descoberta e eventos usam o conjunto ativo do registry. O lifecycle de instalação física e atualização completa por pacote/capacidade permanece pendente, pois exige a distribuição versionada pelo Forge.

A prova isolada PostgreSQL confirmou restauração, preservação de configuração após alteração da versão registrada, proteção da última visualização sob concorrência e bloqueio de escrita durante transição editorial. Nenhum dado operacional foi alterado. Nos quatro runtimes as consultas autenticadas de catálogo retornaram 200, entrada inválida 400 e requisição sem sessão 401. As configurações observadas permaneceram idênticas. Live-health alinhado, bancos distintos e 51 divergências de ownership revisadas sem pendência.

O inventário público associa os 124 componentes a declarações rastreáveis de fonte e regras arquiteturais aprovadas. A análise examinou 2392 arquivos, 746 ASTs distintas, 10876 ocorrências de declarações públicas, 2270 declarações de rota com caminho literal ou constante local resolvida, 3235 ocorrências de DDL reconhecíveis em 725 fontes SQL e 240 ocorrências de definições de plugins. O inventário atual possui 3906 nós e 9111 arestas, 210 imports canônicos resolvidos pelas projeções e nenhuma referência local pendente. A análise estática registra declarações e relações; a validação de autorização efetiva por rota e as regras de negócio específicas continuam nos seus requisitos próprios.

O dicionário recursivo e a interface arquitetural agora incluem composição, regras herdadas do Goal aprovado, tipos/interfaces, rotas, schemas, dependências, consumidores e evidências. O inventário tabular registra os 124 componentes: 45 com código identificado e 79 parciais, com referência aos contratos, proprietário, escopo e provas. No commit inicial, 71 escopos tinham fonte identificada, dois tinham fonte física correspondente por projeção e 51 estavam ausentes na origem atual. A árvore inicial continha 696 entradas preexistentes; esses deltas de blobs são evidência histórica limitada, e não atribuição integral de autoria ao Goal.

Gate Core aprovado (530 testes Forge, quatro skips condicionais, nove scaffold, lint/build Gastro); 21 regressões focais de lifecycle/extensões, quatro cenários PostgreSQL isolados, 18 testes de ferramentas e três de navegação Workspace aprovados. Typecheck web Workspace aprovado, projeção Registry sincronizada. As suites são registradas separadamente devido a possíveis sobreposições. Reduções determinísticas verificadas: consultas de bootstrap 2→1 (50%), inspeções de catálogo 9→1 na fixture de quatro plugins (88,89%), parsing de declarações públicas 2392→746 (68,81%). Consumo de tokens evitados ainda não medido.

Cobertura vigente **81/104 (77,9%)**; 23 sub-requisitos restantes, 15 predominantemente determinísticos (65,2%), seis mistos, dois externos/semânticos. Cobertura condicional 92,3%. Validados 5.7, 5.8, 39.3, 54.2, 54.3 e 54.5. 5.4 e 51.12 permanecem parciais.

Referências [inventário arquitetural](<ARCHITECTURE_INVENTORY.md>), [inventário estruturado](<GOAL_001_COMPONENT_RECONCILIATION.json>), [dicionário](<ARCHITECTURE_DICTIONARY.md>), `GOAL_001_PLUGIN_LIFECYCLE_CONSOLIDATION_EVIDENCE.json`, `GOAL_001_PUBLIC_CONTRACT_INVENTORY_EVIDENCE.json`, `GOAL_001_LIFECYCLE_CONTRACT_GATE_RECEIPT.json` e `GOAL_001_LIFECYCLE_CONTRACT_EFFICIENCY_RECEIPT.json`.

O workflow interno de contratos concluiu a consulta em 10,05 s (ação 3,16 s), com fingerprint reproduzido, declarações do lifecycle verificadas, zero chamadas de modelo e nenhuma mudança de fonte. KR publicou as revisões 4 de `shared/deterministic-efficiency`, 2 de `shared/plugin-lifecycle-discovery` e 3 de `shared/architecture-registry-and-scaffold`. Referências `GOAL_001_PUBLIC_CONTRACT_WORKFLOW_RECEIPT.json` e `GOAL_001_LIFECYCLE_CONTRACT_KR_RECEIPT.json`.


## GOAL - 001 — Auditoria de segurança, rotas e eficiência operacional (2026-12-18)

O Core passou a expor `GET /access/route-policy-audit`, restrito a ROOT. A matriz é derivada dos métodos montados pelo Express, da disponibilidade do host e das decisões do guarda. A autorização delegada é identificada explicitamente. O inventário contempla 2.623 métodos montados e 6.410 especializações nos quatro hosts, além dos quatro caminhos internos de middleware assinados. A entrada sem sessão e as quatro chamadas internas sem assinatura retornaram 401. O acesso por credencial operacional Spider e a alternativa assinada de inventário local também estão representados. O inventário estático atualizado contém 2.275 ocorrências de rota, sem caminhos pendentes, e 124 componentes.

A permissão padrão do plugin passa a valer na ausência de declaração ou delegação explícita. No Gastro, `/units` declara o proprietário `gastro-units`, preservando as regras dos handlers clínicos. No Rumo, as operações Alexa passam a declarar permissões de leitura, escrita e configuração, enquanto a configuração única protege a propriedade na operação atômica de persistência. Foram mantidos os controles de assinatura do endpoint de voz.

Foram aprovados 67 testes focais, duas jornadas em esquemas PostgreSQL descartáveis, 18 testes de ferramentas, 536 testes do gate Forge e nove do scaffold. Quatro skips condicionais permanecem no gate, e o lint e build Gastro passaram. O primeiro gate bloqueou por hash de módulo desatualizado no manifesto scaffold, corrigido na 1.19.108. O preflight observou quatro runtimes alinhados, quatro bancos distintos e 51 divergências físicas com responsabilidade revisada e zero pendentes. A working tree contém alterações locais. Os testes podem se sobrepor e não demonstram todas as mutações de negócio possíveis.

Seis unidades legadas de Adope, SafDoulas e Suindá, com diretórios ausentes, acumulavam 156.314 tentativas históricas de reinicialização. Foram desativadas e paradas, mantendo os arquivos de serviço. O inventário de políticas produz 6.410 decisões observadas em quatro consultas às APIs. O inventário de código realizou 747 análises únicas entre 2.397 arquivos, reaproveitando 1.650 análises (68,84%). Os números representam operações determinísticas observadas. A economia de tokens e de CPU ainda não foi medida.

Cobertura vigente **82/104 (78,8%)**. Restam 22 sub-requisitos, dos quais 14 predominantemente determinísticos (63,6%), seis mistos e dois externos/semânticos. A cobertura condicional permanece em 92,3%. O requisito 51.12 está validado no escopo descrito de inventário, critérios de acesso e regressões representativas.

[Auditoria e matriz por host](<GOAL_001_ROUTE_POLICY_AUDIT_EVIDENCE.json>) · [Contratos estáticos](<GOAL_001_ROUTE_POLICY_CONTRACT_INVENTORY_EVIDENCE.json>) · [Gate](<GOAL_001_ROUTE_POLICY_GATE_RECEIPT.json>) · [Inventário consolidado](<ARCHITECTURE_INVENTORY.md>) · [Matriz de cobertura](<GOAL_001_COVERAGE_MATRIX.json>).

A conciliação de conhecimento publicou as revisões vigentes 5 de `shared/architecture-registry-and-scaffold`, 6 de `shared/deterministic-efficiency` e 3 de `shared/scaffold-inventory`. A matriz JSON mantém duas linhas por especialização para permitir recuperação seletiva pelo OKE. [Recibo KR](<GOAL_001_ROUTE_POLICY_KR_RECEIPT.json>).


## GOAL - 001 — Instalação versionada de plugins e atualização de contratos (2026-12-18)

O Core 1.19.110 e UI 1.4.152 oferecem o gerenciamento de instalação dos pacotes declarados e permitidos pelas raízes de composição dos quatro hosts. `GET /plugins/lifecycle` lista as versões e dependências. `POST /plugins/lifecycle` exige a versão observada e autorização `plugins.manage`, persiste a cadeia de instalação em uma transação e conserva a configuração de ativação. A remoção preserva os dados, configurações e credenciais, bloqueando dependentes de acordo com o Registry. A proteção de grupos e unidades Gastro e a disponibilidade de ao menos uma visualização de quadro permanecem em vigor. A confirmação incerta de commit é recuperada por leitura das flags persistidas sem repetição automática da mutação. Os pacotes de compatibilidade administrativa exclusivos de outros hosts permanecem restritos pela composição.

Os quatro produtos passaram a utilizar o componente canônico de instalação na página de plugins. O catálogo mostra 181 ocorrências de pacotes elegíveis, das quais 165 instaladas e 16 disponíveis para instalação explícita. A observação autenticada verificou os estados existentes, as rejeições sem sessão, pacote ausente, versão divergente e solicitação inválida. No Gastro, a solicitação de remoção de `gastro-units` foi rejeitada. Os testes de mutação foram executados em esquemas descartáveis, com preservação das instalações operacionais.

O gate Core selado aprovou 536 testes Forge e nove scaffold, com quatro skips condicionais e lint/build Gastro aprovados. Foram aprovados 64 testes focais, sete cenários PostgreSQL isolados, 18 testes das ferramentas e typecheck/lint focal web dos quatro produtos. As suites podem se sobrepor. A primeira execução do gate teve todas as etapas aprovadas, mas foi invalidada pela atualização do Registry durante a validação; a execução final aprovou os insumos estabilizados. O preflight observou quatro bancos distintos, catálogos alinhados e 51 divergências físicas revisadas sem pendências de propriedade.

A matriz de segurança vigente contém 2.635 métodos montados e 6.422 especializações com zero caminhos não resolvidos. O delta reproduz exatamente a observação atual a partir da matriz anterior, armazenando 12 novas linhas, três linhas modificadas e nenhuma removida. O inventário estático atual contém 2.285 ocorrências declaradas de rota e 124 componentes observados. Foram realizadas 748 análises entre 2.402 arquivos, com 1.654 reaproveitamentos (68,86%). O plano isolado de dois pacotes produziu uma única instrução DML em lote, e a reexecução idêntica manteve `updated_at`. A comparação de operações não mede consumo de tokens.

Cobertura vigente **83/104 (79,8%)**, com 21 sub-requisitos restantes. Treze são predominantemente determinísticos (61,9%), seis mistos e dois externos/semânticos. A cobertura condicional permanece em 92,3%. O requisito 5.4 está validado para pacotes compostos pelo host com atualização pela distribuição versionada. Os quatro ambientes usam o adaptador legado; o writer editorial experimental mantém a autorização restrita para o fluxo de ativação.

[Evidências de instalação](<GOAL_001_PLUGIN_INSTALLATION_EVIDENCE.json>) · [Delta de segurança](<GOAL_001_PLUGIN_INSTALLATION_ROUTE_DELTA.json>) · [Contratos de fonte](<GOAL_001_PLUGIN_INSTALLATION_CONTRACT_INVENTORY_EVIDENCE.json>) · [Gate](<GOAL_001_PLUGIN_INSTALLATION_GATE_RECEIPT.json>).

Os registros internos de conhecimento foram reconciliados nas revisões 3 de `shared/plugin-lifecycle-discovery`, 6 de `shared/architecture-registry-and-scaffold`, 7 de `shared/deterministic-efficiency` e 4 de `shared/scaffold-inventory`. [Recibo KR](<GOAL_001_PLUGIN_INSTALLATION_KR_RECEIPT.json>).


## GOAL - 001 — Conhecimento funcional por produto (2026-12-18)

Core 1.19.113 e UI 1.4.152. O CLI catalog --functional consolida funcionalidades declaradas, dependências e contratos de cada ambiente, relaciona fontes com hashes e verifica regras funcionais revisadas. Foram observadas 165 ocorrências de plugins instalados, 147 ativos, 89 tipos de registros, 68 ações e 22 regras revisadas, todas vigentes. O inventário reproduz 6.422 especializações da matriz HTTP anterior a partir do delta verificável. Os quatro catálogos estão em Data Doc/Functional Catalog/, com quatro registros de conhecimento revisados na revisão 3.

O OKE e o Context Runtime recuperam somente catálogo e resumo com autoridade de revisão vigente e escopo do produto. A recuperação SQLite retornou resultados próprios nos quatro ambientes e zero resultados estrangeiros. O Context Bridge conserva a proveniência da revisão e rejeita referências cuja fonte mudou. A política está ativa no Forge e no Workspace; Rumo e Gastro foram verificados com fontes locais reais e autorização isolada, mantendo sua configuração operacional.

O preflight observou quatro bancos distintos, quatro catálogos alinhados e 51 divergências de propriedade revisadas sem pendências. Aprovação de 538 testes Forge, 9 de scaffold, lint/build Gastro, 90 testes focais canônicos, 30 em cada uma das três projeções e 41 testes de ferramentas. Suítes podem se sobrepor. O gate registra o fingerprint e o commit-base da árvore validada antes da publicação Git. Foram verificadas 212 referências com 121 leituras únicas, redução de 42,92%; a recuperação seletiva encurtou 165.603 bytes de materiais candidatos para 9.017 bytes entregáveis, redução de 94,56%. A segunda captura reaproveitou os quatro catálogos sem regravação. Não há medição faturável de tokens.

Cobertura vigente **85/104 (81,7%)**, 19 sub-requisitos pendentes, 12 predominantemente determinísticos, 5 mistos e 2 externos/semânticos. Cobertura condicional de 93,3%. Validados os requisitos 15.5 e 39.2. A ampliação de consumidores, governança de histórico e relações semânticas continua nas pendências da matriz.

[Evidências funcionais](<GOAL_001_FUNCTIONAL_CATALOG_EVIDENCE.json>) · [Contrato arquitetural](<GOAL_001_FUNCTIONAL_CATALOG_CONTRACT_INVENTORY_EVIDENCE.json>) · [Registros revisados](<GOAL_001_FUNCTIONAL_CATALOG_KR_RECEIPT.json>) · [Gate](<GOAL_001_FUNCTIONAL_CATALOG_GATE_RECEIPT.json>).

Registros compartilhados revisados na versão atual: arquitetura (7), eficiência (8), governança de contexto (2) e scaffold (5). [Recibo KR](<GOAL_001_FUNCTIONAL_CATALOG_SHARED_KR_RECEIPT.json>).


## GOAL - 001 — Conhecimento de demandas e dependências (2026-12-18)

Core 1.19.118, Cards 1.2.18 e UI 1.4.152. O plugin Cards fornece observações ao Project Registry por contrato opcional composto pelo Workspace. A fonte inclui revisões de demanda e dependências, critérios da faceta desenvolvimento com hash validado e referências de execução histórica do próprio ator e projeto. A leitura usa o controle de acesso vigente, exclui caminhos que passam por cartões inacessíveis e limita corpos ao produto e Grupo autorizados. Vínculos explícitos com outros produtos do mesmo Grupo conservam identidade e revisão. Vínculos informativos são folhas. As relações de domínio entram no Context Graph e preservam ciclos contextuais sem transformar essas relações em pré-requisitos acíclicos do compilador.

A rota real de impacto do Workspace respondeu HTTP 200 para uma demanda configurada, com duas fontes de conhecimento de domínio e uma aresta. O teste PostgreSQL 18 descartável recuperou cinco nós e cinco arestas autorizadas, excluiu seis cartões, comprovou referências entre produtos, critérios versionados, execução histórica, impacto, recuperação dinâmica e rejeição de alteração de revisão ou revogação. O conjunto autorizado de vínculos fica registrado no ledger mesmo quando o orçamento omite corpos. A recuperação inicial e a busca dinâmica usam duas capturas integrais cada. A composição anterior de busca dinâmica executava três, uma redução de 33,33% nas capturas. A captura no fixture usou duas consultas de domínio, além das verificações de acesso. Nenhuma chamada de modelo foi necessária.

A arquitetura publicada passou a representar o percurso Cards → PCR → Context Graph → contexto, em 124 componentes, 229 relações e 25 fluxos. Os quatro catálogos funcionais foram atualizados para a revisão 4 com 23 regras vigentes, incluindo a nova regra de dependências no Workspace. O preflight observou bancos distintos, catálogos alinhados e 51 divergências físicas revisadas. O gate aprovou 539 testes Forge e 9 scaffold, lint/build Gastro, typecheck Workspace, 33 testes focais por projeção Workspace, Rumo e Gastro e o teste PostgreSQL descartável. Os totais de suítes podem se sobrepor.

Cobertura vigente **86/104 (82,7%)**. Restam 18 sub-requisitos, 11 predominantemente determinísticos, 5 mistos e 2 externos/semânticos. Cobertura condicional de 93,3%. Validado o requisito 39.1. A recuperação histórica completa, ampliação de consumidores e relações dos demais domínios continuam nas pendências. As alterações permanecem locais sobre o commit publicado 4c274a2.

[Evidências de demandas](<GOAL_001_DEMAND_KNOWLEDGE_EVIDENCE.json>) · [Inventário de contratos](<GOAL_001_DEMAND_KNOWLEDGE_CONTRACT_INVENTORY_EVIDENCE.json>) · [Registros funcionais](<GOAL_001_DEMAND_KNOWLEDGE_FUNCTIONAL_KR_RECEIPT.json>) · [Gate](<GOAL_001_DEMAND_KNOWLEDGE_GATE_RECEIPT.json>).

A conciliação de conhecimento compartilhado publicou as revisões 8 de arquitetura, 9 de eficiência, 3 de governança de contexto e 6 de scaffold. [Recibo KR](<GOAL_001_DEMAND_KNOWLEDGE_SHARED_KR_RECEIPT.json>). O teste PostgreSQL permanece disponível no CLI local como evidência com hash. O filtro de literais sensíveis mantém seu texto fora do índice de recuperação.


## GOAL - 001 — Autoridade editorial, publicação e conhecimento revisado (2026-12-18)

Core 1.19.123, Observabilidade 1.0.24, Cards 1.2.18 e UI 1.4.152. As versões de política editorial preservam a candidata original e derivam o envelope ativo dos eventos de aprovação e ativação explícita. A transação serializa política, avaliação, revisão e publicação pelo identificador da descoberta. A avaliação de evidência usa a identidade do run, revisão de demanda, manifesto íntegro e observação atual de arquivos/documentos do projeto. O recibo de publicação é imutável, liga proposta, revisão aprovada, política, avaliação, autor, contexto e execução. Sua recuperação vigente passa novamente por autorização, privacidade e condições atuais. Uma fonte alterada, versão de política substituída ou retirada de aprovação torna a publicação indisponível para recuperação atual, preservando histórico autorizado.

A prova PostgreSQL 18 descartável percorreu o Journal com manifesto e arquivo reais, ativação de política, aprovação por identidade distinta, publicação idempotente, consulta lexical e Context Compiler. Comprovou rejeições de conflito de ativação, revisão própria, escopo estrangeiro, fonte ou revisão alterada, revogação de política, retirada de aprovação e mutação de registro imutável. A telemetria de publicação apresenta metadados vinculados a Card/run, sem expor declaração ou motivo. Foram aprovados o teste nativo completo, 57 registros da suíte de regressão do repositório e 27 da suíte dos contratos. A regressão antiga foi conciliada com os quatro runtimes ativos e a independência de Cofre e Cards declarada na migration 245. A avaliação do mesmo arquivo com três referências efetuou uma observação de fonte, economia determinística de 66,67%. O teste descartável final executou em 1,98 s com inicialização sem sync em disco; uma execução anterior levou 24,11 s e tinha uma asserção a menos. O desempenho operacional dos bancos foi preservado.

As migrations aditivas 210, 211 e 325 foram aplicadas pelo migrador transacional versionado em Forge, Workspace e Rumo, com checksums verificados. A contagem de propostas do Journal permaneceu zero em cada banco. As tabelas de política, revisão, avaliação e publicação estão disponíveis e as consultas OAM reais passaram nos três ambientes. Gastro conservou suas políticas de produto sem IA. A migration 212, o modo participante do writer experimental, as configurações de captura e os papéis operacionais de usuário não foram alterados. Ainda é necessário compor a autoridade autenticada e o provedor de publicação nos hosts IA. O compartilhamento existente de projetos em Grupos e as permissões editoriais explícitas devem integrar a avaliação transacional de escopo. Não há propostas operacionais para uma aprovação real no momento.

O gate aprovou 539 testes Forge, 9 de scaffold e lint/build Gastro. O preflight observou quatro bancos distintos, catálogos alinhados e 51 divergências de propriedade revisadas. O Registry conserva 124 componentes, 230 relações e 25 fluxos, incluindo Discovery Review → OKE. Os quatro registros funcionais foram atualizados na revisão 5.

Cobertura vigente **86/104 (82,7%)**, com 18 sub-requisitos restantes. O requisito 15.11 conserva estado parcial por faltar a composição operacional autenticada e sua confirmação, embora o contrato e o schema estejam implementados. A revisão de fontes e o armazenamento histórico complementam os requisitos 15.7, 16.4, 39.7 e 50.13 sem encerrar seus demais consumidores. As alterações de código e documentação continuam locais sobre o commit publicado 4c274a2.

[Evidências editoriais](<GOAL_001_EDITORIAL_AUTHORITY_EVIDENCE.json>) · [Inventário de contratos](<GOAL_001_EDITORIAL_AUTHORITY_CONTRACT_INVENTORY_EVIDENCE.json>) · [Registros funcionais](<GOAL_001_EDITORIAL_AUTHORITY_FUNCTIONAL_KR_RECEIPT.json>) · [Gate](<GOAL_001_EDITORIAL_AUTHORITY_GATE_RECEIPT.json>).

A conciliação do conhecimento compartilhado registrou as revisões 9 de arquitetura, 10 de eficiência determinística, 4 de governança de contexto e 7 de scaffold. [Recibo KR](<GOAL_001_EDITORIAL_AUTHORITY_SHARED_KR_RECEIPT.json>).


## GOAL - 001 — Revisão editorial autenticada (2026-12-18)

Core 1.19.127. Forge, Workspace e Rumo compõem a mesma aplicação editorial autenticada sobre as migrations 210, 211 e 325. Há nove métodos de revisão, política, evidência e publicação em cada host, mais quatro métodos HEAD automáticos. O AccessGuard conserva a identidade e a versão da sessão usada na admissão. O host verifica permissões editoriais explícitas, quadro comum, projeto, compartilhamento dentro do Grupo, proteção de registros vinculados e mudanças concorrentes de ACL. Os provedores nativos conhecidos declaram sua compatibilidade; provedores sem essa declaração impedem a revisão. O cadastro e as transições de política revalidam autoridade na transação. Gastro conserva seu perfil sem IA.

A prova PostgreSQL descartável executou o AccessGuard, controller, políticas, avaliação do arquivo, revisão por identidade independente, publicação idempotente, retirada de elegibilidade, histórico e recuperação pelo provedor OKE efetivamente montado. No ambiente real, os três hosts IA retornaram HTTP 403 para a descoberta de teste inexistente e HTTP 401 sem sessão; Gastro retornou HTTP 404. As quatro APIs responderam HTTP 200 à saúde. Os catálogos funcionais revisão 6 registram 26 regras vigentes e zero regras obsoletas, com a matriz integral de rotas reconstruída por hash. Os quatro bancos são distintos e o preflight revisou 51 diferenças de propriedade sem pendências. O Journal permanece com captura desativada e não há propostas nos bancos reais. As credenciais, papéis e dados operacionais foram preservados. O teste positivo usa credenciais sintéticas e dados de fixture.

O gate Forge → Core passou com 539 aprovações e 4 skips no Forge, 9 no scaffold, lint/build Gastro, além de 58 aprovações da regressão PostgreSQL e uma prova integral do host. A falha de sete testes Bridge na primeira passagem decorreu de um marcador Git preexistente na raiz temporária. O gate agora detecta esse caso automaticamente e cria uma área temporária independente, eliminando essas sete falhas. No teste de evidência, três referências produziram uma observação de fonte (redução de 66,67%); nenhuma chamada de modelo foi necessária. O custo em concorrência alta dos locks de autorização ainda requer medição.

**Cobertura de sub-requisitos 87/104 (83,7%).** O item 15.11 está validado e restam 17 sub-requisitos, 11 predominantemente determinísticos, 4 mistos e 2 externos/semânticos. A cobertura condicional pela resolução das frentes determinísticas chega a 94,2%. As demais seções da matriz conservam suas pendências específicas. O Registry mantém 124 componentes, 230 relações e 25 visualizações, com Discovery Review classificado como implementado. As mudanças permanecem no checkout local, sobre o commit previamente publicado 4c274a2.

[Evidências](<GOAL_001_EDITORIAL_RUNTIME_EVIDENCE.json>) · [Delta de rotas](<GOAL_001_EDITORIAL_RUNTIME_ROUTE_DELTA.json>) · [Inventário de contratos](<GOAL_001_EDITORIAL_RUNTIME_CONTRACT_INVENTORY_EVIDENCE.json>) · [Gate](<GOAL_001_EDITORIAL_RUNTIME_GATE_RECEIPT.json>) · [Registros funcionais](<GOAL_001_EDITORIAL_RUNTIME_FUNCTIONAL_KR_RECEIPT.json>).

A conciliação do OKE registrou as revisões compartilhadas 10 de arquitetura, 11 de eficiência determinística, 5 de governança de contexto e 8 de scaffold. [Recibo KR](<GOAL_001_EDITORIAL_RUNTIME_SHARED_KR_RECEIPT.json>).


## GOAL - 001 — Observabilidade por conexão e histórico de componentes (2026-12-18)

Core 1.19.129 e Observabilidade 1.0.27. O mapa do Workspace apresenta o histórico de eventos por componente e o tráfego por relações selecionáveis do Registry. As nove fronteiras instrumentadas usam os recibos originais de compilação, entrega ao adaptador, vinculação de manifesto, respostas do Bridge e recuperação de conhecimento. São agregadas na mesma consulta, por produto, janela e escopo autorizado. Bytes ausentes permanecem nulos. O tamanho UTF-8 de material renderizado e envelopes não indica consumo faturável de tokens. A API dispõe de indicadores de fonte de tráfego e o CLI verifica relações registradas, cobertura de eventos, unicidade, privacidade e disponibilidade.

A observação autenticada de 720 horas confirmou as quatro fontes disponíveis, 195 eventos agregados e sete relações com recibos reais. O Workspace registrou 410.832 bytes de contexto elegível renderizado em oito compilações, 125.606 bytes de contexto compilado e 126.348 bytes de envelope validado em duas entregas, 3.606 bytes em duas respostas do Bridge e 11.154 bytes renderizados de recuperação relacional em duas consultas. Esses volumes pertencem a fronteiras diferentes e não são somados. A trajetória de um Card/run existente retornou 53 eventos cronológicos e as mesmas relações filtradas. As consultas autenticadas foram observadas em 260,1 ms no agregado e 64,1 ms no Card/run, sem chamadas de modelo. A instrumentação não exigiu consultas adicionais ao banco nem armazenamento de corpos.

A matriz de instrumentação identifica 124 componentes e 230 relações, incluindo 28 nós com vínculo declarado de eventos e 17 com ocorrências na janela, e nove relações instrumentadas, sete com recibos observados. Os demais componentes e relações possuem ausência de medição explícita. As 27 famílias de fontes indicam eventos, métricas, persistência e retenção sob responsabilidade do proprietário original. As evidências contextuais/editoriais são append-only e dependem de política administrativa explícita de retenção. O OAM oferece janelas de até 720 horas e amostra de até 100 eventos, atualizada a cada 10 segundos; essas janelas não representam uma exclusão de dados. A instrumentação das demais fronteiras, o consumo assistido, o custo conhecido e as lacunas de retenção operacional permanecem explícitos.

Gate Forge → Core aprovado com 539 testes Forge (4 skips), 9 scaffold e lint/build Gastro; 22 testes focais com PostgreSQL e três do verificador CLI passaram. Typecheck API Forge e Web Workspace aprovados. Os quatro catálogos funcionais revisão 7 registram 28 regras vigentes e zero obsoletas. O preflight confirmou quatro bancos distintos e 51 divergências de propriedade revisadas. O Registry mantém 25 fluxos e as relações instrumentadas exibem sua capacidade de medição no dicionário arquitetural.

**Cobertura validada 90/104 (86,5%).** Os itens 44.1 (interface do mapa interativo), 50.13 (ferramenta permanente de verificação da instrumentação) e 54.9 (documentação da observabilidade) foram concluídos nos seus escopos. Restam 14 itens, oito predominantemente determinísticos, quatro mistos e dois externos/semânticos. A cobertura condicional de fechamento determinístico permanece em 94,2%. O código atual permanece local sobre o commit publicado 4c274a2.

[Evidências de tráfego](<GOAL_001_CONNECTION_OBSERVABILITY_EVIDENCE.json>) · [Matriz de instrumentação](<GOAL_001_OBSERVABILITY_INSTRUMENTATION_MATRIX.json>) · [Inventário de contratos](<GOAL_001_CONNECTION_OBSERVABILITY_CONTRACT_INVENTORY_EVIDENCE.json>) · [Gate](<GOAL_001_CONNECTION_OBSERVABILITY_GATE_RECEIPT.json>) · [Registros funcionais](<GOAL_001_CONNECTION_OBSERVABILITY_FUNCTIONAL_KR_RECEIPT.json>).

O OKE registrou as revisões compartilhadas 11 de arquitetura, 12 de eficiência, 6 de governança de contexto e 9 de scaffold. [Recibo KR](<GOAL_001_CONNECTION_OBSERVABILITY_SHARED_KR_RECEIPT.json>).


## GOAL - 001 — Checkpoint do provedor semântico local (2026-12-18)

Core 1.19.130 introduz um provedor opcional de embeddings multilingual-e5-small quantizado, com revisão e hashes de artefatos fixados, execução CPU local, interface HTTP autenticada no loopback e cache identificado por modelo e dimensão. A migration 326 amplia as restrições de identidade e dimensão preservando os vetores existentes. Os cinco artefatos foram conferidos e o serviço temporário produziu oito vetores de 384 dimensões em 130 ms. A amostra sintética em português acertou dois de três primeiros resultados. O teste de qualidade permanece reprovado. As projeções compartilhadas, o typecheck da API Forge e três arquivos de testes focais passaram. O provedor permanece opcional, sem alteração das configurações operacionais dos produtos. A migration 326 e a integração com o banco real ainda necessitam validação. A cobertura validada permanece 90/104 (86,5%).

[Evidências do provedor semântico](<GOAL_001_SEMANTIC_RETRIEVAL_EVIDENCE.json>).

Gate Core 1.19.130 aprovado com 539 testes Forge, quatro skips, nove testes de scaffold e lint/build Gastro. O checkpoint foi preparado para publicação em main por solicitação do usuário.


## GOAL - 001 — Provedor semântico local e recuperação progressiva (2026-12-18)

Core 1.19.133. O provedor resident multilingual-e5-base quantizado (768 dimensões, revisão d59ab9a) foi instalado nativamente com quatro threads de CPU, autenticação local e fila limitada. A avaliação independente de 50 consultas sintéticas em português teve 18 aceites corretos, zero incorretos, 18 positivas abstidas e 14 consultas negativas abstidas. A avaliação HTTP completa de três conjuntos levou 5,126 s, incluindo 86 entradas. A memória observada do serviço foi 750.063.616 bytes. A política conservadora exige similaridade mínima 0,82 e margem 0,02 entre candidatos distintos, com mínimo 0,87 quando há apenas um candidato. O modelo Small anterior permanece reconhecível em histórico. Fontes públicas do modelo e hashes dos artefatos constam no recibo.

A recuperação lexical e relacional precede os embeddings reais no Context Engine e Bridge. A busca dinâmica semântica é vinculada à política capturada e conserva o corpus, a autorização por fonte e o isolamento por Grupo, projeto e ator. Bindings anteriores conservam o comportamento original. A seleção de agentes também respeita a margem mínima. A prova com PostgreSQL descartável preservou vetor do modelo anterior, comprovou 12/13 entradas evitadas em repetição (92,3%), zero na revalidação capturada, zero na busca lexical e uma entrada nova na busca semântica dinâmica com cache. O broker entregou o resultado com evidências e sem conteúdo na auditoria. O controle de compatibilidade utiliza a configuração solicitada e o agente resolvido no manifesto para autorizar o Bridge.

Migration 326 aplicada nos bancos Forge, Workspace e Rumo, com checksum e restrições verificados, mantendo as contagens preexistentes. O serviço nativo `orbit-local-embeddings` está ativo; os três adaptadores dos produtos IA passaram em uma consulta sintética (121, 27 e 20 ms). As quatro APIs responderam HTTP 200, Gastro conserva IA desativada. A ativação documental exige a permissão e catálogo explícitos. O teste não utilizou dados de clientes nem chamadas de tokens pagos. A configuração privada e os pesos ficam na máquina local.

O CLI oferece busca histórica explícita por revisão ou digest de um registro aprovado no escopo do produto, mantendo a representação histórica sem afirmar vigência atual. A consulta padrão continua usando o conhecimento vigente e o comando de compilação de contexto rejeita o modo histórico. A regressão de história e integridade da cadeia passou.

Cobertura validada **92/104 (88,5%)**, após fechar 16.2 e 16.3. Restam 12 sub-requisitos, oito predominantemente determinísticos (66,7% da fila restante) e quatro mistos. O fechamento condicional dos oito determinísticos atingiria 96,2% de cobertura. Essas proporções representam requisitos, não estimativas de esforço ou tokens.

[Evidências semânticas e de recuperação](<GOAL_001_SEMANTIC_RETRIEVAL_EVIDENCE.json>).

Gate Core 1.19.133 aprovado com 539 testes Forge, quatro skips, nove testes de scaffold e lint/build Gastro. A regressão lexical das duas filas aprovou 15 cenários, a regressão com Bridge aprovou 18 e a prova PostgreSQL/embeddings reais passou. A avaliação focal aprovou 41 cenários. Os catálogos funcionais revisão 8 contêm 31 regras vigentes e zero obsoletas. [Gate](<GOAL_001_LOCAL_SEMANTIC_GATE_RECEIPT.json>) · [Registros funcionais](<GOAL_001_LOCAL_SEMANTIC_FUNCTIONAL_KR_RECEIPT.json>).

O OKE registrou revisões 2 de recuperação semântica e DSR, 13 de eficiência, 7 de governança de contexto e 12 de arquitetura/scaffold. São quatro registros compartilhados e quatro catálogos funcionais atuais. A leitura geral identificou 18 outros registros com fontes alteradas, pendentes de revisão no restante da conciliação. [Recibo KR compartilhado](<GOAL_001_LOCAL_SEMANTIC_SHARED_KR_RECEIPT.json>).

## GOAL - 001 — Recuperação histórica versionada e reutilização determinística (2026-12-18)

Core 1.19.136. A recuperação histórica revisada oferece seleção por revisão ou digest exato no CLI, Knowledge Bridge e MCP. A API `POST /cards/:id/execution/knowledge-history` exige acesso ao projeto, `execution.read` e autorização da fonte. Permite selecionar a versão capturada de uma execução do próprio ator, inclusive Card arquivado, preservando a revisão do Card e o commit quando registrados. As declarações do histórico têm validade atual não reavaliada. A cadeia e as declarações exibidas são verificadas, com limites de tamanho e rejeição de escopo estrangeiro, alteração de conteúdo e chaves JSON ambíguas. O contexto vigente conserva sua própria revalidação. O grant de histórico do Bridge é opcional e capturado pelo host; a habilitação posterior não modifica manifests anteriores.

Forge e Workspace receberam a projeção canônica e a habilitação privada do histórico para Cards. A resposta autenticada no Workspace foi HTTP 200, com revisão 1, validade `not-revalidated` e ausência de caminho absoluto privado. A rota está montada nos quatro hosts, todos recusaram consulta sem autenticação e Rumo/Gastro recusaram engenharia por política de runtime. O caso positivo Forge foi provado em PostgreSQL descartável, incluindo autorização e recuperação vinculada ao run. Não houve alteração de regra clínica nem consulta externa, e a inspeção visual foi dispensada conforme orientação do usuário. O painel de histórico do Workspace passou no typecheck.

O cache de observações de fontes do inventário OKE evitou 221 de 560 observações de hash na medição de 28 registros (39,5%), preservando a validação por escopo e revalidação final dos resultados. Após a conciliação, uma segunda leitura registrou 580 referências, 342 observações únicas e 238 reutilizações (41,0%). Esses números representam operações de arquivo/hash observadas. Os 33 registros de regras funcionais dos quatro produtos estão vigentes, sem regras obsoletas. Quatro catálogos de conhecimento funcional avançaram à revisão 9, e quatro registros compartilhados avançaram às revisões 3, 14, 8 e 13. O inventário atual possui 10 registros vigentes e 18 com fontes alteradas que ainda exigem revisão.

Gate Core aprovado com 541 testes Forge, zero falhas, quatro skips, nove testes scaffold e lint/build Gastro. A regressão CLI aprovou 41 cenários, a suíte focal inicial aprovou 69 com dois skips, a fixture PostgreSQL de histórico passou e os typechecks API e Workspace Web passaram. As suítes podem se sobrepor. O check de projeções compartilhadas e os 25 diagramas do Registry passaram.

Cobertura de sub-requisitos **93/104 (89,4%)**, 11 parciais. Sete são predominantemente determinísticos (63,6% dos 11); o fechamento condicional desses sete atingiria 96,2%. O fluxo integrado mantém 22/22 etapas comprovadas. Das 67 seções principais, 24 estão validadas e 43 parciais. O Knowledge Bridge, reuso transversal do OKE, Context Graph e demais condições de encerramento permanecem em execução. Base Git `main` / `81d7e64`, alterações posteriores locais.

[Evidências do histórico](<GOAL_001_VERSIONED_KNOWLEDGE_EVIDENCE.json>) · [Gate](<GOAL_001_VERSIONED_KNOWLEDGE_GATE_RECEIPT.json>) · [Rotas](<GOAL_001_VERSIONED_KNOWLEDGE_ROUTE_DELTA.json>) · [Registros funcionais](<GOAL_001_VERSIONED_KNOWLEDGE_FUNCTIONAL_KR_RECEIPT.json>) · [Registros compartilhados](<GOAL_001_VERSIONED_KNOWLEDGE_SHARED_KR_RECEIPT.json>).

## GOAL - 001 — Reutilização operacional do OKE (2026-12-18)

Core 1.19.139 aprovado. Regra ARP pelo OKE comprovada em Forge/Workspace e nas duas filas; planos reais de produto e plugin com registros vigentes; Check e candidato do Integration Gate aprovados; projeção arquitetural revisada. 544 testes Forge, quatro skips, zero falhas no gate final. Cobertura 95/104 (91,3%), 9 pendências. O inventário contém 13 registros vigentes e 16 obsoletos para revisão. [Evidência](<GOAL_001_OPERATIONAL_KNOWLEDGE_EVIDENCE.json>) · [Recibo](<GOAL_001_OPERATIONAL_KNOWLEDGE_RUNTIME_RECEIPT.json>).

## GOAL - 001 — Grafo funcional e monitoramento por produto (2026-12-18)

Core 1.19.140 e UI 1.4.153 implementam entidades e relações de catálogo funcional revisado, expansão de recuperação semântica com âncora autorizada e agregados de monitoramento por produto no endpoint existente. O monitoramento autenticado e a saúde responderam HTTP 200 nos quatro runtimes. Os três ambientes com IA apresentaram agregados compatíveis com consultas independentes ao banco, e Gastro apresentou a capacidade desabilitada. Testes focais passaram em 80 cenários Forge, 29 CLI e um Web, além da checagem de tipos da API Forge. Os testes são do recorte anterior às alterações de custos do OAM em andamento. A matriz mantém o último marco integralmente conciliado de 95/104 até a revisão do grafo vigente, Registry, catálogo e gate das novas versões.

[Evidência parcial](<GOAL_001_FUNCTIONAL_GRAPH_EVIDENCE.json>).

A revisão complementar dos recibos estimados de custo do Model Router corrigiu a tipagem do contrato compartilhado de observabilidade (1.0.30). O typecheck estrito isolado do contrato e o check de projeções passaram. A moeda e a cobrança real permanecem desconhecidas; a aprovação integral do OAM por Card/run ainda depende de evidência operacional.


## GOAL - 001 — Grafo funcional e observabilidade contextual (2026-12-18)

Core 1.19.142, UI 1.4.154 e Observability 1.0.30. O grafo vigente de quatro produtos reúne 207 entidades e 424 relações (Forge 74/151, Workspace 48/101, Gastro 38/74 e Rumo 47/98) com fontes, regras e dependências revisadas. A consulta real do Workspace comprovou 53 nós e 106 arestas após composição com as fontes autorizadas, oito caminhos de impacto e rejeição de identificador estrangeiro (404). O catálogo estruturado exigiu leitura especializada de até 1 MB vinculada ao hash revisado e sem aumento do limite de leitura agentiva. Revisões funcionais 13, 42 regras vigentes, zero obsoletas. A recuperação semântica expande por arestas com revalidação de âncora e uma única consulta ao mecanismo semântico.

Os quatro endpoints de monitoramento e saúde responderam HTTP 200. O Workspace registrou 5 execuções determinísticas e 328 assistidas na janela observada, e Rumo apresentou 3 operações de IA com tokens medidos. Os agregados coincidiram com consultas independentes por banco. Gastro apresentou IA desabilitada. O OAM federado apresentou as quatro origens disponíveis, 17 eventos reais no recorte assistido e ausência explícita de estimativas capturadas no histórico operacional. Teste com tabelas temporárias PostgreSQL e rollback comprovou os recibos conhecidos e nulos, filtro por execução e negação de escopo externo nos quatro adaptadores. A unidade e moeda permanecem indeterminadas quando não declaradas.

Gate Core aprovado com 548 testes Forge, zero falhas, quatro skips, nove testes de scaffold, lint e build Gastro. Quatro typechecks Web e o teste focal de agregados Web aprovados. A projeção Registry reúne 124 componentes, 243 relações e 25 fluxos. A regeneração do catálogo observou 284 referências e 145 leituras únicas, poupando 139 observações (48,9%); a contagem refere-se a operações de fonte. O monitoramento classifica modos na consulta de filas existente.

Cobertura **98/104 (94,2%)**, 6 parciais, dos quais cinco predominantemente determinísticos (83,3%). A conclusão condicional dos cinco alcançaria 99,0%. 27/67 seções principais plenamente validadas, 22/22 etapas integradas. Restam regressão global, recuperação progressiva e documentação de fechamento. A revisão das fontes mutáveis do OKE continua; limites de histórico e de integrações externas permanecem documentados.

[Evidência](<GOAL_001_FUNCTIONAL_GRAPH_EVIDENCE.json>) · [Gate](<GOAL_001_FUNCTIONAL_GRAPH_GATE_RECEIPT.json>) · [Registros funcionais](<GOAL_001_FUNCTIONAL_GRAPH_FUNCTIONAL_KR_RECEIPT.json>).

A conciliação compartilhada deste marco publicou sete revisões, inclusive `shared/architecture-registry-and-scaffold` revisão 16 vigente. O inventário de 29 registros contém 14 vigentes e 15 com fontes alteradas a revisar. [Recibos compartilhados](<GOAL_001_FUNCTIONAL_GRAPH_SHARED_KR_RECEIPT.json>).

### Início da regressão integral

A primeira execução global do CLI registrou 195 aprovações, 26 falhas, dois cancelamentos e um skip. Diagnóstico: ausência de binários PostgreSQL 16 no host, Node sem carregador TS e diretório temporário incompatível com as provas de coordenação física Git. O teste de identidade também esperava a antiga declaração inline e foi atualizado para verificar a declaração no módulo `runtime-identity.ts` e sua reexportação. O reteste usa Node 24, TSX, `/var/tmp` e PGDG 16.14 extraído temporariamente. Em duas inicializações descartáveis comparáveis, `initdb` levou 18,43 s e `initdb --no-sync` 0,77 s (95,8% de redução observada em uma comparação; sujeito à carga de disco). O parâmetro foi aplicado exclusivamente a sete harnesses temporários que já utilizavam `fsync=off`. As suites CLI e API/integração dos quatro produtos estão em execução. A segunda usa cluster PostgreSQL 18 descartável em socket Unix exclusivo, com bases separadas por produto e tipo de teste. O gate anterior permanece como evidência do marco 1.19.142; após as alterações de harness e fechamento da recuperação progressiva ocorrerá validação final do fingerprint.

### Recuperação progressiva e publicação intermediária (2026-12-18)

Core 1.19.149, UI 1.4.156 e Observability 1.0.31. A fila pode criar novas tentativas correlacionadas, partir de diagnóstico tipado, escalar modelo ou especialista autorizado e encerrar no limite com intervenção. A prova PostgreSQL local de quatro tentativas e a prova do proprietário remoto passaram isoladamente. A interface acompanha o run filho. O componente de recuperação foi integrado ao contrato e às projeções de observabilidade.

A regressão API anterior às últimas correções contou 2.070 aprovações, oito falhas e 26 skips em 2.104 testes; as suites Rumo e Gastro Oceânica passaram. As fixtures Forge e Workspace foram ajustadas e aguardam reteste. O CLI de regressão oferece planejamento determinístico, isolamento de bancos descartáveis, execução sequencial e recibos por etapa. O check de projeções compartilhadas passou. O gate Core 1.19.142 permanece histórico. A matriz conserva 98/104 até concluir as evidências restantes.

[Evidência de recuperação](<GOAL_001_RECOVERY_EVIDENCE.json>) · [Regressão](<GOAL_001_GLOBAL_REGRESSION_EVIDENCE.json>).

## GOAL - 001 — Recuperação progressiva e conciliação de conhecimento (2026-12-18)

Core 1.19.150, UI 1.4.156 e Observability 1.0.31. Na prova PostgreSQL real descartável, a fila percorreu quatro tentativas correlacionadas: falha de verificação, nova tentativa com o agente principal, escalonamento de capacidade do modelo, especialista autorizado e intervenção ao atingir o limite. O proprietário de execução Workspace despachou a tentativa filha pelo contrato remoto e preservou a intervenção terminal. Os executores e o catálogo de modelos foram simulados, mantendo as filas, persistência e políticas reais.

O OAM passou 16 testes, incluindo a nova projeção de recuperação. As quatro projeções nativas foram exercitadas em PostgreSQL temporário, com três eventos por produto, filtro por identidade da execução, proteção de escopos e omissão de diagnóstico privado. A leitura autenticada das quatro origens também passou, com 29 dos 124 componentes ligados diretamente a eventos, 17 com eventos observados na janela, nove das 246 relações instrumentadas e sete com recibos observados. A recuperação ainda não teve evento operacional na janela consultada. O catálogo funcional dos quatro produtos foi revisado novamente, com 44 regras vigentes e revisão 14 nos quatro registros.

O comparador de eficiência aceita as unidades de observação já existentes e preserva redução indeterminada quando a baseline é zero. O registro completo de 27 medições passou; a comparação isolada da inicialização PostgreSQL observou 95,82% menos tempo (`18,43 s → 0,77 s`), sujeita à carga local. O CLI permanente de regressão captura o fingerprint das fontes, usa banco descartável em socket Unix e gera recibos por etapa. No primeiro reteste do Forge, 478 testes unitários e 16 OAM passaram, com uma falha de fixture de configuração do backup e três ocorrências de lint na tipagem do teste de recuperação. A fixture agora usa os dois arquivos de ambiente sintéticos e as projeções do teste foram tipadas e sincronizadas. A regressão integral está em execução.

Cobertura atual **99/104 (95,2%)** dos sub-requisitos, com cinco parciais e 100% da fila restante predominantemente determinística; 27/67 seções principais validadas e 22/22 etapas integradas. Ainda é necessário fechar a regressão, o relatório e as condições específicas das seções principais, inclusive a revisão de registros OKE com fontes alteradas. O checkpoint publicado é `main` / `a60c067`; as correções posteriores estão no checkout local.

[Evidência de recuperação](<GOAL_001_RECOVERY_EVIDENCE.json>) · [Matriz de instrumentação](<GOAL_001_OBSERVABILITY_INSTRUMENTATION_MATRIX.json>) · [Recibos funcionais](<GOAL_001_RECOVERY_FUNCTIONAL_KR_RECEIPT.json>).

Os quatro registros OKE utilizados explicitamente na configuração raiz foram reconciliados e retornaram à vigência: context-governance revisão 11, integrated-execution-read revisão 6, knowledge-reconciliation revisão 16 e deterministic-efficiency revisão 17. Inventário atual de 29 registros, dez vigentes e 19 com fontes alteradas. A regressão CLI executou 293 testes (286 aprovações, seis falhas, um skip). Cinco ocorrências envolvem a versão/hash do manifesto scaffold e uma decorre das flags específicas de fila na fixture de dependências. O gate foi bloqueado pelo manifesto. O reteste do Forge confirmou 478 aprovações unitárias e 33 de integração, zero falhas em cada suíte, com um skip por suíte; o OAM confirmou 16 aprovações. A regressão dos produtos continua em execução e a correção do scaffold e fixture será aplicada após a captura desse fingerprint. [Recibos compartilhados](<GOAL_001_RECOVERY_SHARED_KR_RECEIPT.json>) · [Regressão](<GOAL_001_GLOBAL_REGRESSION_EVIDENCE.json>).

## GOAL - 001 — Inventário arquitetural atual e correções de regressão (2026-12-18)

Contratos, versões, histórico e referências de validação mapeados individualmente nos 124 componentes. A auditoria atual registra 487 agrupamentos de dependências estáticas, 19 observações sem associação individual, 11621 declarações de fonte, 2335 rotas, 3336 declarações de schema e 240 definições de plugin. A representação conserva as ambiguidades dos módulos compartilhados e registra a fonte para os grupos. Os 25 diagramas e a projeção de 246 relações foram regenerados, com igualdade byte a byte e compilação/lint da interface Workspace aprovados. Os vínculos de telemetria reais foram verificados nas quatro origens, com 29 componentes instrumentados e 17 observados na janela, nove relações instrumentadas e sete observadas. A conclusão do requisito 40 é estrutural e não altera o estado de implementação dos componentes parciais.

Core 1.19.150 e UI 1.4.157. `core refresh-scaffold` recalcula versões e hashes do candidato existente, exige a composição declarada e mantém aprovação pelo gate independente. O reteste do scaffold, gerador, tooling e Bridge aprovou 49 cenários. Workspace passou 31 unitários, um skip, uma prova de integração real PostgreSQL com expansão de Card ativo, preservação de histórico de facetas e exclusão de arquivados e Gestão, além de typecheck e lint focais. O configurador de agentes elimina o efeito de atualização redundante e preserva a chave idempotente de execução. A sucessão de Cards passou seis provas focais. Gastro teve lint e suítes API aprovados na regressão anterior.

A nova varredura de 2.464 caminhos reutilizou 1.706 interpretações de código, com 758 análises únicas, redução de 69,24% em chamadas equivalentes de parsing. O registro cumulativo tem 28 medições válidas, separando contagens, tempo e cenários de tokens. A regressão integral do estado corrigido iniciou; seus recibos finais serão vinculados à cobertura. O requisito 40 foi validado, totalizando 28/67 seções principais, 99/104 sub-requisitos e 22/22 etapas integradas.

[Inventário atual](<GOAL_001_CURRENT_ARCHITECTURE_INVENTORY.json>) · [Evidências](<GOAL_001_CURRENT_ARCHITECTURE_EVIDENCE.json>) · [Regressão](<GOAL_001_GLOBAL_REGRESSION_EVIDENCE.json>).

### Revisão OKE e ciclo de execução (2026-12-18)

Os 29 registros OKE retornaram à vigência, com 21 revisões nesta etapa e preservação das revisões históricas. Os catálogos dos quatro produtos conservam 44 regras vigentes (Workspace revisão 15 e demais revisão 14). O grafo funcional atual apresenta 209 entidades e 570 relações. A auditoria dos contratos ARP, Model Router, Execution Orchestrator e infraestrutura de execução confirmou as estratégias, histórico, orçamento, comandos de progressão, estados persistidos e recuperação limitada. Vinte testes focais passaram, além da prova PostgreSQL de quatro tentativas e da fila remota. Os resultados de provedor real dos marcos anteriores e o diagnóstico de capacidade controlado nesta etapa foram registrados distintamente.

A regressão final do tooling aprovou 292 testes, zero falhas e um skip. Gate Core e regressão de produtos continuam em execução. Cobertura **33/67 seções principais**, 99/104 sub-requisitos e 22/22 etapas integradas.

[Auditoria do ciclo](<GOAL_001_EXECUTION_LIFECYCLE_AUDIT.json>) · [Receibos OKE](<GOAL_001_CURRENT_KR_REVIEW_RECEIPT.json>).


## GOAL - 001 — Catálogo de agentes e regressão conciliada (2026-12-18)

Core 1.19.153, UI 1.4.158. O catálogo de desenvolvimento passou a representar os 18 perfis canônicos com responsabilidade, competências, capacidades, referências às instruções, critérios e ações autorizadas. A descoberta cruza executor, ator, projeto e agente, mantendo o catálogo estático e os documentos antigos compatíveis. O limitador de requisições passa a medir a janela após os bloqueios e a indicar o último vencimento necessário quando múltiplos limites estão esgotados. Nenhuma regra de negócio Gastro foi alterada.

O CLI `regression` acrescentou os modos `--only web` e `--only supplemental`, seleção determinística de testes ainda não cobertos por scripts e Core, além de usar o PostgreSQL 16 configurado nas fixtures específicas. A seleção suplementar executou 117 casos aprovados, em vez dos 145 inicialmente enumerados que incluíam 28 casos já cobertos, uma redução observada de 19,31% nesse escopo. O reteste exclusivo Workspace executou 53 dos 163 casos web, uma redução de 67,48% em um cenário de repetição integral. Essas métricas são contagens de operações, sem estimativas de tokens cobrados.

A regressão configurada registrou 292 aprovações de ferramenta e um skip de provedor local, 2.077 aprovações API, uma falha de concorrência e 26 skips condicionais. O limiter passou nos quatro bancos descartáveis; a suíte clínica inicialmente ignorada foi executada com PostgreSQL 16. A correção final obteve 552 aprovações Core e quatro skips de política, mais nove verificações de scaffold. Os 163 testes web e 16 cenários automatizados de navegação em dois tamanhos passaram. A cobertura complementar incluiu quatro provas PostgreSQL Gastro, quatro provas Workspace de backfill e um cenário Rumo de lembretes. Os resultados são preservados por suíte para que projeções e retestes não sejam contados como provas independentes.

A matriz alcançou 41 de 67 requisitos principais validados, 101 de 104 sub-requisitos e 22 de 22 passos do fluxo integrado. Permanecem responsabilidades principais parciais, incluindo a integração de fornecedores externos sob suas condições e as revisões finais do relatório. [Recibos de regressão](<GOAL_001_GLOBAL_REGRESSION_EVIDENCE.json>) e [checkpoint versionado](<GOAL_001_AGENT_CATALOG_CHECKPOINT.json>). O inventário dos 124 componentes, 246 relações e 25 fluxos está sincronizado. Os quatro catálogos funcionais foram verificados com 46 regras vigentes.

O OKE concluiu a revisão de 17 registros adicionais e dos quatro catálogos funcionais. A consulta final confirmou 29 registros vigentes, zero desatualizados e quatro grafos de conhecimento disponíveis. [Recibo de revisão](<GOAL_001_CURRENT_KR_REVIEW_RECEIPT.json>).

## GOAL - 001 — Fronteiras de camadas e eliminação de ciclos (2026-12-18)

Core 1.19.158, UI 1.4.159. O Forge analisa deterministicamente os componentes fortemente conexos do grafo físico de imports e reexports, incluindo referências de tipos e imports deferred. O gate do Core passa a rejeitar ciclos estruturais e o OAM apresenta os indicadores do próprio inventário. Os 23 grupos originais (212 caminhos físicos) foram eliminados. A reutilização de resultados entre projeções idênticas realizou 71 análises TypeScript únicas em vez de 212, uma redução observada de 66,51% no número de análises desse escopo. A economia de tokens cobrados depende da execução e continua sem medição equivalente.

Foram extraídos contratos de backup, catálogo agnóstico de modelos, contexto de execução e composição dos executores, validação genérica de resultados de plugin, primitivas de interface e responsabilidades comuns do CLI. Os consumidores antigos preservam seus pontos de entrada e as quatro projeções foram conciliadas. O inventário registra 210 caminhos classificados por responsabilidade e 14 dependências canônicas de aplicação para implementação ainda pendentes (70 ocorrências físicas). A cobertura atual não permite concluir a homologação de todas as camadas.

Validação focal: 16 casos de catálogo, um de gate, quatro de verificação, 13 de consistência e 45 de Core aprovados nas respectivas suítes. Typecheck do API Forge e das quatro aplicações web aprovado após a última correção de tipagem. Scaffold e projeções compartilhadas conciliados. A regressão global observou 293 aprovações de ferramentas e um erro no teste de geração, 2.245 aprovações API e um timeout de fixture Gastro, 25 skips API condicionais e 163 testes web aprovados. O gate original impediu aprovação devido à validação antiga do modal, e os quatro linters identificaram o mesmo tipo importado sem uso. Os retestes corrigidos passaram: um de geração, quatro fixtures Gastro, 15 testes de contrato dos plugins, linters dos quatro produtos e gate Core final com 554 casos aprovados, quatro skips e nove verificações de composição; o gate capturou fontes estáveis. O contrato público de execução do plugin conserva prompt, identidade e metadados, excluindo os handles de atestação e Bridge. Nenhuma alteração de regra de negócio Gastro foi necessária. [Evidência e dependências pendentes](<GOAL_001_ARCHITECTURAL_BOUNDARY_EVIDENCE.json>).

O pipeline GitHub em `.github/workflows/orbit-validation.yml` foi definido para PR, main e tags. Ele usa a regressão local com PostgreSQL descartável e disponibiliza entrega Git versionada, recibo e checksums após aprovação. A sintaxe YAML foi verificada; a execução remota permanece pendente. Os quatro catálogos funcionais foram novamente consultados por inventário assinado e conciliados, com 46 regras vigentes.

O OKE reconciliou 22 registros adicionais e quatro catálogos funcionais, com 29 registros vigentes, zero desatualizados e quatro grafos verificados. Na consulta houve 805 referências autorizadas e 365 observações únicas, com 440 reutilizações de leitura no lote. [Recibo de revisão](<GOAL_001_LAYER_KR_REVIEW_RECEIPT.json>).

## GOAL - 001 — Project Context Registry, contratos de camada e integração contínua (2026-12-18)

Core 1.19.163. O PCR declara oito categorias de referências com identidade e escopo, versão da configuração, identidade Git e hash da fonte observada. Os cinco escopos de origem recuperaram 55 arquivos únicos em 82 vínculos de categoria, com deduplicação antes da seleção lexical. A comparação equivale a 32,93% menos operações de observação no cenário por vínculo. Forge e Workspace responderam pela API autenticada com 11 referências categorizadas do monorepo em cada host, Git observado e nenhum registro revisado indisponível. O scaffold de produto inclui referências de arquivos presentes, e o Workspace apresenta suas categorias no painel de impacto.

A composição dos quatro hosts foi reconciliada com portas de banco, arquivos de backup, revisão editorial e operações de execução (Git, Bridge e gateway). A auditoria agora registra zero ciclos e zero dependências proibidas nos 260 caminhos classificados por responsabilidade. O gate Core exige ambos. O inventário conserva 3.804 nós não classificados, incluindo fontes mistas e declarações, razão pela qual a revisão integral de fronteiras permanece parcial.

O gate atual do Core passou com 557 testes, quatro skips e nove verificações de composição aprovadas. A regressão do Forge passou nas dez etapas, incluindo 588 testes e dois skips condicionais. As provas focais de PCR, backup, editoria PostgreSQL e execução passaram nos respectivos recortes, assim como os typechecks Workspace e Rumo e o lint do painel Workspace. Nenhuma regra clínica Gastro foi alterada. [Evidência](<GOAL_001_PCR_BOUNDARY_EVIDENCE.json>) e [revisão OKE](<GOAL_001_PCR_KR_REVIEW_RECEIPT.json>).

O primeiro pipeline remoto, execução GitHub 50403536816 do commit `930aa57`, aprovou 38 de 39 etapas e preservou o recibo. A única falha foi na suíte tooling, com 293 casos aprovados, uma falha e um skip. Todos os testes e linters dos produtos e o gate Core passaram. A entrega foi bloqueada pelo próprio gate. A revisão acrescenta diagnóstico saneado e limitado dos casos falhos e checkout de histórico integral. [Evidência CI](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

A matriz passa a 43 de 67 requisitos principais validados, 101 de 104 sub-requisitos e 22 de 22 passos integrados. O OKE revisou 20 registros adicionais e os quatro catálogos funcionais; 29 registros estão vigentes, quatro grafos disponíveis e 46 regras funcionais verificadas. A consulta em lote observou 839 referências, com 370 leituras únicas e 469 reutilizações.

## GOAL - 001 — Executor Local, Broker e telemetria (2026-12-18)

Core 1.19.166. O plugin base `local-tools` oferece nove ações registradas com schemas, capacidade e permissões. O Workspace delega oito categorias de leitura ao Forge por contrato exato e autenticação existente. A validação executável fica no Forge com escopo de escrita autorizado; a geração por template continua integrada ao workflow. A inspeção remota confere o hash independentemente e as demais operações verificam o recibo estruturado e a autorização.

O Card de prova `a623607b-1acc-4a85-8240-e8b308cfbf18` executou as oito categorias sem chamada de modelo. A falha intencional de leitura de arquivo inexistente registrou um evento e um erro no OAM, sem resultado privado. O plugin executou dois checks de validação focal com sucesso. Os recibos persistem duração, bytes, falhas e código de saída quando observado. O inventário focal do mesmo arquivo e fingerprint reduziu a resposta JSON compacta de 11.653 para 2.583 bytes (77,83%), com as duas relações de saída e oito de entrada preservadas. Não foi realizada comparação de tokens com uma chamada de modelo.

A suíte focal passou com 26 aprovações, sete skips e nenhuma falha. O typecheck do Forge, a compatibilidade dos quatro runtimes, a verificação de ciclos/limites de camada e o plano Core atualizado passaram. O segundo CI aprovou 38 de 39 etapas; as falhas descobertas no tooling foram rastreadas até a composição das fixtures, a dependência SQL e o caminho de exemplo. A regressão local intermediária teve 295 aprovações, uma falha de scaffold desatualizado e um skip; o scaffold foi atualizado e a prova focal do plano Core passou. A execução intermediária coincidiu com edição das fontes, por isso uma regressão integral de CI da nova revisão continua necessária.

A matriz registra 45 de 67 requisitos principais validados, 101 de 104 sub-requisitos e 22 de 22 passos integrados. Evidências em `GOAL_001_LOCAL_TOOL_EVIDENCE.json` e `GOAL_001_CI_PIPELINE_EVIDENCE.json`.

## GOAL - 001 — Memória operacional, limites determinísticos, MDD e CI (2026-12-19 UTC)

O run `4ad185e4-5506-49f4-b9d0-979ce667eb76` concluiu a revisão 2 do Card de validação, recuperando cinco manifestos terminais autorizados da revisão 1. Cinco fontes de memória foram incluídas no contexto. O Luna registrou 32.103 tokens de entrada e 56 de saída, sem cache observado. O acumulado da revisão é parcial porque duas tentativas anteriores não têm medição de provedor. O OAM registrou `history_included` e a evidência de escopo verificou zero arquivos alterados.

A execução expôs e permitiu corrigir três problemas: skills gerais de implementação bloqueavam análises somente leitura; um corpus lexical elegível abortava após exceder o limite de trechos; e a verificação de escopo armazenava em memória todos os arquivos, excedendo 100 MB mesmo em leitura. Agora há omissão autorizada de skills gerais incompatíveis, seleção lexical determinística dentro do limite e hash por stream fora do escopo permitido sob coordenação. A regressão de escopo com arquivo de 105 MB aprovada detectou uma alteração indevida sem restauração destrutiva. Não houve compactação semântica adicional necessária nesse run.

O gerador MDD aceita um modelo declarativo JSON versionado. Produz definição de plugin de registros, modelo, fixture, manifesto de plugin, README e manifesto de geração com hashes. O SDK real aceitou a contribuição sintética e a ação `template-plan` do LTE executou o plano. O workflow vincula o hash do modelo ao momento da escrita; a geração não sobrescreve plugin existente.

A classificação arquitetural ampliada identificou 1.794 de 3.517 nós por papel revisado, convenção de framework ou fonte de apoio. As 360 responsabilidades especificamente revisadas e as demais fronteiras classificadas passaram com zero ciclos e violações. Permanecem 1.723 nós a revisar.

O CI GitHub `50413065819`, commit `ba8d63a`, aprovou as 39 etapas. O recibo oficial registrou tooling 296 aprovações e um skip, Core 561 aprovações e quatro skips mais nove verificações de composição. Os artefatos de entrega e recibo tiveram SHA-256 conferidos. A validação focal posterior de memória, escopo, recuperação lexical e MDD passou. O DSR atual não identificou discrepância elegível para despacho.

Evidências em `GOAL_001_CONTEXT_RUNTIME_REPAIR_EVIDENCE.json`, `GOAL_001_DOMAIN_MODEL_FIXTURE.json` e `GOAL_001_CI_PIPELINE_EVIDENCE.json`. A matriz passa a 49 de 67 requisitos principais validados, 101 de 104 sub-requisitos e 22 de 22 passos integrados.

## GOAL - 001 — Cards modulares e conciliação dos hosts (2026-12-19 UTC)

Cards 1.2.21. A edição genérica dos quatro produtos passou ao pacote `@orbit/cards-source`, com orquestração de autorização, revisão, espelhos, agendamento, recorrência, lembretes, persistência e eventos por portas do host. O Workspace conserva o autorun e a restauração explícita. Foram retiradas 382 linhas duplicadas dos hosts, adicionadas 54 linhas de adaptação e 130 linhas canônicas. A lógica genérica tem um ponto de alteração, em vez de quatro (75% menos locais de edição).

Os 25 testes de contrato, 11 testes PostgreSQL isolados e 20 testes de Tasks/Marketplace Rumo passaram. Typecheck dos quatro produtos e projeções aprovados. A fixture Nest verificou desativação de Cards e das especializações; Marketplace local permanece independente da integração externa. A cobertura principal passa a 50/67. Evidência em `GOAL_001_CARDS_MODULAR_EVIDENCE.json`.

A prova real pelo endpoint normal do Workspace incrementou o cartão sintético da revisão 2 para 3, preservou o histórico 1–3 e recusou uma segunda edição com a revisão obsoleta (HTTP 409). Recibo `GOAL_001_CARDS_LIVE_EDIT_RECEIPT.json`.

## GOAL - 001 — Cobertura principal, proveniência MDD e captura de escopo (2026-12-19 UTC)

Core 1.19.174. O planejador determinístico e o plugin base de ferramentas locais permitem selecionar `--scope main|sub`, respeitando permissões e caminhos autorizados no fluxo interno e no Forge. O recibo de execução do broker observou 50 de 67 requisitos principais validados (74,6%) e 101 de 104 subetapas antes desta revisão documental. Sete dos 17 requisitos principais parciais foram classificados como predominantemente determinísticos, oito como mistos e dois como externos ou semânticos. A cobertura principal condicional de 85,1% depende da efetiva execução e comprovação dos sete itens. Após a consolidação do resumo executivo e da evidência de validação, 103 de 104 subetapas estão validadas. Os 22 passos integrados constam validados na matriz.

A análise DA/PCE segue as referências do manifesto MDD, identifica modelo e artefatos com hashes divergentes e estende o impacto aos consumidores estáticos. A execução lê arquivos fora do escopo para cálculo de hash e retém conteúdo somente quando necessário à política de escrita. A fixture coordenada capturou 110.100.480 bytes para hash e cinco bytes de conteúdo retido no resultado. A redução de conteúdo retido na comparação da fixture é superior a 99,99%, sem inferência de RSS ou economia real de tokens. A telemetria inclui duração, bytes e quantidades de arquivos, com agregação específica no Forge e rótulos no OAM. Um recibo histórico sem as medidas permanece com ausência explícita de observação.

Validação focal: 36/36 tooling, 39/40 Core e Forge, uma execução de concorrência ignorada por ausência de DATABASE_URL, typecheck Forge e `shared check` aprovados. O broker executou ambos os escopos com código de saída zero. O teste PostgreSQL de agregação usou tabelas temporárias e rollback. As novas medidas ainda exigem um novo recibo de execução real com captura de escopo para observação fora da fixture. A rastreabilidade consta em [GOAL_001_DETERMINISTIC_MODEL_SCOPE_EVIDENCE.json](<GOAL_001_DETERMINISTIC_MODEL_SCOPE_EVIDENCE.json>) e [DETERMINISTIC_EFFICIENCY_REGISTER.json](<DETERMINISTIC_EFFICIENCY_REGISTER.json>). Nenhuma consulta adicional paga a um modelo foi necessária.

## GOAL - 001 — Orçamento por etapa e conciliação de fontes equivalentes (2026-12-19 UTC)

Core 1.19.176, UI 1.4.160 e Prompts 1.0.21. O TBM aceita `token_budget.stages`, com os campos `max_input`, `max_output` e `max_total` por etapa. A etapa integra o plano capturado. Cada limite aplicado é o menor entre a política global e a específica. O limite de tentativas e as acumulações reais/estimadas continuam vinculados à revisão ou cadeia operacional autorizada. Execução técnica, prompts normais, perguntas, retomadas e agentes operacionais usam a mesma implementação. Os planos históricos permanecem compatíveis e medidas ausentes continuam indisponíveis. As entradas de assistência genérica ainda requerem avaliação de configuração de limites.

O inventário de dependências passou a detectar grupos de fontes equivalentes sem reanalisar os arquivos já lidos. O executor local retorna cópias pertinentes ao arquivo consultado. Doze fontes canônicas passaram a governar 33 cópias previamente independentes, com comparação byte a byte contra Git para todos os alvos. Foram preservadas as especializações de cada runtime, inclusive a página de calendário clínica distinta. A redução de pontos de manutenção desta amostra é 63,64%. Restam 26 grupos de fontes idênticas fora de projeções registradas, sujeitos à revisão de propriedade. No grafo vigente, 1801 de 3532 nós de responsabilidade foram classificados, sem ciclos ou violações nas fronteiras revisadas.

Testes focais: 58/58 tooling, 34/35 orçamento/contratos (um ignorado por configuração PostgreSQL de concorrência), 12/12 spider. Typecheck das quatro APIs, compatibilidade dos plugins, `shared check` e plano do Core Scaffold aprovados. O broker real encontrou três cópias de uma política de host e zero cópias independentes do crawler já projetado. Nenhuma chamada adicional a modelo de IA. A prova completa está em [GOAL_001_STAGE_BUDGET_SHARED_EVIDENCE.json](<GOAL_001_STAGE_BUDGET_SHARED_EVIDENCE.json>).

Cobertura vigente após conciliar o mecanismo de fontes compartilhadas e atualizar a documentação: 53/67 requisitos principais (79,1%), 104/104 sub-requisitos e 22/22 passos integrados. Os 14 requisitos principais parciais incluem responsabilidades de camada, orçamento e telemetria complementares, validações condicionadas e a entrega final. Os totais têm denominadores próprios e não representam percentuais de tempo ou tokens.

## GOAL - 001 — Estado desejado V6 e convergência operacional (2026-12-19 UTC)

A especificação independente V6 sucede a V5 aprovada, preservando as portas e os requisitos de disponibilidade de telemetria e incorporando as versões canônicas autorizadas. A inspeção observou as quatro fontes operacionais e suas métricas disponíveis. O DSR executou a conciliação e a repetição da operação, ambas com zero divergências, zero ações necessárias e nenhuma escrita ou despacho. O PSR global permanece não verificado para promoção. A correção de uma divergência real de conhecimento e os testes anteriores de projeção, conflito e contrato de despacho complementam a evidência atual. A execução do mecanismo DSR está validada, e o despacho real dependerá de uma demanda elegível.

Cobertura vigente: 54/67 requisitos principais (80,6%), 104/104 subetapas e 22/22 passos integrados. A evidência consta em [GOAL_001_DSR_CURRENT_RELEASE_EVIDENCE.json](<GOAL_001_DSR_CURRENT_RELEASE_EVIDENCE.json>).

## GOAL - 001 — Camadas observáveis e atualização do registro arquitetural (2026-12-19 UTC)

O inventário ampliado de arquitetura inclui fontes e migrations. A classificação determinística reconhece 706 arquivos SQL de migrations como infraestrutura pelo papel declarado de diretório. Cinco módulos do Core receberam classificação a partir de suas responsabilidades revisadas, com propagação aos alvos equivalentes. O inventário atualizado possui 4.100 nós, dos quais 2.550 classificados e 1.550 restantes para revisão. Os gates de ciclos e de fronteiras declaradas passaram, e os 19 testes focais da ferramenta passaram. Essa cobertura possui um denominador ampliado em relação ao grafo condensado de importações. O Architecture Registry, seu dicionário e a projeção do Workspace foram regenerados, incluindo a evidência de orçamento, conciliação e estado desejado V6.

Evidência [GOAL_001_LAYER_CURRENT_RELEASE_EVIDENCE.json](<GOAL_001_LAYER_CURRENT_RELEASE_EVIDENCE.json>). A classificação por diretório das migrations registra sua responsabilidade de infraestrutura; o comportamento distribuído no SQL permanece objeto das verificações específicas dos produtos.

O pipeline GitHub [50419374280](https://github.com/igorhaf/orbit/actions/runs/50419374280), do commit `ea4ab36`, aprovou as 39 etapas. Os hashes ZIP publicados pelo GitHub e os hashes internos de `SHA256SUMS` do pacote de entrega foram conferidos. O recibo isolado é idêntico ao `validation.json` entregue. A projeção atual do registro arquitetural foi conferida por HTTP no Workspace, com 125 componentes, 247 relações e 25 visualizações, incluindo o DSR implementado. Provas em [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>) e [GOAL_001_ARCHITECTURE_CURRENT_RELEASE_RECEIPT.json](<GOAL_001_ARCHITECTURE_CURRENT_RELEASE_RECEIPT.json>).

## GOAL - 001 — Telemetria real de recursos e taxas por conexão (2026-12-19 UTC)

Observabilidade compartilhada 1.0.32. O contrato assinado das fontes agora oferece recursos atuais dos processos Node de API (RSS, heap usado e alocado, memória externa, CPU acumulada e tempo ativo) apenas em inspeções globais. O Workspace calcula CPU média entre amostras contínuas sem atribuir consumo global a um Card ou componente e invalida amostras descontínuas. As taxas por conexão são médias na janela solicitada, com volume observado parcial explicitado. A prova autenticada observou os quatro processos, exclusão das métricas globais pelo filtro de componente, seleção exclusiva de Rumo e sete conexões com recibos.

Na primeira amostra, RSS aproximado: Forge 116 MiB, Workspace 123 MiB, Rumo 163 MiB e Gastro 141 MiB. Após 35 s, RSS aproximado: 131, 135, 164 e 141 MiB, respectivamente. A CPU média observada entre essas amostras foi 0,79%, 1,55%, 0,20% e 0,06%, em porcentagem de um núcleo. São observações pontuais com os processos ativos, sem generalização para picos ou outros processos da máquina. Foram validados 21/21 testes Forge com PostgreSQL, 1/1 integração de métricas marketplace e 8/8 testes do painel. Typecheck das quatro APIs e Web Workspace e integridade de projeções aprovados. Os quatro serviços de API foram recarregados após verificar ausência de execuções em andamento e responderam aos endpoints de saúde.

Evidência [GOAL_001_RUNTIME_RESOURCE_TELEMETRY_EVIDENCE.json](<GOAL_001_RUNTIME_RESOURCE_TELEMETRY_EVIDENCE.json>). A cobertura principal permanece em 54/67 (80,6%). Os requisitos 42 e 43 ainda incluem instrumentação complementar por operação e retenção persistente. Nenhuma chamada adicional a modelo foi necessária.

## GOAL - 001 — Revisão determinística de responsabilidades por fonte canônica (2026-12-19 UTC)

A análise de dependências identifica módulos TypeScript compostos explicitamente por tipos e declarações, sem classificar módulos com implementação mista. Foram identificados mais 23 nós de declaração, totalizando 2.573 de 4.100 nós com responsabilidade conhecida no inventário arquitetural ampliado; os 1.527 restantes incluem 32 nós sem texto observado. A ferramenta agrupa 1.495 ocorrências de fonte sem papel declarado em 453 fontes distintas, apenas quando as projeções já reconhecidas têm hashes correspondentes. A redução de locais de revisão desta amostra é 69,7%, equivalente a evitar 1.042 inspeções repetidas. Essa medida de trabalho determinístico não é uma medida direta de tokens.

Os grupos são priorizados pelos proprietários e relações de dependência. O plugin base de ferramentas locais expõe o grupo da fonte solicitada, com as cópias dentro do escopo autorizado. A execução real do broker confirmou as três localizações do workflow do spider. Os gates de ciclos e fronteiras revisadas passaram e 24/24 testes tooling foram aprovados. A especificação desejada V7 permaneceu alinhada, com disponibilidade das quatro fontes e zero ações necessárias. O Core 1.19.177 e a Observabilidade 1.0.32 estão conciliados. Provas em [GOAL_001_ROLE_REVIEW_GROUP_EVIDENCE.json](<GOAL_001_ROLE_REVIEW_GROUP_EVIDENCE.json>) e [GOAL_001_RUNTIME_RESOURCE_TELEMETRY_EVIDENCE.json](<GOAL_001_RUNTIME_RESOURCE_TELEMETRY_EVIDENCE.json>).

O pipeline GitHub [50422129084](https://github.com/igorhaf/orbit/actions/runs/50422129084), referente ao checkpoint `dbd61f7`, aprovou as 39 etapas. Os dois artefatos tiveram os hashes ZIP oficiais e as somas internas verificados, com igualdade do recibo `validation.json`. A nova projeção do Architecture Registry foi conferida pelo Workspace via HTTP, com 125 componentes, 247 relações, 25 visões e o inventário atualizado de 2.573 nós classificados.

## GOAL - 001 — Planejamento compacto da revisão OKE (2026-12-19 UTC)

Core 1.19.179. O plugin base de ferramentas locais 1.1.0 oferece dez ações, nove das quais de leitura podem ser encaminhadas ao Forge pelo Workspace. A ação `knowledge-review-plan`, também acessível pelo workflow de engenharia e pela CLI `knowledge review-plan --all`, agrupa alterações por caminho, hash esperado, hash observado e estado da fonte. A compactação retorna somente referências, hashes, contagens e grupos de revisão, preservando baselines distintas e indicando truncamento. A autorização restringe o fluxo ao monorepo: um subprojeto foi recusado no broker. Os registros de conhecimento continuam sujeitos às respectivas revisões e conciliações autorizadas.

Na mesma observação de 29 registros, a consulta de revisão integral reduziu o volume de JSON de 775.710 para 18.145 bytes, equivalente a 97,66%, com os mesmos 23 registros obsoletos. Das 45 referências obsoletas por registro, 11 grupos distintos requeriam revisão de evidência, redução de 75,56% de referências repetidas. A busca verificou 1.009 referências e reutilizou 622 observações de fonte. São medidas de volume e operações, sem extrapolação para tokens efetivos de provedor.

A ação foi executada pela rota real de execução do Card técnico `a623607b-1acc-4a85-8240-e8b308cfbf18`, revisão 3, com execução `781500f8-23ec-4118-8eaa-125f2c17166c` concluída, evento OAM `local_tool_knowledge-review-plan` confirmado, sem agente/modelo selecionado ou consumo de IA. O recibo limitado do broker tem 9.481 bytes e duração observada de 434 ms. A configuração anterior do Card de teste foi restaurada. A especificação V8 permaneceu alinhada, com quatro fontes operacionais disponíveis e zero ações. Testes: 27/27 tooling, 21/21 Core e Forge com PostgreSQL, typecheck Forge, compatibilidade dos plugins, `shared check` e plano Core aprovados. Evidência [GOAL_001_KNOWLEDGE_REVIEW_PLANNER_EVIDENCE.json](<GOAL_001_KNOWLEDGE_REVIEW_PLANNER_EVIDENCE.json>).

Cobertura principal permanece 54/67 (80,6%), sub-requisitos 104/104 e fluxo integrado 22/22. A conciliação semântica de conflitos complexos e mudanças efetivas de contexto em demandas ainda exige avaliação específica.

A revisão planejada de 25 registros foi concluída, incluindo os quatro catálogos funcionais. Os 29 registros atuais do OKE estão conciliados, sem fontes obsoletas na verificação final. Recibo em [GOAL_001_KNOWLEDGE_REVIEW_PLANNER_KR_RECEIPT.json](<GOAL_001_KNOWLEDGE_REVIEW_PLANNER_KR_RECEIPT.json>). A reindexação observou 5.093 documentos, reutilizando 5.033. O pipeline GitHub [50424935802](https://github.com/igorhaf/orbit/actions/runs/50424935802), do checkpoint `beb9c66`, aprovou 39/39 etapas e os dois artefatos tiveram hashes oficiais, somas internas e igualdade dos recibos verificados.

## GOAL - 001 — Dependências de carregamento dinâmico (2026-12-19 UTC)

O dispatch do CLI passou a declarar carregadores preguiçosos com importações literais. Conferência do mapa anterior e atual preservou os 23 comandos e os 18 módulos distintos. O inventário integral passou de 9.984 para 10.002 relações, com 6.954 importações literais, 4.100 nós e zero ciclos ou violações de fronteiras revisadas. Os dois pontos de carregamento calculado observados em fontes fora de testes estão em `tools/orbit/runtime-health.mjs`, linhas 62 e 91, e exigem confirmação do caminho autorizado. O scanner registra localização sintática sem avaliar a expressão. O inventário focal e a análise de impacto reutilizam o mesmo scanner; o broker limita a resposta e o Workspace mostra a contagem no OAM. A economia determinística observada é a eliminação do mapeamento manual dos 18 destinos da tabela, sem medição de tokens efetivos.

Core 1.19.180 conciliado nos quatro runtimes. A prova do plugin real retornou os dois pontos calculados; a projeção do registro arquitetural com 125 componentes e 25 visões foi conferida por HTTP no Workspace. Testes 20/20 tooling e 3/3 executor Core, typecheck Forge e Web Workspace, compatibilidade dos quatro produtos, projeções e catálogos funcionais sem regras obsoletas. Evidência [GOAL_001_COMPUTED_DEPENDENCY_EVIDENCE.json](<GOAL_001_COMPUTED_DEPENDENCY_EVIDENCE.json>). A cobertura principal permanece 54/67, com o requisito 32 parcial por dependências indiretas, efeitos semânticos e homologação de promoção integral.

Durante a atualização dos catálogos, a omissão de `--routes` revelou uma perda de referências à matriz de rotas derivada. A matriz foi recuperada integralmente e a ferramenta passou a reutilizar a referência anterior validada por padrão. A repetição confirmou quatro catálogos reutilizados, zero regras obsoletas e igualdade das associações de rota com a baseline: Forge 645, Workspace 681, Gastro 629 e Rumo 723 métodos montados. Recibo [GOAL_001_FUNCTIONAL_ROUTE_PRESERVATION_EVIDENCE.json](<GOAL_001_FUNCTIONAL_ROUTE_PRESERVATION_EVIDENCE.json>).

A conciliação do lote revisou 15 referências em 17 novas revisões e confirmou 29 registros OKE atuais, zero obsoletos. A especificação desejada V9 teve quatro fontes e métricas disponíveis, zero divergências ou ações, sem autorização de promoção integral. [GOAL_001_COMPUTED_DEPENDENCY_KR_RECEIPT.json](<GOAL_001_COMPUTED_DEPENDENCY_KR_RECEIPT.json>).

O pipeline GitHub [50426785034](https://github.com/igorhaf/orbit/actions/runs/50426785034), do checkpoint `82d46f0`, aprovou 39/39 etapas. Os hashes ZIP oficiais, as somas internas e a igualdade dos recibos de entrega foram confirmados.

O pipeline GitHub [50428280016](https://github.com/igorhaf/orbit/actions/runs/50428280016), do checkpoint `d1a5fcc`, aprovou 39/39 etapas e os dois artefatos foram conferidos pelos hashes oficiais, somas internas e igualdade dos recibos de entrega.

## GOAL - 001 — Orçamento de assistência textual genérica (2026-12-19 UTC)

Core 1.19.182, Observabilidade 1.0.33. As entradas textuais `complete` e `completeUntrustedText` agora compartilham o Token Budget Manager. `ORBIT_AI_ASSISTANCE_TOKEN_BUDGET` aceita o mesmo JSON de limites por execução e etapa (`assist-text` e `assist-untrusted-text`). `ORBIT_AI_ASSISTANCE_OUTPUT_RESERVE` configura a reserva de saída. A reserva padrão de até 512 respeita o limite configurado; sem política os limites permanecem ilimitados. A estimativa textual considera os bytes UTF-8 do envelope efetivamente entregue, e os bytes de imagens são registrados separadamente. A medição de tokens de imagem é dependente do provedor. A execução rejeita estimativa excedida antes de iniciar o provedor e exige intervenção se a medição configurada exceder limites ou for incompleta. Os recibos acumulam turnos e mantêm separados os tokens de entrada, cache e saída. As falhas de registro continuam isoladas da geração autorizada.

A migração aditiva 327 inclui um recibo JSONB no diário existente. O adaptador de persistência é compartilhado por Forge, Workspace e Rumo; as rotas OLX, facetas e WhatsApp encaminham o ator autorizado sem persistir conteúdo sensível. O OAM agrega os recibos por janela e respeita filtros. A prova em três bancos PostgreSQL descartáveis de esquema integral observou, em cada ambiente, três operações: uma bloqueada antes do despacho, uma medida, uma sem medição e bloqueada. O agregado registrou 40 tokens de entrada, 20 de saída e 10 de cache em provedor simulado; a linha histórica manteve ausência de recibo. A mesma sequência de três solicitações sintéticas reduziu despachos de três para dois, 33,33% de operações de provedor evitadas no cenário de limite. Não houve consumo adicional de IA real. A migração foi aplicada nos três bancos operacionais após conferir o ledger, sem outras migrações pendentes. Os quatro endpoints de saúde responderam.

Foram aprovados 15 testes de orçamento em Forge (um skip de perfil), 16 em Rumo, 20 testes de wrappers em Forge (um skip de perfil), 11 em Rumo, typechecks das APIs, compatibilidade das projeções e plano Core. [GOAL_001_ASSISTANCE_BUDGET_EVIDENCE.json](<GOAL_001_ASSISTANCE_BUDGET_EVIDENCE.json>). O requisito 20 permanece parcial pelos turnos independentes do Codex App Server interativo e homologação transversal. Cobertura principal 54/67 (80,6%).

O plano de revisão OKE selecionou 17 registros afetados e a conciliação confirmou 29 registros vigentes, zero obsoletos. A especificação desejada V10 apresentou quatro fontes operacionais disponíveis, zero discrepâncias ou ações pendentes. [GOAL_001_ASSISTANCE_BUDGET_KR_RECEIPT.json](<GOAL_001_ASSISTANCE_BUDGET_KR_RECEIPT.json>).

## GOAL - 001 — Compactação determinística da assistência documental (2026-12-19 UTC)

Core 1.19.185. O subplugin OLX do Rumo declara explicitamente o perfil de assistência documental nos rascunhos de anúncio, sugestões de resposta e diagnóstico de operações. O Core seleciona sete parágrafos pertinentes do contrato canônico, preservando-os literalmente. A seleção exige runtime Rumo, chamada documental com ferramentas de execução desabilitadas e hash da versão revisada do contrato. Se a versão canônica mudar, as chamadas retornam automaticamente ao contrato integral. As demais assistências continuam usando a política integral, inclusive fluxos de engenharia e conciliação de Cards. O recibo de orçamento registra tipo de política, hashes do contrato e do texto entregue e respectivos bytes, sem persistir conteúdo protegido.

A fixture de provedor conferiu o envelope integral de 39.901 bytes e o reduzido de 4.056 bytes para a mesma instrução (62 bytes), redução de 89,83%. O contrato canônico tem 39.837 bytes e a política documental entregue tem 3.992 bytes. A medida representa bytes do contexto, sem inferência de consumo faturado ou qualidade de um modelo real. Os 21 testes Forge e 18 Rumo passaram com dois skips de perfil no Forge, incluindo a preservação do envelope integral e a verificação da entrega reduzida. A validação inicial de tipos apontou comparação incompatível de literais de runtime em um teste compartilhado; a correção conserva o skip apenas no perfil aplicável. Evidência [GOAL_001_DOCUMENT_POLICY_COMPACTION_EVIDENCE.json](<GOAL_001_DOCUMENT_POLICY_COMPACTION_EVIDENCE.json>). O requisito 21 permanece parcial em relação a compactações semânticas necessárias e respectivas evidências.

Os quatro typechecks finais passaram, após a correção do teste compartilhado. O plano OKE identificou 12 registros afetados e a revisão confirmou 29 registros atuais, zero obsoletos. A especificação V11 apresentou fontes disponíveis, zero divergências e zero ações. [GOAL_001_DOCUMENT_POLICY_COMPACTION_KR_RECEIPT.json](<GOAL_001_DOCUMENT_POLICY_COMPACTION_KR_RECEIPT.json>).

## GOAL - 001 — Orçamento de planejamento interativo e compatibilidade OAM (2026-12-19 UTC)

Core 1.19.186 e Observabilidade 1.0.36. O planejamento interativo via Codex App Server do Forge passa pelo TBM na etapa `interactive-planning`. A política de assistência já existente pode configurar limites dessa etapa. A estimativa inclui o contrato, a entrada e o histórico visível, sem inferir contexto interno do servidor. Os eventos `thread/tokenUsage/updated` são tratados como contadores cumulativos: a medição por turno só é calculada com baseline verificável, e uma baseline desconhecida permanece desconhecida. O total terminal é associado por hashes de thread e turno para recuperar a baseline em nova conexão. Valores inválidos ou reiniciados permanecem parciais ou desconhecidos. Categorias de raciocínio e escrita de cache são preservadas quando informadas pelo protocolo. Excesso observado no turno ativo solicita uma única interrupção; o recibo persistido não contém o texto da conversa.

A especificação JSON gerada pelo próprio executável configurado no Forge (Codex CLI 0.175.0) confirmou os campos do protocolo. A fixture de gateway verificou rejeição antes de `turn/start`, interrupção única, consumo observado e recibo sem conteúdo. O teste de OAM em PostgreSQL completo confirmou o agregado interativo e distinguiu medição pendente de bloqueio. A prova foi realizada com transporte simulado, sem chamada real de IA. A conclusão de um turno externo real e o escalonamento transversal permanecem pendentes no requisito 20.

O pipeline [50430050454](https://github.com/igorhaf/orbit/actions/runs/50430050454), do commit `1a3e146`, teve 38/39 etapas aprovadas; `forge-oam` apresentou uma falha no teste de filtragem e classificação. O helper havia passado a exigir colunas de metadados em uma relação que só fornecia `card_id` e `run_id`. A assinatura agora preserva consumidores anteriores e as fontes OAM completas solicitam explicitamente o filtro de assistência. Reexecução local em PostgreSQL descartável aprovou 18/18 testes OAM e o conjunto completo teve 30/32 aprovados, zero falhas e dois skips de perfil. O recibo oficial da falha e o hash do artefato foram preservados. [GOAL_001_INTERACTIVE_PLANNING_BUDGET_EVIDENCE.json](<GOAL_001_INTERACTIVE_PLANNING_BUDGET_EVIDENCE.json>).

O plano OKE selecionou 18 registros afetados. A revisão confirmou 29 vigentes e zero obsoletos, catálogos sem regras obsoletas, quatro fontes OAM disponíveis e especificação V12 sem divergências ou ações. [GOAL_001_INTERACTIVE_PLANNING_BUDGET_KR_RECEIPT.json](<GOAL_001_INTERACTIVE_PLANNING_BUDGET_KR_RECEIPT.json>).

## GOAL - 001 — Declaração de dependências por configuração de runtime (2026-12-19 UTC)

Core 1.19.187. O diagnóstico runtime-health reutiliza um contrato de caminhos de módulos compartilhado com o analisador. As duas chamadas calculadas observadas anteriormente têm cinco possíveis destinos existentes: módulo de equivalência de migrações dos quatro runtimes e modelo do registro Workspace. As arestas conservadoras incluem o tipo `configured-module`, distinto de importações literais na auditoria de ciclos. O impacto da alteração de `migration-equivalence.ts` selecionou `runtime-health.test.mjs` e mostrou a relação causal. Candidatos ausentes ou não autorizados permanecem sujeitos a revisão, e o broker limita as listas e sinaliza truncamento. A investigação manual de duas chamadas sem candidatos declarados passa a zero nesse inventário; isso não mede tokens reais.

O inventário atualizado contém 4.110 nós, 10.036 relações, 2.578 papéis classificados e zero ciclos ou violações de fronteiras revisadas. O diagnóstico operacional, por meio dos carregadores normais, confirmou os quatro serviços disponíveis, identidades válidas, bancos distintos, ledgers de migração alinhados e registro de produtos alinhado. O PSR permanece `NOT_VERIFIED` para promoção integral. Foram aprovados 23/23 testes tooling, os gates de compatibilidade, projeções, plano Core e a execução real do broker. [GOAL_001_CONFIGURED_MODULE_DEPENDENCY_EVIDENCE.json](<GOAL_001_CONFIGURED_MODULE_DEPENDENCY_EVIDENCE.json>). O requisito 32 ainda demanda interpretação semântica de efeitos comportamentais e homologação de promoção integral.

A conciliação das 14 referências afetadas confirmou 29 registros vigentes, zero obsoletos e quatro catálogos sem regras obsoletas. O Forge API e Workspace Web passaram no typecheck. A especificação V13 manteve fontes disponíveis e zero discrepâncias ou ações. [GOAL_001_CONFIGURED_MODULE_DEPENDENCY_KR_RECEIPT.json](<GOAL_001_CONFIGURED_MODULE_DEPENDENCY_KR_RECEIPT.json>).

## GOAL - 001 — Separação das políticas puras de domínio (2026-12-19 UTC)

Core 1.19.188. As regras de exposição de capacidades de runtime, detecção de solicitações e resultados de código e políticas de integração foram extraídas para `domain/runtime-capabilities.ts`, sem importação de framework, banco ou infraestrutura. A fachada `execution/runtime-code-policy.ts` mantém as 18 funções públicas, os mesmos bloqueios, mensagens e exceções NestJS, além dos argumentos do adaptador Codex. A validação de identificadores foi extraída para `domain/identifiers.ts`; os módulos de domínio de seleção e roteamento de agentes deixaram de depender do módulo misto `security.ts`. A fachada anterior continua exportando os mesmos identificadores para os demais consumidores. Serviços de backup e registro de projetos usam diretamente as funções puras pertinentes. Os hooks de disponibilidade de plugins e estilos de acesso da UI foram revisados como apresentação, preservando o cliente API misto para investigação posterior.

A revisão de fontes canônicas registra 2.598 de 4.120 nós classificados, ante 2.578 de 4.110. São dez novos nós de módulos puros e dez projeções de dois módulos UI revisados, com 1.490 fontes observadas sem responsabilidade explícita agrupadas em 453 fontes distintas e 32 nós sem texto observado. Zero ciclos e violações de fronteiras revisadas. Os perfis Forge e Gastro aprovaram 27/27 testes cada, incluindo regras de capacidade, seleção de agente, roteamento, decisão de execução e backup. Os quatro typechecks passaram, assim como compatibilidade e projeções. [GOAL_001_DOMAIN_POLICY_SEPARATION_EVIDENCE.json](<GOAL_001_DOMAIN_POLICY_SEPARATION_EVIDENCE.json>). A regra funcional foi preservada, com referências de fonte atualizadas. O requisito 4 continua parcial por fontes mistas e adaptadores ainda sem auditoria completa.

A conciliação produziu 20 revisões, incluindo duas revisões intermediárias do Forge preservadas no histórico, com 29 registros vigentes e zero obsoletos. O catálogo funcional do Forge foi atualizado após a correção do lint. A revisão OKE da arquitetura permaneceu vigente. [GOAL_001_DOMAIN_POLICY_SEPARATION_KR_RECEIPT.json](<GOAL_001_DOMAIN_POLICY_SEPARATION_KR_RECEIPT.json>).

A execução oficial 50432544186 de `636349f` aprovou 38 de 39 etapas, inclusive Forge-OAM 18/18, e falhou no lint do Forge por uma variável descartada sem uso. A correção seleciona explicitamente os cinco campos públicos do recibo. Lint API e Web reaprovados localmente. O ZIP oficial da regressão foi conferido por SHA-256 e CRC. A entrega desta execução foi omitida pelo CI devido à falha. [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

## GOAL - 001 — Contadores de leitura e reaproveitamento no OAM (2026-12-19 UTC)

O Forge agrega sete contadores a partir de recibos persistidos válidos de inspeção de arquivos, inventário de dependências e plano de revisão OKE. O Workspace apresenta os rótulos dos contadores no painel existente. A prova operacional consultou o OAM autenticado na janela de 720 horas, retornando quatro fontes disponíveis, 19 eventos de ferramentas, 621 bytes lidos em três inspeções, 5.298 análises reaproveitadas de 7.626 (69,47%) e 622 observações reaproveitadas de 1.009 (61,65%). As contagens comparam o total de trabalho observado ao efetuado sem duplicação. Não houve chamada paga de IA. O teste de PostgreSQL descartável rejeitou medições inválidas e manteve o filtro de Card/run; 31 de 33 testes passaram, dois foram omitidos por perfil e não houve falhas. Lint focal e typecheck dos dois hosts passaram. I/O físico e custos de CPU por operação permanecem sem medição, de modo que os requisitos 42 e 43 continuam parciais. [GOAL_001_TOOL_RESOURCE_OBSERVATION_EVIDENCE.json](<GOAL_001_TOOL_RESOURCE_OBSERVATION_EVIDENCE.json>).

Sete registros foram revisados, 29 permanecem vigentes e zero obsoletos. Os quatro catálogos têm zero regras obsoletas, os gates de ciclos e fronteiras continuam aprovados e os 25 fluxos do registry estão sincronizados. [GOAL_001_TOOL_RESOURCE_OBSERVATION_KR_RECEIPT.json](<GOAL_001_TOOL_RESOURCE_OBSERVATION_KR_RECEIPT.json>).

A regressão oficial 50434711273 de `8397d95` aprovou 38/39 etapas, incluindo o lint Forge corrigido. A etapa Core foi bloqueada pelo verificador de compatibilidade que ainda buscava as duas listas de IDs canônicos na fachada antiga. Reproduziu-se essa falha localmente e alterou-se a referência para `domain/runtime-capabilities.ts`, com os mesmos critérios. A verificação integral `core verify --run` reaprovou sete comandos, incluindo compatibilidade, projeções, ciclos, contratos, testes isolados, lint e build Gastro. O recibo de aprovação Core foi regenerado para 1.19.188. O ZIP oficial do CI foi conferido por SHA-256 e CRC. [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

## GOAL - 001 — Equivalência de conhecimento e versionamento seletivo do PCE (2026-12-19 UTC)

Core 1.19.189. A consulta de consistência compara o material efetivo da cadeia histórica e do registro vigente, incluindo categoria, autoridade, afirmações ordenadas e referências de fonte e contexto, com hash canônico. Recibos puramente documentais de entrega podem mudar sem gerar nova revisão técnica quando esse material coincide. A evidência é calculada durante a leitura já autorizada do histórico OKE, e vinculada aos digests da baseline e do registro observado. Os manifestos capturados permanecem íntegros. Diferenças efetivas de referências ou afirmações exigem revisão autorizada; fonte indisponível bloqueia a conciliação. O Workspace exibe conteúdo equivalente quando comprovado.

Em PostgreSQL descartável, o fluxo real de serviço e migrações do Forge e do Workspace preservou duas vezes por host a versão de Desenvolvimento nas alterações de recibo; duas alterações efetivas por host avançaram de 1 para 3, mantendo Gestão e revisão-base em 1. Foram aprovados três testes de integração, vinte testes do host OKE, o gate completo do Core e os typechecks dos hosts. Os quatro catálogos permanecem sem regras obsoletas. O V15 apresentou zero discrepâncias e ações com quatro fontes OAM disponíveis; PSR ainda não verifica promoção integral. A interpretação semântica de textos distintos permanece uma lacuna do requisito 9. [GOAL_001_PCE_KNOWLEDGE_EQUIVALENCE_EVIDENCE.json](<GOAL_001_PCE_KNOWLEDGE_EQUIVALENCE_EVIDENCE.json>).

Dezenove registros foram reconciliados e os 29 registros OKE permanecem vigentes, sem obsoletos. Na demanda sintética de prova existente no Workspace, o PCE confirmou hash de material diferente e realizou a revisão técnica 2→3. A repetição do pedido foi idempotente, o contexto ficou vigente, o hash de conteúdo da faceta permaneceu igual e Gestão e revisão-base ficaram em 1. A consulta ao outro Card, sem conhecimento selecionado, retornou vigente. [GOAL_001_PCE_KNOWLEDGE_EQUIVALENCE_KR_RECEIPT.json](<GOAL_001_PCE_KNOWLEDGE_EQUIVALENCE_KR_RECEIPT.json>).

A execução oficial 50436655828 de `730280d` aprovou 39/39 etapas de validação e produziu a entrega versionada. Foi conferido o SHA-256 dos dois ZIPs oficiais, CRC dos arquivos, checksums internos do pacote e equivalência do `validation.json` ao recibo da regressão. A evidência comprova a versão exata publicada. [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

## GOAL - 001 — Context Compactor validado, modelo local e observabilidade (2026-12-19 UTC)

Core 1.19.191 e Observability 1.0.37. O compactor conserva a seleção normal e preenche apenas o orçamento restante com parágrafos opcionais de conhecimento autorizado. Primeiro aplica recorte lexical determinístico. Quando o recorte não encontra material útil e há capacidade, o ranking semântico declarado no catálogo seleciona trechos literais, com posições, hashes, modelo e vínculo ao contexto. O replay verifica a captura e não chama o modelo novamente. Regras obrigatórias, dependências, conteúdo estruturado e demais blocos já entregues são preservados. O cache de embeddings da compactação tem coleção própria, preservando as entradas de recuperação semântica.

A composição real do ContextBuilder com o E5 local e PostgreSQL descartável selecionou um parágrafo relevante, reduzindo o bloco de 955 para 181 bytes estimados (81,05%). O manifesto inteiro reduziu de 42.221 para 40.866 bytes estimados (3,21%). Foram duas requisições ao provedor local e zero no replay. O manifesto persistido e o SQL OAM registraram um bloco semântico e uma seleção semântica. A consulta autenticada ao OAM do Workspace retornou os quatro provedores disponíveis e 17 eventos históricos sem redução adicional. Os oito contadores incluem método, volumes e tentativas conhecidas. Passaram 27 testes do compilador, 32 de observabilidade/orçamento (dois skips por perfil), o Core integral, typechecks dos hosts e lint focal. O V16 apresentou zero discrepâncias e ações. O requisito 21 passou a VALIDADO, elevando a cobertura principal para 55/67 (82,1%). Os requisitos 42 e 43 ainda conservam lacunas de retenção e métricas específicas de outros componentes. [GOAL_001_CONTEXT_COMPACTOR_EVIDENCE.json](<GOAL_001_CONTEXT_COMPACTOR_EVIDENCE.json>).

A regressão oficial 50438147873 de `42ffd32` aprovou 39/39 etapas e produziu a entrega; os SHA-256 dos ZIPs, CRC, checksums internos e equivalência do recibo de validação foram conferidos. [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

Vinte e cinco registros foram revisados, com 29 vigentes e zero obsoletos; as 88 verificações de referências afetadas foram agrupadas em 27 revisões únicas de fonte. O mapa arquitetural foi servido por HTTP com o nó CP implementado, ligação às métricas OAM e 25 fluxos sincronizados. [GOAL_001_CONTEXT_COMPACTOR_KR_RECEIPT.json](<GOAL_001_CONTEXT_COMPACTOR_KR_RECEIPT.json>).

## GOAL - 001 — Fila durável do Prompt Engine (2026-12-19)

O plugin `@orbit/prompts-source` 1.0.24 concentra o despacho dos comentários em `card-prompt-queue.ts`, consumido pelos hosts Forge, Workspace e Rumo. O acesso, a composição técnica, a seleção do provedor e a persistência do resultado continuam sob os contratos dos respectivos hosts. O despachante reúne chamadas simultâneas por cartão, usa lock consultivo não bloqueante, limita a preparação simultânea conforme o pool e libera a conexão ao registrar o run. A manutenção exclui trabalho ativo ou pausado e repete a varredura em cinco segundos. A chave persistida `orbit-comment:<id>` permite recuperar sucesso, pergunta pendente, cancelamento e erro sem relançar a execução. Os jobs legados recuperáveis conservam a retomada por antiguidade, sob lock.

Em uma comparação executável de 101 gatilhos concorrentes, a lógica de baseline iniciou 101 ciclos de despacho e a nova iniciou um (99,01% de redução nessa operação). A prova com PostgreSQL descartável confirmou sete cenários de concorrência, pausa, recuperação e liberação do lock. Quatro casos unitários passaram em cada um dos três hosts (12 execuções), os 14 testes de workers passaram, assim como lint e typecheck dos três hosts. Os gates de projeção, ciclos e fronteiras passaram. Não houve chamadas pagas em nenhuma dessas provas. A cobertura principal permanece 55/67 (82,1%), com o requisito 46 parcial pela homologação externa histórica do MCP e pelas rotinas de execução ainda pertencentes aos hosts. [GOAL_001_PROMPT_QUEUE_EVIDENCE.json](<GOAL_001_PROMPT_QUEUE_EVIDENCE.json>).

Foram revisados nove registros técnicos e quatro catálogos funcionais. Os 29 registros estão vigentes, sem fonte alterada pendente. O DSR V17 observou quatro fontes e zero discrepâncias e ações, mantendo a promoção indisponível por PSR ainda não verificado. Os 25 fluxos do Architecture Registry foram sincronizados e o arquivo servido pelo Workspace apresentou o mesmo SHA-256 da projeção local. [GOAL_001_PROMPT_QUEUE_KR_RECEIPT.json](<GOAL_001_PROMPT_QUEUE_KR_RECEIPT.json>).

A regressão oficial [50440130107](https://github.com/igorhaf/orbit/actions/runs/50440130107) do commit `438cd78` concluiu 39/39 etapas, fontes preservadas e entrega gerada. Os hashes oficiais dos ZIPs, CRC, os dois hashes internos de `SHA256SUMS` e a igualdade de `validation.json` com o recibo foram verificados. [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

## GOAL - 001 — Histórico de recursos com retenção (2026-12-19)

O pacote `@orbit/observability-source` 1.0.39 passou a coletar RSS e CPU do processo, bytes físicos e lógicos de `/proc/self/io` no Linux, e contadores de cache de blocos do PostgreSQL. A tabela própria `runtime_resource_samples` recebe uma amostra por processo a cada cinco minutos, com chave de deduplicação, expiração de 30 dias e remoção em lotes de até 1000 registros por coleta. Os deltas exigem amostras conhecidas, monotônicas, do mesmo processo e dentro da janela, com distância máxima de quinze minutos. O histórico, cache de banco e I/O são globais por produto. As consultas por demanda, componente, agente e modelo não recebem essas medidas. As APIs são compatíveis com a ausência do histórico durante transições de versão.

A migration 328 era a única pendente nos quatro bancos e foi aplicada sem alterar tabelas de negócio ou auditoria. Os supervisores recarregaram as quatro APIs. A consulta autenticada confirmou HTTP 200 e histórico, I/O e cache nos quatro produtos, com nove amostras e quatro intervalos reais de I/O conhecido. O verificador permanente confirmou cobertura completa de histórico das quatro fontes. A fixture de PostgreSQL comprovou deduplicação, recuperação de deltas, ausência de atribuição global a Cartões, retenção e ciclo de vida. O teste integrado OAM aprovou 24/24 casos com esquema completo descartável. Os demais testes unitários, lint, typechecks e gates de ciclo, fronteira e projeção passaram. O cache de consultas por janela reuniu 101 solicitações concorrentes em uma leitura SQL, em comparação com uma leitura por solicitação sem cache. Isso representa 99,01% na operação equivalente, sem estimar economia de tokens.

O painel Workspace apresenta os contadores e histórico real. Os requisitos 42 e 43 continuam parciais por falta de métricas de recursos por operação, cache de recuperação e instrumentação de outros componentes. A retenção automática está restrita à tabela nova. A cobertura principal permanece 55/67 (82,1%). [GOAL_001_RUNTIME_RESOURCE_HISTORY_EVIDENCE.json](<GOAL_001_RUNTIME_RESOURCE_HISTORY_EVIDENCE.json>).

Foram reconciliados 15 registros técnicos e os quatro catálogos funcionais. Dezesseis referências foram remapeadas para linhas idênticas após as alterações de composição dos hosts. Os 29 registros estão vigentes. O DSR V18 retornou zero discrepâncias e ações com PSR ainda não verificado. O Registry servido pelo Workspace apresentou o mesmo hash da projeção de 25 fluxos após a revisão. [GOAL_001_RUNTIME_RESOURCE_HISTORY_KR_RECEIPT.json](<GOAL_001_RUNTIME_RESOURCE_HISTORY_KR_RECEIPT.json>).

A regressão oficial [50441955191](https://github.com/igorhaf/orbit/actions/runs/50441955191) de `0e4efae` aprovou 39/39 etapas e preservou fontes. Os hashes oficiais dos ZIPs e os dois hashes internos da entrega foram conferidos, assim como CRC e igualdade dos recibos de validação. [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

A regressão oficial [50443818950](https://github.com/igorhaf/orbit/actions/runs/50443818950) de `9566eea` aprovou 39/39 etapas, preservou fontes e gerou a entrega. Os hashes oficiais dos ZIPs, CRC, hashes internos e igualdade do recibo com `validation.json` foram confirmados. [GOAL_001_CI_PIPELINE_EVIDENCE.json](<GOAL_001_CI_PIPELINE_EVIDENCE.json>).

## GOAL - 001 — Consistência semântica e indícios comportamentais (2026-12-19)

O Core 1.19.195 passou a comparar afirmações normativas controladas do PCE sobre os registros imutáveis e vigentes de conhecimento. A equivalência exige a mesma ação literal, modalidade, ordem, categoria, autoridade e referências de evidência. Mudanças apenas de redação dentro da gramática preservam a revisão de Desenvolvimento. A proibição incompatível com uma ordem ou permissão para a mesma ação gera evidência de conflito, que acompanha os digests na revisão explicitamente autorizada. O provedor semântico é injetado por contrato opcional nos hosts de IA; relações de similaridade do E5 local são sugestões de revisão, não autorização de mudança. A confirmação de revisão não repete o provedor. Os testes PostgreSQL de Forge e Workspace comprovaram a equivalência sem nova revisão e o conflito com versão técnica e proveniência preservadas. A comparação local sintética recuperou os dois pares relacionados em um lote de cinco afirmações e reutilizou a resposta na consulta idêntica seguinte sem nova chamada.

O Diff Analyzer identifica mudanças de condições, retornos, tratamento de erros, chamadas, atribuições e controle assíncrono por AST, sem publicar expressões ou literais. Na análise focal final de nove arquivos, houve 52 símbolos modificados, 20 contratos afetados ou sujeitos a revisão, 30 implementações com indícios comportamentais e 16 sem classificação específica. O recibo foi autenticado e observado no OAM com oito contadores. O PCE consome o digest do impacto estrutural. Efeitos comportamentais complexos e promoção integral permanecem em revisão no requisito 32.

O requisito 9 passou a VALIDADO com evidência de equivalência e conflito normativo, decisão autorizada, propagação e rastreabilidade já comprovadas. Afirmações fora da gramática controlada permanecem sujeitas a revisão, com sugestão local opcional. A cobertura principal avançou para 56/67 (83,6%), com 104 sub-requisitos já registrados como validados. O gate final do Core passou, incluindo 572 testes aprovados, quatro omitidos por perfil e as fronteiras arquiteturais verificadas após injeção do provedor pelo contrato. [GOAL_001_SEMANTIC_CONSISTENCY_BEHAVIOR_EVIDENCE.json](<GOAL_001_SEMANTIC_CONSISTENCY_BEHAVIOR_EVIDENCE.json>).

Vinte registros técnicos e quatro catálogos foram reconciliados por evidências, preservando as versões anteriores. Os 29 registros estão vigentes. O DSR V19 confirmou zero discrepâncias e ações, com o PSR não verificado. Os 25 fluxos servidos pelo Workspace têm o mesmo hash da projeção. A consulta somente leitura dos dois Cards de validação do PCE retornou HTTP 200 após a revisão de fontes. O primeiro passou de indisponível para alterado, com seis afirmações não resolvidas e revisão técnica 3 preservada. O segundo permaneceu vigente na revisão 1. [GOAL_001_SEMANTIC_CONSISTENCY_BEHAVIOR_KR_RECEIPT.json](<GOAL_001_SEMANTIC_CONSISTENCY_BEHAVIOR_KR_RECEIPT.json>).


## GOAL - 001 — Orçamento cumulativo de planejamento (2026-12-19 UTC)

O Core 1.19.196 estende a admissão do planejamento interativo no Forge com o histórico durável de tentativas por ator, projeto e thread. A primeira tentativa dispensa consulta histórica. Nas seguintes, uma consulta recupera consumo, reservas e baseline. Recusas pré-despacho ficam fora do acumulado. A reserva automática respeita o saldo e a gravação do recibo precede a chamada ao App Server. Turnos legados sem recibo e baselines indisponíveis impedem admissão quando o teto observado exige evidência completa. A validação focada aprovou 21 testes, com dois omitidos pelo perfil, e PostgreSQL 18 descartável confirmou cinco registros sintéticos com isolamento por escopo. A homologação com turno interativo do provedor externo permanece pendente, assim como escalonamento transversal. A cobertura principal permanece 56/67 (83,6%). [Evidência](<GOAL_001_INTERACTIVE_CUMULATIVE_BUDGET_EVIDENCE.json>).

Gate completo do Core passou (573 testes unitários aprovados, quatro omitidos e nove do contrato de host aprovados). A projeção de 25 diagramas conferiu com a servida em Workspace e o DSR V20 observou quatro fontes, sem discrepâncias, com promoção ainda pendente por PSR. A revisão seletiva de 13 registros de conhecimento confirmou 29/29 vigentes. [Recibo de conciliação](<GOAL_001_INTERACTIVE_CUMULATIVE_BUDGET_KR_RECEIPT.json>).


## GOAL - 001 — Observabilidade de cache de recuperação (2026-12-19 UTC)

O Core 1.19.197 e a Observability 1.0.40 registram separadamente trabalho lexical e de embeddings, incluindo cache, latência, entradas e requisições. Os manifestos e as regras de autorização mantêm sua identidade determinística. A migração aditiva 329 está registrada nos quatro bancos locais. A prova com E5 local e PostgreSQL descartável demonstrou duas requisições na primeira recuperação e uma na repetição, dois trechos reaproveitados e nenhuma nova vetorização de passagem, com a mesma impressão digital. A recuperação lexical reaproveitou dois trechos sem nova tokenização. A retenção eliminou o recibo expirado e preservou os outros três. Foram aprovados 65 testes focados e 57 testes na regressão com banco descartável. Recursos por operação e demais fontes de telemetria continuam parciais; as métricas reais em dados de produtos ainda dependem de novas operações autorizadas. Cobertura principal 56/67 (83,6%). [Evidência](<GOAL_001_RETRIEVAL_CACHE_OBSERVATION_EVIDENCE.json>).

Gate do Core concluído com 574 testes unitários aprovados, quatro omitidos e nove testes de contrato de host aprovados. Typechecks do Forge, Workspace API/Web e Rumo aprovados. As 46 diferenças de propriedade dos hosts estão revisadas (12 atualizadas neste checkpoint), a saúde dos quatro runtimes e isolamento dos bancos estão alinhados, com zero discrepâncias no DSR V21. CI do commit c7ca14f conferido em 39 etapas e artefatos com hashes verificados. O registro de diagramas servido coincide com a projeção atual.

A conciliação seletiva de 23 registros evitou 84 revisões duplicadas de referências e confirmou 29/29 registros vigentes. [Recibo de conciliação](<GOAL_001_RETRIEVAL_CACHE_OBSERVATION_KR_RECEIPT.json>).


## GOAL - 001 — Execução compartilhada de prompts (2026-12-19 UTC)

O plugin Prompts 1.0.30 centraliza a admissão idempotente, a resposta, o cancelamento, o ciclo de execução, a coordenação, a revalidação contextual, a entrega, a captura de evidências, o streaming e a finalização. As quatro fachadas fornecem suas políticas e contratos de host. PostgreSQL 18 descartável e o coordenador real comprovaram duas admissões concorrentes com uma execução, pergunta e resposta na mesma sessão e dois manifestos, cancelamento anterior ao provedor e proteção contra gravações de worker antigo. Os dois lotes de 101 fragmentos foram registrados em duas gravações, com os 22 testes focados aprovados. O CI anterior apresentou falhas de lint dev/prod; a causa reproduzida localmente foi corrigida na ligação explícita do runId. A colaboração linear e a homologação MCP externo histórico continuam parciais. [Evidência](<GOAL_001_PROMPT_ENGINE_EXECUTION_EVIDENCE.json>).

O gate final do Core passou, incluindo 574 testes unitários aprovados e quatro omitidos, nove de contrato do host e lint/build do Gastro. Os 15 testes de workers de primeiro nível incluíram uma execução composta de 19 cenários, totalizando 33 cenários sem dupla contagem. A dependência de tipo da fila opcional identificada pelo primeiro gate foi removida; a emissão JavaScript é idêntica à versão testada imediatamente anterior. Após recarga do Gastro, DSR V22 retornou zero discrepâncias e quatro fontes OAM disponíveis, com 46 diferenças de propriedade revisadas e bancos distintos.

Typechecks das quatro APIs e lints de Forge, Workspace e Gastro passaram. Após a conciliação de dez registros afetados e atualização explícita do registro de eficiência, os 29 registros de conhecimento estão vigentes. [Recibo de conciliação](<GOAL_001_PROMPT_ENGINE_EXECUTION_KR_RECEIPT.json>).


## GOAL - 001 — Estado operacional do ciclo de vida de plugins (2026-12-19 UTC)

O PSR consulta os catálogos autenticados de ativação e instalação com uma sessão por runtime e concilia a configuração persistida. Quatro catálogos, 183 plugins elegíveis, 167 instalados, 149 ativos e zero divergências de ciclo de vida. O veredito local passou a `WARN`/`ok=true` com as advertências estáticas remanescentes, preservando `sourceStatus=NOT_VERIFIED` e a exigência de validação própria para promoção. O DSR V22, com saúde local solicitada, retornou `DESIRED_CHECKS_ALIGNED` e zero discrepâncias. As cinco métricas novas foram registradas no Forge e lidas pelo gateway do Workspace. Nenhuma alteração de instalação foi realizada.

As quatro leituras independentes passaram de 2,040 s para 0,386 s em medição local equivalente, redução de 81,08%, com o mesmo número de consultas e sem chamadas a modelos. Foram aprovados 44 testes das ferramentas e quatro testes do contrato Forge, além de typecheck e lint focados no Forge e Workspace Web. A saúde funcional de provedores externos continua fora da certificação local. Os requisitos 42 e 43 avançaram, com cobertura principal mantida em 56/67 (83,6%). [Evidência](<GOAL_001_PLUGIN_LIFECYCLE_STATE_EVIDENCE.json>).

A avaliação final acrescentou o cenário de indisponibilidade parcial. O gate retorna estado não verificado sem erro de acesso a campos ausentes, e distingue divergências reais. Foram 45 testes de ferramentas, quatro testes Forge, gates de ciclo e fronteira aprovados e DSR final com zero divergências. O CI do commit anterior `55e375d` concluiu as 39 etapas com sucesso, com entrega versionada disponível e hash do recibo verificado. [Validação final](<GOAL_001_PLUGIN_LIFECYCLE_STATE_FINAL_VALIDATION.json>).


## GOAL - 001 — Colaboração sequencial registrada (2026-12-19 UTC)

O Core 1.19.204, Prompts 1.0.34, Observability 1.0.41 e UI 1.4.161 entregam revisão consultiva opcional após o agente principal no Forge. A seleção verifica o registro e permissões, o orçamento cumulativo exige consumo anterior medido e a etapa usa manifesto e recibo próprios. Workspace coordena o Forge; Rumo e Gastro conservam suas políticas específicas. A delegação nativa do Codex está desativada nas execuções gerenciadas. A escolha de revisão fica desativada por padrão para evitar chamadas adicionais.

O gate Core aprovou 574 testes unitários, quatro omitidos pelo perfil, nove do contrato do host e lint/build do Gastro. A regressão focal aprovou 60 testes, dois omitidos pelo perfil; a política do Rumo aprovou 12. PostgreSQL 18 descartável comprovou cinco cenários com fila, lease e consultas OAM reais e provedor simulado. A revisão ocorreu após o principal; as outras quatro execuções preservaram a conclusão principal sem chamar um segundo agente. A economia efetiva de tokens externos permanece sem medição. O CI do checkpoint anterior `14a2984` passou 39/39 etapas. A cobertura global permanece 56/67 (83,6%), 104/104 sub-requisitos e 22/22 fluxos integrados. [Evidência](<GOAL_001_REGISTERED_COLLABORATION_EVIDENCE.json>).

A homologação com provedor externo, MCP histórico, atribuição de recursos por operação e demais lacunas da matriz continuam pendentes. A atualização foi realizada no código compartilhado e nas projeções dos quatro runtimes, preservando regras de negócio e dados do Gastro.

As quatro APIs e interfaces passaram na compilação/verificação de tipos. A inspeção DSR V23 confirmou saúde alinhada dos quatro runtimes, quatro fontes OAM disponíveis e zero divergências, sem promoção automática. Os gates de dependências e fronteiras passaram, com 25 fluxos projetados. Foram reconciliados 20 registros técnicos e quatro catálogos funcionais; os 29 registros estão vigentes. [Recibo](<GOAL_001_REGISTERED_COLLABORATION_KR_RECEIPT.json>).


## GOAL - 001 — Recursos por comando e metadados de pacote (2026-12-19 UTC)

O Core 1.19.206 registra CPU em modo usuário e sistema, pico RSS e contadores de I/O por comando Git/CLI das ferramentas locais, com recibos de origem Linux, sem confundir recursos globais da API ou consumo externo. O pico RSS da janela usa máximo, e medidas ausentes conservam seu estado. O Card de validação `c96b814d-980e-48d4-9202-b7ddbbcafd3d` no quadro de testes do GOAL foi executado no Workspace → Forge, run `a3738f96-826c-4f1b-b998-29643f38990c`; três ferramentas concluídas, duas medições de subprocesso. O OAM confirmou 8.490 ms de CPU usuário, 440 ms de CPU sistema e pico de 300.780 KiB. Os valores de I/O conhecidos foram zero. Sem chamadas de modelo.

A admissão desse Card revelou o limite de leitura do manifesto crescente do Core. O contexto agora recupera metadados compactos de manifestos declarados, preservando o hash integral e o limite da leitura comum. Os dois manifestos passaram de 85.755 para 761 bytes de material candidato (99,11% de redução medida em bytes). A economia de tokens faturados ainda não foi medida. Mudança na lista omitida invalida a evidência.

Gate Core aprovado, com 576 testes unitários, quatro omitidos e nove testes de contrato do host. A regressão focal aprovou 31 testes, o OAM em PostgreSQL descartável aprovou 25 com recibo de Git real e a UI aprovou nove testes de agregação. Typecheck e lint do Forge API e Workspace Web passaram; Gastro permanece com lint/build aprovado. Cobertura principal 56/67 (83,6%), 104/104 sub-requisitos e 22/22 fluxos integrados. A atribuição de recursos dos demais componentes, retenção e integrações externas continuam em aberto. [Evidência](<GOAL_001_COMMAND_RESOURCE_EVIDENCE.json>).

As quatro APIs passaram na verificação de tipos/compilação. O DSR V24 verificou quatro runtimes alinhados e fontes OAM disponíveis, sem discrepâncias. Gates de ciclo e fronteira aprovados, com 25 fluxos projetados. Foram reconciliados 18 registros técnicos e quatro catálogos funcionais; os 29 registros permanecem vigentes. [Recibo](<GOAL_001_COMMAND_RESOURCE_KR_RECEIPT.json>).


## GOAL - 001 — Provas semânticas limitadas e revisão deduplicada do Diff Analyzer (2026-12-19 UTC)

O DA interpreta expressões puras em domínios primitivos, comparando partições exatas dentro dos limites do analisador. A comparação de uma expressão de guarda ou retorno com operando único produz evidência local sem afirmar alcance ou efeitos laterais do código. O relatório contém efeitos, contagens e linhas, sem publicar literais, e conserva uma fila de revisão dos casos complexos. O planejamento de validação do Core 1.19.207 recebe a fila compacta; PCE e OAM consomem o recibo.

Em 177 arquivos reais da história Git, foram analisados 37 pares distintos, com 140 reaproveitamentos (79,10%). Das 1.042 implementações que ainda exigem revisão, 221 grupos únicos permanecem (78,79% de redução de entradas duplicadas). Cinco provas de mudança de retorno e cinco de expressão local incluem cópias exatas, com 25 células cobertas e cinco avaliadas. A análise focal de dez fontes registrou o evento `ff590012-9cb1-4287-b8d7-7edcb5f1279b`; o Workspace retornou os 11 indicadores semânticos e estruturais. O executor de ferramentas devolveu plano de validação em 2.701 bytes, com oito de 17 entradas da revisão e contagem completa. Esses números medem operações e bytes observados, sem estimar tokens faturados.

O CI do commit `0509c06` apresentou quatro suítes unitárias de produto com expectativa de colaboração antiga. Corrigidas as expectativas de seleção explícita, persistência e desativação dos dois flags nativos; os 49 testes direcionados dos quatro produtos passaram. Gate Core 1.19.207 aprovado com 576 testes unitários, quatro omitidos, nove de contrato de host e lint/build do Gastro. 44 testes de ferramentas e quatro de contrato OAM aprovados. A cobertura principal permanece 56/67 (83,6%) e os 104 sub-requisitos e 22 fluxos integrados permanecem registrados. Investigações semânticas complexas e promoção integral continuam pendentes no requisito 32. [Evidência](<GOAL_001_SEMANTIC_DIFF_EVIDENCE.json>).

O CI `e778742` concluiu com exatamente as mesmas quatro suítes de produto e dez expectativas obsoletas do CI `0509c06`. O novo código passou nas verificações de tipos e lint dos quatro ambientes e nos 49 testes direcionados. A inspeção DSR V25 retornou quatro fontes OAM disponíveis e zero discrepâncias; os gates de ciclos/fronteiras e a projeção de 25 fluxos passaram. Foram reconciliados dez registros técnicos e quatro catálogos funcionais; 29/29 registros vigentes. [Recibo](<GOAL_001_SEMANTIC_DIFF_KR_RECEIPT.json>).


## GOAL - 001 — Fronteiras da UI e reaproveitamento de revisão (2026-12-19 UTC)

A UI 1.5.1 organiza os contratos TypeScript, o transporte HTTP, a sessão de navegador e os auxiliares de apresentação em quatro módulos, preservando a fachada pública anterior. Uma migração AST alterou importações de 198 fontes distintas e distribuiu 350 projeções. A comparação AST preservou 81 declarações do cliente, os corpos dos 198 arquivos e os símbolos importados. Vinte revisões de propriedade foram atualizadas com os hashes observados. A classificação de ativos e encaminhadores puros aumentou a cobertura de 2659/4203 para 2873/4228 nós (67,95%). Os 1355 pontos ainda sem papel correspondem a 426 fontes distintas, reduzindo em 929 as revisões redundantes. A análise interna de CSS e Python permanece fora do escopo. As contagens medem operações, sem estimar tokens faturados.

As quatro suítes Web passaram 169 testes com fontes estáveis, 32 testes locais de catálogo e revisão passaram, e os quatro produtos passaram typecheck e lint Web das fontes alteradas. O gate Core aprovou 576 unitários, quatro omitidos, nove testes do contrato de host e lint/build do Gastro. As primeiras execuções de Web e Core tiveram todos os testes aprovados mas o fingerprint mudou durante a revisão. As repetições passaram com fontes congeladas. Os gates de ciclos e fronteiras e a projeção de 25 fluxos passaram. DSR V26 verificou os quatro ambientes alinhados, quatro fontes OAM disponíveis e zero discrepâncias.

O CI de 96aa742 passou 39 etapas com fingerprint estável e disponibilizou a entrega versionada. O Goal permanece em 56/67 requisitos principais (83,6%), 104/104 sub-requisitos e 22/22 fluxos integrados. As responsabilidades restantes e demais requisitos parciais estão na matriz de cobertura. [Evidência](<GOAL_001_UI_LAYER_BOUNDARY_EVIDENCE.json>).

Foram reconciliados 12 registros técnicos e quatro catálogos funcionais. O plano de revisão retornou 29 vigentes e 0 pendentes. [Recibo](<GOAL_001_UI_LAYER_BOUNDARY_KR_RECEIPT.json>).


## GOAL - 001 — Contexto, retomada e admissão do Prompt Engine (2026-12-19 UTC)

Prompts 1.0.37 consolida a construção de fontes e blocos, compilação, merge de conhecimento com proveniência, validação das decisões compartilhadas na retomada e admissão idempotente dos quatro hosts. As quatro composições duplicadas passaram a uma implementação comum. A chave reservada de comentário e a consulta de replay verificam o autor também sob lock transacional. O catálogo do Gastro mantém IA e Prompts indisponíveis. O código não muda as regras clínicas. Rumo e Gastro propagam a identidade de run às verificações de recuperação, seguindo o contrato do Forge e Workspace.

As 12 comparações de fontes e blocos contra as implementações anteriores passaram; os 133 testes focais, quatro typechecks e quatro lints passaram. Gate Core aprovou 576 testes unitários, quatro omitidos e nove do contrato de host. O primeiro typecheck revelou mocks sem multiple_agents e uma importação obsoleta foi detectada pelo lint, corrigidos e revalidados. Uma prova do prompt histórico em PostgreSQL descartável confirmou MCP autenticado, resposta context.describe, uso sintético dentro do orçamento, replay sem segundo despacho e eventos reais no OAM. A primeira tentativa usou a assinatura anterior do host e foi corrigida. O provedor externo e a homologação de consumo efetivo permanecem pendentes.

DSR V27 observou os quatro runtimes alinhados, quatro fontes OAM disponíveis e zero discrepâncias. Inventário de camadas 2888/4243, 1355 fontes físicas em 426 grupos sem papel, zero violações ou ciclos e 25 fluxos do registro sincronizados. CI da revisão publicada 819b90f aprovou 39 passos e disponibilizou artefato. A cobertura geral permanece 56/67 requisitos principais (83,6%), 104/104 sub-requisitos e 22/22 fluxos integrados. A revisão final das rotinas genéricas restantes nas fachadas de sessão/projeto e a prova externa histórica integram o requisito 46 parcial. [Evidência](<GOAL_001_PROMPT_CONTEXT_ADMISSION_EVIDENCE.json>).

Foram reconciliados nove registros técnicos e quatro catálogos funcionais. Plano de revisão com 29 vigentes e 0 pendentes. [Recibo](<GOAL_001_PROMPT_CONTEXT_ADMISSION_KR_RECEIPT.json>).


## GOAL 001 — Conciliação dos produtos e Trello (2026-12-19)

Core 1.19.210 e Trello 1.1.0 centralizam as duas cópias do sincronizador e a autorização por quadro. O Forge materializa as rotas e a persistência declaradas pelo plugin; Rumo mantém instalação opcional. Credenciais são configuradas explicitamente, sem dependência implícita do Semente. O registro durável de tentativas incertas e a recuperação explícita no quadro protegem contra redespacho de criação externa. O cliente usa timeout, o sincronizador revalida o autor da conexão e não movimenta cartões mapeados entre quadros. Migration 330 aplicada em Forge e Rumo, após backups cifrados verificados e preservação das contagens existentes. A análise AST agora resolve reexportações nomeadas por fachada. Economia determinística de locais de implementação de dois para um (50%).

Foram aprovados 164 testes complementares de conectores e 46 testes focais Trello/contratos de host (grupos com sobreposição de testes de calendário), 24 do catálogo, 1 regressão isolada e gate Core com 576 testes unitários, quatro omitidos e nove testes de host. Typechecks e lints pertinentes aprovados. CI 4825a4b falhou em um de 39 passos: o mock não persistia `user_id` exigido no replay; regressão corrigida e retestada. O novo CI integral inicia após a publicação. DSR V28 observou quatro runtimes alinhados, quatro fontes OAM disponíveis e zero discrepâncias, com PSR ainda NOT_VERIFIED. Registro com 127 nós, 258 relações e 25 visões. Camadas 2903/4262 classificadas, 1359 fontes em 426 grupos pendentes, zero violações/ciclos observados.

Requisito 49 validado no escopo de contratos, fixtures e ambientes permitidos previsto no Goal. Trello Forge sem configuração externa e Rumo desativado; OLX CAPTCHA/2FA, dados reais Pluggy e homologação externa dependem de condições próprias. A atribuição OAM de recursos por operação Trello permanece nos requisitos 42/43. Cobertura 57/67 requisitos principais (85,1%), 104/104 sub-requisitos e 22/22 fluxos integrados. Foram revisados dez registros técnicos e quatro catálogos funcionais, com 29 registros vigentes e zero pendentes. [Evidência](<GOAL_001_PRODUCT_CONNECTOR_RECONCILIATION_EVIDENCE.json>) · [Recibo](<GOAL_001_PRODUCT_CONNECTOR_RECONCILIATION_KR_RECEIPT.json>).


## GOAL 001 — Observabilidade do transporte de integrações (2026-12-19)

Core 1.19.211 e Observability 1.0.43 disponibilizam um observador opcional de transporte e coletor assíncrono em Forge/Rumo. Trello, API oficial OLX e Pluggy registram tentativas, falhas, duração, códigos HTTP e volumes conhecidos dos corpos preparados/consumidos. O coletor limita a fila a 1024 recibos, consolida até 128 por escrita, deduplica por UUID e retém metadados por 30 dias. Credenciais, cabeçalhos, URLs, corpos e tamanhos de autenticação sensíveis são excluídos. No cenário de 128 recibos comparado a inserções individuais, um lote reduz as chamadas de escrita de 128 para 1 (99,22%). A medida é de operações, sem estimativa de economia de tokens faturados.

O OAM agrega os recibos por produto, componente e janela, com filtro determinístico e restrição de escopo Card. O painel Workspace oferece os três componentes e subsistema de integrações externas. Migrations 331 foram aplicadas em Forge e Rumo após backups cifrados verificados, preservando as contagens existentes. As 39 verificações focais (26 Forge, 13 Rumo) passaram em PostgreSQL descartável, incluindo deduplicação, retenção, sobrecarga e leitura federada. Gate Core final aprovou sete comandos, 576 testes unitários, quatro omitidos e nove testes de host. Typechecks e lint pertinentes passaram. A primeira fixture foi corrigida por diferenças de relógio e projeção de colunas, e o gate foi repetido após congelar a projeção arquitetural. DSR V29 observou os quatro runtimes alinhados e quatro fontes disponíveis, sem discrepâncias após a recarga dos supervisores. Os quatro filtros autenticados responderam HTTP 200 com zero eventos de provedor; os dados de volume foram validados em fixtures. CI do checkpoint publicado 33ce596 concluiu com sucesso, disponibilizando os artefatos de regressão e entrega.

Registro com 127 nós, 261 relações e 25 visões, 2915/4274 fontes classificadas, 1359 em 426 grupos pendentes, zero ciclos e violações observadas. Os requisitos 42/43 avançaram e permanecem parciais pela atribuição de recursos dos demais componentes, perdas do coletor persistidas/visíveis e políticas de retenção remanescentes. As métricas de transporte não atribuem CPU/RAM nem bytes de rede/TLS e não abrangem a sessão de navegador OLX. Cobertura permanece 57/67 requisitos principais (85,1%), 104/104 sub-requisitos e 22/22 fluxos integrados. Dezesseis registros técnicos e quatro catálogos foram reconciliados; 29 vigentes e zero pendentes. [Evidência](<GOAL_001_INTEGRATION_TRANSPORT_OBSERVABILITY_EVIDENCE.json>) · [Recibo](<GOAL_001_INTEGRATION_TRANSPORT_OBSERVABILITY_KR_RECEIPT.json>).


## GOAL 001 — Google, Microsoft, Spider, OLX e perdas de coleta (2026-12-19)

Projetados Core 1.19.212 e Observability 1.0.45. Forge, Workspace, Rumo e Gastro receberam o coletor opcional. Aplicadas as migrations 331 (Workspace/Gastro) e 332 (quatro produtos), após backups verificados e preservação das contagens. A verificação do Workspace passou após usar a equivalência de checksum 226 já aprovada. DSR V30 confirmou quatro runtimes alinhados, sem divergências. Foram reconciliados 14 registros e quatro catálogos, com 29 vigentes e zero pendentes.

[Evidência](<GOAL_001_INTEGRATION_COVERAGE_EVIDENCE.json>) · [Recibo de conciliação](<GOAL_001_INTEGRATION_COVERAGE_KR_RECEIPT.json>).


## GOAL 001 — Configuração e persistência do Prompt Engine (2026-12-19)

Prompts 1.0.40 foi projetado em Forge, Workspace, Rumo e Gastro. Foram aprovados 54 testes focais em PostgreSQL descartável e 14 regressões de execução com provedor de fixture. A primeira auditoria revelou o acoplamento da fila às constantes de um repositório. Separar a identidade em módulo puro restabeleceu o gate. Os ajustes de tipos na fixture e no retorno de scaffold passaram nos quatro typechecks e lints. Gate Core final aprovou sete comandos, 576 testes unitários e nove contratos de host, com quatro testes omitidos. DSR V31 alinhou os quatro runtimes sem divergências. Nove registros e quatro catálogos reconciliados, com 29 vigentes e zero pendentes.

[Evidência](<GOAL_001_PROMPT_CONFIGURATION_EVIDENCE.json>) · [Recibo](<GOAL_001_PROMPT_CONFIGURATION_KR_RECEIPT.json>).

## 2026-12-19 · GOAL 001 · Análise de decisões e inventário

41 testes focais e 85 de regressão aprovados. Uma referência indevida à AST em análise de ciclos falhou durante o desenvolvimento e foi corrigida antes da repetição. Gate Forge/Core aprovado, com 9 testes de scaffold e 576 do Core aprovados, 4 ignorados. Lint e build da API Gastro aprovados. A observação do DA registrou nove símbolos reais sujeitos a revisão.

Base `5ef5efa7`. Evidências em [GOAL_001_DISPATCH_EVIDENCE.json](GOAL_001_DISPATCH_EVIDENCE.json).

## 2026-12-19 · GOAL 001 · Portas de backup e propriedade dos ambientes

A correção de quatro referências históricas de evidência recuperou a leitura de propriedade no PSR. O gate passou a validar referências mesmo após um hash histórico vencido. Foram revisadas a composição das quatro APIs, duas variantes de testes de Trello e a página de Grupos por produto. DSR V32 sem divergências e saúde alinhada. A comparação de consultas exigiu repetir o ensaio com o tsconfig de decorators da API.

Base `4b596485`. [Evidências](GOAL_001_BACKUP_PORTS_EVIDENCE.json).


### GOAL 001 · Contratos públicos de IA

Core 1.19.214 e Prompts 1.0.41 foram projetados em Forge, Workspace, Rumo e Gastro. As fixtures foram atualizadas para cobrir bloqueio transacional e ausência de worker de IA no Gastro.

[Evidências de validação](GOAL_001_AI_PORTS_EVIDENCE.json)


### GOAL 001 · Retenção de recibos de recuperação

A remoção de observações operacionais de recuperação foi retirada da gravação de cada recibo. O amostrador já instalado nos quatro runtimes mantém a política de 30 dias e lotes de até mil registros.

[Evidências](GOAL_001_RETRIEVAL_RETENTION_EVIDENCE.json)


### GOAL 001 · CPU por operação de CLI

A CLI passou a medir CPU do processo local por operação observada. A API do OAM confirmou PSR, DA e consulta OKE já persistidos. O primeiro envio durante a atualização do Forge preservou os contadores antigos e deixou o par de CPU no resultado local.

[Evidências](GOAL_001_CLI_CPU_EVIDENCE.json)


### GOAL 001 · Memória e I/O por operação de CLI

O processo dedicado da CLI passou a registrar o pico de RSS desde sua inicialização e os deltas de I/O do sistema de arquivos em Linux. A API real do OAM confirmou as três operações, incluindo a indexação de conhecimento.

[Evidências](GOAL_001_CLI_RESOURCES_EVIDENCE.json)


### GOAL 001 · Reutilização do índice de conhecimento

A verificação de 900 documentos iguais manteve o JSON e a projeção SQLite. A mediana caiu de 305.2 para 234.2 ms, com o mesmo inventário e resultado de busca. No acervo local, o segundo passe reaproveitou os 5.387 documentos.

[Evidências](GOAL_001_INDEX_REUSE_EVIDENCE.json)


### GOAL 001 · Atualização seletiva da projeção SQLite

A atualização de um documento recalculou 3 hashes de trechos de 2.700 no ensaio controlado. A mediana caiu de 318.9 para 281.3 ms. A operação real reaproveitou assinaturas de 19869 trechos e aparece no OAM.

[Evidências](GOAL_001_INDEX_INCREMENTAL_EVIDENCE.json)


### GOAL 001 · Reaproveitamento de hashes no OAM

O OAM confirmou 282 hashes recalculados e 40168 reaproveitados nos dois recibos locais medidos. A compatibilidade foi exercitada com recibos anteriores sem o par novo.

[Evidências](GOAL_001_INDEX_HASH_OAM_EVIDENCE.json)


### GOAL 001 · Portas de conhecimento e compactação

Core 1.19.218 e Prompts 1.0.43 projetam a separação entre casos de uso, contratos de recuperação e adaptadores dos quatro hosts. As versões anteriores das fachadas permanecem disponíveis para compatibilidade.

[Evidências](GOAL_001_KNOWLEDGE_PORTS_EVIDENCE.json)


### GOAL 001 · Repositório de execução de prompts

Prompts 1.0.44 extraiu a persistência de fila, sessão, resultado e comentários. O PostgreSQL isolado confirmou a transição completa e o rollback quando outro worker é dono da execução.

[Evidências](GOAL_001_PROMPT_RUN_STORAGE_EVIDENCE.json)

### GOAL 001 · Orçamento interativo com provedor real (2026-12-20)

Dois turnos sintéticos do Codex App Server foram executados pelo controlador Forge com PostgreSQL isolado. O primeiro consumiu 21.670 tokens (26 de saída) e o segundo 21.757 (48 de saída com limite de 3). O segundo foi registrado como erro por excesso e a terceira tentativa foi bloqueada antes do despacho. O RPC de interrupção foi recusado quando o turno já estava encerrando. O schema do provedor não oferece limite de saída em `turn/start`. Core 1.19.219 registra a solicitação, o resultado RPC e a ocorrência de consumo após fechamento no recibo; 5 testes focados, typecheck Forge, projeções e gates arquiteturais aprovaram. Aceite de um RPC não comprova interrupção terminal. O requisito 20 permanece parcial. O ensaio isolado usou dados sintéticos e não alterou produtos operacionais. A chamada real antecede a revisão de recibo, validada em testes locais.

[Evidência do provedor e da revisão](GOAL_001_INTERACTIVE_REAL_PROVIDER_EVIDENCE.json)

Gate Core final aprovado, com 589 aprovações, 0 falhas e 4 ignorados. Quatro produtos sem divergências nos critérios observados do estado desejado V37; observabilidade disponível, PSR integral ainda não homologado. Onze registros foram reconciliados e o plano OKE confirmou 29 registros atuais, sem fontes vencidas. [Recibo do gate](GOAL_001_INTERACTIVE_REAL_PROVIDER_GATE_RECEIPT.json) · [Recibo de conhecimento](GOAL_001_INTERACTIVE_REAL_PROVIDER_KR_RECEIPT.json).

### GOAL 001 · Diário durável de perdas de telemetria (2026-12-20)

Observability 1.0.47 habilita em Forge, Workspace, Rumo e Gastro um diário SQLite WAL privado, por runtime e destino de banco. A confirmação local antecede o envio PostgreSQL. O coletor conserva IDs até confirmação, recupera lotes de 128 e aplica retenção de 30 dias. Entradas normais e perdas acumuladas não executam I/O no caminho da integração; o checkpoint periódico grava somente quando há relatório. Dois processos de teste foram encerrados com SIGKILL antes do INSERT e após o commit sem confirmação. O PostgreSQL descartável recuperou dois relatórios e três perdas sem duplicação, a projeção OAM normalizou os mesmos valores e a retenção descartou o relatório vencido. Cinco testes focados aprovados. Permanecem a janela anterior ao checkpoint e indisponibilidade simultânea de disco e banco; o requisito 42 continua parcial pelas demais fontes e atribuição de recursos.

[Evidência](GOAL_001_INTEGRATION_LOSS_JOURNAL_EVIDENCE.json)

Gate Core aprovado com 589 aprovações, nenhuma falha e 4 ignorados. Os quatro endpoints de saúde responderam HTTP 200; V38 sem divergências nos critérios observados, PSR integral ainda não homologado. Diário privado observado em Workspace, Rumo e Gastro; a API Forge continua com o processo anterior e requer recarga para adoção operacional. Nove registros técnicos e quatro catálogos funcionais reconciliados, total de 29 registros OKE atuais. O agrupamento determinístico reduziu 14 referências de revisão a quatro fontes únicas, evitando dez leituras repetidas. [Recibo do OKE](GOAL_001_INTEGRATION_LOSS_JOURNAL_KR_RECEIPT.json) · [Recibo dos ambientes](GOAL_001_INTEGRATION_LOSS_JOURNAL_RUNTIME_RECEIPT.json).

### GOAL 001 · Registro de plugins em camadas e revisão de responsabilidades (2026-12-20)

Core 1.19.220 e Prompts 1.0.45 separam manifesto e dependências no domínio, coordenação na aplicação, contratos públicos nas portas e a composição de Ajv, compatibilidade e segurança de execução no adaptador. As 117 linhas de invariantes de manifesto foram preservadas, com substituição de identificadores e injeção da validação de schema. Os quatro hosts ligam a porta de registro à mesma instância do adaptador. Fontes classificadas passaram de 3.064/4.349 para 3.390/4.369; 306 locais físicos e 67 grupos saíram da fila de revisão, restando 979 locais em 341 grupos. Gates de ciclos e fronteiras aprovados. O resolvedor preservou a ordem de dependências nos 167 manifestos observados, reduzindo as consultas ao mapa de 521 para 410 (21,3%); caso sintético de 26 manifestos reduziu 12.287 para 26. A medição conta operações, sem atribuição de economia direta de tokens. Testes focados 35 aprovados, zero falhas e um ignorado. O verificador de compatibilidade foi atualizado para a ligação explícita entre aplicação e adaptador.

[Evidências e papéis revisados](GOAL_001_REGISTRY_LAYER_RECONCILIATION_EVIDENCE.json)

Gate Core final aprovado com 589 aprovações, zero falhas e quatro ignorados; typecheck Forge, Workspace e Rumo aprovado. Gastro compilado pelo gate. Os quatro catálogos assinados tiveram zero regras vencidas, V39 sem divergências nos critérios observados e 29 registros atuais no OKE. A revisão de 45 referências reduziu-se a 10 grupos reais, evitando 35 análises repetidas. A API Forge não foi reiniciada deliberadamente neste marco. PSR integral continua pendente. [Recibo de conhecimento](GOAL_001_REGISTRY_LAYER_KR_RECEIPT.json) · [Recibo dos ambientes](GOAL_001_REGISTRY_LAYER_RUNTIME_RECEIPT.json).

### GOAL 001 · Prompt histórico e colaboração com provedor real (2026-12-20)

Core 1.19.221 concilia a política ativa e os diagnósticos do MCP nos executores. Em PostgreSQL descartável, o principal e o revisor distintos obtiveram recibos de consumo real com total cumulativo de 32.010 tokens, dentro da cota 110.000; replay idempotente e checkout preservado. O MCP foi descoberto e autenticado no Codex real, inclusive sob lease; o teste local do payload confirmou os cinco schemas do servidor. O modelo real histórico não executou context.describe nas tentativas de desafio, incluindo a instrução com namespace qualificado. A execução histórica não está homologada quanto à consulta dinâmica real. Uma tentativa excedeu o limite de tokens e revogou o Bridge. Recuperação automática do mesmo run por provedor real continua pendente. Testes focados 36 aprovados, dois ignorados; gate Core aprovado com 590 aprovações e quatro ignorados. [Evidência](GOAL_001_HISTORICAL_MCP_REAL_COLLABORATION_EVIDENCE.json)

A conciliação complementar de conhecimento concluiu oito revisões em cinco grupos de fontes, evitando nove revisões repetidas. Os 29 registros atuais passaram sem desatualização. O DSR V40 registrou zero divergências, observação operacional parcial e PSR pendente. Evidências em `GOAL_001_HISTORICAL_MCP_REAL_COLLABORATION_KR_RECEIPT.json` e `GOAL_001_HISTORICAL_MCP_RUNTIME_RECEIPT.json`.


### 2026-12-20 · Camadas de captura e fontes editoriais

Core 1.19.223: captura de descobertas isolada como caso de uso, com política, verificação de autorização, armazenamento e observação fornecidos por portas. Quatro fontes canônicas editoriais substituíram 16 pontos de manutenção por quatro, preservando os 12 destinos existentes byte a byte. Inventário de 3.791/4.374 fontes classificadas, 583 fontes em 179 grupos pendentes (antes 979/341). Os gates de ciclos e fronteiras classificadas passaram. As dependências candidatas ainda mistas têm referências individuais no relatório. PostgreSQL 18 descartável aprovou a recuperação por dependências e a revisão/publicação de descobertas; a recuperação híbrida local foi ignorada devido a indisponibilidade do provedor. Gate Core: 591 aprovações, 4 ignorados e nenhuma falha; Forge TSC, catálogo e projeções aprovados. DSR V41 com zero divergências e observação parcial. A cobertura integral do Goal permanece 57/67 (85,1%).

Evidências em `GOAL_001_DISCOVERY_LAYER_RECONCILIATION_EVIDENCE.json` e `GOAL_001_DISCOVERY_LAYER_RUNTIME_RECEIPT.json`.

Conciliação OKE concluída com oito revisões complementares em seis grupos de fonte, nove revisões redundantes evitadas e 29 registros atuais verificados sem desatualização. Recibo `GOAL_001_DISCOVERY_LAYER_KR_RECEIPT.json`.


### 2026-12-20 · Portas de execução e memória operacional

Core 1.19.225 e Prompts 1.0.46: portas de memória, filas, facetas, políticas de execução e eventos ligadas à composição dos quatro runtimes. As 44 importações diretas anteriormente identificadas foram eliminadas; 64 instruções SQL preservadas byte a byte. O inventário classifica 3.846/4.399 fontes, restando 553 físicas em 173 grupos. Gates de ciclo e fronteiras classificados aprovados. PostgreSQL 18 isolado aprovou 36 testes integrados de Forge e Workspace, incluindo recuperação, persistência, concorrência, cancelamento e despacho autorizado. A prova de memória confirmou isolamento e revogação de associação. O gate Core aprovou 592 testes, 4 ignorados. A seção 48 foi validada pelos sete eixos exigidos em seu texto, preservando a limitação da falha de provedor externo e o contrato de recuperação por cadeia de tentativas. Cobertura do Goal: 58/67 (86,6%). DSR V42 com zero divergências e observação operacional parcial.

Evidências em `GOAL_001_EXECUTION_PORTS_RECONCILIATION_EVIDENCE.json` e `GOAL_001_EXECUTION_PORTS_RUNTIME_RECEIPT.json`.

A verificação da matriz encontrou uma referência antiga `calendar` no requisito 49. O vínculo foi conciliado com os três componentes reais do Registry. O verificador aprovou 67 requisitos principais, 104 sub-requisitos e 22 etapas integradas, mantendo o Goal ativo.

A conciliação OKE concluiu 20 revisões em 15 grupos de fontes. A abordagem agrupada evitou 48 revisões redundantes de fonte. Os 29 registros atuais passaram sem desatualização. Recibo `GOAL_001_EXECUTION_PORTS_KR_RECEIPT.json`.


### 2026-12-20 · CPU de thread e drenagem de telemetria

Core 1.19.227 e Observability 1.0.48. Medição síncrona lexical e JSON preserva autorização, privacidade, compatibilidade de recibos antigos e identidade de contexto. Drenagem adaptativa em lotes de 128 e checkpoint coalescido em 250 ms reduzem espera nominal e pressão da fila. Migração 333 aplicada nos quatro bancos distintos, preservando linhas. PostgreSQL 18 isolado aprovou 23 testes OAM; 49 testes focados passaram, 12 foram ignorados pela configuração. Quatro APIs passaram na verificação TypeScript. Os gates estáticos de ciclos e fronteiras passaram (4.414 fontes, 553 sem classificação em 173 grupos). DSR V43 sem divergências, observação operacional parcial. Os requisitos 42 e 43 permanecem parciais pelas métricas/retensão remanescentes. Cobertura global 58/67 (86,6%). Evidências em `GOAL_001_TELEMETRY_THREAD_CPU_EVIDENCE.json` e `GOAL_001_TELEMETRY_THREAD_CPU_RUNTIME_RECEIPT.json`.

Gate Forge → Core aprovado com 593 testes aprovados, quatro ignorados e zero falhas, incluindo lint e build de Gastro. Conciliação KR: 16 revisões e quatro catálogos funcionais, zero regras desatualizadas; 29 registros atuais e zero grupos pendentes. Recibo `GOAL_001_TELEMETRY_THREAD_CPU_KR_RECEIPT.json`.


### 2026-12-20 · Domínio de acesso, porta de contexto e preview de camadas

Core 1.19.229 e Prompts 1.0.47. Políticas de limitação de login/requisições independentes do banco, leitura de contexto de cartões por porta composta no host e formatação comum. Login mede a janela após adquirir locks, 31 instruções SQL preservadas. Inventário 4.003/4.429 fontes classificadas (90,4%), 426 pendentes em 130 grupos, ante 553 e 173. Gates de ciclos e fronteiras aprovados. Preview hipotético integrado ao CLI, workflow e broker local agrupou 69 conflitos físicos em 19 unidades de revisão (72,5% de redução nessa contagem). Recibo real do broker local com 4.148 bytes de resultado; sem inferência. 21 testes PostgreSQL isolado, 48 focados, 16 de contrato, 26 de tooling, 594 do gate aprovados; quatro APIs passaram em TypeScript. DSR V44 sem divergências nas projeções e observação operacional parcial. O Forge ativo conserva local-tools 1.1.0, divergente da fonte 1.1.1; o novo fluxo foi executado diretamente com o broker em fixture e a homologação da API ativa depende do ciclo de vida autorizado. Três catálogos funcionais assinados atualizados com zero regras desatualizadas; Forge mantém o catálogo histórico. Cobertura do Goal permanece 58/67. Evidências em `GOAL_001_ACCESS_CONTEXT_BOUNDARIES_EVIDENCE.json` e `GOAL_001_ACCESS_CONTEXT_RUNTIME_RECEIPT.json`.

Conciliação OKE: 20 revisões técnicas e três catálogos funcionais, 28 registros vigentes e um histórico pendente (`dev/functional-catalog`) por divergência de versão ativa do Forge. Recibo `GOAL_001_ACCESS_CONTEXT_KR_RECEIPT.json`.


### 2026-12-20 · Contratos de host e histórico de revisões

Core 1.19.231 e Prompts 1.0.49. Composição de host para políticas de compilação, verificações, isolamento e identidade da API Core; revisão de cartões separada da consulta de persistência. As expressões de freshness e as duas consultas de histórico/detalhe mantêm SQL e parâmetros byte a byte. As 69 importações físicas antes conflitantes (19 grupos) foram eliminadas. Inventário 4.098/4.460 fontes (91,9%), 362 pendentes em 110 grupos, ante 426/130. Gates de ciclos e fronteiras aprovados; 14 conflitos em três grupos no preview de Bridge e Discovery. PostgreSQL 18 isolado aprovou 42 testes Forge e quatro Workspace, PostgreSQL 16.14 isolado aprovou 11 de revisão de cartões, 57 testes focados e 594 testes do gate passaram. Quatro APIs passaram no TypeScript. DSR V45 alinhado com observação operacional parcial. Forge ativo mantém local-tools 1.1.0, e o catálogo assinado de Forge permanece histórico; três outros catálogos foram atualizados sem regras desatualizadas. Auditoria específica de §43 confirmou ausência de vínculo direto no Registry para PCR, CE, CVM, PCE e plugins, orientando a nova instrumentação. Cobertura do Goal 58/67. Evidências em `GOAL_001_HOST_AND_REVISION_BOUNDARIES_EVIDENCE.json` e `GOAL_001_HOST_AND_REVISION_RUNTIME_RECEIPT.json`.

Conciliação OKE: 20 revisões técnicas em 28 grupos de fonte planejados, 67 revisões redundantes evitadas no plano geral e três catálogos funcionais atualizados. 28 registros vigentes, um catálogo Forge histórico pendente por versão ativa. Recibo `GOAL_001_HOST_AND_REVISION_KR_RECEIPT.json`.


### 2026-12-20 · Evidências PCR, CE, CVM, PCE e plugins

Observability 1.0.50 projeta cinco componentes a partir de metadados persistidos, com contadores por componente, janela e escopo, normalização da extensão assinada, compatibilidade de versões e sinalização de fontes indisponíveis. Sem novas tabelas. Os 25 fluxos continuam sincronizados. 24 testes em PostgreSQL 18 isolado, 11 de tooling e quatro verificações TypeScript de API passaram. Gates de ciclos e fronteiras aprovados. DSR V46 com projeções alinhadas e observação operacional parcial. A execução de leitura nos quatro bancos reais confirmou, em 720 horas, Workspace 343 eventos PCR, 347 CE e 1.972 CVM, Forge 11 PCE, 7 de plugins e 1 CVM, Rumo e Gastro 1 CVM cada. Os novos contratos das APIs ativas e métricas sem recibo continuam pendentes. Cobertura integral permanece 58/67 (86,6%). Evidência `GOAL_001_COMPONENT_EVIDENCE.json`.

Gate Forge → Core aprovado com 594 testes aprovados, quatro ignorados e zero falhas, lint e build Gastro aprovados. Verificação TypeScript web Workspace aprovada. 16 revisões OKE técnicas e três catálogos funcionais; 28 registros vigentes e um histórico pendente no Forge, zero regras desatualizadas nos três catálogos assinados. Recibo `GOAL_001_COMPONENT_EVIDENCE_VALIDATION.json`.


### 2026-12-20 · Tentativas CE e catálogo autorizado PCR

Core 1.19.234 e Observability 1.0.52. Porta de observação composta no host mede as tentativas de resolução dos Cards e prompts, incluindo falhas antes do manifesto; catálogos autorizados registram contagens e duração sem reler documentos. Uma inserção de metadados por operação e nenhuma chamada de IA adicional. Migração 334 aplicada em quatro bancos distintos, com retenção de 30 dias e lotes de 1.000. PostgreSQL 18 isolado aprovou os 24 testes OAM, 35 testes focados passaram com um ignorado, e quatro APIs passaram em TypeScript. Gates de ciclos e fronteiras aprovados. Os quatro bancos reais retornaram a projeção em leitura, preservando resultados anteriores. A API ativa ainda precisa carregar as novas fontes para registrar tráfego real. Cobertura global permanece 58/67 (86,6%). Evidência `GOAL_001_CONTEXT_OPERATION_OBSERVATIONS_EVIDENCE.json`.

Gate Forge → Core aprovado com 594 testes aprovados, quatro ignorados e zero falhas, lint e build Gastro aprovados. 19 revisões técnicas e três catálogos funcionais atualizados, 28 registros vigentes e um catálogo Forge histórico. A observação OAM direta assinada confirmou disponibilidade das quatro fontes. O DSR V47 registrou indisponibilidade intermitente de Rumo/Gastro em três consultas, portanto sua validação operacional ainda é parcial. Recibo `GOAL_001_CONTEXT_OPERATION_OBSERVATIONS_VALIDATION.json`.


### 2026-12-20 · Portas de contexto e coordenação do workspace

Core 1.19.236 e Prompts 1.0.50. Bridge, captura e leitura de descobertas, checkout isolado, coordenação física e escopo de arquivo passam por contratos compostos no host. O compilador compartilhado de prompts usa o leitor da política fornecido pelos quatro runtimes. Os 14 conflitos físicos anteriores e 20 adicionais foram eliminados. Nove grupos canônicos e 45 sites classificados; inventário 4.173/4.490 (92,94%), 317 sem papel em 101 grupos. Gates de ciclos e fronteiras aprovados. 70 testes focados passaram, um ignorado. PostgreSQL 18 isolado aprovou 42 testes no Forge e quatro no Workspace, sem falhas. Restam 15 ocorrências em três grupos do leitor OKE e outras responsabilidades ainda mistas. Cobertura global permanece 58/67 (86,6%). Evidência `GOAL_001_CONTEXT_HOST_BOUNDARIES_EVIDENCE.json`.

Core 1.19.237 final (remoção de importação sem uso, sem alteração funcional). Gate Forge → Core aprovado com 594 testes aprovados, quatro ignorados e zero falhas, lint e build Gastro aprovados. Segunda execução anterior teve todos os comandos aprovados, mas foi invalidada pela regeneração do Registry durante a validação; a execução final preservou o fingerprint. DSR V48 DIVERGENT, observação operacional OAM_AND_PLUGIN_CATALOG_PARTIALLY_OBSERVED, 2 divergências. 19 registros técnicos conciliados após as correções e três catálogos funcionais atualizados; 28 registros vigentes e um catálogo Forge histórico. Recibo `GOAL_001_CONTEXT_HOST_BOUNDARIES_VALIDATION.json`.


### 2026-12-20 · Latência OAM e coalescência de compilação

Core 1.19.238. Dois timeouts assinados do Rumo acima de 20 s coincidiram com recompilação e troca automática da API. Perfil SQL em leitura apresentou 41 ms de consulta principal no Rumo e 33 ms no Gastro, sem JIT. Após a recarga existente, oito solicitações passaram em 30 a 994 ms e DSR V48 ficou alinhado, com observação operacional parcial. Sete consultas assinadas PCR/CE/CVM confirmaram a extensão nos três produtos. O supervisor passa a amostrar a revisão depois de adquirir flock, evitando o rebuild redundante quando mudanças chegam enquanto aguarda o lock. Forge mede duração e estado de cada fonte para OAM, CLI, DSR e painel. Quatro testes do supervisor, 18 de tooling e 25 PostgreSQL isolados passaram. Fonte Forge nova e supervisor atualizado ainda dependem do ciclo de vida. Cobertura global permanece 58/67. Evidência `GOAL_001_OAM_SOURCE_LATENCY_EVIDENCE.json`.


### 2026-12-20 · Ativação do Forge e recibos operacionais

O build automático do Forge estava bloqueado por dois escapes redundantes em `planning-budget.spec.ts`; corrigidos sem mudar o literal, quatro testes passaram e o supervisor existente recarregou a API. OAM retornou as quatro fontes atuais com tempos reais e DSR V49 alinhado, observação global parcial. Os quatro catálogos funcionais têm zero regras desatualizadas e OKE passou a 29/29 registros vigentes. Foram registrados PCE (12.031 arestas, zero ciclos, zero violações classificadas) e PSR (307 capacidades, 138 referências de dependências, 11 bloqueios, zero divergências de versão). O cartão de validação existente executou novamente uma leitura determinística com a faceta de desenvolvimento na revisão 3, sem alterar a demanda, com hash README preservado, resultado verificado e zero chamadas de modelo. Recibos CE: seis resoluções com duração conhecida; catálogo PCR: duas consultas na janela da validação. A matriz atual apresenta 46/131 nós com vínculos declarados, 28 com recibos observados, 9/268 relações instrumentadas e sete com recibos. Evidência `GOAL_001_OAM_SOURCE_LATENCY_ACTIVATION.json`.

Gate Forge → Core final aprovado com 594 testes aprovados, quatro ignorados e zero falhas, lint e build Gastro aprovados. Lint dos arquivos Forge/Workspace alterados e respectivos TypeScript passaram. 11 registros técnicos conciliados e quatro catálogos funcionais atualizados; 29 registros vigentes, zero pendências de revisão. Recibo `GOAL_001_OAM_SOURCE_LATENCY_VALIDATION.json`.


### 2026-12-20 · Recibos do Validation Engine

Observability 1.0.54 vincula o Validation Engine aos recibos assinados da CLI (`core verify`, `check`, `verify`) com contadores coerentes de verificações planejadas, executadas, aprovadas, falhas, reaproveitadas e impedidas. A aprovação exige execução ou reaproveitamento válido de pelo menos uma verificação e ausência de falhas/pendências. O Core preserva o gate e sua evidência independente; o registro de telemetria é opcional por ator explícito. O filtro determinístico consulta o Forge, onde os recibos são persistidos. O Workspace apresenta os contadores e a relação no registro arquitetural.

Gate Core real aprovado (sete comandos, 594 testes aprovados, quatro ignorados), com recibo assinado. Check focal reaproveitou a mesma chave e o mesmo hash de evidência do comando aprovado, evitando uma nova execução; duração observada de 16.034 ms para 6.743 ms (57,95% menor nesta amostra, nenhuma economia de tokens medida). PostgreSQL 18 isolado passou nos 25 testes, incluindo agregação dos resultados; 17 testes CLI e oito do contrato Forge passaram. TypeScript e lint Forge aprovados. O supervisor existente recarregou o Forge após a versão anterior recusar o primeiro recibo. OAM autenticado confirmou dois eventos, duas aprovações, sete comandos executados, um reaproveitado e duração conhecida. Quatro catálogos funcionais com zero regras desatualizadas e 29 registros OKE vigentes. DSR V50 sem divergências declaradas, com promoção ainda não verificada integralmente.

Evidências em `GOAL_001_VALIDATION_ENGINE_EVIDENCE.json` e `GOAL_001_VALIDATION_ENGINE_ACTIVATION.json`. Cobertura principal permanece 58/67 (86,6%). Restam projeção específica das validações executadas pelas ferramentas internas de Cards e evidências de disponibilidade/erros dos provedores externos quando mensuráveis.


### 2026-12-20 · Validação nativa de Cards no Forge

Core 1.19.239, Observability 1.0.55 e local-tools 1.1.2. O resumo numérico único da CLI é reutilizado no recibo da ferramenta, inclusive quando o comando falha. A agregação usa a identidade persistida de Card, run e revisão. Recibos históricos completos são reconstruídos, enquanto dados truncados, ausentes ou inválidos têm tentativas sem classificação explícita. O OAM conserva o componente de ferramentas e a projeção específica do Validation Engine.

Card dedicado `[Validação GOAL 001] Validation Engine no Card Forge` (`f5c44d18-cda6-4ccd-a1fc-e800cbca8bc0`), revisão 1 de Card e desenvolvimento, executou dois runs nativos com sucesso. Cada run reaproveitou o mesmo hash de evidência do comando de compatibilidade, com zero novos comandos de validação, modelo e consumo IA ausentes e hash da fonte preservado. As duas consultas autenticadas confirmaram os eventos de validação correlacionados. O broker real executou o comando aprovado no ambiente PostgreSQL isolado, onde foram também exercitados classificação da falha, histórico completo, truncado e inválido e filtros de autorização.

Gate Core aprovado com sete comandos, 594 testes aprovados e quatro ignorados; 26 testes PostgreSQL isolado, 16 de ferramentas CLI, TypeScript Forge/Workspace web e lint dos arquivos Forge alterados aprovados. Registro de eficiência acrescenta os dois reaproveitamentos reais. OAM global confirmou 47 nós instrumentados, 29 observados, sete relações com recibos e quatro fontes disponíveis. Quatro catálogos funcionais com zero regras desatualizadas. Saúde local dos quatro runtimes alinhada e bancos distintos. DSR V51 sem divergências desejadas, entretanto a promoção permanece `NOT_VERIFIED` por oito declarações de propriedade de fontes divergentes que exigem nova revisão de hashes/evidências.

Evidência `GOAL_001_CARD_VALIDATION_EVIDENCE.json`. Cobertura principal 58/67 (86,6%); resta completar métricas próprias de erros operacionais de plugins e conciliar a propriedade arquitetural observada. Nenhum serviço foi reiniciado manualmente.


### 2026-12-20 · Fechamento da propriedade dos runtimes

Foram revisadas oito divergências pendentes do PSR a partir dos hashes atuais, papéis dos quatro hosts e diffs Git desde a última revisão. Quatro caminhos preservavam cópias exatas, com evidências antigas; quatro evoluíram dentro dos papéis previamente reconhecidos. Decisões históricas preservadas em `orbit.workspace.json`, com novas evidências imutáveis em `GOAL_001_RUNTIME_OWNERSHIP_V51_EVIDENCE.json`. PSR agora registra 46 caminhos revisados e zero propriedade pendente. DSR V51 mantém zero divergências desejadas, status WARN pela árvore local modificada, saúde local alinhada, inspeção sem autorização de promoção. A nova validação Core após a atualização do manifesto aprovou os sete comandos, 594 testes e quatro ignorados, com recibo assinado. Revisão OKE com 29 registros vigentes e zero desatualizado. Ativação consolidada em `GOAL_001_CARD_VALIDATION_ACTIVATION.json`.


### 2026-12-20 · Operações de plugins e fechamento das métricas por componente (§43)

Core 1.19.241 e Observability 1.0.56. Porta agnóstica de observação no registro dos plugins, composta pelos quatro hosts, persiste tentativas, invocações, conclusões, falhas, bloqueios, cancelamentos e duração. A ação mantém seu resultado e a autorização; somente identificadores registrados e metadados operacionais cruzam a fronteira. Eventos de execução e contadores de catálogo vinculados ao mesmo nó de arquitetura, usando componentes específicos. A extensão de telemetria anterior continua compatível e cobertura incompleta aparece explicitamente. Migração aditiva 335 aplicada com checksums nos quatro bancos distintos, com retenção de 30 dias em lotes.

Card de teste Forge `ceb56b1c-79d1-4216-b6d6-b7bb3650b3cb`: inspeção real concluída e tentativa com caminho inexistente encerrada em falha. Ambas produziram recibos assinados correlacionados à revisão 1. Card Workspace `65b30c70-c729-4e9e-b949-56c9a45236d1`: leitura remota real registrada no produto Workspace com run e revisão preservados. A fonte de código permaneceu com hash idêntico e nenhum modelo foi selecionado nesses runs. OAM autenticado confirmou duas operações Forge (uma falha), uma Workspace (sucesso) e quatro fontes disponíveis. Rumo e Gastro não registraram operações próprias do broker na janela, com disponibilidade da fonte comprovada. As integrações diretas mantêm seus recibos de transporte e estados de disponibilidade.

PostgreSQL 18 isolado aprovou 27 testes; 11 testes do registro e quatro de recursos/retensão aprovados. Gate Core final aprovou sete comandos, 595 testes e quatro ignorados; TypeScript Forge e Workspace web e lint dos arquivos Forge alterados passaram. Revisão dos quatro caminhos de propriedade afetados preservou os 46 caminhos revistos, zero pendências. DSR V52 sem divergências declaradas, saúde dos quatro runtimes alinhada. OAM confirma 47 nós instrumentados e 29 observados. A medida de duração não inclui a escrita da observação; falha de gravação sinalizada no log local e métricas ausentes permanecem desconhecidas.

Evidências em `GOAL_001_PLUGIN_OPERATIONS_EVIDENCE.json`, `GOAL_001_PLUGIN_OPERATIONS_ACTIVATION.json` e `GOAL_001_PLUGIN_OPERATIONS_OWNERSHIP.json`. A cobertura principal passa a 59/67 (88,1%). A limitação de observação de recursos e fornecedores na seção 42 permanece, juntamente com os outros requisitos parciais.

### 2026-12-20 · Checkpoint de conciliação de dependências (§4)

Core 1.19.244. A leitura de registros de conhecimento passou a ser injetada por uma porta compartilhada nos quatro hosts. Os contratos de orçamento de assistência e observação editorial foram extraídos dos adaptadores concretos. Os cálculos nutricionais do Rumo passaram ao domínio, mantendo o catálogo e a interface no adaptador. A revisão de 14 grupos arquiteturais está registrada em `GOAL_001_KNOWLEDGE_ACCESS_ROLE_PROPOSALS.json`.

Inventário atual consultado pela CLI com verificações de ciclos e fronteiras aprovadas. Restam 288 fontes em 87 grupos para revisão. TypeScript do Forge e 62 testes focados passaram. A nova rodada de validação integral, atualização dos registros OKE, propriedade e evidências DSR permanece em andamento. A cobertura consolidada continua 59/67 (88,1%). Este checkpoint registra o estado de desenvolvimento enviado ao Git.


### 2026-12-20 · Fronteiras de leitura de conhecimento e revisão arquitetural (§4)

Core 1.19.245. A operação de leitura e revalidação de registros versionados foi injetada via `KnowledgeRecordAccess` nas quatro raízes de composição, preservando a validação e o isolamento no adaptador de arquivos. A geração de autorização editorial usa contrato de leitura próprio; os recibos de orçamento de assistência pertencem à porta de IA. As regras determinísticas de cálculo nutricional foram movidas ao domínio do Rumo, com o catálogo TACO no adaptador e a interface existente preservada. A correção posterior removeu uma importação de tipo sem uso apontada pelo lint.

O inventário confirma 4.228 de 4.516 fontes classificadas (93,62%), com 288 fontes em 87 grupos restantes. Foram avaliados 14 grupos e eliminadas 21 ocorrências físicas incompatíveis (15 existentes e seis prospectivas), com gates de ciclos e fronteiras aprovados. O PostgreSQL 18 isolado comprovou recuperação de dependências, escopo de acesso, histórico, revogação e recusa de fontes desatualizadas em dois testes; 62 testes focados, quatro nutricionais e 15 testes de ferramentas passaram. Os quatro catálogos funcionais registram zero regras desatualizadas. Os 46 caminhos de propriedade foram revisados e a inspeção DSR V53 confirmou saúde local alinhada, zero divergências desejadas após recuperação da disponibilidade de leitura Gastro, com quatro fontes OAM disponíveis.

Evidências em `GOAL_001_KNOWLEDGE_ACCESS_EVIDENCE.json`, `GOAL_001_CURRENT_ARCHITECTURE_INVENTORY.json` e `GOAL_001_PROJECTION_DESIRED_STATE_V53.json`. A cobertura principal permanece 59/67 (88,1%).

Gate Core final aprovado com sete comandos, 596 testes aprovados e quatro ignorados, recibo atualizado. OKE revalidado com 29 registros vigentes e zero desatualizado, incluindo quatro catálogos funcionais. A nova inspeção OAM mantém quatro fontes disponíveis, 47 nós instrumentados, 29 observados e sete relações com recibos. Ativação e registros em `GOAL_001_KNOWLEDGE_ACCESS_ACTIVATION.json` e `GOAL_001_KNOWLEDGE_ACCESS_KR_RECEIPT.json`.

A projeção do inventário final foi regenerada, os 25 fluxos conferidos e o gate de aprovação repetido com essa projeção. Sete comandos aprovados, 596 testes aprovados, quatro ignorados. Recibo `GOAL_001_KNOWLEDGE_ACCESS_PROJECTION_RECEIPT.json`.


### 2026-12-20 · Configuração de execução, identidade visual e orçamento de prompts (§4)

Core 1.19.247 e Prompts 1.0.51. A validação de configuração de execução utiliza regras de domínio (lista, identificadores, rejeição de credenciais, escopo de escrita e campos permitidos), preservando a tradução dos erros HTTP e a fachada anterior. A identidade visual da instância usa um caso de uso, regras de domínio e porta de persistência, preservando a autorização ROOT, defaults específicos de cada produto, campos e SQL. A conversão de horários normalizados da Alexa foi extraída ao domínio, preservando a representação do protocolo. O orçamento de prompts separa planejamento e validação de catálogo da leitura de histórico e persistência idempotente de recibos por turno. Forge e Rumo usam diretamente as fontes responsáveis e a fachada anterior permanece compatível.

Inventário determinístico com 4.288 de 4.559 fontes classificadas (94,06%), 271 fontes em 83 grupos restantes. Quatro grupos existentes revisados e um novo domínio de orçamento classificado. Gate de ciclos e fronteiras aprovado. 63 testes focados aprovados e um ignorado, lint e TypeScript Forge/Rumo aprovados. A consulta real pública de identidade visual retornou HTTP 200 no Forge, Rumo e Gastro com os seis campos previstos; os testes de autorização e persistência usaram fixtures. Workspace conserva a identidade e composição próprias.

Gate Core aprovou sete comandos e 598 testes, quatro ignorados. Os 46 caminhos de propriedade mantêm revisão vigente. DSR V54 confirmou zero divergências desejadas, saúde alinhada e OAM com quatro fontes disponíveis, 47 nós instrumentados, 29 observados e sete relações com recibos. Quatro catálogos funcionais apresentam zero regras desatualizadas. As evidências estão em `GOAL_001_CONFIGURATION_BRANDING_PROMPT_EVIDENCE.json`, `GOAL_001_CONFIGURATION_BRANDING_PROMPT_ACTIVATION.json` e `GOAL_001_PROJECTION_DESIRED_STATE_V54.json`. Cobertura do Goal permanece 59/67 (88,1%).

OKE revalidado com 29 registros vigentes, zero desatualizado, comprovado em `GOAL_001_CONFIGURATION_BRANDING_PROMPT_KR_RECEIPT.json`.


### 2026-12-20 · Recursos dos processos locais do provedor (§42)

Core 1.19.248, Prompts 1.0.52 e Observability 1.0.58. A medição opcional reutiliza o supervisor Linux e `wait4`, mantendo o comando, as proteções de lease e a limpeza de descendentes. O supervisor transmite somente contadores de recursos por descritor privado, não herdado pelo comando. As rotas técnica, de prompts e de assistência recebem um observador de processo, com identidade de run, Card, revisão, agente, modelo e turno quando disponíveis. Um evento por processo, inclusive tentativas de retomada; recepção de recursos incompleta permanece desconhecida. A migração aditiva 336 foi aplicada com checksum nos quatro bancos distintos, com retenção de 30 dias em lotes e índices de correlação.

Chamada real autenticada de assistência de e-mail sintético no Forge retornou HTTP 201. O recibo `provider_process` foi correlacionado ao registro de atividade e observado no OAM com 12.388 ms de duração, 720 ms de CPU em modo usuário, 590 ms de CPU de sistema, pico de RSS de 218.952 KiB e 286.696/30.816 operações de entrada/saída de sistema de arquivos. O maior RSS é agregado por máximo, e as contagens sem medição não são assumidas como zero. O modelo configurado Luna High reportou 29.394 tokens totais nessa chamada; a amostra mede consumo real, sem comparação causal de economia. A instrumentação não mede recursos do servidor remoto de inferência.

PostgreSQL 18 isolado aprovou 27 testes, incluindo atribuição Workspace remota, idempotência, agregação CPU/RSS, escopo por Card e normalização federada. Os testes focados aprovaram 27 e ignoraram dois, com TypeScript Forge, Rumo e Workspace web e lint aprovados. Gate Core final aprovou sete comandos, 600 testes e quatro ignorados. Os quatro catálogos funcionais têm zero regras desatualizadas. DSR V55 alinhado, zero divergências desejadas, 46 caminhos de propriedade revisados e quatro fontes OAM disponíveis. A projeção arquitetural mantém 25 fluxos, agora com 48 nós instrumentados e 31 observados, incluindo vínculos compartilhados do processo com Codex e Prompt Engine. A chamada real desta etapa comprova assistência; execução técnica e histórica foram exercitadas por testes de componentes e persistência isolada, sem chamadas externas adicionais específicas.

Evidências `GOAL_001_PROVIDER_PROCESS_RESOURCE_EVIDENCE.json`, `GOAL_001_PROVIDER_PROCESS_RESOURCE_ACTIVATION.json`, `GOAL_001_PROJECTION_DESIRED_STATE_V55.json`. A seção 42 mantém pendências de medição do app-server interativo persistente, navegador, rede, operações assíncronas, recursos remotos e retenção das demais fontes. Cobertura geral permanece 59/67 (88,1%).

OKE revalidado com 29 registros vigentes e zero desatualizado. Recibo `GOAL_001_PROVIDER_PROCESS_RESOURCE_KR_RECEIPT.json`.


### 2026-12-20 · Intervalos do app-server Codex interativo (§42 e §46)

Core 1.19.250 e Observability 1.0.60. O transporte persistente coleta amostras do PID Linux antes do despacho e na confirmação terminal do turno, sem iniciar um novo processo por turno. CPU direta, contadores de I/O do processo e maior RSS das duas fronteiras são registrados. Outro turno simultâneo ou RPC não relacionado torna a janela sobreposta e os recursos desconhecidos. Perda de conexão, identidade de PID ou ausência de amostra preserva indisponibilidade explícita. O encerramento de conexão finaliza a observação e os recibos de planejamento pendentes. A migração 337 estende as restrições da tabela de observações existente, com os mesmos índices, idempotência e retenção de 30 dias, sem alterar registros anteriores. Aplicada nos quatro bancos distintos. Os contadores próprios de intervalos interativos permanecem separados dos contadores de processos CLI concluídos.

Teste de provedor real gpt-6.3-astra pelo controlador e transporte Forge em fixture PostgreSQL 18 isolada retornou turno concluído, registro de atividade sem conteúdo e recibo correlacionado ao OAM. Duração observada do intervalo 5.044 ms, 150 ms de CPU em modo usuário, 40 ms de sistema, maior RSS entre as amostras de 193.696 KiB e leitura/escrita contabilizadas de 1.484/5.056 KiB. Consumo de provedor 21.730 tokens. A amostra não permite estimar economia causal. O ambiente sintético foi removido após a execução. Quatorze testes focados e 27 testes de PostgreSQL isolado aprovados, TypeScript Forge/Workspace Web e lint aprovados.

A tentativa real pelo Workspace falhou com HTTP 503 antes de qualquer despacho de provedor. Consultas autenticadas e leitura do registro de projetos confirmam que o ambiente `orbit` possui projeto de IA com caminho `/home/meada/projetos/orbit/workspace/app/apps/api`, cujo UUID possui entrada no mapa explícito do Forge apontando para projeto inexistente. Não há projeto Forge do proprietário ROOT com o caminho exato. A resolução exige cadastro/associação explícita e revisão das entradas antigas, sem recorrer a ampliação silenciosa de escopo. A disponibilidade de runtimes e a conciliação DSR de versões não comprovam a validade desse mapa operacional.

Evidência `GOAL_001_INTERACTIVE_PROVIDER_RESOURCE_EVIDENCE.json`. A seção 42 mantém recursos de navegador, rede, operações assíncronas, hardware remoto e demais retenções pendentes. A seção 46 mantém a consulta MCP efetiva por provedor externo histórico e a nova conciliação operacional do planejamento. Cobertura consolidada 59/67 (88,1%).

Gate Core aprovou sete comandos, 603 testes e quatro ignorados. DSR V56 sem divergências de versões/host, quatro fontes OAM disponíveis e projeção de 25 fluxos conferida. OKE com 29 registros vigentes e zero desatualizado. Ativação e revisão em `GOAL_001_INTERACTIVE_PROVIDER_RESOURCE_ACTIVATION.json` e `GOAL_001_INTERACTIVE_PROVIDER_RESOURCE_KR_RECEIPT.json`. O inventário de associações em `GOAL_001_PLANNING_MAP_REVIEW.json` detalha um vínculo ativo ausente e sete entradas mapeadas cujo projeto Forge não existe.

### 2026-12-20 · Associação de projetos de planejamento (§46)

Comando determinístico `planning-map` inspeciona a identidade, o caminho físico e os vínculos ativos entre os projetos de IA do Workspace e os do Forge. O modo explícito de escrita cria apenas o contexto ROOT ausente de caminho exato, confirma os registros em ambos os bancos e publica atomicamente a configuração. Seis aliases inativos obsoletos foram removidos e dois válidos preservados. Registros históricos permanecem disponíveis. A segunda execução constatou três associações válidas, uma ativa, sem escritas. A configuração nativa de desenvolvimento é relida pelo gateway com cache por identidade e metadados do arquivo; produção mantém a configuração do processo. PSR e DSR V57 verificam a associação sem escrita.

Sessão sintética real pelo Workspace concluída, um despacho de provedor e evento Forge OAM correlacionado. Intervalo observado de 4.336 ms, CPU usuário/sistema 150/50 ms, RSS de fronteira 201.348 KiB, leitura/escrita 12/5.308 KiB. Consumo do provedor 28.558 tokens. Os dados da amostra não comprovam economia causal. A validação da consulta efetiva do MCP por provedor histórico continua pendente. Evidência `GOAL_001_PLANNING_MAP_ACTIVATION_EVIDENCE.json`.

Gate Core aprovado em sete comandos, 603 testes, quatro ignorados. Catálogos funcionais com zero regras desatualizadas, 46 revisões de propriedade e nenhuma pendência, quatro fontes OAM disponíveis. DSR V57 alinhado para o mapa e demais requisitos declarados, zero divergências, com avisos de árvore Git e imports diretos de IA. Onze registros de conhecimento reconciliados e quatro catálogos revisados, plano final sem grupos desatualizados. Recibos `GOAL_001_PLANNING_MAP_ACTIVATION.json` e `GOAL_001_PLANNING_MAP_KR_RECEIPT.json`.

### 2026-12-20 · Separação de responsabilidades de compartilhamento e Records (§4)

Core 1.19.253 (a revisão 1.19.251 intermediária foi seguida pela projeção dos testes de regras). O compartilhamento de quadros passa por caso de uso, política de domínio, porta transacional e adaptador PostgreSQL. O comportamento do construtor e das rotas existentes foi preservado, inclusive autorização, bloqueio de quadros especiais, repetição idempotente, isolamento de Grupos, rollback e auditoria após confirmação. Em Records, os invariantes e transições foram extraídos para o domínio, enquanto o adaptador mantém Ajv e `HttpException`. Regras e campos dos produtos foram preservados.

39 testes focados, lint e TypeScript aprovados. PostgreSQL 18 em instância descartável validou o fluxo de compartilhamento direto/remoção, view de autorização, acesso herdado e eventos. O teste de integração existente de Records executou todas as migrações e preservou autorização, histórico e idempotência. Instância removida após execução. Gate de ciclos e dependências sem violações. A lista de responsabilidades mistas passou de 83 para 81 grupos e de 271 para 261 ocorrências físicas. Evidência `GOAL_001_BOARD_RECORD_LAYER_EVIDENCE.json`.

O build inicial da revisão 1.19.252 expôs uma fixture com tipagem incompleta; a versão 1.19.253 corrige o caso. O gate final aprovou sete comandos, 604 testes e quatro ignorados. Projeção de 25 fluxos verificada, 46 revisões de propriedade sem pendência, quatro fontes OAM disponíveis, DSR V58 zero discrepâncias e mapa Workspace–Forge alinhado. Sete registros técnicos e quatro catálogos funcionais revisados; 29 registros vigentes e nenhum desatualizado. O DA identificou 82 símbolos sujeitos a revisão em sete arquivos (84 símbolos alterados, 115 arquivos impactados e 68 projetados), sem provar equivalência de relocações entre arquivos. Os recibos `GOAL_001_BOARD_RECORD_LAYER_ACTIVATION.json` e `GOAL_001_BOARD_RECORD_LAYER_KR_RECEIPT.json` consolidam as evidências.

### 2026-12-20 · Relocações de símbolos, validação interna e integridade de imports (§32, §4)

Diff Analyzer agrupa remoção e adição entre módulos quando há correspondência inequívoca de declaração nomeada, assinatura e implementação AST. Cópias idênticas compartilham análise; os dois extremos mantêm posições, contratos e indicação de revisão de vínculos. Não há prova de equivalência semântica para símbolos movidos. Na refatoração anterior, sete arquivos na mesma baseline continuaram apresentando 82 ocorrências para revisão, agrupadas em 70 trabalhos (12 evitados, 14,63% de redução na contagem de grupos). Os resultados não estimam economia causal de tokens. A operação registrada no OAM Forge foi recuperada com 12 grupos e 24 ocorrências candidatas, preservando o contrato histórico de contadores.

Local Tools 1.1.3 permite `validation-plan`/`validation-run` selecionar um caminho ou lista limitada a oito caminhos, com verificação e escopo existentes. O Workspace continua apenas com planejamento remoto autorizado. Recibo real da ferramenta interna no monorepo retornou 70 grupos, 12 candidatos e 7.132 bytes, com prioridade para relocações na fila limitada. PostgreSQL 18 descartável validou a agregação de contadores dos recibos das ferramentas e descartou contadores inconsistentes, sem publicar conteúdo dos resultados. 23 testes de ferramentas, 24 de runtime (um ignorado), 27 de PostgreSQL e 10 de Web passaram.

A divergência de catálogo vivo do Workspace expôs falha preexistente de compilação: `ports/editorial-authorization-generation.ts` fora da projeção prod, apesar do consumidor comum. Corrigida em Core 1.19.255; a revisão 1.19.254 já continha o Local Tools. O gate arquitetural agora reprova imports locais sem resolução. Inventário final zero imports não resolvidos, ciclos e fronteiras aprovados; 28 testes adicionais do catálogo e Core passaram. Sem reinício manual da API. Evidência `GOAL_001_DIFF_RELOCATION_EVIDENCE.json`.

Gate Core final com sete comandos aprovados, 604 testes e quatro ignorados. A compilação nativa do Workspace foi concluída após completar a projeção; catálogo vivo atualizado. PSR confirmou novamente saúde alinhada dos quatro ambientes após dois timeouts transitórios Web durante recarga, 46 revisões de propriedade sem pendências. DSR V59 sem discrepâncias e mapa de planejamento alinhado, quatro fontes OAM disponíveis, 25 fluxos projetados. Catálogos funcionais sem regras desatualizadas. Vinte registros técnicos e quatro catálogos revisados; três registros exigiram nova entrega devido ao limite canônico de escopo compartilhado, corrigida sem referenciar fonte específica de Forge como fonte comum. Recibos `GOAL_001_DIFF_RELOCATION_ACTIVATION.json` e `GOAL_001_DIFF_RELOCATION_KR_RECEIPT.json`.

### 2026-12-20 · Isolamento de orçamento, escalonamento real e notificações antecipadas (§20)

Core 1.19.256 restringe as tentativas técnicas anteriores ao projeto autorizado e vincula a evidência de capacidade à política de modelos vigente. Em PostgreSQL 18 descartável, uma tentativa de outro projeto, na mesma revisão, não afetou admissão ou escalonamento do projeto atual. O catálogo real ofereceu nove modelos, e a leitura operacional registrou 331 execuções técnicas retidas sem falhas de capacidade ou escalonamentos registrados. A fixture usou perfis sintéticos de capacidade/custo com identificadores verificados no catálogo: após falha de capacidade simulada do `gpt-5.6-luna`, a seleção automática `capacity_escalation` despachou `gpt-6-luna` pelo executor Codex real autenticado. O run concluiu, confirmou a resposta e registrou 22.023 tokens (22.015 entrada, 11.392 cache, 8 saída), dentro do limite desta execução, com histórico cumulativo parcial explícito. O OAM correlacionou seleção, orçamento e consumo. O primeiro evento de falha permanece explicitamente sintético.

O Forge guarda totais cumulativos antecipados de forma limitada, atribuindo-os somente ao turno confirmado pelo App Server. Terminal anterior ao retorno RPC não reabre a execução; medições anteriores ao vínculo continuam associadas ao turno correto. Uma chamada real adicional no App Server, PostgreSQL e projeto descartáveis ultrapassou o limite de saída 3: 42 tokens de saída, 21.735 tokens totais, RPC de interrupção reconhecido e terminal do provedor `completed`. Órbita registrou `exceeded`, atividade de erro e interrupção `acknowledged`. A intervenção real está comprovada; o reconhecimento não prova que o provedor cessou geração antes do limite. O schema experimental da versão 0.175.0 não expõe limite por turno em `TurnStartParams`; `tokenBudget` pertence ao Goal experimental da thread, cuja configuração não é imposta ao planejamento. O controle do Órbita permanece por admissão, acompanhamento medido e intervenção, com a limitação externa documentada. Evidência `GOAL_001_BUDGET_SCOPE_AND_ESCALATION_EVIDENCE.json`, sem alterações em dados operacionais.

O teste de recuperação automática existente em PostgreSQL isolado confirmou a cadeia de tentativas e intervenção com a política vigente. Gate Core aprovado (sete comandos, 604 testes, quatro ignorados); typecheck e lint Forge e cinco testes direcionados de planejamento aprovados. PSR alinhou saúde dos quatro ambientes e 46 revisões de propriedade sem pendência, DSR V60 zero discrepâncias, quatro origens OAM disponíveis. Quinze registros técnicos e quatro catálogos funcionais reconciliados. A matriz passa a 60/67 requisitos validados (89,6%): §20 foi avaliado conforme seus critérios explícitos de admissão, limites, medição, escalonamento e bloqueio/intervenção. A garantia de teto rígido do provedor permanece indisponível, como descrito na evidência.


### 2026-12-20 — Consulta histórica MCP com Astra (§46)

Em PostgreSQL 18 e checkout descartáveis, o Prompt Engine histórico executou `gpt-6.3-astra` Low pelo Codex CLI 0.175.0 autenticado. O catálogo MCP autorizado foi consultado, mas o modelo respondeu indisponibilidade sem invocar `context.describe`. O OAM registrou abertura e encerramento, o checkout foi preservado e a repetição idempotente não chamou o provedor. Consumo observado de 61.605 tokens (61.468 de entrada, 40.907 em cache e 137 de saída). A tentativa preliminar a partir das fontes terminou antes do despacho por ausência do entrypoint JavaScript, corrigida utilizando o build existente. Ambiente descartável removido. A pendência §46 continua aberta; repetir a mesma configuração não agrega evidência. Recibo `GOAL_001_HISTORICAL_MCP_ASTRA_EVIDENCE.json`.


### 2026-12-20 — Segurança de recursos e inversão de dependências (§4 e §46)

Core 1.19.264 e Prompts 1.0.53 separam a política de identificação e remoção de material sensível, acesso a recursos por filesystem e adaptação do ambiente. Os casos de uso de execução, resolução de agentes, compilação de contexto, registro de projetos, recuperação de conhecimento e diagnóstico de ferramentas recebem capacidades por contratos explícitos. Os quatro hosts de Prompts fornecem o redator na composição; as quatro APIs injetam a mesma porta em ProjectRegistry. A fachada de compatibilidade preserva as operações e assinaturas de segurança. A avaliação intermediária da fachada como adaptador revelou 39 dependências entre aplicação e adaptador, eliminadas na versão final. O inventário passou de 4366/4627 para 4396/4652 fontes classificadas, de 81 para 80 grupos pendentes e de 261 para 256 ocorrências físicas. Fronteiras classificadas, ciclos e resolução de imports aprovados.

A suíte focal Forge aprovou 109 testes e ignorou um. O gate final aprovou sete comandos, 604 testes e quatro ignorados. A primeira execução focal exigiu TMPDIR=/var/tmp devido a um marcador Git externo em /tmp. A primeira tentativa do gate expôs três chamadas antigas da fachada Gastro, também presentes nas fachadas Rumo e Workspace, corrigidas e recompiladas. O ciclo transitório entre registro de projetos e contrato agregado de host foi substituído pelo token independente da porta. A validação preserva as políticas de autorização, caminhos, redação e escopo de IA. Não houve execução de modelo neste lote. Evidências `GOAL_001_EXECUTION_RESOURCE_SECURITY_EVIDENCE.json` e `GOAL_001_EXECUTION_RESOURCE_SECURITY_ACTIVATION.json`.


DSR V61 confirmou zero discrepâncias, saúde e mapa Workspace–Forge alinhados, 46 revisões de propriedade sem pendência e quatro fontes OAM disponíveis. A compilação do registro e das fachadas Prompts foi observada nos quatro runtimes. O gate registrou telemetria de aprovação, preservando os dados de negócio. Foram reconciliados 19 registros técnicos e quatro catálogos funcionais, com 29 registros vigentes e zero desatualizados. Recibo `GOAL_001_EXECUTION_RESOURCE_SECURITY_KR_RECEIPT.json`. A cobertura permanece em 60/67 requisitos (89,6%).


### 2026-12-20 — Tráfego e recursos locais de navegador (§42)

Core 1.19.265 e Observability 1.0.61 instrumentam o navegador Chromium dedicado a publicações/edições Rumo OLX através de agregados de requisições e amostras de processos. O medidor limita concorrência e volume de leituras, não aguarda a coleta para concluir a operação e não captura URLs, cabeçalhos, corpos, credenciais ou identificadores de processo. Os campos aditivos federados preservam os contadores de resultado legados. A migração 338 foi aplicada pelo mecanismo versionado aos quatro bancos identificados, sem exclusão de dados de negócio. O coletor reaproveita a fila, deduplicação e retenção de 30 dias existentes.

A prova real local com Chromium, servidor HTTP descartável e PostgreSQL 18.7 observou 3 requisições, 2 conclusões, 1 falha controlada e 2 tamanhos conhecidos: 12 bytes enviados e 47 recebidos nos corpos medidos. Duas amostras CDP resultaram em 400.000 µs de CPU observada e 346.932 KiB de maior RSS agregado amostrado. Valores são observações do processo local, com CPU como limite inferior e RSS incluindo páginas compartilhadas. A migração preservou um recibo legado desconhecido, rejeitou duas alterações incoerentes e a projeção federada preservou o formato anterior dos quatro contadores de resultado. Nenhuma conexão OLX ou publicação real foi feita e nenhum evento sintético foi inserido nas bases operacionais. Login manual e checagem de sessão continuam fora dessa instrumentação.

Evidências `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_EVIDENCE.json` e `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_ACTIVATION.json`.


O gate Core aprovou sete comandos, 604 testes e quatro ignorados. A suíte direcionada da API aprovou 23 testes e ignorou 15 dependentes de banco; a prova descartável executou de fato SQL, Chromium e validação de contrato. Dez testes de métricas Web e typecheck Rumo aprovados. DSR V62 sem discrepâncias, quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes, 25 fluxos projetados e catálogo funcional sem regras desatualizadas. O OAM real não apresentou operação OLX na janela. Foram conciliados 15 registros técnicos e quatro funcionais (29 vigentes, zero desatualizados). Recibo `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_KR_RECEIPT.json`. A cobertura global continua 60/67 (89,6%).


### 2026-12-20 — Observação da sessão OLX e checagem periódica (§42)

Core 1.19.266 e Observability 1.0.62 registram separadamente a janela manual de autenticação OLX e o probe periódico de validade. O estado `captured` representa persistência cifrada, `closed` encerramento sem captura e `failed` tentativa de abertura malsucedida. O probe registra `valid`, `expired` ou `unknown`, com duração e classe HTTP. O observador do navegador dedicado coleta contagem de requisições, CPU local e RSS amostrado a cada cinco segundos; desabilita a leitura dos tamanhos dos corpos durante autenticação. O probe também mantém volumes desconhecidos e não registra URL, cabeçalhos, cookies, credenciais ou proprietário. Encerramento do navegador libera imediatamente a conexão ativa, permitindo reconectar, com proteção contra fechamento de outra sessão. A migração 339 estende os componentes e restrições sem reescrever recibos anteriores.

A prova local real em Chromium e PostgreSQL 18.7 observou duas requisições iniciadas e concluídas, nenhum tamanho medido, três amostras de CPU (240.000 µs observados) e três de RSS (356.832 KiB de maior valor agregado amostrado). Duas requisições HTTP locais produziram estados expired e unknown, sem volume de autenticação. O PostgreSQL rejeitou três mutações incompatíveis e preservou o recibo antigo. Os testes do serviço exercitaram captura cifrada sintética, status válido, expiração, notificação única, estado desconhecido e encerramento do navegador, sem conexão OLX. A validade da sessão continua independente do resultado de captura. O banco Rumo não continha sessão cadastrada no momento da leitura operacional. Nenhuma autenticação real foi requisitada e nenhum recibo sintético foi inserido no ambiente de negócio.

Evidências `GOAL_001_OLX_SESSION_OBSERVATIONS_EVIDENCE.json` e `GOAL_001_OLX_SESSION_OBSERVATIONS_ACTIVATION.json`.


Gate Core aprovado: sete comandos, 604 testes e quatro ignorados. Suítes direcionadas: Rumo 14 aprovados, Forge 25 aprovados e 15 dependentes de banco ignorados, Web 10 aprovados; typecheck Rumo aprovado. A migração 339 foi aplicada e suas três restrições verificadas nos quatro bancos. DSR V63 zero discrepâncias, quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes, 25 fluxos projetados. Treze registros técnicos e quatro catálogos funcionais conciliados (29 vigentes, nenhum desatualizado). Recibo `GOAL_001_OLX_SESSION_OBSERVATIONS_KR_RECEIPT.json`. A cobertura global permanece 60/67 (89,6%).


### 2026-12-20 — Portas de Prompts e política agnóstica de tipos de Card (§4 e §46)

Prompts 1.0.54 separa os casos de uso de execução e revisão colaborativa das operações do host e dos repositórios concretos. `CardPromptRunStore` e `CardPromptReviewStore` preservam fencing, transações, admissão, progresso agrupado e publicação atômica da resposta. Os quatro hosts compõem as operações de execução; Forge injeta a revisão registrada. Cards 1.2.23 separa `card-type-policy.ts`, `card-types-host.ts` e `card-types.controller.ts`, conservando as rotas, precedência de configuração global/quadro, autorização, IDs e extensão administrativa do Workspace. A projeção intermediária incompleta 1.2.22 foi corrigida na versão 1.2.23. Sem migração de dados.

As duas provas em PostgreSQL 18 descartável usaram repositórios reais e provedor sintético. A primeira verificou admissão única, retomada do mesmo run, duas rajadas de 101 fragmentos com duas gravações, rejeição de worker obsoleto e cancelamento antes do provedor. A segunda comprovou cinco cenários de revisão, incluindo revisão sequencial com dois manifestos e dois recibos de uso e preservação do resultado principal após opt-out, orçamento insuficiente, mudança de agente ou consumo principal desconhecido. Nos quatro produtos passaram 23 testes de tipos e 49 de perguntas/retomadas. Nove testes focalizados de Prompts e os typechecks Forge e Workspace passaram. A primeira tentativa de perguntas em /tmp encontrou um marcador Git ancestral inválido; TMPDIR=/var/tmp resolveu o impedimento. Nenhum modelo externo foi chamado.

O inventário abrange 4693 nós, com 241 ocorrências em 74 grupos pendentes (antes 256 em 80). Sem ciclos, imports locais não resolvidos ou violações nas fronteiras classificadas. Evidência `GOAL_001_PROMPT_CARD_LAYER_EVIDENCE.json`. Permanece a consulta efetiva MCP histórica por modelo externo e a classificação das fontes mistas. Cobertura global 60/67 (89,6%).

Gate Core aprovado em sete comandos (604 testes passaram, quatro ignorados). DSR V64 zero discrepâncias, 46 revisões de propriedade vigentes, quatro fontes OAM disponíveis e registro arquitetural com 25 fluxos sincronizado. Catálogos funcionais sem regras desatualizadas. O checkpoint está alinhado localmente, com promoção integral pendente. Onze registros técnicos e quatro funcionais reconciliados, com 29 vigentes e nenhum desatualizado. Evidências `GOAL_001_PROMPT_CARD_LAYER_ACTIVATION.json` e `GOAL_001_PROMPT_CARD_LAYER_KR_RECEIPT.json`.


### 2026-12-20 — Diff Analyzer: assinaturas, membros de classe e vínculos lexicais (§32)

O DA passou a identificar candidatos de relocação de métodos e acessores, corpos idênticos com alteração de assinatura ou classe receptora, mantendo revisão obrigatória de vínculos, chamadas, inicialização e contrato. Relocações ambíguas continuam independentes. A análise de aliases usa o compilador TypeScript sobre o módulo já carregado, sem resolver ou ler dependências. A amostra de até 24 revisões alterna assinaturas, relocações e outros efeitos, preservando limites de memória e saída. Alterações exclusivas da assinatura entram na fila. Provas primitivas de retorno não aprovam assinaturas alteradas.

Em 67 fontes canônicas alteradas em relação a `d2c63cd9`, o DA observou 390 símbolos (370 implementações e 20 mudanças exclusivas de assinatura), 258 contratos alterados ou sob revisão, 44 candidatos a relocação, incluindo oito métodos/acessores. Resultaram 346 grupos, evitando 44 revisões duplicadas, ou 11,28% das ocorrências dessa amostra. A contagem mede agrupamento de revisão, sem equivalência comprovada de comportamento ou economia medida de tokens. O mecanismo interno `local-tools/validation-plan` foi executado em oito fontes reais, com 82 símbolos sob revisão, 73 grupos e recibo de 6076 bytes. Fixture adicional comprovou mudança de assinatura, transferência entre classes, alias alterado e sombreamento.

O Forge revalidou e persistiu sete novos contadores específicos do DA, disponibilizados na visão OAM do Workspace. O gateway antigo preservou uma observação comportamental válida na primeira tentativa. Após corrigir duas variáveis não utilizadas em testes, o supervisor recompilou a Forge e a observação semântica completa foi persistida; consulta autenticada confirmou os contadores 20, 8, 8 e 346 de assinaturas exclusivas, membros idênticos, vínculos observados e grupos. As suítes direcionadas passaram (26 tooling, 22 Forge, 10 Web; 15 dependentes de banco ignorados). Typechecks e lint focal aprovados. A validação não chama um modelo externo. Evidência `GOAL_001_DIFF_SIGNATURE_BINDING_EVIDENCE.json`. Permanece revisão dos efeitos complexos e promoção integral; cobertura global 60/67 (89,6%).

Gate Core aprovado em sete comandos, 604 testes passaram e quatro foram ignorados. Projeção dos 25 fluxos sincronizada. DSR V64 permanece sem discrepâncias, 46 revisões de propriedade vigentes, quatro fontes OAM disponíveis, inventário com 74 grupos de responsabilidade pendentes e catálogos funcionais atuais. Oito registros técnicos e dois catálogos funcionais foram conciliados, totalizando 29 vigentes, nenhum desatualizado. Os catálogos Rumo e Gastro foram reutilizados. O registro determinístico de economia incorpora os resultados 390→346 grupos de revisão e 80→74 grupos arquiteturais. Evidências `GOAL_001_DIFF_SIGNATURE_BINDING_ACTIVATION.json` e `GOAL_001_DIFF_SIGNATURE_BINDING_KR_RECEIPT.json`.


### 2026-12-20 — Casos de uso compartilhados: visualizações, etiquetas, filas, Cofre e acesso (§4)

Core 1.19.267 separou cinco módulos em casos de uso, contratos de autorização e persistência, regras de domínio, repositórios PostgreSQL e adaptadores Nest. Visualizações preservam filtros privados, permissões específicas, hierarquia transacional e rejeição de ciclos. Etiquetas preservam limites, cor, tipo de cartão, autorização e conciliação exclusiva. Filas preservam pausa por proprietário, acesso ROOT e visibilidade. Cofre mantém exclusivamente nome e credenciais, com campos cifrados, isolamento por proprietário e proteção de referências. Administração preserva privilégios, grupos, exceções, versão de sessão e auditoria; os callbacks pós-commit ocorrem após liberar a conexão e continuam propagando falhas. A validação de etiquetas de conciliação rejeita chaves não declaradas. Rotas e formatos de erros anteriores foram preservados.

Foram adicionados 26 arquivos ao pacote canônico, com 128 atualizações de projeção nos quatro produtos e sem nova migração. O inventário passou de 74 para 69 grupos pendentes, de 241 para 216 ocorrências e abrange 4823 nós. Sem ciclos, imports locais não resolvidos ou violações de fronteiras classificadas. Testes focais Forge: 54 aprovados, zero falhas. Typechecks Forge e Workspace e lint focal aprovados. A compilação Rumo revelou `prefer-const` em uma fixture preexistente da sessão OLX; foi corrigida, com três testes aprovados e sem alteração de regra. A prova em PostgreSQL 18 descartável percorreu os cinco módulos nos quatro runtimes com schemas e migrations reais. A preparação inicial do Workspace foi corrigida para respeitar sua invariante de ambiente vinculado a quadro em uma operação atômica. As provas abrangeram ciclo hierárquico e rollback, etiquetas arquivadas, visibilidade de filas, sessão e ROOT, credenciais cifradas e referências retidas. Nenhum dado de negócio dos ambientes operacionais foi alterado e nenhuma chamada externa de modelo foi realizada.

Evidência `GOAL_001_SHARED_SERVICE_LAYERS_EVIDENCE.json`. A cobertura global permanece 60/67 requisitos (89,6%); cinco dos grupos arquiteturais pendentes foram resolvidos neste lote.

Gate inicial executou os sete comandos com aprovação, mas recusou recibo por alteração simultânea das fontes de aprovação. Após estabilização, o gate completo passou em sete comandos, 604 testes aprovados, quatro ignorados e telemetria registrada. O DSR V65 confirmou zero discrepâncias após a recompilação do Rumo; quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes, cinco novos casos de uso compilados nos quatro runtimes, 25 fluxos sincronizados e catálogos funcionais sem regras desatualizadas. Oito registros técnicos e quatro funcionais conciliados (29 vigentes, nenhum desatualizado). Evidências `GOAL_001_SHARED_SERVICE_LAYERS_ACTIVATION.json` e `GOAL_001_SHARED_SERVICE_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Ciclo de vida de plugins, índice vetorial e etiquetas especializadas (§4, §5, §16)

Core 1.19.270 separa o catálogo e plano de instalação, os casos de uso e portas de ciclo de vida e o repositório PostgreSQL com guarda do último modo de quadro. A configuração de plugins separa o controlador HTTP, a coordenação da aplicação e a composição do host. A escrita editorial preserva a geração, a observação dentro do pin, a reconciliação após confirmação incerta, a ordem dos locks e as restrições preexistentes da ACL. Participação com pool privado permanece condicionada ao contrato PostgreSQL 16 da fronteira existente; a coordenação de aplicação foi exercitada por porta sintética e as primitivas de geração e ACL em PostgreSQL 18 descartável. Nenhum cutover foi habilitado. A recuperação vetorial usa portas de índice e provedor, regras de similaridade e cache delimitado. Cards 1.2.24 move nomes e cores de conciliação Codex para o Workspace, utilizando a capacidade base agnóstica de etiquetas exclusivas. Os demais produtos não recebem a especialização.

A prova inicial do índice no Gastro encontrou a constraint legada que permitia apenas 1536 dimensões e modelo OpenAI original. A migração 326 compartilhada foi projetada e aplicada ao `orbit_gastro_oceanica`, com checksum correto e três constraints validadas. O cache anterior estava vazio, sua contagem e fingerprint foram preservados, a IA permanece desativada, e nenhuma configuração ou regra clínica foi alterada. As provas PostgreSQL isoladas dos quatro produtos passaram em instalação e remoção, recarga do registry, proteção concorrente da última visão de quadro, etiquetas exclusivas e cache vetorial por escopo com provedor sintético. No Workspace, a especialização Codex foi executada. Dois vetores foram reutilizados em uma consulta repetida, sem texto bruto persistido.

O teste editorial canônico passou 43 testes em PostgreSQL 18, incluindo autorização real do host e isolamento de logins. O initdb inicial excedeu o limite e a segunda tentativa exigiu o tsconfig Nest para decorators; a configuração de testes usa `ORBIT_TEST_PG_BINDIR`, inicialização descartável sem sincronização inicial e limites compatíveis. A coordenação participant foi verificada em cinco cenários por porta sintética, incluindo recuperação uma única vez após confirmação incerta, proteção de instalação e encerramento idempotente. A suíte dirigida Forge passou 45 testes e as quatro suítes de calendário/contrato passaram 80. Typechecks Forge e Workspace e lint focal passaram. O import de tipo não usado em uma projeção intermediária foi corrigido. Inventário de 4888 nós, 198 ocorrências em 65 grupos de responsabilidades pendentes (antes 216 em 69), zero ciclos ou violações classificadas e zero imports locais não resolvidos.

Evidência `GOAL_001_PLUGIN_LIFECYCLE_VECTOR_LABEL_LAYERS_EVIDENCE.json`. O Goal permanece com 60/67 requisitos validados (89,6%). Nenhuma inferência externa paga foi solicitada.

Gate Core aprovado em sete comandos, 604 testes passaram, quatro ignorados, telemetria registrada. DSR V66 alinhado, zero discrepâncias, 46 revisões de propriedade sem pendência, quatro APIs com código recompilado e quatro fontes OAM disponíveis. Projeção de 25 fluxos sincronizada. Oito registros técnicos e quatro catálogos funcionais foram reconciliados (29 vigentes, nenhum desatualizado). Evidências `GOAL_001_PLUGIN_LIFECYCLE_VECTOR_LABEL_LAYERS_ACTIVATION.json` e `GOAL_001_PLUGIN_LIFECYCLE_VECTOR_LABEL_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Telemetria de integrações independentes (§42)

Core 1.19.272 e Observability 1.0.63 passaram a observar Dropbox, GitHub, Gmail, Outlook Mail e Webhooks. O transporte comum registra latência, status e bytes efetivamente consumidos, incluindo texto GitHub, JSON e número de tentativas de webhook. A autorização OAuth e os perfis excluem medidas de corpo e CPU de decodificação. O receptor HTTPS conserva validação SSRF, limite de corpo e política de entrega. Nenhum recibo carrega URL, identidade, conteúdo ou credencial.

Passaram 12 testes focais e uma prova PostgreSQL isolada com dez recibos e agregação normalizada dos cinco componentes. A migração 340 foi aplicada nos quatro bancos locais, com checksum, restrição validada e preservação das linhas anteriores. O gate Core passou sete comandos e 604 testes, quatro ignorados. A primeira execução recusou a aprovação após mudança concorrente da revisão de propriedade; a repetição estável aprovou. DSR V67 alinhado, 46 revisões vigentes e quatro fontes assinadas OAM disponíveis. O Architecture Registry contém 136 nós, 274 relações e 25 fluxos. O inventário registra 4893 nós, 198 ocorrências em 65 grupos pendentes, zero ciclos, imports locais não resolvidos ou violações de fronteira classificada.

A revisão determinística agrupou 38 referências em 17 grupos, evitando 21 análises repetidas de fonte, sem estimar tokens. Permanecem operações externas reais, atribuição de outros transportes e recursos remotos. Nenhuma chamada paga de modelo foi realizada. Cobertura global permanece 60/67 requisitos validados (89,6%). Evidências `GOAL_001_INTEGRATION_PROVIDER_COVERAGE_EVIDENCE.json`, `GOAL_001_INTEGRATION_PROVIDER_COVERAGE_ACTIVATION.json` e `GOAL_001_INTEGRATION_PROVIDER_COVERAGE_KR_RECEIPT.json`.


### 2026-12-20 — Transferências e provedores operacionais (§42)

Core 1.19.274 e Observability 1.0.65 ampliam a medição HTTP para Google Drive, GitHub Actions, GitLab CI, Bamboo, Alexa, WhatsApp e USDA. Drive conserva o streaming e reconhece o HTTP 308 confirmado; WhatsApp omite volumes de mensagens. Migração 341 aplicada nos quatro bancos, com suporte a volumes acima de 1 GB. Fixtures de transporte, 49 testes focais Forge e 11 Rumo passaram; os três workers de lembrete WhatsApp preservaram sucesso e falha. O gate passou sete comandos e 604 testes, com quatro skips. Os conjuntos de testes têm sobreposição. Typechecks Forge e Rumo aprovados. DSR V68 alinhado, quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes; os sete novos transportes ainda não possuem eventos operacionais reais. Registrados 12 KR técnicos e quatro funcionais. A revisão agrupou 49 referências em 19 grupos, evitando 30 revisões repetidas. Nenhuma inferência paga. Cobertura global 60/67 (89,6%). Evidências `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_EVIDENCE.json`, `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_ACTIVATION.json` e `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_KR_RECEIPT.json`.


### 2026-12-20 — Telemetria semântica e federação dos gateways (§42)

Core 1.19.275 e Observability 1.0.67 medem embeddings local/OpenAI, gateways assinados Forge/Workspace e disponibilidade Cloudflared. Os quatro hosts vinculam o observador à recuperação inicial, à Bridge dinâmica e às sugestões de agentes. Em três chamadas diagnósticas reais ao provedor local, Forge, Workspace e Rumo retornaram 768 dimensões e os recibos foram persistidos; Gastro permaneceu desabilitado. A primeira leitura federada revelou a lista anterior de componentes autorizados. A correção foi seguida por teste específico e confirmação das três origens reais na leitura assinada OAM. A migração 342 foi validada nos quatro bancos. Passaram 68 testes focais, um skip exclusivo Workspace, 80 testes de contrato/calendário nos quatro hosts e uma prova de federação; os conjuntos podem se sobrepor ao gate. O gate final passou sete comandos e 604 testes, quatro ignorados, com Typechecks Forge, Workspace e Rumo e build Gastro aprovados. O teste de integração Core usou schemas temporários no PostgreSQL dev, verificando a limpeza posterior. DSR V69 alinhado, 46 revisões de propriedade vigentes, 29 KR reconciliados. A recuperação de uma passagem em cache reduziu requisições de embeddings de duas para uma no cenário medido. A revisão agrupou 59 referências em 23 grupos, evitando 36 revisões repetidas. Nenhuma inferência externa paga. Cobertura global 60/67 (89,6%). Evidências `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_EVIDENCE.json`, `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_ACTIVATION.json` e `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_KR_RECEIPT.json`.


### 2026-12-20 — Camadas de integrações externas, webhooks e notificações (§4)

Core 1.19.279 separa Dropbox, GitHub, webhooks e notificações em domínio, aplicação, portas, adaptadores e persistência. A execução acessa a publicação de notificações pela porta do host. O inventário passou de 198 ocorrências em 65 grupos pendentes para 178 em 61, com 5043 nós e zero ciclos, imports locais não resolvidos ou violações de fronteira classificada. Passaram 50 testes focais (um ignorado), 80 de contrato/calendário e prova PostgreSQL isolada de concorrência OAuth, isolamento e retomada de entregas. O gate aprovado contém sete comandos, 604 testes aprovados e quatro ignorados. A primeira tentativa encontrou uma expectativa textual obsoleta no verificador de compatibilidade, corrigida e revalidada. DSR V70 alinhado, quatro fontes OAM disponíveis e 46 revisões de propriedade vigentes. Cobertura global 60/67 (89,6%).

Evidências `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_EVIDENCE.json` e `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_ACTIVATION.json`.

Revisão de conhecimento: 18 registros técnicos e 4 funcionais conciliados; 49 referências agrupadas em 20 grupos, evitando 29 revisões repetidas. Evidência `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Camadas de configuração e identidade visual de grupos (§4)

Core 1.19.282 separa configuração de ambiente e identidade visual de grupos. A porta de armazenamento permite coordenar arquivos API/web, regras de campos, referências ao cofre e backup; a identidade visual separa regras de contraste, domínio e logo, autorização, DNS, repositório PostgreSQL e transporte. 17 testes focais e a prova de arquivos e PostgreSQL isolados passaram, com Typecheck Forge aprovado. Os contratos de plugins e rotas assinados permanecem equivalentes nos quatro runtimes. O Typecheck inicial encontrou o retorno de erro nulo do backup, corrigido na porta. A coleta funcional repetida após recarga passou. O gate inicial exigiu refresh do scaffold e o gate final passou sete comandos, 604 testes aprovados, quatro ignorados. DSR V71 alinhado, quatro fontes OAM disponíveis e 46 revisões de propriedade vigentes. Inventário 5103 nós, 168 ocorrências em 59 grupos pendentes (antes 178 em 61), zero ciclos ou violações de fronteira classificadas e zero imports locais não resolvidos. Cobertura global 60/67 (89,6%).

Evidências `GOAL_001_SETTINGS_BRANDING_LAYERS_EVIDENCE.json` e `GOAL_001_SETTINGS_BRANDING_LAYERS_ACTIVATION.json`.

Reconciliação de conhecimento: 7 registros técnicos e 4 funcionais atualizados, 29 vigentes e nenhum desatualizado. O plano agrupou 22 referências em 15 grupos, evitando sete revisões repetidas. Evidência `GOAL_001_SETTINGS_BRANDING_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Diff Analyzer: destinos relativos por fonte e reaproveitamento de análise (§32)

O DA passou a comparar destinos relativos diretos das importações de relocações em cada ocorrência física, com leitura da baseline Git e arquivos atuais regulares. O processamento limita referências, quantidade e bytes lidos, agrupa conteúdo por hash e extensão e mantém como revisão os casos ambíguos, destinos incompletos, reexports e conteúdo heterogêneo. Fixtures comprovam mudança de conteúdo mesmo com especificador igual, divergências entre projeções, arquivo ausente e múltiplos candidatos. No recorte real de oito fontes dos quatro runtimes (identidade visual), 28 ocorrências resolvidas, 12 arquivos lidos e três conteúdos analisados: nove análises reaproveitadas (75% das análises potenciais daquele conjunto). Três aliases heterogêneos e um sem contraparte relativa continuam em revisão. O broker de validação retornou o mesmo resultado em recibo de 12873 bytes; 16 novos contadores foram registrados e consultados no OAM autenticado. Passaram 28 testes de tooling, 23 Forge (15 ignorados), dez Web e typechecks/lint focais. Gate Core sete comandos, 604 aprovações e quatro ignorados. DSR V71 alinhado, 46 revisões de propriedade vigentes, quatro contratos e fontes assinadas equivalentes, 25 fluxos sincronizados. Inventário 5104 nós, 168 ocorrências em 59 grupos pendentes e zero violações classificadas, ciclos ou imports locais não resolvidos. Cobertura global 60/67 (89,6%).

Evidências `GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json` e `GOAL_001_DIFF_MODULE_TARGET_ACTIVATION.json`.

Reconciliação de conhecimento: sete registros técnicos e dois funcionais atualizados. 29 vigentes, nenhum desatualizado. As 20 referências foram agrupadas em dez grupos, evitando dez revisões repetidas. Evidência `GOAL_001_DIFF_MODULE_TARGET_KR_RECEIPT.json`.


### 2026-12-20 — Grupos e assistência de IA a cartões (§4)

Core 1.19.285 separa o plugin de grupos e a assistência de IA a cartões em domínio, aplicação, portas, repositórios e adaptadores. A movimentação de quadro verifica atomicamente a origem e proprietário autorizados, retornando conflito se tiverem mudado. O histórico de checklist conserva todas as sugestões recebidas e itens excluídos, normaliza cada sugestão uma vez e grava por lote numa transação curta, depois da resposta do modelo. Duas gerações concorrentes de 30 itens no PostgreSQL descartável retornaram 29 sugestões inéditas e zero repetidas, com 61 linhas de histórico preservadas. Replay real do código Git anterior no mesmo banco confirmou 60 INSERTs versus dois no código atual (redução de 96,7% dos comandos INSERT no cenário). Passaram 65 testes focais, duas integrações PostgreSQL de Records e Cofre e Typecheck Forge. Contratos assinados de plugins e rotas equivalentes nos quatro ambientes, catálogos sem regras desatualizadas. Inventário 5164 nós, 158 ocorrências em 57 grupos pendentes (antes 168/59), zero ciclos, imports locais não resolvidos e violações de fronteira classificadas. DSR V72 alinhado e quatro fontes OAM disponíveis. A primeira execução do gate teve sete comandos aprovados, mas recusou recibo devido à atualização concorrente da projeção do Architecture Registry; a repetição é efetuada com as fontes estabilizadas. Cobertura global 60/67 (89,6%).

Evidência `GOAL_001_WORKSPACE_GROUP_AI_LAYERS_EVIDENCE.json`.

Gate final Core aprovado em sete comandos, 605 testes aprovados, 4 ignorados, zero falhas e telemetria registrada. Os conjuntos focais e o gate têm sobreposição. Evidência `GOAL_001_WORKSPACE_GROUP_AI_LAYERS_ACTIVATION.json`.

Reconciliação de conhecimento: sete registros técnicos e quatro funcionais atualizados, 29 vigentes e nenhum desatualizado. 22 referências agrupadas em 15 grupos, evitando sete revisões repetidas. Evidência `GOAL_001_WORKSPACE_GROUP_AI_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Camadas de Cloudflare Tunnel e Delivery versionado (§4)

Core 1.19.288 separa Cloudflare Tunnel e Delivery Runner em portas, domínio, aplicação, repositórios e adaptadores. A sessão PostgreSQL detentora do advisory lock grava configuração e identidade. A prova descartável terminou a sessão antiga, adquiriu novo lease e verificou que o lease perdido não sobrescreve a identidade atual. Delivery revalida pipeline e lista de steps sob lock de edição após preflight, insere snapshots em lote e consome o snapshot persistido na execução e aprovação. Transições e auditoria relevantes são transacionais. A integração com Git local comprovou entrega, testes, bypass, rejeição, retry, recuperação, autorização e bloqueios; a regressão demonstra que edição concorrente recusa criação e alterações diretas de definição após início não mudam comando ou autorização do snapshot. Replay Git com 20 etapas constatou 20 para um INSERT mantendo snapshots iguais (95% menos INSERTs no cenário). Três chamadas individuais ao redator produziram o mesmo resultado que um redator compartilhado, com três para uma consulta de credencial. Passaram 29 testes focais, Typecheck Forge e uma integração Delivery em PostgreSQL/Git descartáveis. A primeira integração com regressão após fixture de credencial falhou porque a chave sintética já havia sido restaurada; reordenar os cenários preservou o teste de redaction e toda a integração passou. DSR V73 alinhado, 46 revisões de propriedade vigentes, quatro fontes OAM e contratos de plugins/rotas equivalentes. Inventário 5229 nós, 148 ocorrências em 55 grupos pendentes (antes 158/57), zero ciclos, imports locais não resolvidos e violações de fronteira classificadas. Cobertura global 60/67 (89,6%).

Evidência `GOAL_001_TUNNEL_DELIVERY_LAYERS_EVIDENCE.json`.

Gate Core aprovado em sete comandos, 605 testes aprovados, 4 ignorados, zero falhas e telemetria registrada. Os conjuntos focais e o gate têm sobreposição. Evidência `GOAL_001_TUNNEL_DELIVERY_LAYERS_ACTIVATION.json`.

Reconciliação de conhecimento: nove registros técnicos e quatro funcionais atualizados, 29 vigentes e nenhum desatualizado. 23 referências agrupadas em 12 grupos, evitando 11 revisões repetidas. Evidência `GOAL_001_TUNNEL_DELIVERY_LAYERS_KR_RECEIPT.json`.


## 2026-12-20 — Autenticação de conta, e-mail e MFA (Core 1.19.291)

As fachadas compartilhadas de recuperação/convites, mudança de endereço e MFA mantêm as interfaces públicas. A aplicação depende de portas, com regras de domínio e adaptadores de PostgreSQL, SMTP e criptografia. Os quatro hosts propagam a versão autenticada da sessão para a emissão de MFA. A prova isolada confirmou token único em concorrência, consumo único, rollback de convite com falha de SMTP, cinco tentativas persistidas, invalidação de desafios antigos e revogação por alteração de estado. O tipo LoginAccount pertence agora à porta de conta, sem imports das camadas internas para adaptadores.

Inventário 5289 nós, 133 ocorrências em 52 grupos pendentes (antes 148 em 55). Zero ciclos, imports locais não resolvidos e violações de fronteira. O gate integrado aprovou sete comandos, 607 testes e quatro ignorados, sem falhas. Os testes focais nos quatro ambientes somaram 200 aprovações (há sobreposição com o gate); os quatro typechecks passaram. DSR V74 alinhado, OAM assinado disponível, contratos de plugins e rotas equivalentes. SMTP real e login social/MFA com usuário externo ainda não foram homologados.

Os 29 registros de conhecimento estão vigentes. O plano inicial agrupou 20 referências em 13 grupos, evitando sete revisões repetidas. O indicador é uma contagem de operações, sem extrapolação de economia de tokens. Cobertura formal 60/67 (89,6%); §4 continua parcial. Baseline Git main d2c63cd9, alterações locais.

Evidências: `GOAL_001_ACCOUNT_AUTH_MFA_LAYERS_EVIDENCE.json`, `GOAL_001_ACCOUNT_AUTH_MFA_LAYERS_ACTIVATION.json`, `GOAL_001_ACCOUNT_AUTH_MFA_LAYERS_KR_RECEIPT.json`.


## 2026-12-20 — Login social e extensões de cartão (Core 1.19.294)

Login social OIDC separado em registro de provedores, gateway, domínio, portas, aplicação e armazenamento. Consumo único de state via atualização condicional atômica; concorrência de descoberta compartilhada por emissor. O gateway conserva PKCE, nonce, validação de assinatura e e-mail verificado, e impede redirecionamento na troca do código. PostgreSQL descartável confirmou vínculo único, auditoria única, conta desabilitada rejeitada e somente uma troca de código em callbacks concorrentes.

Extensões de cartões separadas em controller, adaptador, casos de uso, regras e portas de persistência. A prova descartável com replay Git preservou valores e ordem ao incluir vinte itens (20 INSERTs para 1), reordenar os mesmos itens (40 UPDATEs para 1) e registrar cinco contextos (5 INSERTs para 1). As duas consultas simultâneas de descoberta OIDC passaram a uma; comandos de resgate e transação de identidade já vinculada passaram de 6 a 3. Inclusão concorrente, alterações independentes de campos, conversão única e limpeza de valor de dropdown verificadas. Esses resultados medem operações executadas, sem estimativa de tokens ou latência.

Inventário 5354 nós, 118 ocorrências em 49 grupos pendentes (antes 133 em 52). A revisão inclui a fachada de encaminhamento prompt-sessions; suas implementações concretas continuam pendentes. Zero ciclos, violações de fronteiras classificadas e imports locais não resolvidos. Gate em sete comandos, 610 testes aprovados, 4 ignorados, zero falhas e telemetria registrada. Nos quatro ambientes, 76 testes focais aprovados e typechecks concluídos, com sobreposição ao gate. Uma prova de integração de cartões aprovada. DSR V75 alinhado, quatro contratos funcionais assinados equivalentes, 25 fluxos do Registry e OAM assinado reconciliados. A primeira observação OAM apresentou fonte Rumo indisponível; a repetição recuperou as quatro fontes. OIDC externo com autenticação humana permanece pendente.

29 registros de conhecimento vigentes; agrupamento inicial de 17 referências em 10 grupos evitou sete revisões repetidas. Cobertura formal 60/67 (89,6%); §4 continua parcial. Baseline Git main d2c63cd9, alterações locais.

Evidências: `GOAL_001_SOCIAL_CARD_EXTENSIONS_LAYERS_EVIDENCE.json`, `GOAL_001_SOCIAL_CARD_EXTENSIONS_LAYERS_ACTIVATION.json`, `GOAL_001_SOCIAL_CARD_EXTENSIONS_LAYERS_KR_RECEIPT.json`.


## 2026-12-20 — Motor e admissão de acesso (Core 1.19.298)

O motor e guard de acesso foram separados em políticas de rotas, decisões de permissões, casos de uso, portas, persistência e composição NestJS. As quatro fachadas físicas e suas políticas de host mantêm os hashes registrados. JWT, bcrypt, contexto de requisição e credenciais de serviços permanecem nas integrações de host. Grupos, concessões, exceções, revogações e precedência de recusas preservados. A autorização editorial usa o mesmo cálculo por meio de armazenamento vinculado à transação, sem bypass ROOT. O escopo estrito em simulação não consulta os privilégios reais.

As transações de concessão escopada, edição de usuário e perfil persistem mudança, invalidam sessões e gravam auditoria juntas. O usuário protegido é revalidado sob bloqueio. O teste com replay Git em banco descartável comprovou rollback caso a auditoria falhe, revogação após commit e equivalência de concessões. A criação com seis perfis e a atribuição de seis perfis escopados passaram de seis INSERTs para um por operação (83,3% de redução de comandos); decisão de privilégio global passou de seis leituras para cinco (16,7%). Sem projeção de tokens.

Inventário 5399 nós, 113 ocorrências em 48 grupos pendentes (antes 118 em 49), zero ciclos, violações de fronteiras e imports locais não resolvidos. A suíte PostgreSQL de autorização editorial aprovou 58 testes. Os quatro runtimes passaram em 172 testes focais e typechecks na versão anterior à remoção de um import de tipo inutilizado. Gate Core final 1.19.298 aprovado em sete comandos, 611 testes, quatro ignorados, nenhuma falha, telemetria registrada e aprovação vinculada ao inventário e Registry atuais. O primeiro gate encontrou regra estática de compatibilidade ainda apontando à fachada antiga; verificador manteve os predicados e passou a localizar as novas camadas. O segundo encontrou import de tipo inutilizado, já removido. DSR V76 alinhado, OAM com quatro fontes assinadas, contratos de plugins/rotas equivalentes, 25 fluxos disponíveis. Login externo permanece pendente.

Os 29 registros de conhecimento estão vigentes. O plano inicial agrupou 19 referências em 11 grupos, evitando oito revisões repetidas. Cobertura formal 60/67 requisitos (89,6%); §4 continua parcial. Git main d2c63cd9, alterações locais.

Evidências: `GOAL_001_ACCESS_ENGINE_LAYERS_EVIDENCE.json`, `GOAL_001_ACCESS_ENGINE_LAYERS_ACTIVATION.json`, `GOAL_001_ACCESS_ENGINE_LAYERS_KR_RECEIPT.json`.

## 2026-12-20 — Serviços comuns, execução e reexportações (Core 1.19.301)

Core 1.19.300 separou serviços comuns e agrupou consultas. Em 1.19.301 o teste do worker passou a montar a dependência de autorização real com banco sentinela, corrigindo o TypeError da primeira execução complementar. O gate final teve 611 aprovações, zero falhas e quatro casos pulados. Os quatro passaram separadamente no Rumo e no PostgreSQL isolado. A rodada 1.19.300 teve 204 aprovações focais e duas de integração, com possível sobreposição ao gate.

O Diff Analyzer passou em 15 testes e as suítes de observação e validação em 18. OAM recebeu as quatro fontes após duas leituras do Rumo excederem cinco segundos. A última levou 909 ms no Rumo. O histórico de recursos segue incompleto. DSR V78 alinhado, 25 fluxos sincronizados e 29 registros vigentes. Git main d2c63cd9 com mudanças locais.

Recibos em `GOAL_001_FEATURE_SERVICE_LAYERS_*.json`, `GOAL_001_WORKER_GUARD_*.json` e `GOAL_001_DIFF_NAMED_REEXPORT_EVIDENCE.json`.

## 2026-12-20 — Reexportações no OAM

O gate da projeção final foi repetido após a atualização do inventário. 611 aprovações, quatro casos pulados cobertos separadamente, zero falhas. Nas suítes focadas, 33 aprovações em ferramentas, oito no Forge e 11 no Workspace. O evento de sete fontes foi identificado no OAM com cinco métricas conhecidas. O broker de planejamento retornou 12081 bytes. Os 29 registros estão vigentes.

A API Rumo voltou a exceder o tempo de resposta durante o build. API e compilador estavam em espera por memória no mesmo cgroup, com mais de 270 mil eventos high e nenhuma morte por OOM. Elevação temporária de memory.high de 768 para 1280 MiB somente durante o término do compilador, sem alterar memory.max (1536 MiB). Limite restaurado e verificado em 805306368 bytes. Health respondeu HTTP 200 em 174 ms após restauração. Preflight, DSR V78 e observabilidade dos quatro ambientes passaram. A contenção pode voltar em recompilações. Nenhum ajuste permanente ou reinício manual.

Evidências em `GOAL_001_DIFF_REEXPORT_OAM_ACTIVATION.json` e `GOAL_001_DIFF_REEXPORT_OAM_KR_RECEIPT.json`.

## 2026-12-20 — Camadas de telemetria e recursos do Rumo

Na versão 1.0.68, faltou importar componentEvidenceSchema na montagem SQL. A compilação e cinco testes do Forge detectaram a falha. A versão 1.0.69 corrigiu a referência, foi projetada nos quatro ambientes e passou nas validações. Os testes focais tiveram 83 aprovações e 15 casos dependentes de PostgreSQL. A suíte com banco descartável aprovou 49 casos, incluindo os 15. Há sobreposição. A verificação Forge/Core aprovou 611 testes e os quatro casos pulados passaram em execução própria. As cópias dos produtos mantiveram os hashes nas três revisões de responsabilidade atualizadas.

Para Rumo, a unidade de desenvolvimento versionada e a instalada recebem MemoryHigh de 1280 MiB em lugar de 768 MiB. MemoryMax segue em 1536 MiB e MemorySwapMax em 512 MiB. Após a recarga de configuração, o supervisor manteve seu PID. O watcher recompilou e recarregou a API em 62 segundos na rodada válida. A leitura assinada seguinte levou 63 ms. São amostras individuais. O ajuste não assegura ausência de contenção em cargas maiores. A verificação da unidade indicou aviso externo de StandardError em spice-vdagent.service, sem alteração nessa unidade.

Catálogo Forge com 59922 de 60000 bytes após condensar três descrições e atualizar referências. O plano inicial agrupou 49 referências em 13 grupos e evitou 36 revisões repetidas. Isso mede revisões, sem inferência de tokens. 29 registros vigentes. Git main d2c63cd9 com alterações locais. Evidências em `GOAL_001_TELEMETRY_LAYERS_EVIDENCE.json`, `GOAL_001_TELEMETRY_LAYERS_ACTIVATION.json` e `GOAL_001_TELEMETRY_LAYERS_KR_RECEIPT.json`.


## 2026-12-20 · Goal 001 · Cards 1.2.25

Git main d2c63cd9 com alterações locais. Na fixture isolada, quatro vínculos exigiram um INSERT em lote com o mesmo conteúdo do histórico, redução de 75% nas instruções de inserção dos vínculos. A consulta de ciclo retornou duas das quatro linhas existentes. A revisão inicial agrupou 16 referências em seis grupos. As medidas não estimam tokens ou tempo. Foram conciliados quatro catálogos funcionais e nove registros técnicos, com 29 registros vigentes.

Gate Forge/Core com 611 aprovações, 0 falhas e 4 casos omitidos na execução principal. Quatro casos passaram separadamente. Também passaram 24 testes focados e um integrado em PostgreSQL, sem somar execuções sobrepostas. DSR V80 alinhado, quatro ambientes com saúde alinhada, OAM assinado e 25 fluxos sincronizados. Sem inspeção visual ou homologação externa.

Evidências em `GOAL_001_CARD_LINK_LAYERS_EVIDENCE.json`, `GOAL_001_CARD_LINK_LAYERS_ACTIVATION.json` e `GOAL_001_CARD_LINK_LAYERS_KR_RECEIPT.json`.


## 2026-12-20 · Goal 001 · Origem de símbolos reexportados

Git main d2c63cd9 com alterações locais. Na fixture de convergência, o cache por extensão e conteúdo evitou cinco análises sintáticas entre 12 leituras (41,7%). A revisão agrupou 11 referências em seis grupos. Não há extrapolação para tokens. Apenas o catálogo funcional do Workspace precisou de atualização. Cinco registros técnicos foram conciliados e os 29 registros estão vigentes.

Forge/Core com 611 aprovações, 0 falhas e 4 casos omitidos na execução principal. Os quatro casos passaram separadamente. Também passaram 140 testes de ferramentas, 41 focados e oito do contrato Forge, com sobreposição. Quatro ambientes alinhados, DSR V80 sem divergências e 25 fluxos sincronizados. Sem inspeção visual.

Evidências em `GOAL_001_DIFF_BARRELS_EVIDENCE.json`, `GOAL_001_DIFF_BARRELS_ACTIVATION.json` e `GOAL_001_DIFF_BARRELS_KR_RECEIPT.json`.


## 2026-12-21 · Goal 001 · Core 1.19.302 · CMS e correio

Git main d2c63cd9 com alterações locais. O CMS troca o laço por associação em lote. Na fixture com cinco termos, um repetido, foram quatro vínculos e uma instrução INSERT em vez de cinco (80% menos instruções de associação). Uma referência inexistente reverteu conteúdo, histórico e termos. Omitir a lista preserva vínculos e enviar uma lista vazia os remove. O CMS permanece desativado no Forge, sem tabelas de conteúdo. A migração 225 é inerte e sua menção a 325 para CMS está desatualizada. Apenas o banco temporário recebeu o esquema histórico. A revisão agrupou 19 referências em 12 grupos e conciliou quatro catálogos e sete registros técnicos. Os 29 registros estão vigentes. Sem extrapolação para tokens.

Em 20/12, Forge/Core registrou 614 aprovações, 0 falhas e 4 casos omitidos, estes aprovados em execução isolada. Os nove testes focados passaram, com sobreposição. Em 21/12, aprovação Core vigente, DSR V81 alinhado, quatro ambientes saudáveis, OAM assinado e 25 fluxos sincronizados. Sem inspeção visual ou envio externo.

Evidências em `GOAL_001_CMS_MAIL_LAYERS_EVIDENCE.json`, `GOAL_001_CMS_MAIL_LAYERS_ACTIVATION.json` e `GOAL_001_CMS_MAIL_LAYERS_KR_RECEIPT.json`.


## 2026-12-21 — Goal 001 · Prompt Engine (§46) validado

Sol direto falhou na invocação (44.399 tokens). Luna Low passou com descoberta aninhada (41.020 tokens, 28.563 de entrada em cache). A prova local simulada ficou fora dessa contagem. Ver `GOAL_001_HISTORICAL_MCP_NESTED_EVIDENCE.json` (main, base d2c63cd9).


## 2026-12-21 — Goal 001 · Namespaces no Diff Analyzer

Core com 614 aprovações, 0 falhas e 4 casos ignorados que passaram separadamente em PostgreSQL isolado. Passaram 35 testes do DA, 14 da observabilidade e oito comparações pareadas. OKE com 29 registros atuais. Evidências em `GOAL_001_DIFF_NAMESPACE_EVIDENCE.json`, `GOAL_001_DIFF_NAMESPACE_ACTIVATION.json` e `GOAL_001_DIFF_NAMESPACE_KR_RECEIPT.json` (main, base d2c63cd9).


## 2026-12-21 · Goal 001 · Prompts 1.0.55 · Assistente WhatsApp

Git main d2c63cd9 com alterações locais. Na base isolada, oito entregas duplicadas geraram uma entrada no histórico, a falha de histórico desfez a inclusão e quatro consumidores reservaram 23 lembretes distintos. Reservar dez lembretes passou de 13 comandos PostgreSQL para um, por contagem estrutural. Não foi medida economia de tokens.

Forge/Core registrou 614 aprovações, 0 falhas e 4 casos omitidos, estes aprovados separadamente. Cinco testes por projeção e três verificações de rotas compiladas passaram. DSR V82 alinhado, quatro ambientes saudáveis, OAM assinado e 25 fluxos sincronizados. Sem envio externo à Meta.

Evidências em `GOAL_001_WHATSAPP_LAYERS_EVIDENCE.json`, `GOAL_001_WHATSAPP_LAYERS_ACTIVATION.json` e `GOAL_001_WHATSAPP_LAYERS_KR_RECEIPT.json`.


## 2026-12-21 · Goal 001 · Core 1.19.304 · Layouts de cartões

Git main d2c63cd9 com alterações locais. A decoração em lote indexa layouts e impactos por cartão e obtém os plugins uma vez. Nos quatro lotes sintéticos de 100 cartões, as chamadas a registry.list() caíram de 900 para quatro, com igualdade profunda dos resultados. A contagem de chamadas locais não estima tempo, consultas SQL ou tokens.

A primeira validação foi invalidada pela atualização das referências de composição. Após estabilizar as fontes, o Core registrou 614 aprovações, 0 falhas e 4 casos omitidos que passaram separadamente. As suítes focadas tiveram 218 aprovações, nenhuma falha e uma omissão por ser específica de produtos fora da engenharia. Nas quatro APIs compiladas, a porta aponta para o serviço existente e as verificações com dependências simuladas permitiram leitura e negaram escrita. DSR V83 alinhado e 29 registros atuais. Sem teste visual ou chamada real do catálogo remoto.

Ver `GOAL_001_CARD_LAYOUT_LAYERS_EVIDENCE.json`, `GOAL_001_CARD_LAYOUT_LAYERS_ACTIVATION.json` e `GOAL_001_CARD_LAYOUT_LAYERS_KR_RECEIPT.json`.

## 2026-12-21 — Goal 001 · Agentes operacionais em camadas

Publicado em main o commit ded17d51 com 2.543 arquivos. A verificação do Core passou após o envio. A etapa posterior permanece local. O lint do Gastro detectou dois imports de tipos sem uso em 1.0.56. Corrigidos em 1.0.57 e replicados nos quatro ambientes. Na nova execução do Core houve 614 aprovações, 0 falhas e 4 testes pulados. Os quatro casos complementares passaram em PostgreSQL isolado. Os 40 testes focados passaram e podem se sobrepor à suíte.

Ver [evidências](GOAL_001_OPERATIONAL_AGENT_LAYERS_EVIDENCE.json), [validação](GOAL_001_OPERATIONAL_AGENT_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_OPERATIONAL_AGENT_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Sincronização pública OLX no Rumo

Alteração local em main sobre ded17d51. Passaram os 20 testes OLX, TypeScript do Rumo e lint dos sete arquivos. O Core registrou 614 aprovações, 0 falhas e 4 testes pulados. O catálogo inicialmente marcou a regra de idempotência como desatualizada. A comparação confirmou que os dois trechos foram deslocados em uma linha. Novos hashes e revisão funcional recuperaram a regra. A primeira observação OAM teve indisponibilidade no Workspace. A repetição passou.

Ver [evidências](GOAL_001_OLX_WORKER_LAYERS_EVIDENCE.json), [validação](GOAL_001_OLX_WORKER_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_OLX_WORKER_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Múltiplos membros por namespace

Alterações locais sobre ded17d51. Validamos 43 testes do DA, 14 de observabilidade e oito comparações pareadas. O Core registrou 614 aprovações, 0 falhas e 4 casos pulados que passaram em execução separada. A suíte detectou uma leitura indevida da lista de reexportações em acessos dinâmicos durante a otimização. A correção passou na repetição. Ver [evidências](GOAL_001_DIFF_MULTI_NAMESPACE_EVIDENCE.json), [validação](GOAL_001_DIFF_MULTI_NAMESPACE_ACTIVATION.json) e [reconciliação](GOAL_001_DIFF_MULTI_NAMESPACE_KR_RECEIPT.json).

A verificação de integridade aceita regras previamente marcadas como desatualizadas. A conferência individual encontrou sete no Workspace e cinco no Forge. As referências a criação e exclusão de quadros e ao serviço de execução foram revistas em `Functional Catalog/{prod,dev}/rules.json`. Após a reconciliação, 70 de 70 entradas têm hashes atuais (24 no Forge, 23 no Workspace, 15 no Rumo e oito no Gastro). Há regras compartilhadas entre produtos. Esse total mede rastreabilidade das fontes, sem comprovar comportamento em produção.

## 2026-12-21 — Goal 001 · Impacto em regras funcionais

Alteração local em main sobre ded17d51. Dois testes detectaram agrupamento incorreto de regras com o mesmo ID em produtos distintos. Corrigido o uso da identidade do runtime e repetida a suíte com 89 aprovações. A primeira validação do Core foi invalidada por alteração das fontes durante a execução. Na repetição o Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram separadamente em PostgreSQL isolado. Ver [evidências](GOAL_001_FUNCTIONAL_RULE_IMPACT_EVIDENCE.json), [validação](GOAL_001_FUNCTIONAL_RULE_IMPACT_ACTIVATION.json) e [reconciliação](GOAL_001_FUNCTIONAL_RULE_IMPACT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Planejador em camadas

Core 1.19.305 local sobre main ded17d51. Os quatro ambientes passaram nos 20 testes do Planejador, incluindo isolamento entre quadros e persistência em PostgreSQL descartável. O Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram separadamente. Os resultados das suítes podem se sobrepor. Ver [evidências](GOAL_001_PLANNER_LAYERS_EVIDENCE.json), [validação](GOAL_001_PLANNER_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_PLANNER_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Gestão de ambientes no Workspace

Alteração local sobre main ded17d51. Passaram 22 testes do Workspace, 14 de observação e dois de inventário. O Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram separadamente. TypeScript e lint dos arquivos em cópia temporária passaram. Sem reiniciar ou publicar ambientes. Ver [evidências](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_EVIDENCE.json), [validação](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Material das sessões de prompts

Prompts 1.0.58 local sobre main ded17d51. Passaram 12 testes do material nos quatro ambientes e 10 testes das filas do Forge antes e depois. Duas tentativas iniciais falharam por metadados Git ancestrais. A repetição usou /var/tmp. A atualização do registro de responsabilidades invalidou a primeira execução do Core. Na repetição o Core registrou 614 aprovações, 0 falhas e 4 casos pulados que passaram separadamente. TypeScript do Forge e lint do novo módulo e teste passaram em cópia temporária. Ver [evidências](GOAL_001_PROMPT_SESSION_MATERIAL_EVIDENCE.json), [validação](GOAL_001_PROMPT_SESSION_MATERIAL_ACTIVATION.json) e [reconciliação](GOAL_001_PROMPT_SESSION_MATERIAL_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Origem de exportações padrão

Alterações locais sobre main ded17d51. A primeira execução falhou em 14 dos 16 casos iniciais. Após a correção passaram 63 testes do Diff Analyzer, 14 de observabilidade e 113 dos demais arquivos selecionados por impact. Os 20 cenários pareados integram os 63. O Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram separadamente em PostgreSQL isolado. Ver [evidências](GOAL_001_DIFF_DEFAULT_ORIGIN_EVIDENCE.json), [validação](GOAL_001_DIFF_DEFAULT_ORIGIN_ACTIVATION.json) e [reconciliação](GOAL_001_DIFF_DEFAULT_ORIGIN_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Camadas editoriais do Forge

Alterações locais sobre main ded17d51. Passaram 20 testes de plugins e 46 de catálogo e observabilidade. O Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram separadamente. O esquema temporário foi corrigido para incluir updated_at antes de repetir a integração. O gateway respondeu na segunda verificação. TypeScript e lint passaram em cópia temporária. Ver [evidências](GOAL_001_FORGE_EDITORIAL_LAYERS_EVIDENCE.json), [validação](GOAL_001_FORGE_EDITORIAL_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_FORGE_EDITORIAL_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Acesso a tarefas e auditoria de tipos de cartão

Alterações locais sobre main ded17d51. Passaram 6 testes de tarefas, 13 de tipos de cartão e 43 de catálogo, responsabilidades e observabilidade. O Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram separadamente. A repetição da inspeção confirmou saúde alinhada após uma primeira observação incompleta. TypeScript e lint passaram em cópias temporárias. Ver [evidências](GOAL_001_CARD_ACCESS_LAYERS_EVIDENCE.json), [validação](GOAL_001_CARD_ACCESS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_CARD_ACCESS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Contagem local de tokens e assistência documental

Core 1.19.306 em main sobre ded17d51, com alterações locais. Nos quatro ambientes, 43 testes da política passaram e cinco foram pulados por escopo. Os dois testes de assistência OLX passaram. No Core, 614 aprovações, 0 falhas e 4 casos pulados cobertos em separado. As suítes podem se sobrepor. Durante a reconstrução automática, houve leituras incompletas do Workspace e do gateway Forge. A repetição confirmou os quatro ambientes alinhados, DSR V87 sem divergência e OAM disponível. Ver [evidências](GOAL_001_DOCUMENT_TOKEN_AUDIT_EVIDENCE.json), [validação](GOAL_001_DOCUMENT_TOKEN_AUDIT_ACTIVATION.json) e [reconciliação](GOAL_001_DOCUMENT_TOKEN_AUDIT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Marketplace e chat OLX no Rumo

Alterações locais em main sobre ded17d51. Passaram 35 testes de Marketplace e OLX e 43 de catálogo e observabilidade nas fontes aplicadas. No Core, 614 aprovações, 0 falhas e 4 casos pulados cobertos em separado. TypeScript e lint passaram em cópia isolada. O teste comparativo foi ajustado para reconhecer o status parametrizado no SQL. Ver [evidências](GOAL_001_MARKETPLACE_CHAT_LAYERS_EVIDENCE.json), [validação](GOAL_001_MARKETPLACE_CHAT_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_MARKETPLACE_CHAT_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Conferência das execuções e eventos

Em main sobre ded17d51, passaram 17 testes de evidências e 36 de conhecimento e observabilidade. O Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram em separado. O inventário cobre 5.711 nós e mantém 23 grupos por revisar. Ver [evidências](GOAL_001_RUN_CORRELATION_EVIDENCE.json), [validação](GOAL_001_RUN_CORRELATION_ACTIVATION.json) e [reconciliação](GOAL_001_RUN_CORRELATION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Calendário e vínculos com cartões

Em main sobre ded17d51, Core 1.19.307 aplicado aos quatro ambientes. Passaram 44 testes de calendário, onze por ambiente. O Core teve 614 aprovações, 0 falhas e 4 casos pulados que passaram em separado. TypeScript, ESLint e quatro casos adicionais de provedor desativado ou identificador inválido passaram em cópia temporária. A primeira observação de saúde foi parcial. A repetição confirmou os quatro ambientes alinhados e a DSR V88 sem divergências. As provas de persistência usaram PostgreSQL descartável. Ver [evidências](GOAL_001_CALENDAR_LAYERS_EVIDENCE.json), [validação](GOAL_001_CALENDAR_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_CALENDAR_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Projeções de tokens por projeto

Na main sobre ded17d51, tools/orbit/knowledge.mjs e knowledge.test.mjs passaram a tratar cenários opcionais em metrics efficiency. A CLI e localEfficiency no Forge devolveram as mesmas cinco linhas. Passaram 28 testes de ferramentas. A primeira aprovação do Core perdeu validade ao atualizar a projeção do registro arquitetural. Nova execução aprovada com 614 testes, quatro omitidos e depois aprovados em PostgreSQL isolado. Seis registros revisados pelo mesmo arquivo. Consulte [recibo](GOAL_001_PROJECT_TOKEN_RECEIPT.json).

## 2026-12-21 — Goal 001 · Google Calendar e Outlook

Em main sobre ded17d51, o Core 1.19.308 foi projetado nos quatro ambientes. Passaram 78 testes focais (20 no Forge, 19 no Workspace, 20 no Rumo e 19 no Gastro), mais 614 no gate, com 0 falhas e 4 omitidos, estes aprovados em PostgreSQL isolado. A leitura de catálogo falhou duas vezes durante a validação. Nova consulta autenticada respondeu nos quatro runtimes. A comparação local com o código anterior manteve as doze rotas dos provedores. Ver [evidências](GOAL_001_CALENDAR_MIRROR_EVIDENCE.json), [validação](GOAL_001_CALENDAR_MIRROR_ACTIVATION.json) e [reconciliação](GOAL_001_CALENDAR_MIRROR_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Sessões de prompts e fila de comentários

Em main sobre ded17d51, Prompts 1.0.59 projetado em quatro ambientes. Passaram 161 testes focais e 14 verificações dos executores. O gate teve 614 aprovações, 0 falhas e 4 omissões. Quatro testes adicionais passaram em PostgreSQL isolado. A primeira suíte temporária encontrou uma referência Git inválida em /tmp, com duas falhas e uma espera sem conclusão. A repetição com TMPDIR=/var/tmp passou em 16 testes. Ver [evidências](GOAL_001_PROMPT_SESSION_LAYERS_EVIDENCE.json), [validação](GOAL_001_PROMPT_SESSION_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_PROMPT_SESSION_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Nova amostra de contexto

Na main sobre ded17d51 com alterações locais, repetimos via tsx o verificationSource de [evidências](GOAL_001_PROJECT_TOKEN_EVIDENCE.json). Os 17 pares passaram pelas verificações do script. A contagem o200k_base caiu de 123.153 para 17.316 tokens (85,94%). Mantidas as hipóteses de [cenários](GOAL_001_PROJECT_TOKEN_SCENARIOS.json), se 40% dos tokens originais forem elegíveis, a redução projetada é 34,38% antes de novas consultas e 29,38% com consumo adicional de 5% do total original. A amostra sintética cobre política documental e dependências em quatro ambientes. A frequência de expansão dos recortes e a economia de projetos completos continuam sem medição. Os arquivos anteriores preservam a coleta original.

## 2026-12-21 — Goal 001 · Cartões vinculados a registros

Em main sobre ded17d51, o Core 1.19.311 foi projetado nos quatro ambientes. Passaram 200 testes focais, incluindo sete da barra lateral do Gastro. Foram corrigidas duas premissas dos testes sobre a criação do quadro inicial no Workspace e a chave estrangeira de fases do Gastro. A primeira validação do Core detectou o hash antigo do contrato no manifesto. Após a correção, o gate registrou 614 aprovações, 0 falhas e 4 omissões. Quatro testes adicionais passaram em PostgreSQL isolado. Houve sondagens incompletas da web e do OAM do Workspace sob pressão de memória. A repetição confirmou as quatro fontes e a DSR V91 sem divergências. Ver [evidências](GOAL_001_RECORD_CARDS_LAYERS_EVIDENCE.json), [validação](GOAL_001_RECORD_CARDS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_RECORD_CARDS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Agenda e unidades do Gastro

Em main sobre ded17d51, com Core 1.19.311, passaram 81 testes no Gastro com bancos descartáveis. O teste ampliado inicialmente encontrou uma falha de tradução de conflito financeiro. A consulta anterior de membros reproduziu SQLSTATE 42883. Após dois timeouts de catálogo, o limite MemoryHigh da API Gastro passou de 768 para 1.280 MiB. O drop-in de usuário corresponde à cópia em deploy/systemd. MemoryMax de 1.536 MiB e MemorySwapMax de 512 MiB foram preservados. O supervisor manteve o PID e a API respondeu HTTP 200 após a recompilação automática. O PostgreSQL do Forge também ficou em espera por pressão de memória. O drop-in de usuário em forge/deploy/systemd eleva MemoryHigh de 512 a 768 MiB sem trocar o PID nem elevar o teto de 1 GiB. Após uma leitura parcial e um timeout web do Workspace, a nova coleta de 720 horas confirmou quatro fontes e histórico completo. A validação final do Core registrou 614 aprovações, 0 falhas e 4 omissões. Os quatro casos adicionais passaram em separado. Ver [evidências](GOAL_001_GASTRO_AGENDA_UNITS_EVIDENCE.json), [validação](GOAL_001_GASTRO_AGENDA_UNITS_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_AGENDA_UNITS_KR_RECEIPT.json).

## 2026-12-21 — Sensibilidade da economia de contexto, Core 1.19.311

Na main ded17d51 com alterações locais, repetimos a coleta de GOAL_001_PROJECT_TOKEN_EVIDENCE.json (verificationSource, tsx e gpt-tokenizer 3.4.0 o200k_base). Uma tentativa foi descartada após divergência entre as versões do catálogo. Na [nova amostra](GOAL_001_PROJECT_TOKEN_CORE_311.jsonl), as 16 consultas de dependências dos quatro ambientes compartilham um fingerprint. Validamos os totais e até 20 vínculos por direção. Com o recorte documental do Rumo, os 17 pares passaram de 123231 para 17332 tokens, redução de 85,94%.

Para reproduzir os [cenários](GOAL_001_PROJECT_TOKEN_CORE_311.json), executar `node scripts/project-token-scenarios.mjs --evidence "Data Doc/GOAL_001_PROJECT_TOKEN_CORE_311.jsonl"` e consultar `node tools/orbit/cli.mjs metrics efficiency --spec "Data Doc/GOAL_001_PROJECT_TOKEN_CORE_311.json"`. O executor local do Forge e a CLI concordaram nas dez linhas. Passaram três testes de scripts/project-token-scenarios.test.mjs e dois testes direcionados de tools/orbit/knowledge.test.mjs.

Com 40% de todos os tokens originais elegíveis, estimamos 34,37% de redução sem despesas extras e 29,37% se novas consultas consumirem 5% do total original. Separadamente, se cada recorte limitado tiver 25%, 50% ou 100% de chance de exigir uma segunda leitura integral, a projeção cai para 28,22%, 22,06% ou 9,75%, respectivamente. A releitura inclui o JSON completo além do recorte inicial. Não somamos o adicional fixo nesses três cenários. São hipóteses para planejamento. Faltam taxas observadas de elegibilidade, releitura, cache e comparações equivalentes de projetos completos para inferir economia efetiva de cota.

## 2026-12-21 — Goal 001 · Estoque do Gastro

Em main sobre ded17d51, Core 1.19.311, o teste ampliado reproduziu o falso conflito de validade. Após a correção passaram 81 testes do Gastro em PostgreSQL isolado, TypeScript e ESLint. Na verificação do Core passaram 614 testes, com 4 ignorados. Os quatro casos complementares passaram em execução isolada. Os 29 registros estão vigentes. Ver [evidências](GOAL_001_GASTRO_INVENTORY_EVIDENCE.json), [validação](GOAL_001_GASTRO_INVENTORY_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_INVENTORY_KR_RECEIPT.json).

## 2026-12-21 — Contagem de comandos SQL no estoque

Dois ensaios isolados passaram com a mesma sequência sintética da suíte gastro-inventory.postgres.spec.ts, usando o plugin anterior (SHA-256 `c01c74928e3ce1e73dacda8114fc3c3e0d177b685a14d6ba3f949fb1d3e3fe6e`) e as [fontes atuais](GOAL_001_GASTRO_INVENTORY_EVIDENCE.json). O ensaio instrumentou client.query uma vez por cliente adquirido pelo Pool do PostgreSQL 18 e zerou o contador antes de cada chamada. Inclui transação e verificação de Grupo. Autorização e auditoria foram simuladas como na suíte. A edição de mínimo sem alteração da unidade nem do controle de lote caiu de 7 para 6 comandos. Ativar lotes antes do primeiro movimento passou de 8 para 7. Repetir a entrada com a mesma chave e conteúdo passou de 6 para 5. A soma de uma operação de cada tipo passou de 21 para 18 (14,29%). O ensaio não mede duração, economia de tokens ou frequência em uso real.

## 2026-12-21 — Goal 001 · Relatórios do Gastro

Na main sobre ded17d51, o primeiro ensaio de relatórios apontou uma exigência clínica indevida no painel geral. Corrigimos a revalidação para ocultar somente as faixas etárias quando o acesso clínico é revogado. Passaram 83 testes do Gastro em banco descartável, TypeScript e ESLint. Core 1.19.311 com 614 aprovações e 4 ignorados. Quatro casos adicionais passaram isoladamente. Os 29 registros estão vigentes. Ver [evidências](GOAL_001_GASTRO_REPORTS_EVIDENCE.json), [validação](GOAL_001_GASTRO_REPORTS_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_REPORTS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Catálogo OLX do Rumo

Na main sobre ded17d51, os 37 testes de Marketplace e OLX passaram, incluindo a mesma verificação de prontidão e preços executada antes da separação. TypeScript e ESLint passaram. Core 1.19.311 com 614 aprovações e 4 ignorados. Quatro casos complementares passaram isoladamente. Os 29 registros de conhecimento estão vigentes. O plano PostgreSQL com uma imagem válida registrou uma varredura da tabela de imagens em vez das três anteriores, com resposta idêntica. Ver [evidências](GOAL_001_RUMO_OLX_CATALOG_EVIDENCE.json), [validação](GOAL_001_RUMO_OLX_CATALOG_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_OLX_CATALOG_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Spider do Forge

Na main sobre ded17d51, a execução anterior com bloqueio controlado produziu seis eventos para seis aprovações da mesma demanda. A nova versão registrou um. O ensaio também reproduziu omissão de trabalho, repetição de evento, erro em item nulo da IA e coerção indevida de ação. Após a correção passaram 20 testes do Spider, TypeScript e ESLint. Core 1.19.311 com 614 aprovações e 4 ignorados. Quatro casos complementares passaram isoladamente. Os 29 registros de conhecimento estão vigentes. Ver [evidências](GOAL_001_FORGE_SPIDER_EVIDENCE.json), [validação](GOAL_001_FORGE_SPIDER_ACTIVATION.json) e [reconciliação](GOAL_001_FORGE_SPIDER_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Assistente do Rumo

Na main sobre ded17d51, passaram 57 testes focados e 614 do Core. Os quatro casos omitidos na execução geral passaram separadamente. O ensaio de um turno geral reduziu de 12 para 8 as chamadas ao banco simulado. A redução de 33,33% se aplica às chamadas desse caso. Não houve medição de tokens ou latência do provedor. Ver [evidências](GOAL_001_RUMO_ASSISTANT_EVIDENCE.json), [validação](GOAL_001_RUMO_ASSISTANT_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_ASSISTANT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Nutrição do Rumo

Na main sobre ded17d51, passaram 50 testes focados e 614 do Core. Os quatro casos omitidos na execução geral passaram separadamente. A leitura do contexto nutricional dispensa o histórico de revisões e limita a consulta a 12 refeições no banco. O painel conserva o limite de 100. No ensaio isolado com 100 refeições e cinco revisões, o contexto permaneceu idêntico. As consultas passaram de 11 para 9 e as linhas com conteúdo cifrado de 106 para 13 (87,74% a menos). O ensaio não mediu consumo de tokens. Ver [evidências](GOAL_001_RUMO_NUTRITION_EVIDENCE.json), [validação](GOAL_001_RUMO_NUTRITION_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_NUTRITION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Finanças do Rumo

Na main sobre ded17d51, passaram 48 testes focados e 614 do Core. Quatro casos omitidos na execução geral passaram separadamente. O registro USDA agora aponta ao transporte HTTP. O Rumo usa o mesmo UUID ao cifrar e persistir novas categorias e aceita BRL no lançamento gerencial. Em dois ensaios com 1.500 transações, a mediana de CPU do cálculo isolado passou de 213,019 a 5,002 ms (valores mistos) e de 335,464 a 3,258 ms (valores repetidos), com resultados idênticos. Não se mediu a latência total da API ou o consumo de tokens. Ver [evidências](GOAL_001_RUMO_FINANCE_EVIDENCE.json), [validação](GOAL_001_RUMO_FINANCE_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_FINANCE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Financeiro do Gastro

Na main sobre ded17d51, passaram 83 testes focados e 614 do Core. Quatro casos omitidos na execução geral passaram separadamente. As 29 revisões estão em dia. Ver [evidências](GOAL_001_GASTRO_FINANCE_EVIDENCE.json), [validação](GOAL_001_GASTRO_FINANCE_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_FINANCE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Plugin clínico do Gastro

Na main sobre ded17d51, passaram 83 testes focados e 614 do Core. Quatro casos omitidos na execução geral passaram separadamente. As 29 revisões estão em dia. Ver [evidências](GOAL_001_GASTRO_CLINIC_EVIDENCE.json), [validação](GOAL_001_GASTRO_CLINIC_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_CLINIC_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Serviço de voz no Core 1.19.312

Na main sobre ded17d51, o Core 1.19.312 foi projetado no Forge, Workspace, Rumo e Gastro. Passaram 23 casos por produto, 614 testes gerais e os quatro omitidos em execução separada. Após o reinício, a verificação autenticada confirmou os quatro ambientes alinhados. O inventário foi regenerado por divergência nos contratos públicos das quatro camadas afetadas. Foram atualizadas 11 revisões, com 29 registros atuais. Ver [evidências](GOAL_001_ALEXA_VOICE_EVIDENCE.json), [validação](GOAL_001_ALEXA_VOICE_ACTIVATION.json) e [reconciliação](GOAL_001_ALEXA_VOICE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Git no Core 1.19.313

Na main sobre ded17d51, o Core 1.19.313 foi sincronizado nos quatro ambientes. Os 19 testes Git passaram em cada produto. A verificação geral aprovou 614 casos e os quatro omitidos passaram separadamente. Foram atualizadas 11 revisões, com 29 registros atuais. Ver [evidências](GOAL_001_GIT_STORE_EVIDENCE.json), [validação](GOAL_001_GIT_STORE_ACTIVATION.json) e [reconciliação](GOAL_001_GIT_STORE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Records no Core 1.19.314

Na main sobre ded17d51, o Core 1.19.314 foi sincronizado nos quatro ambientes. A suíte de Records passou em cada produto. A verificação geral aprovou 614 casos e os quatro omitidos passaram separadamente. Foram atualizadas 11 revisões, com 29 registros atuais. O Ubuntu registrou interrupções nos validadores temporários de inventário e de Git. Corrigimos a comparação de fontes, conferimos a assinatura contra o arquivo real e testamos seis cenários. As divergências agora encerram a validação com diagnóstico no terminal. Ver [evidências](GOAL_001_RECORD_STORE_EVIDENCE.json), [validação](GOAL_001_RECORD_STORE_ACTIVATION.json) e [reconciliação](GOAL_001_RECORD_STORE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Inicialização e retenção

Na main sobre ded17d51, passaram 78 testes do analisador e observabilidade, 68 das APIs, 614 do Core e os quatro omitidos em execução separada. Seis testes do validador passaram. O alerta do Ubuntu em /var/tmp/orbit339/evidence.py veio de uma asserção sobre o catálogo. O validador agora confere a fonte alterada e o contrato separadamente e encerra divergências esperadas com mensagem controlada. Nenhum relatório do sistema foi apagado. Ver [análise](GOAL_001_DIFF_INITIALIZATION_EVIDENCE.json), [validação](GOAL_001_DIFF_INITIALIZATION_ACTIVATION.json), [conciliação](GOAL_001_DIFF_INITIALIZATION_KR_RECEIPT.json) e [retenção](GOAL_001_RETENTION_BATCH_EVIDENCE.json).

## 2026-12-21 — Goal 001 · Retenção de perdas de telemetria

Observabilidade 1.0.70 sincronizada em Forge, Workspace, Rumo e Gastro. Reproduzido o reenvio do relatório vencido número 10.001. Corrigidos o filtro e a retomada em memória. A regra de sessão do Rumo foi conferida e teve sua referência atualizada. DSR V95 e vínculos das execuções anteriores conferidos. Ver [análise](GOAL_001_LOSS_RETENTION_EVIDENCE.json), [validação](GOAL_001_LOSS_RETENTION_ACTIVATION.json) e [conciliação](GOAL_001_LOSS_RETENTION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Correlação de execuções assistidas

Corrigido HTTP 409 ao consultar revisão de código já concluída. Os três recibos assistidos concluídos foram conferidos. Duas execuções com falha e uma determinística foram rejeitadas no modo assistido. A correlação também recusou 27 parâmetros divergentes e 12 trocas de execução. Não houve nova chamada de IA. Ver [análise](GOAL_001_ASSISTED_BINDINGS_EVIDENCE.json), [validação](GOAL_001_ASSISTED_BINDINGS_ACTIVATION.json) e [conciliação](GOAL_001_ASSISTED_BINDINGS_KR_RECEIPT.json).

## 2026-12-22 — Goal 001 · Histórico de conhecimento

A gravação da configuração de revisão retornava HTTP 400. Após o ajuste no Core 1.19.316 e a sincronização das projeções, o Workspace aceitou a configuração. A execução é uma etapa separada. Ver [análise](GOAL_001_RECORD_HISTORY_EVIDENCE.json), [validação](GOAL_001_RECORD_HISTORY_ACTIVATION.json) e [conciliação](GOAL_001_RECORD_HISTORY_KR_RECEIPT.json).

## 2026-12-22 — Goal 001 · Seleção de registros no contexto

O cartão de revisão de código passou a incluir o plugin de IA depois do HTTP 409. O HTTP 400 seguinte foi reproduzido na preparação de candidatos. A correção no Core foi projetada em quatro ambientes. Ver [análise](GOAL_001_RECORD_SELECTION_EVIDENCE.json), [validação](GOAL_001_RECORD_SELECTION_ACTIVATION.json) e [conciliação](GOAL_001_RECORD_SELECTION_KR_RECEIPT.json).

## 2026-12-23 — GOAL 003 Modular V4 · B00 preparação

Validado o pacote V4 local: 115 arquivos íntegros, 52 etapas e 111 critérios. As suítes determinísticas de roadmap (11 testes) e dispatch (9 testes) passaram. A travessia de dependências no status foi corrigida para terminar sobre caminhos compartilhados, com fixture de regressão e hashes reconciliados no índice do pacote. Nenhum diretório de checkpoints V1–V3 foi localizado em `Data Doc/`; nenhum status histórico foi copiado. O checkpoint e o roteiro B00 estão em `GOAL_003_MODULAR_V4/`. Isso valida a estrutura/orquestração, não o produto. Próxima prioridade após `dispatch.py finish`: P01, sob retomada explícita e configuração do despacho.


## 2026-12-23 — GOAL 003 Modular V4 · P01

O plano OKE inicial encontrou três fontes obsoletas em dois grupos: dois arquivos de `shared/integrated-run-result` e um README em `shared/knowledge-reconciliation`. P01 tratou somente o primeiro grupo; após a conciliação, 28 registros ficaram atuais, um permanece obsoleto (README) e zero grupos estão indisponíveis. Preservada a revisão KR 37 e criada a revisão 38, digest `bc1772aa0fbdca4662c162ca68b1ce4cf7d627cd93a359e740824da2e17241af`, com os 16 enunciados anteriores e hashes atuais de 22 fontes. O teste `node --test tools/orbit/architecture/integrated-evidence.test.mjs` passou 25/25. O recibo assistido continua limitado: houve emissão de `context.describe`, uma entrega não verificada e nenhuma resposta de `knowledge.search`. Relatório/checkpoint P01 em `GOAL_003_MODULAR_V4/`; sem alteração de comportamento de produto.


## 2026-12-23 — P02 consulta lexical MCP (parcial)

O adaptador anuncia o limite em bytes UTF-8 e distingue erros de consulta vazia, excesso de bytes e limite inválido sem registrar a consulta. Core 1.19.318, 33 testes focais e shared check passaram. A causa histórica é indeterminada. Pendentes conciliação KR/DSR e gates Forge → Core; ver `Data Doc/GOAL_003_MODULAR_V4/P02_RELATORIO.md`.


### 2026-12-23 — P04 resolução de módulos no Diff Analyzer

TypeScript resolve aliases e exports próprios com leitura restrita por snapshot. 66 testes focais aprovados, três registros KR compartilhados conciliados. Configuração herdada, alvos externos e casos ambíguos exigem revisão. Catálogo funcional prod depende da conciliação P02; ver GOAL_003_MODULAR_V4/P04_RELATORIO.md e P04_EVIDENCE.json.


### 2026-12-23 — P05 efeitos e contratos (DA)

Ordem de inicialização entre declarações, acessos dinâmicos, efeitos de receptor e limites de namespaces observados com revisão explícita. Fixtures controladas demonstraram a mudança de comportamento, incluindo inicializadores de módulo/classe e receptores. 85 testes passaram e o validador local do Forge aceitou os contadores de aliases, efeitos de assinatura e ciclo+limite. Quatro registros KR compartilhados conciliados. Catálogos funcionais dev/prod aguardam P02; o requisito global 32 continua com as etapas seguintes. Ver GOAL_003_MODULAR_V4/P05_RELATORIO.md e P05_EVIDENCE.json.


### 2026-12-23 — P06 identidade visual parcial

O recorte atual contra d2c63cd9 produziu 29 grupos e quatro candidatos, detalhados em GOAL_003_MODULAR_V4/P06_RECONSTRUCAO.json. O recibo histórico tem detalhes truncados e não registra os hashes do destino, impossibilitando provar a correspondência individual. P06 requer recuperação do snapshot/recibo completo e revisão por grupo.


### 2026-12-23 — P08 correlação assíncrona parcial

Callbacks de webhooks passam a exigir a tentativa vigente e recibos guardam UUID da entrega com deduplicação pelo par operação/tentativa em PostgreSQL isolado. Forge encerra confirmação de turno inválida e invalida atribuição individual de CPU/RSS quando RPC perde confirmação. Core 1.19.319 e Observability 1.0.71 projetados. A migração 343 não foi aplicada aos bancos operacionais. R12 permanece parcial pelos vínculos de execução/transportes restantes e contrato OAM; R13 demonstrado nos cenários locais. Ver GOAL_003_MODULAR_V4/P08_RELATORIO.md, P08_EVIDENCE.json e P08_DSR_PROPOSTA.json.


### 2026-12-23 — P12 gateways e Cloudflared parcial

OAM read-only respondeu nas quatro fontes em 504–1678 ms, mas não encontrou eventos de componente nem conexões observadas em 24 horas; isso não comprova saúde operacional de gateway ou Cloudflared. Preflight local registrou APIs HTTP 200 e quatro UIs indisponíveis; nenhum túnel foi iniciado. Fixtures focais: 24 aprovadas, 4 ignoradas e 1 falha por senha PostgreSQL não textual na conexão SCRAM. R18 segue parcial até haver amostra OAM autorizada e o setup isolado do teste conectar. Ver `GOAL_003_MODULAR_V4/P12_RELATORIO.md` e `P12_EVIDENCE.json`.


### 2026-12-23 — P13 transporte administrativo de credenciais (parcial)

Core 1.19.321 reaplica referências do Cofre após falha HTTP, valida ROOT ativo e versão de sessão, preserva campos de plugin sem suporte a referências e emite recibos de origem sanitizados. A fixture HTTP/PG isolada comprovou 401/403, recusa administrativa, 503, quatro cadernos após duas repetições, backup 0600 criptografado e recuperação de arquivo secundário; 14 recibos de origem coincidem com respostas HTTP do destino. Auditoria do destino comprovada. R19 requer ainda prova de idempotência na janela COMMIT → primeira substituição de arquivo e correlação operacional dos recibos no OAM. Ver `GOAL_003_MODULAR_V4/P13_RELATORIO.md`, `P13_EVIDENCE.json` e `P13_KR_RECEIPT.json`.


### 2026-12-24 — P14 saúde de sessão OLX parcial

A fonte OAM Rumo respondeu em 107 ms, mas retornou zero eventos na janela de 24 h. Preflight local não verifica saúde externa. Fixture atual passou 5 casos e ignorou 1, cobrindo expiração, desconhecido, aviso, privacidade e filtro OAM com dados sintéticos. Hash histórico da implementação de sessão coincide, mas a ausência histórica de sessão não prova estado atual. R20 aguarda evento OLX atual ou leitura autorizada de sessão; sem login, publicação, mensagens, cookies ou CAPTCHA. Ver `GOAL_003_MODULAR_V4/P14_RELATORIO.md` e `P14_EVIDENCE.json`.


### 2026-12-24 — P15 Revalidar arquitetura e produtos (parcial)

Projeção Architecture Registry sincronizada e verificada (25 fluxos); shared check e 45 testes focais determinísticos passaram. Cobertura live confirma 22/22 passos integrados e 104/104 subrequisitos, com 62/67 seções validadas. Catálogo funcional dev diverge, há 15 registros KR stale e OAM não observou eventos na janela. Ver `GOAL_003_MODULAR_V4/P15_RELATORIO.md` e `P15_EVIDENCE.json`.


### 2026-12-24 — P16 Consolidação e decisão (parcial)

Cobertura live recalculada: 62/67 requisitos principais, 104/104 subrequisitos e 22/22 etapas integradas; §§1, 32, 42, 56 e 57 permanecem parciais. A conferência da Definition of Done preservou a matriz e documentou critérios, limites e condições. GOAL 001 não foi encerrado por ausência de prova integral nos §§1, 32 e 42. Ver `GOAL_003_MODULAR_V4/P16_RELATORIO.md` e `P16_EVIDENCE.json`.

## G01 — fundação determinística de inventário (2026-12-24)

Implementado `roadmap.py inventory` com hash e delta de checkpoints/evidências; testes de API e Web, typechecks e compatibilidade passaram. Resultado e limites: `GOAL_003_MODULAR_V4/G01_RELATORIO.md` e `G01_EVIDENCE.json`.

## GOAL 003 V4 — G02

G02 validou T10 localmente. A CLI Orbit cruza o registro do Workspace, os perfis, os contratos de plugins e o lock compartilhado. A extração preservou 62 commits por produto e árvores Git idênticas. Consulte [relatório](GOAL_003_MODULAR_V4/G02_RELATORIO.md) e [evidências](GOAL_003_MODULAR_V4/G02_EVIDENCE.json). A publicação de repositórios externos aguarda os destinos autorizados.


## V4 G03

G03 parcial: inventário CLI incremental, N02/N03 passaram. Estados operacionais ausentes seguem desconhecidos. Consulte GOAL_003_MODULAR_V4/G03_RELATORIO.md.

## V4 G34 — revisão parcial

Proteção contra recursão de npm no executor e 17 testes focais aprovados. G33 continua parcial. Ver [riscos, evidências e retomada](GOAL_003_MODULAR_V4/G34_RELATORIO.md).

## GOAL 004 V4 — handoff parcial

Consolidação registrada no commit `9eac1629c4d9cdbe8151002dab9f6e5b759dff97`. Relatórios [técnico](GOAL_004_V4_RELATORIO_TECNICO.md), [executivo](GOAL_004_V4_RESUMO_EXECUTIVO.md) e [ledger estruturado](GOAL_003_MODULAR_V4/G35_REQUIREMENTS_EVIDENCE.json). Verificar os status parciais em vez de inferir fechamento global.

## P02 retomada

Fixtures MCP 33/33 e shared check passaram. OKE aponta 17 registros obsoletos; conciliação e gate atual pendentes. Ver GOAL_003_MODULAR_V4/P02_RELATORIO.md.

## P06 retomada

Os oito hashes da reconstrução permanecem iguais. R10 permanece parcial por ausência da lista detalhada e snapshot histórico identificados. Ver GOAL_003_MODULAR_V4/P06_RETOMADA_EVIDENCE.json.

## Retomada P08 — gateways de execução

P08 • R12 e R13 validados em fixtures locais. A execução fornece o UUID de origem ao enfileirar, ler, cancelar, reautorizar, abrir, usar e fechar o bridge e registrar entrega. O recibo usa o UUID da requisição assinada em cada chamada. A consulta OAM conserva produto e tentativa e expõe o run nos dois gateways. A ativação da migração 344 nos hosts depende de autorização. [Evidências](GOAL_003_MODULAR_V4/P08_GATEWAYS_EVIDENCE.json).

## GOAL 003 Modular V4 — P09 (2026-12-24)

R14 validado com 37 testes focados aprovados; 15 casos PostgreSQL foram ignorados sem `DATABASE_URL`. Recursos de processo e transporte externo existentes foram conferidos; recibos locais de embeddings reutilizados por hash. GPU e hardware remoto continuam desconhecidos, não zero. Ver `GOAL_003_MODULAR_V4/P09_RELATORIO.md` e `P09_RESOURCE_EVIDENCE.json`.

## P10 — retenção parcial

Fixture PostgreSQL isolada 1/1 e suites Forge 19/19; inventário e deduplicação PostgreSQL do coletor permanecem pendentes. Ver `GOAL_003_MODULAR_V4/P10_RELATORIO.md`.

P10 retomado: R16 validado em duas fixtures PostgreSQL isoladas; R15 continua parcial por classificação e cobertura das fontes. Ver `GOAL_003_MODULAR_V4/P10_RELATORIO.md`.

P10 validado no escopo OAM: inventário dos quatro hosts, políticas de preservação e agregação; duas fixtures PostgreSQL isoladas. Ver `GOAL_003_MODULAR_V4/P10_RELATORIO.md`.

## Retomada P11 — recuperação do coletor

P11 • R17 validado em fixture local com SQLite e PostgreSQL temporários. 1 PASS, 0 falhas. 2.048 entradas, fila de 1.024, 768 persistidas, 256 sem confirmação e 1.024 descartadas. Cinco relatórios únicos, três inválidos. Sem checkpoint durável, total desconhecido. Ver [relatório](GOAL_003_MODULAR_V4/P11_RELATORIO.md).

## Retomada P12 — gateways e Cloudflared

P12 • probes dedicados `gateway_health` HMAC/monitoring.read retornaram 200 nos dois sentidos; OAM registra origem, duração e falha. A consulta OAM Forge→Workspace passa o observer. Forge também informa `cloudflareTunnelEnabled=false`; plugin disabled e processo ausente, sem iniciar túnel. Suíte focal 40/0/1 e typechecks Forge/Workspace passaram. Ver [relatório](GOAL_003_MODULAR_V4/P12_RELATORIO.md) e [evidências](GOAL_003_MODULAR_V4/P12_EVIDENCE.json).

### 2026-12-24 — P13 · R19 validado em ambiente isolado

A migração DEV mantém plano criptografado no banco e trava de sessão até confirmar arquivos e PATCH. A repetição após COMMIT e antes do primeiro rename preservou quatro cadernos. Concorrência e configuração divergente foram recusadas. OAM correlacionou 20 pares sanitizados por UUID, com a falha 503 e a recuperação. Prova HTTP/PostgreSQL local com credenciais sintéticas. Core 1.19.325 e Observabilidade 1.0.73 passaram Forge → Core. A cobertura operacional de §42 segue parcial. Ver [relatório](GOAL_003_MODULAR_V4/P13_RELATORIO.md), [evidências](GOAL_003_MODULAR_V4/P13_EVIDENCE.json) e [checagem](GOAL_003_MODULAR_V4/P13_COMO_TESTAR.md). Baseline main/9ae491fe.

### 2026-12-24 — P02 retomada parcial

33 fixtures MCP aprovadas; Forge → Core passou no commit f8efecef com 607 aprovados e quatro ignorados. Criado KR específico mcp-lexical-contract. Seis registros amplos relacionados permanecem stale. Preflight read-only observou migrações 343–346 ausentes nos quatro runtimes e web Workspace indisponível; DSR permanece bloqueado. Causa do erro histórico indeterminada. Ver GOAL_003_MODULAR_V4/P02_RELATORIO.md e P02_ATUAL_EVIDENCE.json.

## Reenquadramento do aceite P02 — 24/12/2026

R03 e R04 estão validados pelas 33 fixtures e hashes atuais. O recibo Forge → Core pertence ao commit f8efecef e não autoriza promoção no HEAD atual. A conciliação DSR foi executada e permaneceu bloqueada por saúde operacional. Os seis registros amplos seguem obsoletos. Essas pendências de integração global permanecem atribuídas ao P15, critério R21, sem aprovação automática. A causa histórica continua indeterminada. O checkpoint anterior foi preservado em P02_CHECKPOINT_ANTES_REENQUADRAMENTO.json e no Git f22283db. Nenhum teste pesado foi repetido nesta retomada.

P03 (24/12/2026): recibo assistido histórico inspecionado por CLI read-only. R05 parcial: existe resposta emitida de context.describe, uma entrega não verificada e nenhuma resposta knowledge.search; uso agregado não prova consumo dessa capacidade. Evidência: Data Doc/GOAL_003_MODULAR_V4/P03_EVIDENCE.json.

## P03 — Revisão assistida de 24/12/2026 (R05 parcial)

knowledge.search recebeu autorização e excedeu 2.000 ms em 2.001 ms. O canal foi revogado antes da emissão da resposta. A execução 59da2a60-6078-489b-a42f-79513a48223c terminou com zero arquivos alterados. Evidência em Data Doc/GOAL_003_MODULAR_V4/P03_RETRY_EVIDENCE.json. Investigar a latência da recuperação lexical em ambiente isolado, preservar as verificações de acesso e validar o ajuste no host. Exigir orçamento finito e novo recibo autorizado com ambas as respostas no mesmo run.

## P03 — Ajuste local de orçamento e prazo de busca

Aplicado teto de 220.000 tokens por execução de review-code no projeto Orbita. A consulta local levou 1.807 ms para 12 fontes. Com atraso simulado de 40 ms por autorização, expirou aos 2 s e terminou em 2.965 ms com prazo de 5 s. Os dois hosts ainda usam o prazo configurado de 2.000 ms. O recibo de 59da2a60 continua sem resposta da busca. A fixture com 5.000 ms passou. Evidência em Data Doc/GOAL_003_MODULAR_V4/P03_CORRECAO_EVIDENCE.json. R05 parcial.

## P03 — R05 validado na revisão de 24/12/2026

Recibo ac0adda9-065f-4410-8c78-6742d9b89e80. O Workspace autorizou e emitiu context.describe (1.381 bytes) e knowledge.search (3.685 bytes) no mesmo run. A busca levou 3.932 ms. Agente, modelo, orçamento, consumo agregado, escopo e cinco eventos OAM correlacionados. Entrega ao modelo sem confirmação e consumo por ferramenta desconhecido. O Forge registrou zero arquivos alterados. Uso de 154.946 tokens em um turno dentro do limite de 220.000. Evidência em Data Doc/GOAL_003_MODULAR_V4/P03_MAINTENANCE_EVIDENCE.json. As medições anteriores de expiração permanecem históricas.

## P06 — Recibo complementar de identidade visual

O recibo GOAL_001_SETTINGS_BRANDING_LAYERS_EVIDENCE.json, de 12:20 UTC, registra hashes dos dois arquivos Core. Eles coincidem com os oito arquivos atuais nos quatro runtimes. O recibo da análise dos grupos foi capturado às 12:32 UTC e não registra hashes dos oito arquivos nem prova sua identidade naquele instante. A reconstrução conserva 29 grupos e quatro candidatos. Os testes históricos são agregados, sem atribuição individual. A correspondência histórica continua sem comprovação. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_FONTES_COMPLEMENTARES.json. Git baseline d96779e5.

## P06 — Teste focal no Forge

Nove testes do build compilado de workspace-branding no Forge passaram em 580 ms, com zero falhas. Cobrem validação, contraste, escopo, domínio e proxy. A execução não estabelece identidade dos 29 grupos históricos nem cobertura dos demais runtimes. Busca local pelo símbolo identificou somente a reconstrução e não foram encontrados commits inacessíveis no Git. R10 segue parcial. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_TESTE_BRANDING.json. Baseline Git 1470f79935498e04577b4a975bba0c55d938f377.

## P06 — Testes focados nos runtimes

Workspace, Rumo e Gastro passaram nove testes de branding cada em builds compilados, em 609, 578 e 555 ms TAP. A prova complementa os nove testes anteriores do Forge. Não identifica o snapshot histórico nem atribui resultados aos 29 grupos. O recibo de relocação com oito entradas refere-se a outro recorte. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_TESTES_RUNTIME.json. Baseline Git 62cf9476b4bee30e6b984d68fd4d7f0718bc62c3. R10 segue parcial.

## P06 — Busca da saída histórica

Busca por nome do analisador, recibo e símbolo na sessão Codex local de 20/12/2026 não encontrou correspondências. A busca não abrange outras bibliotecas não conectadas. A análise histórica permanece truncada e o vínculo dos 29 grupos não está demonstrado. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_BUSCA_SESSAO.json. Baseline a5d19211.

## Integração auxiliar do Diff Analyzer

A etapa auxiliar foi validada em 935062cb com as alterações registradas no recibo. A CLI produziu o mesmo impactDigest para impact, PCE, DSR, Validation Engine e OKE. O Gate em Git isolado aprovou o candidato simples e bloqueou a importação dinâmica ambígua, mesmo após as verificações passarem. Os 153 testes focados passaram em série. P06/R10 segue parcial. O aceite de P07 e a liberação de G12 dependem do fluxo oficial V4. Relatório em Data Doc/GOAL_003_MODULAR_V4/GOAL_AUX_INTEGRACAO_DIFF_RELATORIO.md.

## P06 — Comparação do hash histórico

A reprodução da análise atual sobre a baseline histórica retornou 29 grupos e quatro candidatos. O referenceHash atual 5e5e81f5cf24137cf1a3350f53b0b9f2d55ef6b2621a6f26413b35f6012bf376 difere do histórico 249af1f24ad9136e29bfe63a998937b369888cf0892ae633fc04c86d9f05e90b. O hash inclui entradas e analisador, portanto não identifica sozinho qual componente mudou. Foram examinados 9.140 blobs Git locais entre 5 KB e 500 KB; as versões de diff-analysis, diff-module-targets e architecture-observation registradas no recibo não foram encontradas. A evidência e o limite da busca estão em Data Doc/GOAL_003_MODULAR_V4/P06_HASH_HISTORICO.json. Git baseline 4cf99431853b30cc2994d931816a2c9daa8095db. R10 permanece parcial.


## GOAL 003 consolidado — base 22ea6037ffbc

[Conciliação e retomada](GOAL_003_CONSOLIDADO/CONCILIACAO.md). Dos 52 IDs, 14 têm validação histórica preservada, oito são parciais e 30 aguardam execução oficial. R10 segue parcial. A comprovação de R11 é o próximo trabalho. Os recibos da pasta antiga estão em `Backup de Documentos/GOAL_003/V4/recibos/`.

## 2026-12-24 — P07 · R11 validado no consolidado

O ticket de P07 foi confirmado pelo operador. Em main/9975e6c872ca, conferi as 12 fontes de 4cf99431 e reproduzi o digest anterior no recorte auxiliar. A revisão do delta coincidiu em impact, PCE, DSR, OKE e plano de validação. As provas em Git isolado conferiram o Gate. Ampliei a verificação do cache entre bases idênticas em conteúdo e a inspeção da migração com projeção. Seis testes focados e 34 das suítes selecionadas passaram em série, com sobreposição. Compatibilidade passou nos quatro runtimes. Gate bloqueou a importação ambígua apesar dos checks verdes. R10 segue pendente em P06. G03 é a próxima prioridade do despacho. Conferir [relatório](GOAL_003_CONSOLIDADO/P07_RELATORIO.md) · [recibo](GOAL_003_CONSOLIDADO/P07_EVIDENCE.json) · [roteiro](GOAL_003_CONSOLIDADO/P07_COMO_TESTAR.md).

## 2026-12-25 — GOAL 003 consolidado · G03 parcial

A CLI reversa read-only inventariou os quatro runtimes configurados, 18 alvos do plano G02, três escopos ACM, 15 refs candidatas e três worktrees; registry de arquitetura com 148 nós, 286 relações e oito referências de diagramas alinhadas. A repetição pinned terminou com fingerprint estável, quatro caches PSR reutilizados e zero revarreduras. Quatro testes serializados passaram, incluindo fixture de órfão/porta/artefato que não escreveu no registry. Primeira captura seguida de uma alteração real no hash fonte do CLI; a repetição subsequente ficou sem delta. Tempo medido na leitura fria: 6,79 s, pico 245.976 KiB. Nenhum serviço foi iniciado ou consultado.

O snapshot registra 84 fatos de deployment/mount/registry/operação como desconhecidos, sem inferência. As condições de nova coleta estão em `G03_EVIDENCE.json`; G03 fica parcial enquanto essa evidência operacional e a ligação de alguns worktrees/árvores G02 não forem resolvidas. P07/R11 permanece validado; P06/R10 continua parcial. Ver `GOAL_003_CONSOLIDADO/G03_RELATORIO.md`, `G03_INVENTARIO.json`, `G03_EVIDENCE.json`, `G03_CHECKPOINT.json` e `G03_COMO_TESTAR.md`.

## 2026-12-25 — P06 consolidado, revisão R10 parcial

Os 29 grupos reconstruídos e quatro candidatos receberam rastreio individual em `GOAL_003_CONSOLIDADO/P06_GRUPOS_RASTREIO.json`, com revisão das rotas, autorização, injeção e testes históricos disponíveis. O hash histórico divergente e a captura truncada impedem comprovar a identidade exata dos grupos; R10/§32 seguem parciais. Ver `P06_RELATORIO.md` e `P06_EVIDENCE.json` na mesma pasta.

## 2026-12-25 — P14 · R20 parcial

OAM respondeu na janela atual de 24h, porém sem observação OLX; health check Rumo marcou BLOCK/divergent e não certifica o provedor externo. Fixtures atuais: 5 passaram, 1 skip; nenhuma chamada OLX. Estado da sessão atual permanece desconhecido até evento `olx_session_check` ou fonte read-only autorizada. Ver `GOAL_003_CONSOLIDADO/P14_RELATORIO.md` e `P14_EVIDENCE.json`.

## 2026-12-25 — P15 · revisão global parcial

`shared check` e projeção de diagramas passaram; cobertura reportou 62/67 seções, 104/104 subrequisitos e 22/22 passos com cinco seções parciais e Goal incompleto. Catálogo funcional dev falhou identidade/fingerprint; plano KR encontrou 26 fontes stale/32 grupos. OAM de uma hora não observou recibos entre nove relações instrumentadas. R10 e R20 continuam parciais. Ver `GOAL_003_CONSOLIDADO/P15_EVIDENCE.json` e relatório.

## 2026-12-25 — P16 · fechamento GOAL 001 não aprovado

Consolidação atual: 62/67 seções validadas; §§1, 32, 42, 56 e 57 parciais; 104/104 subrequisitos e 22/22 passos registrados. GOAL 001 permanece ativo/parcial. P07/R11 validado; P06/R10, P14/R20 e P15/R21 preservam condições abertas. Ver `GOAL_003_CONSOLIDADO/P16_RELATORIO.md` e `P16_EVIDENCE.json`.

## 2026-12-25 — G33 · regressão final parcial

Checks estruturais, plano serial, projeções e pacotes compartilhados passaram. Matriz de 111 critérios não foi integralmente executada: falta npm funcional e PostgreSQL nativo 16 (local há PG18.7). R11 e R23 foram reusados; demais estados permanecem sem PASS novo no checkpoint. Ver `GOAL_003_CONSOLIDADO/G33_RELATORIO.md` e `G33_EVIDENCE.json`.

### G34 consolidado — revisão parcial

107 testes focais passaram em série. G33 ainda precisa da matriz completa por runtime. [Relatório e condições de retomada](GOAL_003_CONSOLIDADO/G34_RELATORIO.md).

### GOAL 003 G35 — consolidado parcial

Criados o ledger de critérios, relatório técnico e resumo executivo GOAL 004 consolidado. O ledger registra somente checkpoints atuais da pasta consolidada e deixa etapas sem checkpoint como não iniciadas. A validação estrutural não fecha os fluxos globais. Consulte `GOAL_003_CONSOLIDADO/G35_RELATORIO.md` e `GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md`.

### G03 resumed

Inventory repeat at current HEAD produced stable fingerprint, four cache hits, zero rescans and 4/4 fixtures. 84 operational facts still lack OAM/deployment source.

### P14 revalidado

OAM respondeu sem evento de componente OLX; preflight Rumo permanece BLOCK/NOT_VERIFIED. Fixture de sessão passou 5/5 e 1 skip. Sem operação externa.

### P15 revalidado\n\nChecks repetidos no HEAD atual. Catálogo dev e KR continuam pendentes; cobertura global continua parcial. Evidência em GOAL_003_CONSOLIDADO/P15_EVIDENCE.json.\n
### P16 decisão de cobertura

Cobertura atual não autoriza fechar GOAL 001. Cinco seções seguem parciais; GOAL 003 continua e deve avançar pelos Goals independentes.

### P06 — revalidação

29 grupos e quatro candidatos recontados. Oito arquivos conservam seus hashes. R10 permanece parcial devido à ausência de prova da correspondência histórica e dos vínculos por símbolo. Consulte GOAL_003_CONSOLIDADO/P06_REVALIDACAO.json.

### G03 — OAM read-only

Janela de 24h respondeu com 100 eventos, sem observações identificadas para CONTROL/ACM/mount/deployment. Os fatos continuam unknown por falta de recibo autoritativo.

### Dependências de G04

G01 e G02 fornecem as bases obrigatórias. G04 revisa o inventário parcial de G03 e testa T11 em DEV isolado. Os recibos operacionais ausentes continuam pendentes em G03.

### G04 · Identidade global

Identidade global do Workspace implementada. T11 verificado em DEV com 40 inserções concorrentes, restauração e busca autorizada.

## 2026-12-25 — G05 · GVM validado

Commits de Cards com código permanente recebem subject `[CARD][número] - descrição` e trailers versionados; tags SemVer namespaced carregam manifesto canônico, anotação imutável e índice Workspace com recuperação idempotente. A fonte `@orbit/core-source` está em 1.19.337 e as quatro projeções passaram `shared check`. Testes focados: 7/7; TypeScript do API Workspace passou. Sem release ou alteração remota. Componentes/Cards relacionados ainda não têm catálogo autoritativo completo e T12 operacional segue para G13. Ver `GOAL_003_CONSOLIDADO/G05_RELATORIO.md`, `G05_EVIDENCE.json`, `G05_CHECKPOINT.json` e `G05_COMO_TESTAR.md`.


O inventário determinístico foi atualizado no baseline `80f89e58` e passou N01–N03. O candidato local privado foi verificado em 18 alvos e três mounts DEV; repeat manteve o fingerprint, reutilizou quatro caches e fez zero rescans. A leitura OAM de 720h foi parcial (Workspace Native indisponível, zero recibos por target); 84 fatos continuam `unknown` com owners e retry. Isso não autoriza estado operacional ou promoção, mas não bloqueia G06. P06/R10 permanece pendente. Consulte `GOAL_003_CONSOLIDADO/G03_RELATORIO.md`, `G03_INVENTARIO.json`, `G03_EVIDENCE.json` e `G03_CHECKPOINT.json`.

## G06 · Contratos e segurança base

2338 aprovados, 48 ignorados, 0 falhas pendentes em 2386 casos da matriz serial. T35 passou nos quatro runtimes. A validação de Cards e a redação de credenciais em contexto, evidências e patches agora compartilham regras no Core. ACLs, recuperação, ferramentas, Git e painel foram exercitados localmente, incluindo PG16 descartável. R10 continua parcial. [Contratos e escopo](GOAL_003_CONSOLIDADO/G06_RELATORIO.md) · [Evidências](GOAL_003_CONSOLIDADO/G06_EVIDENCE.json) · [Roteiro](GOAL_003_CONSOLIDADO/G06_COMO_TESTAR.md).

## G07 · Gate de valor e fronteiras de engenharia

Gate de valor integrado ao IG e ao Registry. N04–N06 passaram em Git local. A bateria focada registrou 183 aprovações. A retomada serial complementar registrou 139 aprovações, 1 caso ignorado e duas falhas verificadas à parte. O orçamento interrompeu a primeira matriz ampliada. O plano Core voltou a reconhecer o scaffold candidato após refresh controlado. P06/R10 permanece parcial. [Relatório e ADR](GOAL_003_CONSOLIDADO/G07_RELATORIO.md) · [Evidência](GOAL_003_CONSOLIDADO/G07_EVIDENCE.json) · [Checkpoint](GOAL_003_CONSOLIDADO/G07_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G07_COMO_TESTAR.md).

## G08 · Refatoração incremental do Forge e isolamento de extensões

Forge preservou 70 plugins e o hash do catálogo com 110 leituras a menos. Na fixture, a extensão acionou apenas a API do novo produto. O pipeline bloqueou a regra específica no host e manteve as exigências de revisão após o reparo. Testes seriais e PostgreSQL 16 temporário. P06/R10 continua parcial. O próximo despacho é G09. [Relatório](GOAL_003_CONSOLIDADO/G08_RELATORIO.md) · [Provas](GOAL_003_CONSOLIDADO/G08_EVIDENCE.json) · [Roteiro](GOAL_003_CONSOLIDADO/G08_COMO_TESTAR.md)

## G09 · UCS, schemas, outbox e consistência entre fontes

T15 e T18 validados em DEV isolado. A recuperação manteve um Card, um commit e uma tag na revisão reenviada. 17 schemas, 10 consumidores e dois compiladores de produto. Na amostra, o contexto passou de 21584 para 8695 bytes. Incremental com recibo de 2293 bytes. P06/R10 parcial e P07/R11 validado. O roteiro e os recibos aguardam seleção manual da etapa seguinte. [Relatório](GOAL_003_CONSOLIDADO/G09_RELATORIO.md) · [Checkpoint](GOAL_003_CONSOLIDADO/G09_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G09_COMO_TESTAR.md) · [Evidência](GOAL_003_CONSOLIDADO/G09_EVIDENCE.json)

## G10 · Baseline, SEE e autoevolução isolada

T03, T04 e T06 passaram em DEV isolado. A geração estável verificou quatro consumidores e o mesmo artefato chegou aos dois destinos de laboratório. O sincronizador preservou o trabalho concorrente. Três falhas e uma interrupção recuperaram a versão saudável. O próximo despacho nominal é G11. P06/R10 segue parcial. [Relatório](GOAL_003_CONSOLIDADO/G10_RELATORIO.md) · [Checkpoint](GOAL_003_CONSOLIDADO/G10_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G10_COMO_TESTAR.md) · [Evidência](GOAL_003_CONSOLIDADO/G10_EVIDENCE.json)

## G11 · CONTROL supervisor e BIOS visual independente

A BIOS recuperou Forge e Workspace descartáveis com ambos fora do ar. DEV e HOMOLOG ficaram sem autoridade. A tela Ambientes e a BIOS exibiram o mesmo recibo de reinício. Candidato local control-dev. A entrega efetiva depende da homologação e da transferência de autoridade. [Relatório](GOAL_003_CONSOLIDADO/G11_RELATORIO.md) · [Checkpoint](GOAL_003_CONSOLIDADO/G11_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G11_COMO_TESTAR.md) · [Recibos](GOAL_003_CONSOLIDADO/G11_EVIDENCE.json)

## G12 · Conciliação global e validação incremental

O ensaio isolado de G12 promoveu o mesmo artefato de HOMOLOG para uma réplica descartável, conferiu saúde e registrou a baseline sucessora. O gate revalidou cinco de sete componentes e reutilizou duas provas. A troca após homologação foi recusada. O DEV ocupado conservou a edição. O ensaio por CLI está no [painel GRG](GOAL_003_CONSOLIDADO/G12_PAINEL.html). O escopo DEV real mostrou 222 componentes e uma dependência sem registro, `gastro-oceanica/alexa-orbit->gastro-oceanica/ai`. A entrega em produção segue bloqueada. A transição de autoridade do CONTROL e a ativação do ACM estão pendentes. A análise de P07/R11 permaneceu validada e P06/R10 parcial. Registro de G12 concluído em feature/G12. A entrega está limitada ao candidato DEV. [Relatório](GOAL_003_CONSOLIDADO/G12_RELATORIO.md) · [Evidências](GOAL_003_CONSOLIDADO/G12_EVIDENCE.json) · [Checkpoint](GOAL_003_CONSOLIDADO/G12_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G12_COMO_TESTAR.md)


## G13 · Cards JSON e registro de execuções

T12 e T16 passaram em DEV isolado pela Orbit CLI. A fixture usou o PostgreSQL de Cards e UCS, dois Git temporários e um processo local com eventos sintéticos no formato Codex CLI. O histórico reconstruiu duas revisões, sete tentativas e um vínculo de código. O conteúdo permaneceu no registro privado e o índice recebeu metadados autorizados. G14 cobre a interface. G16 e G18 cobrem as integrações de execução e provedores. P06/R10 segue parcial. [Relatório](GOAL_003_CONSOLIDADO/G13_RELATORIO.md) · [Checkpoint](GOAL_003_CONSOLIDADO/G13_CHECKPOINT.json) · [Roteiro](GOAL_003_CONSOLIDADO/G13_COMO_TESTAR.md) · [Evidências](GOAL_003_CONSOLIDADO/G13_EVIDENCE.json)

## G14 · Comparação de versões e evidências do Card

O Histórico do host Workspace DEV permite comparar duas versões da demanda, da gestão ou do desenvolvimento e selecionar o par usado por uma tentativa. A projeção liga o diff ao Card, à revisão, ao contexto e ao recibo de execução. Um candidato selado exibe a tag e os commits dos repositórios correspondentes.

Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 parcial e P07/R11 validado. [Relatório](GOAL_003_CONSOLIDADO/G14_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/G14_COMO_TESTAR.md) · [Evidências](GOAL_003_CONSOLIDADO/G14_EVIDENCE.json)

## G31 · WCX · Kanban, lista e detalhe acessível

No Workspace DEV, o quadro e a lista abrem a mesma demanda pelo número G04. A visão geral orienta o próximo passo e permite editar o contexto e mover o Card. O detalhe reúne refinamento, desenvolvimento, execução e histórico, com equipe e situação de entrega sob demanda.

Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 parcial e P07/R11 validado. [Relatório](GOAL_003_CONSOLIDADO/G31_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/G31_COMO_TESTAR.md) · [Evidências](GOAL_003_CONSOLIDADO/G31_EVIDENCE.json)

## G32 · WCX e autoria revisada por campo

O laboratório DEV do Workspace oferece refinamento intencional no Card. A pessoa revisa o diff, escolhe os campos, edita e confirma a versão que seguirá para o Forge de teste.

Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 parcial e P07/R11 validado. [Relatório](GOAL_003_CONSOLIDADO/G32_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/G32_COMO_TESTAR.md) · [Evidências](GOAL_003_CONSOLIDADO/G32_EVIDENCE.json)

## G33 · Regressão integrada por delta

G33 parcial. Quatro ambientes DEV descartáveis passaram nas oito inicializações de banco, typecheck, lint e build. A regressão inicial encontrou falhas no Bridge e na numeração de Cards com prefixo. O delta também cobriu o comportamento dos produtos sem identidades do Workspace. [Relatório](GOAL_003_CONSOLIDADO/G33_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/G33_COMO_TESTAR.md) · [Matriz e recibos](GOAL_003_CONSOLIDADO/G33_EVIDENCE.json)


## G34 · Revisão dos riscos de integração após G33

O manifesto conserva G34 parcial enquanto G33 aguarda R10, R20, R21 e R24. Os 30 critérios próprios têm prova no escopo declarado.

Os 30 critérios de G34 foram aceitos no escopo registrado. A reavaliação local cobriu as seis pendências da primeira revisão. A decisão não promove produtos. [Revisão](GOAL_003_CONSOLIDADO/G34_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/G34_COMO_TESTAR.md) · [Evidências](GOAL_003_CONSOLIDADO/G34_EVIDENCE.json)


## P14 · R20 verificado em DEV por leitura nativa e fixture PostgreSQL

R20 foi verificado em DEV com sete testes locais, sem falhas ou saltos. O aviso de expiração passou com transporte simulado. A leitura nativa do Rumo respondeu sem evento de sessão na amostra. A saúde da conta continua desconhecida e o runtime aparece divergente no preflight. A decisão do operador dispensou conta real na OLX e comprovação interativa até segunda ordem. Válido para a leitura e as verificações locais em DEV. Qualquer atestado de sessão vigente ou implantação operacional fica fora deste aceite. Ver `Data Doc/GOAL_003_CONSOLIDADO/P14_RELATORIO.md`.


## P15 · Revalidação por delta do catálogo e das projeções

Shared íntegro. Identidade do catálogo e projeção reparadas. Quatro catálogos válidos e nenhuma regra vencida. A projeção de oito diagramas está sincronizada dentro de 25 fluxos e 148 componentes. Passaram 15 testes de grafo e métricas do Workspace e 32 de catálogo, evidência e topologia. A suíte HTTP anterior de Atlas e Portal foi aproveitada após conferência de revisão. Prova de navegador dispensada por decisão do operador e vedada no host. Os 27 registros com delta cobrem 53 grupos únicos. O inventário local classificou 52 fontes com hash diferente e uma realocada para o arquivo do V4. A cópia de P08 confere byte a byte. O registro vigente consulta o caminho antigo. Cada nova revisão exige entrega, fontes, verificação e revisão funcional por proprietário. A projeção atualizada alterou uma entrada que agora também exige revisão. OAM em leitura de uma hora com três eventos amostrados, três métricos, zero conexões observadas em nove instrumentadas e Workspace nativo indisponível. O preflight de leitura do Workspace registrou BLOCK, divergent e NOT_VERIFIED. Saída de escopo local é a obtenção de recibo na origem operacional saudável. Sem iniciar serviços ou gerar tráfego de produto. [Relatório](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md) · [Evidências](GOAL_003_CONSOLIDADO/P15_EVIDENCE.json)


## P16 · Recontagem após P14/R20 e conciliação de P15

P16 em 62ccc871 · R23 passou na conciliação de 67 seções, 104 subrequisitos e 22 etapas determinísticas com vínculos atuais. O GOAL 001 tem 62 seções validadas e cinco parciais. R24 conserva §§1, 32, 42, 56 e 57 em aberto e goalComplete=false. Aceites locais de P14 passaram em sete ensaios. Catálogo e projeção corrigidos em P15. A conciliação do conhecimento e a janela operacional do Workspace seguem em aberto. O recibo anterior não sustenta uma aprovação integral. Consulte `Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md` e `P16_COMO_TESTAR.md`.


## G33 · Conciliação dos recibos P14, P15 e P16

P14/R20 agora tem leitura dos metadados locais, sete testes sem saltos e escopo DEV. A conta atual da OLX permanece desconhecida e a prova externa foi dispensada. P15 corrigiu os quatro catálogos e os 25 fluxos, com 15 casos da projeção e 32 casos de topologia e catálogo. R21 continua aberto pelos 27 registros de conhecimento e pela falta de telemetria correlacionada do Workspace. P16 preserva a decisão parcial após nova prova da execução determinística. R10 permanece pendente. A revisão integrada tem 108/111 aceites no escopo de cada prova. R10, R21 e R24 pendentes. O checkpoint de regressão continua parcial. Ver `Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json` e o roteiro complementar do G33.


## G34 · Revisão dos 30 critérios depois da conciliação de P14 a P16

Os 30 critérios de G34 foram conciliados com a rodada G33 atual. Todas as 91 entradas estáveis do corte anterior tiveram hashes conferidos. Os seis insumos divergentes são recibos e relatórios posteriores. O aceite local de R20 elevou a matriz integrada para 108/111. Restam R10, R21 e R24 na dependência forte de fechamento. G34 conserva o estado parcial por revisão. Ver `Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md` e `G34_COMO_TESTAR.md`.


## G35 · Correção da consolidação modular

**G35 · Consolidado parcial e despacho por delta.** 46/52 etapas validadas ou reaproveitadas (88,5%). Com os créditos de referência, 372,5 de 425,625 (87,5%). A revisão G33 traz 108/111 critérios aceitos nos limites documentados (97,3%). P06 em R10, P15 em R21 e P16 em R24 permanecem parciais, com reflexo nos despachos G33, G34 e G35. A publicação em Git conserva o relatório intermediário. O fechamento de revisão está em [GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md](GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md). A ação local de verificação é `python3 -B scripts/goal003_closure.py --check`.

## P15 · Conhecimento revisado e diagnóstico do Workspace

KR em dia nos cinco escopos. Das 32 chaves, 27 receberam revisão funcional e cinco já estavam vigentes. O plano oficial passou de 27 pendências em 53 grupos para zero. Os quatro catálogos mantêm 70 regras atuais. O total de testes desta retomada inclui 300 casos de contrato e uma prova do adaptador do Workspace em PostgreSQL 16 descartável. A conferência DSR em proposta local avaliou as 27 chaves revisadas sem divergências. OAM parcial. Workspace nativo indisponível em 1 h e 24 h. A janela de 24 h amostrou 20 eventos e registrou zero de nove conexões instrumentadas. A API e a web responderam HTTP 200. A inspeção local identificou 185 de 190 migrações aplicadas. Faltam 343 a 347. A consulta depende da relação criada pela 347. A reprodução isolada delimitou a falha de esquema. P15 continua parcial por R21. A prova de R22 conserva os 22 vínculos determinísticos, a avaliação assistida parcial e 62 de 67 seções aceitas. P06, P16 e G33 a G35 seguem parciais. Base `f5d87d21c12da4e21eb391e2af4b34ee610aba7f`, referência de entrega no histórico de `P15_CHECKPOINT.json`. [Relatório](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) · [Como testar](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md)

## P16 · Decisão de encerramento após as revisões de conhecimento de P15

R23 passou. A matriz tem 62 de 67 seções aceitas, 104 de 104 subrequisitos validados e 22 passos determinísticos correlacionados na mesma execução. A avaliação assistida continua parcial. A revisão dos 13 critérios da Definition of Done confirmou oito aceitos e cinco parciais. R24 continua bloqueado. Faltam evidências de origem e efeitos dinâmicos em §32 e atribuição, retenção e correlação operacional em §42. O resultado mantém §§1, 56 e 57 em aberto. O OKE tem 32 chaves atuais e 0 vencidas. 27 entregas e 53 grupos de revisão resolvidos. A leitura DSR em modo de proposta registrou zero divergências nas 27 chaves. Os quatro catálogos mantêm 70 regras vigentes. O ensaio isolado passou após a migração 347. Na leitura de P15, a fonte nativa do Workspace estava indisponível e foram observadas 0/9 conexões tanto em 1 h quanto em 24 h. Retomar pelos critérios de P06/R10 e P15/R21. A cobertura apoiada por IA permanece registrada separadamente. Sem promoção. Referência Git `4f6748f1dc5f27b042c6be0a425510b700c3e352`. [Relatório e roteiro](GOAL_003_CONSOLIDADO/P16_RELATORIO.md) · [Matriz](GOAL_001_COVERAGE_MATRIX.json).

## GOAL 003 · G33 após P15 e P16 · 1d9bf904

A revisão das 27 chaves foi concluída. As seis etapas parciais são P06, P15, P16, G33, G34 e G35. G33 parcial com 108 de 111 critérios aceitos. R10 exige conciliação histórica, R21 depende de telemetria nativa do Workspace e R24 depende da cobertura global. Ver Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md e G33_EVIDENCE.json em deltaReview.

## GOAL 003 · G34 sobre b18e1ca5

30 critérios conciliados com os responsáveis de G33. Dos 101 arquivos anteriores, 93 preservaram os hashes e oito mudaram. G33 segue parcial em R10, R21 e R24. Ver Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md e reviewUpdate em G34_EVIDENCE.json.

## 26/12/2026 — P06 e R10 conciliados

P06 validado sobre main 8b593577. O hash da observação histórica foi reproduzido, com quatro candidatos rastreados em Forge, Workspace, Rumo e Gastro Oceânica. Passaram 56 testes locais e 15 do despacho. P15 reavalia R21. R24 permanece pendente. [Conciliação dos 29 grupos](GOAL_003_CONSOLIDADO/P06_CONCILIACAO.md) e [roteiro](GOAL_003_CONSOLIDADO/P06_COMO_TESTAR.md).

## P15 em 26/12/2026 — revalidação após P06

P15 validou R21 e R22 no escopo local. Saúde do Workspace alinhada com 190/190 migrações. P16 reavalia R24. Sem alteração do produto ou promoção. Ver [relatório](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) e [roteiro](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md).

## P16 · 26/12/2026 · Fechamento do GOAL 001 em DEV

1. O GOAL 001 está concluído para os requisitos aplicáveis em DEV.
2. A matriz confirma 67 seções, 104 subrequisitos e 22 passos da mesma execução determinística.
3. R10 e R11 foram conciliados. O analisador recusou a importação ambígua.
4. O laboratório confirmou o artefato em homologação e réplica e recusou o destino real.
5. Quatro fontes responderam. Sete relações tiveram tráfego e as nove passaram em banco privado.
6. As sete tabelas operacionais respeitaram os 30 dias. As 29 sentinelas foram preservadas.
7. Ramo assistido parcial, provedores dispensados e promoção bloqueada. G33 a G35 seguem parciais.
8. Base main em 6bac3089. Consulte GOAL_003_CONSOLIDADO/P16_COMO_TESTAR.md e o histórico do checkpoint.

O ensaio isolado levou 18,73 s e usou até 316.284 KiB de RSS. A execução serial das sete suítes complementares levou 153,77 s e usou até 502.312 KiB de RSS. A revisão não reiniciou serviços nem alterou bancos dos produtos.

Base main em `6bac3089c481823078d737760b3244bd246fdafb`. P06 em `c6a43b38`, P15 em `6bac3089` e P16 anterior em `1d9bf904`. Para localizar a revisão de fechamento, execute `git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/P16_CHECKPOINT.json"`.

## G33 · Regressão integrada e evidências finais em DEV

**G33 validado em 26/12/2026.** Os 49 responsáveis sustentam 110 critérios e G33 verificou T37. A matriz registra 111 de 111 aceites no escopo de desenvolvimento. G34 e G35 permanecem parciais. O encerramento do GOAL 003 e a promoção dependem de decisões próprias.

Após G33, 50 das 52 etapas têm aceite registrado. O teste novo do WCX confrontou a decisão no Card, a recusa por revisão vencida, a execução isolada e os resultados exibidos no histórico. São sete capturas em Chromium, cinco testes Node e 37 testes Python aprovados nesta revisão. Sem alteração de produto ou migração de ambiente.

As provas usam dados sintéticos e infraestrutura de laboratório. A dispensa do operador abrange provedores reais e intervenções pessoais, registradas como `not_run`. A variante assistida integral continua parcial. O inventário de P16 ainda recusa a promoção real por falta de observação do supervisor e da versão estável, transição de controle pendente, estabilidade do ACM e dependência da Alexa em IA sem registro na Gastro Oceânica. P15 registrou 14 divergências de responsabilidade no PSR.

Base main em `6e91046f`. A revisão parcial de G33 em `b18e1ca5` preserva o inventário anterior, os comandos, as falhas iniciais e as respectivas correções. P06 em `c6a43b38`, P07 em `5ae4b6e1`, P15 em `6bac3089` e P16 em `6e91046f`. Localize o fechamento com `git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/G33_CHECKPOINT.json"`.

## G34 · 26/12/2026 · Revisão de 96b28297

Após G34, 51 das 52 etapas têm aceite. Apenas G35 permanece parcial. O verificador físico detectou seis caminhos inesperados e dois pacotes ausentes na instalação local do Forge. O ensaio usou a cópia isolada conferida. O serviço e as dependências locais foram preservados.

O resultado não autoriza promoção. Persistem quatro impedimentos no inventário de DEV. O ramo assistido permanece parcial. A dispensa do operador abrange provedores reais e intervenção pessoal. [Revisão](<GOAL_003_CONSOLIDADO/G34_RELATORIO.md>) · [Recibo](<GOAL_003_CONSOLIDADO/G34_EVIDENCE.json>) · [Roteiro](<GOAL_003_CONSOLIDADO/G34_COMO_TESTAR.md>)
