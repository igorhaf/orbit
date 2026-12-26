# Órbita — Base de conhecimento técnico (Goal 01)

> **26/12/2026 · G35.** O dicionário técnico conecta 148 nós, 286 relações, 25 fluxos do registro e 15 visões do monitor. O Atlas complementa os contratos. A leitura de DEV segue sem autorização de promoção. Os registros abaixo mantêm as decisões da época. [Resumo](GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md) · [Relatório técnico](GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md) · [Evidências](GOAL_003_CONSOLIDADO/G35_EVIDENCE.json)

> **P16 · 26/12/2026 · GOAL 001 concluído em DEV.** A matriz passou de 62 para 67 seções validadas. O verificador confirmou também os 104 subrequisitos e os 22 passos determinísticos. O ramo assistido permanece parcial. G33, G34 e G35 seguem abertos. Os registros de cortes anteriores permanecem como histórico. [Relatório](<GOAL_003_CONSOLIDADO/P16_RELATORIO.md>) · [Matriz](<GOAL_001_COVERAGE_MATRIX.json>) · [Recibo](<GOAL_003_CONSOLIDADO/P16_EVIDENCE.json>) · [Roteiro](<GOAL_003_CONSOLIDADO/P16_COMO_TESTAR.md>)

> **GOAL 004 vigente: concluído quanto aos critérios obrigatórios.** As entradas GOAL 004 com status “parcial” abaixo são snapshots históricos supersedidos pela auditoria final de 2026-12-16; a autenticação OLX real/CAPTCHA/2FA é opcional e requer ação manual do titular.

**Objetivo:** registro rastreável do estado do repositório e dos comportamentos que podem ser sustentados por evidências no código.
**Data desta captura:** 2026-12-15 (America/Recife).
**Repositório:** `/home/meada/projetos/orbit`.
**Baseline Git:** branch `main`, commit `71ba64f82ce4b9f9f35295f04aca6b02c60906a5` (commit date `2026-12-12T19:47:09-03:00`).
**Estado examinado:** working tree local em 2026-12-15, que difere substancialmente do commit base.
**Status:** levantamento em progresso; este arquivo diferencia fatos, inferências e lacunas. Não é uma declaração de que cada símbolo/tela/fluxo foi manualmente auditado.

## 1. Como ler este documento

- **Verificado no código/configuração:** diretamente sustentado por um arquivo, manifesto, migration ou registro Git citado.
- **Inferência estática:** conclusão provável a partir das chamadas/dependências, sem execução para confirmação.
- **Não verificado operacionalmente:** não foi possível confirmar em runtime neste ambiente.
- **Planejado/documentado:** aparece em especificação, instrução ou plano, sem prova por si só de que esteja implementado.
- **Questão aberta:** ainda exige investigação. Questões que dependem de interpretação superior ficam marcadas `[TERRA_REQUIRED:TR-NNNN]` conforme o goal.

A investigação combina inspeção estática e testes unitários. `node` v24.20.0 está instalado sob NVM, mas não entra no `PATH` padrão; foi usado com o caminho explícito. O `npm` funciona após acrescentar o diretório NVM ao `PATH`. Builds, lint, migrations, serviços e consultas de banco não foram executados. A skill do ambiente orienta verificar `.orbit/runtime.json` quando existir; ele não foi encontrado na raiz. Não iniciamos serviços nem tocamos em bancos.

## 2. Identidade e baseline

### 2.1 Repositório Git

- Repositório único na raiz, branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5` (`71ba64f`), commitado em `2026-12-12T19:47:09-03:00`. `origin` é o único remote configurado; URL omitida para não reproduzir metadados de acesso.
- Foram identificadas **16 tags**. O conjunto completo e branches locais/remotas deve ser consultado em `git tag --list` e `git branch -a`; amostra recente na inspeção: `safdoulas-2026-10-13`, `orbit-monorepo-baseline-2026-11-10`, `desktop-version`, checkpoints e `NA-RC1`–`NA-RC9`, além de `RC3/RC4`.
- `origin/main` aponta para `71ba64f` no registro observado. Não foram localizados diretórios `.github/` com workflows; releases remotas, PRs e artefatos de publicação não são verificáveis só pelo clone e não foram acessados.
- Estado local: **306 caminhos com status**, dos quais 214 modificados (213 unstaged e 1 staged), 39 removidos e 53 não rastreados (status porcelain). O diff commitado→working tree reporta 253 arquivos, 2.987 inserções e 4.219 remoções; esse resumo de `git diff` não inclui todos os arquivos ainda não rastreados.
- As alterações locais incluem também as feitas antes desta documentação. Elas não foram descartadas, reescritas, testadas ou atribuídas a este Goal. A enumeração detalhada está em `COVERAGE_REPORT.md`.
- Inventário inicial de caminhos sob controle Git: 4061 rastreados + 53 não rastreados não ignorados = 4114 caminhos; 39 caminhos rastreados estão ausentes no working tree (remoções locais). O inventário não inclui arquivos ignorados por `.gitignore` e não lê conteúdo de `.env`, chaves, bancos, backups ou diretórios de sessão.

### 2.2 Organização do monorepo

Raiz `orbit-monorepo` (`package.json`, versão `1.0.0`, `private: true`, Node declarado `>=22.13`). Os principais domínios observados são:

| Área | Evidência | Responsabilidade constatada |
|---|---|---|
| `forge/app` | `forge/app/package.json`, `apps/api`, `apps/web` | Runtime Forge; API de execução de engenharia e plugins; UI. |
| `workspace/app` | `workspace/app/package.json`, `apps/api`, `apps/web` | Runtime Workspace: quadros, coordenação de produtos e superfícies administrativas. |
| `products/gastro-oceanica/app` | manifests, API e web | Produto Gastro Oceânica, domínio clínico próprio e base isolada configurada. |
| `products/rumo/app` | manifests, API e web | Produto de organização Rumo, assistido por IA conforme políticas. |
| `packages/orbit-core` | `package.json`, `src`, `sql`, `scaffold` | Fonte distribuída `@orbit/core-source` (`1.19.17`), compartilhada por projeção nos runtimes. |
| `packages/orbit-ui` | `package.json`, `src` | Fonte distribuída `@orbit/ui-source` (`1.4.135`), projeção de UI. |
| `tools/orbit` | CLI, catálogos e testes | Ferramentas de catálogo, checks, impacto, sincronização, isolamento e testes do monorepo. |
| `docs`, `.orbit` | documentos e metadados Orbit | Especificações, arquitetura, aceleração, instruções, validações e contexto operacional. Conteúdo variável local foi tratado como não autoritativo. |
| `products/` | `find products -mindepth 1 -maxdepth 1 -type d` | Só contém fisicamente `gastro-oceanica` e `rumo` no momento da captura; os quatro runtimes incluem Forge e Workspace fora de `products/`. Nomes históricos em docs/config/cache não comprovam projeto ativo. |

**Top-level por caminho no inventário:** products=1494, workspace=816, forge=804, packages=475, docs=421, tools=81, .orbit=13, (raiz)=9, scripts=1. Extensões dominantes: .ts=2028, .sql=663, .tsx=582, .md=542, .mjs=146, .json=78, [sem extensão]=10, .py=10, .example=9, .yaml=9, .js=9, .png=8, .svg=8, .css=7, .zip=3, .service=2. O número total é influenciado por documentação e artefatos versionados; não equivale a linhas executáveis.

### 2.3 Runtimes e portas

`orbit.workspace.json` define schemaVersion 1, runtimes `dev` (Forge, `forge/app`, web 3001/API 4001), `prod` (Workspace, `workspace/app`, web 3000/API 4000), `gastro-oceanica` (web 3011/API 4011) e `rumo` (web 3012/API 4012). Atribui dados e configuração por runtime; reserva portas PostgreSQL 5435 (Rumo) e 5436 (Gastro Oceânica). Core aparece como `validationEnvironment` isolado apontando para `@orbit/core-source` e integrando via Forge, não como produto/runtime independente.

A existência da configuração não prova que os processos estejam ativos nem que as portas estejam alcançáveis. Não foi feita sondagem da rede. `forge/app` e `workspace/app` declaram gerenciadores nativos próprios; instruções raiz declaram execução nativa sem Docker/Compose e isolamento de dados/processos por ambiente. Não há workflows de CI identificados no clone; automações locais vivem em scripts e no CLI.

## 3. Tecnologias e distribuição de fontes

- Back-end: TypeScript; NestJS (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`) em API, PostgreSQL via `pg`, JWT, `bcryptjs`, `rxjs`, `reflect-metadata`, `dotenv`, validação `ajv`, SMTP, Web Push, SSH, sanitização HTML, conversão Markdown/Turndown e Socket.IO, conforme manifests da API Forge e projeções.
- Front-end: Next.js App Router, React, TypeScript, Tailwind/estilos utilitários e bibliotecas de UI/estado, DnD Kit, Socket.IO client, conforme manifests web.
- Ferramentas do monorepo: Node.js, npm workspaces, `tsx`, TypeScript, ESLint, Selenium/WebDriver/Playwright conforme scripts.
- Persistência principal: PostgreSQL relacional; migrations SQL por API/runtime, seeds em TypeScript/SQL. Artefatos `.sqlite`, backups e bases operacionais podem existir em dados locais, mas não foram abertos nem classificados como persistência ativa sem configuração verificável.
- Compartilhamento: `orbit.workspace.json` declara projeções de arquivos canônicos do Core/UI para produtos/runtime. O conteúdo projetado existe também em caminhos `apps/api` e `apps/web`; cópias são uma superfície de divergência. Checks `check:core-projections`, `shared:check` e `shared:sync` indicam mecanismo explícito de comparação/sincronização. O sentido e resultado atual desses checks não foi executado.
- Versões verificadas em manifests: monorepo `1.0.0`; API/web por aplicação `1.0.0`; Core `1.19.17`; UI `1.4.135`. Versões de produto e lockfiles podem divergir e estão listados no inventário; comparar a tabela completa continua pendente.

## 4. Produtos, capacidades e fronteiras

### 4.1 Forge

API e UI próprias. O catálogo de features (`forge/app/apps/api/src/features.ts`) declara `FeaturesService` e `FeaturesController` e rotas via decorators; código especializado se distribui por `access`, `execution`, `git`, `delivery`, `planner`, `github`, `google`, `dropbox`, `mail`, `calendar`, `cloudflare-tunnel` e plugins. Controllers explicitamente encontrados incluem execução, Codex IDE/gateway, Vault, Records, Spider e Delivery. Código e instruções do monorepo atribuem ao Forge execução de desenvolvimento de software e conciliação do catálogo/contratos de plugins. Runtime real não verificado.

### 4.2 Workspace

API e UI próprias. Domínio de quadros/grupos, ambientes de projeto e administração dos runtimes. A API referencia `boards.project_environment_id`; migrations `226`+ introduzem relação quadro↔ambiente, migrations locais mais novas permitem múltiplos quadros e exigem pelo menos um quadro por ambiente (projeção local não executada). `workspace_id` é Grupo segundo `AGENTS.md`, não o projeto técnico. Interfaces incluem quadros, inbox, perfil, ambientes, visão de arquitetura, provisionamento, pipeline de release, economia IA e RAG conforme App Router e páginas registradas.

### 4.3 Gastro Oceânica

Produto clínico com API/web próprias e migrations próprias. Instruções e documentação do produto definem prontuário como fluxo central; dados clínicos de desenvolvimento devem ser sintéticos; regras, campos sensíveis e autorização clínica pertencem a `gastro-clinic`, enquanto `record-cards` fornece colaboração vinculada. Parte disso é norma arquitetural escrita, não confirmação integral de todos fluxos atuais. Páginas App Router incluem relatórios, agenda/consultas recentes/próximas, templates, estoque/finanças e áreas Orbit comuns. Backend operacional e conteúdo de banco não verificados.

### 4.4 Rumo

Produto organizacional com API/web próprias e banco separado. Instruções definem organização `grupo → quadro → listas → cartões`; `ai_projects` é contexto técnico separado, não entidade organizacional de UI. Pode usar IA assistiva, mas não alteração/execução de código. Plugins próprios e projeções compartilhadas estão listados no Coverage Report. Fluxos runtime não verificados.

### 4.5 Core e UI compartilhados

Core é package fonte/projeção e ambiente de validação, não aplicação implantável. UI é pacote de componentes Next. As cópias nos runtimes tornam necessário controlar compatibilidade/versão/hash por catálogo. `packages/orbit-core/src` contém domínios genéricos como acesso, quadros, cartões, execução, IA, plugins, cofre, records, delivery, integrações e workspace; a enumeração completa de diretórios/símbolos está no relatório. `packages/orbit-ui/src` projeta páginas/componentes/bibliotecas. Critério documentado: Forge concilia contratos primeiro; Core verifica compatibilidade limpa depois; falha Forge bloqueia Core.

## 5. Arquitetura e fluxo de comunicação

### 5.1 Topologia observada (configuração, não status ao vivo)

```mermaid
flowchart LR
  browser[ navegador ] --> webW[Workspace Web :3000]
  webW --> apiW[Workspace API :4000]
  browser --> webF[Forge Web :3001]
  webF --> apiF[Forge API :4001]
  browser --> webG[Gastro Web :3011]
  webG --> apiG[Gastro API :4011]
  browser --> webR[Rumo Web :3012]
  webR --> apiR[Rumo API :4012]
  apiW --> dbW[(PostgreSQL Workspace)]
  apiF --> dbF[(PostgreSQL Forge)]
  apiG --> dbG[(PostgreSQL Gastro)]
  apiR --> dbR[(PostgreSQL Rumo)]
  source[packages/orbit-core + orbit-ui] -. projeção/hash .-> apiF
  source -. projeção/hash .-> apiW
  source -. projeção/hash .-> apiG
  source -. projeção/hash .-> apiR
  apiW -->|gateway autenticado / execuções| apiF
```

Hostnames/DB URLs e saúde real não são publicados aqui. As setas e limites seguem manifests/instruções e configurações de cliente; não constituem tráfego observado. As APIs são separadas por app; documentação proíbe que Workspace execute código localmente e determina encaminhamento de desenvolvimento ao Forge.

### 5.2 Mecanismos

- REST: controllers Nest e rotas da API principal; auth/guards e permissões em `access`; lista de declarações estática em `COVERAGE_REPORT.md`.
- WebSocket/Socket.IO: `OrbitEvents`, emissão de eventos de quadro/notificação/execução e autenticação de socket são encontrados no código; mapa exaustivo evento→emissor→consumidor em andamento.
- RPC/GraphQL/MCP/Webhooks: não foi confirmada superfície GraphQL. Existem referências/código a webhook e Context Bridge/MCP nos docs e módulos; endpoint ativo e contratos por integração ainda precisam de inspeção detalhada. Não presumir que ferramentas MCP estejam sempre anunciadas: capability é condicionada pelo host conforme instrução arquitetural.
- Integração Workspace→Forge: gateways de Codex/execução e delivery; autenticação por configuração/token; nenhum valor de credencial reproduzido. Comunicação e falhas têm cobertura unitária parcial indicada no §11.1; tráfego e fluxo fim a fim entre runtimes não foram observados.

## 6. Subsistemas e módulos

A taxonomia de pastas é um primeiro mapa, não prova operacionalidade. Cada runtime tem API com módulos de base repetidos; plugins disponíveis por runtime constam em `COVERAGE_REPORT.md`.

### 6.1 Base API observada

- `access`: autenticação, sessão, login/logout, gestão de usuário/perfil, privilégios, membership, rate limits, histórico/auditoria, MFA/social login e simulação de perfil. Inspecionar classes e SQL antes de fixar todos os contratos; identidade pessoal ou credenciais não são transcritas.
- `boards`, `workspaces`, `comments`, `calendar`, `delivery`, `execution`, `git`, `github`, `google`, `mail`, `dropbox`, `planner`, backups/configuração e monitoramento: módulos de recursos do produto. Diretórios e handlers identificados; enumeração de cada função e fluxos ainda em progresso.
- `plugins/ai`: sessões/prompts, providers Codex, geração/contexto, recuperação lexical/RAG, filas e propostas; embedding aparece condicionado por variável e instruções de segurança dizem preservar guards, não habilitar embeddings por padrão. Não foi medida latência/custo/tokens.
- `plugins/codex-ide`: superfícies Codex do Workspace e gateway executor Forge; escopos de arquivo/checks, turnos/sessões, filas e comunicação estão no código/testes. Execução real indisponível.
- `plugins/records` e `plugins/record-cards`: integração de registros do domínio com cards, fronteira de propriedade/privacidade; Gastro detém dado clínico e autorização, conforme contrato escrito.
- `plugins/vault` / `workspace-vault`: cofre de credenciais separado de cards e subplugin Workspace para variáveis; há alterações locais não commitadas relativas à separação. Sem migração aplicada/DB inspecionado nesta análise.
- `plugins/settings`, `workspace-settings`, `rumo-settings`: pacotes/módulos criados ou alterados localmente; não atribuir ao commit HEAD. Precisam de análise de contrato/configuração para verificar comportamento completo.
- `plugins/collections`: arquivos removidos no working tree em cópias/runtime, parte de uma alteração não commitada. Código commitado permanece no HEAD; não afirmar remoção consolidada/validada.

### 6.2 Projeções e compatibilidade

`packages/orbit-core` e `packages/orbit-ui` são fonte canônica conforme manifests e política. Aplicações contêm projeções e módulos de produto. A regra vigente pede arquivos físicos, compatibilidade e versões/hash consistentes, sem symlink/submodule. O estado de sincronização foi alterado localmente e não foi testado. Relatório de conflitos de arquivos/códigos duplicados ainda não consolidado.

### 6.3 Criação de produtos e registro no Workspace (revisão Terra TR-0001)

A evidência atual separa três responsabilidades. `packages/orbit-core/scaffold/` é a fonte física do template mínimo consumido por `tools/orbit/generate.mjs`; o gerador aprovado materializa uma instância de produto em `products/<id>/` e produz perfil `basedOn: core`, `coreValidationEnvironment: core`. O Core continua sendo pacote e faixa de validação, não uma pasta de produto chamada `products/core`, runtime ou banco próprio. A criação do ambiente é exposta pelo Workspace: `EnvironmentProvisioningService.createEnvironment` chama o CLI com `generate product ... --base core` e não instala dependências, aplica migrations nem inicia processos (fonte: `workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts:52-93`; `tools/orbit/generate.mjs:287-379`; `docs/acceleration/generation.md:1-20`).

`POST /ai/projects` é outro fluxo: não gera o produto; registra em `ai_projects` o caminho de aplicação de um produto existente. `PromptSessionsService.generatedProductPath` valida o diretório e perfil (`basedOn: core`, validação Core, ID/nome/caminho coincidentes) antes de registrar (`workspace/app/apps/api/src/main.ts:1483`; `workspace/app/apps/api/src/plugins/ai/prompt-sessions.ts:239-273`). Assim, “projeto técnico de IA” e “ambiente/produto provisionado” não são sinônimos, embora o primeiro possa apontar para a aplicação do segundo.

**Inconsistência estática no estado local:** a alteração não commitada em `EnvironmentProvisioningService` passou a gerar e aceitar perfis `basedOn: core`, e a alteração local em `prompt-sessions.ts` também exige `core`. Porém, `workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts:37-82` não está alterado e a descoberta/validação dinâmica de produtos exige `basedOn: prod` nas duas funções (`generatedProducts` e `isGeneratedProduct`). `createEnvironment` não registra uma exceção nesse catálogo. Consequentemente, a partir do código inspecionado, o perfil que o provisionador gera não satisfaz a condição de descoberta do catálogo usado por `provisioningOptions` e `createWorkspaceProject`; o efeito operacional completo não foi executado, portanto é uma inferência estática forte, não um resultado de runtime.

**Sequência da interface e proveniência:** no `workspace/app/apps/web/app/profile/page.tsx:317-333`, a tela envia primeiro a requisição de provisionamento e, depois da resposta positiva, `POST /ai/projects`. Essas etapas são chamadas separadas; nesse trecho não há compensação visível caso a segunda falhe. `generatedProductPath` confere diretórios e campos do perfil, mas não valida `generation.manifest.json`, hashes ou recibo de aprovação; os campos do perfil, isoladamente, não comprovam a origem física do produto. O CLI usa `products/<id>` por padrão e também aceita `--target`; o provisionador do Workspace usa o destino padrão (`tools/orbit/generate.mjs:287-295`; `workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts:61-75`).

**Recibo atual e mudança desde a baseline:** o inventário do Luna classificou `.orbit/validations/core-latest.json` como `tracked/clean`; ele aparece agora como `tracked/M`. Sua estrutura declara aprovação passada, mas as versões Core e UI do recibo não coincidem com os manifests atuais. Em `requireCoreApproval`, qualquer divergência de versões torna o recibo inválido; o fingerprint completo não foi recalculado nesta revisão. Uma tentativa de cálculo foi interrompida sem escrita depois de uma espera prolongada. Assim, o bloqueio por versões do recibo é independente da divergência de versões do manifesto do scaffold.

**Bloqueio adicional:** no working tree, `packages/orbit-core/package.json` e `packages/orbit-ui/package.json` declaram `1.19.17` e `1.4.135`, mas `packages/orbit-core/scaffold/product-manifest.json` declara `1.19.11` e `1.4.134`. O validador de scaffold rejeita divergência de versões, e `generate product` requer aprovação Core cujo recibo depende do snapshot de fontes, versões e `HEAD`. Portanto, a regra de autoridade está identificada, mas a geração Core não está demonstrada como viável no snapshot local atual.

Há instruções contraditórias no working tree: `packages/orbit-core/src/orbit-architecture-prompt.ts:45` e `workspace/app/apps/api/src/orbit-architecture-prompt.ts:45`, além de `docs/arquitetura/INVENTARIO-CORE-E-PLUGINS.md:280`, ainda descrevem Workspace (`prod`) como scaffold técnico atual; as instruções locais `docs/acceleration/generation.md` e a implementação do gerador/provisionador descrevem Core. Essas fontes antigas/localmente alteradas não prevalecem sobre o caminho executável atual, mas seus testes de contrato ainda podem cristalizar a regra obsoleta. Não se alterou código nem documentação fora de `Data Doc/` nesta revisão.


## 7. Interfaces, rotas e estado de operação

Todas as rotas de páginas `page.tsx` dos quatro runtimes foram extraídas em `COVERAGE_REPORT.md`. O relatório também indexa 4.479 aberturas de tags JSX (`input`, `textarea`, `select`, `button`, `a`) nas projeções dos runtimes e na fonte UI compartilhada, com localização e atributos explícitos selecionados. É um índice de navegação, não um catálogo semântico: rótulo por children, valores de opções dinâmicas, validação em handlers, permissões, origem/destino, persistência e tratamento de erros ainda não estão documentados por controle. As rotas não abrangem todas as abas/modais/telas internas.

Observação específica: `products/gastro-oceanica/app/apps/web/app/board/[id]/page.tsx` tem atualmente uma página que desvia/redireciona quadros ao shell Gastro; o Workspace também tem capacidades e dados de quadro para Gastro conforme IDs nas APIs. Isso sugere superfícies de board distintas, mas os fluxos e fonte de verdade precisam ser conciliados a partir das implementações e DB, sem inferir equivalência.

## 8. Dados, persistência e migrações

- PostgreSQL é dependência explícita de APIs; cada ambiente tem configuração de conexão própria e migrações próprias. Portas reservadas de Rumo/Gastro em `orbit.workspace.json`; os demais valores não são documentados aqui.
- Migrações encontradas por área: forge=151, packages/orbit-core=28, products/gastro-oceanica=157, products/rumo=145, workspace=158; nomes e paths completos no Coverage Report. `packages/orbit-core/sql/migrations` é fonte adicional e não equivalente automaticamente às migrations em runtime.
- O levantamento extraiu colunas/tipos/nullability/referências das declarações CREATE TABLE e operações ALTER TABLE reconhecidas, além de índices e constraints; inventário por migration (com duplicatas de snapshots preservadas) está no Coverage Report. Não resolve o estado final acumulado. Tabelas declaradas por escopo: forge=213, packages/orbit-core=25, products/gastro-oceanica=210, products/rumo=207, workspace=206. `COVERAGE_REPORT.md` inclui os nomes e arquivos de origem.
- `boards`, `lists`, `cards`, memberships, workspaces/groups, activities, permissions, sessions, AI/reconciliation, vault, records e configuração aparecem nos SQL e queries. Esse inventário não é prova de que migrations estejam aplicadas ao banco vivo, e não caracteriza todos os campos/índices/constraints ainda.
- Migrations são executadas por runner Node/TS e têm scripts de aplicação/backup. Não executar migration, seed, backup ou restauração durante este levantamento.
- Backups, retenção, restore e criptografia têm código/configurações e testes catalogados; procedimento operacional e sucesso real não verificados. Não revelar valores de chaves.

## 9. APIs, autenticação e autorização

- APIs HTTP NestJS com controllers para `Features`, Execution, Delivery e plugins específicos. `FeaturesController` tem 34 rotas decoradas em cada uma das quatro projeções no estado lido; só contagem de decorators não equivale a inventário de contrato.
- Inventário das declarações de rota em controllers/main está no Coverage Report. Auditoria exaustiva de método+path+payload+schema+response+status+permissão+side effect permanece pendente.
- JWT é usado como bearer, com verificação no serviço de features, além de integração de `AccessService`; login e sessões têm proteções específicas conforme testes e pastas. Nunca reproduzir segredos ou credenciais de ambiente.
- Regras explícitas no código: validação de IDs; isolamento/membership de quadro; cards de cofre não passam pelo fluxo normal de detalhe/IA; permissões são rechecadas na API. O código consultado em `features.ts` inclui transações explícitas para alterações de perfil/preferências e ações, mas cada controller precisa de verificação própria.
- CORS, proxy, CSRF, cookies, rotação JWT, MFA, segurança de webhooks e privilégio mínimo precisam de revisão aprofundada por endpoint antes de uma conclusão de segurança.

## 10. IA, agentes e execução

- Providers e operações Codex estão em `plugins/ai`, `plugins/codex-ide`, `execution` e gateways. O desenho contém compilação de contexto, escopo de arquivos, checks, fila, sessão, comentários, revisão e eventos. Catálogo de arquivos/símbolos pode ser pesquisado no report.
- A arquitetura descrita mantém Workspace como interface/orquestrador de demandas e Forge como executor de código. Rumo pode empregar IA assistiva; Gastro não deve expor capacidade de alteração de código; Core não é um executor/runtime.
- Existe código e documentação de busca lexical/Context Bridge, journal de descoberta e recuperação RAG. Guardas de capability/manifest/escopo e privacidade são requisitos; não se confirmou runtime ativo nem indexação por banco.
- Embeddings e provedores, custos, contadores, retry/fallback, limites e caching: variáveis e módulos foram identificados, mas medição dos tokens, custo e latência está pendente; nenhuma conclusão quantitativa pode ser feita.
- Os conceitos “agente”, “worker”, “executor”, “pipeline” e “orquestrador” aparecem com sentidos locais; glossário e event map ainda em elaboração.

## 11. Testes e qualidade

- Por descoberta estática de nomes e diretórios, a árvore contém aproximadamente: Forge 152 caminhos com marcador de teste; Workspace 160; Gastro 161; Rumo 145. Contagens refinadas por diretório/padrão em Coverage Report; essa contagem não é cobertura executada.
- Scripts declaram testes unitários (`tsx --test`), integração (alguns exigem banco isolado), browser/Selenium e testes Orbit em `node --test`. Há specs com nomes explícitos e testes SQL/Postgres.
- Testes unitários declarados por cada API foram executados serialmente no working tree local, sem aplicar migrations nem conectar aos bancos de produto. Resultado consolidado: Forge **446 passou / 8 falhou / 2 skipped (456)**; Workspace **449/10/2 (461)**; Gastro **456/3/6 (465)**; Rumo **414/3/5 (422)**. Total: **1.765 passaram, 24 falharam, 15 skipped em 1.804 casos**. A lista e causas verificadas está no Coverage Report.
- CLI Orbit, excluindo arquivos `.postgres.test.mjs` e suítes workers, teve 131 aprovados e dois bloqueios/falhas: versão de scaffold Core/UI divergente; teste de isolated checkout exige PostgreSQL 16. Suíte `context-workers.test.mjs` isolada: 10/10 passou com tempdir fora do repo.
- Os testes foram executados contra a working tree suja, não exclusivamente contra HEAD. Eles não fornecem cobertura medida.
- Lint/build não executados. PostgreSQL 16 é exigido por suítes isoladas; host tem binários PostgreSQL 18. Os testes que exigiam banco/DB URL foram ignorados ou não selecionados. Serviços não foram iniciados.

### 11.1 Resultados dos testes disponíveis

A tabela é de execução observada em 2026-12-15 no checkout atual; todos os comandos usaram Node NVM e `TMPDIR` temporário externo. Não registrar esses resultados como validação do commit HEAD.

| Suíte | Total | Passou | Falhou | Ignorado | Evidência |
|---|---:|---:|---:|---:|---|
| Forge API unit | 456 | 446 | 8 | 2 | `forge/app/apps/api/package.json`, script `test` |
| Workspace API unit | 461 | 449 | 10 | 2 | `workspace/app/apps/api/package.json`, script `test` |
| Gastro API unit | 465 | 456 | 3 | 6 | `products/gastro-oceanica/app/apps/api/package.json`, script `test` |
| Rumo API unit | 422 | 414 | 3 | 5 | `products/rumo/app/apps/api/package.json`, script `test` |
| **Total APIs** | **1804** | **1765** | **24** | **15** | Unitários serializados; testes skipped preservados como tais |
| CLI Orbit, sem PostgreSQL e sem worker files | 133 | 131 | 2 | 0 | `tools/orbit/*.test.mjs`; testes com marcação PG16 não incluídos |
| CLI `context-workers` individual | 10 | 10 | 0 | 0 | `tools/orbit/context-workers.test.mjs` |

Falhas agrupadas e confirmadas por título/stack:

1. **Forge, 5 em `src/plugins/codex-ide/forge-gateway.spec.ts`:** assert de redação da instrução “objeto não confiável” não acompanha o prompt emitido; três testes batch retornam `insufficient` quando esperavam propostas válidas; reconciliação inclui `version: "Codex"` a mais no catálogo de modelos.
2. **Workspace, 6 em `src/plugins/codex-ide/codex-ide.spec.ts`:** conteúdo de propostas/batch rejeitado por `Conteúdo da proposta inválido`; resultados de backfill esperados `completed`/mistos retornam `failed` ou falham aplicação. Os contratos de fixture, validador e proposta precisam de conciliação.
3. **Workspace, 1 em `src/pending-fixes.spec.ts`:** teste espera erro de caminho duplicado, mas `createProject` falha antes com a validação de base “produto Core em `products/`”. O contrato de criação e o pré-requisito de produto-base divergem.
4. **Todos os quatro runtimes, 2 em `src/plugins/vault/vault.spec.ts`:** o teste tenta chamar `FeaturesService.vaultCategories` e `AccessService.lockVaultItemForMutation`, mas os membros não existem nos objetos sob teste (`TypeError ... is not a function`). É um desalinhamento verificável entre contrato de teste e API atual.
5. **Todos os quatro runtimes, 1 em `src/vault-credentials.spec.ts`:** catálogo observado contém dois casos em que a assertion espera um (`2 !== 1`); examinar a lista/configuração para discriminar duplicidade e requisito sem registrar valores pessoais.
6. **CLI, `core-environment.test.mjs`:** `buildCoreValidationPlan().ok` é falso por `Scaffold Core inválido: Versões Core/UI do scaffold desatualizadas`. Em arquivos: `packages/orbit-core/package.json` declara Core `1.19.17`, `packages/orbit-ui/package.json` `1.4.135`; `packages/orbit-core/scaffold/product-manifest.json` declara `coreVersion 1.19.11`, `uiVersion 1.4.134`. `forge/app/apps/api/core-version.json` e `packages/orbit-core/core-version.json` coincidem em API `1.0.1`, `pluginApiVersion 1`, `releaseFormat 1`.
7. **CLI, `isolated-checkout.test.mjs`:** não executa porque exige binários PostgreSQL 16. O helper `tools/orbit/pg16-test-bin.mjs` recusa fallback para `DATABASE_URL`; o host só tem binários major 18.
8. **Workers, primeira tentativa descartada:** `TMPDIR` foi apontado dentro do monorepo, fazendo fixture que esperava caminho não Git detectar o repositório pai. A tentativa correta com `TMPDIR` sob `/tmp` passou 10/10; os resultados da primeira execução não são contabilizados.

Nenhum teste foi “corrigido” neste Goal, em respeito ao escopo documental. Os nomes de falhas e diferenças devem ser tratados como evidências do checkout local sujo e investigadas contra a intenção aprovada; não presumir automaticamente que cada expectation de teste prevalece sobre a regra de negócio.

## 12. Segurança, privacidade e governança

- Não foram lidos valores em `.env`, credenciais, bancos, backups ou arquivos de sessão. O relatório guarda nomes de arquivos e nomes de variáveis de ambiente, nunca valores.
- O inventário detectou uso de variáveis para JWT, database, criptografia, providers, OAuth, webhook, backup, Codex, proxy, RAG e runtime; a lista é consultável via `process.env` no código. O propósito/consumidor e obrigatoriedade ainda precisam de uma matriz sem segredo.
- Controles visíveis incluem AuthService/AccessService, memberships, roles/perms, proteções de execução e file scope, APIs gateway, proteção de dados, sanitização, rate limiting, criptografia Vault e registros de auditoria. Implementação/eficácia não foi testada.
- A regra escrita para Gastro mantém dados sintéticos em desenvolvimento e não altera lógica clínica durante reconciliação. O presente trabalho é somente documentação e não consulta dado de saúde.
- Arquivos de configuração, scripts e env podem conter material sensível. Exclusões no inventário devem ser respeitadas ao compartilhar externamente.

## 13. Git, releases e rastreabilidade

- Monorepo único `main`; pastas de runtime não são repositórios independentes, conforme instrução `AGENTS.md` e ausência de indicação de repo aninhado nesta revisão. Não foram acessados serviços Git remotos.
- Tags locais incluem baselines e checkpoints (`NA-RC*`, `RC*`, backup/version checkpoints). Tag não prova release publicada. PRs, changelog público, artefatos e mapping de commits para deploy não puderam ser confirmados.
- Mudanças de código devem apontar a fonte canônica em packages, projeções, versão/hash, runtime e card/Goal. Atualmente 306 caminhos têm alterações locais segundo porcelain; esse dirty tree quebra a hipótese de que HEAD representa o estado que o usuário vê/executa.
- O mecanismo `tools/orbit` oferece catálogo, impacto, checks, sincronização de packages e isolamento/testes. Executaram-se testes CLI e API conforme §11.1; `shared check`, build, lint e readiness completa ainda não foram executados. A validação Core está bloqueada pela divergência do scaffold.

## 14. Glossário inicial

| Termo | Uso constatado | Estado/ambiguidade |
|---|---|---|
| Orbita / Orbit | Orbita é nome visível; Orbit preservado em identificadores técnicos | Política de produto em `AGENTS.md`; UI completa não revisada. |
| Runtime | Instância app/API com configuração e dados próprios (`dev`, `prod`, Gastro, Rumo) | Não confundir com validação Core. |
| Core | Package fonte genérico e faixa de validação | Não é runtime, banco ou produto segundo instrução. |
| Forge | Runtime de engenharia e execução de código | Sistema ativo não confirmado. |
| Workspace | Produto organizacional/administrativo; tecnicamente contém `workspace_id` | Texto de UI deve chamar entidade de pessoas/quadros de Grupo(s). |
| Grupo | Entidade organizacional persistida via identificador legado `workspace_id` | Nome conceitual; schema atual precisa de inventário completo. |
| Projeto de ambiente | `project_environments`/`project_environment_id`, alvo de quadro de desenvolvimento | Não é Grupo nem `ai_projects`. |
| Quadro | Agrupador de listas/cartões, associado a ambiente de projeto no Workspace | Um projeto pode ter vários quadros segundo instrução local. |
| Card/cartão | Unidade de demanda/registro colaborativo | Comportamento varia por plugin/layout/produto. |
| Plugin base/subplugin | Unidade instalável/contratual e capacidade contextual | Catálogo/parentPlugin/deps devem ser extraídos por versão. |
| Cofre/Vault | Base de credenciais + subplugin contextual de variáveis em Workspace | Mudanças locais indicam desacoplamento em progresso; compatibilidade não validada. |
| Caderno/Notebook | Recurso separado do Vault | Conflitos com Coleções/terminologia requerem revisão de UI/catálogo. |
| Codex IDE | UI de conversa/execução associada; Workspace envia a Forge | Contratos físicos e segurança precisam de verificação runtime. |
| Context Bridge | Consulta lexical autorizada a conhecimento | Capability e escopo limitados conforme documentação. |
| Discovery Journal | Armazena propostas de conhecimento versionadas, não verdade aprovada | Conteúdo/autoridade dependem de revisão humana. |
| Records / record-cards | Registro de domínio e projeção de colaboração | Gastro permanece dono do dado clínico. |
| Feature | Pode nomear capability API, extensão ou item de produto | Vocabulário polissêmico; tratar por contexto. |
| Quadro Inbox | Quadro interno para captura/triagem | Exceção explícita ao requisito de associação do quadro. |

Este glossário é inicial, não catálogo integral de termos. Acrônimos e nomes de entidades/símbolos serão acrescentados conforme revisão dos módulos.

## 15. Problemas, débitos e incongruências observáveis

1. **Working tree divergente:** 306 caminhos, 39 remoções/53 arquivos novos e alterações em APIs, packages, migrations, web, docs e ferramentas; análise de comportamento tem que distinguir HEAD da cópia local.
2. **Projeções replicadas:** fontes compartilhadas geram cópias físicas, criando risco de drift; check exigido não pôde ser executado.
3. **Runtime config e implementação:** manifest declara quatro runtimes web/API, enquanto rotas e features variam e alguns controllers não existem em todos; compatibilidade exige comparação de contratos/hash.
4. **Gastro/Boards:** a página de board do runtime Gastro redireciona, enquanto Workspace mantém boards com `project_environment_id`; qual é o UX esperado e se há duas superfícies ou legado precisa ser resolvido (não inferir).
5. **Migrations paralelas:** números/arquivos variam entre runtimes e Core; equivalência e estado aplicado não confirmado.
6. **Docs versus código:** AGENTS/PROJECT_SPECS prescrevem comportamento e governança que podem estar parcialmente implementados; docs não são evidência operacional.
7. **Testabilidade neste host:** Node v24.20.0 via NVM e npm estavam disponíveis para as suítes unitárias selecionadas; outras suítes permanecem bloqueadas por exigir PostgreSQL 16 (host com binários 18) ou por divergência de versão do scaffold Core/UI. `.orbit/runtime.json` não existe na raiz, portanto endpoints configurados não foram verificados em runtime.
8. **Contagem de inventário:** `git ls-files` cobre versionados incluindo arquivos removidos; ignorados e arquivos operacionais fora do versionamento não são inspecionados.

## 16. Lacunas encaminhadas ao Terra

[TERRA_PARTIAL:TR-0001]

- Resolução: a fonte do scaffold mínimo para o gerador atual é `packages/orbit-core/scaffold/`; a instância materializada fica em `products/<id>/`. O Workspace é a autoridade/interface de provisionamento e chama o gerador; `POST /ai/projects` apenas cadastra um projeto técnico apontando para produto já existente. A validação do projeto técnico exige o produto gerado em `products/<id>/app`; não exige um produto-base separado em `products/core`.
- Evidências: `workspace/app/apps/web/app/profile/page.tsx:317-333` encadeia as duas chamadas; o recibo Core atual tem versões divergentes dos pacotes. `tools/orbit/generate.mjs:306-326,365-379` lê e valida o scaffold canônico e emite `basedOn: core`; `EnvironmentProvisioningService.createEnvironment` chama o CLI com `--base core` e valida o perfil (`workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts:52-93`); `PromptSessionsService.createProject` registra o caminho após validar o mesmo perfil (`workspace/app/apps/api/src/plugins/ai/prompt-sessions.ts:239-273`). Core é declarado como validation environment e excluído dos runtimes em `tools/orbit/core-environment.mjs:43-44` e `orbit.workspace.json:47-62`.
- Arquivos e componentes relacionados: `tools/orbit/generate.mjs`, `tools/orbit/core-scaffold.mjs`, `tools/orbit/core-environment.mjs`, `workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts`, `workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts`, `workspace/app/apps/api/src/plugins/ai/prompt-sessions.ts`, `workspace/app/apps/api/src/main.ts`, `packages/orbit-core/scaffold/product-manifest.json`, `docs/acceleration/generation.md`, prompts arquiteturais e `orbit.workspace.json`.
- Conclusão: a pergunta sobre fonte de verdade é respondida em favor do scaffold canônico em `packages/orbit-core/scaffold/`, com saída física em `products/<id>/` e autoridade de criação no Workspace. A lacuna permanece **parcial** porque o catálogo dinâmico exige `basedOn: prod` enquanto o provisionador local e o registro de projeto técnico exigem `basedOn: core`, tornando a composição atual incompatível por inspeção estática; a geração também está bloqueada pelas versões antigas no manifesto do scaffold. Há ainda instruções arquiteturais e expectativas de testes que afirmam a origem antiga `prod`. Não foi possível validar runtime, e esta revisão não altera código nem escolhe uma solução de implementação.

[/TERRA_PARTIAL:TR-0001]



## 17. Limitações e próximo ponto de retomada

Este documento constitui baseline documental progressivo. Ainda não cumpre a definição de engenharia reversa integral: falta leitura sistemática de contratos/campos por tela e endpoint, fluxos de dados, estado final acumulado de tabelas/colunas/restrições/índices (o inventário por migration é estático), funções e efeitos colaterais, integrações individuais, prompts/pipelines de IA, políticas por role, erros, retenção/restore, symbol-to-test mapping, releases remotas, compatibilidade dos 4 runtimes e inspeção operacional. O progresso e próxima sequência estão em `PROGRESS.md`; métricas e manifest completo em `COVERAGE_REPORT.md`.


## 18. Goal 003 — incremento Rumo e spider (parcial)

O Forge recebeu primitivas genéricas de requisição HTTPS e orquestração de etapas em `apps/api/src/plugins/external-project-spider`; uma cópia física foi adicionada ao Rumo. No Rumo o subplugin `rumo-olx` registra produtos e rascunhos de anúncios isolados por proprietário, com controller e página própria. A migration `246_rumo_olx.sql` não foi aplicada. O subplugin ainda não chama o spider e não implementa integração OLX, chat ou IA. Evidências e pendências em `RUMO_OLX_ARCHITECTURE_AS_BUILT.md`, `RUMO_OLX_TEST_REPORT.md` e `RUMO_OLX_PENDING_ITEMS.md`.

Continuação Goal 003: código de imagens por proprietário e sugestões textuais revisáveis foi acrescentado ao subplugin Rumo; migrações não aplicadas, chamadas reais não testadas. Um cliente OLX e ledger são rascunhos não integrados. Ver `GOAL_003_RUMO_OLX_IMPLEMENTATION.md`.

Atualização de testes: o cliente OLX experimental passou em três testes com transporte simulado (submissão pendente, erro de rede inconclusivo e confirmação por status). Ele continua sem integração ao serviço, conta ou worker e não foi validado contra a OLX.

Sessão OLX: `browser-session.ts` abre navegador visível no host da API, armazena cookies/origens OLX cifrados por usuário e verifica em intervalo configurável (30 minutos por padrão). Ainda não foi testado com login real; o verificador não reconhece positivamente uma sessão ativa. O publisher de notificações foi extraído para `packages/orbit-core/src/plugins/notification-contract.ts` e projetado nos quatro runtimes; integridades de locks seguem pendentes por divergências prévias em outras projeções do Core.

Retomada Goal 003: existem modelos locais de conversas/mensagens OLX e API para ler conversas e criar rascunhos por proprietário; não existe ingestão ou envio conectado à OLX. O ledger pode ser listado e cancelado, mas ainda não há publicação conectada. Migrations não aplicadas.


## Rumo — Goal 003 OLX, atualização de continuidade (2026-12-15)

A feature Rumo OLX está em implementação parcial e não pode ser descrita como operacional. O código inclui produtos/anúncios por proprietário, imagens, rascunhos, sugestões textuais revisáveis, persistência local de conversas/rascunhos, ledger de operações e sessão no browser. A sessão cifra o storage state OLX, verifica /anuncios e agora distingue HTTP 200 autenticado de redirect /acesso/401. Checagem periódica (intervalo 5–1440 min, padrão 30) dispara notificação de expiração. O worker bloqueia qualquer sessão sem validação positiva.

Na retomada foram alterados o classificador de sessão, a chamada de verificação após login, bloqueio do worker, consultas de overview, validação de prontidão e campos external_category/selected_image_ids no editor. Não houve teste posterior.

Limites importantes: migration files 246–251 não foram aplicadas; RumoOlxWorker não está registrado no main.ts; não há adapter OLX, endpoint/UI de enqueue, publicação/atualização, importação/sync, reconciliação, chat inbound/outbound, categorias dinâmicas, localização, IA de imagem/preço/resposta/diagnóstico ou observabilidade de consumo. As linhas de conversa são somente as já gravadas; rascunho não é envio. Não anunciar nem afirmar resultado externo baseado em estado local.

A documentação pública consultada nesta continuidade indica que a integração oficial de anúncios usa OAuth, requer registro de aplicação e lista categorias suportadas específicas; chat usa webhook e endpoints OAuth. Esses documentos não garantem suporte a itens domésticos da conta pretendida. Referências: https://developers.olx.com.br/anuncio/api/oauth.html ; https://developers.olx.com.br/anuncio/home.html ; https://developers.olx.com.br/chat/receive_message.html ; https://developers.olx.com.br/chat/send_message.html.

O estado funcional, a matriz de componentes, o modelo de dados, contratos, fluxo, IA, testes e pendências estão detalhados em Data Doc/RUMO_OLX_*. Não usar as medições/testes anteriores como validação dessas últimas alterações.



## Rumo OLX — incremento de publicação assistida (2026-12-15)

O Goal 003 passou a incluir enqueue explícito por anúncio, idempotency key, worker registrado, adapter Playwright visível e rota UI Publicar na OLX. Antes do submit valida produto available, categoria, texto, preço, imagens selecionadas e estado positivo de sessão. Browser usa cookies cifrados do próprio proprietário e filtra egress para HTTPS em subdomínios OLX. Não anexa observações privadas; só description e atributos externos são publicados. Não há retry cego após possível submit; timeout/erro posterior vira inconclusivo. ID e URL OLX mais indicação de sucesso são necessários para atualizar listing como publicado. A pessoa pode conciliar resultado incerto; intervenção pré-submit é repetível até três vezes. Operações ativas bloqueiam mudanças locais correlatas.

Ainda não há update/sync/importação nem inbound/outbound chat. CAPTCHA durante preenchimento/antes do submit gera intervention; pós-submit gera inconclusive; o navegador fecha e não oferece continuidade manual durante o desafio. Sessão exige browser gráfico no host API. Os selectors são código novo e não validados em browser. Nenhum teste, build, migration ou publicação real foi executado após o incremento. Consultar RUMO_OLX_PENDING_ITEMS.md antes de declarar conclusão.



Correção de validação: após o incremento de publicação, ESLint focal da API Rumo e da OlxPage passou; TypeScript não aponta erro nos módulos OLX. Permanecem 3 erros de Vault em suites da API e falhas Web em tipos gerados de Collections removidas e interfaces Trello/ListIntegration. Sem testes unitários ou funcionais novos, banco/migrations/browser ou operação real.


Complemento da retomada Goal 003: painel operacional baseado em contagens persistidas; seleção de até 6 imagens no anúncio, validação de até 5 MiB por arquivo e 30 MiB total; migration 252 adiciona CEP opcional de oito dígitos por produto e campo não é enviado à IA. ESLint focal API/Web passou. TypeScript API ainda falha em três métodos Vault ausentes nas suites; Web falha em tipos gerados Collections removidas e contratos Trello/ListIntegration em outros componentes. Nenhum teste funcional, browser, migration aplicada ou uso real OLX. Ver os relatórios RUMO_OLX_* para os limites e pendências.

### Rumo/OLX — estado da implementação Goal 003 em 2026-12-15

O Rumo possui fluxo local de produtos/anúncios, publicação e edição por browser Playwright visível, sincronização pública não destrutiva, captura manual de sessão/2FA e operação com ledger/reconciliação. O subplugin inclui OAuth oficial para chat, token cifrado, webhook de ingresso deduplicado, envio confirmado e sugestões IA que não enviam automaticamente. A IA reutiliza o Codex existente com ferramentas desabilitadas para texto e imagem.

Este estado descreve código, não funcionamento comprovado. A OLX exige credenciais de aplicação para OAuth; selectors e categorias ainda precisam validação manual. Migrations 246–254 ainda não foram aplicadas e nenhuma chamada real, login, browser ou teste foi executado nesta retomada. Não há recomendação de preço baseada em comparáveis nem diagnóstico IA rico. Referências OLX: [OAuth](https://developers.olx.com.br/anuncio/api/oauth.html), [recebimento de chat/webhook](https://developers.olx.com.br/chat/receive_message.html) e [envio de mensagem](https://developers.olx.com.br/chat/send_message.html). Consulte `RUMO_OLX_PENDING_ITEMS.md` para as lacunas restantes.



## Goal 003 — atualização de implementação Rumo/OLX (2026-12-15)

O Rumo agora inclui configuração de sync periódico público por proprietário (0 desativa, 15–10080 minutos), agenda de worker em lotes de até 20, marcação de consulta e tratamento específico de 404 sem exclusão do cadastro. A migration 255 sustenta o recurso. Referências de anúncios comparáveis podem ser adicionadas manualmente, removidas e consultadas por produto; migration 256 registra URL OLX, preço pedido, condição e região. A UI apresenta faixa e mediana agrupadas por região/condição, em janela de 90 dias, sem modificar o preço pretendido. Isto é uma ferramenta determinística baseada em dados informados, não coleta automática nem preço de venda.

A revisão de código teve ESLint focal aprovado; TSC inicialmente apontou três erros novos nas rotas/tipos de evidência de preço, corrigidos na sequência e aguardando nova execução. Nenhum teste, build, banco, migration, serviço, browser, OAuth, 2FA, CAPTCHA, publicação, edição ou chat real foi exercitado. A árvore compartilhada tem alterações locais preexistentes. Pendências, procedimento manual e limitações em `RUMO_OLX_PENDING_ITEMS.md`; contratos/modelo em `RUMO_OLX_API_CONTRACTS.md` e `RUMO_OLX_DATA_MODEL.md`.


### Spider no fluxo OLX

A sincronização pública de anúncio usa `secure-web-request` do Spider de Rumo (HTTPS, host exato, IP resolvido/pinado, resposta/timeout limitados e sem redirect/retry), eliminando Chromium headless desse caminho. O adaptador OLX mantém browser visível só para publicação e edição autenticadas. As páginas não são varridas para descoberta automática de comparáveis; o registro de preço é manual e estatística determinística.


Rumo/OLX permite associar URL pública de anúncio a rascunho local como `pending_verification`; apenas leitura pública reconhecida confirma estado publicado. Dados externos permanecem em snapshot e nunca substituem campos do produto/rascunho.


### Consistência Spider Forge/Rumo

A extensão `accept` (validada por comprimento/CRLF e mantendo JSON como padrão) foi espelhada em `forge/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts` e `products/rumo/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts`. As cópias agora devem ser idênticas e o consumidor Rumo a usa apenas para leitura HTML pública OLX.


Na revisão final, ESLint da API Rumo/Spider, da UI OLX e do Spider Forge passou. TypeScript da API aponta três erros preexistentes em specs Vault; TypeScript web aponta tipos gerados de Collections e contratos Trello/ListIntegration de componentes alheios. Nenhum teste funcional, DB, browser ou acesso OLX foi realizado.


## GOAL 04 — padrão permanente de execução e documentação (2026-12-16)

O usuário corrigiu a frase “executar o escopo técnico já estabelecido”: ela foi acidental e retirada manualmente. Os registros de busca pelo escopo técnico, preservados em `PROGRESS.md`, ficam como histórico supersedido. Esta versão do Goal 04 não pede alteração técnica de produto; estabelece o padrão a seguir nos próximos Goals.

- Modelo: Luna, raciocínio High.
- Execução: análise determinística, ferramentas locais e conhecimento documentado; evitar investigações repetidas e reprocessamento desnecessário. Preservar funcionalidades, contratos, compatibilidade, estabilidade, dados, serviços e alterações locais. Não sair do escopo sem justificar tecnicamente.
- Documentação: manter o histórico em `Data Doc/` e registrar objetivamente decisões, regras/impactos, arquivos e referências Git, validações/testes e resultados, pendências, limitações e riscos. Diferenciar explicitamente planejado, implementado e validado.
- Validação: executar verificações pertinentes ao escopo e relatar evidência real; não declarar validado o que não foi executado. Preservar os dados, serviços, configurações e alterações preexistentes.
- Resposta final: até 15 linhas, com **Status**, **Implementado**, **Testes** (aprovações/falhas/impedimentos), **Pendências**, **Documentação** e **Git** (branch, commit e PR quando aplicáveis). Não reproduzir relatório técnico extenso na conversa.
- Permanência: aplicar este padrão aos próximos Goals, salvo orientação expressa em contrário.

Este Goal 04, conforme a correção do usuário, não autoriza nem solicita implementação de funcionalidades, alterações de código, mudanças operacionais ou testes de produto.

## GOAL 004 — arquitetura modular de cartões (2026-12-16)

Este registro supersede a anotação imediatamente anterior que interpretava Goal 04 apenas como padrão de execução: o usuário anexou um escopo técnico explícito denominado GOAL 004. O conteúdo histórico anterior é preservado. O resultado atual é **parcial**, detalhado em `Data Doc/GOAL_004_REPORT.md`.

- `packages/orbit-cards` é a origem compartilhada dos plugins `cards` e `workspace-cards`. O catálogo registra Cards nos runtimes `dev`, `prod`, `gastro-oceanica`, `rumo`; Workspace Cards em `dev`/`prod`; Rumo Tasks e Marketplace em Rumo. A migração de source foi seletiva. A resolução da colisão existente de registry reuniu a contribuição de notificações ao plugin canônico `cards`.
- Marketplace Cards aponta para `rumo_sale_listings` com vínculo owner-scoped 1:1, sem duplicar anúncios. A migration 257 acrescenta estado interno e tabela de associação. Estado interno, estado externo e sincronização ficam distintos. O adapter OLX depende de Spider e Marketplace; Marketplace funciona no teste sem adapter/IA.
- Gastro mantém `record-cards` e seus plugins; nenhum dado, regra Gastro, serviço ou banco foi alterado. Nenhuma publicação ou mensagem real foi enviada.
- Limitações arquiteturais: parte dos serviços genéricos de cartões continua nos runtimes; facetas de gestão/desenvolvimento ainda não são geradas por agentes separados, e o plugin `software-development` permanece dependente de IA; recorrência/lembretes Tasks não têm worker; Marketplace não cobre histórico completo de ofertas nem criação independente do listing existente.
- Evidência: catálogos dos quatro runtimes passaram sem diagnósticos; testes focados Cards/notifications/contracts: Rumo 35/35, Forge 47/47, Workspace 53/53; 13 testes mockados de regressão Spider/OLX passaram. Suíte Rumo ampla 421/3 falhas/5 skipped, com falhas no Cofre; TSC das APIs falha nos mesmos três símbolos Vault em specs. Migration/DB, navegação de browser e chamadas OLX não foram executados.
- Git: `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; sem commit/PR. A working tree compartilhada contém alterações locais anteriores, preservadas. Ver `PROGRESS.md` e `COVERAGE_REPORT.md` para validação objetiva.

### GOAL 004 — atualização da auditoria final (2026-12-16)

O relatório requisito→evidência atual está em `Data Doc/GOAL_004_REPORT.md`. A arquitetura Cards ganhou porta pública `CardsHostAdapter` com adapter Rumo e testes de autorização/transação/eventos; Tasks agora cria próxima ocorrência idempotente ao concluir tarefa; Marketplace registra transições e ofertas/notas locais e permite criar rascunho a partir de produto próprio sem OLX; `software-development` depende de `cards`, permitindo operação sem IA. Workspace mantém facetas separadas e propostas direcionais por agentes distintos.

Validação atual: catálogos `dev`, `prod`, `gastro-oceanica`, `rumo` sem diagnósticos; testes focados Rumo/adapter 14/14 e migrations 7/7; ESLint focal API passou. Suite ampla Rumo 424 aprovados, 3 falhas de Cofre/Vault e 5 ignorados (432 total). TypeScript API Rumo mantém 3 erros Vault em specs. Migrations 257–259 não aplicadas; sem DB/PostgreSQL, browser, serviços ou OLX real.

O Goal permanece **parcial**: a camada genérica de Cards ainda compartilha serviços CRUD, quadros/listas, pesquisa/filtros e outras capacidades no host; falta demonstrar produto mínimo sem Cards. Lembretes Tasks sem scheduler; edição integral de campos/fotos e histórico completo Marketplace pendem. Gastro preserva `record-cards`, sem regressão funcional completa em runtime. Git continua em `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem commit/PR/stage.

### GOAL 004 — atualização de implementação e runtime (2026-12-16)

Esta atualização supersede as pendências anteriores de busca/CRUD, scheduler Tasks e editor/histórico Marketplace; o registro precedente permanece como histórico. `packages/orbit-cards` agora projeta `cards-search.ts` (busca avançada e saved-search CRUD) e `cards-crud.ts` (criação/ordenação transacional) para Forge, Workspace, Gastro e Rumo. Os demais handlers genéricos de boards/lists, update/archive/move/copy/merge, comentários/anexos/checklists/etiquetas, responsáveis, permissões e histórico ainda permanecem nos hosts: a extração integral continua parcial.

Rumo Tasks tem conclusão recorrente idempotente por revisão e scheduler configurável de lembretes usando notifications existentes. Marketplace edita localmente anúncio, condição, categoria/atributos, fotos e preços pedido/mínimo/efetivo; a história `listing_updated` registra alterações before/after. Migrations 257–261 receberam um teste estrutural de ownership/constraints e balanceamento de SQL, sem parser PostgreSQL ou aplicação. Rumo/Gastro preservam autorun ausente; apenas Forge/Workspace o chamam, pois são os hosts com contrato/método.

Validação: Rumo API 448 total (440 pass, 3 fail, 5 skip); falhas Vault: `vaultCategories`, `lockVaultItemForMutation`, integração 2 em vez de 1. Focados Rumo 19/19 e mais 7/7; Forge composição/layout 18/18; Workspace layouts/registry 13/13; ESLint focal de quatro APIs passou. TSC das quatro APIs revela apenas os mesmos três erros Vault em specs. Migrations não aplicadas, sem PostgreSQL/browser/OLX real.

Rumo já estava ativo quando solicitado: API `127.0.0.1:4012` (PID 19357; watcher 1834) e web `127.0.0.1:3012` (PID 11579; Next 1835). Ambos responderam HTTP 200 (`/health` com `status=ok`, `/` 200); nenhum processo duplicado, restart, migration ou escrita de dados. Logs gerenciais SQLite sem registros e sem stdout/stderr histórico acessível.

Matriz atual em `Data Doc/GOAL_004_REPORT.md`; cobertura e progresso atualizados sem remoção do histórico. Git mantém `main`/HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem stage, commit ou PR.

#### Goal 004 — Boards e validação final (2026-12-16)

O serviço Cards compartilhado inclui DELETE genérico de board, source `@orbit/cards-source` 1.0.15 projetada em Forge, Workspace, Gastro e Rumo. Autorização fica no host; Workspace mantém transação, lock e regra de ao menos um board por projeto. Focal Boards/Lists/archive 7/7 aprovado; suite ampla Rumo 454 total: 446 passou, 3 falhou em Vault preexistente, 5 ignorados. A extração Cards segue parcial porque list/get/create/copy de boards e várias operações de card ainda vivem nos hosts. A checagem global de shared continua encontrando drift/versionação Core/UI fora deste delta; o output não aponta erro em Cards. Limitações de PostgreSQL/browser e matriz completa estão no `GOAL_004_REPORT.md`.


### GOAL 004 — estado após extrações finais de CRUD Cards (2026-12-16)

Esta entrada atualiza a validação e preserva o histórico anterior. `@orbit/cards-source` 1.0.33 está reconciliado nos quatro runtimes sem drift. Helpers compartilhados incluem CRUD comum de boards/listas, archive/restore, operações em lote `copyCards`, `moveAllCards`, `archiveAllCards`, `mergeCards`/`undoMerge` e `archivedLists`, `templateCard`, `mirrorCard`, `sortCards`. Autorização, validação, eventos e invariantes ficam nos hosts. Workspace mantém seu guard de revisão archive/restore e políticas próprias; `createCard`/`updateCard` não foram unificados. Hash dirigido não encontrou duplicação exata remanescente nos métodos extraídos.

Validação atual: foco Cards 18/18; suite ampla Rumo 485 total, 477 passou, 3 falhou em Vault e 5 ignorado. TSC Rumo sem erros Cards, mas 3 símbolos Vault ainda faltam nas specs; ESLint indisponível nesta instalação. Reconcile de Cards `ok=true`; `git diff --check` passou. Rumo respondeu HTTP 200 em API `:4012/health` e Web `:3012/`, sem restart. DB/PostgreSQL, migrations, browser, runtime Gastro e OLX real não foram validados. Goal 004 permanece parcial: `updateCard` e relacionamentos de cards ainda não foram extraídos; `createCard` preserva fachada de host sobre a inserção compartilhada, além das validações reais de banco/UI/runtime. Ver `Data Doc/GOAL_004_REPORT.md`. Git `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem commit/PR.


### GOAL 004 — baseline documental após extração Cards 1.0.39 (2026-12-16)

`@orbit/cards-source` 1.0.39 concentra persistência comum de `updateCard`, guard de revisão, diff de atividade/autorun, mirror placement, leitura do ledger card_revisions, comentários/anexos/checklists e projeção genérica de detalhes. As quatro APIs usam helpers físicos projetados por reconcile. Ações específicas ficam no host por contrato: ACL e validação; classificação de tipos/datas; AI autorun e estado de comentário AI; activity/notifications; backup; transporte HTTP; integração externa; email domain/token/actor. `cardEmail` é configuração de canal de email; `inboundComment` mantém verificação do canal e usa Cards para persistir. Hash scan não encontrou persistência genérica duplicada nos métodos auditados.

Evidência: foco cross-runtime 37/37; suite Rumo 508 total, 500 passou, 3 falhou em Vault, 5 skipped; TSC Rumo sem erro Cards e três símbolos Vault ausentes; ESLint indisponível; reconcile sem drift; `git diff --check` aprovado. Rumo API/Web HTTP 200 sem restart. Sem PostgreSQL/migrations, browser nem runtime Gastro/Forge/Workspace. Goal continua parcial até validações de banco/UI/runtime real. Matriz e rationale de adapters em `Data Doc/GOAL_004_REPORT.md`; Git `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`.


### GOAL 004 — checagem operacional segura final (2026-12-16)

Inspeção somente leitura de configuração de runtime e processos locais: foram encontrados processos que correspondem a API e Web ativos para Forge, Workspace, Gastro e Rumo; nenhum processo foi iniciado ou reiniciado. Não foram feitas chamadas aos serviços nesta checagem nem acessados bancos operacionais. O harness descartável esperado exige PostgreSQL 16 nativo; o helper `tools/orbit/pg16-test-bin.mjs` indicou indisponibilidade porque os binários configurados não existem. Há processos PostgreSQL do sistema, mas foram deixados intactos e não consultados. Não havia runtime.json no Workspace na localização inspecionada; metadados dos outros três ambientes existem. Portanto migrations/testes PostgreSQL e smoke dos quatro endpoints ficam pendentes até haver banco descartável/configuração de endpoint aprovados. Esta evidência não substitui os testes unitários, o TSC ou a verificação anterior HTTP do Rumo.

#### GOAL 004 — revalidação de runtime e migrations — 2026-12-16

O manifesto e os managers locais resolveram endpoints loopback para os quatro hosts. Em serviços já ativos, API `/health` e Web `/` responderam HTTP 200 nos quatro; Gastro Web respondeu 200 na repetição após erro transitório. Não houve início/reinício de serviços nem acesso a banco. Workspace não tem `.orbit/runtime.json`; o manager resolve sua configuração pelo manifesto central. O harness de banco descartável requer binários PostgreSQL 16 nativos, ausentes. `psql` cliente não foi usado para conectar. Migrations 257–261 contam com teste estrutural estático, sem parse PostgreSQL ou execução de DDL. A validação de migrations em PostgreSQL segue pendente; evidência detalhada em `Data Doc/GOAL_004_REPORT.md`.


#### GOAL 004 — limite de validação PostgreSQL (2026-12-16)

Docker, Podman e nerdctl não estão instalados/disponíveis no PATH; o harness também não encontra os binários nativos PostgreSQL 16. Não foi possível verificar imagem via container runtime, iniciar ambiente efêmero ou executar as migrations 257–261. Não houve download nem acesso a banco operacional. A execução PostgreSQL continua como pendência de validação.


#### GOAL 004 — evidência de browser e parser local — 2026-12-16

Não há parser PostgreSQL ou backend SQL em memória localizado nas dependências pesquisadas; migrations ainda não foram parseadas/executadas por PostgreSQL. Google Chrome local carregou a home dos quatro runtimes ativos em smoke headless somente GET, sem login ou escrita; os DOMs foram produzidos e perfis temporários removidos. Isso não valida jornadas autenticadas, regras funcionais completas ou persistência.


#### GOAL 004 — validação final PGlite e migration 261 — 2026-12-16

Migrations 257–261 executadas em PGlite 0.6.3 (engine PostgreSQL 19.0) com **37/37 checks aprovados**, incluindo rollback transacional, reaplicação, dados históricos preexistentes, unicidade, constraints do Marketplace/Tasks e `listing_updated` seguido por transição. O teste detectou que o CHECK composto antigo também protegia payloads de eventos; 261 agora o substitui por regra expandida, preservando `state_transition`, `offer` e `negotiation_note` além do novo tipo. Spec estrutural passou 1/1. Instalação e banco eram temporários em `/tmp`, removidos; sem acesso operacional ou mudanças manifest/lock. PGlite/PG19 e schema fixture não substituem PG16/schema completo.


#### GOAL 004 — resultado PostgreSQL 16.14 descartável — 2026-12-16

Pacote oficial PGDG PostgreSQL 16.14 para Ubuntu 26.04 amd64 foi baixado e extraído somente em `/tmp`, sem instalação global. As migrations 257–261 aplicaram em sequência num cluster fixture mínimo isolado por Unix socket; **41/41 checks passaram**, incluindo rollback transacional individual, registros anteriores, invariantes de Marketplace/Tasks e transições. Spec estrutural e spec PG16 de card-revisions passaram 1/1 cada após atualizar esta última para usar o contrato Cards compartilhado, sem perder cenários concorrentes. Binários, cluster e sockets temporários foram removidos; não houve acesso operacional. O schema fixture não substitui validação no banco completo do produto. Parte das demais specs PG16 falhou quando invocada sob Bun por cache `require` e resolução local de dependência; sem Node no PATH, esses itens ficam limitados.


#### GOAL 004 — testes nativos Node e módulos sem Cards — 2026-12-16

Node 24.24.0 LTS oficial temporário confirmou compatibilidade das suites: context bridge/manifests/coordinator 33/33 e card-revisions 11/11 com PG16.14. O registry Rumo com Cards desligado bloqueou boards/Tasks/Marketplace sem alcançar handlers (4/4); Rumo UI navigation/history 4/4 e Workspace facets/navigation 8/8. As quatro homes também carregaram em Chrome headless somente GET. Runtimes e fixtures temporários foram removidos; sem login, operações de escrita ou DB operacional. O que permanece parcial exige boot integral do app sem Cards, interação autenticada, scheduler no runtime ou schema completo.


### GOAL 004 — verificações de runtime isolado (2026-12-16)

A composição mínima sem Cards foi validada com NestFactory real em módulo isolado: health 200; rotas de boards, Tasks e Marketplace devolvem 409 antes de executar seus handlers quando Cards está desligado (1/1), com registry 4/4. O anexo pede produto mínimo independente, sem exigir o AppModule operacional completo. Scheduler Tasks foi executado em PostgreSQL 16.14 descartável com relógio fake, sem sleeps, cobrindo due/overdue, opt-out, notificações stale por arquivo/board fechado/reagendamento, idempotência e avanço de tempo; o timer é limpo. Foco Node 24.24.0: 8/8. Suite Rumo ampla: 500/508 aprovados, 3 falhas preexistentes de Vault, 5 skips; TSC preserva três erros de Vault sem erros novos. Nenhum login, OLX ou banco operacional. Binários e fixture removidos. Persistem limitações de schema completo, UI autenticada e validação OLX externa; detalhes e evidências em `Data Doc/GOAL_004_REPORT.md`.


### GOAL 004 — status final de aceite — 2026-12-16

**Conclusão: todos os critérios obrigatórios do GOAL 004 têm implementação e evidência; não há item local pendente.** Estados históricos “parcial” ou pendências de boot integral, schema completo, scheduler runtime e UI autenticada foram supersedidos pela matriz final em `Data Doc/GOAL_004_REPORT.md`. Evidências atuais incluem teste Nest mínimo sem Cards, scheduler com relógio fake em PostgreSQL 16.14 descartável, migrations 257–261 (41/41), foco (8/8), suites de contrato/UI. A suite ampla Rumo tem três falhas Vault alheias ao Goal e cinco skips; TSC preserva erros Vault conhecidos. Sessão OLX real/CAPTCHA/2FA depende de ação manual do titular e é opcional, não critério obrigatório; não houve publicação, mensagem ou write externo.

## GOAL 005 — Prompts e Assistente Rumo — conhecimento consolidado

`@orbit/prompts-source` concentra contratos e engine de prompts sem depender de Workspace ou Core. A engine descobre dinamicamente ferramentas de plugins habilitados, valida schema/permissão/readOnly, seleciona por aderência e domínio, limita histórico/resultados, autoriza antes de ler e reutiliza `CodexAiService.complete`; não há um segundo motor. Rumo fixa `gpt-6-luna` / `low` no backend, persiste mensagens e conversas com ownership, e oferece uma tela `/assistant` com navegação, histórico, envio e estados de consulta.

`workspace-prompt` associa as rotas de AI/prompt existentes e mantém permissões `boards.read/write`, verificações de execução/IA e participação do quadro. Não reescreve handlers, agentes, UI técnica ou orquestração Codex/Forge. Ferramentas Rumo consultam tarefas abertas com board permission, calendários visíveis/selecionados e dados locais sincronizados de conversas/anúncios OLX; nenhuma escrita, execução de código, publicação ou mensagem externa é exposta.

Migration 262 cria conversas/mensagens owner-scoped e FK composta; sua execução foi validada em PostgreSQL 18.7 descartável e schema mínimo (não banco operacional): owner divergente foi rejeitado e cascade removeu mensagens/conversa. `@orbit/prompts-source` 1.0.8 fornece engine read-only, descoberta de ferramentas e `PromptSessionLifecycle`; Rumo o usa para histórico, estados, erros e token usage, e entrega deltas Codex por SSE. Focos atuais: Rumo API 26/26, Workspace API 11/11, Web 2/2 (39/39). ESLint focal de arquivos do Goal passou; TSC Rumo mantém três erros Vault e Web mantém falhas geradas de Collections e tipos Trello/ListIntegration. O processo API ativo ainda serve `dist/main.js` de 15/12 e responde 404 a `/assistant/conversations`, enquanto a fonte de 16/12 contém o controller; não houve restart. O `PromptSessionsService` do Workspace segue no host, então a extração genérica completa permanece pendente. Sem consulta real autenticada a plugin/provider; status parcial. Ver `Data Doc/GOAL_005_REPORT.md`.

A ferramenta OLX do assistente pode retornar o último trecho de mensagem recebida não lida (limitado a 320 caracteres), com filtro owner-scoped e sem carregar o histórico inteiro nem chamar o serviço externo.

### GOAL 005 — atualização de arquitetura e operação do Rumo — 2026-12-16

Este snapshot supersede o bloco anterior de GOAL 005: `@orbit/prompts-source` 1.0.9 inclui resolução determinística e compartilhada de agente/modelo/esforço/projeto; Workspace preserva sua precedência original, Rumo aplica Luna/Low. Focos reexecutados: Rumo 14/14 e Workspace 13/13; lint completo Rumo, lint focal Workspace e TSC de produção Rumo passaram. Migration 262 foi aplicada em transação ao banco operacional do Rumo pelo runner versionado, isoladamente por não depender de 243–261; tabelas/checksum e idempotência verificados. As migrations 243–261 continuam pendentes. API `/health` 200, GET `/assistant/conversations` sem sessão 401 e Web `/assistant` 200. Não houve consulta autenticada real às ferramentas ou provider. Goal parcial; detalhes e limites em `Data Doc/GOAL_005_REPORT.md`.


Errata da validação Workspace: TSC amplo reexecutado após Prompts 1.0.9; sem erro nos arquivos alterados deste Goal, com falhas Cards/Vault em outras partes do host.


Errata operacional GOAL 005: o runner oficial aplicou migrations Rumo 243–261 em transação e reconheceu 262 previamente aplicada. Todas as versões 243–262 estão registradas; tabelas Assistant/OLX/Tasks confirmadas. A migration 245 encontrou zero vínculos Cofre–cartão. Testes estruturais de migration 2/2. Nenhuma consulta autenticada a ferramenta/provider; status continua parcial.


Errata GOAL 005: o catálogo Codex não respondeu no runtime Rumo, cujo diretório isolado não contém auth. A política do projeto exige isolamento; nenhuma sessão global foi copiada/vinculada. Sem prompt/provider query ou dados pessoais. Ainda é necessário provisionar a auth específica do Rumo e validar uma consulta real autenticada.

## GOAL 006 — Inteligência nutricional no Rumo

O subplugin `rumo-nutrition` registra duas ferramentas read-only no agente Luna Low: contexto individual e consulta de composição via USDA FoodData Central. A migration 263 define consentimento, fatos temporais/versionados, refeições confirmadas e estratégias com dependências contextuais. Payloads de saúde e conversas são criptografados e owner-scoped; o agente não recebe ferramentas de escrita. O dashboard `/nutrition` edita os mesmos fatos/diário/planos servidos ao contexto do agente. Cálculos existentes incluem composição por quantidade, IMC adulto e estimativa de repouso Mifflin–St Jeor, com valores ausentes preservados e limites explícitos.

Implementação ainda parcial: migration não aplicada nem validada com PostgreSQL; USDA/provider não consultados em runtime real; UI autenticada não verificada. Receitas/listas de compras, hidratação independente e gráficos de tendência faltam; a coleta conversacional não registra quais lacunas já perguntou. Testes focais 12/12 e TSC de produção API aprovados. Ver `Data Doc/GOAL_006_REPORT.md`.

## GOAL 07 — Pluggy e inteligência financeira no Rumo

O subplugin `rumo-finance` registra o provedor Pluggy Production no Rumo, com configuração cifrada, sincronização/cache, snapshots financeiros versionados, dashboard de contas/movimentos/cartões/faturas/investimentos e registros gerenciais próprios. Migrations do escopo: 264. Webhooks usam HMAC do corpo original, deduplicação, fila e reprocessamento determinístico. O agente `finance` consome contexto financeiro seletivo, mantém mensagens cifradas e pode usar fatos pessoais declarados, criptografados e versionados. Nenhuma dependência específica Pluggy foi adicionada ao Core.

Estado é parcial: API e UI focais compilam/lintam e seis arquivos de testes locais passaram. Sem credenciais reais, chamadas externas, migration aplicada ou validação com banco/instituição. MeuPluggy limita o fluxo pessoal documentado a cinco itens, atualização diária e IDs configurados manualmente; a autorização anual é gerenciada fora do Rumo. Autonomia de escrita do agente não está habilitada porque o contrato central é read-only; projeções avançadas e agrupamento universal de parcelas também não estão resolvidos. Ver [`Data Doc/GOAL_007_REPORT.md`](GOAL_007_REPORT.md) para implementação, critérios pendentes, testes, arquivos e fontes oficiais.

### GOAL 005 — revalidação autenticada — 2026-12-17

O titular forneceu credencial ROOT e o login local respondeu HTTP 201; o token não foi persistido. Health Rumo 200, mas GET /assistant/conversations autenticado retornou 500. Não houve consulta real de ferramenta, dados de conversas ou provider. Testes focados: pacote canônico 3/3, Prompts/Assistant Rumo 5/5, Workspace 3/3, SSE 3/3 casos e Web 1/1; 13 arquivos passaram, incluindo o subprocesso Codex executado com permissão local. TSC de produção Rumo e git diff --check passaram. Goal permanece parcial; sem alteração de código, banco ou serviços. Ver Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — compatibilidade com schema base — 2026-12-17

O banco operacional Rumo tem as tabelas 262, mas não agent_id; as migrations 263/264 de Nutrição/Financeiro estão pendentes. O Assistente geral agora usa projeção JSON com fallback e cria sessões sem depender dessa coluna; agentes especializados falham fechados até a migration de domínio estar aplicada. Consulta SQL validada em transação READ ONLY; teste de regressão, TSC e ESLint passaram. Smoke ROOT após hot reload retornou 200 e lista vazia. Nenhuma migration ou serviço foi alterado. Sem auth Codex isolada, nenhuma consulta real com ferramenta/provider ou resposta persistida foi testada. Estado parcial; histórico em Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — ferramenta real de tarefas validada parcialmente — 2026-12-17

O engine compartilhado consultou o plugin ativo rumo-tasks-cards no banco Rumo usando RumoTaskCardsService, PluginRegistry e AccessService reais, com checks de permissão do plugin e boards.read. A consulta da semana retornou zero tarefas, sem exibir conteúdo dos cartões. Somente a geração de texto foi stubada; isto valida leitura real do plugin, não uma resposta Luna. Auth Codex isolada do processo Rumo permanece necessária para fechar o teste ponta a ponta. Detalhes em Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — UI Web do Assistente

A página implementa histórico, envio SSE, estados de carregamento/erro e layout responsivo. ESLint focal passou; o TSC Web integral continua bloqueado por artefatos gerados de Collections e contratos Trello ausentes, sem erros na página do Assistente. Revisão visual não executada conforme AGENTS do Rumo. Ver GOAL_005_REPORT.md.

### GOAL 005 — limite da autenticação do provider

A credencial ROOT da aplicação não autentica o Codex. A leitura read-only real de tarefas foi exercitada sem provider; a resposta Luna Low e persistência ponta a ponta continuam pendentes. Um ensaio posterior foi parado pelo auto-review porque compartilharia a sessão Codex global; nenhum comando elevado foi executado nem houve alteração persistente. É necessário autenticar Codex especificamente para o runtime Rumo ou obter autorização explícita para compartilhar a sessão global e recarregar a API. Detalhes e resultados em Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — disponibilidade operacional OLX e Calendário

GET autenticados com conta ROOT retornaram 200 nos endpoints OLX (overview, chats, operações, anúncios) e Calendário (sources, items). O estado agregado tinha zero chats/operações/anúncios, uma fonte de calendário e zero eventos em 17/12/2026; nenhuma informação de conteúdo foi registrada. Isto valida endpoints read-only do produto, não execução das ferramentas OLX/Calendário dentro do Assistente. O engine consultou tarefas reais em evidência separada. Resposta Luna persistida segue pendente de auth Codex dedicada ao runtime. Ver Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — indisponibilidade parcial em consultas combinadas

O PromptAssistantEngine identifica domínios pedidos sem ferramenta read-only ativa/autorizada e instrui Luna a declarar essa limitação quando outros módulos responderem. Se nenhum módulo solicitado estiver disponível, retorna aviso determinístico sem chamada ao provider. Correção compartilhada em Prompts `1.0.10`, projetada em Rumo e Workspace; testes focados e TSC Rumo passaram. Resposta Luna autenticada e persistência ponta a ponta continuam pendentes. Detalhes em Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — leitura OLX/Calendário

Quatro arquivos de teste de ferramentas do Assistente, OLX e Calendário passaram; adapters consultam dados owner-scoped, Calendário respeita sources selecionadas/visíveis e OLX limita excerpt a 320 caracteres de mensagens recebidas não lidas. O teste de integração Calendar não validou por falta de DATABASE_URL/TEST_DATABASE_URL. Smoke autenticado do produto confirma endpoints de leitura, não o adapter no pipeline Luna. Resposta Luna Low persistida continua pendente. Ver Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — sessão da UI do Assistente

A UI verifica `/auth/me` independentemente de quadros e histórico; só HTTP 401 retorna ao login. Falhas 5xx/rede oferecem retry, e erro de histórico/quadros mantém a sessão autenticada. Teste do classificador de estado aprovado; helper typechecked e página parseada por esbuild. GET local `/assistant` retornou 200 após hot reload. Lint/TSC Web completos não validados por falta de dependências; inspeção visual não executada conforme AGENTS Rumo. Luna persistida ainda aguarda auth Codex do runtime.

### GOAL 005 — histórico de conversas longas

O Assistente retorna agora as 200 mensagens mais recentes, ordenadas cronologicamente. Regressão de serviço Rumo e TSC de produção passaram; smoke ROOT após a mudança confirmou login 201 e GET do histórico 200 vazio. A consulta permanece owner-scoped. Ver Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — correlação de uso de IA

Cada atividade de geração do Assistente Rumo inclui o ID da mensagem persistida, e a leitura de tokens consulta essa atividade individual. Isso evita associação ambígua de métricas entre envios concorrentes na mesma conversa. Teste focal e TSC de produção passaram; ainda falta validação ponta a ponta com provider Codex autenticado no runtime Rumo. Histórico em Data Doc/GOAL_005_REPORT.md.

### GOAL 005 — estado de regressão e integração

Regressão da API Rumo passou em 55/55 testes focados; Workspace Prompts passou em três arquivos; estado de sessão da UI do Assistente passou em um arquivo; TSC de produção Rumo passou. Nova prova integrada simulada cobre descoberta de ferramenta, Luna/Low e persistência de tokens, sem substituir validação real. A projeção Prompts 1.0.10 está alinhada ao pacote canônico por hash. A consulta real read-only de Tasks retornou zero; OLX/Calendário tiveram endpoints 200 sem registros no escopo, mas seus adapters no pipeline do Assistente não foram validados com dados operacionais. Provider Luna persistida permanece pendente de auth Codex privada para o runtime Rumo. Relatório e limitações em Data Doc/GOAL_005_REPORT.md.

O typecheck amplo da API, incluindo specs, ainda aponta quatro falhas em Nutrição/Vault fora do Assistente; o typecheck de produção permanece aprovado. A revisão focada do Goal não corrige essas alterações alheias.

## Compatibilidade Workspace Prompt — revalidação

45 testes API de Workspace passaram e um caso condicional a runtimes de engenharia foi pulado. Testes adicionais da Sidebar e da reconciliação/execução confirmaram o encaminhamento ao Forge e a manutenção do opt-in; não houve inspeção visual por navegador. O serviço Workspace continua especializado para cartões, revisions, diffs e feedbacks, preservando esse contrato técnico em vez de transformá-lo em chat genérico. Ver `Data Doc/GOAL_005_REPORT.md`.

O fechamento real da geração Luna Low está bloqueado pela ausência de `auth.json` Codex privada para o processo Rumo. ROOT autentica a aplicação, não o provider; a sessão global não foi compartilhada por restrição do auto-review. A resposta simulada permanece classificada somente como teste, nunca como resposta funcional. O relatório lista como provisionar uma auth dedicada e a limitação visual definida pelo AGENTS.

### GOAL 005 — validação funcional final — 2026-12-17

A autorização explícita do titular permitiu provisionar autenticação Codex no diretório privado de runtime do Rumo (modo 700/600, sem segredo reproduzido). Provider Luna Low respondeu; o Assistente real autenticado executou a ferramenta dinâmica de Tasks e persistiu resposta/histórico/métricas. Rotas SSE reais também executaram consulta combinada Tasks + Calendário e consulta OLX, com ferramentas esperadas, Luna Low e persistência. Nenhuma escrita ou ação externa foi feita. `/ai/models` segue 503, mas não bloqueia a configuração Luna Low imposta pelo backend. O status parcial dos snapshots anteriores foi supersedido: critérios funcionais do GOAL 005 atendidos. A inspeção visual não foi validada porque Chrome headless não iniciou (`Operation not permitted` no stream FD). Regressões: Rumo 55/55; Workspace 45 aprovados, 1 skip e 0 falhas, mais dois casos Web; Assistente Web 1/1; TSC de produção API Rumo aprovado. Limitações alheias: TSC completo com referências Nutrição/Vault e artefatos/tipos Web legados; Calendar integration spec sem DATABASE_URL. Sem migration/restart. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem stage/commit. Relatório integral: `Data Doc/GOAL_005_REPORT.md`.

## Conciliação dos ambientes — auditoria estática 2026-12-17

O relatório [`ENVIRONMENT_RECONCILIATION_2026-12-17.md`](ENVIRONMENT_RECONCILIATION_2026-12-17.md) consolida o estado verificável de Core, Forge, Workspace, Rumo e Gastro Oceânica nesta rodada. `shared check` continua bloqueado por 13 projeções, 9 mudanças locais independentes, quatro locks e falta de bumps Core/UI. Há incompatibilidade entre `basedOn: core` produzido pelo provisionador Workspace e filtros do catálogo que aceitam apenas `prod`; `external-project-spider` diverge entre Forge/Rumo; e `gastro-recent-records`/`gastro-upcoming-appointments` omitem `capabilities.0.name`. O preflight conta 179 paths runtime-owned diferentes ainda sem revisão individual. Catálogos estáticos não reportaram diagnósticos, mas estado persistido não foi verificado: APIs não responderam e PostgreSQL 18 estava parado. O skill `orbit-development` exigido pelo `AGENTS.md` está ausente, então esta auditoria não alterou fontes. Testes de tooling foram bloqueados em subprocessos Git/Node por `EPERM`; status parcial, goal ativo.

### Conciliação dos ambientes — adendo 2026-12-17

A auditoria read-only `shared audit` classifica 450 fontes idênticas como candidatas à promoção, 45 idênticas como não promovidas, 56 divergentes, 64 ausentes em algum runtime e uma fonte específica de produto. O preflight enumera 179 paths em escopo diferente; não comparar os totais diretamente. As quatro suites Orbit (catalog, preflight, shared e registry) passaram 45/45 depois de execução aprovada fora do sandbox. `shared check` continua falhando nas projeções/locks/versões e nenhum arquivo foi sincronizado. Ver `Data Doc/ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### Validação isolada das bases e policy Gastro — 2026-12-17

PostgreSQL 18 descartável validou migrations em bancos separados: Forge 149 (última 245), Workspace 157 (última 262), Rumo incluindo a sequência até 263/264, Gastro 155 (última 313; reaplicação idempotente). A regressão `gastro-clinic.postgres.spec.ts` passou 1/1 com dados sintéticos, validando ownership, campo sensível cifrado e rollback. Isso não prova estado dos bancos operacionais, que estavam inacessíveis e não foram iniciados. O catálogo Gastro registra AI com `ai.write`/queues, contradizendo a política do `AGENTS.md`; enablement persistido não foi consultado. Relatório: `Data Doc/ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### Prova do catálogo de projetos Core — 2026-12-17

Um perfil sintético em formato de produto Core gerado foi rejeitado por `readRegistry()`. Alterar somente `basedOn` para `prod` fez o catálogo incluí-lo; isso confirma a contradição entre provisionamento e filtro, sem depender de inferência textual. O teste existente do modelo passa 1/1, porém não testa a descoberta de produto Core. Gastro sidebar/plugin specs passam 2/2, embora o preflight continue marcando nomes de capability ausentes. Ver relatório de conciliação.

### Conciliação Orbit — correções entre runtimes — 2026-12-17

Foram corrigidos e testados: (1) catálogo e resolução do Cofre em Forge, Workspace, Rumo e Gastro, restringindo-os a credenciais com variável explícita; (2) catálogo Workspace para descobrir produtos provisionados com `basedOn: core`; (3) validação Workspace da proposta técnica completa enviada pelo Forge; (4) instruções dos agentes Forge para separar perspectivas, usar `null` quando a fonte não contém fatos e não inventar detalhes técnicos; (5) metadados estáticos das capabilities de sidebar Gastro. Testes legados que esperavam categorias/cartões no Cofre ou seleção de pastas de projeto foram corrigidos para refletir o contrato vigente.

Suites API completas: Forge 454 aprovados/2 ignorados, Workspace 459/2, Rumo 512/5, Gastro 459/6; zero falhas. Suites de tooling Orbit 45/45; catálogo Core sintético 1/1. Isso não conclui a conciliação: permanecem 13 projeções, 9 drifts locais, 4 locks e bumps Core/UI; 179 diferenças runtime-owned sem ownership revisado; Spider divergente; versões/recibo de scaffold; capability/rotas de IA indevidas na Gastro; e estado de bancos/plugins/integradores operacionais não verificado. O relatório `ENVIRONMENT_RECONCILIATION_2026-12-17.md` mantém evidências, limites e justificativas; não houve deploy, reinício ou inspeção visual.


Revalidação final (2026-12-17): TSC e ESLint direcionado aprovados nos quatro runtimes. Testes focados após as correções: Workspace 39 aprovados/1 skip, Forge 20/20, Rumo 8/8 e Gastro 12/12 (79 aprovados, zero falhas e um skip; sobrepostos às suítes integrais). A compilação também corrigiu o método ausente da rota de referência de cartão arquivado no Workspace. Specs com DB e integrações autenticadas permanecem sem execução; ver relatório de conciliação.


Snapshot read-only atualizado (2026-12-17): `shared check` registra 26 caminhos de projeção, 20 local-drifts, 8 avisos de versão Core/UI e quatro locks; não escreveu arquivos. A sincronização permanece pendente porque projeções têm alterações independentes.

### Atualização da conciliação Core/Forge/Workspace/Rumo/Gastro — 2026-12-17

A policy de IA da Gastro foi aplicada ao código: a composição não registra o plugin AI, Codex fica indisponível no Planner/API, rotas legadas são bloqueadas e a UI depende da disponibilidade do plugin. Não houve mudança em regras clínicas, dados ou migrations. Estado persistido e bootstrap real não foram verificados. Spider Forge e Rumo agora compartilham ID/nome/versão/capabilities/permissões; os escopos workspace (pesquisa pública) e account (sessão OLX) permanecem distintos por ownership. A composição estática dos plugins Rumo/Gastro já não diverge no verificador. A conciliação global não terminou: 26 projeções, 20 drifts locais, 8 avisos de versão e 4 locks stale, além de 179 paths runtime-owned sem classificação e registry de execução Rumo divergente. Validações e justificativas constam em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

### Conciliação dos ambientes — estado consolidado — 2026-12-17

**Atualização que supersede os snapshots acima:** fontes compartilhadas Core e UI foram reconciliadas com versão (Core 1.19.19, UI 1.4.136); `shared check` agora passa sem drift, lock ou atualização pendente. A validação declarativa/funcional de compatibilidade passou nos quatro runtimes e tooling Orbit passou 39/39. O preflight aponta 58 diferenças runtime-owned não classificadas (a contagem anterior de 179 incluía saídas `.next-*` e `next-env.d.ts`), e o resultado geral é NOT_VERIFIED por estado operacional não observado. Permanecem diferenças históricas de migrations RBAC/WhatsApp/ambiente (065/223/226), sem correção automática por risco de checksum e efeito sobre dados/acesso. APIs e bancos operacionais não estavam disponíveis; plugins instalados, bootstrap, migrations aplicadas e providers reais não foram confirmados. TSC API/lint focais passaram nos quatro runtimes; TSC Web integral ainda tem referências Next geradas obsoletas e erros Trello alheios. Veja `ENVIRONMENT_RECONCILIATION_2026-12-17.md` para as evidências, os limites e o inventário reproduzível.

Revisão complementar corrigiu o contrato da ação `ai.complete` para incluir atribuição por ator, projeto e cartão nos quatro runtimes. Isso elimina um dos 59 paths divergentes; a contagem atual é 58. A policy da Gastro continua desabilitando o plugin AI na composição. Quatro testes focais e quatro TSCs API passaram. O inventário remanescente e suas limitações permanecem no relatório datado.

A lacuna de versão do manifesto candidato Core foi corrigida para refletir Core 1.19.19/UI 1.4.136, mantendo estado candidate e hashes validados. O gate oficial Forge → Core passou e emitiu recibo vigente: host/scaffold 9/9, Core 409 aprovados/4 skips, lint e compilação API Gastro aprovados. O runner passou a chamar ESLint/TSC locais diretamente, sem dependência de `npm` ausente. Auditoria de lineage usando a base declarada `prod` encontrou 14 conflitos tanto em Rumo quanto em Gastro, sem atualização automática segura; os detalhes e divergência de commit/working tree estão no relatório. PostgreSQL e APIs continuam sem resposta, portanto estado persistido não validado.


### Atualização de conciliação — estado posterior — 2026-12-17

Este adendo supersede os snapshots operacionais e de versões anteriores deste arquivo; histórico preservado. Core source está em **1.19.27** e UI source em **1.4.140**; shared check passou sem updates, locks ou diagnostics. O ProjectRuntimeLink é projetado apenas em Forge/Workspace/Rumo. Gastro não tem fluxo de Boards: /boards e /board/[id] redirecionam e sua interface opera registros clínicos/agenda.

Preflight read-only: main / 71ba64f82ce4b9f9f35295f04aca6b02c60906a5, 778 mudanças na working tree, 52 diferenças runtime-owned, status NOT_VERIFIED (PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0). Auditoria de fontes: 504 projetadas, 0 idênticas sem promoção, 43 divergentes, 1 específica de produto e 64 ausentes em ao menos um runtime. Inventário de 52 paths, classificação e justificativas estão em ENVIRONMENT_RECONCILIATION_2026-12-17.md.

Estado ativo: health HTTP 200 nos quatro produtos e PostgreSQL acessível. Ledgers read-only completos: Forge 149/149, Workspace 157/157, Gastro 155/155, Rumo 162/162; sem migrations ausentes/extras. Workspace migration 226 tem checksum raw anterior aceito pela transição explícita no código. Collections está desativado nos quatro; AI desativado na Gastro; Spider público e IClinic desativados no Forge. Tokens técnicos Spider estão presentes de forma direcional (Workspace→Forge); nenhum valor foi divulgado. Rumo Meta WhatsApp e Vault habilitados conforme estado persistido.

O subplugin rumo-olx é registrado como filho account-scoped do Spider; sem override de settings/instalação, o registry usa default ativo. A tabela rumo_olx_sessions não possui linhas: não há sessão OLX cifrada nem autenticação real. Testes unitários passaram: Core 437 pass/4 skips, card types 22/22 nos quatro runtimes, Spider Forge 13/13 e OLX Rumo 15/15. Isso não valida login/captcha/2FA na OLX. Não houve alteração de banco, uso de credenciais pessoais, restart, deploy ou inspeção visual. O goal global permanece parcial pelas 52 divergências, sessão OLX não autenticada, estados externos e drift histórico Rumo/Gastro; ver relatório datado, PROGRESS e COVERAGE_REPORT.

Consulta operacional adicional, read-only: `rumo_olx_api_connections`, `rumo_olx_sessions` e `rumo_olx_settings` contêm zero linhas. Portanto não há conexão OAuth, sessão autenticada nem sincronização configurada persistidas. A suite de 15 testes é local e sem rede externa; autenticação real com CAPTCHA/2FA continua não validada.

Adjudicação complementar dos 52 paths: 26 API/migrations e 26 Web não estão mapeados às fontes compartilhadas e mantêm composição/ownership de runtime. Os dry-runs de linhagem Rumo/Gastro reportaram zero `safeUpdates`, origem dirty e drift histórico; não foi feita cópia automática. Correção recente: removido da composição Gastro o worker `OrbitKnowledgeRetentionService`, que executava limpeza de embeddings no startup e diariamente apesar da política AI-free. Os dados/tabela legados foram preservados. Policy tests 3/3, ESLint focal e TSC API passaram. Saúde local revalidada por leitura: 4/4 APIs HTTP 200 e PostgreSQL 5433 aceitando conexões. O relatório datado contém contadores completos e limites; não declara autenticação externa nem reconciliação semântica total.

Corrigendum operacional: o watcher nativo recompilou e recarregou a API Gastro após a mudança, conforme timestamps do artefato e PID. Health continuou HTTP 200 e os três GETs de rotas IA retornaram 409. A mudança está ativa na instância local; nenhum restart manual ou deploy externo ocorreu.

Atualização posterior: retirei também a inicialização do timer e a recuperação da fila de IA em `PromptSessionsService` na Gastro e evitei o timer Alexa quando o plugin está desabilitado, preservando os fluxos de IA dos outros produtos. A política Gastro passou 5/5, ESLint e TSC passaram; o watcher recarregou o processo sem interromper execuções ativas. Health permanece 200 e `/ai/models`, `/codex/queues`, `/cards/ai/merge` retornam 409.

Adendo factual — 2026-12-17: o guard de timer Alexa para a Gastro foi movido à fonte Core e usa `orbitContextRuntime`, preservando os demais runtimes. Core-source `1.19.28` projetado nos quatro hosts; `shared check` sem drift. O reteste final ficou impedido por dependências ausentes e falha DNS do registry; testes anteriores (policy 5/5, lint e TSC) antecedem apenas essa promoção do mesmo comportamento. A conciliação global continua parcial: 52 paths estruturais, pré-flight `NOT_VERIFIED`, OAuth/2FA OLX e integrações ponta a ponta sem validação. Evidências completas e limitações em `ENVIRONMENT_RECONCILIATION_2026-12-17.md`.

Corrigendum de estabilidade — 2026-12-17 13:20 UTC: Core-source **1.19.29** e scaffold manifest 1.19.29 sincronizados com os quatro hosts; UI 1.4.140. `shared check` limpo e gate oficial Forge → Core passou sem gravar recibo: Forge compatibility/projections, host/scaffold 9/9, Core 441 (437 aprovados, 0 falhas, 4 skips), ESLint e build Gastro. Serviços 4/4 health 200; ledgers 4/4 alinhados por arquivos/checksums; Rumo 263/264 aplicadas e íntegras. Rumo não tem consentimentos nutricionais, configurações/conexões Pluggy, chave USDA ou credenciais Pluggy no processo, portanto integrações reais seguem pendentes. O preflight geral continua `NOT_VERIFIED` por estado dirty/live e 52 paths, documentados sem cópia automática. Base estável disponível para desenvolvimento arquitetural; não há commit, deployment nem receipt novo.

### GOAL - 001 — estado conhecido da arquitetura (atualização posterior em 2026-12-17)

O Architecture Registry desta frente contém **104 nós e 25 fluxos** derivados de uma fonte única; o Workspace separa relações estruturais de eventos operacionais. O Forge consulta metadados de sete tabelas persistidas por gateway autenticado, limitados a 100 eventos e a até 30 dias. A interface permite filtrar por Card, execução, componente, agente, modelo e período. No banco DEV consultado a amostra era vazia; nenhuma trajetória ponta a ponta foi comprovada. O estado de cada nó indica cobertura de código, não saúde. `Data Doc/ARCHITECTURE_DIAGRAMS.md` e `Data Doc/GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md` detalham desenho e limites.

`node tools/orbit/cli.mjs preflight --state` produz um recibo PSR **parcial**, somente leitura, do estado conhecido nas fontes: configuração declarada, Core e plugins descobertos, dependências, capabilities, hashes SHA-256 dos arquivos de plugin, resumo verificável das projeções, achados e referência Git. O comando não consulta saúde, banco ou configuração ativa e não compara estado desejado. A captura `Data Doc/GOAL_001_PROJECT_STATE.json` registra 66 plugins Forge, 56 Workspace, 56 Gastro e 60 Rumo; 1.990 projeções passaram e nenhuma divergiu na leitura. O preflight permanece `NOT_VERIFIED` por estado operacional não inspecionado, working tree alterada e **53** diferenças runtime-owned não adjudicadas. O código do PCE/DSR integral e o fluxo de 22 etapas ainda não foram validados; não inferir aprovação do recibo. Core-source atual nesta captura: **1.19.30**; os números anteriores deste arquivo são históricos.

Continuação do Goal: o mesmo recibo marca arquivos de plugin alterados na working tree e percorre inversamente as dependências explícitas do catálogo para identificar dependentes transitivos. Na captura atual: Forge 9 alterados/1 dependente adicional; Workspace 11/0; Gastro 10/1; Rumo 18/2. Essa é uma análise **parcial do PCE**, limitada aos plugins e à fonte Git: `card_contexts` representa referências informativas e não foi transformado em vínculo obrigatório de execução. Não há ainda grafo tipado de dependências entre Cards, precedência semântica, versionamento seletivo nem DSR. O Architecture Registry mantém PSR e PCE como parciais e DSR como planejado; os 25 diagramas foram regenerados.

### GOAL - 001 — grafo determinístico de dependências de Cards (2026-12-17)

O pacote canônico `@orbit/cards-source` **1.1.0** contém `card-dependency-graph.ts`, projetado para Forge, Workspace, Gastro e Rumo. A função pura `analyzeCardDependencies` recebe um snapshot autorizado de Cards com ID e revisão, vínculos tipados (`mandatory`, `contextual`, `informative`, `execution`) e IDs alterados. Ela identifica referências inexistentes ou desatualizadas, duplicatas, autodependências e ciclos nos vínculos obrigatórios/de execução; percorre dependentes transitivos sem recursão; devolve impacto por Card e fonte causal, com sinais separados de revisão, atualização de contexto, revalidação de execução ou aviso informativo. Não grava dados, altera versões nem aciona agentes. Os limites de entrada são 100 mil Cards, 250 mil vínculos e 10 mil IDs alterados.

Esta é **somente a camada de análise** do PCE: não há tabela/endpoint para persistir vínculos de dependência, integração com CVM/DSR, autoridade contextual, precedência semântica ou decisão de versionamento seletivo. `card_contexts` existente permanece referência de contexto e não foi promovido a dependência mandatória. A migração Gastro `card_change_impacts` descreve impacto técnico da clínica, não um grafo genérico entre Cards. O Architecture Registry aponta a fonte canônica do PCE parcial; projeção e 25 vistas sincronizadas. Quatro testes isolados passaram, cobrindo os quatro tipos, ciclos, revisão capturada, vínculos inválidos e cadeia de 12 mil Cards. As APIs Forge, Workspace, Rumo e Gastro passaram no TypeScript após a projeção. O gate oficial e o snapshot de conhecimento são registrados no relatório de consolidação; não inferir operação funcional dos Cards a partir desses testes.

Correção de gate nesta etapa: `coreApprovalSnapshot` agora exclui diretórios transitórios `.next-*` (inclusive `.next-dev`) do hash de fontes. Um processo Web ativo atualizava `apps/web/.next-dev/dev/trace` durante o gate e disparava `core-input-changed` mesmo quando todas as verificações passavam. Os arquivos de fonte e configuração continuam no hash; o teste de scaffold reproduz a escrita do trace e confirma hash estável (9/9 testes). A validação oficial completa após esta correção está registrada em PROGRESS.

### GOAL - 001 — vínculos persistidos de Cards (atualização posterior em 2026-12-17)

O pacote canônico `@orbit/cards-source` avançou para **1.2.4** e o plugin Cards declara versão **1.1.0**. A migration aditiva `314_card_dependencies.sql` cria `card_dependency_sets` (revisão otimista independente) e `card_dependencies` (tipo e revisão capturada do Card referenciado), com FKs e índice reverso. O serviço `cards-dependencies.ts` é projetado nos quatro runtimes e registrado nas APIs Forge, Workspace, Rumo e Gastro. Contrato autenticado: `GET /cards/:id/dependencies` lista vínculos visíveis e revisão; `PATCH /cards/:id/dependencies` substitui o conjunto mediante `expectedCardRevision`, `expectedDependencyRevision` e `dependencies: [{cardId,kind}]`; `GET /cards/:id/dependencies/impact` calcula dependentes transitivos visíveis e anomalias relevantes. A edição exige `boards.write` no Card de origem, acesso aos Cards alvo, compara revisões, serializa edições de grafo por lock transacional, rejeita ciclos bloqueantes e evita escrita/auditoria se o conjunto não mudou. Vínculos antigos inacessíveis bloqueiam a edição para evitar remoção silenciosa. A análise percorre somente o subgrafo legível pelo ator, inclusive nos elos intermediários, e limita a 100 anomalias retornadas com contagem e sinalização de truncamento. Não há criação automática de versões de Cards nem alteração de `card_contexts`.

As quatro APIs passaram no TypeScript após a projeção. Testes locais do serviço 5/5 e do grafo 4/4 passaram. Em PostgreSQL DEV, a migration foi executada duas vezes em tabelas temporárias e revertida, validando idempotência e restrições; outro teste com o serviço real e tabelas temporárias validou escrita, no-op, revisão obsoleta e impacto antes do filtro de subgrafo. A migration 314 foi aplicada e verificada nos bancos **Forge e Workspace**; antes da aplicação era a única pendência de seus ledgers. Os bancos Rumo (5435) e Gastro (5436) não responderam e, portanto, neles a migration está somente projetada em arquivo, sem aplicação operacional comprovada. Nas APIs vivas Forge/Workspace a rota sem autenticação respondeu 401. O Architecture Registry contém agora **105 nós e 25 vistas**, incluindo `card_dependencies` parcial ligado ao PCE. Não houve login autenticado nem teste de UI; a conciliação PCE/CVM/DSR, autoridade contextual, precedência semântica e integração das 22 etapas permanecem parciais. Resultados finais do gate, do PSR e do snapshot estão em `PROGRESS.md`.


### Atualização posterior — histórico de vínculos Cards 1.2.5

O pacote canônico Cards 1.2.5 adiciona a migration 315 e GET /cards/:id/dependencies/history nos quatro hosts. Cada substituição efetiva de vínculos grava, na mesma transação, uma linha imutável com revisão do conjunto, revisão do Card de origem, ator, instante e snapshot JSON dos vínculos com revisões capturadas. Uma edição idêntica não cria versão. A consulta exige acesso ao Card de origem e omite destinos históricos inacessíveis ou apagados, apresentando apenas sua contagem. Esse histórico preserva decisões de dependência, mas ainda não vincula a execução de um Card à revisão do conjunto nem cria nova card_revision a cada edição; CVM continua parcial.

A topologia operacional foi confirmada pelos processos ativos: Forge/Workspace usam orbit_native_dev/orbit_native_prod e Gastro/Rumo usam orbit_gastro_oceanica/orbit_rumo, todos no PostgreSQL local da porta 5433. A indicação anterior das portas 5435/5436 era uma suposição incorreta, agora corrigida. As migrations 314 e 315 constam dos quatro ledgers e as três tabelas de dependência existem nos quatro bancos; 314 já estava aplicada nos dois bancos nativos, enquanto 314+315 foram aplicadas em Gastro/Rumo e 315 nos nativos nesta etapa. Nenhum registro clínico ou de negócio foi alterado. As quatro APIs responderam /health com 200 e a nova rota sem autenticação com 401. Testes focados, TypeScript das quatro APIs, projeção compartilhada, 25 diagramas e gate Forge → Core passaram. Não houve chamada autenticada de edição/leitura nem teste visual; PCE/DSR e jornada integral permanecem não validados.



### Atualização posterior — telemetria das revisões de Cards

O Forge normaliza agora um oitavo tipo de fonte persistida para OAM: card_dependency_history. A consulta expõe somente metadados de revisão (ID de Card, revisão, instante e estado recorded), sem conteúdo dos vínculos, ator ou credenciais. O filtro card_dependencies atravessa Workspace, gateway Forge e painel, e o nó do Architecture Registry foi ligado à vista de observabilidade. O evento não tem run_id nem project_id nessa fonte; nenhuma correlação de execução ou produto foi inferida. Uma inserção temporária no banco Forge, revertida na mesma transação, apareceu corretamente na consulta; isso prova o SQL e o mapeamento do coletor, mas não uma operação real de usuário.



### Atualização posterior — vínculo de dependências com execuções

Core source 1.19.33 oferece uma extensão opcional de snapshot na execução, sem importar Cards ou exigir o plugin. Cards source 1.2.7 fornece o contribuidor card_dependencies nos quatro hosts. No enfileiramento, a mesma transação captura a revisão do conjunto, quantidade e hash do conteúdo; o run registra apenas esse descritor em input.execution_snapshots, sem IDs dos Cards relacionados. Cards exige que a revisão aponte para o histórico imutável correspondente. Referências obrigatórias, contextuais ou de execução desatualizadas bloqueiam a captura. A verificação recusa alteração da revisão/hash antes da execução local e na autorização remota pelo Workspace; contribuidor ausente falha fechado. A ordem de locks foi alinhada para Card e depois advisory lock global, evitando inversão com o enfileiramento. Runs anteriores, sem descritor, continuam legíveis.

Essa associação é parcial para CVM/PCE: não cria sucessão de demandas, não versiona automaticamente Cards afetados, não incorpora semântica de autoridade e não comprova a trajetória de 22 passos. A captura e a verificação foram testadas contra o PostgreSQL Forge sem persistir novo run; não houve execução real do Codex com vínculos.

### Atualização posterior — edição de dependências na faceta Desenvolvimento

`@orbit/ui-source` 1.4.141 projeta o painel de vínculos em `card-facets.tsx` para os quatro produtos. Ele fica dentro da aba Desenvolvimento dos Cards comuns; não cria uma terceira faceta e não aparece nos registros gerenciados que já usam o fluxo próprio. O usuário escolhe um quadro legível, um Card e o tipo de relação; pode editar/remover o rascunho, salvar com as duas revisões otimistas, reconciliar referências desatualizadas, consultar impacto e histórico. A API continua responsável pela autorização, validação do grafo e ocultação de destinos históricos inacessíveis. Em conflito 409, o rascunho é preservado e a revisão atual é recarregada.

Evidência: TypeScript Web dos quatro produtos, `shared check`, 25 vistas do Architecture Registry e gate oficial Forge → Core passaram após alinhar `uiVersion` do manifesto candidato do scaffold. A interação autenticada, a apresentação visual e o desempenho da análise em grafos grandes não foram testados. O painel não altera regras clínicas do Gastro. PSR estático permanece `NOT_VERIFIED` e não representa disponibilidade operacional ou conclusão do PCE/DSR.

### Atualização posterior — sucessão imutável de demandas e observabilidade

**Implementado:** `@orbit/cards-source` 1.2.10 adiciona `cards-succession.ts` e a migration aditiva `316_card_successions.sql` aos quatro runtimes. Uma demanda pode apontar para uma única sucessora existente; a sucessora pode, por sua vez, ter sua própria sucessora. A API `GET /cards/:id/succession` lê predecessora e sucessora; `POST /cards/:id/succession/successor` vincula dois Cards com motivo, revisões capturadas e ator. A gravação exige permissão de escrita em ambos, revisões atuais, ausência de vínculos conflitantes e ausência de ciclo; é serializada em transação. O ledger rejeita `UPDATE` e `DELETE` no banco. IDs históricos não têm FK para `cards`, de modo que uma exclusão definitiva não apaga a relação; a API só revela o outro Card e o motivo enquanto o ator consegue lê-lo. A UI source 1.4.143 expõe o fluxo na faceta Desenvolvimento, com seleção por quadro, motivo e recuperação do rascunho em conflito. Não cria Card automaticamente nem altera regras clínicas.

**Observabilidade:** o Forge lê metadados de `card_successions` como nona fonte do OAM. Uma relação gera dois eventos de vista, `predecessor_replaced` e `successor_registered`, para que filtros por qualquer ponta do vínculo encontrem a ocorrência; a contagem de eventos não equivale à contagem de relações. O motivo, o ator e o outro ID não entram na consulta OAM. O Architecture Registry passou a 106 nós e mantém 25 vistas projetadas. Somente o banco Forge alimenta hoje essa fonte OAM; eventos dos bancos Rumo, Gastro e Workspace não são agregados por ela.

**Validado:** migration 316 e checksum presentes nos quatro bancos locais; gatilho de imutabilidade rejeitou alteração e exclusão em transação revertida. Testes focados 6/6, TypeScript API/Web nos quatro produtos, lint focal, rota não autenticada 401 nas quatro APIs, consulta OAM com evento temporário observada pelos dois Cards e revertida, `shared check`, 25 diagramas e gate oficial Forge → Core (438 aprovações/4 skips) passaram. Não houve teste autenticado de vinculação, inspeção visual nem execução real vinculada à sucessão. O CVM segue parcial: sucessão explícita existe, mas versionamento seletivo, decisões completas por versão e reconciliação PCE/DSR permanecem abertos.

### Atualização posterior — recibo de decisões por execução

O Core source **1.19.35** passou a capturar `input.execution_decision` na mesma transação que cria o run e persiste seu manifesto de contexto. O recibo contém revisão do Card, revisão/hash da faceta Desenvolvimento, agente **configurado** (ou ausência dele), executor, ação, hash da configuração, ID/hash do manifesto, hashes do contexto e prompt e referências versionadas/hash das fontes selecionadas. Ele não copia o texto da demanda, as regras ou o prompt. Sua integridade é calculada sobre os campos do recibo e revalidada antes da execução local e da autorização Workspace→Forge. Runs anteriores sem recibo permanecem legíveis como legado. A migration aditiva `317_execution_decision.sql` impede alteração ou remoção posterior do recibo, permitindo enriquecer outros campos de `input`.

**Limite de evidência:** o adaptador Codex não fixa nem relata ao Core o modelo efetivamente consumido; o recibo grava `model.id=null` e `unverified_by_codex_adapter`, sem atribuir um modelo por inferência. Para ações de plugin, o campo é `not_applicable`. O agente registrado representa configuração, não prova de qual agente interno do provedor executou o trabalho. O manifesto preserva referências e hashes; não prova sozinho o consumo pelo modelo. Não há ainda versionamento seletivo integral do CVM nem execução autenticada de ponta a ponta.

**Validação desta etapa:** três testes focados passaram; TypeScript das quatro APIs, `shared check`, `git diff --check` e 25 vistas passaram. Migração 317 e checksum idêntico aplicados nos quatro bancos locais; testes transacionais com rollback confirmaram recusa de alteração do recibo e permissão de enriquecimento. Gate oficial Forge → Core aprovado: 441 testes Core passaram, 4 ignorados, zero falhas; scaffold e lint/build Gastro passaram. Não houve login, alteração de regra clínica, reinício manual, commit ou PR.

Recibos de fonte posteriores: PSR `NOT_VERIFIED` (238 plugins, 2.026 projeções alinhadas, 53 diferenças runtime-owned, main/71ba64f, 876 entradas Git no instante); snapshot lexical com 3.944 fontes atuais, zero divergências e aprovação `not-reviewed`. As contagens anteriores acima são checkpoints históricos.

O Forge também projeta um evento OAM `orchestrator/decision_captured` no instante de criação de cada `card_runs` que contém recibo. Ele é uma segunda vista do mesmo run, não uma execução adicional, e não expõe fontes, prompt, modelo ou configuração. Uma consulta com run sintético em tabela temporária retornou `decision_captured` e `queued` sob filtros de Card/run; a transação foi revertida. TypeScript e lint focal Forge passaram. A fonte continua restrita ao banco Forge e o estado `recorded` não equivale à verificação do consumo pelo modelo.

### Atualização posterior — modelo selecionado e execução pela faceta Desenvolvimento

Core source **1.19.38** e UI source **1.4.145**. A UI dos Cards comuns consulta `/ai/models`, oferece os modelos disponíveis pela API e envia a escolha ao criar o run. A criação passou a incluir `expected_development_facet_revision`, obrigatória na API, obtida da faceta Desenvolvimento atual. O servidor valida o identificador, associa a escolha à chave idempotente e persiste `input.selected_model` junto ao recibo `execution_decision`. O adaptador Codex transmite a escolha por `codex exec --model`; o dispatcher remoto Workspace→Forge também a transporta e valida no digest. Replays da mesma chave com outro modelo são recusados. O recibo distingue `selected_for_codex_cli` de `unverified_by_codex_adapter`, e o detalhe do run mostra a seleção. A seleção não prova qual modelo foi consumido internamente pelo provedor. Sem catálogo, o CLI usa seu padrão, sem ID inventado.

O OAM Forge inclui o modelo selecionado nos eventos de run `decision_captured`, `queued` e logs, permitindo filtro por modelo quando há seleção explícita. Consulta SQL com run sintético e rollback confirmou dois eventos para o modelo escolhido e zero para outro modelo. Isso não representa tráfego real nem agregação dos bancos dos demais produtos. Validação: TypeScript API/Web dos quatro produtos; gate oficial com 443 testes Core aprovados, 4 ignorados, 0 falhas; scaffold 9/9, lint/build Gastro, `shared check`, `git diff --check` e 25 diagramas aprovados. Não houve run autenticado nem comprovação de consumo do modelo.

Recibos desta atualização: PSR `NOT_VERIFIED`, 238 plugins, 2.026 projeções sem drift, 53 diferenças runtime-owned, main/71ba64f e 911 entradas Git no momento da captura. Snapshot lexical renovado com 3.944 fontes atuais, nenhuma alterada/indisponível, aprovação `not-reviewed`.

### Atualização posterior — observabilidade de execuções remotas e permissões Cards

O OAM no Forge consulta também `workspace_codex_runs` e `workspace_codex_run_logs`, já persistidos pelo despacho Workspace→Forge. Os eventos recebem `product=workspace`, ID do Card/run/projeto de origem, revisão, fase, estado e duração conhecida. Modelo solicitado e agente configurado vêm do snapshot assinado do despacho; o Core source **1.19.39** adiciona `agent` opcional a esse contrato, sujeito ao digest e à validação de identificador. O evento não revela prompt, mensagem de log ou resultado. A UI do Workspace oferece filtro por produto Forge/Workspace e identifica a origem na trajetória e no nó do mapa. O Architecture Registry ganhou o nó das execuções remotas, com 25 vistas regeneradas. Somente os runs **remotos** do Workspace presentes no banco Forge são abrangidos; runs locais do banco Workspace e eventos de Rumo/Gastro ainda não são ingeridos.

Uma consulta com a credencial da API Forge revelou `permission denied` em `card_dependency_history`; `card_successions` também estava sem leitura. Isso fazia o UNION do OAM inteiro responder `unavailable`, inclusive para fontes válidas. A auditoria mostrou que Forge/Workspace tinham acesso às tabelas da migration 314, enquanto Gastro/Rumo não tinham acesso às quatro tabelas Cards 314–316. O script `tools/orbit/dev-db-cutover/goal001-cards-runtime-acl.sql` foi aplicado aos quatro bancos locais. Ele concede operações usadas pelos serviços: leitura/inserção/atualização do conjunto, leitura/inserção/exclusão dos links, leitura/inserção do histórico e da sucessão. As duas tabelas de histórico não receberam UPDATE/DELETE para os papéis de aplicação. As tabelas 314 já possuíam permissões mais amplas em Forge/Workspace; o reparo não as revogou. O script deve acompanhar novas instalações executadas por papel administrador, pois a migration aplicada isoladamente não concilia ACL quando seu executor difere do papel da API.

Depois do reparo, consulta OAM com execução remota sintética em tabelas temporárias retornou `available`, duas fases Workspace sob filtros combinados de produto/modelo/agente e zero eventos para o filtro Forge; transação revertida. Consulta viva somente de agregados das últimas 24 h retornou `available` para ambos os produtos e zero eventos na amostra. Isso prova a consulta e as permissões, não tráfego de usuário. Quatro verificações de ACL passaram com 14 afirmações cada; TypeScript dos quatro backends e Web Workspace, lint focal, `shared check`, 25 fluxos, `git diff --check` e gate oficial Core (443 aprovações/4 skips/0 falhas) passaram. Não houve reinício, execução autenticada, commit ou PR.

Recibos renovados após a alteração: PSR `NOT_VERIFIED`, main/71ba64f, 238 plugins, 2.026 projeções sem drift, 53 diferenças runtime-owned e 912 entradas Git na captura. Snapshot lexical: 3.945 fontes atuais, zero alteradas/indisponíveis, aprovação `not-reviewed`. Esses recibos não atestam saúde ou fluxos autenticados.

### Atualização posterior — fonte nativa Workspace no OAM

O Forge mantém a consulta às execuções Workspace que ele próprio despacha e acrescenta uma leitura **somente de metadados** do banco Workspace pelo gateway privado assinado. `workspace-native-observability.ts` lê `card_runs`, `card_run_logs` e `card_ai_runs`, com filtros de Card, run, componente, agente, modelo e janela de 1/24/168/720 horas, limitando a amostra a 100 eventos. Runs com marcador `metadata.forge_remote` são excluídos da fonte nativa para evitar contagem dupla com `workspace_codex_runs` do Forge. Nenhum prompt, conteúdo de log ou credencial compõe a resposta. A operação remota exige assinatura, nonce e `monitoring.read` para a conta ativa indicada pelo Forge; identidade ausente/desativada é recusada. O Core source **1.19.40** oferece somente o cliente genérico do gateway e preserva respostas 401; a política de OAM permanece nos produtos.

O Forge mescla as fontes por horário, reaplica o limite de 100, calcula contagem da amostra e expõe `sourceStatus` por fonte. Quando uma fonte falha, `partial` explicita a lacuna em vez de aparentar cobertura integral; a UI Workspace mostra esse estado e separa o nó das execuções nativas do nó dos despachos remotos. O mapa estrutural e o JSON público foram regenerados nas 25 vistas. A amostra viva de 24 horas retornou `available` e zero eventos para os filtros Forge e Workspace; isso valida a comunicação, não uma execução real de usuário.

Evidências: consulta PostgreSQL em tabelas temporárias com rollback retornou run e log nativos e excluiu run remoto; gateway assinado aceitou leitura autorizada e rejeitou identidade inexistente com 401; cadeia Workspace→Forge→Workspace retornou ambas as fontes disponíveis; teste de fusão 2/2, TypeScript Forge/Workspace/Gastro/Rumo API e Workspace Web, lint focal, `shared check`, projeção 25/25 e `git diff --check` aprovados. Permanecem fora desta coleta os bancos Rumo/Gastro, correlação de todas as fontes nas 22 etapas e validação visual/autenticada por usuário. As afirmações históricas acima descrevem o checkpoint anterior e são substituídas por este estado para a fonte nativa Workspace.

Gate Forge → Core após Core 1.19.40: scaffold 9/9, testes Core 443 aprovados/4 ignorados/0 falhas, reconciliação e projeções Forge, contrato host e lint/build Gastro aprovados. A primeira tentativa foi bloqueada pelo manifesto candidato ainda em 1.19.39; após atualização a 1.19.40, o gate passou. Recibos finais: PSR `NOT_VERIFIED`, 238 plugins, main/71ba64f, 919 alterações Git no instante da captura; inventário lexical 3.945 fontes atuais, 0 alteradas/indisponíveis, aprovação `not-reviewed`. O estado `NOT_VERIFIED` não é contraditório com o gate: o PSR não atesta comportamento funcional integral.

Correção adicional: um run Workspace com `forge_remote.state=dispatch_failed` não tem cópia operacional no Forge. A fonte nativa preserva run e logs desse estado; apenas os despachos sem falha são excluídos para evitar duplicidade. Consulta em tabelas temporárias com rollback retornou quatro eventos esperados (run/log nativos e run/log da falha) e nenhum do despacho espelhado. TypeScript e lint do adaptador passaram. Recibo lexical final: 3.947 fontes atuais, zero alteradas/indisponíveis, aprovação `not-reviewed`; PSR recapturado `NOT_VERIFIED` com 919 entradas Git.

Fronteira restante: Rumo e Gastro possuem o código compartilhado do protocolo de gateway, porém seus `main.ts` não montam um endpoint de leitura OAM, e o Forge não dispõe de origem/segredo de serviço específico para consultá-los. Por isso a amostra `product=workspace` cobre apenas Workspace e seus despachos no Forge; não se deve inferir telemetria dos demais bancos. Integrá-los exige contrato assinado e configuração operacional própria por produto, mantendo os bancos separados.

### Atualização posterior — fontes OAM de Rumo e Gastro

O pacote opcional `@orbit/observability-source` 1.0.0 projeta o contrato e o adaptador SQL somente leitura para Rumo e Gastro. Os dois produtos agora montam `/internal/forge/observability` com HMAC, público e caminho próprios, nonce persistido na migration Core **318**, conta local ativa e `monitoring.read`. O Forge consulta cada produto por origem e segredo independentes e mescla metadados de `card_runs`, `card_run_logs` e `card_ai_runs` aos eventos Forge/Workspace. Cada evento carrega a origem; filtros de produto, Card, run, componente, agente, modelo e janela são aplicados antes da amostra de 100. O Forge elimina IDs repetidos e devolve `sourceStatus` por fonte, inclusive quando uma leitura falha. O Core **1.19.42** contém somente transporte assinado configurável e a tabela genérica de nonce; a coleta especializada permanece opcional, fora do host Core. O Workspace aceita os filtros Rumo/Gastro, apresenta fontes indisponíveis e tem nós próprios para as duas fontes nas 25 vistas do Architecture Registry. Não se transportam prompt, corpo de log, credenciais ou dados clínicos.

O contrato foi validado por três testes do gateway (HMAC, replay, separação de caminho/público) e quatro testes da fusão, sem vazamento de campo desconhecido. TypeScript das APIs Forge, Rumo, Gastro, Workspace e Web Workspace e lint focal passaram. A migration 318 foi aplicada com checksum e privilégio verificados nos quatro bancos isolados. Consulta read-only sob os papéis reais de Rumo/Gastro retornou amostra vazia em 24 h; consultas sintéticas em tabelas temporárias com rollback retornaram três eventos por produto e confirmaram filtro de modelo. Gate Forge → Core após 1.19.42 passou: scaffold 9/9, Core 443 aprovados/4 ignorados/0 falhas, reconciliação/projeção Forge, contrato host e lint/build Gastro. `shared check` e 25 diagramas estão alinhados.

**Limite operacional observado:** as três configurações `.env` receberam origens locais e segredos distintos com permissões `600`, mas os processos de Rumo/Gastro já ativos ainda não carregaram essas variáveis; a tentativa assinada retornou 403. O código e a consulta SQL foram validados, porém o fluxo de serviço vivo Forge→Rumo/Gastro **não** está validado. As instruções de produto impedem reinício automático sem pedido explícito de ciclo de vida. Nenhum serviço foi reiniciado nesta etapa. A seção anterior descreve o checkpoint antes dessa implementação.

Recibos desta etapa: PSR `NOT_VERIFIED`, main/71ba64f, 946 alterações Git na captura e 238 plugins; índice/snapshot lexical 3.957 fontes atuais, zero alteradas/indisponíveis, autoridade `source-evidence-only`, aprovação `not-reviewed`. O parser do contrato aceitou pedido válido e recusou quatro formas inválidas em teste focal. Estes recibos comprovam integridade de fontes, não a resposta viva 403.

### Atualização posterior — séries e indicadores persistidos do OAM

A consulta de cada origem agora materializa os metadados filtrados uma vez por requisição e devolve dois resultados distintos: até 100 eventos recentes para investigação e métricas agregadas de todos os **eventos instrumentados** na janela. O agrupamento é por produto/componente e hora (1/24 h) ou dia (168/720 h), com volume, estados `failed/error/denied/rejected`, durações conhecidas e média. A consulta é somente leitura nos bancos isolados. O adaptador opcional `@orbit/observability-source` está na versão 1.0.2; Forge normaliza e valida os agregados assinados; Workspace mostra tabela e série, informando fontes sem métricas. `countsAre: sample` continua a qualificar a contagem da lista recente.

O total corresponde a **eventos** (incluindo logs), não a execuções ou operações únicas. Médias excluem duração desconhecida ou negativa e agregam médias de buckets já arredondadas. Ainda não há indicadores para todo componente do GOAL, tráfego por aresta, recursos, tokens, custos, ferramentas e contexto quando as fontes atuais não os registram. Código, TypeScript, lint, testes focais e SQL local foram verificados; nenhum novo binário foi carregado nos serviços ativos. O 403 do fluxo Forge→Rumo/Gastro continua sendo a última evidência operacional dessa ligação. Não declarar a visão federada viva como validada.

### Verificação operacional posterior — quatro origens disponíveis

O limite operacional do checkpoint anterior foi resolvido. As unidades systemd Rumo/Gastro usam os arquivos `.env` da raiz de cada produto, mas seus watchers haviam iniciado antes da inclusão das variáveis de observabilidade e propagavam ambiente antigo aos filhos. Com zero execuções de cartão ativas nas quatro bases, as duas unidades foram reiniciadas. O gateway assinado Forge→Rumo/Gastro respondeu 200; a cadeia Workspace→Forge→quatro fontes retornou estados `available` para eventos e métricas. O endpoint autenticado do Workspace respondeu 200 em 24 h e 720 h; na janela de 720 h mostrou 12 eventos Workspace tanto na amostra quanto no agregado. Rumo/Gastro responderam sem eventos observados nessa janela. O 403 anterior é histórico; renderização visual e jornada integral do GOAL permanecem sem prova.

### P12 — consulta atual de gateways/Cloudflared

Em 2026-12-24, foram acrescentados probes signed `gateway_health` com `monitoring.read` no Forge e Workspace. O probe CLI retornou 200 em ambos os gateways e gera recibos por origem. A coleta OAM Forge→Workspace também recebeu IntegrationObserver. Agregados de 24 h incluem tentativas de desenvolvimento anteriores; os resultados finais de health são 200. Forge informa Cloudflare Tunnel desativado e sem processo; readiness não é inferida. Sem conexões persistentes observadas. Suíte focal 40/0/1 e typechecks dos dois runtimes passaram. Ver `GOAL_003_MODULAR_V4/P12_EVIDENCE.json`.

### Verificação reproduzível do OAM

O comando `node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 720` em `tools/orbit/observability.mjs` envia pedido assinado ao Forge, que autoriza o ator e consulta as quatro fontes. Aceita `--actor-email <email>` em vez do e-mail de bootstrap. Retorna somente estados, quantidade de eventos recentes, buckets e total de eventos na janela; não retorna corpos dos eventos, credenciais ou prompt. A fonte de configuração é o `.env` privado da API Workspace. `tools/orbit/observability.test.mjs` valida assinatura, origem e higienização do resumo (2/2). A execução viva passou com 4/4 fontes e 12 eventos na janela de 720 h. Uma resposta bem-sucedida comprova contrato e disponibilidade naquele instante, não a renderização visual.

### Conciliação de watchers por produto

`apps/api/dev-watch.mjs` é gerido pelo runtime no reconciliador. O Forge verifica também `workspace_codex_runs` antes de trocar o processo; Rumo/Gastro não possuem essa tabela. Portanto, igualdade com a baseline gerada não torna a versão Forge aplicável automaticamente aos produtos. `tools/orbit/reconcile.mjs` exclui esse caminho de `safeUpdates` e rejeita allowlist explícita inelegível. Auditoria Rumo←Forge: zero caminhos seguros e 23 divergências intencionais com drift. Essa regra resolve a classificação perigosa; a conciliação restante ainda está pendente.

O verificador do OAM normaliza estados de origem antes de imprimir o resumo; qualquer estado desconhecido aparece como `missing`. A consulta viva após a mudança manteve quatro fontes disponíveis e 12 eventos agregados em 720 h.

### OAM para operações OLX do Rumo

`products/rumo/app/apps/api/src/rumo-marketplace-observability.ts` compõe o adaptador genérico de execuções com a leitura de transições do ledger OLX. O componente `marketplace` representa eventos `rumo_sale_operation_events`, com tipo `olx_<kind>`, estado, instante, ID da operação e vínculo opcional a Card/projeto efetivo. Cada transição conta como evento; não há inferência de operação única nem exposição de dados do anúncio. Forge normaliza esses metadados, Workspace aceita o filtro e o mapa liga o componente ao nó `olx`. Contrato opcional 1.0.3 sincronizado; consulta assinada e rota autenticada responderam 200 com fonte disponível, mas sem eventos OLX reais na janela. SQL temporário revertido comprovou 2 eventos, 1 falha e correlação. A implementação não comprova fluxo OLX externo ou interface visual.

### Ledger de estados do chat OLX

`319_rumo_olx_message_telemetry.sql` adiciona `rumo_olx_message_events` com apenas `message_id`, `direction`, `state`, `created_at` e ID técnico. Gatilhos no INSERT e em UPDATE real de status persistem a transição na mesma transação da mensagem. O ledger é removido com a mensagem por FK em cascade. A consulta `rumo-marketplace-observability.ts` une esse ledger ao das operações sem ler `body` ou credenciais; fase `olx_chat_incoming/outgoing`, componente `marketplace`, `run_id=null` e vínculo opcional ao Card/projeto. A migration 319 está aplicada no banco Rumo, sem outras pendentes. Testes revertidos provaram transições e agregação; a consulta viva HTTP 200 estava vazia na janela. Estado mutável de sessão não é tratado como histórico.

### DSR declarativo parcial

`tools/orbit/desired-state.mjs` implementa comparação somente leitura entre uma especificação desejada JSON (`dsr inspect --spec <caminho relativo>`) e o PSR de fontes. A especificação identifica autoridade declarada e origem; versões dos pacotes, portas, versões/dependências/capacidades de plugins e projeções são confrontadas com evidências. Discrepâncias e ações são recibos de revisão, sem autorização de escrita. Revisões de plugins seguem as dependências declaradas, com ciclos sinalizados sem ordem inventada. Sem `--spec`, a intenção e o PSR derivam ambos de `orbit.workspace.json`: o estado `DECLARATION_SELF_CHECK` indica apenas coerência interna, não satisfação de um objetivo independente. O CLI real retornou zero discrepâncias, `psrStatus:NOT_VERIFIED` e `liveState:NOT_VERIFIED` em main/71ba64f; cinco testes focais passaram. Architecture Registry marca DSR como parcial em 25 vistas. Permanecem ausentes a leitura de demandas de Cards, o confronto com funcionalidades/estado vivo e o ciclo de conciliação. As menções anteriores a DSR “planejado” neste documento são checkpoints históricos.

### OAM de dependências e sucessões nos quatro produtos

O Forge já consultava `card_dependency_history` e `card_successions`. `workspace-native-observability.ts` e o pacote opcional `@orbit/observability-source` 1.0.4 estendem a mesma leitura a Workspace, Rumo e Gastro. Os eventos têm componente `card_dependencies` ou `card_succession`; uma sucessão produz fases `predecessor_replaced` e `successor_registered`, vinculadas ao respectivo Card. Apenas metadados entram no gateway; `reason`, conteúdo e autor não entram. Em tabelas temporárias revertidas, cada banco retornou 3 eventos, 2 grupos de métrica e seleção correta por Card sucessor. O gateway ativo manteve as quatro fontes disponíveis, mas os 12 eventos reais da janela eram de outras classes. Assim, há prova de consulta e contrato, sem prova de evento real de sucessão interproduto.

### PSR observado e DSR com exigência externa

`preflight --state --observe --actor-bootstrap` adiciona evidência OAM autenticada e temporária ao PSR; os campos de saúde de serviço, plugin e banco continuam não inspecionados. O DSR aceita `--observe` e requisitos opcionais `telemetry.sourceAvailable`/`metricsAvailable`, e diferencia não observado de indisponível. A especificação `GOAL_001_OBSERVABILITY_DESIRED_STATE.json` foi derivada do Goal do usuário, não da configuração runtime. O recibo `GOAL_001_OBSERVABILITY_RECONCILIATION.json` mostra `DESIRED_CHECKS_ALIGNED` para disponibilidade das quatro fontes e métricas, zero discrepâncias, `psrStatus:NOT_VERIFIED`, `liveState:OAM_PARTIALLY_OBSERVED` e `promotionReady:false`. A observação não prova saúde integral nem satisfação de outras exigências do Goal. O `authority:approved` do JSON é declaração de origem, não atestado automático de aprovação.

### Configuração persistida e estado efetivo dos plugins

`tools/orbit/plugin-state.mjs` acrescenta ao PSR uma consulta opt-in (`preflight --state --plugin-config`) das tabelas `plugin_settings` e `plugin_installations`. A transação é `READ ONLY` e o recibo usa autoridade `database-overrides-only`: valores guardados não comprovam o `PluginRegistry` em memória, inicialização, rotas ou providers. O CLI identifica IDs sem definição nos contratos estáticos. Forge e Workspace seguem links de `.env` somente quando apontam para o diretório de configuração Órbita do usuário ou o próprio produto; Rumo e Gastro usam seus arquivos de produto. A saída não contém URL ou credencial.

No probe de 2026-12-18 00:08 UTC, os quatro bancos responderam e todos continham `collections` em `plugin_settings`, com `enabled=false`, enquanto o catálogo atual não contém esse plugin. O bootstrap ignora IDs desconhecidos; por isso a linha é evidência de configuração legada, não de recurso ativo. A preservação dos dados impede limpeza automática dessa linha. `GOAL_001_PROJECT_STATE_PLUGIN_CONFIG.json` é o recibo; `livePluginState` segue `not-inspected` e o PSR geral `NOT_VERIFIED`. A inspeção autenticada do catálogo vivo continua necessária.

### Catálogo vivo autenticado e conciliação de overrides

`tools/orbit/plugin-state.mjs` também implementa `preflight --state --live-plugins`: autentica com as credenciais ROOT já configuradas localmente, descarta a resposta completa e emite apenas metadados de `/plugins`. A opção separa `livePluginState` do override persistido e compara `configuredEnabled` apenas para IDs visíveis nas duas fontes. O recibo `GOAL_001_PROJECT_STATE_LIVE_PLUGINS.json` registra 4/4 APIs disponíveis, 25/25 overrides visíveis coincidentes, zero diferenças de versão e OAM 4/4. Forge tem 61 plugins visíveis (43 ativos), Workspace 35 (35), Gastro 31 (31) e Rumo 37 (37).

O ID `filesystem` em todos os catálogos vivos não é uma definição desconhecida: `packages/orbit-core/src/execution/execution.service.ts` o registra a partir de `registries.ts` dentro do serviço de execução, fora do scanner de `main.ts`/plugins. Em contraste, `collections` está somente no banco, desativado e sem definição. Ausência de `alexa-orbit`, `meta-whatsapp-assistant`, `ai` ou `vault` no endpoint visível não prova desinstalação; o próprio endpoint filtra plugins ocultos. Comparações usam instantes diferentes e não cobrem instalação de plugins ocultos ou funcionamento de providers. Por isso `NOT_VERIFIED` permanece correto para o PSR integral.

### DSR com condição de habilitação observada

`tools/orbit/desired-state.mjs` admite `plugins[].enabled` booleano e `dsr inspect --live-plugins`. A condição usa `observed.livePluginState` do PSR, sem inferir a habilitação a partir de arquivos ou overrides. Se não há catálogo autenticado, emite `plugin-live-not-observed`; se o ID não está na rota visível, `plugin-not-visible`; se o estado difere, `plugin-enabled` com evidência do catálogo e ação de revisão sem execução. A proposta `GOAL_001_PLUGIN_STATE_PROPOSAL.json` usa Cards habilitado nos quatro produtos, com autoridade `proposal`. A leitura real encontrou zero discrepâncias, mas o resultado `GOAL_001_PLUGIN_STATE_RECONCILIATION.json` conserva `psrStatus:NOT_VERIFIED` e `promotionReady:false`. Não é atestado do ciclo DSR completo.

### Snapshot de dependências transitivas e causalidade do PCE

`packages/orbit-cards/src/cards-dependencies.ts` define o snapshot schema 2 de execução. O serviço mantém o hash direto e acrescenta `transitiveCount`/`transitiveHash` das arestas alcançáveis por vínculos não informativos. Inclui revisão capturada e revisão atual de cada destino. A CTE usa `UNION` para limitar repetição de nós, inclusive quando vínculos contextuais têm ciclos. Em caso de referência obsoleta, `captureForExecution` e `verifyExecutionSnapshot` recusam a execução. Quando a relação indireta já foi atualizada, um snapshot schema 2 anterior ainda diverge pelo hash da cadeia. Schema 1 conserva compatibilidade e valida a obsolescência atual, com cobertura histórica limitada às relações diretas. O executor do Core consome o contribuidor nos pontos de validação existentes. O hash não registra conteúdo, autor ou IDs brutos no run.

`card-dependency-graph.ts` mantém propagação de impacto por tipo e fornece `causes` com `sourceCardId`, `previousCardId`, `kind` e `distance`, uma trajetória curta determinística por origem. O painel `card-facets.tsx` mostra causa direta/indireta e predecessor, usando o mesmo escopo de leitura do grafo. A implementação canônica Cards 1.2.12 e UI 1.4.146 está nas quatro projeções. SQL real com tabelas temporárias e rollback confirmou a cadeia, ciclo, exclusão do ramo informativo e rejeição de revisão indireta obsoleta em todos os bancos. Os bancos reais tinham zero vínculos; não há validação da trajetória completa em run ou interface renderizada.

### Reconciliação de conhecimento de engenharia com histórico

`tools/orbit/knowledge.mjs` e `tools/orbit/knowledge-reconciliation.mjs` oferecem `knowledge reconcile --milestone <id> --key <id> --baseline <snapshot.json> --source <arquivo> [--contract <arquivo>] [--context-source <arquivo>] [--write]`. A entrega revisada fornece afirmações `--change`; o verificador confere a revisão atual, evidências dos requisitos, checks recentes e cobertura de cada referência. O registro conserva comparações de SHA-256 contra a baseline, hashes dos critérios/revisão, fingerprints e evidências dos checks, HEAD observado e indicação de alterações locais. A publicação é idempotente e encadeia revisões sem sobrescrever registros anteriores. A origem da afirmação é uma revisão de entrega, com autoridade `delivery-review-receipt`.

A pasta `Data Doc/Knowledge Records/<runtime>/<key>/` guarda JSON versionável. `knowledge records --history` lista versões e vigência; `knowledge query` e `knowledge context` acrescentam a última revisão vigente ao corpus lexical, verificando hashes das fontes e contexto. Revisões históricas ficam fora do índice comum. A consulta respeita o runtime e fontes compartilhadas. A suíte 16/16 inclui histórico, rejeição de adulteração, escopo de produto e invalidação após mudanças. O registro compartilhado real `knowledge-reconciliation` revisão 1 foi publicado pela entrega `goal001-knowledge-reconciliation`, com dois checks verificados, cinco fontes, um contexto e baseline anterior preservada. A leitura DEV recuperou o registro em 158 tokens estimados. O KR permanece parcial: registros de engenharia são operacionais no CLI; faltam ingestão direta na execução dos serviços, vínculo extensivo com Cards/versões e interpretação semântica de demandas e decisões.

### Recuperação de registros KR pelo Context Engine

O Core compartilha com o CLI o contrato puro de integridade `knowledge-record-contract.js`, que recebe a função SHA-256 do consumidor. O adaptador `knowledge-record-host.ts` resolve `knowledge_retrieval.records` como chaves `shared/<key>` ou `<runtime local>/<key>` no diretório de registros da raiz autorizada do projeto. Ele confere o encadeamento de revisões, a identidade do registro e os hashes das referências, rejeita links simbólicos e permite a leitura das afirmações revisadas quando `filesystem.read` e a política de recuperação do host estão ativas. A leitura de referência por hash aceita até 1 MB, enquanto o registro usado como documento de contexto respeita 64 KB. O candidato `knowledge_record` guarda autoridade, digest, chave e revisão na proveniência; seu texto preserva linhas das afirmações. `ProjectRegistry.observeSelection` confirma a revisão vigente também nas leituras reautorizadas. `prepareKnowledgeCandidates` omite registros obsoletos de novos contextos; um contexto capturado perde compatibilidade quando a revisão é substituída ou suas referências mudam. O `knowledge-bridge.ts` usa o mesmo catálogo para a busca dinâmica.

Core 1.19.45 foi projetado nas quatro APIs. O monorepo declara a chave compartilhada `knowledge-reconciliation`. A revisão 2 é o registro vigente, precedido pela revisão 1 histórica. A sondagem real de leitura Workspace com o projeto monorepo autorizado e flags temporárias selecionou a revisão 2, compilou contexto `ready`, validou manifesto e efetuou busca dinâmica com o mesmo corpus. A consulta foi sintética e nenhuma execução ou Card foi persistido. Nos processos ativos as flags de Context Compiler, recuperação lexical e Bridge continuam sem valor explícito. A integração está disponível para habilitação controlada; permanece necessária a validação da jornada real do GOAL em serviço.


## GOAL - 001 — execução determinística entre Workspace e Forge (2026-12-17 22:59 -0300)

O contrato remoto do Core 1.19.48 admite Codex legado e executor `plugin` com action `execute` para `filesystem.read`. O digest cobre os parâmetros e o executor, a autorização revalida faceta, contexto, projeto e identidade, e o Forge compara o conteúdo retornado com uma leitura direta. O modelo é inaplicável à operação. Skills implícitas de implementação são omitidas na composição determinística. A associação entre runtimes usa contas ativas com endereço verificado no transporte assinado e mantém os IDs de origem no ledger remoto.

O cartão real `65b30c70-c729-4e9e-b949-56c9a45236d1`, run `d1ac24be-c496-44ec-ab54-c5ad3062ac6f`, possui manifesto `edb31e0d-38d7-4a91-bb87-429cd74d2a55` compatível, facetas revisadas e snapshot PCE schema 2. A saída de leitura e o SHA-256 foram conferidos, e o OAM exibe eventos correlacionados de orquestração, compilação, recuperação lexical, seleção de registro, execução determinística e validação independente. O catálogo e os filtros usam contrato OAM 1.0.5 nos quatro produtos. O recibo `Data Doc/GOAL_001_CARD_EXECUTION_EVIDENCE.json` contém as evidências e seus limites.

A conciliação pós-execução publicou `Data Doc/Knowledge Records/prod/workspace-deterministic-execution/ccbfc0316bf4ebf1e0894e53f362289219dd37b2698ab38b695c4aeecb77e3a8.json`, revisão 1 corrente no runtime Workspace, recuperada por consulta lexical do OKE. A entrega funcional foi revisada e vinculada a fontes, baseline, Git e checks. O estado de promoção global continua pendente.


## GOAL - 001 — execução Codex com Context Bridge MCP (2026-12-17 23:33 -0300)

O contrato Core 1.19.53 liga entrega compilada, política de checks, ator de origem, projeto e faceta ao despacho remoto. O Forge aplica o orçamento do compilador à entrada do adaptador Codex e a origem verifica o recibo de envelope e registra a entrega. A ação de implementação executa as verificações independentes do projeto de destino quando coincidem com as capturadas na origem. O cliente MCP stdio é vinculado ao subprocesso descendente supervisionado e somente os métodos read-only autorizados são expostos. O Workspace mantém a sessão de Bridge por run e lease owner, revalida as fontes selecionadas e o corpus lexical e encerra a autoridade ao término da execução. A política do MCP de engenharia usa `ORBIT_CARD_CONTEXT_BRIDGE_*`, independente da política global de sessões de prompt.

O cartão `e6a2e155-29a9-4016-a2dc-15df16c497c4` executou a demanda do Forge Reconciler com Luna. Run `5cb185b3-4e17-4648-bd9b-ae4f77651ba6`, manifesto `98f3a3a6-20ce-4033-ae38-56219f3a8663`, consultas `context.describe` e `knowledge.search` autorizadas e respostas emitidas, uma recuperação lexical dinâmica, alteração de um único arquivo do Forge API, diff selado e validação TypeScript. A consulta assinada após fechamento foi recusada com HTTP 403. A regressão SQL em PostgreSQL foi aprovada e incluída nos checks do projeto. O OAM exibe 51 eventos correlacionados, quatro fontes e filtros disponíveis. A regressão determinística `a28d6427-8ffe-484f-9a10-f7c3a942bcf6` mantém execução sem modelo e recuperação lexical. O recibo `Data Doc/GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json` e os registros `Data Doc/Knowledge Records/dev/forge-codex-mcp-execution/1fbe53530ce149b9d657d3e4f0525153bbf8672830d35190c9816731bc526861.json` e `Data Doc/Knowledge Records/prod/workspace-deterministic-execution/80d7e832a1de530147bc826d5e735d0c1684fdc633d443acff187c7fa11452c3.json` consolidam as evidências atuais. O estado de promoção e integração Git segue pendente.


## GOAL - 001 — controle de integração baseado em evidências (2026-12-17 23:47 -0300)

O controle `integration inspect` avalia um candidato Git delimitado por arquivos. Seu fingerprint vincula HEAD, hashes e modos dos arquivos, estado do índice, revisão funcional e recibos revalidados de comandos determinados pela análise de impacto. Conflitos de projeção, contrato, propriedade de código e evidência insuficiente geram bloqueio. O workflow registra a decisão após revisão de implementação. Uma promoção também exige especificação desejada aprovada com cobertura de runtimes e pacotes, além de observações de telemetria e catálogo efetivo.

A observação de `forge/app/apps/api/src/architecture-observability.ts` confirmou os três checks de impacto, porém manteve a decisão bloqueada por duas diferenças entre runtimes. A ligação obrigatória aos fluxos Git/Delivery e à fonte operacional OAM continua pendente. O recibo detalhado está em `GOAL_001_INTEGRATION_GATE_EVIDENCE.json`.


## GOAL - 001 — Integration Gate no Git, Delivery e OAM (2026-12-18 00:12 -0300)

O Integration Gate do monorepo é aplicado pelo adaptador Core `git/integration-gate.ts` a partir da raiz de engenharia real do host. O comando `integration authorize-index` revalida a entrega revisada e as evidências do plano de impacto, compara os blobs do índice com os bytes verificados e vincula a decisão à árvore preparada e ao pai do commit. Mudanças relevantes fora da árvore candidata bloqueiam a integração. O coordenador físico existente protege a operação; o SHA só recebe certificação persistida quando a árvore e pai do commit coincidem com o comprovante. Push/pull/merge fast-forward consultam as certificações das revisões a integrar. Promoção/tag/deploy exigem comprovante específico de promoção. O `delivery_audit` guarda as decisões e certificações; o monitor federado exibe metadados e contagens sem publicar o conteúdo dos recibos.

Verificação real: no Forge foi cadastrado o repositório monorepo no projeto de engenharia existente, a chamada sem candidato foi bloqueada e `forge_integration:1` apareceu no OAM Workspace. O teste isolado demonstra o caminho positivo até um repositório bare local e a recusa de uma revisão não certificada. O fluxo CLI read-only `goal001-gate-workflow-observation` foi concluído sem alteração de fontes. A promoção global permanece não verificada, com 53 diferenças runtime-owned e escopos sujos preservados. O adaptador abrange o repositório de engenharia local; os fluxos de worktree isolada, SSH, repositórios externos, transferência de certificações entre bancos e revisão de merge divergente exigem evolução própria. Evidência: `GOAL_001_RUNTIME_INTEGRATION_GATE_EVIDENCE.json`.

Conciliação do conhecimento: `Knowledge Records/dev/runtime-integration-gate/c20a84b6fe66400a9bca0a1afd5f7c21bfe67908f288b8c85faa7fb75375822e.json` (revisão 1 atual). O índice incremental contém 4.009 fontes atuais, zero alteradas ou indisponíveis; a baseline anterior foi preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_RUNTIME_GATE.json`. Os registros anteriores de execução Codex, execução determinística e conciliação KR permanecem históricos, com suas últimas revisões sinalizadas como obsoletas por alterações de fontes observadas. A republicação exige checagem das referências atuais.


### Propriedade de fontes por runtime e compatibilidade (GOAL - 001, 2026-12-18)

A fonte canônica dos contratos e serviços comuns está em `packages/orbit-core`, `packages/orbit-ui` e `packages/orbit-cards`. `runtime-identity.ts`, `branding-defaults.ts`, a política de plugins protegidos, a configuração administrativa e os adaptadores Spider/Codex representam políticas ou composição local. O CRUD de cadernos é agnóstico e a conversão para Card é uma capacidade optativa de Cards. `main.ts` ainda conserva wrappers comuns (187 métodos/funções equivalentes entre os quatro hosts) e políticas de quadro, facetas, escopo clínico e montagem de módulos específicas.

O preflight utiliza `tools/orbit/architecture/runtime-ownership.mjs` para combinar as revisões de linhagem de produto com `runtimeOwnershipReviews` em `orbit.workspace.json`. A classificação exige o hash de cada cópia, razão de propriedade e evidência atual. Alterações de fontes ou evidências reabrem a revisão automaticamente. O Integration Gate continua exigindo seus demais critérios. O histórico de migrations permanece preservado; o inventário de quatro bancos confirmou 644 registros aplicados sem checksum desconhecido. O estado observado e a classificação por arquivo constam dos recibos `GOAL_001_RUNTIME_OWNERSHIP_EVIDENCE.json`, `GOAL_001_PROJECT_STATE.json` e `GOAL_001_OBSERVABILITY_RECONCILIATION.json`.


### Composição de acesso, tipos de Card, seed e autenticação social (GOAL - 001, 2026-12-18)

O Core disponibiliza `access/access-engine.ts` e `access/access-policy.ts`; os arquivos de integração `access-host-policy.ts` definem rotas de autorização e diferenças históricas de perfil em cada runtime. A API usa a fachada `access.ts` e o Workspace mantém seus aliases. O serviço de tipos de Card e seu controlador são oferecidos por `packages/orbit-cards/src/card-types-base.ts`; Workspace adiciona operações de classificação retroativa na sua subclasse. O seed comum usa `seed-policy.ts` e as políticas certificadas `seed-host-policy.ts`; mantém a associação do Inbox do Workspace, os escopos válidos de unidade Gastro e a preservação de contas e branding personalizado.

O componente `packages/orbit-ui/src/lib/social-login-flow.ts` extrai dados do callback OAuth e valida a resposta MFA. A ordem de aceitação dos dados de callback e a apresentação permanecem específicas dos shells. Os fluxos foram provados por testes unitários, TypeScript e APIs reais. A revisão de propriedade permanece condicionada aos hashes atuais e a promoção exige os demais critérios. Recibos em `GOAL_001_RUNTIME_HOST_RECONCILIATION_EVIDENCE.json` e `GOAL_001_RUNTIME_HOST_VALIDATION.json`.


### Resolução de agentes, material de prompt e fluxos de interface (GOAL - 001, 2026-12-18)

O ARP (`execution/agent-resolution.ts` e `agent-resolution-policy.ts`) integra a seleção do agente à fila técnica. A seleção manual explícita exige agente registrado e autorizado. A política pode ordenar as estratégias automáticas e configurar regras por executor, operação, permissões ou termos, agente padrão, fallback e sugestão semântica opcional. `agent_resolution.boards` admite overrides específicos por identificador de quadro. `GET /execution/catalog?project_id=...&board_id=...` expõe a política efetiva ao usuário autorizado. A seleção de uma revisão já enfileirada é preservada pelo recibo anterior, e a seleção de revisão precedente bem-sucedida é consultada sob o mesmo projeto. Um agente inválido não autoriza a execução Codex. Operações determinísticas sem agente permanecem sem modelo.

A decisão é associada à revisão e ao conteúdo do agente registrado no manifesto, preservando motivo, política, estratégia e proveniência. A observabilidade lê esses recibos do ledger das execuções com correlação de produto e Card. O contexto de uma execução antiga preserva sua configuração; mudanças incompatíveis exigem nova preparação. A sugestão usa a integração de embeddings existente apenas quando habilitada, com limites de candidatos e conteúdo e filtragem por autorização. A prova isolada exercitou três estratégias e a execução Workspace–Forge real comprovou o caminho determinístico sem IA. A semântica externa e o editor de política por quadro continuam pendentes.

`packages/orbit-prompts` concentra `card-prompt-material.ts` e `agent-selection.ts`. O primeiro mantém a composição do prompt, checklist, conversa, imagens e orientação; o segundo aplica a precedência compartilhada de agente, modelo e esforço. O fluxo histórico de perguntas e autorun continua composto segundo as responsabilidades do host. O Core recebe `CARD_IMPACT_POLICY` como contrato opcional, contendo catálogo e escopo de impacto por componente; os produtos registram a configuração histórica que mantém a compatibilidade. O UI Source distribui os fluxos de autenticação, RBAC, sessão, busca, quadros, perfil, notificações, calendário e anexos. Os estilos, navegação e regras específicas de cada host mantêm sua composição local. A pré-validação dos anexos evita iniciar envios de um lote com arquivo excedente.

A revisão de propriedade classificou 51/51 divergências de fontes nos runtimes com base nos hashes e evidências atuais. O mecanismo reabre decisões automaticamente ao alterar os arquivos relacionados. O índice, as apresentações dos produtos e o PSR permanecem em evolução, com os registros `GOAL_001_AGENT_AND_UI_RECONCILIATION_EVIDENCE.json` e `GOAL_001_AGENT_AND_UI_VALIDATION.json` como recibos desta etapa.


### GraphRAG e impacto de fontes (GOAL - 001, 2026-12-18)

A recuperação por grafo em `packages/orbit-core/src/execution/knowledge-graph.ts` utiliza fontes do catálogo autorizado do projeto, com versão, hash e relações tipadas. O catálogo `knowledge_retrieval` do `orbit.yaml` admite `documents`, `files`, `records`, `relations` e `graph`. Uma relação possui `from`, `to` e `kind`, por exemplo `{from: "file:README.md", to: "file:docs/README.md", kind: depends_on}`. Referências são identificadas por `document:<kind>/<id>`, `file:<caminho>` ou `record:<escopo>/<chave>`. As relações devem conectar referências configuradas, distintas e autorizadas; registros revisados podem fornecer relações de dependência com fontes verificadas quando `graph: true` estiver habilitado. O grafo elimina referências indisponíveis para o ator.

A recuperação prioriza BM25 e expande por até dois saltos quando sobra espaço na seleção. O caminho comprovado acompanha cada trecho relacional e a composição do contexto. O impacto direcional trata `depends_on`, `implements` e `documents` como dependências da origem em relação ao destino, `governs` como influência da origem sobre o destino e `relates_to` como recuperação contextual. O algoritmo detecta ciclos por nós visitados e retorna caminhos transitivos. A consulta autenticada `GET /cards/:id/execution/knowledge-impact?source_id=file:README.md` revalida o acesso à demanda, às fontes e à configuração; com `source_id` omitida, retorna o catálogo/grafo atual. O painel de observabilidade Workspace exibe as fontes, vínculos, versões capturadas pelo contrato e impactos consultáveis.

O manifesto registra hash do grafo, escopo, versões de fontes e seleção. O Context Bridge revalida o corpus/grafo capturado quando habilitado e utiliza os identificadores opacos na recuperação dinâmica. O OAM consulta os eventos `graph_considered` e `related_recovered` das evidências persistidas. A execução Workspace–Forge `7368c2d7-365a-43e3-be6c-7dff4d5a3446` observou o grafo real sem acionar modelo; a prova isolada exerceu o trecho relacional incluído no compilador. A política de produtos assistenciais mantém documentos de desenvolvimento indisponíveis, com recuperação de arquivos e registros autorizados permitida. As relações automáticas abrangentes e a propagação de revisão de Cards estão em desenvolvimento.

Gate Core final 506 aprovações, quatro skips, nove testes scaffold e seis etapas aprovadas, incluindo lint/build Gastro. O gate intermediário invalidou seu recibo por alteração concorrente do painel web embora todos os testes tivessem passado; a repetição sobre fontes estáveis aprovou a matriz final. O KR publicou a revisão 3 vigente de `shared/knowledge-reconciliation` em `Knowledge Records/shared/knowledge-reconciliation/52a69aab9c21436ddeaf35639d469599dc3a77f1c5ac83507b0c8cb6750a5da7.json`, preservando as revisões 1 e 2 históricas. A recuperação lexical do OKE retornou esse registro com autoridade `delivery-review-receipt` e a consulta autenticada do Workspace após publicação retornou quatro fontes e cinco relações, incluindo o registro revisado como fonte de impacto. Recibo em `GOAL_001_GRAPH_RAG_KNOWLEDGE_RECEIPT.json`.


### Banco de conhecimento OKE (GOAL - 001, 2026-12-18)

O módulo `tools/orbit/knowledge-bank.mjs` fornece projeção SQLite local do índice de fontes de engenharia. O banco `.orbit/cache/knowledge/bank.sqlite`, no cache privado, mantém fontes por identidade e hash, referências de posição, corpos deduplicados por SHA-256, comprimento lexical e frequências de termos. A versão 2 utiliza identificadores inteiros de corpos no índice de postings. O arquivo JSON de compatibilidade `.orbit/cache/knowledge/index.json` continua disponível. A consistência entre gerações é conferida pela identidade do arquivo do índice e assinatura da configuração de runtimes. O banco é atualizado transacionalmente e pode manter leitores sobre a geração anterior. Se uma geração estiver ausente ou incompatível, `knowledge query` e `knowledge audit` usam o índice JSON; a consulta informa `storage.backend`. `knowledge bank` consulta estado, quantidade de fontes, trechos, corpos únicos, índices de termos, tamanho e contagens por escopo.

O ranking usa o mesmo núcleo BM25 dos executores, com comprimento integral do corpus deduplicado e frequências dos termos da consulta. A seleção do escopo antecede a escolha de referência canônica e aliases; os corpos são lidos apenas para resultados selecionados. `--fresh` preserva a verificação por hash das fontes. Os registros de conhecimento revisados são recuperados das versões JSON vigentes, revalidadas a cada busca, e combinados com o conjunto SQL. A auditoria e o snapshot consultam identidades e contagens sem carregar todos os corpos e conferem os arquivos físicos. O banco é uma projeção de recuperação e indexação do OKE, enquanto as evidências de autoridade permanecem versionadas nas representações JSON.

O Workspace expõe os metadados de estado do banco no `GET /environment-management/rag`, mediante consulta direta ao adaptador read-only, sem iniciar processos de busca. A vista `RagMonitoringPage.tsx` exibe as contagens por Forge, Workspace, Rumo, Gastro e compartilhado. O monitor das bases RAG/economia utiliza a porta PostgreSQL do ambiente configurado, valida loopback e nome do banco respectivo e recusa substituições da identidade por parâmetros da URI. Na verificação de 2026-12-18 a configuração nativa utilizava a porta 5433; as três fontes de IA de Forge, Workspace e Rumo retornaram disponibilidade após a correção. As provas de desempenho e API estão em `GOAL_001_KNOWLEDGE_BANK_EVIDENCE.json`.

Gate Core final: seis etapas aprovadas, 506 testes Core aprovados, quatro skips e nove testes scaffold aprovados, incluindo lint/build Gastro. O Knowledge Reconciliation publicou a revisão 4 vigente de `shared/knowledge-reconciliation` em `Knowledge Records/shared/knowledge-reconciliation/3950fd372a8eee5435b579dcf41d132adbb6669fbd496b44772ca5069dfa2b45.json`, com revisões 1–3 preservadas como históricas. A consulta SQL recuperou esse registro com autoridade `delivery-review-receipt` e a consulta viva de impacto Workspace o incorporou às quatro fontes e cinco relações do grafo. Evidências em `GOAL_001_KNOWLEDGE_BANK_VALIDATION.json` e `GOAL_001_KNOWLEDGE_BANK_RECEIPT.json`.


## GOAL - 001 — Roteamento de modelos e orçamento de execução (2026-12-18)

O Model Router em `packages/orbit-core/src/execution/model-router.ts` consulta `CodexAiService.models()` durante a preparação da execução Codex. A seleção explícita deve existir no catálogo. Uma política opcional `model_routing.profiles` registra capacidade por nível, janela de contexto e preço de entrada/saída por milhão de tokens na mesma moeda. `minimum_tier` define a capacidade por ação e `max_estimated_cost` limita o custo estimado. O roteador considera apenas modelos disponíveis, elegíveis e dentro do orçamento. A ordenação utiliza custo conhecido, histórico de sucesso observável de até 200 execuções do projeto, tempo e preferência do catálogo. Sem perfis verificados, utiliza a preferência do provedor ou registra indisponibilidade do catálogo. Histórico de sucesso mede conclusão, com qualidade semântica ainda pendente. A escolha e os hashes do catálogo e da política ficam no manifesto e no recibo de execução. O modelo solicitado é armazenado separadamente do selecionado para manter idempotência.

O Token Budget Manager em `token-budget.ts` captura estimativa conservadora em bytes do contexto compilado, reservas de operação, fontes externas e saída. A política `token_budget` aceita `max_input`, `max_output`, `max_total` e `max_attempts`. Os limites configurados exigem compilador de contexto, bloqueiam estimativas incompatíveis e limitam tentativas por revisão do Card e da faceta de Desenvolvimento sob lock de banco. O plano remoto fica vinculado ao hash do contrato de entrega. O Codex Executor acumula medições de turnos completados distinguindo entrada, saída, cache, total e cobertura da medição. Turnos ausentes, interrompidos ou terminais duplicados ficam desconhecidos ou parciais. Com limite efetivo configurado, excesso observado ou ausência de medição suficiente exige intervenção e registra a evidência mesmo na falha. CLI informa consumo ao término do turno, portanto a reserva de saída e a interrupção após a medição têm garantia limitada à fronteira local. Ainda faltam escalonamento progressivo com evidência de insuficiência, orçamento acumulado entre execuções e integração transversal de todos os agentes operacionais e sessões de prompt. O Context Compactor permanece implementado em conjunto com a compilação determinística, preservando blocos obrigatórios e proveniência. Compactação semântica continua parcial.

Foi corrigida uma inconsistência do Agent Resolution Pipeline. O manifesto agora sela o hash da configuração solicitada; a revalidação verifica a configuração atual e reutiliza somente o agente e executor efetivamente resolvidos. Isso permite que a escolha automática percorra o worker, o gateway e a observação do manifesto sem perder autorização em razão do campo original de agente vazio. Registros legados preservam a comparação da configuração capturada.

O OAM recebe eventos de roteamento (estratégia) e orçamento (estimativa e estado da medição), projetados por SQL nos quatro runtimes. O mapa Workflow e os dois filtros novos no Workspace usam os recibos persistidos. O registro arquitetural de 25 fluxos referencia os novos componentes. Na prova isolada PostgreSQL, agente e modelo foram resolvidos automaticamente, o reenfileiramento idempotente consultou o catálogo uma única vez, o worker executou um executor sintético sob coordenação real e persistiu 200 tokens de entrada, 100 de saída, 50 de cache (subconjunto da entrada) e 300 no total. OAM retornou os eventos `lowest_known_cost`, `estimated` e `observed`. Uma consulta à API autenticada de modelos retornou nove opções atuais, com padrão GPT-6.3. O teste de catálogo não realizou inferência. 37 testes focais aprovados, zero falhas. Referências: `GOAL_001_MODEL_ROUTING_BUDGET_EVIDENCE.json` e `GOAL_001_MODEL_ROUTING_BUDGET_VALIDATION.json`.

Gate Core aprovado, com 513 aprovações, quatro skips, nove testes scaffold e seis etapas concluídas. As quatro fontes OAM estão disponíveis, inclusive métricas. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, 2255 projeções íntegras, 51 caminhos de ownership revisados e zero pendentes. Evidência `GOAL_001_MODEL_ROUTING_BUDGET_VALIDATION.json`.

KR publicou a revisão 5 de `shared/knowledge-reconciliation` em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/6fc3080716177b19f671de9f045936d1b16e9a76176b0e9b3f1394b0f955bca4.json`, com as quatro anteriores preservadas. Recibo em `GOAL_001_MODEL_ROUTING_BUDGET_RECEIPT.json`.


## GOAL - 001 — Escalonamento comprovado e orçamento acumulado por revisão (2026-12-18)

Core 1.19.78 e Observability 1.0.11. `Model Router` passa a considerar falha de capacidade da janela de contexto recebida pelo evento de erro Codex, vinculada a uma execução anterior encerrada, ao mesmo material de prompt, à configuração solicitada, à seleção capturada e ao hash da decisão. O roteador seleciona uma janela comprovadamente maior dentro das capacidades, preços conhecidos, catálogo e orçamento autorizados. As falhas anteriores continuam relevantes enquanto o material e configuração corresponderem. A escolha explicitamente solicitada conserva precedência. Falhas genéricas de testes, conexão e tempo não justificam escalonamento de capacidade. Ausência de modelo maior elegível exige intervenção, sem disparar novas execuções mutáveis automaticamente.

O Token Budget Manager registra o hash do histórico de tentativas da revisão do Card e faceta de Desenvolvimento. A política opcional `max_revision_total` compara a soma real conhecida com as estimativas da próxima tentativa e bloqueia quando faltam medições. `max_revision_estimated_total` acumula as reservas registradas e bloqueia quando faltam planos. `max_attempts` limita a mesma revisão; `max_total`, `max_input` e `max_output` continuam aplicados por execução. A fila confirma que o histórico permaneceu idêntico dentro da transação protegida. O recibo separa contagem de tentativas, medições completas, estimativas e soma parcial observada. A ausência de consumo informado permanece desconhecida, inclusive quando o provedor rejeita a janela. O `CodexExecutor` observa excesso somado e interrompe após receber medição; o provedor continua responsável pelo consumo anterior à entrega do evento.

O contrato compartilhado OAM projeta `capacity_escalation` e `revision_observed`, `revision_partial` ou `revision_unknown` a partir dos dados persistidos. A prova de integração utilizou schema PostgreSQL isolado, fila, worker, coordenação e CodexExecutor reais, com catálogo e transporte CLI sintéticos. A primeira tentativa com `fixture-small` emitiu falha de capacidade; duas novas solicitações explícitas selecionaram `fixture-large`, informaram 300 tokens cada e preservaram o consumo da primeira como desconhecido. O total observado foi 600 (400 entrada, 200 saída e 100 cache, contado dentro da entrada), com duas medições de três tentativas. A quarta solicitação foi bloqueada. O OAM retornou estratégias e estados reais de orçamento e o reenfileiramento idempotente reutilizou a execução original. 16 testes focais aprovados. Evidência `GOAL_001_REVISION_BUDGET_ESCALATION_EVIDENCE.json`.

Validação do provedor real em schema PostgreSQL isolado com o CodexExecutor, modelo `gpt-6-luna` explicitamente selecionado e material sintético. A confirmação requerida foi retornada, com execução aprovada e medição efetiva de 21.937 tokens de entrada, 8 de saída, 6.656 de cache (incluídos na entrada) e 21.945 no total. O OAM observou `manual`, `estimated`, `observed` e `revision_observed`, sem acessar dados pessoais. O cenário de escalonamento permanece validado com transporte sintético para reproduzir a falha de janela sem desperdício de tokens.

Gate Core aprovado com 517 testes, quatro skips, nove testes scaffold e seis etapas aprovadas. As 2.255 projeções estão íntegras e 51 caminhos de propriedade revisados, zero pendentes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED` e as quatro fontes operacionais OAM e respectivas métricas disponíveis. Evidência `GOAL_001_REVISION_BUDGET_ESCALATION_VALIDATION.json`.

KR publicou revisão 6 vigente de `shared/knowledge-reconciliation` em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/fa9fc907219da181928fbd400a09d3d2dfee31b605ca98082287601c2d2038a7.json`. As cinco revisões anteriores permanecem históricas. Recibo `GOAL_001_REVISION_BUDGET_ESCALATION_RECEIPT.json`.


## GOAL - 001 — Agentes operacionais dos produtos (2026-12-18)

A fonte `packages/orbit-prompts/src/operational-agents.ts` reúne o contrato agnóstico de agente operacional, configuração vigente por conta e namespace do host, cadeia linear, auditoria protegida e execução idempotente. O registro de agente tem identificador, tipo, nome, finalidade, instruções, modelo e esforço, contexto autorizado por ferramentas e histórico, limites de entrada e saída, critérios textuais de validação, permissões adicionais, acionamentos e sequência de até quatro etapas seguintes. Os tipos são delimitados pelo host. A ordem é explícita e uma etapa não pode conter outra cadeia. Cada etapa revalida a autorização, registra hash da entrada e snapshot criptografado da configuração efetivamente usada, valida a saída e vincula ferramentas consultadas, modelo, esforço, status e medição informada pelo provedor. A configuração vigente é atualizada diretamente em banco, sem versão administrativa. Chamadas idempotentes preservam o resultado protegido e revalidam acesso às ferramentas anteriormente consultadas. O consumo de etapas sem inferência é explicitamente registrado como zero; a ausência de medição de uma chamada permanece desconhecida. A execução de evento e operação é disponibilizada mediante entrada autenticada, chave idempotente e acionamento habilitado; submissões do Rumo utilizam a chave da mensagem. A integração automática a eventos de domínio específicos ainda requer adaptadores.

Forge e Workspace montam `operational-agent-host.ts` sob `/ai/operational-agents`, utilizando capacidades de IA já habilitadas. Os agentes textuais recebem somente entrada submetida e a saída anterior, com histórico de conversa desativado e ferramentas de desenvolvimento desabilitadas pelo adaptador `completeUntrustedText`. O usuário pode criar, configurar, selecionar e executar agentes no modal do plugin IA existente. Rumo monta a especialização em `/assistant/agents`, integrada à sessão de assistente e ao catálogo dinâmico de ferramentas de leitura. A chave do agente configurado fica vinculada à conversa. Os tipos geral, nutricional e financeiro mantêm suas políticas de ferramentas e proteção de mensagens, com cadeias restritas ao mesmo tipo. As instruções configuráveis são subordinadas às regras do produto. O tipo de agente é imutável para preservar isolamento. O editor é compartilhado em `packages/orbit-ui/src/components/operational-agent-configurator.tsx`; o gerenciador genérico está em `operational-agent-manager.tsx`. A interface clínica do Gastro conserva a política de ausência do plugin IA e não recebeu a migration operacional nem endpoints novos. Rumo corrigiu a seleção de histórico zero para que mensagens anteriores não sejam incluídas.

O SQL de observabilidade compartilhado projeta eventos `operational_agents`, com acionamento, etapa, modelo, esforço, status e duração. O conteúdo de entrada, configuração e resultados protegidos fica fora da telemetria global. O registro arquitetural inclui o nó de agentes operacionais no fluxo do Rumo, nos ambientes de engenharia e no OAM, com 25 fluxos sincronizados.

Migrations `320_operational_agents.sql` nos bancos Forge, Workspace e Rumo e `321_rumo_operational_agent_binding.sql` apenas no Rumo foram aplicadas pelo migrador versionado após backups locais criptografados e verificados. As conversas preexistentes receberam a chave do tipo já vinculado. O banco Gastro não recebeu essa projeção. Foram geradas chaves locais de proteção de dados distintas no Forge e Workspace, antes ausentes. No Rumo, o catálogo estava indisponível pela ausência do executável Codex na configuração do serviço. A sessão privada preexistente respondeu com o mesmo executável homologado no Forge; o ambiente do Rumo recebeu esse caminho e sua própria sessão, preservando as credenciais. A recarga da API aconteceu após verificar que as filas e operações OLX estavam ociosas. As três APIs autenticadas comprovaram criação, leitura e criptografia de agentes temporários, removidos após o teste, e cadastro dinâmico de modelos (Forge: 9, Workspace: 11, Rumo: 11 opções observadas). Rumo retornou sete ferramentas disponíveis. Nenhum registro de usuário preexistente foi removido.

A prova PostgreSQL isolada do Rumo utilizou AccessService real, configuração protegida, serviço e ferramenta de calendário com dados de teste, catálogo e provedor sintéticos. Duas etapas de uma conversa, duas de evento idempotente e uma operação totalizaram três execuções e cinco etapas, com cinco consultas de ferramenta. A segunda etapa recebeu o resultado da primeira como dado. Visitante sem permissão foi recusado e o isolamento por titular foi confirmado. O evento repetido recuperou o resultado sem nova consulta ao catálogo ou provedor. O OAM retornou as etapas e o status do evento. Na prova isolada do Forge, o adaptador de inferência real `gpt-6-luna` com esforço low respondeu à operação curta, cumpriu o critério textual, registrou 28.288 tokens de entrada, oito de saída e zero cache, e o replay reutilizou o resultado. O OAM exibiu os eventos `operation` e `step`. A medição atual revela o custo de entrada do adaptador CLI, inclusive seu contexto interno; a operação não exigiu ferramentas de desenvolvimento. Evidências em `GOAL_001_OPERATIONAL_AGENTS_EVIDENCE.json`.

Limitações relevantes: o orçamento cumulativo de várias operações de agentes e limites efetivos de consumo do provedor por cadeia permanecem parciais. Os limites atuais são caracteres, quantidade de etapas e medição auditada. O editor e os endpoints foram validados por TypeScript e API, sem inspeção visual. A integração automática de eventos de domínio específicos, validação semântica além de critérios determinísticos e recuperação de execução operacional abruptamente interrompida serão complementadas. A estrutura base permite novos hosts sem depender de desenvolvimento ou ferramentas de um produto.

Gate Core aprovado, 517 testes aprovados, quatro skips, nove testes scaffold e seis etapas aprovadas. Conjunto focal Rumo 30 aprovações, zero falhas; TypeScript API e web nos três hosts de IA. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, 2.273 projeções íntegras, 51 caminhos de ownership revisados e zero pendentes. Architecture Registry contém 117 nós, 36 implementados, 79 parciais, dois planejados e 25 fluxos. As quatro fontes OAM e métricas estão disponíveis. Recibo `GOAL_001_OPERATIONAL_AGENTS_VALIDATION.json`.

KR publicou a revisão 7 do conhecimento compartilhado em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/b143266142a63c66c9272b553df459d767988d933f5d0a3043cbae6f220dc002.json` e a revisão inicial específica do Rumo em `Data Doc/Knowledge Records/rumo/operational-agents/f80680071ccfedd2c9d5a95041439127eaaefc4806ce57fe516e8cb7741d5626.json`. As seis versões anteriores do conhecimento compartilhado permanecem históricas. Recibo `GOAL_001_OPERATIONAL_AGENTS_RECEIPT.json`.


## GOAL - 001 — Orçamento e eventos de agentes operacionais (2026-12-18)

Core 1.19.79, Prompts 1.0.16, UI 1.4.151 e Observability 1.0.13. O TBM compartilhado calcula a estimativa conservadora dos bytes UTF-8 do material enviado, reserva opcional do contexto interno do provedor e reserva de saída. Os limites configuráveis cobrem entrada, saída e total por etapa, consumo observado e estimado acumulado na cadeia, e quantidade de chamadas. A autorização e a persistência do plano ocorrem antes da chamada. Consumo desconhecido permanece explícito e interrompe a cadeia quando há limite efetivo a comprovar. Uma etapa determinística sem provedor não consome a cota de chamadas. O resultado registra contagens reais de entrada, cache e saída e dados estimados independentes. O host textual e o Assistente Rumo compartilham este mecanismo.

A migration 322 adiciona assinaturas de evento derivadas de configuração cifrada, fila transacional idempotente por titular, agente e evento, leases e heartbeat da execução. No Rumo, a conclusão de tarefa escreve a fila na transação da ocorrência, somente para agentes gerais inscritos no evento `rumo.task.completed`. O despachante verifica sessão, permissões, assinatura vigente, existência do evento e acesso à tarefa. A execução utiliza chave de solicitação reservada e uma cadeia linear. A reentrega consulta a execução já registrada, evitando nova chamada. Eventos cancelados e execuções interrompidas permanecem auditáveis. O histórico e os detalhes do resultado respeitam o titular, ferramentas e acesso ao recurso de origem. A UI compartilhada permite configurar o orçamento, consultar histórico e resultados, e selecionar eventos autorizados. O OAM projeta status de orçamento e evento operacional usando somente metadados.

O PostgreSQL isolado confirmou o bloqueio estimado antes do provedor, o limite de uma chamada na cadeia, a conclusão real de tarefa, idempotência, cancelamento após retirada da inscrição, ausência de fila quando não há inscrição, recuperação de execução interrompida e telemetria. Uma chamada real de Luna em Forge confirmou 30.530 tokens estimados de entrada (com reserva interna explícita), 100 reservados de saída, 28.288 tokens reais de entrada, 8 de saída e 28.160 tokens de cache incluídos na entrada. O resultado ficou dentro dos limites e a repetição reutilizou o registro. As migrations foram aplicadas a Forge, Workspace e Rumo após backup cifrado verificado. Gastro preservou sua política sem IA.

Limitações verificadas: o limite efetivo depende da medição entregue pelo provedor após o retorno, e a reserva interna precisa representar a sobrecarga do host. A política acumulada atua na cadeia da execução; não há cota temporal cruzando operações. Há um evento de domínio automático implementado no Rumo. Forge e Workspace mantêm submissão e operação/evento explícitos. Uma chamada interrompida sem medição fica indisponível, sem repetição automática de um trabalho já registrado. A agregação transversal de economia e orçamento no dashboard permanece parcial. A inspeção visual permanece reservada ao roteiro do responsável pelo produto.

Gate Core aprovado (517 testes, quatro skips, nove testes scaffold, seis etapas aprovadas). Rumo focal 32 aprovações, sem falhas. TypeScript API e web nos três hosts de IA aprovado. As rotas autenticadas de histórico foram verificadas nos três ambientes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED` sem divergências, 2.279 projeções verificadas, 51 caminhos de ownership revisados, zero pendentes. As quatro fontes OAM e de métricas estão disponíveis (138 eventos na janela de 24 horas no instante da consulta). Os 25 fluxos do Architecture Registry estão sincronizados. Evidência em `GOAL_001_OPERATIONAL_BUDGET_EVENTS_EVIDENCE.json` e `GOAL_001_OPERATIONAL_BUDGET_EVENTS_VALIDATION.json`.

KR publicou a revisão 8 de `shared/knowledge-reconciliation` e a revisão 2 de `rumo/operational-agents`, preservando as anteriores. Os caminhos e referências estão em `GOAL_001_OPERATIONAL_BUDGET_EVENTS_RECEIPT.json`.


## GOAL - 001 — Métricas consolidadas de orçamento no OAM (2026-12-18)

Observability 1.0.14. Cada fonte SQL assinada utiliza `budgetWindowCtes` do contrato compartilhado para agregar os recibos do TBM por produto e janela. Uma tentativa técnica consolidada utiliza seu recibo final, enquanto uma tentativa ainda sem recibo contribui somente com o plano capturado. Estimativas bloqueadas e etapas operacionais são agregadas a partir dos recibos persistidos, sem duplicar os registros de IA ou somar os eventos de revisão cumulativa como novas execuções. As contagens de tentativas, planos, medições completas, parciais, desconhecidas, chamadas sem consumo e bloqueios são separadas. Os totais conhecidos de entrada, saída e cache permanecem nulos quando não há medições. O Forge valida o contrato numérico, descarta campos adicionais das fontes e agrega as origens. O Workspace exibe uma tabela de orçamento por produto e janela integrada aos filtros do registro arquitetural.

A prova técnica no PostgreSQL isolado, com CodexExecutor real e CLI sintético, confirmou três tentativas, três planos, duas medições, uma indisponível, um bloqueio, 400 tokens conhecidos de entrada, 200 de saída e 100 de cache. A mesma tentativa pendente foi medida somente pelo plano, sem duplicação quando encerrada. O Rumo verificou uma etapa com medição e outra bloqueada sem consumo. O gateway real do Forge consultado com a credencial de serviço do Workspace mostrou uma tentativa temporária bloqueada, um plano, 514 estimados de entrada e 1 de saída, todos os consumos observados nulos. O fixture foi removido com êxito. Os eventos reais sem orçamento permanecem nas métricas gerais. O Architecture Registry passou a classificar TBM e infraestrutura de agentes operacionais como implementados.

A agregação TBM transversal anteriormente pendente está implementada para recibos gerados. O valor estimado representa reserva, e a medição parcial representa somente o volume conhecido. Não há reconstrução de consumo histórico que o provedor não registrou. O limite temporal entre operações e novos tipos de eventos continuam extensões possíveis. As demais métricas específicas de componentes continuam em revisão conforme o escopo do Goal.

11 testes focais aprovados, zero falhas, dois skips de provas preexistentes condicionadas a `DATABASE_URL` (as provas independentes PostgreSQL isolado passaram), TypeScript API nos quatro runtimes e web Workspace aprovados, lint das fontes Gastro alteradas aprovado, compatibilidade em quatro runtimes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, 2.279 projeções íntegras, 51 caminhos de propriedade revisados, zero pendentes. Architecture Registry sincronizado com 117 nós (38 implementados, 77 parciais, dois planejados) e 25 fluxos. Evidências em `GOAL_001_BUDGET_WINDOW_METRICS_EVIDENCE.json` e `GOAL_001_BUDGET_WINDOW_METRICS_VALIDATION.json`.

KR publicou a revisão compartilhada 9 e o primeiro registro de `prod/budget-window-observability`; caminhos em `GOAL_001_BUDGET_WINDOW_METRICS_RECEIPT.json`.


## GOAL - 001 — Conciliação do Prompt Engine, ARP, roteamento e orçamento (2026-12-18)

Core 1.19.83, Prompts 1.0.19 e Observability 1.0.16. Forge registra o plugin base Prompts, com ativação efetiva confirmada por catálogo autenticado. Workspace mantém o encaminhamento técnico ao Forge, e Rumo mantém a especialização operacional e a fronteira assistiva. A execução técnica de prompts no Forge usa o mesmo ARP empregado pela execução de Cards, incluindo principal capturado por revisão, estratégia determinística, seleção anterior, fallback e autorização. As duas filas consultam os mesmos recibos de agente e rejeitam alteração conflitante. O documento completo do agente principal entra como fonte rastreável do contexto compilado; skills do projeto e da demanda são preservadas. A seleção respeita o teto de permissões declarado pelo projeto e as permissões configuradas do cartão. O Model Router valida o modelo e esforço com o catálogo dinâmico e a estimativa do material preparado; o caminho histórico preserva a precedência de modelo explícito do cartão, quadro, projeto e conta. Rumo utiliza a mesma função de planejamento sem registrar agente de engenharia para o fluxo textual.

O TBM registra um plano por manifesto e cada recibo de consumo por turno em `prompt_turn_usage`, via migration 323. O plano utiliza os bytes da instrução efetivamente entregue, incluindo o prefixo de escopo e reservas do compilador. A seleção de um novo turno revalida histórico, política, principal, contexto e modelo. As tentativas de prompt e da execução técnica de uma mesma revisão e projeto integram o histórico de orçamento, preservando o recorte de faceta da execução técnica. O adaptador Codex reutiliza `TokenBudgetTracker` com os eventos reais do provedor. Interrompe quando o limite observado é excedido e exige intervenção quando uma política efetiva não pode ser comprovada. Uma retomada com sessão perdida e orçamento capturado exige nova execução autorizada; não há repetição oculta. Os recibos per-turno alimentam o OAM, que registra as estratégias ARP, roteamento e orçamento e agrega tentativas sem duplicar plano e consumo.

Prova integrada Forge em PostgreSQL isolado executou a entrada histórica de prompt com provedor sintético, incluiu a fonte integral do agente `developer`, reutilizou a requisição e vinculou a execução técnica subsequente ao mesmo agente. A medição sintética registrou 100 tokens de entrada, 20 de saída e 40 de cache incluídos na entrada. O limite acumulado bloqueou nova tentativa depois de duas reservas, e a tentativa de troca conflitante do agente foi rejeitada. Rumo isolado confirmou o roteamento textual e o mesmo recibo por turno sem principal técnico. Uma chamada real do adaptador Codex a Luna Low, em projeto descartável e somente leitura, registrou 22.165 tokens de entrada, 8 de saída e 11.392 de cache incluídos na entrada, total 22.173, dentro dos limites. Migração 323 aplicada somente aos três runtimes com IA, com backups cifrados verificados.

As retomadas anteriores sem plano ou recibo de agente preservam o contrato capturado e não recebem medições retroativas. A rota histórica do Forge ainda exige seleção explícita de modelo, enquanto a execução moderna permite escolha automática pela política de roteamento. O transporte MCP habilitado no executor moderno permanece pendente de conciliação no adaptador histórico de conversação; a ativação operacional desse transporte está desligada nos ambientes atuais. A interface do console de engenharia ainda precisa apresentar a trajetória integrada e usar integralmente os contratos de versão de Card.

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

O Model Router escolhe o modelo automaticamente dentre perfis compatíveis com a capacidade e janela autorizadas, considera custo conhecido e histórico e registra o motivo da escolha. O Token Budget Manager admite limites por tentativa e revisão, mede consumo de entrada, saída e cache e distingue medições ausentes. O Evals compara observações versionadas de casos equivalentes e propõe revisão da escolha apenas para aquele caso. O teste real isolado confirmou seleção automática `gpt-5.6-luna`, seleção manual `gpt-6-luna`, consumo de 20.295 e 22.172 tokens, resposta correta de ambos, uso acumulado de 42.467 e bloqueio da terceira tentativa. O esforço é o padrão `medium` informado pelo catálogo; preços e custo monetário desconhecidos. O cenário usa apenas uma regra fictícia e não implica qualidade equivalente em outras tarefas. A integração ao catálogo arquitetural preserva a referência às evidências. Escalonamento real diante de insuficiência e percurso assistido integral permanecem pendentes. Fontes `GOAL_001_LIVE_MODEL_EVALS_EVIDENCE.json`, `GOAL_001_LIVE_MODEL_EVALS_REPORT.json`, `packages/orbit-core/src/execution/model-router.ts`, `packages/orbit-core/src/execution/token-budget.ts` e `tools/orbit/evals.mjs`.


## GOAL - 001 — Product Registry, provisionamento e PSR operacional (2026-12-18)

O Product Registry do Workspace utiliza o catálogo nativo e descobre produtos gerados em `products/` com perfil coerente, host Core materializado, manifests e portas. A associação a `project_environments` é efetivada com um quadro na mesma transação. A lista e a abertura de quadros consultam o registro atual; registros legados permanecem arquivados. Novo ambiente usa scaffold Core sem plugins, podendo receber capacidades posteriormente. O catálogo autenticado `/plugins` identifica o runtime e Core API carregado. PSR `preflight --state --live-health` registra ações, capacidades, dependências, hashes de contrato, versões e estado de validação, e acrescenta observações HTTP, catálogo, overrides, ledger e isolamento de banco. O Forge registra a observação `runtime_health_observed` no OAM, com seis contadores de saúde. No estado validado os quatro runtimes e bancos estão acessíveis e alinhados. PSR `NOT_VERIFIED` preserva limites funcionais. A versão do pacote Core é 1.19.90; a API de compatibilidade é 1.0.1. O scaffold recém-gerado ainda necessita inventário assinado quando estiver em operação. Evidência `GOAL_001_PRODUCT_REGISTRY_EVIDENCE.json`; fontes `tools/orbit/runtime-health.mjs`, `tools/orbit/preflight.mjs`, `workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts` e `forge/app/apps/api/src/architecture-operations.ts`.


## GOAL - 001 — Inventário assinado do Core Scaffold e conciliação do Product Registry (2026-12-18)

O Core Scaffold 1.19.91 reutiliza o contrato HMAC `environment-inventory-auth.ts` do Core canônico. O gerador inclui a identidade do runtime e versão do pacote em `core-host-version.json`. Com segredo de inventário configurado, o host mínimo aceita autenticação local assinada somente para `GET /plugins`, retornando a identidade e catálogo de metadados. Sessões de usuário mantêm o contrato de lista. O Workspace usa o mesmo contrato de assinatura, apresenta a versão declarada/observada, divergência e saúde HTTP, preservando controle de processo desabilitado nos produtos de monitoramento. O teste vivo comprovou a integração do consumidor com o host mínimo compilado, proteção de replay e identidade, sem expor segredos. O catálogo dos quatro hosts atuais contém 165 plugins visíveis após adequação dos identificadores. Referência `GOAL_001_SCAFFOLD_INVENTORY_EVIDENCE.json`.


## GOAL - 001 — Diff Analyzer estrutural e seleção determinística de testes (2026-12-18)

O comando `orbit impact` analisa diferenças entre uma referência Git e a árvore de trabalho com parser TypeScript. A análise emite hashes de fontes, símbolos, contratos públicos e endpoints, alteração estrutural, riscos, migrações e trilhas causais de importações, dependências de plugins e projeções. A seleção de testes por runtime e categoria evita executar automaticamente toda a suíte em alterações focais, amplia a cobertura quando migração/configuração exige e preserva os checks obrigatórios. `verify` executa os checks autorizados; `integration inspect` associa as evidências de validação ao candidato e ao resumo estrutural. O evento `structural_impact_analyzed` é persistido pelo Forge e projetado no OAM Workspace. O caso real Model Router comprovou nove checks, 177 testes aprovados, 18 skips e aprovação do candidato. Análise estrutural não certifica equivalência semântica. Evidências `GOAL_001_STRUCTURAL_DIFF_EVIDENCE.json`, `GOAL_001_STRUCTURAL_DIFF_VERIFY.json` e `GOAL_001_STRUCTURAL_DIFF_GATE_RECEIPT.json`; fontes `tools/orbit/diff-analysis.mjs`, `tools/orbit/catalog.mjs`, `tools/orbit/verify.mjs`, `tools/orbit/integration-gate.mjs`.

## GOAL - 001 — Consistência determinística entre fonte, conhecimento e estado desejado (2026-12-18)

A consulta `orbit pce inspect --files caminho,... [--base ref]` utiliza DA para relacionar fontes diretas, dependências transitivas e registros de conhecimento revisados. A leitura de cada registro informa o hash esperado, o observado e se a fonte está vigente, alterada ou indisponível. A relação causal indireta pode justificar revisão contextual mesmo quando os hashes do registro estão vigentes. O PCE conserva histórico e não promove revisões automaticamente.

Uma especificação DSR pode exigir registros vigentes por `knowledgeRecords: [{"runtime":"shared","key":"identificador"}]`. Registro ausente, sem observação ou com fonte indisponível exige inspeção. Divergência comprovada de hash permite planejar revisão, e a execução continua sujeita à autoridade e ao vínculo de Card aprovado existentes. A inspeção de promoção do Integration Gate usa o mesmo contrato e reutiliza o recibo de impacto. A prova real de `product-registry-health` detectou a fonte alterada e, após a revisão KR conservando a revisão anterior, a mesma proposta convergiu para dois registros vigentes e zero divergências. O cenário do Model Router identificou 11 registros alcançados por 68 relações causais. Continuam pendentes conflitos semânticos, versionamento seletivo automático de demandas autorizado e despacho corretivo real de uma divergência que precise de execução. Referências `tools/orbit/consistency.mjs`, `tools/orbit/knowledge-reconciliation.mjs`, `tools/orbit/desired-state.mjs`, `tools/orbit/integration-gate.mjs`, `GOAL_001_PCE_DSR_EVIDENCE.json` e `GOAL_001_PCE_DSR_RECONCILIATION.json`.

## GOAL - 001 — Versionamento seletivo do conhecimento executado (2026-12-18)

O PCE expõe `GET /cards/:id/execution/knowledge-consistency` para a última execução bem-sucedida e `POST` na mesma rota para registrar revisão técnica autorizada. A comparação usa os registros de conhecimento efetivamente selecionados no manifesto, o catálogo vigente reautorizado e os digests revisados. Fonte indisponível impede aplicação; novo digest vigente permite revisar Desenvolvimento mediante confirmação do hash da observação e das revisões do Card e da faceta. A operação usa lock do Card, bloqueio de execução ativa, chave idempotente e histórico existente de `card_facet_revisions`. O texto técnico e Gestão permanecem preservados; o histórico registra a proveniência e a execução anterior passa a ser desatualizada pelo contrato de freshness. O painel de impacto de conhecimento da observabilidade Workspace disponibiliza a consulta e a ação quando autorizada. A prova real no Card sintético do Goal revalidou `integrated-execution-read`, revisão 2, e avançou a faceta técnica 1→2. A repetição retornou a revisão registrada e nova inspeção retornou vigente. Base do Card 1, Gestão 1, hash de conteúdo igual, execução `success/stale`. Outros tipos de fonte contextual e conflitos semânticos continuam pendentes. Referências `packages/orbit-core/src/execution/knowledge-consistency.ts`, `execution.service.ts`, `execution.controller.ts`, `GOAL_001_CARD_KNOWLEDGE_CONSISTENCY_EVIDENCE.json`, `GOAL_001_CARD_KNOWLEDGE_CONSISTENCY_RECEIPT.json`.

## GOAL - 001 — Planejamento de cobertura determinístico disponível ao executor interno (2026-12-18)

`orbit plan --coverage <matriz.json> --classification <estrategias.json>` combina os requisitos vigentes e as classificações explícitas revisadas, removendo itens já concluídos da fila e preservando os IDs. Os lotes determinísticos podem organizar requisitos que reutilizam as mesmas fontes, ferramentas e evidências. Itens mistos, externos e sem classificação seguem para revisão. O `workflow action`, comando `plan`, aceita os dois arquivos JSON dentro do projeto autorizado inclusive em modo somente leitura, registra a ação local e inclui a orientação no prompt de preparação usado pelos executores internos. A prova do workflow `goal001-deterministic-planning` concluiu o planejamento real de 104 sub-requisitos sem execução de modelo ou alterações de código pelo workflow. A classificação registra 28 pendências determinísticas, sete mistas e duas externas. Cobertura condicional é previsão de fechamento, e a economia de tokens é cenário não medido. Referências `tools/orbit/plan.mjs`, `tools/orbit/workflow.mjs`, `docs/acceleration/README.md`, `GOAL_001_DETERMINISTIC_CLOSURE.json`, `GOAL_001_DETERMINISTIC_PLAN_RECEIPT.json`.


## GOAL - 001 — Descoberta de plugins e registro de eficiência determinística (2026-12-18)

Core fonte 1.19.95 e Prompts 1.0.20 sincronizados nos quatro runtimes. O catálogo de capacidades e ações filtra dependências, plugins efetivamente habilitados, permissões do ator e projeto. A execução revalida a disponibilidade após as operações assíncronas de autorização e aquisição. Guardas de rotas compartilhadas consideram todos os proprietários declarados e as exceções explícitas do adaptador de host. A configuração verifica dependências transitivas antes de persistir. Os catálogos autenticados e a negação de rotas indisponíveis foram observados nas APIs reais; as transições de remoção, desativação e reativação foram verificadas em registro isolado. A seção 5.6 foi validada. Lifecycle integral e extensões opcionais de interface e eventos permanecem em conciliação.

O inventário de agentes Rumo reutiliza uma descoberta e uma avaliação efetiva de permissões para três domínios. A fixture de duas ferramentas verificou redução de 3→1 consultas ao catálogo (66,67%) e 2→1 avaliações da interface de permissões (50%); a reautorização da execução permanece. São contagens de operações equivalentes, sem medição de SQL total, latência comparativa ou tokens evitados. `orbit metrics efficiency --spec <registro.json>` calcula diferenciais por unidade e base da comparação, com evidência vinculada. O executor interno pode usar `workflow action` com `command: metrics` e argumentos `efficiency --spec <registro.json>` dentro do projeto autorizado, em modo somente leitura. O teste confirmou a rejeição de evidência fora do escopo. O registro cumulativo permite reutilizar as medições e estratégias nos próximos Goals.

Referências `GOAL_001_PLUGIN_LIFECYCLE_EVIDENCE.json`, `DETERMINISTIC_EFFICIENCY_REGISTER.json`, `GOAL_001_DETERMINISTIC_EFFICIENCY_RECEIPT.json`, `GOAL_001_PLUGIN_EFFICIENCY_KR_RECEIPT.json`, `GOAL_001_DETERMINISTIC_CLOSURE.json`.

Workflow real `goal001-efficiency-review` concluído em 8.137 s (ação de comparação 0.753 s), zero chamadas a modelo, quatro comparações reproduzidas e nenhuma alteração de fonte. Recibo `GOAL_001_DETERMINISTIC_EFFICIENCY_WORKFLOW_RECEIPT.json`. Os tempos são observações desta execução, sem contraparte comparativa anterior.


## GOAL - 001 — Catálogo de contexto autorizado, retenção e reuso determinístico (2026-12-18)

Core fonte 1.19.97 conciliado com os quatro runtimes. `GET /execution/catalog?project_id=...&include_context=true` apresenta referências autorizadas com versão, hash, dependências, configuração e fontes de conhecimento. A listagem comum conserva metadados mínimos; a consulta ampliada explicita registros revisados indisponíveis. Forge e Workspace responderam HTTP 200, 11 recursos e seis candidatos atuais em cada projeto após KR, com hashes reproduzidos. Rumo e Gastro mantêm a negação HTTP 403 do desenvolvimento. A seleção explícita de regras e conhecimento verifica as permissões declaradas, e a consulta de consistência do Card valida as permissões vigentes do ator. A revalidação de referências de Cards usa uma consulta autorizada em lote.

A política compartilhada `context-retention.ts` rege cache vetorial de 30 dias de inatividade, varredura diária e recuperação de até seis referências de memória operacional anteriores e autorizadas. O histórico de manifestos, verificações, descobertas e conhecimento revisado permanece protegido pelos respectivos contratos de imutabilidade e versão. O teste com as migrations 144 e 160 em schema PostgreSQL descartou somente o vetor expirado, comprovou repetição idempotente e impediu truncamento das evidências. Não houve expurgo de registros dos bancos operacionais.

O registro de eficiência acumulou duas novas comparações equivalentes. Na fixture de sete documentos e três agentes, 10→7 leituras de documentos (30%); na fixture de três Cards, 3→1 consultas PostgreSQL de revalidação (66,67%). Contagens determinísticas confrontadas com o código anterior e os testes atuais. A economia de tokens permanece uma projeção, sem comparação observada equivalente. A capacidade `metrics efficiency` calcula os percentuais pelo registro cumulativo.

KR publicou `shared/context-governance` revisão 1 e renovou `shared/integrated-execution-read` revisão 3. O catálogo explícito do monorepo também inclui `shared/deterministic-efficiency`, permitindo que OKE recupere esse aprendizado junto à demanda pertinente. Conciliação ampla de `shared/knowledge-reconciliation` permanece pendente, identificada explicitamente como indisponível enquanto suas fontes históricas divergem. Continuidade de todo o percurso assistido, consumo pelos demais componentes e homologação do Discovery Journal/Review seguem na matriz.

Referências `GOAL_001_CONTEXT_GOVERNANCE_EVIDENCE.json`, `GOAL_001_CONTEXT_GOVERNANCE_GATE_RECEIPT.json`, `GOAL_001_CONTEXT_GOVERNANCE_EFFICIENCY_RECEIPT.json`, `GOAL_001_CONTEXT_GOVERNANCE_KR_RECEIPT.json`, `DETERMINISTIC_EFFICIENCY_REGISTER.json`.


## GOAL - 001 — Discovery Journal e telemetria das descobertas (2026-12-18)

Core fonte 1.19.99 e Observability 1.0.22 reconciliados. O Journal aceita a saída estruturada explicitamente tipada, incluindo um documento JSON integral retornado como texto pelo executor, preservando a saída original. O envelope permanece limitado, exige autorização do host e revisão de privacidade pelo hash completo. Referências à mesma fonte compartilham a observação durante a captura, com nova autorização em cada execução. O cenário de três referências reduziu três observações para uma (66,67%), sem inferência de economia de tokens.

Teste com worker real do Forge, executor determinístico e schema PostgreSQL isolado confirmou captura persistida, um registro proposto, evidência verificada no manifesto, consulta repetível e ocultação da declaração quando a revisão de privacidade é retirada. A telemetria de propostas, recibos terminais e decisões persistidas apresenta metadados sem declarações nem motivos privados. A tabela editorial 210 não está provisionada nos bancos operacionais; a fonte é consultada somente quando disponível, preservando as demais métricas. Testes direcionados 29 aprovados e três PostgreSQL finais aprovados, zero falhas finais. A fixture inicial precisou informar revisões esperadas e escopo de escrita; a consulta inicial da tabela editorial ausente foi corrigida. Nenhum registro clínico ou de negócio foi alterado.

Evidências `GOAL_001_DISCOVERY_JOURNAL_EVIDENCE.json`, `GOAL_001_DISCOVERY_JOURNAL_EFFICIENCY_RECEIPT.json`, `DETERMINISTIC_EFFICIENCY_REGISTER.json`.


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

O OKE passa a fornecer evidência vigente para o ARP por uma regra declarada em `agent_resolution.rules[].knowledge` (`reference`, `terms`), sem conceder permissões ou substituir políticas de seleção. O registro é capturado como fonte obrigatória do manifesto, inclusive quando seu texto não integra o prompt, e revalidado antes do trabalho. Forge e Workspace comprovaram a regra real do monorepo; as filas técnicas e de prompts comprovaram rejeição de fonte alterada. As gerações de produto/plugin usam `--knowledge-record` para exigir registro revisado, com proveniência no manifesto. Impacto e validação reutilizam relatório PCE; arquitetura admite `--knowledge-review --knowledge-record <referência>` para verificar a revisão e a projeção. A cobertura corrente e os limites de vigência permanecem na matriz e no inventário. [Recibo operacional](<GOAL_001_OPERATIONAL_KNOWLEDGE_RUNTIME_RECEIPT.json>).


## Grafo funcional e observabilidade por Card e produto — 2026-12-18

Sub-requisitos 16.6, 44.3 e 44.4 validados com registros funcionais vigentes, consulta real de impacto no Workspace, agregados dos quatro bancos operacionais, trajetória real assistida e fixtures PostgreSQL de recibos conhecidos e desconhecidos. O gate Core 1.19.142 aprovou 548 testes, quatro skips, zero falhas; UI 1.4.154 verificou os quatro typechecks Web. O Registry possui 124 componentes, 243 relações e 25 fluxos. A cobertura é 98/104 (94,2%), 27/67 seções, 22/22 etapas integradas. Restam regressão integral, recuperação progressiva e fechamento documental. [Evidência](<GOAL_001_FUNCTIONAL_GRAPH_EVIDENCE.json>) · [Gate](<GOAL_001_FUNCTIONAL_GRAPH_GATE_RECEIPT.json>) · [Registros funcionais](<GOAL_001_FUNCTIONAL_GRAPH_FUNCTIONAL_KR_RECEIPT.json>).

## GOAL - 001 — Recuperação progressiva e conciliação de conhecimento (2026-12-18)

Core 1.19.150, UI 1.4.156 e Observability 1.0.31. Na prova PostgreSQL real descartável, a fila percorreu quatro tentativas correlacionadas: falha de verificação, nova tentativa com o agente principal, escalonamento de capacidade do modelo, especialista autorizado e intervenção ao atingir o limite. O proprietário de execução Workspace despachou a tentativa filha pelo contrato remoto e preservou a intervenção terminal. Os executores e o catálogo de modelos foram simulados, mantendo as filas, persistência e políticas reais.

O OAM passou 16 testes, incluindo a nova projeção de recuperação. As quatro projeções nativas foram exercitadas em PostgreSQL temporário, com três eventos por produto, filtro por identidade da execução, proteção de escopos e omissão de diagnóstico privado. A leitura autenticada das quatro origens também passou, com 29 dos 124 componentes ligados diretamente a eventos, 17 com eventos observados na janela, nove das 246 relações instrumentadas e sete com recibos observados. A recuperação ainda não teve evento operacional na janela consultada. O catálogo funcional dos quatro produtos foi revisado novamente, com 44 regras vigentes e revisão 14 nos quatro registros.

O comparador de eficiência aceita as unidades de observação já existentes e preserva redução indeterminada quando a baseline é zero. O registro completo de 27 medições passou; a comparação isolada da inicialização PostgreSQL observou 95,82% menos tempo (`18,43 s → 0,77 s`), sujeita à carga local. O CLI permanente de regressão captura o fingerprint das fontes, usa banco descartável em socket Unix e gera recibos por etapa. No primeiro reteste do Forge, 478 testes unitários e 16 OAM passaram, com uma falha de fixture de configuração do backup e três ocorrências de lint na tipagem do teste de recuperação. A fixture agora usa os dois arquivos de ambiente sintéticos e as projeções do teste foram tipadas e sincronizadas. A regressão integral está em execução.

Cobertura atual **99/104 (95,2%)** dos sub-requisitos, com cinco parciais e 100% da fila restante predominantemente determinística; 27/67 seções principais validadas e 22/22 etapas integradas. Ainda é necessário fechar a regressão, o relatório e as condições específicas das seções principais, inclusive a revisão de registros OKE com fontes alteradas. O checkpoint publicado é `main` / `a60c067`; as correções posteriores estão no checkout local.

[Evidência de recuperação](<GOAL_001_RECOVERY_EVIDENCE.json>) · [Matriz de instrumentação](<GOAL_001_OBSERVABILITY_INSTRUMENTATION_MATRIX.json>) · [Recibos funcionais](<GOAL_001_RECOVERY_FUNCTIONAL_KR_RECEIPT.json>).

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

## GOAL - 001 — Dependências de carregamento dinâmico (2026-12-19 UTC)

O dispatch do CLI passou a declarar carregadores preguiçosos com importações literais. Conferência do mapa anterior e atual preservou os 23 comandos e os 18 módulos distintos. O inventário integral passou de 9.984 para 10.002 relações, com 6.954 importações literais, 4.100 nós e zero ciclos ou violações de fronteiras revisadas. Os dois pontos de carregamento calculado observados em fontes fora de testes estão em `tools/orbit/runtime-health.mjs`, linhas 62 e 91, e exigem confirmação do caminho autorizado. O scanner registra localização sintática sem avaliar a expressão. O inventário focal e a análise de impacto reutilizam o mesmo scanner; o broker limita a resposta e o Workspace mostra a contagem no OAM. A economia determinística observada é a eliminação do mapeamento manual dos 18 destinos da tabela, sem medição de tokens efetivos.

Core 1.19.180 conciliado nos quatro runtimes. A prova do plugin real retornou os dois pontos calculados; a projeção do registro arquitetural com 125 componentes e 25 visões foi conferida por HTTP no Workspace. Testes 20/20 tooling e 3/3 executor Core, typecheck Forge e Web Workspace, compatibilidade dos quatro produtos, projeções e catálogos funcionais sem regras obsoletas. Evidência [GOAL_001_COMPUTED_DEPENDENCY_EVIDENCE.json](<GOAL_001_COMPUTED_DEPENDENCY_EVIDENCE.json>). A cobertura principal permanece 54/67, com o requisito 32 parcial por dependências indiretas, efeitos semânticos e homologação de promoção integral.

## GOAL - 001 — Orçamento de assistência textual genérica (2026-12-19 UTC)

Core 1.19.182, Observabilidade 1.0.33. As entradas textuais `complete` e `completeUntrustedText` agora compartilham o Token Budget Manager. `ORBIT_AI_ASSISTANCE_TOKEN_BUDGET` aceita o mesmo JSON de limites por execução e etapa (`assist-text` e `assist-untrusted-text`). `ORBIT_AI_ASSISTANCE_OUTPUT_RESERVE` configura a reserva de saída. A reserva padrão de até 512 respeita o limite configurado; sem política os limites permanecem ilimitados. A estimativa textual considera os bytes UTF-8 do envelope efetivamente entregue, e os bytes de imagens são registrados separadamente. A medição de tokens de imagem é dependente do provedor. A execução rejeita estimativa excedida antes de iniciar o provedor e exige intervenção se a medição configurada exceder limites ou for incompleta. Os recibos acumulam turnos e mantêm separados os tokens de entrada, cache e saída. As falhas de registro continuam isoladas da geração autorizada.

A migração aditiva 327 inclui um recibo JSONB no diário existente. O adaptador de persistência é compartilhado por Forge, Workspace e Rumo; as rotas OLX, facetas e WhatsApp encaminham o ator autorizado sem persistir conteúdo sensível. O OAM agrega os recibos por janela e respeita filtros. A prova em três bancos PostgreSQL descartáveis de esquema integral observou, em cada ambiente, três operações: uma bloqueada antes do despacho, uma medida, uma sem medição e bloqueada. O agregado registrou 40 tokens de entrada, 20 de saída e 10 de cache em provedor simulado; a linha histórica manteve ausência de recibo. A mesma sequência de três solicitações sintéticas reduziu despachos de três para dois, 33,33% de operações de provedor evitadas no cenário de limite. Não houve consumo adicional de IA real. A migração foi aplicada nos três bancos operacionais após conferir o ledger, sem outras migrações pendentes. Os quatro endpoints de saúde responderam.

Foram aprovados 15 testes de orçamento em Forge (um skip de perfil), 16 em Rumo, 20 testes de wrappers em Forge (um skip de perfil), 11 em Rumo, typechecks das APIs, compatibilidade das projeções e plano Core. [GOAL_001_ASSISTANCE_BUDGET_EVIDENCE.json](<GOAL_001_ASSISTANCE_BUDGET_EVIDENCE.json>). O requisito 20 permanece parcial pelos turnos independentes do Codex App Server interativo e homologação transversal. Cobertura principal 54/67 (80,6%).

## GOAL - 001 — Compactação determinística da assistência documental (2026-12-19 UTC)

Core 1.19.185. O subplugin OLX do Rumo declara explicitamente o perfil de assistência documental nos rascunhos de anúncio, sugestões de resposta e diagnóstico de operações. O Core seleciona sete parágrafos pertinentes do contrato canônico, preservando-os literalmente. A seleção exige runtime Rumo, chamada documental com ferramentas de execução desabilitadas e hash da versão revisada do contrato. Se a versão canônica mudar, as chamadas retornam automaticamente ao contrato integral. As demais assistências continuam usando a política integral, inclusive fluxos de engenharia e conciliação de Cards. O recibo de orçamento registra tipo de política, hashes do contrato e do texto entregue e respectivos bytes, sem persistir conteúdo protegido.

A fixture de provedor conferiu o envelope integral de 39.901 bytes e o reduzido de 4.056 bytes para a mesma instrução (62 bytes), redução de 89,83%. O contrato canônico tem 39.837 bytes e a política documental entregue tem 3.992 bytes. A medida representa bytes do contexto, sem inferência de consumo faturado ou qualidade de um modelo real. Os 21 testes Forge e 18 Rumo passaram com dois skips de perfil no Forge, incluindo a preservação do envelope integral e a verificação da entrega reduzida. A validação inicial de tipos apontou comparação incompatível de literais de runtime em um teste compartilhado; a correção conserva o skip apenas no perfil aplicável. Evidência [GOAL_001_DOCUMENT_POLICY_COMPACTION_EVIDENCE.json](<GOAL_001_DOCUMENT_POLICY_COMPACTION_EVIDENCE.json>). O requisito 21 permanece parcial em relação a compactações semânticas necessárias e respectivas evidências.

## GOAL - 001 — Orçamento de planejamento interativo e compatibilidade OAM (2026-12-19 UTC)

Core 1.19.186 e Observabilidade 1.0.36. O planejamento interativo via Codex App Server do Forge passa pelo TBM na etapa `interactive-planning`. A política de assistência já existente pode configurar limites dessa etapa. A estimativa inclui o contrato, a entrada e o histórico visível, sem inferir contexto interno do servidor. Os eventos `thread/tokenUsage/updated` são tratados como contadores cumulativos: a medição por turno só é calculada com baseline verificável, e uma baseline desconhecida permanece desconhecida. O total terminal é associado por hashes de thread e turno para recuperar a baseline em nova conexão. Valores inválidos ou reiniciados permanecem parciais ou desconhecidos. Categorias de raciocínio e escrita de cache são preservadas quando informadas pelo protocolo. Excesso observado no turno ativo solicita uma única interrupção; o recibo persistido não contém o texto da conversa.

A especificação JSON gerada pelo próprio executável configurado no Forge (Codex CLI 0.175.0) confirmou os campos do protocolo. A fixture de gateway verificou rejeição antes de `turn/start`, interrupção única, consumo observado e recibo sem conteúdo. O teste de OAM em PostgreSQL completo confirmou o agregado interativo e distinguiu medição pendente de bloqueio. A prova foi realizada com transporte simulado, sem chamada real de IA. A conclusão de um turno externo real e o escalonamento transversal permanecem pendentes no requisito 20.

O pipeline [50430050454](https://github.com/igorhaf/orbit/actions/runs/50430050454), do commit `1a3e146`, teve 38/39 etapas aprovadas; `forge-oam` apresentou uma falha no teste de filtragem e classificação. O helper havia passado a exigir colunas de metadados em uma relação que só fornecia `card_id` e `run_id`. A assinatura agora preserva consumidores anteriores e as fontes OAM completas solicitam explicitamente o filtro de assistência. Reexecução local em PostgreSQL descartável aprovou 18/18 testes OAM e o conjunto completo teve 30/32 aprovados, zero falhas e dois skips de perfil. O recibo oficial da falha e o hash do artefato foram preservados. [GOAL_001_INTERACTIVE_PLANNING_BUDGET_EVIDENCE.json](<GOAL_001_INTERACTIVE_PLANNING_BUDGET_EVIDENCE.json>).

## GOAL - 001 — Declaração de dependências por configuração de runtime (2026-12-19 UTC)

Core 1.19.187. O diagnóstico runtime-health reutiliza um contrato de caminhos de módulos compartilhado com o analisador. As duas chamadas calculadas observadas anteriormente têm cinco possíveis destinos existentes: módulo de equivalência de migrações dos quatro runtimes e modelo do registro Workspace. As arestas conservadoras incluem o tipo `configured-module`, distinto de importações literais na auditoria de ciclos. O impacto da alteração de `migration-equivalence.ts` selecionou `runtime-health.test.mjs` e mostrou a relação causal. Candidatos ausentes ou não autorizados permanecem sujeitos a revisão, e o broker limita as listas e sinaliza truncamento. A investigação manual de duas chamadas sem candidatos declarados passa a zero nesse inventário; isso não mede tokens reais.

O inventário atualizado contém 4.110 nós, 10.036 relações, 2.578 papéis classificados e zero ciclos ou violações de fronteiras revisadas. O diagnóstico operacional, por meio dos carregadores normais, confirmou os quatro serviços disponíveis, identidades válidas, bancos distintos, ledgers de migração alinhados e registro de produtos alinhado. O PSR permanece `NOT_VERIFIED` para promoção integral. Foram aprovados 23/23 testes tooling, os gates de compatibilidade, projeções, plano Core e a execução real do broker. [GOAL_001_CONFIGURED_MODULE_DEPENDENCY_EVIDENCE.json](<GOAL_001_CONFIGURED_MODULE_DEPENDENCY_EVIDENCE.json>). O requisito 32 ainda demanda interpretação semântica de efeitos comportamentais e homologação de promoção integral.

## GOAL - 001 — Separação das políticas puras de domínio (2026-12-19 UTC)

Core 1.19.188. As regras de exposição de capacidades de runtime, detecção de solicitações e resultados de código e políticas de integração foram extraídas para `domain/runtime-capabilities.ts`, sem importação de framework, banco ou infraestrutura. A fachada `execution/runtime-code-policy.ts` mantém as 18 funções públicas, os mesmos bloqueios, mensagens e exceções NestJS, além dos argumentos do adaptador Codex. A validação de identificadores foi extraída para `domain/identifiers.ts`; os módulos de domínio de seleção e roteamento de agentes deixaram de depender do módulo misto `security.ts`. A fachada anterior continua exportando os mesmos identificadores para os demais consumidores. Serviços de backup e registro de projetos usam diretamente as funções puras pertinentes. Os hooks de disponibilidade de plugins e estilos de acesso da UI foram revisados como apresentação, preservando o cliente API misto para investigação posterior.

A revisão de fontes canônicas registra 2.598 de 4.120 nós classificados, ante 2.578 de 4.110. São dez novos nós de módulos puros e dez projeções de dois módulos UI revisados, com 1.490 fontes observadas sem responsabilidade explícita agrupadas em 453 fontes distintas e 32 nós sem texto observado. Zero ciclos e violações de fronteiras revisadas. Os perfis Forge e Gastro aprovaram 27/27 testes cada, incluindo regras de capacidade, seleção de agente, roteamento, decisão de execução e backup. Os quatro typechecks passaram, assim como compatibilidade e projeções. [GOAL_001_DOMAIN_POLICY_SEPARATION_EVIDENCE.json](<GOAL_001_DOMAIN_POLICY_SEPARATION_EVIDENCE.json>). A regra funcional foi preservada, com referências de fonte atualizadas. O requisito 4 continua parcial por fontes mistas e adaptadores ainda sem auditoria completa.

## GOAL - 001 — Contadores de leitura e reaproveitamento no OAM (2026-12-19 UTC)

O Forge agrega sete contadores a partir de recibos persistidos válidos de inspeção de arquivos, inventário de dependências e plano de revisão OKE. O Workspace apresenta os rótulos dos contadores no painel existente. A prova operacional consultou o OAM autenticado na janela de 720 horas, retornando quatro fontes disponíveis, 19 eventos de ferramentas, 621 bytes lidos em três inspeções, 5.298 análises reaproveitadas de 7.626 (69,47%) e 622 observações reaproveitadas de 1.009 (61,65%). As contagens comparam o total de trabalho observado ao efetuado sem duplicação. Não houve chamada paga de IA. O teste de PostgreSQL descartável rejeitou medições inválidas e manteve o filtro de Card/run; 31 de 33 testes passaram, dois foram omitidos por perfil e não houve falhas. Lint focal e typecheck dos dois hosts passaram. I/O físico e custos de CPU por operação permanecem sem medição, de modo que os requisitos 42 e 43 continuam parciais. [GOAL_001_TOOL_RESOURCE_OBSERVATION_EVIDENCE.json](<GOAL_001_TOOL_RESOURCE_OBSERVATION_EVIDENCE.json>).

## GOAL - 001 — Equivalência de conhecimento e versionamento seletivo do PCE (2026-12-19 UTC)

Core 1.19.189. A consulta de consistência compara o material efetivo da cadeia histórica e do registro vigente, incluindo categoria, autoridade, afirmações ordenadas e referências de fonte e contexto, com hash canônico. Recibos puramente documentais de entrega podem mudar sem gerar nova revisão técnica quando esse material coincide. A evidência é calculada durante a leitura já autorizada do histórico OKE, e vinculada aos digests da baseline e do registro observado. Os manifestos capturados permanecem íntegros. Diferenças efetivas de referências ou afirmações exigem revisão autorizada; fonte indisponível bloqueia a conciliação. O Workspace exibe conteúdo equivalente quando comprovado.

Em PostgreSQL descartável, o fluxo real de serviço e migrações do Forge e do Workspace preservou duas vezes por host a versão de Desenvolvimento nas alterações de recibo; duas alterações efetivas por host avançaram de 1 para 3, mantendo Gestão e revisão-base em 1. Foram aprovados três testes de integração, vinte testes do host OKE, o gate completo do Core e os typechecks dos hosts. Os quatro catálogos permanecem sem regras obsoletas. O V15 apresentou zero discrepâncias e ações com quatro fontes OAM disponíveis; PSR ainda não verifica promoção integral. A interpretação semântica de textos distintos permanece uma lacuna do requisito 9. [GOAL_001_PCE_KNOWLEDGE_EQUIVALENCE_EVIDENCE.json](<GOAL_001_PCE_KNOWLEDGE_EQUIVALENCE_EVIDENCE.json>).

## GOAL - 001 — Context Compactor validado, modelo local e observabilidade (2026-12-19 UTC)

Core 1.19.191 e Observability 1.0.37. O compactor conserva a seleção normal e preenche apenas o orçamento restante com parágrafos opcionais de conhecimento autorizado. Primeiro aplica recorte lexical determinístico. Quando o recorte não encontra material útil e há capacidade, o ranking semântico declarado no catálogo seleciona trechos literais, com posições, hashes, modelo e vínculo ao contexto. O replay verifica a captura e não chama o modelo novamente. Regras obrigatórias, dependências, conteúdo estruturado e demais blocos já entregues são preservados. O cache de embeddings da compactação tem coleção própria, preservando as entradas de recuperação semântica.

A composição real do ContextBuilder com o E5 local e PostgreSQL descartável selecionou um parágrafo relevante, reduzindo o bloco de 955 para 181 bytes estimados (81,05%). O manifesto inteiro reduziu de 42.221 para 40.866 bytes estimados (3,21%). Foram duas requisições ao provedor local e zero no replay. O manifesto persistido e o SQL OAM registraram um bloco semântico e uma seleção semântica. A consulta autenticada ao OAM do Workspace retornou os quatro provedores disponíveis e 17 eventos históricos sem redução adicional. Os oito contadores incluem método, volumes e tentativas conhecidas. Passaram 27 testes do compilador, 32 de observabilidade/orçamento (dois skips por perfil), o Core integral, typechecks dos hosts e lint focal. O V16 apresentou zero discrepâncias e ações. O requisito 21 passou a VALIDADO, elevando a cobertura principal para 55/67 (82,1%). Os requisitos 42 e 43 ainda conservam lacunas de retenção e métricas específicas de outros componentes. [GOAL_001_CONTEXT_COMPACTOR_EVIDENCE.json](<GOAL_001_CONTEXT_COMPACTOR_EVIDENCE.json>).

## GOAL - 001 — Fila durável do Prompt Engine (2026-12-19)

O plugin `@orbit/prompts-source` 1.0.24 concentra o despacho dos comentários em `card-prompt-queue.ts`, consumido pelos hosts Forge, Workspace e Rumo. O acesso, a composição técnica, a seleção do provedor e a persistência do resultado continuam sob os contratos dos respectivos hosts. O despachante reúne chamadas simultâneas por cartão, usa lock consultivo não bloqueante, limita a preparação simultânea conforme o pool e libera a conexão ao registrar o run. A manutenção exclui trabalho ativo ou pausado e repete a varredura em cinco segundos. A chave persistida `orbit-comment:<id>` permite recuperar sucesso, pergunta pendente, cancelamento e erro sem relançar a execução. Os jobs legados recuperáveis conservam a retomada por antiguidade, sob lock.

Em uma comparação executável de 101 gatilhos concorrentes, a lógica de baseline iniciou 101 ciclos de despacho e a nova iniciou um (99,01% de redução nessa operação). A prova com PostgreSQL descartável confirmou sete cenários de concorrência, pausa, recuperação e liberação do lock. Quatro casos unitários passaram em cada um dos três hosts (12 execuções), os 14 testes de workers passaram, assim como lint e typecheck dos três hosts. Os gates de projeção, ciclos e fronteiras passaram. Não houve chamadas pagas em nenhuma dessas provas. A cobertura principal permanece 55/67 (82,1%), com o requisito 46 parcial pela homologação externa histórica do MCP e pelas rotinas de execução ainda pertencentes aos hosts. [GOAL_001_PROMPT_QUEUE_EVIDENCE.json](<GOAL_001_PROMPT_QUEUE_EVIDENCE.json>).

## GOAL - 001 — Histórico de recursos com retenção (2026-12-19)

O pacote `@orbit/observability-source` 1.0.39 passou a coletar RSS e CPU do processo, bytes físicos e lógicos de `/proc/self/io` no Linux, e contadores de cache de blocos do PostgreSQL. A tabela própria `runtime_resource_samples` recebe uma amostra por processo a cada cinco minutos, com chave de deduplicação, expiração de 30 dias e remoção em lotes de até 1000 registros por coleta. Os deltas exigem amostras conhecidas, monotônicas, do mesmo processo e dentro da janela, com distância máxima de quinze minutos. O histórico, cache de banco e I/O são globais por produto. As consultas por demanda, componente, agente e modelo não recebem essas medidas. As APIs são compatíveis com a ausência do histórico durante transições de versão.

A migration 328 era a única pendente nos quatro bancos e foi aplicada sem alterar tabelas de negócio ou auditoria. Os supervisores recarregaram as quatro APIs. A consulta autenticada confirmou HTTP 200 e histórico, I/O e cache nos quatro produtos, com nove amostras e quatro intervalos reais de I/O conhecido. O verificador permanente confirmou cobertura completa de histórico das quatro fontes. A fixture de PostgreSQL comprovou deduplicação, recuperação de deltas, ausência de atribuição global a Cartões, retenção e ciclo de vida. O teste integrado OAM aprovou 24/24 casos com esquema completo descartável. Os demais testes unitários, lint, typechecks e gates de ciclo, fronteira e projeção passaram. O cache de consultas por janela reuniu 101 solicitações concorrentes em uma leitura SQL, em comparação com uma leitura por solicitação sem cache. Isso representa 99,01% na operação equivalente, sem estimar economia de tokens.

O painel Workspace apresenta os contadores e histórico real. Os requisitos 42 e 43 continuam parciais por falta de métricas de recursos por operação, cache de recuperação e instrumentação de outros componentes. A retenção automática está restrita à tabela nova. A cobertura principal permanece 55/67 (82,1%). [GOAL_001_RUNTIME_RESOURCE_HISTORY_EVIDENCE.json](<GOAL_001_RUNTIME_RESOURCE_HISTORY_EVIDENCE.json>).

## GOAL - 001 — Consistência semântica e indícios comportamentais (2026-12-19)

O Core 1.19.195 passou a comparar afirmações normativas controladas do PCE sobre os registros imutáveis e vigentes de conhecimento. A equivalência exige a mesma ação literal, modalidade, ordem, categoria, autoridade e referências de evidência. Mudanças apenas de redação dentro da gramática preservam a revisão de Desenvolvimento. A proibição incompatível com uma ordem ou permissão para a mesma ação gera evidência de conflito, que acompanha os digests na revisão explicitamente autorizada. O provedor semântico é injetado por contrato opcional nos hosts de IA; relações de similaridade do E5 local são sugestões de revisão, não autorização de mudança. A confirmação de revisão não repete o provedor. Os testes PostgreSQL de Forge e Workspace comprovaram a equivalência sem nova revisão e o conflito com versão técnica e proveniência preservadas. A comparação local sintética recuperou os dois pares relacionados em um lote de cinco afirmações e reutilizou a resposta na consulta idêntica seguinte sem nova chamada.

O Diff Analyzer identifica mudanças de condições, retornos, tratamento de erros, chamadas, atribuições e controle assíncrono por AST, sem publicar expressões ou literais. Na análise focal final de nove arquivos, houve 52 símbolos modificados, 20 contratos afetados ou sujeitos a revisão, 30 implementações com indícios comportamentais e 16 sem classificação específica. O recibo foi autenticado e observado no OAM com oito contadores. O PCE consome o digest do impacto estrutural. Efeitos comportamentais complexos e promoção integral permanecem em revisão no requisito 32.

O requisito 9 passou a VALIDADO com evidência de equivalência e conflito normativo, decisão autorizada, propagação e rastreabilidade já comprovadas. Afirmações fora da gramática controlada permanecem sujeitas a revisão, com sugestão local opcional. A cobertura principal avançou para 56/67 (83,6%), com 104 sub-requisitos já registrados como validados. O gate final do Core passou, incluindo 572 testes aprovados, quatro omitidos por perfil e as fronteiras arquiteturais verificadas após injeção do provedor pelo contrato. [GOAL_001_SEMANTIC_CONSISTENCY_BEHAVIOR_EVIDENCE.json](<GOAL_001_SEMANTIC_CONSISTENCY_BEHAVIOR_EVIDENCE.json>).


## GOAL - 001 — Orçamento cumulativo de planejamento (2026-12-19 UTC)

O Core 1.19.196 estende a admissão do planejamento interativo no Forge com o histórico durável de tentativas por ator, projeto e thread. A primeira tentativa dispensa consulta histórica. Nas seguintes, uma consulta recupera consumo, reservas e baseline. Recusas pré-despacho ficam fora do acumulado. A reserva automática respeita o saldo e a gravação do recibo precede a chamada ao App Server. Turnos legados sem recibo e baselines indisponíveis impedem admissão quando o teto observado exige evidência completa. A validação focada aprovou 21 testes, com dois omitidos pelo perfil, e PostgreSQL 18 descartável confirmou cinco registros sintéticos com isolamento por escopo. A homologação com turno interativo do provedor externo permanece pendente, assim como escalonamento transversal. A cobertura principal permanece 56/67 (83,6%). [Evidência](<GOAL_001_INTERACTIVE_CUMULATIVE_BUDGET_EVIDENCE.json>).


## GOAL - 001 — Observabilidade de cache de recuperação (2026-12-19 UTC)

O Core 1.19.197 e a Observability 1.0.40 registram separadamente trabalho lexical e de embeddings, incluindo cache, latência, entradas e requisições. Os manifestos e as regras de autorização mantêm sua identidade determinística. A migração aditiva 329 está registrada nos quatro bancos locais. A prova com E5 local e PostgreSQL descartável demonstrou duas requisições na primeira recuperação e uma na repetição, dois trechos reaproveitados e nenhuma nova vetorização de passagem, com a mesma impressão digital. A recuperação lexical reaproveitou dois trechos sem nova tokenização. A retenção eliminou o recibo expirado e preservou os outros três. Foram aprovados 65 testes focados e 57 testes na regressão com banco descartável. Recursos por operação e demais fontes de telemetria continuam parciais; as métricas reais em dados de produtos ainda dependem de novas operações autorizadas. Cobertura principal 56/67 (83,6%). [Evidência](<GOAL_001_RETRIEVAL_CACHE_OBSERVATION_EVIDENCE.json>).


## GOAL - 001 — Execução compartilhada de prompts (2026-12-19 UTC)

O plugin Prompts 1.0.30 centraliza a admissão idempotente, a resposta, o cancelamento, o ciclo de execução, a coordenação, a revalidação contextual, a entrega, a captura de evidências, o streaming e a finalização. As quatro fachadas fornecem suas políticas e contratos de host. PostgreSQL 18 descartável e o coordenador real comprovaram duas admissões concorrentes com uma execução, pergunta e resposta na mesma sessão e dois manifestos, cancelamento anterior ao provedor e proteção contra gravações de worker antigo. Os dois lotes de 101 fragmentos foram registrados em duas gravações, com os 22 testes focados aprovados. O CI anterior apresentou falhas de lint dev/prod; a causa reproduzida localmente foi corrigida na ligação explícita do runId. A colaboração linear e a homologação MCP externo histórico continuam parciais. [Evidência](<GOAL_001_PROMPT_ENGINE_EXECUTION_EVIDENCE.json>).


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

Trello, Pluggy, Google Calendar, autorização Google, Microsoft Graph, Spider e os transportes OLX publicam metadados de tentativas sem depender do OAM na lógica de negócio. Cada host mantém os recibos no seu banco. Forge agrega fontes assinadas e o Workspace permite filtrá-las. Navegador OLX registra estado e duração, com contadores próprios. Autorização omite volumes sensíveis. URLs, corpos e credenciais ficam fora dos recibos. Perdas por capacidade, invalidez, encerramento e escrituras sem confirmação são agregadas em registros idempotentes de 30 dias. Relatórios ainda em memória podem ser perdidos em encerramento abrupto.

[Evidência](<GOAL_001_INTEGRATION_COVERAGE_EVIDENCE.json>) · [Recibo de conciliação](<GOAL_001_INTEGRATION_COVERAGE_KR_RECEIPT.json>).


## GOAL 001 — Configuração e persistência do Prompt Engine (2026-12-19)

As fachadas de Prompts compõem configuração transacional, histórico de Cards, anexos, perguntas, diagnóstico e adaptação de diretórios compartilhados. Defaults de usuário, quadro e Card são relidos sob lock para preservar patches independentes. A escrita e a atualização de etiquetas usam a mesma transação. As fachadas preservam a autoridade de acesso e as políticas de projeto. Workspace exige scaffold aprovado em products para novo projeto e protege os caminhos fixos. Gastro reaproveita a fila durável e conserva o bloqueio de ativação.

[Evidência](<GOAL_001_PROMPT_CONFIGURATION_EVIDENCE.json>) · [Recibo](<GOAL_001_PROMPT_CONFIGURATION_KR_RECEIPT.json>).

## 2026-12-19 · GOAL 001 · Análise de decisões e inventário

O analisador compara retornos puros de switch com seletores literais, queda entre casos e break local. Aceita referências const iniciais simples e usa os valores de um parâmetro finito como limites do outro. Duas entradas ilimitadas, efeitos externos e caminhos incompletos requerem revisão. Guardas após possível mutação têm escopo restrito ao operando avaliado. O inventário reutiliza uma árvore sintática na inspeção de tipos e reexportações por conteúdo e extensão.

Base `5ef5efa7`. Evidências em [GOAL_001_DISPATCH_EVIDENCE.json](GOAL_001_DISPATCH_EVIDENCE.json).

## 2026-12-19 · GOAL 001 · Portas de backup e propriedade dos ambientes

BackupService usa BACKUP_CONNECTIONS com useExisting para a instância de credenciais de cada host. BackupArchives.receive recebe o destino e as rotinas de transferência e validação. O adaptador verifica o par local ou cria uma área temporária, publica por links exclusivos e desfaz a primeira publicação se falhar a segunda. A autorização de proprietário e a identidade de anexos ficam no serviço. A seleção automática nas opções reutiliza a lista do mesmo proprietário durante a chamada.

Base `4b596485`. [Evidências](GOAL_001_BACKUP_PORTS_EVIDENCE.json).


### GOAL 001 · Contratos públicos de IA

AI_TEXT oferece catálogo e assistência de texto. AI_UNTRUSTED_TEXT entrega disponibilidade, catálogo e processamento de conteúdo não confiável. Prompts consome PromptExecutor para execução. O adaptador Codex mantém aliases anteriores. Gastro preserva sua composição sem IA ativa.

[Evidências de validação](GOAL_001_AI_PORTS_EVIDENCE.json)


### GOAL 001 · Retenção de recibos de recuperação

O armazenamento de recibos de recuperação lexical e semântica executa apenas o INSERT. O amostrador de recursos elimina observações vencidas em lotes limitados. Identidades e evidências de execução ficam fora dessa retenção.

[Evidências](GOAL_001_RETRIEVAL_RETENTION_EVIDENCE.json)


### GOAL 001 · CPU por operação de CLI

A telemetria de PSR, DA, OKE e KR aceita um par opcional de contadores de CPU em microssegundos. A CLI mede CPU própria antes da publicação. O Forge valida os dois campos e agrega apenas amostras conhecidas. O Workspace separa essas medições da CPU de API e do pico de RSS dos subprocessos.

[Evidências](GOAL_001_CLI_CPU_EVIDENCE.json)


### GOAL 001 · Memória e I/O por operação de CLI

No OAM, a CLI informa CPU própria, operações de I/O em Linux e pico de RSS até a publicação. O Forge soma CPU e I/O observados e seleciona o maior pico de RSS. Recibos anteriores participam da contagem de operações, com métricas ausentes fora da contagem de amostras conhecidas.

[Evidências](GOAL_001_CLI_RESOURCES_EVIDENCE.json)


### GOAL 001 · Reutilização do índice de conhecimento

A CLI valida as fontes antes de reaproveitar índice e projeção. O horário indexedAt representa a geração do índice. A verificação sem mudanças preserva esse horário e pode reparar apenas o SQLite se o carimbo, a política de escopo ou a projeção estiverem defasados. A consulta permanece restrita ao escopo autorizado.

[Evidências](GOAL_001_INDEX_REUSE_EVIDENCE.json)


### GOAL 001 · Atualização seletiva da projeção SQLite

A projeção SQLite reutiliza hashes de trechos após conferir o carimbo do índice anterior, a geração, o algoritmo e o escopo. A CLI relê os arquivos e compara os hashes de origem. Quando essa verificação falha, a projeção volta a verificar os trechos. Remoções e reclassificações continuam na transação do índice.

[Evidências](GOAL_001_INDEX_INCREMENTAL_EVIDENCE.json)


### GOAL 001 · Reaproveitamento de hashes no OAM

Os recibos de indexação do OKE podem incluir hashedIndexChunks e reusedIndexChunkHashes. A soma corresponde aos trechos projetados. O painel calcula reaproveitamento sobre os trechos dos recibos com ambos os valores conhecidos, incluindo zero medido.

[Evidências](GOAL_001_INDEX_HASH_OAM_EVIDENCE.json)


### GOAL 001 · Portas de conhecimento e compactação

A aplicação de recuperação e compactação recebe o motor lexical por contrato. A composição dos hosts fornece o adaptador lexical, o ranqueador semântico e a gravação de observações. A validação dos modelos está no domínio. Os nomes anteriores continuam disponíveis nas fachadas compatíveis.

[Evidências](GOAL_001_KNOWLEDGE_PORTS_EVIDENCE.json)


### GOAL 001 · Repositório de execução de prompts

CardPromptRunRepository concentra o bloqueio FIFO de cartão, a verificação de propriedade do worker e as gravações operacionais. A publicação de um comentário e a conclusão do prompt continuam na mesma transação.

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


### 2026-12-20 · Fronteiras de leitura de conhecimento e revisão arquitetural (§4)

Core 1.19.245. A operação de leitura e revalidação de registros versionados foi injetada via `KnowledgeRecordAccess` nas quatro raízes de composição, preservando a validação e o isolamento no adaptador de arquivos. A geração de autorização editorial usa contrato de leitura próprio; os recibos de orçamento de assistência pertencem à porta de IA. As regras determinísticas de cálculo nutricional foram movidas ao domínio do Rumo, com o catálogo TACO no adaptador e a interface existente preservada. A correção posterior removeu uma importação de tipo sem uso apontada pelo lint.

O inventário confirma 4.228 de 4.516 fontes classificadas (93,62%), com 288 fontes em 87 grupos restantes. Foram avaliados 14 grupos e eliminadas 21 ocorrências físicas incompatíveis (15 existentes e seis prospectivas), com gates de ciclos e fronteiras aprovados. O PostgreSQL 18 isolado comprovou recuperação de dependências, escopo de acesso, histórico, revogação e recusa de fontes desatualizadas em dois testes; 62 testes focados, quatro nutricionais e 15 testes de ferramentas passaram. Os quatro catálogos funcionais registram zero regras desatualizadas. Os 46 caminhos de propriedade foram revisados e a inspeção DSR V53 confirmou saúde local alinhada, zero divergências desejadas após recuperação da disponibilidade de leitura Gastro, com quatro fontes OAM disponíveis.

Evidências em `GOAL_001_KNOWLEDGE_ACCESS_EVIDENCE.json`, `GOAL_001_CURRENT_ARCHITECTURE_INVENTORY.json` e `GOAL_001_PROJECTION_DESIRED_STATE_V53.json`. A cobertura principal permanece 59/67 (88,1%).

Gate Core final aprovado com sete comandos, 596 testes aprovados e quatro ignorados, recibo atualizado. OKE revalidado com 29 registros vigentes e zero desatualizado, incluindo quatro catálogos funcionais. A nova inspeção OAM mantém quatro fontes disponíveis, 47 nós instrumentados, 29 observados e sete relações com recibos. Ativação e registros em `GOAL_001_KNOWLEDGE_ACCESS_ACTIVATION.json` e `GOAL_001_KNOWLEDGE_ACCESS_KR_RECEIPT.json`.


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

#### Associação operacional de projetos de planejamento (2026-12-20)

`tools/orbit/planning-map.mjs` concilia somente identidades e caminhos físicos verificados entre os projetos de IA de Workspace e Forge. A vinculação exige proprietário e caminho correspondente. A configuração explícita é publicada atomicamente mediante `--write`, após nova inspeção dos bancos. O gateway Forge (`plugins/codex-ide/project-map.ts`) valida o mapa e preserva autorização por projeto; em desenvolvimento, acompanha mudanças atômicas de configuração. PSR e DSR V57 inspecionam sua integridade. A sessão real sintética do Workspace concluiu pelo Forge, com recibo de telemetria OAM. Evidência `GOAL_001_PLANNING_MAP_ACTIVATION_EVIDENCE.json`. O provedor externo de recuperação histórica ainda precisa demonstrar consulta MCP em execução.

#### Compartilhamento de quadros e regras de Records (Core 1.19.253)

`application/board-membership.ts` usa a porta `ports/board-membership.ts`; `infrastructure/board-membership-store.ts` implementa a transação e o acesso à view de autorização. `domain/board-sharing.ts` concentra normalização e política de quadros especiais. A composição histórica em `boards/board-membership.ts` conserva as rotas e contratos dos quatro runtimes. `domain/record-rules.ts` concentra invariantes de registros e transições, sem dependência de HTTP ou Ajv; `plugins/records/rules.ts` adapta erros e schemas ao contrato existente. Dados e regras dos produtos foram preservados. Evidências em `GOAL_001_BOARD_RECORD_LAYER_EVIDENCE.json`.

#### Diff Analyzer, relocação e validação por múltiplos arquivos (2026-12-20)

O DA agrupa candidatos inequívocos de relocações de declarações nomeadas com assinatura e implementação idênticas. Continua exigindo revisão do contexto de importação, inicialização, vínculos e contratos. Local Tools 1.1.3 admite lista de até oito caminhos, e mantém o contrato anterior de caminho único; permite recuperar fila semântica agrupada através da validação determinística. A telemetria Forge persiste grupos, ocorrências e revisões evitadas, disponíveis no dashboard. Core 1.19.255 também completa a projeção da porta de autorização editorial no Workspace e o gate de dependências passa a rejeitar imports locais não resolvidos. Evidência `GOAL_001_DIFF_RELOCATION_EVIDENCE.json`.

#### Orçamento por projeto e escalonamento (Core 1.19.256)

O histórico técnico de limite cumulativo e evidências de capacidade usa a mesma revisão, projeto e faceta autorizados. O Model Router exige também a política de roteamento vigente antes de reaproveitar evidência de insuficiência. Em planejamento, as notificações cumulativas antecipadas são mantidas de forma limitada e atribuídas somente ao turno confirmado. Excesso observado solicita intervenção e impede classificar o resultado como aprovado. Prova real de seleção escalonada após evento de capacidade sintético, com provider usage observado; prova real de interrupção reconhecida pelo App Server e resultado local de erro por excesso. O protocolo configurado não oferece teto de saída por turno e pode publicar uso ao final. Evidência `GOAL_001_BUDGET_SCOPE_AND_ESCALATION_EVIDENCE.json`.


### 2026-12-20 — Validação do MCP histórico com Astra

Em PostgreSQL 18 e checkout descartáveis, o Prompt Engine histórico executou `gpt-6.3-astra` Low pelo Codex CLI 0.175.0 autenticado. O catálogo MCP autorizado foi consultado, mas o modelo respondeu indisponibilidade sem invocar `context.describe`. O OAM registrou abertura e encerramento, o checkout foi preservado e a repetição idempotente não chamou o provedor. Consumo observado de 61.605 tokens (61.468 de entrada, 40.907 em cache e 137 de saída). A tentativa preliminar a partir das fontes terminou antes do despacho por ausência do entrypoint JavaScript, corrigida utilizando o build existente. Ambiente descartável removido. A pendência §46 continua aberta; repetir a mesma configuração não agrega evidência. Recibo `GOAL_001_HISTORICAL_MCP_ASTRA_EVIDENCE.json`.


### 2026-12-20 — Segurança de execução por domínio e portas de host

Core 1.19.264 e Prompts 1.0.53 separam a política de identificação e remoção de material sensível, acesso a recursos por filesystem e adaptação do ambiente. Os casos de uso de execução, resolução de agentes, compilação de contexto, registro de projetos, recuperação de conhecimento e diagnóstico de ferramentas recebem capacidades por contratos explícitos. Os quatro hosts de Prompts fornecem o redator na composição; as quatro APIs injetam a mesma porta em ProjectRegistry. A fachada de compatibilidade preserva as operações e assinaturas de segurança. A avaliação intermediária da fachada como adaptador revelou 39 dependências entre aplicação e adaptador, eliminadas na versão final. O inventário passou de 4366/4627 para 4396/4652 fontes classificadas, de 81 para 80 grupos pendentes e de 261 para 256 ocorrências físicas. Fronteiras classificadas, ciclos e resolução de imports aprovados.

A suíte focal Forge aprovou 109 testes e ignorou um. O gate final aprovou sete comandos, 604 testes e quatro ignorados. A primeira execução focal exigiu TMPDIR=/var/tmp devido a um marcador Git externo em /tmp. A primeira tentativa do gate expôs três chamadas antigas da fachada Gastro, também presentes nas fachadas Rumo e Workspace, corrigidas e recompiladas. O ciclo transitório entre registro de projetos e contrato agregado de host foi substituído pelo token independente da porta. A validação preserva as políticas de autorização, caminhos, redação e escopo de IA. Não houve execução de modelo neste lote. Evidências `GOAL_001_EXECUTION_RESOURCE_SECURITY_EVIDENCE.json` e `GOAL_001_EXECUTION_RESOURCE_SECURITY_ACTIVATION.json`.


DSR V61 confirmou zero discrepâncias, saúde e mapa Workspace–Forge alinhados, 46 revisões de propriedade sem pendência e quatro fontes OAM disponíveis. A compilação do registro e das fachadas Prompts foi observada nos quatro runtimes. O gate registrou telemetria de aprovação, preservando os dados de negócio. Foram reconciliados 19 registros técnicos e quatro catálogos funcionais, com 29 registros vigentes e zero desatualizados. Recibo `GOAL_001_EXECUTION_RESOURCE_SECURITY_KR_RECEIPT.json`. A cobertura permanece em 60/67 requisitos (89,6%).


### 2026-12-20 — Medição do navegador Chromium por operação

Core 1.19.265 e Observability 1.0.61 instrumentam o navegador Chromium dedicado a publicações/edições Rumo OLX através de agregados de requisições e amostras de processos. O medidor limita concorrência e volume de leituras, não aguarda a coleta para concluir a operação e não captura URLs, cabeçalhos, corpos, credenciais ou identificadores de processo. Os campos aditivos federados preservam os contadores de resultado legados. A migração 338 foi aplicada pelo mecanismo versionado aos quatro bancos identificados, sem exclusão de dados de negócio. O coletor reaproveita a fila, deduplicação e retenção de 30 dias existentes.

A prova real local com Chromium, servidor HTTP descartável e PostgreSQL 18.7 observou 3 requisições, 2 conclusões, 1 falha controlada e 2 tamanhos conhecidos: 12 bytes enviados e 47 recebidos nos corpos medidos. Duas amostras CDP resultaram em 400.000 µs de CPU observada e 346.932 KiB de maior RSS agregado amostrado. Valores são observações do processo local, com CPU como limite inferior e RSS incluindo páginas compartilhadas. A migração preservou um recibo legado desconhecido, rejeitou duas alterações incoerentes e a projeção federada preservou o formato anterior dos quatro contadores de resultado. Nenhuma conexão OLX ou publicação real foi feita e nenhum evento sintético foi inserido nas bases operacionais. Login manual e checagem de sessão continuam fora dessa instrumentação.

Evidências `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_EVIDENCE.json` e `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_ACTIVATION.json`.


O gate Core aprovou sete comandos, 604 testes e quatro ignorados. A suíte direcionada da API aprovou 23 testes e ignorou 15 dependentes de banco; a prova descartável executou de fato SQL, Chromium e validação de contrato. Dez testes de métricas Web e typecheck Rumo aprovados. DSR V62 sem discrepâncias, quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes, 25 fluxos projetados e catálogo funcional sem regras desatualizadas. O OAM real não apresentou operação OLX na janela. Foram conciliados 15 registros técnicos e quatro funcionais (29 vigentes, zero desatualizados). Recibo `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_KR_RECEIPT.json`. A cobertura global continua 60/67 (89,6%).


### 2026-12-20 — Metadados de sessão OLX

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

O contrato compartilhado de transporte instrumenta Google Drive, CI GitHub/GitLab/Bamboo, certificados Alexa, Meta WhatsApp e USDA. A confirmação de fragmento 308 é uma resposta aceita do protocolo de upload; a confirmação integral continua exigindo tamanho e checksum. O download usa pipeline de streams e bytes gravados após sucesso, sem criar cópia do arquivo em memória. Recibos retêm HTTP, latência e volumes conhecidos até 999999999999 bytes; WhatsApp omite medidas de corpos e CPU. Certificado Alexa só é solicitado após validação da URL. A consulta USDA mantém prioridade determinística da TACO e usa rede apenas quando necessário. Nenhum endereço, conteúdo, credencial ou identidade integra os recibos. Evidências `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_EVIDENCE.json`, `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_ACTIVATION.json` e `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_KR_RECEIPT.json`.


### 2026-12-20 — Telemetria semântica e federação dos gateways (§42)

O observador HTTP do Core alcança a recuperação vetorial, a sugestão de agentes e o contexto dinâmico por composição explícita do host. O módulo de IA recebe o observador exportado pelo host; o mesmo contrato atende ao provedor de embeddings local e OpenAI, diferenciado por origem. Vetores e cardinalidade são validados antes de confirmar sucesso. O cache vetorial conserva a passagem por hash/modelo e não repete sua requisição quando compatível. Os gateways medem o tamanho do corpo assinado sem duplicar serialização e preservam autenticação, timeout e estados HTTP. O OAM associa componentes a produtos por contrato exaustivo, com política explícita para origens especializadas. Leituras do próprio OAM conservam a observação de disponibilidade e latência existente. Evidências `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_EVIDENCE.json`, `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_ACTIVATION.json` e `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_KR_RECEIPT.json`.


### 2026-12-20 — Camadas de integrações externas, webhooks e notificações (§4)

As integrações Dropbox e GitHub compartilham o caso de uso de autorização por estado OAuth e a porta de repositório com escopo do proprietário. Os adaptadores mantêm particularidades HTTP e OAuth de cada provedor. Webhooks e notificações usam regras de entrega, portas de filas, casos de uso e implementações PostgreSQL próprias. O host de execução recebe a porta de publicação de notificações, preservando a composição alternativa. A prova isolada valida consumo único do estado, isolamento, upserts, deduplicação, claims e retomada. As interfaces públicas e os contratos dos quatro runtimes permaneceram equivalentes. Não houve migração operacional nem operação externa real.

Evidências `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_EVIDENCE.json` e `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_ACTIVATION.json`.


### 2026-12-20 — Camadas de configuração e identidade visual de grupos (§4)

Configuração de ambiente: domínio contém grupos e validação de campos; a aplicação coordena alterações e referências, com porta para armazenamento API/web, catálogo de plugins, cofre e backup. O armazenamento usa os caminhos preexistentes no host e arquivos com modo 0600. Identidade visual de grupos: a aplicação usa portas de autorização, geração de token, DNS e persistência. Domínio contém validação do hostname e contraste, logo seguro e representação administrativa. A persistência mantém escopo de grupo, verificação condicional do mesmo domínio/token e auditoria. A resolução pública usa hostname confiável sobre HTTPS e domínio verificado de grupo ativo. O contrato público e a composição do host permanecem equivalentes, demonstrados em testes focais, arquivos descartáveis e PostgreSQL isolado.

Evidências `GOAL_001_SETTINGS_BRANDING_LAYERS_EVIDENCE.json` e `GOAL_001_SETTINGS_BRANDING_LAYERS_ACTIVATION.json`.


### 2026-12-20 — Diff Analyzer: destinos relativos por fonte e reaproveitamento de análise (§32)

O Diff Analyzer agrupa cópias idênticas por hash e relocações candidatas por declaração/corpo. Para as entradas detalhadas, o observador de vínculos relativos consulta caminhos conservadores de fontes TS/JS em cada ocorrência, incluindo possíveis arquivos index e substituições de extensão. A baseline é lida por blobs Git; o destino usa arquivos regulares com limites de análise e sem execução. A observação conta aliases com fontes iguais, alteradas, heterogêneas ou incompletas e exportações diretas observadas, sem presumir reexports, resolução dinâmica ou semântica equivalente. Os hashes de conteúdo são internos. A leitura por destino e a análise AST por hash/extensão são reaproveitadas. O broker de validação retorna os contadores e entradas delimitadas; Forge valida consistência dos contadores e o Workspace os exibe no OAM. Em caso de contrato remoto anterior, a observação preserva explicitamente contadores ainda não persistidos.

Evidências `GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json` e `GOAL_001_DIFF_MODULE_TARGET_ACTIVATION.json`.


### 2026-12-20 — Grupos e assistência de IA a cartões (§4)

O plugin de grupos coordena autorização e regras através de portas de acesso e persistência; o PostgreSQL mantém o mapeamento físico de Cofre, Cadernos e projetos e as consultas de membros, escopo e recursos. O adaptador registra as famílias nativas de autorização, com disponibilidade dos recursos por plugin. A criação de grupo e membro gestor é transacional. Movimentação de quadro confere a mesma origem e proprietário autorizados no UPDATE e recusa alteração concorrente antes de auditar e revogar. A assistência de IA a cartões compõe prompts e extrai sugestões com regras determinísticas; o caso de uso usa porta de modelo e host para autorização, configurações, skills e contexto vinculado. Sugestões de checklist são normalizadas uma vez, deduplicadas sob bloqueio curto por cartão e registradas integralmente por INSERT em lote, sem manter transação durante chamada ao modelo. Histórico de itens rejeitados/excluídos continua a impedir repetição. A prova PostgreSQL isolada com saída sintética confirma preservação e concorrência.

Evidência `GOAL_001_WORKSPACE_GROUP_AI_LAYERS_EVIDENCE.json`.


### 2026-12-20 — Camadas de Cloudflare Tunnel e Delivery versionado (§4)

Cloudflare Tunnel: a aplicação reconcilia estado, configuração e processo por portas distintas. O repositório adquire advisory lock PostgreSQL e retorna lease que grava configuração cifrada e identidade usando a sessão detentora. A perda da sessão destrói o lease e impede que a identidade atual seja sobrescrita pelo proprietário antigo. O manager de processo continua responsável pelo ciclo de vida, validação e observação do cloudflared. Delivery: a aplicação usa portas de autorização, configuração, persistência e handlers. O plano pré-validado é reconferido sob o lock do editor, snapshots são materializados em lote e execução e aprovação leem os snapshots em vez da definição mutável. A ausência de uma referência física invalida a execução antes de avançar. As transições persistem auditoria atomicamente. O redator resolve credenciais uma vez por resultado de step e não as retém entre resultados. Comandos, opções de bypass, gates e comportamento de autorização são comprovados em fixture isolada, sem homologar ambiente externo.

Evidência `GOAL_001_TUNNEL_DELIVERY_LAYERS_EVIDENCE.json`.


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

A fachada features.ts conserva a API. A execução recebe ExecutionFeaturePort via useExisting nos quatro hosts. O adaptador mantém aliases legados de e-mail e menções. Em PostgreSQL descartável com replay Git, quatro atribuições à Inbox passaram de 16 para 4 instruções, a ordenação de favoritos de 4 para 1 atualização, a leitura do estado de observação de 4 para 1 consulta e a de destinatários de 3 para 1. Resultados em `GOAL_001_FEATURE_SERVICE_LAYERS_EVIDENCE.json`. Não se inferem tokens dessas operações.

O Diff Analyzer compara a origem de reexportações nomeadas relativas por até oito saltos. A identidade do conteúdo da fachada pode ocultar uma mudança de origem. A análise não executa módulos e mantém os casos complexos em revisão. Ver `GOAL_001_WORKER_GUARD_ACTIVATION.json` para o recorte real e `GOAL_001_DIFF_NAMED_REEXPORT_EVIDENCE.json` para o cenário sintético.

## 2026-12-20 — Reexportações no OAM

O contrato opcional do Forge agrupa reexportações nomeadas, ciclos, limites atingidos, mudanças de origem e leituras físicas adicionais. O Workspace apresenta rótulos próprios. A ausência do conjunto em recibos antigos difere de zero observado. O registro `GOAL_001_DIFF_REEXPORT_OAM_ACTIVATION.json` identifica o evento e a janela observada. A confirmação foi programática, sem inspeção visual.

## 2026-12-20 — Camadas de telemetria e recursos do Rumo

No pacote orbit-observability, contract.ts reexporta os símbolos públicos. ports/observability.ts define tipos e identidade do protocolo, domain/observability.ts valida escopos e métricas e domain/component-evidence.ts define componentes e contadores. infrastructure/observability-queries.ts gera SQL e infrastructure/process-resources.ts lê CPU, memória e I/O do processo. A amostra global não se aplica a filtros específicos de Card ou componente. component-evidence.ts conserva os geradores SQL de evidências e reexporta o domínio. A integração validou 89 saídas SQL idênticas às da versão 1.0.67. Ver `GOAL_001_TELEMETRY_LAYERS_EVIDENCE.json`.


## 2026-12-20 · Goal 001 · Cards 1.2.25

As fachadas `packages/orbit-cards/src/cards-dependencies.ts` e `cards-succession.ts` preservam a API pública. Os casos de uso em `application/card-links.ts` recebem portas para acesso, auditoria, redação de dados sensíveis e transações. A captura de execução mantém a transação do chamador. UUIDs de vínculo são normalizados antes das verificações de duplicidade e autorreferência. A consulta recursiva limita a leitura a conflitos e à cadeia sucessora. O cálculo global de impacto ainda lê o grafo completo.

Evidências em `GOAL_001_CARD_LINK_LAYERS_EVIDENCE.json`, `GOAL_001_CARD_LINK_LAYERS_ACTIVATION.json` e `GOAL_001_CARD_LINK_LAYERS_KR_RECEIPT.json`.


## 2026-12-20 · Goal 001 · Origem de símbolos reexportados

Em `tools/orbit/diff-module-targets.mjs`, um nome pode atravessar listas de exportação, aliases locais importados e `export *`. A declaração explícita tem prioridade. Uma estrela não propaga o export default. Caminhos convergentes só confirmam a origem quando chegam ao mesmo arquivo e nome na mesma versão. Arquivos diferentes com bytes iguais, ramos inacessíveis, ciclos, namespaces e estouro de limites permanecem sem confirmação. São até oito arestas por ponto de importação, contando todos os ramos, com leitura Git em lote. A observação não comprova equivalência em execução.

Evidências em `GOAL_001_DIFF_BARRELS_EVIDENCE.json`, `GOAL_001_DIFF_BARRELS_ACTIVATION.json` e `GOAL_001_DIFF_BARRELS_KR_RECEIPT.json`.


## 2026-12-21 · Goal 001 · Core 1.19.302 · CMS e correio

Os pontos de entrada em `packages/orbit-core/src/plugins/cms.plugin.ts` e `mail/mail.service.ts` mantêm as contribuições e os exports. As regras em `domain/{cms,mail}.ts` e os casos de uso em `application/` usam portas independentes da persistência. Na conversão de correio em cartão, o PostgreSQL serializa a consulta e a criação por dono, provedor, conexão, tipo e identificador externo. Na fixture concorrente, oito pedidos retornaram o mesmo cartão. O provedor foi simulado. O bloqueio se limita ao caminho de criação.

O CMS troca o laço por associação em lote. Na fixture com cinco termos, um repetido, foram quatro vínculos e uma instrução INSERT em vez de cinco (80% menos instruções de associação). Uma referência inexistente reverteu conteúdo, histórico e termos. Omitir a lista preserva vínculos e enviar uma lista vazia os remove. O CMS permanece desativado no Forge, sem tabelas de conteúdo. A migração 225 é inerte e sua menção a 325 para CMS está desatualizada. Apenas o banco temporário recebeu o esquema histórico. A revisão agrupou 19 referências em 12 grupos e conciliou quatro catálogos e sete registros técnicos. Os 29 registros estão vigentes. Sem extrapolação para tokens.

Evidências em `GOAL_001_CMS_MAIL_LAYERS_EVIDENCE.json`, `GOAL_001_CMS_MAIL_LAYERS_ACTIVATION.json` e `GOAL_001_CMS_MAIL_LAYERS_KR_RECEIPT.json`.


## 2026-12-21 — Goal 001 · Prompt Engine (§46) validado

A CLI 0.175.0 pode oferecer MCP dentro de functions.exec. No Forge histórico, Luna Low localizou a ferramenta autorizada em ALL_TOOLS e devolveu o identificador ausente do prompt. O resultado exige instrução dirigida na prova e não estende as permissões do Rumo. Ver `GOAL_001_HISTORICAL_MCP_NESTED_EVIDENCE.json` (main, base d2c63cd9).


## 2026-12-21 — Goal 001 · Namespaces no Diff Analyzer

O DA usa o símbolo léxico para seguir um membro estático por namespace, com ponto ou chave literal. Escapes, chaves dinâmicas e múltiplos membros mantêm o ponto sem confirmação. A origem não prova equivalência funcional. Evidências em `GOAL_001_DIFF_NAMESPACE_EVIDENCE.json`, `GOAL_001_DIFF_NAMESPACE_ACTIVATION.json` e `GOAL_001_DIFF_NAMESPACE_KR_RECEIPT.json` (main, base d2c63cd9).


## 2026-12-21 · Goal 001 · Prompts 1.0.55 · Assistente WhatsApp

A versão 1.0.55 de @orbit/prompts-source distribui o assistente WhatsApp a Forge, Workspace e Rumo, respeitando instalação, ativação e contratos locais. O plugin delega para api/whatsapp.controller.ts, adapters/whatsapp.ts e application/whatsapp.ts com regras em domain, contrato em ports e SQL em infrastructure. As configurações só podem ser alteradas pelo responsável, inclusive em gravações simultâneas. Uma data futura de mensagem não abre a janela de resposta direta. Reservas e histórico são atômicos por operação, sem garantia de entrega externa exatamente uma vez.

Na base isolada, oito entregas duplicadas geraram uma entrada no histórico, a falha de histórico desfez a inclusão e quatro consumidores reservaram 23 lembretes distintos. Reservar dez lembretes passou de 13 comandos PostgreSQL para um, por contagem estrutural. Não foi medida economia de tokens.

Evidências em `GOAL_001_WHATSAPP_LAYERS_EVIDENCE.json`, `GOAL_001_WHATSAPP_LAYERS_ACTIVATION.json` e `GOAL_001_WHATSAPP_LAYERS_KR_RECEIPT.json`.


## 2026-12-21 · Goal 001 · Core 1.19.304 · Layouts de cartões

O Core compartilha os casos de uso de layout, facetas e impacto. O Workspace preserva a consulta ao catálogo do Forge e os metadados de compatibilidade do Gastro em adaptador e persistência locais. As demais APIs usam o catálogo local. A alteração de plugins e campos exige boards.write e falha sem serviço de autorização. Em PostgreSQL descartável, tanto no esquema inicial quanto no ampliado, dois escritores na mesma revisão resultaram em uma atualização aceita. O histórico preservou a decisão manual após sugestão de IA.

A decoração em lote indexa layouts e impactos por cartão e obtém os plugins uma vez. Nos quatro lotes sintéticos de 100 cartões, as chamadas a registry.list() caíram de 900 para quatro, com igualdade profunda dos resultados. A contagem de chamadas locais não estima tempo, consultas SQL ou tokens.

Ver `GOAL_001_CARD_LAYOUT_LAYERS_EVIDENCE.json`, `GOAL_001_CARD_LAYOUT_LAYERS_ACTIVATION.json` e `GOAL_001_CARD_LAYOUT_LAYERS_KR_RECEIPT.json`.

## 2026-12-21 — Goal 001 · Agentes operacionais em camadas

O adaptador Nest de Prompts mantém a entrada pública. A aplicação coordena a cadeia de agentes por portas. O domínio aplica as regras de seleção e orçamento. A persistência PostgreSQL condiciona a criação da etapa e a reserva à autorização vigente. A perda de autorização impede novos envios e encerra as etapas abertas. Uma requisição já recebida pelo provedor pode continuar.

Ver [evidências](GOAL_001_OPERATIONAL_AGENT_LAYERS_EVIDENCE.json), [validação](GOAL_001_OPERATIONAL_AGENT_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_OPERATIONAL_AGENT_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Sincronização pública OLX no Rumo

No Rumo, RumoOlxWorker coordena o temporizador e impede sobreposição local. ProcessOlxOperations usa portas do ledger, notificações, adaptador e armazenamento. PostgresOlxWorkerStore consulta a sessão apenas para publicar ou editar. Na leitura pública o adaptador recebe um objeto vazio. Respostas de publicação ou confirmação durante leitura são inconclusivas e geram alerta.

Ver [evidências](GOAL_001_OLX_WORKER_LAYERS_EVIDENCE.json), [validação](GOAL_001_OLX_WORKER_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_OLX_WORKER_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Múltiplos membros por namespace

O Diff Analyzer agrupa até oito membros estáticos por alias de namespace e declaração. Cada ponto tem até oito arestas compartilhadas entre os membros. Os ciclos e as obrigações de reexportação são independentes. Uma origem ausente ou ambígua impede confirmar o conjunto. Acesso dinâmico, transferência do namespace e excesso de membros invalidam a inferência. A identidade de origem não prova equivalência de comportamento. Ver [evidências](GOAL_001_DIFF_MULTI_NAMESPACE_EVIDENCE.json), [validação](GOAL_001_DIFF_MULTI_NAMESPACE_ACTIVATION.json) e [reconciliação](GOAL_001_DIFF_MULTI_NAMESPACE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Impacto em regras funcionais

O comando catalog --functional --verify agora retorna falha para regra desatualizada mesmo se o catálogo salvo já registrava a pendência. O campo ruleEvidenceChanged identifica divergência com a captura. reviewGroups reúne fontes alteradas ou indisponíveis por caminho e identifica cada regra por produto e ID. A verificação não altera os hashes. Em impact, functionalRuleImpact identifica as referências diretas e indiretas sem ler os corpos dos arquivos para essa associação. Inventários ausentes ou inválidos resultam em observação parcial. Ver [evidências](GOAL_001_FUNCTIONAL_RULE_IMPACT_EVIDENCE.json), [validação](GOAL_001_FUNCTIONAL_RULE_IMPACT_ACTIVATION.json) e [reconciliação](GOAL_001_FUNCTIONAL_RULE_IMPACT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Planejador em camadas

O Planejador mantém a entrada planner/planner.plugin.ts. O controlador encaminha a requisição ao adaptador Nest, que injeta no caso de uso o acesso aos quadros, a persistência e os serviços opcionais de IA e projetos. O domínio ordena blocos uma vez e calcula sete dias de janelas locais entre 9h e 18h, com pelo menos 30 minutos livres. Só aceita propostas para cartões conhecidos, com 15 a 480 minutos e contidas em uma janela. Ver [evidências](GOAL_001_PLANNER_LAYERS_EVIDENCE.json), [validação](GOAL_001_PLANNER_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_PLANNER_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Gestão de ambientes no Workspace

No Workspace, environment-management.ts mantém os quatro símbolos públicos. A API delega a EnvironmentRequests por meio dos adaptadores Nest. As portas isolam saúde, RAG, versões, provisionamento e Spider. Ações de aplicação aceitam apenas strings start, stop e restart. A entrada de projeto verifica listas de strings e o tipo de sourceJobId antes de encaminhar ao serviço. A camada de infraestrutura grava o relatório de compatibilidade com arquivo temporário exclusivo por chamada. Ver [evidências](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_EVIDENCE.json), [validação](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Material das sessões de prompts

Em Prompts 1.0.58, infrastructure/prompt-session-material.ts lê habilidades, agente, contexto e permissões em uma única versão da linha. Mantém separadas as projeções de seleção e escopo no manifesto. A revalidação volta a consultar a base. A leitura exclusiva do escopo permanece disponível para sessões sem rastreamento. Cada serviço mantém suas políticas de autorização e decide quando incluir comentários e imagens. Ver [evidências](GOAL_001_PROMPT_SESSION_MATERIAL_EVIDENCE.json), [validação](GOAL_001_PROMPT_SESSION_MATERIAL_ACTIVATION.json) e [reconciliação](GOAL_001_PROMPT_SESSION_MATERIAL_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Origem de exportações padrão

O Diff Analyzer acompanha o identificador de uma importação padrão ou nomeada e o acesso estático a um membro de namespace em export default, inclusive com parênteses e asserções de tipo. Reutiliza a busca relativa com limites por ponto e detecção de ciclos. Declarações de tipo ou ambiente sem implementação, acessos dinâmicos de namespace e colisões observadas exigem revisão. O valor exportado pode depender da ordem de inicialização. Ver [evidências](GOAL_001_DIFF_DEFAULT_ORIGIN_EVIDENCE.json), [validação](GOAL_001_DIFF_DEFAULT_ORIGIN_ACTIVATION.json) e [reconciliação](GOAL_001_DIFF_DEFAULT_ORIGIN_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Camadas editoriais do Forge

O Forge mantém as entradas HTTP da Adope nos plugins e as regras em domain/adope e domain/adope-home. Os casos de uso dependem de portas para agenda, contatos, publicações e edição da página inicial. O repositório de edição bloqueia a linha, aplica a transformação da seção e grava histórico e revisão na mesma transação. A validação da referência iClinic em domain/iclinic-demand exige fonte reconhecida para a categoria observada. Ver [evidências](GOAL_001_FORGE_EDITORIAL_LAYERS_EVIDENCE.json), [validação](GOAL_001_FORGE_EDITORIAL_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_FORGE_EDITORIAL_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Acesso a tarefas e auditoria de tipos de cartão

Rumo compara o quadro autorizado com o da tarefa lida e com o da linha bloqueada. As permissões de leitura são reutilizadas somente dentro da mesma consulta do assistente. O Workspace restringe a leitura pelo identificador do quadro quando informado. A auditoria compara as duas capturas e o conteúdo antes de enviar ao Forge apenas os itens sem auditoria válida. A transação serializável revalida o lote. Um cartão com tipo preservado pode contar também como pendência semântica no resumo do quadro. Ver [evidências](GOAL_001_CARD_ACCESS_LAYERS_EVIDENCE.json), [validação](GOAL_001_CARD_ACCESS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_CARD_ACCESS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Contagem local de tokens e assistência documental

A política documental restrita ao Rumo caiu de 8.013 para 1.046 tokens após incluir as restrições atuais do Context Bridge e revisar a assinatura do contrato. Continua obrigatório manter MCP vazio em produtos assistivos. O contrato integral permanece para escopos não elegíveis e volta automaticamente se o texto canônico mudar. Ver [evidências](GOAL_001_DOCUMENT_TOKEN_AUDIT_EVIDENCE.json), [validação](GOAL_001_DOCUMENT_TOKEN_AUDIT_ACTIVATION.json) e [reconciliação](GOAL_001_DOCUMENT_TOKEN_AUDIT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Marketplace e chat OLX no Rumo

No Rumo, MarketplaceCards valida o acesso ao quadro. A edição bloqueia vínculo, anúncio e produto para capturar o histórico. A transição verifica anúncio e estado esperado. A negociação exige o mesmo vínculo. O chat reserva e lê o rascunho em um único comando. Uma disputa perdida também retorna 404, onde antes a corrida entre leitura e escrita podia retornar 409. O desfecho de rede ambíguo exige conciliação manual e aceita somente sent ou not_sent com confirmação explícita. Ver [evidências](GOAL_001_MARKETPLACE_CHAT_LAYERS_EVIDENCE.json), [validação](GOAL_001_MARKETPLACE_CHAT_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_MARKETPLACE_CHAT_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Conferência das execuções e eventos

Execute `node tools/orbit/architecture/check-goal-coverage.mjs` na raiz para conferir a consistência dos arquivos históricos. Com `--live-bindings`, o verificador consulta o Forge usando o ator de bootstrap. A consulta falha se o serviço estiver indisponível ou se as identidades divergirem. O recibo de vinculação só aceita um evento para cada identificador solicitado, com data e relação temporal consistentes. Ver [evidências](GOAL_001_RUN_CORRELATION_EVIDENCE.json), [validação](GOAL_001_RUN_CORRELATION_ACTIVATION.json) e [reconciliação](GOAL_001_RUN_CORRELATION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Calendário e vínculos com cartões

O calendário grava visibilidade, seleção, padrão e preferências de espelhamento em uma transação. As escolhas do padrão por esse serviço são serializadas por proprietário. Campos omitidos preservam o valor anterior. Um destino pode ser limpo explicitamente se a criação automática estiver desativada. Uma falha ao criar o vínculo desfaz a inclusão do cartão. A consulta de disponibilidade exclui provedores desativados. Sincronizações externas só ocorrem após a confirmação local e podem falhar separadamente. Ver [evidências](GOAL_001_CALENDAR_LAYERS_EVIDENCE.json), [validação](GOAL_001_CALENDAR_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_CALENDAR_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Projeções de tokens por projeto

Para reproduzir a simulação, use `node tools/orbit/cli.mjs metrics efficiency --spec "Data Doc/GOAL_001_PROJECT_TOKEN_SCENARIOS.json"` ou localEfficiency do Forge com a mesma referência. Em tokenScenarios, cada shares[].measurement identifica uma medição de tokens observada com base positiva. Informe em percent a participação de cada bloco sem sobreposição no consumo original inteiro, incluindo saída. A soma das parcelas tem limite de 100%. O sistema soma as reduções proporcionais e desconta overheadPercent em pontos percentuais do consumo original. O restante permanece constante. Os resultados com basis scenario representam projeções por 100 tokens. As parcelas de 30%, 40% e 50% são hipóteses para planejamento. Produzem 25,87%, 34,49% e 43,12% de redução. No cenário intermediário, 5% de consumo adicional reduzem o ganho para 29,49%. Para calibrar, registrar entradas, saídas, cache e repetições para tarefas equivalentes com e sem compactação, com o mesmo critério de aceite. Consulte [cenários](GOAL_001_PROJECT_TOKEN_SCENARIOS.json).

## 2026-12-21 — Goal 001 · Google Calendar e Outlook

O espelhamento de calendários valida provedor, conexão, titular e agenda. A estratégia por série reutiliza cartões dentro da mesma fonte. Cada ocorrência registra o cartão no evento e no recurso externo. A estratégia por ocorrência mantém cartões separados. O estado do evento e os vínculos locais são gravados juntos. A proteção não reverte efeitos já realizados pelo provedor. Uma colisão de identificadores externos entre agendas da mesma conexão interrompe a nova gravação para preservar o vínculo anterior. Não houve reparo retroativo de dados. Ver [evidências](GOAL_001_CALENDAR_MIRROR_EVIDENCE.json), [validação](GOAL_001_CALENDAR_MIRROR_ACTIVATION.json) e [reconciliação](GOAL_001_CALENDAR_MIRROR_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Sessões de prompts e fila de comentários

A preparação da sessão resolve modelo, esforço e projeto de forma independente na ordem retomada, comentário, cartão, padrões de quadro, projeto e usuário, conforme os campos disponíveis. O projeto é consultado pelo titular. Para comentários salvos o sistema verifica autoria, rótulo e execução anterior. A inclusão na fila confere novamente o cartão e o autor e respeita a transação do chamador. Um pedido concorrente que perde a reserva recebe conflito 409. Só o vencedor solicita o início da fila. Ver [evidências](GOAL_001_PROMPT_SESSION_LAYERS_EVIDENCE.json), [validação](GOAL_001_PROMPT_SESSION_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_PROMPT_SESSION_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Cartões vinculados a registros

A abertura do cartão verifica a revisão sob bloqueio e grava quadro, vínculo e fases em uma transação. Forge e Workspace exigem projectEnvironmentId na contribuição do plugin ao criar um quadro de registro. Gastro e Rumo preservam seu esquema. A leitura aplica permissões do registro e da referência de título. A chave de operação é única por quadro. O checklist preserva ordem e repetições em uma inserção em lote. Na barra lateral clínica a fila considera o dia em Recife. Prontuários de outra unidade são descartados antes de projetar títulos ou possíveis duplicidades. Ver [evidências](GOAL_001_RECORD_CARDS_LAYERS_EVIDENCE.json), [validação](GOAL_001_RECORD_CARDS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_RECORD_CARDS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Agenda e unidades do Gastro

O Gastro sugere horários sem reservar. A duração da disponibilidade profissional tem precedência quando válida. A busca de 31 dias ordena intervalos e avança até o primeiro minuto livre após conflitos, preservando fuso, expediente e almoço. A administração de unidades exige ROOT. A lista compara o escopo de acesso com o UUID em texto e a reposição de papéis é atômica. As exclusões de categoria ou conta vinculada retornam conflito para SQLSTATE 23001 e 23503. Ver [evidências](GOAL_001_GASTRO_AGENDA_UNITS_EVIDENCE.json), [validação](GOAL_001_GASTRO_AGENDA_UNITS_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_AGENDA_UNITS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Estoque do Gastro

A entrada de estoque aceita o mesmo código de lote com a mesma validade civil. Outra validade gera conflito. O bloqueio por grupo e chave de operação normaliza a caixa do UUID. A repetição com o mesmo conteúdo retorna o movimento existente sem novo crédito. A saída respeita o saldo do produto e do lote. A alteração de unidade ou de controle de lote consulta o histórico sob bloqueio do produto. Ver [evidências](GOAL_001_GASTRO_INVENTORY_EVIDENCE.json), [validação](GOAL_001_GASTRO_INVENTORY_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_INVENTORY_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Relatórios do Gastro

O painel de agenda do Gastro exige leitura de relatórios. As faixas etárias exigem também leitura clínica tanto na coleta como na entrega e mantêm a supressão de grupos menores que cinco. A indicação de pacientes exige ambas as permissões até a entrega. As opções de profissionais ativos são lidas em lotes de até 20, dentro do limite anterior de 500 candidatos. Registros de outro Grupo ou tipo não são projetados. Ver [evidências](GOAL_001_GASTRO_REPORTS_EVIDENCE.json), [validação](GOAL_001_GASTRO_REPORTS_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_REPORTS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Catálogo OLX do Rumo

O catálogo OLX do Rumo aceita apenas disponibilidade textual prevista e rejeita a repetição de UUIDs de imagens mesmo com grafia em caixas diferentes. A prontidão compara as imagens selecionadas às do mesmo proprietário e produto, respeita a disponibilidade e os limites de quantidade e tamanho. A mediana regional de preços pedidos considera os últimos 90 dias, exclui anúncios próprios e condições explicitamente diferentes. A consulta de prontidão não publica o anúncio. Ver [evidências](GOAL_001_RUMO_OLX_CATALOG_EVIDENCE.json), [validação](GOAL_001_RUMO_OLX_CATALOG_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_OLX_CATALOG_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Spider do Forge

O Control do Forge exige evidências aprovadas do mesmo rastreio para aprovar uma demanda observada. Aprovações operacionais concorrentes geram uma decisão e um evento. A paginação de trabalhos preserva a precisão do horário no PostgreSQL. O cursor numérico dos eventos circula como texto. Ao gerar rascunhos, o Spider revalida o acesso de escrita e confere as fontes do contexto pela identificação, data de coleta e estado de revisão. Se uma fonte tiver mudado, o lote não é gravado. Rascunhos permanecem sujeitos à revisão humana. Ver [evidências](GOAL_001_FORGE_SPIDER_EVIDENCE.json), [validação](GOAL_001_FORGE_SPIDER_ACTIVATION.json) e [reconciliação](GOAL_001_FORGE_SPIDER_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Assistente do Rumo

No Rumo, a leitura das mensagens de uma conversa especializada exige acesso atual ao módulo correspondente. O assistente recusa tipos desconhecidos. Os metadados da lista permanecem restritos ao proprietário. O vínculo entre proprietário, conversa, tipo e chave do agente fica no turno e condiciona a gravação das mensagens. Ver [evidências](GOAL_001_RUMO_ASSISTANT_EVIDENCE.json), [validação](GOAL_001_RUMO_ASSISTANT_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_ASSISTANT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Nutrição do Rumo

O Rumo exige origem textual e confirmação explícita para registrar inferências nutricionais de IA. Cada gravação de dados pessoais confere o consentimento no PostgreSQL. A revogação mantém a opção de apagar os registros próprios. A consulta do assistente registra a pausa de uma pergunta por vez, sem duplicar a mesma pergunta em chamadas concorrentes. O painel mantém o histórico completo dentro dos limites existentes. Ver [evidências](GOAL_001_RUMO_NUTRITION_EVIDENCE.json), [validação](GOAL_001_RUMO_NUTRITION_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_NUTRITION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Finanças do Rumo

A conciliação financeira compara valores opostos em contas distintas do mesmo item e moeda, em até 24 horas e com indicação de transferência em uma das descrições. Uma janela ordenada por valor absoluto e tempo substitui a comparação de todos os pares. A suíte reproduz a regra anterior em 600 transações sintéticas. O contexto usa a revisão mais recente de cada informação declarada enquanto válida. O processamento de eventos usa a carga cifrada já obtida na seleção da fila. Ver [evidências](GOAL_001_RUMO_FINANCE_EVIDENCE.json), [validação](GOAL_001_RUMO_FINANCE_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_FINANCE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Financeiro do Gastro

Duas solicitações simultâneas de transferência com a mesma chave geram uma transferência e um evento de auditoria. O reenvio preserva os nomes das contas registrados na transferência, mesmo após renomeação. Ver [evidências](GOAL_001_GASTRO_FINANCE_EVIDENCE.json), [validação](GOAL_001_GASTRO_FINANCE_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_FINANCE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Plugin clínico do Gastro

A agenda valida a jornada local nos quatro fusos configuráveis de Noronha, São Paulo, Manaus e Rio Branco. Horários adjacentes ao almoço podem ser aceitos. Sobreposição, mudança de dia local e disponibilidade inválida impedem agendamento. A validação consulta o contrato de registros do Core com bloqueio por profissional. Ver [evidências](GOAL_001_GASTRO_CLINIC_EVIDENCE.json), [validação](GOAL_001_GASTRO_CLINIC_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_CLINIC_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Serviço de voz no Core 1.19.312

Na Alexa, skill e ID de pedido identificam a reserva. O proprietário e o hash do conteúdo precisam coincidir para repetir a resposta. Uma execução em andamento devolve aviso e uma falha registrada devolve a mensagem segura. Consultas de conversa e resultado verificam também o falante. Ver [evidências](GOAL_001_ALEXA_VOICE_EVIDENCE.json), [validação](GOAL_001_ALEXA_VOICE_ACTIVATION.json) e [reconciliação](GOAL_001_ALEXA_VOICE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Git no Core 1.19.313

A leitura do projeto Git verifica a titularidade antes de consultar repositório padrão, repositórios, destinos, colunas e vínculos. Operações de cartão continuam verificando acesso ao quadro e projeto. A integração gerenciada mantém os controles de escrita e publicação. Ver [evidências](GOAL_001_GIT_STORE_EVIDENCE.json), [validação](GOAL_001_GIT_STORE_ACTIVATION.json) e [reconciliação](GOAL_001_GIT_STORE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Records no Core 1.19.314

A operação de Records adquire o bloqueio da chave por espaço, plugin, ator e operação. A repetição exige o mesmo hash e abre a resposta protegida após liberar a transação. A desativação do plugin antes da gravação provoca reversão. O serviço aplica a visibilidade do ator também ao resultado reutilizado. Ver [evidências](GOAL_001_RECORD_STORE_EVIDENCE.json), [validação](GOAL_001_RECORD_STORE_ACTIVATION.json) e [reconciliação](GOAL_001_RECORD_STORE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Inicialização e retenção

O Diff Analyzer sinaliza mudanças em valores padrão mesmo com corpo idêntico. O campo implementationChanged continua descrevendo a implementação, enquanto behaviorStatus pode indicar efeito na assinatura. moduleBindings marca vínculos com potencial de execução e ignora importações exclusivamente de tipos explícitos. A emissão depende do compilador. O OAM distingue a janela de consulta do prazo de descarte físico por lotes. Ver [análise](GOAL_001_DIFF_INITIALIZATION_EVIDENCE.json), [validação](GOAL_001_DIFF_INITIALIZATION_ACTIVATION.json), [conciliação](GOAL_001_DIFF_INITIALIZATION_KR_RECEIPT.json) e [retenção](GOAL_001_RETENTION_BATCH_EVIDENCE.json).

## 2026-12-21 — Goal 001 · Retenção de perdas de telemetria

A limpeza física do diário SQLite remove até 10.000 perdas a cada ciclo. A leitura do coletor seleciona apenas entradas com data igual ou posterior ao corte UTC de 30 dias. O mesmo limite vale para relatórios em memória. Um acúmulo de entradas antigas não deve atrasar nem contaminar a entrega de registros válidos. Ver [análise](GOAL_001_LOSS_RETENTION_EVIDENCE.json), [validação](GOAL_001_LOSS_RETENTION_ACTIVATION.json) e [conciliação](GOAL_001_LOSS_RETENTION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Correlação de execuções assistidas

Para consultar recibos assistidos localmente, use `node tools/orbit/cli.mjs architecture-run inspect --run-id <uuid> --actor-bootstrap --assisted` com acesso autorizado ao Workspace. Após a conferência pelo gateway, o comando abre uma transação de leitura. O campo modelReceiptMatched compara o recibo com o manifesto e a seleção, budgetRecorded indica política registrada e authorizedResponses conta respostas emitidas após autorização. unverifiedDeliveries indica entrega sem confirmação. Um valor ausente em versões antigas não prova que a operação não ocorreu. Ver [análise](GOAL_001_ASSISTED_BINDINGS_EVIDENCE.json), [validação](GOAL_001_ASSISTED_BINDINGS_ACTIVATION.json) e [conciliação](GOAL_001_ASSISTED_BINDINGS_KR_RECEIPT.json).

## 2026-12-22 — Goal 001 · Histórico de conhecimento

Em packages/orbit-core/src/execution/knowledge-record-host.ts, 45 das 151 revisões de shared/deterministic-efficiency excediam o limite de documento comum. A cadeia tem limite agregado de 16 MiB e 4096 revisões. O acesso aos recursos de desenvolvimento continua restrito. Ver [análise](GOAL_001_RECORD_HISTORY_EVIDENCE.json), [validação](GOAL_001_RECORD_HISTORY_ACTIVATION.json) e [conciliação](GOAL_001_RECORD_HISTORY_KR_RECEIPT.json).

## 2026-12-22 — Goal 001 · Seleção de registros no contexto

A preparação de candidatos e a resolução de agente informam a revisão conferida ao ProjectRegistry. A leitura ampliada exige caminho compatível e hash bruto coincidente. Na revalidação, a revisão precisa seguir vigente. A seleção explícita de arquivo continua limitada a 64.000 bytes. Ver [análise](GOAL_001_RECORD_SELECTION_EVIDENCE.json), [validação](GOAL_001_RECORD_SELECTION_ACTIVATION.json) e [conciliação](GOAL_001_RECORD_SELECTION_KR_RECEIPT.json).


## GOAL 003 V4 · P01 — Atualidade de shared/integrated-run-result (2026-12-23)

A revisão OKE 37 foi preservada e encadeada pela CLI KR oficial em nova revisão 38 (`bc1772aa0fbdca4662c162ca68b1ce4cf7d627cd93a359e740824da2e17241af`). As 20 fontes anteriores inalteradas foram reutilizadas por hash; `tools/orbit/architecture/integrated-evidence.mjs` e `.test.mjs`, acrescentados depois da revisão histórica, passaram pela suíte focal (25/25). O recibo `GOAL_001_ASSISTED_REVIEW_EVIDENCE.json` foi mantido como contexto: confirma emissão de `context.describe`, uma entrega não verificada e nenhuma resposta observada de `knowledge.search`; não sustenta consumo dessa ferramenta. O plano pós-reconciliação reporta 28 registros atuais, um stale no grupo não relacionado `shared/knowledge-reconciliation` (README) e zero indisponíveis. Esse outro grupo não foi aprovado nem alterado por P01.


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


### 2026-12-23 — P12 observabilidade de gateways parcial

Consulta OAM autorizada de 24 horas confirmou quatro fontes disponíveis, mas zero amostras de componente e zero conexões; ausência de observação não é saúde. O preflight local não substitui probe de gateway/túnel. Fixtures de Cloudflared são sintéticas; uma integração PostgreSQL falhou por senha cliente não textual. Sem túneis, publicação ou mudanças DNS. Retomar com amostras OAM atuais autorizadas e configuração de senha válida para PostgreSQL isolado. Evidências: `GOAL_003_MODULAR_V4/P12_EVIDENCE.json`.


### 2026-12-23 — P13 transporte administrativo de credenciais (parcial)

Core 1.19.321 reaplica referências do Cofre após falha HTTP, valida ROOT ativo e versão de sessão, preserva campos de plugin sem suporte a referências e emite recibos de origem sanitizados. A fixture HTTP/PG isolada comprovou 401/403, recusa administrativa, 503, quatro cadernos após duas repetições, backup 0600 criptografado e recuperação de arquivo secundário; 14 recibos de origem coincidem com respostas HTTP do destino. Auditoria do destino comprovada. R19 requer ainda prova de idempotência na janela COMMIT → primeira substituição de arquivo e correlação operacional dos recibos no OAM. Ver `GOAL_003_MODULAR_V4/P13_RELATORIO.md`, `P13_EVIDENCE.json` e `P13_KR_RECEIPT.json`.


### 2026-12-24 — P14 saúde de sessão OLX parcial

A fonte OAM Rumo respondeu em 107 ms, mas retornou zero eventos na janela de 24 h. Preflight local não verifica saúde externa. Fixture atual passou 5 casos e ignorou 1, cobrindo expiração, desconhecido, aviso, privacidade e filtro OAM com dados sintéticos. Hash histórico da implementação de sessão coincide, mas a ausência histórica de sessão não prova estado atual. R20 aguarda evento OLX atual ou leitura autorizada de sessão; sem login, publicação, mensagens, cookies ou CAPTCHA. Ver `GOAL_003_MODULAR_V4/P14_RELATORIO.md` e `P14_EVIDENCE.json`.


### P15 — validade de catálogo, KR e projeções

O verificador pode confirmar projeção de Architecture Registry de 25 fluxos após regeneração determinística. Isso não comprova saúde operacional: em P15, OAM tinha fontes disponíveis, mas zero eventos/métricas/componentes. `catalog --functional --verify` identificou divergência de fingerprint em dev; review-plan encontrou 15 stale, preservados como pendência. Consulte `GOAL_003_MODULAR_V4/P15_EVIDENCE.json`.


### P16 — decisão de encerramento do GOAL 001

O status final não é PASS: cobertura recalculada em 62/67 requisitos, 104/104 subrequisitos e 22/22 etapas integradas, com §§1, 32, 42, 56 e 57 parciais. §56 foi conferido requisito a requisito; documentar impedimentos não substitui a prova integral exigida. A síntese P16 é intermediária e não encerra o GOAL 001. Catálogo funcional `dev` divergente, 15 registros KR stale e janela OAM sem eventos, reportados em P15, permanecem limitações atuais daquele escopo. Ver `GOAL_003_MODULAR_V4/P16_EVIDENCE.json`.

## GOAL 003 Modular V4 — G01 (2026-12-24)

Foi adicionada a consulta determinística de inventário de checkpoints e evidências com hashes, deltas e suporte a snapshot anterior. Comando, schema JSON, códigos de retorno, validações, limitações e instruções reproduzíveis estão em `GOAL_003_MODULAR_V4/G01_RELATORIO.md`, `G01_EVIDENCE.json` e `G01_COMO_TESTAR.md`.

## GOAL 003 V4 — G02

G02 validou T10 localmente. A CLI Orbit cruza o registro do Workspace, os perfis, os contratos de plugins e o lock compartilhado. A extração preservou 62 commits por produto e árvores Git idênticas. Consulte [relatório](GOAL_003_MODULAR_V4/G02_RELATORIO.md) e [evidências](GOAL_003_MODULAR_V4/G02_EVIDENCE.json). O campo stage representa a faixa de validação. As chaves técnicas dev e prod do registry legado identificam Forge e Workspace. A autoridade sobre implantação depende de recibo operacional.


## V4 G03

G03 inventaria commits, contratos e manifests registrados, mantendo deployment ausente como unknown.

## GOAL 004 V4 — handoff parcial

Consolidação registrada no commit `9eac1629c4d9cdbe8151002dab9f6e5b759dff97`. Relatórios [técnico](GOAL_004_V4_RELATORIO_TECNICO.md), [executivo](GOAL_004_V4_RESUMO_EXECUTIVO.md) e [ledger estruturado](GOAL_003_MODULAR_V4/G35_REQUIREMENTS_EVIDENCE.json). Verificar os status parciais em vez de inferir fechamento global.

## P02 retomada

Fixtures MCP 33/33 e shared check passaram. OKE aponta 17 registros obsoletos; conciliação e gate atual pendentes. Ver GOAL_003_MODULAR_V4/P02_RELATORIO.md.

## P06 retomada

Os oito hashes da reconstrução permanecem iguais. R10 permanece parcial por ausência da lista detalhada e snapshot histórico identificados. Ver GOAL_003_MODULAR_V4/P06_RETOMADA_EVIDENCE.json.

## Retomada P08 — gateways de execução

P08 • R12 e R13 validados em fixtures locais. A execução fornece o UUID de origem ao enfileirar, ler, cancelar, reautorizar, abrir, usar e fechar o bridge e registrar entrega. O recibo usa o UUID da requisição assinada em cada chamada. A consulta OAM conserva produto e tentativa e expõe o run nos dois gateways. A ativação da migração 344 nos hosts depende de autorização. [Evidências](GOAL_003_MODULAR_V4/P08_GATEWAYS_EVIDENCE.json).

## P09 — observabilidade de recursos e GPU

R14 usa as métricas existentes de processos, I/O e transporte; preserva desconhecido distinto de zero e não atribui intervalos sobrepostos. GPU e recursos do host remoto não são expostos pelo contrato atual. Evidência P09: `GOAL_003_MODULAR_V4/P09_RESOURCE_EVIDENCE.json`; o estado global do requisito 42 permanece parcial por outras lacunas.

## P10 — retenção parcial

Fixture PostgreSQL isolada 1/1 e suites Forge 19/19; inventário e deduplicação PostgreSQL do coletor permanecem pendentes. Ver `GOAL_003_MODULAR_V4/P10_RELATORIO.md`.

P10 retomado: R16 validado em duas fixtures PostgreSQL isoladas; R15 continua parcial por classificação e cobertura das fontes. Ver `GOAL_003_MODULAR_V4/P10_RELATORIO.md`.

P10 validado no escopo OAM: inventário dos quatro hosts, políticas de preservação e agregação; duas fixtures PostgreSQL isoladas. Ver `GOAL_003_MODULAR_V4/P10_RELATORIO.md`.

## Retomada P11 — recuperação do coletor

P11 • R17 validado em fixture local com SQLite e PostgreSQL temporários. 1 PASS, 0 falhas. 2.048 entradas, fila de 1.024, 768 persistidas, 256 sem confirmação e 1.024 descartadas. Cinco relatórios únicos, três inválidos. Sem checkpoint durável, total desconhecido. Ver [relatório](GOAL_003_MODULAR_V4/P11_RELATORIO.md).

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

## 2026-12-24 — Diff Analyzer · revisão de origem e decisão de integração

P07/R11. Para comparar um candidato, fixar a base e os caminhos. Conferir impactDigest em impact, PCE, DSR, validação, OKE e Gate. Com mesma fonte, comandos e revisão, o cache é reaproveitável. Outra revisão alterou a chave e exigiu novas provas com os mesmos hashes de conteúdo. Um recibo divergente falhou na importação e a importação computada ambígua manteve o candidato bloqueado com checks aprovados. O risco migration-review exige conferência do plano de migração. A decisão local não concede permissão para promoção. R10 permanece parcial. Provas locais em 9975e6c872ca e recibos de 4cf99431. Ver [relatório](GOAL_003_CONSOLIDADO/P07_RELATORIO.md) · [recibo](GOAL_003_CONSOLIDADO/P07_EVIDENCE.json) · [roteiro](GOAL_003_CONSOLIDADO/P07_COMO_TESTAR.md).

### 6.4 GOAL 003 G03 — recorte reverso reproduzível

`tools/orbit/cli.mjs reverse-inventory` consolida código no Git HEAD, contratos Workspace, plano histórico G02, PSR conhecido de fonte, registry de arquitetura e refs/worktrees locais. `--previous` e `--previous-sha256` verificam integridade e habilitam cache PSR por chaves de fonte/contrato/runtime; nunca cacheiam refs nem observações operacionais. A primeira comparação do G03 detectou alteração de hash do CLI; uma repetição seguinte foi determinística. Export operacional opcional é sanitizado, pinado e separado; ausência continua desconhecida. Consultar o snapshot de G03 para hashes, escopo e limites. Esse recorte não comprova montagem, release, deploy, integridade de banco ou estado ao vivo.

### P06 consolidado — rastreio de identidade visual

Os controllers de branding dos quatro runtimes injetam o serviço; operações administrativas passam ator e Grupo pela autorização, enquanto a rota pública consulta host em conexão segura. As observações são estáticas e não identificam por si sós o evento histórico truncado. Decisões individuais e lacunas em `GOAL_003_CONSOLIDADO/P06_GRUPOS_RASTREIO.json`; R10 segue parcial.

### P14 consolidado — OLX

OAM agregado disponível não substitui evento por integração. Ausência de observação `olx_session_check` deixa a sessão OLX desconhecida. Fixtures sintéticas validam classificação e redação, não estado operacional. R20 aguarda fonte atual autorizada; ver `GOAL_003_CONSOLIDADO/P14_EVIDENCE.json`.

### P15 consolidado — estado da revisão global

A projeção de 25 fluxos e cinco pacotes compartilhados está alinhada no corte P15. Isso não valida catálogo funcional: dev divergiu em identidade/fingerprint. O plano KR mostra 26 fontes stale e uma indisponível; OAM de uma hora não observou receipts de relação. Preservar essas pendências conforme `GOAL_003_CONSOLIDADO/P15_EVIDENCE.json`.

### P16 consolidado — decisão sobre GOAL 001

A validação de 104 subrequisitos e 22 passos não fecha o objetivo enquanto §§1, 32 e 42 estiverem parciais. §56 e §57 seguem parciais; não anunciar encerramento. Consultar `GOAL_003_CONSOLIDADO/P16_EVIDENCE.json`.

### G33 — limite da regressão final

O runner determinístico executa tooling/core/products serialmente. A suíte tooling depende de PostgreSQL 16 nativo; a máquina observada tem PostgreSQL 18.7 e não tem npm executável. O plano sem `--run` não prova testes. Consultar `GOAL_003_CONSOLIDADO/G33_EVIDENCE.json` antes de reutilizar cobertura.

### G34 consolidado — revisão parcial

Para regressão em DEV, conferir o npm também nos diretórios .bin ancestrais e usar dependências do lock em cópia limpa. PG16 privado validou R16, R17 e R19. [Relatório e condições de retomada](GOAL_003_CONSOLIDADO/G34_RELATORIO.md).

### Consolidação GOAL 004

O handoff GOAL 004 consolidado está em `GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md` e `GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md`. `GOAL_004_REPORT.md` continua sendo o relatório histórico de Cards e não foi substituído. Ledger G35 em `GOAL_003_CONSOLIDADO/G35_REQUIREMENTS_EVIDENCE.json`.

### G03 resumed

G03 incremental inventory revalidated. Missing OAM/deployment is kept unknown. Evidence in G03_REVALIDATION.json.

### P06 — revalidação

29 grupos e quatro candidatos recontados. Oito arquivos conservam seus hashes. R10 permanece parcial devido à ausência de prova da correspondência histórica e dos vínculos por símbolo. Consulte GOAL_003_CONSOLIDADO/P06_REVALIDACAO.json.

### G04 · Identidade global

A migração 347 do Workspace mantém reservas persistentes por tipo. Antes de restaurar, isolar o escritor e conciliar o teto externo de cada série. Ver GOAL_003_CONSOLIDADO/G04_OPERACAO.md.


## P14 · R20 verificado em DEV por leitura nativa e fixture PostgreSQL

R20 foi verificado em DEV com sete testes locais, sem falhas ou saltos. O aviso de expiração passou com transporte simulado. A leitura nativa do Rumo respondeu sem evento de sessão na amostra. A saúde da conta continua desconhecida e o runtime aparece divergente no preflight. A decisão do operador dispensou conta real na OLX e comprovação interativa até segunda ordem. Válido para a leitura e as verificações locais em DEV. Qualquer atestado de sessão vigente ou implantação operacional fica fora deste aceite. Ver `Data Doc/GOAL_003_CONSOLIDADO/P14_RELATORIO.md`.


## P15 · Revalidação por delta do catálogo e das projeções

O comando node tools/orbit/cli.mjs catalog --functional --verify confere os quatro produtos. As rotas e as regras exigem nova captura apenas quando o contrato, referências ou versões forem alterados. Para a projeção, conferir node tools/orbit/architecture/generate-diagrams.mjs --check-projection. Os recibos do OAM medem a janela, e uma origem silenciosa não pode ser presumida saudável. [Relatório](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md) · [Evidências](GOAL_003_CONSOLIDADO/P15_EVIDENCE.json)


## P16 · Recontagem após P14/R20 e conciliação de P15

P16 em 62ccc871 · R23 passou na conciliação de 67 seções, 104 subrequisitos e 22 etapas determinísticas com vínculos atuais. O GOAL 001 tem 62 seções validadas e cinco parciais. R24 conserva §§1, 32, 42, 56 e 57 em aberto e goalComplete=false. Aceites locais de P14 passaram em sete ensaios. Catálogo e projeção corrigidos em P15. A conciliação do conhecimento e a janela operacional do Workspace seguem em aberto. O recibo anterior não sustenta uma aprovação integral. Consulte `Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md` e `P16_COMO_TESTAR.md`.


## G35 · Correção da consolidação modular

**G35 · Consolidado parcial e despacho por delta.** 46/52 etapas validadas ou reaproveitadas (88,5%). Com os créditos de referência, 372,5 de 425,625 (87,5%). A revisão G33 traz 108/111 critérios aceitos nos limites documentados (97,3%). P06 em R10, P15 em R21 e P16 em R24 permanecem parciais, com reflexo nos despachos G33, G34 e G35. A publicação em Git conserva o relatório intermediário. O fechamento de revisão está em [GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md](GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md). A ação local de verificação é `python3 -B scripts/goal003_closure.py --check`.

## P15 · Conhecimento revisado e diagnóstico do Workspace

KR em dia nos cinco escopos. Das 32 chaves, 27 receberam revisão funcional e cinco já estavam vigentes. O plano oficial passou de 27 pendências em 53 grupos para zero. Os quatro catálogos mantêm 70 regras atuais. O total de testes desta retomada inclui 300 casos de contrato e uma prova do adaptador do Workspace em PostgreSQL 16 descartável. A conferência DSR em proposta local avaliou as 27 chaves revisadas sem divergências. OAM parcial. Workspace nativo indisponível em 1 h e 24 h. A janela de 24 h amostrou 20 eventos e registrou zero de nove conexões instrumentadas. A API e a web responderam HTTP 200. A inspeção local identificou 185 de 190 migrações aplicadas. Faltam 343 a 347. A consulta depende da relação criada pela 347. A reprodução isolada delimitou a falha de esquema. P15 continua parcial por R21. A prova de R22 conserva os 22 vínculos determinísticos, a avaliação assistida parcial e 62 de 67 seções aceitas. P06, P16 e G33 a G35 seguem parciais. Base `f5d87d21c12da4e21eb391e2af4b34ee610aba7f`, referência de entrega no histórico de `P15_CHECKPOINT.json`. [Relatório](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) · [Como testar](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md)

## P16 · Decisão de encerramento após as revisões de conhecimento de P15

R23 passou. A matriz tem 62 de 67 seções aceitas, 104 de 104 subrequisitos validados e 22 passos determinísticos correlacionados na mesma execução. A avaliação assistida continua parcial. A revisão dos 13 critérios da Definition of Done confirmou oito aceitos e cinco parciais. R24 continua bloqueado. Faltam evidências de origem e efeitos dinâmicos em §32 e atribuição, retenção e correlação operacional em §42. O resultado mantém §§1, 56 e 57 em aberto. O OKE tem 32 chaves atuais e 0 vencidas. 27 entregas e 53 grupos de revisão resolvidos. A leitura DSR em modo de proposta registrou zero divergências nas 27 chaves. Os quatro catálogos mantêm 70 regras vigentes. O ensaio isolado passou após a migração 347. Na leitura de P15, a fonte nativa do Workspace estava indisponível e foram observadas 0/9 conexões tanto em 1 h quanto em 24 h. Retomar pelos critérios de P06/R10 e P15/R21. A cobertura apoiada por IA permanece registrada separadamente. Sem promoção. Referência Git `4f6748f1dc5f27b042c6be0a425510b700c3e352`. [Relatório e roteiro](GOAL_003_CONSOLIDADO/P16_RELATORIO.md) · [Matriz](GOAL_001_COVERAGE_MATRIX.json).

## 26/12/2026 — P06 e R10 conciliados

O recibo GOAL_001_DIFF_MODULE_TARGET_EVIDENCE identifica o recorte de identidade visual. O limite histórico de 24 detalhes esconde cinco grupos. Use `node scripts/p06-replay.mjs` para verificar o hash antes de ampliar a saída. O serviço continua exigindo gestão do Grupo nas rotas administrativas. [Conciliação dos 29 grupos](GOAL_003_CONSOLIDADO/P06_CONCILIACAO.md) e [roteiro](GOAL_003_CONSOLIDADO/P06_COMO_TESTAR.md).

## P15 em 26/12/2026 — revalidação após P06

OAM distingue leitura disponível, relação instrumentada e evento observado. Uma janela curta vazia exige consultar as janelas permitidas separadamente. A prova local das nove relações usa o PostgreSQL descartável de tools/orbit/oam-connections.postgres.test.mjs. O caso híbrido exige compilação pronta. Ver [relatório](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) e [roteiro](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md).

## P16 · 26/12/2026 · Fechamento do GOAL 001 em DEV

O reconciliador ainda exigia o hash do checkpoint parcial de P06. A leitura falhava com `historical-receipt-drift:P06_CHECKPOINT.json` mesmo depois de R10. O host agora verifica os bytes dos recibos, a referência histórica comum, o checkpoint anterior, as fontes de reprodução e a revisão do analisador. P07 mantém a decisão da época. Seis adulterações independentes foram recusadas. Nenhum recibo histórico concede permissão para publicar.

A prova dinâmica inclui importação literal tardia, candidatos declarados, leituras dinâmicas, receptores vinculados, nomes computados e ordem de inicialização. Os cinco consumidores receberam o mesmo resumo por cenário. A alteração segura passou e o import calculado exigiu revisão. O ensaio de promoção usa um candidato de laboratório próprio. A aceitação de um caso seguro não generaliza equivalência semântica para programas arbitrários.

OAM registrou 3, 32, 773 e 3.539 eventos nas janelas sobrepostas de 1, 24, 168 e 720 horas. A amostra de até 100 eventos é distinta da contagem de métricas. Em 168 e 720 horas foram 40 e 99 operações registradas por relação, respectivamente. A taxa em cada linha do recibo é o total dividido pelas horas da janela. Não somar janelas ou interpretar passagens por relações como demandas únicas. Não houve tráfego observado em `lexical>ce` e `hybrid>cc`. As nove relações têm prova funcional em PostgreSQL de P15.

Os históricos dos quatro produtos indicaram disponibilidade de cache do banco e I/O de processo. Cada linha preserva amostras, intervalos conhecidos e bytes. O total global não pode ser atribuído a uma tarefa individual. Os recibos de gateway mantiveram o identificador original depois de mutação e duplicação da entrada. As duas classes de migração sem identificador ou bytes mantiveram valores nulos.

No banco descartável, o coletor e o amostrador usaram os tipos do esquema migrado em sete tabelas temporárias. Aos 31 dias a linha expirou e aos 30 permaneceu. Os registros de controle de 90 dias em 29 tabelas temporárias permaneceram intactos. São 13 fontes sem prazo declarado, três de contexto, quatro de descoberta, quatro de histórico de cartões, quatro de autorização e uma de identidade. O teste mede o alcance dessas rotinas. Não define prazo para dados de domínio, nem substitui auditoria de outras rotinas de descarte.

O inventário atual tem 148 nós, 286 relações e 25 visões. As contagens anteriores pertencem às respectivas revisões. O inventário de promoção verifica outro conjunto de 222 componentes. O estado de promoção permanece bloqueado.

Base main em `6bac3089c481823078d737760b3244bd246fdafb`. P06 em `c6a43b38`, P15 em `6bac3089` e P16 anterior em `1d9bf904`. Para localizar a revisão de fechamento, execute `git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/P16_CHECKPOINT.json"`.
