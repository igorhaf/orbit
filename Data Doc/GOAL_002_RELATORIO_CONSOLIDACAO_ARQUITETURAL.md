# GOAL - 001 — Consolidação arquitetural do Órbita

> **26/12/2026 · G35.** A regressão confirmou o fechamento de P16 em DEV com 67 seções, 104 subrequisitos e 22 passos determinísticos. G33, G34 e G35 estão aceitos. A assistência permanece parcial. Os registros abaixo mantêm as decisões da época. [Resumo](GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md) · [Relatório técnico](GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md) · [Evidências](GOAL_003_CONSOLIDADO/G35_EVIDENCE.json)

> **P16 · 26/12/2026 · GOAL 001 concluído em DEV.** A matriz passou de 62 para 67 seções validadas. O verificador confirmou também os 104 subrequisitos e os 22 passos determinísticos. O ramo assistido permanece parcial. G33, G34 e G35 seguem abertos. Os registros de cortes anteriores permanecem como histórico. [Relatório](<GOAL_003_CONSOLIDADO/P16_RELATORIO.md>) · [Matriz](<GOAL_001_COVERAGE_MATRIX.json>) · [Recibo](<GOAL_003_CONSOLIDADO/P16_EVIDENCE.json>) · [Roteiro](<GOAL_003_CONSOLIDADO/P16_COMO_TESTAR.md>)

> O nome deste arquivo segue literalmente o §54 do Goal anexado (`GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md`), embora o título do documento seja GOAL - 001. Este relatório registra somente fatos verificados; as imagens anexadas descrevem a arquitetura desejada, não comprovam implementação.

**Estado consolidado em 18/12/2026.** O inventário inicial e os checkpoints abaixo preservam a evolução histórica. Consulte [Matriz de cobertura](<GOAL_001_COVERAGE_MATRIX.json>), [Dicionário arquitetural](<ARCHITECTURE_DICTIONARY.md>) e [Diagramas atualizados](<ARCHITECTURE_DIAGRAMS.md>) para os estados e evidências atuais. O Goal mantém critérios essenciais parciais.

## Síntese executiva histórica (19/12/2026 UTC)

O objetivo é conciliar a plataforma, seus produtos e os mecanismos determinísticos de engenharia para que o próprio Órbita execute demandas rastreáveis com menor custo de IA. A baseline Git `71ba64f` continha 696 alterações preexistentes e quatro ambientes ativos. A implementação preservou esse trabalho, isolou responsabilidades e consolidou Core, UI, Cards, plugins, execução, Context Engine, OKE, geração MDD, registro arquitetural e OAM. A edição genérica de Cards foi centralizada, a recuperação de contexto recebeu escopo incremental e limites, e os oito fluxos anexados possuem representações interativas com vínculos operacionais. A versão Core publicada anteriormente está conciliada nos quatro produtos e a revisão 1.19.176 está verificada localmente.

A matriz atual registra 54/67 requisitos principais, 104/104 subetapas e 22/22 etapas integradas. O estado integral permanece parcial. O pipeline remoto do commit `ba8d63a` aprovou as 39 etapas e produziu artefatos verificados; o checkpoint `7ce46e1` foi sucedido por `ea4ab36`, com a regressão anterior cancelada e a execução de `ea4ab36` aprovada em 39 etapas, com os artefatos oficiais conferidos. As validações locais e os recibos por marco são apresentados nas seções históricas abaixo, evitando somas de suítes sobrepostas. Permanecem as lacunas de fronteira em camadas, cobertura transversal de telemetria e orçamento, validação semântica condicionada, conciliações dependentes de divergências reais e fluxos OLX e Pluggy condicionados ao fornecedor. A matriz estruturada lista provas e critérios de encerramento. O estado de estabilidade da plataforma é sustentado pelos testes e provas operacionais já registrados; a homologação integral ainda depende dos requisitos parciais listados.

## Síntese executiva vigente — consolidação P16 (24/12/2026 UTC)

A revisão determinística da matriz vigente contabiliza **62/67 requisitos principais validados**, **104/104 subrequisitos** e **22/22 etapas integradas**. Os requisitos principais parciais são §§1, 32, 42, 56 e 57. A execução `check-goal-coverage --live-bindings` preserva evidência integrada vinculada e não altera os históricos dos runs; `goalComplete=false`.

A decisão desta etapa é manter o GOAL 001 **parcial**, porque a missão integral (§1), a cobertura de efeitos semânticos/dinâmicos do Diff Analyzer (§32) e a telemetria operacional transversal (§42) ainda têm condições de encerramento não comprovadas. A Definition of Done (§56) exige executar critérios essenciais ou documentar impedimentos reais com evidência; P16 consolidou ambos, mas isso não transforma os três requisitos parciais em aprovados. A saída final (§57) também permanece parcial enquanto a missão não fechar.

Os §§53–55 têm artefatos documentais e estruturados presentes. P15 revalidou a projeção arquitetural e cobertura; divergência do catálogo `dev`, registros KR stale e ausência de eventos OAM foram preservados como pendências. As retomadas P01–P16 registram resultados próprios em `GOAL_003_MODULAR_V4/`; não substituem as provas de fechamento do GOAL 001. Baseline Git desta consolidação: `d6818974bf07286a1b462a359160ece9c34dcf58` (`main`). Evidências P16: `GOAL_003_MODULAR_V4/P16_EVIDENCE.json`; roteiro read-only: `GOAL_003_MODULAR_V4/P16_COMO_TESTAR.md`.

## 54.1. Resumo executivo e baseline

- Repositório: `/home/meada/projetos/orbit`; branch `main`; HEAD inicial `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`.
- Working tree inicial: 696 entradas `git status --porcelain=v1`, anteriores à integração deste Goal. Nenhuma alteração preexistente foi descartada.
- Quatro runtimes declarados em `orbit.workspace.json`: Forge (`dev`, web 3001/API 4001), Workspace (`prod`, web 3000/API 4000), Gastro Oceânica (3011/4011) e Rumo (3012/4012). Core é uma faixa de validação, sem runtime ou banco próprios; Control está descontinuado conforme `AGENTS.md`.
- Fontes canônicas declaradas: Core 1.19.29 (354 arquivos), UI 1.4.140 (119), Cards 1.0.39 (23), Prompts 1.0.10 (8). `node tools/orbit/cli.mjs shared check` retornou `ok: true`, sem atualizações ou diagnósticos, antes das mudanças deste Goal.
- O preflight estático, executado com acesso de leitura ao Git, passou para integridade compartilhada e contratos declarados dos quatro runtimes. O estado global permanece `NOT_VERIFIED` por working tree alterada, ativação real de plugins não inspecionada e 52 caminhos fonte não mapeados que divergem entre runtimes. Diferença de arquivo não autoriza cópia ou remoção.

## 54.2. Inventário arquitetural e estados

| Responsabilidade | Proprietário | Evidência inicial | Estado desta revisão |
| --- | --- | --- | --- |
| Core White Label e projeções | `packages/orbit-core`, `orbit.workspace.json` | `shared check`; `core verify` em modo plano | IMPLEMENTADO; validação final pendente |
| UI compartilhada | `packages/orbit-ui` | 119 fontes declaradas; locks coerentes | IMPLEMENTADO; validação final pendente |
| CLI, scaffold e catálogo | `tools/orbit`, `packages/orbit-core/scaffold` | `cli.mjs`, `catalog.mjs`, `core-environment.mjs` | IMPLEMENTADO; fluxos individuais ainda requerem evidência final |
| Forge e Gateway | `forge/app` | API 4001 respondeu `/health` com HTTP 200; catálogo estático reconciliado | PARCIAL para todo o Goal |
| Workspace | `workspace/app` | API 4000 respondeu `/health` com HTTP 200 | PARCIAL para todo o Goal |
| Rumo | `products/rumo/app` | API 4012 respondeu `/health` com HTTP 200 | PARCIAL para todo o Goal |
| Gastro Oceânica | `products/gastro-oceanica/app` | API 4011 respondeu `/health` com HTTP 200 | PARCIAL para todo o Goal; regras clínicas preservadas |
| Cards/CVM | `packages/orbit-cards`, `packages/orbit-core/src/card-versions.ts` | Plugin separado, revisão de cartões e migrations 157/224/244 | PARCIAL para grafo de dependências e sucessão completa |
| Contexto e recuperação lexical | `packages/orbit-core/src/execution`, `tools/orbit/knowledge.mjs` | Compiler, Manifest, Bridge, BM25 lexical | PARCIAL para OKE, memória consolidada e RAG semântico/relacional |
| PSR/PCE/DSR | `tools/orbit/preflight.mjs` e documentação anterior | Preflight resume Git, versões, catálogo declarado e divergências por runtime; Docs `04`, `05`, `07A` declaram ausência de motor completo | PSR PARCIAL para estado estático conhecido; PCE/DSR não implementados como ciclo integrado |
| OAM e Architecture Registry | Forge/Workspace | Monitoramento anterior era snapshot genérico | PARCIAL; implementação deste Goal em andamento |

**Nota de classificação:** `IMPLEMENTADO` significa código e contrato encontrados; não significa funcionamento integrado aprovado. A relação detalhada deve usar o Architecture Registry versionado entregue com esta execução, preservando estados desejado, implementado e observado separados.

## 54.3. Dicionário arquitetural

O catálogo de plugins do Forge é a fonte estática existente para IDs, versões, dependências, permissões e capacidades. O Architecture Registry desta entrega registra 102 componentes, 25 vistas, estado estrutural e caminho de evidência; `generate-diagrams.mjs` valida a existência dos caminhos dos nós não planejados e a integridade das referências entre vistas. Ele ainda não registra portas, I/O, proprietário e contrato por componente, nem substitui o catálogo de plugins. Termos do Goal são responsabilidades; não exigem um processo por sigla quando uma implementação existente já satisfaz o contrato.

## 54.4. Arquitetura e diagramas

Os oito PNGs fornecidos orientam as relações entre camadas, contexto, resolução de agentes, reconciliação de conhecimento, observabilidade, plugins, Rumo e OLX. `ARCHITECTURE_DIAGRAMS.md` contém 17 fluxos do §45 e oito vistas correspondentes aos anexos, gerados de `tools/orbit/architecture/registry.mjs`. O JSON projetado abastece o Workspace. O estado de cada nó representa cobertura estrutural; as arestas propostas não comprovam execução e o estado operacional vem da telemetria separada. Dados operacionais ausentes aparecem como amostra vazia ou indisponíveis, nunca simulados.

## 54.5. Matriz de conciliação

`node scripts/verify-plugin-compatibility.mjs` confirmou contratos alinhados em quatro runtimes e quatro verificações funcionais de produto. A auditoria de linhagem `reconcile product` encontrou `safeUpdates: 0` tanto em Rumo quanto em Gastro, com 19 e 22 divergências intencionais cujo par de hashes mudou, respectivamente. Essas diferenças exigem revisão de propriedade e não foram aplicadas por cópia automática. Migrations permanecem identidades de ledger distintas.

## 54.6. Persistência e isolamento

Rumo e Gastro usam bancos de produto separados, com portas PostgreSQL reservadas 5435 e 5436 em `orbit.workspace.json`. Este Goal não executou migrations nem escreveu em dados operacionais nesta baseline. O plano de observabilidade deve preservar isolamento por produto e não armazenar prompt integral, segredo ou credencial.

## 54.7. Automações determinísticas

Existem `catalog`, `impact`, `shared check`, `preflight`, `reconcile product`, `core verify`, `knowledge index/query/context`, `plan`, `check` e `delivery` em `tools/orbit/cli.mjs`. Este Goal acrescentou `knowledge audit`, `knowledge snapshot`, `preflight --summary` e `tools/orbit/architecture/generate-diagrams.mjs`; os comandos testados e seus limites estão no checkpoint abaixo. O snapshot é evidência de fontes, com aprovação `not-reviewed`.

## 54.8. Economia de recursos

Recuperação lexical, auditoria de hashes, projeções e seleção de verificações já são operações locais determinísticas. Não há medição comparável de economia de tokens nesta execução; nenhum percentual de economia é atribuído.

## 54.9. Observabilidade

Antes deste Goal, `/monitoring` devolvia snapshots genéricos. O Forge é proprietário da consulta de metadados persistidos e o Workspace da interface. A API usa gateway assinado, autorização `monitoring.read`, janela de 30 dias e limite de 100 eventos; os filtros por Card e execução são parametrizados. A UI atualiza a cada 10 s. Trata-se de consulta sobre registros existentes, sem coleta universal nova, agregação histórica ou retenção física. A amostra no banco DEV foi zero e não valida tráfego de execução real.

## 54.10. Validação

| Verificação de baseline | Resultado | Limite |
| --- | --- | --- |
| `node tools/orbit/cli.mjs shared check` | PASS, 4 pacotes e nenhum diagnóstico | Integridade de projeção, não equivalência funcional |
| `node scripts/verify-plugin-compatibility.mjs` | PASS, 4 runtimes | Contratos e verificações funcionais declaradas |
| `node --test tools/orbit/registry-foundation.test.mjs tools/orbit/preflight.test.mjs tools/orbit/shared.test.mjs` | 36 aprovados, 0 falhas, 0 ignorados | Repetido fora do namespace restrito após uma tentativa sem permissão para criar recursos temporários |
| APIs `/health` em 4000/4001/4011/4012 | HTTP 200 nas quatro | Não comprova fluxos de negócio, UI ou banco de ponta a ponta |

## 54.11. Roteiro de validação pelo usuário

O roteiro do incremento está no checkpoint abaixo, incluindo navegação, filtro por Card ou execução, endpoint e sinais de ausência de telemetria. Ele não é um roteiro de aceite do Goal integral. Não se deve pedir ao usuário que reproduza manualmente testes internos já automatizados.

## 54.12. Pendências e critérios objetivos

| ID | Componente | Evidência e impacto | Critério de encerramento |
| --- | --- | --- | --- |
| G001-PSR-PCE-DSR | Governança | `preflight --summary` fornece estado estático conhecido parcial; não inclui funcionalidade vigente, configuração viva, estado desejado nem ciclo integrado; não há execução validada do fluxo de 22 etapas | Estado conhecido completo, comparação desejada e reconciliação com autorização e testes integrados |
| G001-OKE | Conhecimento | Compiler/Bridge/BM25 existem, mas não constituem por si sós OKE/GraphRAG | Armazenamento versionado, promoção com proveniência e recuperação operacional testados |
| G001-OAM | Observabilidade | Quatro fontes responderam ao endpoint autenticado; 12 eventos Workspace reais em 720 h. Ainda faltam retenção operacional, instrumentação de componentes e prova da trajetória visual por execução | Retenção e métricas específicas verificadas, eventos correlacionados até o resultado e painel contextual validado |
| G001-DRIFT | Produtos | PSR atual registra 53 diferenças runtime-owned sem adjudicação global; registros históricos de divergências intencionais precisam de revisão | Revisão individual de ownership, compatibilidade e registro de cada decisão |
| G001-E2E | Fluxo completo | Nenhuma evidência atual de execução das 22 etapas do §52 | Execução real com eventos, diff, validação e conhecimento reconciliados |

## 54.13. Git

Baseline `main` em `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`. Nenhum commit ou PR criado nesta baseline. Registrar os arquivos deste Goal separadamente das 696 entradas preexistentes; preservar alterações não atribuíveis.

## 54.14. Documentos e artefatos para sincronização

Para sincronização com ChatGPT, usar este relatório, `ORBITA_KNOWLEDGE_BASE.md`, `ARCHITECTURE_DIAGRAMS.md`, `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json`, `PROGRESS.md` e `COVERAGE_REPORT.md`. O snapshot é inventário de hashes e não contém o corpus nem aprovação de conhecimento; o registro arquitetural contém relações desejadas e estados estruturais, não prova operacional de cada componente.

## Checkpoint de execução — 2026-12-17

### Alterações implementadas

1. `tools/orbit/architecture/registry.mjs` mantém 102 nós com IDs comuns e estados estruturais conservadores. `generate-diagrams.mjs` produz 25 fluxos Mermaid (17 do §45 e 8 orientados pelos PNGs anexados), a projeção JSON do Workspace e verifica sua igualdade. `Data Doc/ARCHITECTURE_DIAGRAMS.md` foi gerado do mesmo registro. Relações como PSR → PCE → DSR são **desejadas**, não observadas operacionalmente.
2. `/architecture` do Workspace inclui mapa navegável por fluxo, zoom, seleção, conexões e arquivo de evidência. A UI consulta a cada 10 s um endpoint autenticado do Workspace que solicita eventos ao Forge pelo gateway assinado. Os filtros por UUID de Card e/ou execução abrem a trajetória cronológica da amostra, com etapa, estado, revisão, agente, Card, execução, projeto e duração quando presentes. A estrutura fica separada da telemetria. O mapa mostra explicitamente ausência de dados e amostra limitada.
3. O Forge acrescentou uma consulta somente leitura de metadados de `card_runs`, `card_run_logs`, `context_bridge_events` e `context_run_manifests`, limitada a 30 dias e 100 eventos ordenados. Não devolve prompts, mensagens dos logs, outputs, erros nem credenciais. `counts` conta apenas a amostra, não volume total. A consulta no banco DEV respondeu `available` com 0 eventos, com e sem filtro por Card; isso valida SQL/conexão, **não** um fluxo com tráfego real nem retenção física. O mecanismo está em arquivo próprio do Forge; o módulo `monitoring.ts` compartilhado permanece íntegro.
4. Record Cards agora declara dependência de `cards` além de `versioned-records`. A fonte canônica e as quatro projeções estão alinhadas em Core `1.19.30`, com scaffold atualizado. A desativação de Cards suspende Record Cards, sem apagar registros. Não houve mudança em regra clínica.
5. O assistente do Rumo seleciona modelo e esforço a partir do catálogo ativo informado pelo provedor, com preferência por Luna Low quando disponível e fallback compatível.
6. `knowledge audit` e `knowledge snapshot` oferecem inventário de hashes por escopo, status de validade e exportação JSON versionável sem conteúdo das fontes; `--summary` reduz a saída. A promoção de conhecimento continua explícita e não é simulada por essa ferramenta.
7. `preflight --summary` produz recibo compacto do estado estático conhecido: Git, versões compartilhadas, plugin counts e códigos de achado. Preserva `NOT_VERIFIED` e exit code 1; não é PCE/DSR nem certifica saúde operacional. O registro arquitetural classifica PSR como **parcial** com evidência em `tools/orbit/preflight.mjs`.

### Evidências e limites do checkpoint

- `shared check`: 4 pacotes, 504 fontes, nenhuma divergência após Core `1.19.30`.
- `verify-plugin-compatibility.mjs`: contratos alinhados em quatro runtimes.
- `generate-diagrams.mjs --check-projection`: projeção sincronizada, 25 fluxos.
- `preflight --summary`: `NOT_VERIFIED`, PASS 8/WARN 5/NOT_VERIFIED 5/BLOCK 0, 53 diferenças runtime-owned na working tree atual. O processo saiu com código 1 como previsto pelo status; nove testes de preflight passaram.
- TypeScript de Forge API, Workspace API e Workspace Web: aprovados; ESLint focal da interface arquitetural: aprovado.
- Record Cards no Forge API: 4/4 testes aprovados, incluindo suspensão transitiva.
- Rumo Assistant: 11 testes aprovados e TypeScript aprovado na frente específica.
- Ferramentas de conhecimento: 15 testes aprovados na frente específica.
- A primeira tentativa do gate Core após o bump detectou o manifesto de scaffold antigo, corrigido neste Goal. A tentativa seguinte sem `TMPDIR` adequado encontrou 13 falhas de resolução segura de raiz Git em temporários. A repetição com `TMPDIR=/var/tmp/tsx-1000` passou: Forge/plugin e projeção, scaffold 9/9, Core 437 aprovados/4 ignorados/0 falhas, lint e build da API Gastro. O gate foi executado com `--no-receipt`, sem recibo de aprovação persistido.
- Após os watchers recompilarem as APIs, `/health` respondeu HTTP 200 em Workspace, Forge, Gastro e Rumo. Sem autenticação, `GET /architecture-observability` no Workspace respondeu 401; Forge e a rota antiga `GET /monitoring/architecture` no Workspace responderam 404. Isso valida proteção e substituição de rota, mas não o proxy autenticado nem a trajetória visual por Card. O `UNION` de quatro tabelas e os filtros de Card e execução foram validados com SQL real no banco DEV e zero eventos; TypeScript das APIs Forge/Workspace, Web Workspace e lint da UI passaram após a alteração.
- O índice lexical do primeiro checkpoint reutilizou 3.885 fontes e atualizou 15; o primeiro snapshot cobria 1.760 fontes DEV/compartilhadas. Essa medição permanece como histórico, não como contagem final.
- O snapshot final `Data Doc/GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json` registra 3.904 fontes atuais de todos os escopos, 0 alteradas e 0 indisponíveis, após `knowledge index --include` das quatro fontes novas desta frente que não estão rastreadas pelo Git. O indexador ignorou 261 caminhos por política de fonte. A captura tem aprovação `not-reviewed`, não cobre registros de aplicação e não constitui OKE operacional. Futuras reindexações precisarão repetir os `--include` até que as fontes sejam rastreadas.
- **Ainda parcial:** telemetria não tem eventos reais nesse banco, retenção física por política não foi implementada, correlação entre todos os componentes e todas as 22 etapas não foi validada, e o mapa ainda não fornece métricas/I/O para cada aresta. O painel contextual por Card cobre somente os quatro registros listados, sem tokens, custos, diffs ou testes. PSR, PCE, DSR, ARP, TBM, KR e OKE integral permanecem fora do conjunto comprovado. O Goal não pode ser declarado concluído.

### Roteiro verificável do incremento

Com Workspace/Forge atualizados e credenciais autorizadas: abrir `http://localhost:3000/architecture`, selecionar os 25 fluxos, expandir/recolher, ajustar zoom e selecionar nós. O painel deve exibir a fonte estrutural e conexões; com Forge disponível, exibe amostra real dos eventos e horário de atualização, ou `indisponível` sem inventar tráfego. O endpoint autenticado `GET /architecture-observability` do Workspace retorna o snapshot do Forge; `cardId` e `runId` aceitam UUIDs e podem ser combinados. Depois de uma execução real no Forge, filtrar por Card ou execução, selecionar `orchestrator`, `bridge` ou `cc` e conferir a trajetória, fase e estado. Não declarar ponta a ponta validado até observar um run real atravessando os componentes. Para consulta determinística, executar `node tools/orbit/architecture/generate-diagrams.mjs --check-projection`, `node tools/orbit/cli.mjs knowledge audit --runtime dev --summary` e `node tools/orbit/cli.mjs shared check`.

## Continuação — grafo interativo do Architecture Registry

`workspace/app/apps/web/plugins/environment-management/architecture-graph.ts` calcula nós únicos e arestas a partir das 25 vistas projetadas. O painel mostra conexões selecionáveis, entradas e saídas estruturais, expansão/recolhimento de ramos, zoom e navegação por rolagem. O fluxo `attached_agents` contém o ciclo de recuperação controlada presente no anexo; o layout informa que sua posição é aproximada e preserva a aresta. Nenhuma aresta recebe tráfego presumido: a consulta do Forge continua sendo a única fonte de eventos operacionais, e a UI declara que não há medição direta de transferência por conexão.

Validação focal: três testes de layout passaram, cobrindo as 25 vistas, nós compartilhados, recolhimento e ciclos; TypeScript do Workspace Web e ESLint dos três arquivos passaram. Não houve inspeção visual nem execução autenticada com telemetria real. O requisito de mapa com métricas/I/O e histórico por aresta permanece parcial. O último `preflight --summary` registrou 53 divergências runtime-owned; a linha G001-DRIFT acima preserva o número 52 do checkpoint anterior.

O snapshot global foi renovado após este incremento: 3.906 fontes atuais, zero alteradas ou indisponíveis; as duas fontes novas do grafo foram incluídas explicitamente. As 3.904 fontes descritas no checkpoint anterior são a contagem histórica.

Correção de fidelidade posterior: logs de estágios passam a ter estado `observed` no instante do próprio log, sem herdar o estado terminal da execução. O registro do run usa `finished_at`, `started_at` ou `created_at` conforme disponibilidade, para posicionar o estado atual na cronologia. A UI descarta snapshots quando o filtro muda ou a consulta falha, evitando mostrar dados de outro Card/execução como atuais. TypeScript Forge/Web, lint Web e consulta SQL read-only passaram; o banco continua sem eventos na janela, portanto a ordenação com dados reais permanece não comprovada.

## Continuação — cobertura operacional de prompts e entregas

O Forge normaliza agora metadados de sete fontes persistidas: `card_runs`, `card_run_logs`, `card_ai_runs`, `delivery_runs`, `delivery_step_runs`, `context_bridge_events` e `context_run_manifests`. Prompts acrescentam modelo e esforço; entregas acrescentam resultado da execução e, nas etapas, tentativa, código de saída e ID da etapa. A consulta não seleciona prompt, resposta, resumo, `activities`, `step_snapshot`, erro, contexto nem credencial. A janela continua limitada a 30 dias e a resposta a 100 eventos; contagens e duração média são explicitamente da amostra, não throughput total.

O Architecture Registry tem agora 104 nós e mantém 25 vistas; `prompt_engine` e `delivery` foram ligados à vista de observabilidade, junto com `bridge` e `cc`. O Workspace exibe tabela por componente com eventos, falhas observadas e duração média conhecida, permitindo navegar ao nó no grafo. SQL read-only no PostgreSQL Forge retornou `available` com zero eventos, com e sem filtro; TypeScript Forge/Web, ESLint focal, testes de grafo 3/3 e métricas 1/1 passaram. Não há prova de evento real para as novas fontes, custos/tokens completos, retenção física ou correlação ponta a ponta; o Goal permanece parcial.

## Continuação — filtros operacionais da observabilidade

O painel do Workspace agora filtra, na origem Forge, por componente, agente, modelo e período (1 hora, 24 horas, 7 dias ou 30 dias), além de Card e execução. Workspace e gateway Forge validam os filtros; a resposta devolve os filtros aplicados para que a interface descarte uma resposta antiga após a mudança. A consulta mantém limite de 100 eventos, seleciona apenas metadados e usa o instante observado do estado corrente para incluir execuções encerradas recentemente mesmo quando criadas antes da janela. Filtro por agente só alcança as fontes que persistem agente; filtro por modelo só alcança `card_ai_runs` neste recorte. Não existe ainda filtro confiável por produto, quadro, subsistema ou operação determinística, pois a correlação entre fontes não foi homologada.

Validação focal: projeção do Architecture Registry sincronizada (25 fluxos), TypeScript Forge API/Workspace API/Web aprovado, ESLint focal nos três runtimes aprovado, testes de grafo e métricas 4/4, `git diff --check` limpo. A consulta SQL read-only no banco DEV respondeu `available` e 0 eventos para filtros padrão, componente `delivery` em 24 horas e modelo em 1 hora. Isso confirma sintaxe SQL e contrato básico da consulta; não comprova seletividade ou visualização com eventos reais. O gateway autenticado e a navegação visual continuam sem teste funcional.

## Continuação — recibo PSR de estado conhecido

`preflight --state` expõe o inventário estático por runtime sem iniciar APIs ou acessar bancos: estado Git, portas e produto declarados, versão Core, plugins com versão, dependências, capabilities, caminho/linha e SHA-256 da fonte, resumo de projeções com digest e detalhes somente das divergências. Os campos `observed` permanecem `not-inspected`, e `ok:false` mantém saída 1 quando o preflight é `NOT_VERIFIED`; não há promoção. O artefato `GOAL_001_PROJECT_STATE.json` materializa a leitura atual em 124.028 bytes, contra 839.240 bytes da primeira versão que repetia projeções corretas. A redução preserva um hash do conjunto para comparação posterior. Os 66/56/56/60 plugins dos runtimes Forge/Workspace/Gastro/Rumo têm hash disponível; as 496/501/490/503 projeções passaram, sem divergência. O inventário global mantém 53 paths runtime-owned com ownership não adjudicado. A criação do artefato altera a working tree após sua própria captura; o recibo contém essa limitação.

Testes do preflight: 10/10 aprovados, incluindo distinção entre declarado/conhecido/observado, ausência de escrita e recusa de `--summary` com `--state`. O recibo ainda não representa funções vigentes, dados de aplicação, configuração ativa, estado desejado ou saúde real; PSR continua parcial e PCE/DSR permanecem planejados. Nenhuma reconciliação ou atualização de produto foi acionada.

## Continuação — impacto determinístico entre plugins

O recibo PSR passou a identificar fontes de plugin alteradas no Git e a propagar o impacto pelos vínculos `dependencies` declarados no catálogo. O percurso inverso evita duplicatas e termina mesmo diante de ciclos; diagnósticos de ciclo e dependência ausente continuam responsabilidade do preflight/catálogo. No estado capturado em `GOAL_001_PROJECT_STATE.json`, Forge tem 9 plugins diretamente alterados e 1 dependente adicional; Workspace 11/0; Gastro 10/1; Rumo 18/2. Isso orienta seleção de verificações, mas não afirma falha funcional nem requer recompilar ou versionar cada dependente. O algoritmo não interpreta `card_contexts` como dependência obrigatória; os vínculos atuais são referências de contexto. A cobertura do PCE no Architecture Registry passa de planejada a **parcial** somente para análise estática de plugins. DSR continua planejado, sem execução, escrita ou atualização de estado desejado.

Validação: novo teste de propagação e classificação direta/indireta passou; preflight 11/11. O recibo mantém `NOT_VERIFIED`, e os 25 fluxos/JSON do Architecture Registry foram regenerados e verificados. Nenhum teste de grafo de Cards, decisão semântica ou reconciliação operacional foi executado.

## Continuação — análise tipada de dependências entre Cards

O pacote `@orbit/cards-source` foi promovido a 1.1.0 e projetado nos quatro runtimes com `card-dependency-graph.ts`. O analisador puro recebe Cards com revisão e vínculos tipados: `mandatory`, `contextual`, `informative` e `execution`. Sinaliza IDs ausentes, links duplicados, autodependência, referência a revisão anterior e ciclos dos vínculos que bloqueiam execução. A propagação transitiva retorna Card afetado, fontes alteradas e a espécie de ação sugerida, sem escrever nem versionar. A travessia é iterativa e limitada em tamanho. O Architecture Registry mantém PCE **parcial**, agora com evidência nesta fonte; as 25 vistas foram reprojetadas.

Quatro testes focais passaram, incluindo uma cadeia de 12 mil Cards, e o TypeScript das quatro APIs passou após a projeção. `shared check` confirmou Cards 1.1.0, Core 1.19.30 e 24 arquivos de Cards sem drift. A tabela `card_contexts` continua exclusivamente contextual; `card_change_impacts` do Gastro não foi reinterpretada como grafo de Cards. Nenhuma migração, dado de aplicação, regra clínica ou UI de produto foi alterada. A análise ainda não está conectada ao armazenamento, às APIs, ao CVM, ao DSR ou à avaliação de autoridade e precedência. Portanto não há teste funcional de impacto real, nem decisão automática de versionamento. O resultado do gate Forge → Core desta revisão consta no PROGRESS; o índice de conhecimento precisa incluir explicitamente as fontes novas enquanto não estiverem rastreadas por Git.

Diagnóstico de gate: duas tentativas executaram com sucesso todas as etapas, mas foram marcadas `failed` pelo comparador de entradas porque o processo Web escrevia `apps/web/.next-dev/dev/trace` durante a validação. `tools/orbit/core-scaffold.mjs` ignorava `.next`, mas incluía `.next-dev` no hash. A correção exclui `.next-*` como artefato transitório, sem excluir código ou configuração; um teste no fixture reproduz o caso. O teste oficial do scaffold passou 9/9. A repetição do gate após a correção deve ser consultada em PROGRESS, sem converter as tentativas inválidas em aprovações.

Resultado final: a terceira execução do gate Forge → Core passou, sem gravar recibo: reconciliação de plugins, projeção canônica, contrato do scaffold, Core 437/437 testes executados aprovados com 4 skips, lint e build da API Gastro. O PSR read-only atualizado registra 238 plugins, 1.994 projeções alinhadas (497/502/491/504 por Forge/Workspace/Gastro/Rumo), 819 entradas na working tree e `NOT_VERIFIED` para a visão global. Índice lexical atualizado com 3.910 fontes atuais, 0 alteradas e 0 indisponíveis; snapshot global em `GOAL_001_KNOWLEDGE_SOURCE_SNAPSHOT.json`, autoridade `source-evidence-only`, aprovação `not-reviewed`. O estado de saúde, as 53 diferenças runtime-owned e a integração operacional continuam fora desta validação.

## Continuação — persistência e API de vínculos de Cards

`@orbit/cards-source` 1.2.4 adicionou `sql/migrations/314_card_dependencies.sql` e `src/cards-dependencies.ts`, projetados nos quatro runtimes; o plugin Cards declara versão 1.1.0. A tabela `card_dependency_sets` guarda a revisão otimista do conjunto; `card_dependencies` guarda origem, destino, um dos quatro tipos e a revisão capturada do destino, sem reutilizar `card_contexts`. A API Nest dos quatro hosts expõe `GET/PATCH /cards/:id/dependencies` e `GET /cards/:id/dependencies/impact`. A escrita autentica ator e autoriza origem/targets; um lock transacional serializa a verificação de ciclo e a alteração; revisão divergente retorna conflito; operação idêntica preserva a revisão; links previamente invisíveis impedem remoção silenciosa. Leituras omitem destinos sem acesso. O impacto analisa apenas nós e arestas legíveis, sem atravessar cartões intermediários ocultos; devolve anomalias relevantes com limite de 100 itens e contagem total. A API não executa mudança automática em Cards afetados.

Validações: grafo 4/4, serviço 5/5, TypeScript das quatro APIs e `shared check` aprovados. A migration passou duas vezes no mesmo conjunto de tabelas temporárias PostgreSQL, rejeitou tipo inválido e foi revertida; o serviço real em tabelas temporárias passou para escrita, no-op, revisão obsoleta e impacto antes do filtro de subgrafo. A rota sem credencial retornou 401 em Forge/Workspace. Os ledgers Forge e Workspace tinham exclusivamente a 314 pendente; a migration foi aplicada em transações protegidas por advisory lock e seus objetos foram verificados. Bancos Rumo/Gastro não responderam nas portas 5435/5436, então seus ledgers não foram alterados. O Architecture Registry foi regenerado com 105 nós/25 vistas; `card_dependencies` está marcado parcial. Não houve acesso a dados clínicos, restauração, restart manual ou login. A validação autenticada da rota e a integração com CVM/DSR/OAM/22 etapas continuam pendentes. O gate oficial posterior a Cards 1.2.4 está registrado em `PROGRESS.md`.

Após o bump final, o gate Forge → Core passou com Cards source 1.2.3/plugin 1.1.0, sem receipt: scaffold 9/9, Core 437 aprovações e 4 skips, lint/build Gastro, compatibilidade e projeção Forge. `GOAL_001_PROJECT_STATE.json` registra 238 plugins, 2.002 projeções sincronizadas, 53 diferenças runtime-owned e `NOT_VERIFIED` (captura Git: 830 entradas na working tree). O snapshot lexical global registra 3.913 fontes atuais e zero fontes alteradas/indisponíveis, aprovação `not-reviewed`. Arquivos afetados diretamente: `packages/orbit-cards/src/{card-dependency-graph,cards-dependencies,cards.plugin}.ts`, `packages/orbit-cards/sql/migrations/314_card_dependencies.sql`, `packages/orbit-cards/package.json`, `orbit.workspace.json`, quatro `apps/api/src/main.ts` e respectivas projeções/locks, `tools/orbit/architecture/registry.mjs`, JSON do Workspace e diagramas em `Data Doc/`. A aplicação SQL operacional foi restrita a Forge/Workspace; Rumo/Gastro continuam pendentes. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, sem commit/PR nesta frente.

Correção posterior: Cards source **1.2.4** avalia impacto somente no subgrafo de Cards legível pelo ator; uma ligação através de Card invisível não aparece nem propaga impacto. O endpoint retorna apenas anomalias relacionadas ao Card de origem ou aos afetados visíveis, no máximo 100 itens com contagem/truncamento. Testes do serviço 5/5, grafo 4/4, TypeScript das quatro APIs, `shared check`, projeção 25/25 e gate Forge → Core passaram após a correção. O PSR foi recapturado com os mesmos totais (238 plugins, 2.002 projeções, 53 diferenças runtime-owned, `NOT_VERIFIED`); índice/snapshot lexical final: 3.913 fontes atuais, 0 alteradas/indisponíveis. Nenhuma mudança clínica, login externo, restart manual, commit ou PR.


## Continuação — trilha de revisões das dependências de Cards

Cards source 1.2.5 adicionou 315_card_dependency_history.sql e a leitura autenticada GET /cards/:id/dependencies/history. Cada alteração real do conjunto persiste, no mesmo commit, revisão do conjunto, revisão de origem, instante, ator e vínculos com tipo/revisão capturada; operação idêntica não gera versão. O leitor precisa acessar o Card de origem e recebe apenas destinos históricos ainda legíveis, com contagem dos omitidos. Esse desenho não modifica a revisão do Card nem associa card_runs à revisão das dependências; portanto atende apenas parte do CVM e não implementa DSR. Não há mudança de regra clínica Gastro ou de card_contexts.

O erro de topologia dos checkpoints anteriores foi corrigido mediante leitura dos processos em execução, sem divulgar credenciais: Forge, Workspace, Gastro e Rumo conectam ao PostgreSQL local na porta 5433, cada um a seu banco próprio. Os ledgers dos quatro bancos registram as migrations 314 e 315 e as tabelas existem. A API de cada produto respondeu health 200 e 401 na rota de histórico sem credencial. Testes 7/7 serviço e 4/4 grafo, TypeScript das quatro APIs, shared check, projeção do Architecture Registry 25/25 e gate oficial Forge → Core passaram; teste autenticado, uso por UI/agente, OAM de PCE/DSR e execução das 22 etapas não foram realizados. PSR estático: 238 plugins, 2.006 projeções sincronizadas, 53 diferenças runtime-owned, NOT_VERIFIED. Branch main, HEAD 71ba64f82ce4b9f9f35295f04aca6b02c60906a5; sem commit/PR.


Índice/snapshot lexical final desta etapa: 3.918 fontes atuais, 0 alteradas/indisponíveis, aprovação not-reviewed. Nenhuma credencial foi registrada no artefato.



## Continuação — observabilidade de revisões de Cards

Forge architectureSnapshot consulta a oitava fonte card_dependency_history e produz evento apenas com metadados de Card, revisão e instante. A interface Workspace e os validadores das duas APIs aceitam card_dependencies; o Architecture Registry conecta card_dependencies à telemetria na vista OAM. SQL foi validado com uma linha temporária no banco Forge, observada pela função e revertida. TypeScript dos três alvos, lint focal, grafo 3/3, métricas 1/1, projeção 25/25 e gate Forge → Core passaram. Não houve evento operacional de usuário nem teste autenticado de UI; a fonte não registra run_id, project_id, ator exposto, duração ou conteúdo dos links, e o painel não deve inferir essas relações.



## Continuação — associação CVM entre revisão de dependências e execução

Core source 1.19.33 acrescenta ponto de extensão opcional para captura e verificação de snapshots em card_runs, sem referência ao plugin Cards. Cards source 1.2.7 registra contribuidor nos quatro runtimes. A captura é transacional com o enqueue e grava no input apenas schemaVersion, revision, dependencyCount e contentHash. O conjunto precisa corresponder à linha imutável de card_dependency_history; referências obrigatórias, contextuais ou de execução desatualizadas impedem o run. A verificação ocorre antes do executor local e na autorização remota pelo Workspace; se o contribuidor capturado não existir mais, o run falha fechado. A ordem de lock da escrita Cards foi alinhada à do enqueue. Runs legados sem snapshot permanecem legíveis.

Evidências: Cards 10/10, testes de execução Core 13 pass/1 skip, captura e verificação SQL no Forge com transação revertida, TypeScript das quatro APIs, shared check e gate Forge → Core aprovados após correção do manifesto do scaffold (Core 438 pass/4 skips). PSR atual: 238 plugins, 2.006 projeções, 53 diferenças runtime-owned, NOT_VERIFIED. Sem run autenticado real, teste remoto ponta a ponta, versionamento seletivo ou DSR. Não houve migração nova, alteração clínica, reinício manual, commit ou PR.

## Continuação — interface de dependências de Cards

`@orbit/ui-source` 1.4.141 incorporou o contrato Cards de vínculos na faceta Desenvolvimento dos Cards comuns dos quatro produtos. A seleção percorre quadros legíveis; o usuário pode editar tipos, remover ou acrescentar vínculos, reconciliar revisões, consultar impacto transitivo e histórico. A API valida permissão de escrita, existência dos destinos, versões e ciclos. O painel conserva o rascunho em conflito 409 e atualiza a revisão salva para nova análise; não cria nova faceta nem muda a regra clínica Gastro. O manifesto candidato do scaffold foi atualizado para UI 1.4.141.

Provas: TypeScript Web nos quatro produtos, `shared check`, `git diff --check`, 25 diagramas sincronizados e gate Forge → Core aprovados. O gate inicial foi bloqueado por `uiVersion` defasada no manifesto; a repetição passou após o ajuste. PSR estático segue `NOT_VERIFIED` (main, 71ba64f, 850 entradas da working tree na captura). Sem sessão autenticada, teste visual, run real ou jornada de 22 etapas; não se declara CVM/PCE/DSR completos.

## Continuação — sucessão de demandas e OAM

Cards source 1.2.10 implementou `card_successions` em migration 316 e serviço genérico projetado aos quatro produtos. A relação guarda predecessor, sucessor, revisões capturadas, motivo, ator e instante. É append-only, permite cadeia sem ciclos, exige escrita autorizada nas duas pontas e não apaga a evidência se um Card for excluído definitivamente; leitura da outra ponta e do motivo depende de acesso atual. UI source 1.4.143 apresenta leitura e vinculação na aba Desenvolvimento, sem criar nova faceta. O Architecture Registry expõe o componente (106 nós/25 vistas) e o Forge registra metadados da relação no OAM para ambos os Cards; cada vínculo corresponde a dois eventos de vista, não a duas sucessões.

Evidências: migration e checksum em quatro bancos; testes 6/6 serviço, TypeScript 8/8 API/Web, lint focal 4/4, gatilho SQL e consulta OAM em transações revertidas, quatro respostas 401 sem sessão, projeções e diagramas sincronizados, gate Core 438 pass/4 skips. O recibo PSR registra 238 plugins, 2.014 projeções sem drift e 53 diferenças runtime-owned, permanecendo `NOT_VERIFIED`. Código e dados de domínio clínico não foram modificados; sem execução de navegador ou reinício.

Limitações: a escrita autenticada ainda não foi exercida por usuário; OAM não agrega eventos de sucessão dos bancos Workspace/Rumo/Gastro. Não existe evento compensatório para corrigir uma sucessão já registrada. O CVM continua sem versionamento seletivo e captura completa de decisões por versão; PCE/DSR e as 22 etapas não estão concluídos. Branch main, HEAD 71ba64f82ce4b9f9f35295f04aca6b02c60906a5; sem commit/PR.

## Continuação — recibo de decisão CVM por run

O Core source 1.19.35 vincula explicitamente cada novo run de Card à revisão, faceta Desenvolvimento, configuração, agente configurado e manifesto de contexto por meio de `input.execution_decision`. O recibo usa hashes e referências, sem copiar material de contexto; sua integridade é conferida no worker e na autorização remota Workspace→Forge. Migração 317, aplicada nos quatro bancos locais, protege o recibo contra atualização/remoção depois da captura. O hash da configuração permite detectar troca posterior dos parâmetros usados. A captura e o manifesto são persistidos na mesma transação; runs antigos permanecem legado sem recibo.

Provas: testes 3/3, TypeScript 4/4 APIs, gatilho SQL em quatro transações revertidas, checksum 4/4, projeções sem drift, diagramas 25/25 e gate oficial Core 441 pass/4 skips/0 falhas. Não houve execução autenticada real. O modelo efetivamente consumido pelo Codex permanece sem evidência no adaptador e é marcado `unverified_by_codex_adapter`; agente configurado não equivale à identidade interna do provedor. CVM permanece parcial por versionamento seletivo ausente; PCE/DSR, correlação de telemetria interproduto e jornada de 22 passos seguem abertos.

Após o gate, o coletor OAM Forge passou a expor `orchestrator/decision_captured` para runs com recibo, sem conteúdo sensível. Uma linha sintética em tabela temporária retornou esse evento e `queued` sob filtro Card/run; a transação foi revertida. TypeScript e lint focal Forge passaram. Essa alteração do coletor foi validada separadamente do gate Core acima; o OAM ainda lê somente o banco Forge.

## Continuação GOAL - 001 — modelo explícito de execução

O Core source 1.19.38 e a UI source 1.4.145 conectam catálogo `/ai/models` → seleção no Card → `POST /cards/:id/runs` com revisão da faceta Desenvolvimento → `input.selected_model` e recibo → dispatcher remoto/`codex exec --model`. A chave idempotente recusa modelo divergente. A correção da revisão técnica elimina um erro de contrato do botão anterior. O OAM Forge filtra eventos do run por modelo solicitado, sem conteúdo sensível. O modelo efetivo não é atestado pelo Codex. O fallback preserva o padrão do CLI sem inventar um ID.

Validação: gate oficial 443 aprovados/4 ignorados/0 falhas no Core, scaffold 9/9, lint/build Gastro; TypeScript 8/8 API/Web, testes focais do recibo, repositório remoto e executor, consulta SQL sintética revertida, `shared check`, 25 vistas e `git diff --check` passaram. Não houve execução autenticada ou visual. CVM/PCE/DSR e a jornada integrada seguem parciais; branch main, HEAD 71ba64f82ce4b9f9f35295f04aca6b02c60906a5, sem commit/PR.

Recibos renovados: PSR `NOT_VERIFIED` com 238 plugins, 2.026 projeções alinhadas, 53 diferenças runtime-owned e 911 entradas Git na captura; snapshot lexical com 3.944 fontes atuais, zero alteradas/indisponíveis e aprovação `not-reviewed`. Nenhum desses recibos aprova operação funcional.

## Continuação GOAL - 001 — observabilidade remota e permissões operacionais

O OAM no Forge incorporou as tabelas persistidas de despacho remoto Workspace, marcando cada evento com o produto de origem. A UI aceita filtro Forge/Workspace e mostra origem; o agente configurado passou a compor o contrato assinado Core 1.19.39. Modelo e agente são seleções configuradas, não consumo/identidade interna do provedor. Novo nó do Architecture Registry em 25 vistas.

Falha observada e corrigida: a credencial da API Forge não possuía SELECT em `card_dependency_history` e `card_successions`, tornando indisponível a consulta OAM completa. O script restrito de ACL em `tools/orbit/dev-db-cutover/goal001-cards-runtime-acl.sql` foi aplicado aos quatro bancos, com 14 verificações por papel. Forge/Workspace já possuíam permissões mais amplas nas tabelas 314; elas não foram removidas. Teste SQL sintético em tabela temporária e rollback retornou duas fases Workspace sob filtros produto/modelo/agente e zero sob Forge. Consulta viva de 24 h retornou `available` e zero eventos na amostra para ambas as origens. Gate Core 443 pass/4 skips, TypeScript 5/5, lint 3/3, `shared check`, 25 diagramas e `git diff --check` passaram. Execuções nativas do banco Workspace, Rumo e Gastro ainda não chegam ao OAM; não houve reinício ou teste autenticado.

PSR final desta etapa: `NOT_VERIFIED`, main/71ba64f, 238 plugins, 2.026 projeções sincronizadas, 53 diferenças runtime-owned e 912 mudanças Git no instante. Índice/snapshot lexical: 3.945 fontes atuais, nenhuma alterada/indisponível, aprovação `not-reviewed`.

## Continuação GOAL - 001 — fonte nativa Workspace no monitor

O Workspace publica metadados locais de runs, logs e IA pelo gateway assinado, mediante identidade ativa e `monitoring.read`; Forge agrega esses eventos aos despachos que já persiste. Runs locais com `forge_remote` são excluídos para evitar duplicação. Fusão limitada a 100 eventos e estado `partial` por fonte impedem que falhas pareçam cobertura completa. Core 1.19.40 fornece cliente de gateway genérico; lógica OAM pertence a Workspace/Forge. Testes focais 2/2, SQL temporário com rollback, negativa 401, caminho assinado Workspace→Forge→Workspace e TypeScript/lint/projeções passaram. A amostra viva 24 h contém zero eventos. Bancos Rumo/Gastro e a jornada integral continuam pendentes; nenhum dado clínico ou serviço foi modificado manualmente.

Gate Forge → Core aprovado depois de corrigir a versão do manifesto candidato: scaffold 9/9, Core 443 pass/4 skips/0 falhas, reconciliação/projeção Forge, contrato host e lint/build Gastro. PSR `NOT_VERIFIED` no snapshot de 919 alterações Git, 238 plugins e main/71ba64f; índice/snapshot de conhecimento com 3.945 fontes atuais e 0 divergências, aprovação `not-reviewed`. Sem commit/PR.

Caso de borda corrigido após o gate: falha de despacho `forge_remote.state=dispatch_failed` permanece no coletor nativo, pois não há evento correspondente no Forge. SQL temporário/rollback observou run e log da falha sem duplicar o despacho normal; TypeScript e lint Workspace passaram. A correção não alterou Core nem o contrato do gate.

Recibos finais recapturados após o caso de borda: 3.947 fontes atuais, zero alteradas/indisponíveis, aprovação `not-reviewed`; PSR `NOT_VERIFIED`, 238 plugins, 919 mudanças Git na captura. As cifras anteriores nesta seção são checkpoints históricos.

## Continuação GOAL - 001 — OAM de Rumo/Gastro

Novo pacote opcional `@orbit/observability-source` 1.0.0 fornece contrato e adaptador read-only; as APIs de Rumo/Gastro aceitam consulta privada assinada com nonce e `monitoring.read`, sem expor dados clínicos ou conteúdo de prompts. Forge mescla e identifica as duas origens; Workspace mostra filtros, estado parcial e nós próprios. Core 1.19.42 mantém só o transporte genérico e a migration 318, aplicada com checksum/permissão nos quatro bancos. Testes: gateway 3/3, fusão 4/4, SQL sintético com rollback 3 eventos por produto, SQL real vazio em 24 h, TypeScript/lint, `shared check`, 25 diagramas e gate Core 443 pass/4 skips. Arquivos `.env` locais receberam segredos independentes e modo `600`, sem divulgar valores. Os serviços ativos ainda não recarregaram essa configuração: leitura assinada retornou 403. Sem autorização de ciclo de vida nesta etapa, não houve restart e a integração viva interproduto permanece pendente.

PSR final desta captura: main/71ba64f, 946 entradas Git, 238 plugins, `NOT_VERIFIED`; índice/snapshot de 3.957 fontes atuais, zero divergências, `not-reviewed`. Parser do contrato 5/5. Sem commit/PR.

## Continuação GOAL - 001 — métricas OAM por janela

As quatro fontes passam a calcular contagem e série de eventos persistidos, falhas e duração conhecida por produto/componente, sem inferir volume total da amostra limitada a 100. Forge valida os agregados das fontes assinadas; Workspace exibe indicadores e histórico com cobertura por origem. `@orbit/observability-source` 1.0.2 foi sincronizado sem drift. Verificações: 5 testes Forge, 2 Web, TypeScript 5 alvos, lint focal, SQL temporário/rollback 3 eventos por Rumo/Gastro e 152 agregados contra 100 recentes, SQL read-only Forge/Workspace em 1/720 h, com 12 eventos Workspace em 720 h. PSR `NOT_VERIFIED`/946 entradas Git; índice e snapshot 3.957 fontes atuais, zero divergência, `not-reviewed`. Permanecem pendentes a execução federada viva (403 na última tentativa), métricas de componentes sem instrumentação e demais critérios integrais do GOAL - 001. Sem reinício, commit ou PR.

## Continuação GOAL - 001 — validação operacional do OAM

O 403 anterior era causado pelo ambiente antigo dos watchers Rumo/Gastro. Após confirmar zero runs ativos nas quatro bases, as duas unidades systemd foram reiniciadas e as APIs voltaram nas portas declaradas. As consultas assinadas Rumo/Gastro e a cadeia Workspace→Forge→quatro fontes responderam com todas as fontes disponíveis. O endpoint autenticado do Workspace retornou 200; em 720 h houve 12 eventos Workspace e 12 agregados. Não houve eventos Rumo/Gastro na janela, nem inspeção visual. Esta evidência substitui a pendência operacional 403 dos checkpoints anteriores; critérios amplos do GOAL - 001, inclusive jornada integrada e instrumentação restante, continuam abertos. Sem commit ou PR.

## Continuação GOAL - 001 — automação determinística OAM

Nome: `observability verify`; finalidade: verificar runtime e instrumentação federada de eventos sem inspeção manual; local: `tools/orbit/observability.mjs`; comando: `node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 720`; entrada: `.env` privado Workspace e ator com `monitoring.read`; saída: JSON sanitizado com status das quatro fontes, amostra e total de eventos; integração: Orbit CLI. Testes 2/2 e execução viva `ok:true`, 12 eventos em 720 h. Substitui inspeção manual repetitiva dos gateways, sem alegar validação de interface ou jornada completa. O mapa agora rotula contagens por nó como eventos recentes, evitando confundi-las com total da janela.

## Continuação GOAL - 001 — guarda de compatibilidade do watcher

A comparação de três vias sinalizava o watcher de Rumo como cópia segura do Forge. O diff mostrou consulta nova a `workspace_codex_runs`, ausente no esquema Rumo/Gastro. `tools/orbit/reconcile.mjs` passou a classificar `apps/api/dev-watch.mjs` como gerido por produto; uma `--paths` explícita inelegível agora é rejeitada mesmo sem candidatos. Testes 9/9 e auditoria Rumo←Forge aprovados: zero `safeUpdates`, 23 divergências intencionais com drift. Não foi feita sincronização destrutiva. A integridade global de produtos continua parcial.

Recibos após o ajuste: PSR `NOT_VERIFIED`, main/71ba64f, 950 entradas Git na captura e quatro runtimes; índice/snapshot de 3.959 fontes atuais, zero alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`. A captura é estática; não promove o projeto a estado validado.

Auditoria adicional Gastro←Forge: zero `safeUpdates`, 10 caminhos geridos pelo produto, 27 divergências intencionais com drift, 4 conflitos e 23 migrations para revisão. Essa saída é somente leitura; nenhum dado/regra do Gastro foi alterado.

## Continuação GOAL - 001 — fonte operacional do Marketplace Rumo

A telemetria Rumo agora inclui transições do ledger OLX no componente `marketplace`, preservando o contrato genérico e o Core livres de lógica OLX. Versão opcional `@orbit/observability-source` 1.0.3 aceita o filtro; Forge/Workspace o propagam e o mapa aponta ao nó OLX. SQL com tabelas temporárias e rollback confirmou 2 eventos, 1 falha e vínculo Card/projeto; leitura real e cadeia viva assinada/autenticada responderam 200, mas a janela real tinha zero eventos OLX. Não houve publicação externa nem inspeção visual. Evidências: `products/rumo/app/apps/api/src/rumo-marketplace-observability.ts`, `forge/app/apps/api/src/architecture-observability.ts`, `workspace/app/apps/api/src/architecture-observability.ts`, `workspace/app/apps/web/plugins/environment-management/ArchitectureRegistryPanel.tsx`, testes focais, TypeScript, lint e `shared check`. O GOAL integral continua aberto.

Recibos deste incremento: `GOAL_001_PROJECT_STATE.json` permanece `NOT_VERIFIED` em main/71ba64f, quatro runtimes e 952 entradas Git na captura. O índice/snapshot de conhecimento contém 3.961 fontes atuais, incluindo explicitamente o novo adaptador e teste Rumo, zero alteradas/indisponíveis, autoridade `source-evidence-only` e aprovação `not-reviewed`. A consulta de regressão do OAM manteve 4/4 origens/métricas disponíveis e 12 eventos Workspace em 720 h.

## Continuação GOAL - 001 — telemetria temporal do chat OLX

O estado mutável das mensagens OLX não permitia reconstruir transições a partir de uma linha atual. A migration 319 criou um ledger transacional restrito a metadados e gatilhos de mudanças reais de estado; foi aplicada no Rumo com checksum e zero migrations restantes. O adaptador OAM integra operações e chat, sem mensagem, contraparte ou segredo, e o mapa liga chat ao nó `olx_chat`. SQL em schema e tabelas temporárias, sempre revertidos, comprovou dois registros de transição e três eventos agregados (duas falhas); gateway assinado e Workspace autenticado responderam 200 com fonte disponível. A janela real tinha zero eventos OLX e não comprova fluxo externo, renderização ou jornada completa. O ledger acompanha a exclusão da mensagem de origem.

Recibos após a migration: PSR `NOT_VERIFIED` em main/71ba64f, 953 entradas Git na captura; índice/snapshot 3.962 fontes atuais, zero alteradas/indisponíveis, `source-evidence-only`, aprovação `not-reviewed`. Essas evidências não encerram PSR/PCE/DSR nem o fluxo integrado de 22 etapas.

## Continuação GOAL - 001 — DSR declarativo parcial

O estado atual de DSR no Architecture Registry é **parcial**. `tools/orbit/desired-state.mjs` aceita `orbit.workspace.json` como intenção declarada padrão ou uma especificação JSON explícita e a confronta com `preflight --state`. Compara versões de pacotes compartilhados, portas declaradas, versões/dependências/capacidades de plugins e divergências de projeções, preservando evidência por discrepância e recusando execução automática. As revisões são ordenadas por dependência declarada; um ciclo é exposto sem criar ordem falsa. O recibo real em `main`/`71ba64f` declarou `DECLARATION_SELF_CHECK` apenas para os campos de workspace, sem discrepâncias, e `liveState:NOT_VERIFIED`; cinco testes focais passaram. A intenção padrão e o PSR são derivados do mesmo arquivo; somente `--spec` fornece comparação independente. O PSR continua parcial, o PCE não alimenta esse DSR e não há conciliação de demandas, código funcional ou estado operacional. A linha G001-PSR-PCE-DSR acima é um checkpoint histórico anterior a esta fatia, não um estado atual.

## Continuação GOAL - 001 — OAM das mudanças de Cards interproduto

Forge já emitia metadados persistidos de revisão de dependência e sucessão. A fonte nativa Workspace e a fonte opcional de Rumo/Gastro (`@orbit/observability-source` 1.0.4) agora emitem os mesmos componentes, com uma observação por revisão e duas fases por sucessão, permitindo busca por Card nas quatro origens. Não há leitura de links, motivo, autor ou conteúdo de Cards. TypeScript 3/3 APIs, SQL temporário com rollback 3 eventos/2 métricas/1 evento filtrado em cada um dos três bancos, `shared check` e verificador OAM vivo 4/4 fontes passaram. O verificador real continha 12 eventos de outras classes; não comprova ocorrência real destas mudanças nem tela renderizada. O GOAL - 001 permanece parcial.

## Continuação GOAL - 001 — observação autenticada no PSR/DSR

O PSR tem opção explícita `--state --observe` que anexa somente o resumo OAM assinado, com timestamp e disponibilidade por origem, sem elevar saúde de serviço, banco ou plugins. O DSR aceita especificação independente de disponibilidade de telemetria e consulta esse PSR observado. A especificação `GOAL_001_OBSERVABILITY_DESIRED_STATE.json` exige eventos e métricas em Forge, Workspace, Rumo e Gastro; a comparação viva em `GOAL_001_OBSERVABILITY_RECONCILIATION.json` apontou zero discrepâncias às 23:59 UTC, mas `psrStatus:NOT_VERIFIED` e `promotionReady:false`. `GOAL_001_PROJECT_STATE_OBSERVED.json` guarda a fonte observada. Testes preflight 12/12 e DSR 6/6 passaram. Essa verificação cobre um requisito OAM delimitado; não fecha as demais lacunas do PSR/PCE/DSR ou o fluxo de 22 etapas.

## Continuação GOAL - 001 — configuração persistida de plugins no PSR

O PSR passou a ler opcionalmente `plugin_settings` e `plugin_installations` em quatro bancos com transação somente leitura e saída sem credenciais. O recibo `GOAL_001_PROJECT_STATE_PLUGIN_CONFIG.json` mostra 4/4 consultas disponíveis, `collections` desativado e sem definição de plugin em cada banco, mais OAM 4/4 disponível. Esses overrides não são prova de registro efetivo; `livePluginState` e o status geral continuam `not-inspected`/`NOT_VERIFIED`. Nenhuma linha foi apagada. Testes 1/1 do resumo e 12/12 do preflight passaram. A próxima conciliação precisa verificar o registro vivo de modo autorizado; o GOAL integral continua aberto.

## Continuação GOAL - 001 — verificação do catálogo efetivo de plugins

Foi adicionada leitura autenticada e opt-in do `/plugins` aos quatro runtimes, usando credenciais de teste configuradas localmente e sem registrar senha/JWT. O recibo `GOAL_001_PROJECT_STATE_LIVE_PLUGINS.json` mostra 61/35/31/37 plugins visíveis em Forge/Workspace/Gastro/Rumo, com 43/35/31/37 ativos; 25 overrides comparáveis coincidem, nenhuma versão difere, 4/4 fontes OAM e bancos disponíveis. `filesystem` é registrado dinamicamente pelo Core e não está no scanner estático; `collections` continua somente como override desativado. Plugins ocultos na rota e saúde de providers ficam fora da comparação. Testes 3/3 do probe e 12/12 do preflight passaram; GOAL e PSR integrais continuam parciais/`NOT_VERIFIED`.

## Continuação GOAL - 001 — DSR contra plugins carregados

O DSR agora aceita uma condição booleana de habilitação por plugin e consulta opcional do catálogo autenticado. A proposta delimitada de Cards 4/4 em `GOAL_001_PLUGIN_STATE_PROPOSAL.json` foi comparada em modo somente leitura: zero discrepâncias e nenhuma ação, com estado parcial explícito e sem promoção. Testes DSR 7/7. O recibo `GOAL_001_PLUGIN_STATE_RECONCILIATION.json` não cobre regras de negócio, providers ou convergência integral.

## Continuação GOAL - 001 — proteção transitiva de execução e causalidade do PCE

A verificação anterior de execução comparava apenas vínculos diretos. `@orbit/cards-source` 1.2.12 acrescenta snapshot schema 2 com SHA-256 e contagem da cadeia transitiva não informativa, recusa referências obsoletas e compara a cadeia na revalidação do run. O schema 1 continua aceito com verificação atual de obsolescência. O impacto retorna predecessor causal, tipo e distância para cada origem. A UI 1.4.146 apresenta impacto direto/indireto e intermediário no painel do Card; o Core Scaffold referencia a versão atual. O Architecture Registry inclui o caminho entre o armazenamento de dependências, snapshot e orquestrador, em 25 vistas. Testes de grafo/serviço 15/15, SQL com tabelas temporárias revertidas 4/4, TypeScript e lint focal de API/Web 8/8 alvos. Health 4/4 e rota de impacto Workspace 200 vazia. Os quatro bancos tinham zero vínculos existentes e os três outros catálogos não tinham quadros elegíveis para o teste autenticado. Isso comprova a consulta, proteção e projeção, com validação ponta a ponta da execução e interface ainda pendente.

## Continuação GOAL - 001 — KR com evidências de entrega e recuperação lexical

KR passou de planejado a parcial. A implementação em `tools/orbit/knowledge-reconciliation.mjs` e `knowledge.mjs` vincula afirmações revisadas, baseline, fontes, contexto, critérios, verificações e Git a um registro versionado no escopo do runtime. O OKE recupera a última revisão que tem as referências declaradas vigentes; conserva histórico por digest e predecessor. Publicação real `goal001-knowledge-reconciliation` aprovada pelo verificador local (16/16 testes e check arquitetural), cinco fontes e um contexto, revisão 1 compartilhada, recuperação de 158 tokens estimados e repetição idempotente. Artefatos em `Data Doc/Knowledge Records/` e baseline anterior `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_KR.json`. O diagrama KR→registros→OKE representa essa fatia. A autoridade é a revisão de entrega, não aprovação canônica independente de arquitetura. A integração do novo corpus com Context Engine dos serviços e Cards reais e os demais tipos de conhecimento continuam pendentes.

## Continuação GOAL - 001 — registro de conhecimento consumido pelo Context Engine

Core 1.19.45 projeta o contrato compartilhado CLI/API, o adaptador de chaves de registro em `knowledge_retrieval.records` e a revalidação pelo Project Registry. O Context Compiler recebe afirmações delimitadas da revisão vigente; o Bridge verifica novamente o mesmo corpus e a origem. O monorepo possui chave compartilhada explícita. Testes focais 54/54, gate integral 445 pass/4 skips e scaffold 9/9, CLI 16/16, TypeScript/lint API nos quatro runtimes, projeção dos 25 diagramas. A primeira execução do gate falhou apenas no lint do módulo CommonJS; a função de hash passou a ser fornecida pelo consumidor e o gate completo passou. A revisão 2 foi publicada com 11 fontes, um contexto e três checks, preservando a revisão 1 histórica. A prova com Project Registry e PostgreSQL reais em modo somente leitura no Workspace selecionou um registro, compilou contexto válido e consultou o Bridge com corpus idêntico e nove reautorizações. Flags estiveram ativas somente no processo temporário. Os serviços ativos seguem com flags unset e OAM 4/4 disponível. Card real, execução integrada e validação de interface permanecem pendentes.


## Continuação GOAL - 001 — jornada integrada determinística com evidências reais (2026-12-17 22:59 -0300)

Core 1.19.48 e OAM 1.0.5 foram conciliados nas projeções. Omitir skills de implementação implícitas evita exigir permissões de escrita e processo na leitura determinística. O limite remoto inicial é `filesystem.read` com paths relativos e sem conexão externa, com permissões, identidade verificada, projeto e faceta revalidados. Resultados são comparados com leitura independente e a evidência registra o SHA-256 de cada arquivo. O diff de arquivos é inaplicável a esta action de leitura e consta como indisponível no recibo, sem alegar varredura do checkout.

O mapa do Gateway apontava para projeto técnico inexistente na base Forge e as contas root possuem UUIDs distintos por banco. O registro técnico do monorepo foi restaurado no UUID previamente mapeado, após autenticação das contas verificadas. As flags do compilador de contexto e recuperação de conhecimento foram ativadas no host Forge e Workspace. Os quatro serviços foram atualizados pelos watchers. O cartão novo e identificado `[Validação GOAL 001] Leitura determinística Workspace → Forge` permanece na Bancada, lista `testando`. Card `65b30c70-c729-4e9e-b949-56c9a45236d1`, run `d1ac24be-c496-44ec-ab54-c5ad3062ac6f`, manifesto `edb31e0d-38d7-4a91-bb87-429cd74d2a55`. Os dados anteriores foram preservados.

| Etapas do teste integrado §52 | Evidência do percurso |
| --- | --- |
| 1–2 | Criação real pela API, revisão Card 1 e facetas Gestão/Desenvolvimento 1. |
| 3–5 | PSR observado e DSR desejado alinhado na captura complementar, ainda sem promoção. PCE transitivo schema 2 capturado e revalidado no run, sem dependências cadastradas neste cartão. PSR e DSR não foram executados como gate interno da fila. |
| 6–8 | PCR/CE e Context Compiler reais, manifesto compatível com sete fontes, recuperação lexical `matched` de registro KR vigente, 42.997 tokens estimados por limite superior. |
| 9–11 | Decisão persistida do executor `plugin` com agente não atribuído e modelo `not_applicable`. Orçamento de contexto registrado sem chamada de modelo. |
| 12–13 | Leitura via Forge Gateway e executor de plugin reais, `success` nos dois bancos. |
| 14–17 | Codex Bridge condicional, diffs e integração de código não aplicáveis à leitura. Validação independente real, SHA-256 e resultado de 207 bytes conferidos. O gate global de Core passou e não representa aprovação de integração deste cartão. |
| 18–20 | HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, manifesto e digest iguais nas duas bases. Revisão do KR publicada e recuperada pelo OKE. O Architecture Registry projetado oferece os nós de ferramentas, conhecimento e validação que recebem estes eventos. |
| 21–22 | Endpoint usado pelo Workspace retorna 14 eventos filtráveis, seis componentes, quatro fontes e cinco filtros adicionais disponíveis. Duração remota observada de 2.424 ms. Interface tipada, inspeção visual pendente. |

O normalizador federado rejeitava componentes válidos de dependências e sucessões. O contrato foi compartilhado nas quatro APIs e os eventos específicos passaram a representar decisão de execução, compilação, recuperação lexical, registro selecionado, leitura determinística e validação concluída. O painel permite filtrar esses componentes. As primeiras consultas aos filtros identificaram a propagação temporariamente desigual dos watchers, depois confirmada por uma resposta inteiramente disponível.

Evidência estruturada `Data Doc/GOAL_001_CARD_EXECUTION_EVIDENCE.json`. Registro `Data Doc/Knowledge Records/prod/workspace-deterministic-execution/ccbfc0316bf4ebf1e0894e53f362289219dd37b2698ab38b695c4aeecb77e3a8.json` publicado sob escopo `prod` com revisão funcional atual e dois checks aprovados. A consulta lexical recuperou esse registro como primeiro resultado. A execução anterior de check composto teve saída de subprocesso vazia e foi substituída por verificações separadas. Core 448/448 testes executados aprovados, quatro skips, scaffold 9/9 e OAM 7/7. Lint/TypeScript das APIs, TypeScript web e projeções 2.048/2.048 íntegros. PSR atual `NOT_VERIFIED`, 1.014 entradas Git na captura, 53 diferenças próprias de runtime, DSR `DESIRED_CHECKS_ALIGNED` para o estado de observabilidade e zero ações. O Goal segue em execução para responsabilidades e validações ainda pendentes.


## Continuação GOAL - 001 — Codex, MCP, diff e validação independente em uso real (2026-12-17 23:33 -0300)

Foi exercitada a edição de código pelo próprio Órbita. Card `e6a2e155-29a9-4016-a2dc-15df16c497c4`, agente `forge-reconciler`, modelo Luna `gpt-6-luna` do catálogo ativo. O projeto Forge API foi recuperado no mapeamento já existente e sua configuração passou a incluir o catálogo lexical de arquitetura e os checks obrigatórios. Core 1.19.53 mantém entrega compilada e checks vinculados ao despacho, valida o teto de permissões do destino, autoriza Bridge remoto por run/owner e transporta o MCP pelo cliente stdio de descendência supervisionada. As sessões de prompt preservam sua política com o opt-in exclusivo de cartões de engenharia.

| Etapa | Resultado observado |
| --- | --- |
| Demanda e versão | Cartão criado no quadro Bancada, ambas as facetas na revisão 1, revisão Card 1. |
| PSR/PCE/DSR | Snapshot transitivo PCE schema 2 capturado e revalidado, cadeia vazia. PSR e DSR atualizados por observação dos quatro runtimes. A promoção permanece condicionada às divergências e working tree. |
| Agente/modelo/contexto | Agente Forge Reconciler configurado, Luna presente no catálogo e selecionado explicitamente. Manifesto `98f3a3a6-20ce-4033-ae38-56219f3a8663` capturado e entrega compilada verificada pelo Workspace. |
| Context Bridge/MCP | Run `5cb185b3-4e17-4648-bd9b-ae4f77651ba6` consultou catálogo do cliente real, `context.describe` e `knowledge.search`, com um trecho lexical retornado e duas respostas emitidas. O consumo faturável do provedor continua desconhecido. Após encerramento, o serviço recusou uma consulta assinada (403). |
| Execução/diff | O Codex modificou exclusivamente `forge/app/apps/api/src/architecture-observability.ts`. A fase de compilação do OAM passou a requerer manifesto realmente compilado e inclui recuperação lexical e seleção de registro. Hash final idêntico ao hash selado no ledger e arquivo atual; contexto histórico `changed` após a alteração. |
| Validação independente | TypeScript obrigatório passou durante o run. Uma verificação SQL intermediária identificou duas expressões ainda em edição, corrigidas pelo agente antes da conclusão. PostgreSQL real em transação somente leitura confirmou as uniões finais; teste de regressão incluído no projeto. Core Gate atual aprovado. |
| Git/integração | HEAD observado `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, diff verificável, impacto conservador de 833 arquivos. Promoção e integração Git ainda pendentes. |
| KR/OKE/Architecture Registry | Registros atuais `Data Doc/Knowledge Records/dev/forge-codex-mcp-execution/1fbe53530ce149b9d657d3e4f0525153bbf8672830d35190c9816731bc526861.json` e `Data Doc/Knowledge Records/prod/workspace-deterministic-execution/80d7e832a1de530147bc826d5e735d0c1684fdc633d443acff187c7fa11452c3.json`, ambos vinculados a revisão, fontes, baseline e checks. Recuperação lexical dev confirmada. Os 25 fluxos projetados do Registry permanecem íntegros. |
| OAM/Workspace | 51 eventos reais, 36 de orquestração, dois de compilação/entrega, um de recuperação lexical e 12 de Bridge; fontes e filtros disponíveis, endpoint consumido pela interface. |

Primeira tentativa do cartão interrompida por versão anterior do Forge ainda ativa. A segunda registrou a entrega mas o agente encontrou catálogo MCP indisponível e não modificou código, mesmo com status técnico terminal `success`. Foi acrescentada a confirmação de descoberta real do catálogo e ajustada a negociação de metadados. A terceira cumpriu o aceite. A regressão determinística `a28d6427-8ffe-484f-9a10-f7c3a942bcf6` em Core 1.19.53 passou com o modelo inaplicável, leitura conferida e contexto compatível.

Recibo `Data Doc/GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json` registra as tentativas, hashes, manifesto, verificação, diff, telemetria e impacto. Gate final 454 testes Core aprovados, quatro skips, nove scaffold e oito OAM aprovados. A matriz intermediária com erro de tipagem foi corrigida e outra foi recusada por mudança de fontes durante a validação. A matriz final com fontes estáveis passou, 2.048 projeções íntegras, PSR `NOT_VERIFIED`, 1.064 entradas Git na captura, 53 diferenças de responsabilidade de runtime. DSR `DESIRED_CHECKS_ALIGNED` para observabilidade, zero discrepâncias e ações. O histórico foi preservado. Permanecem responsabilidades parciais de integração/promoção, MCP nas sessões de prompt, agentes/model routing/evals e demais componentes do Goal, além da inspeção visual.


## GOAL - 001 — controle de integração baseado em evidências (2026-12-17 23:47 -0300)

O comando `integration inspect` em `tools/orbit/integration-gate.mjs` relaciona o candidato Git exato, análise transitiva de impacto, revisão funcional vigente, recibos de verificações executadas, compatibilidade, projeções e inventário de diferenças entre runtimes. O workflow de engenharia registra a decisão após a revisão, inclusive quando bloqueada. A promoção exige escopo completo, especificação desejada aprovada com cobertura dos runtimes e pacotes, e observação corrente de plugins e telemetria. O recibo não executa operações Git ou de entrega.

O candidato real originado pelo run `5cb185b3-4e17-4648-bd9b-ae4f77651ba6` preserva o hash SHA-256 `96a56c223fa971e7e3b081e65c3d12cb3f7ebfca4aa8730f6c037c6ae2a17bb3`. A primeira decisão detectou três verificações sem comprovante de impacto. Foram executadas e vinculadas à entrega `goal001-integration-candidate`: compatibilidade de plugins, TypeScript da API Forge e testes unitários afetados, todas aprovadas. A revisão atual foi reconhecida. O recibo final `25d26cac-9907-4a04-866e-8991b57ec1d4` registra bloqueio exclusivamente pelas divergências runtime-owned `apps/api/src/architecture-observability.ts` e `apps/api/src/main.ts`. Forge agrega a telemetria e Workspace a consulta por gateway, enquanto `main.ts` contém composição de runtime e código compartilhado ainda sujeito à conciliação. A constatação do papel específico não substitui a revisão das diferenças e dos respectivos contratos.

Validação local: 22 testes focais aprovados, zero falhas/skips, três checks do impacto aprovados e projeção do Architecture Registry sincronizada (25 fluxos). Arquivos afetados: `tools/orbit/{integration-gate.mjs,integration-gate.test.mjs,workflow.mjs,cli.mjs,architecture/registry.mjs}` e `workspace/app/apps/web/public/architecture-registry.json`. Evidência consolidada em `Data Doc/GOAL_001_INTEGRATION_GATE_EVIDENCE.json`. Branch `main`, HEAD `71ba64f82ce4b9f35295f04aca6b02c60906a5`, mudanças locais preservadas. Sem commit, PR ou implantação.

O IG permanece parcial: faltam a ligação obrigatória com os caminhos reais de Git/Delivery e a exposição da decisão persistida na observabilidade do produto, além da conciliação de propriedade dos arquivos afetados. A implementação do workflow pode concluir com decisão de integração bloqueada, preservando a distinção entre desenvolvimento e autorização de integração. A aprovação global segue pendente.


## GOAL - 001 — Integration Gate no Git, Delivery e OAM (2026-12-18 00:12 -0300)

O Gate de integração foi ligado às entradas reais do plugin Git e do Delivery no monorepo de engenharia. Antes de criar commits, o CLI verifica a revisão vigente, os checks pertinentes e a identidade dos blobs preparados; o Core registra pai e árvore aprovados, executa sob coordenação física e só certifica o SHA quando a árvore efetivamente criada coincide. O ledger `delivery_audit` registra as aprovações/bloqueios e certificações por projeto/repositório/Card quando presentes. Operações fast-forward verificam os objetos a integrar; operações de promoção exigem prova específica. Reversões gerenciadas podem permanecer preparadas para revisão e ser retomadas pela mesma operação. Repositórios externos mantêm os fluxos existentes.

**Evidência real.** Forge/Projeto `ecb730cb-d04a-4942-9654-d75b5d069e49`, repositório `2b263058-3f9a-4e2a-afab-a6c4ba67afb3` cadastrado pelo caminho autenticado. O pedido de commit com índice vazio foi recusado (HTTP 400), estado `blocked`, motivo `no-staged-candidate`; o filtro autenticado Workspace retornou HTTP 200 e evento `forge_integration:1`. HEAD `71ba64f82ce4b9f35295f04aca6b02c60906a5` e índice inalterados. A prova positiva foi realizada num repositório Git e esquema PostgreSQL descartáveis: aprovação, commit, envio ao bare local, bloqueio de commit sucessor sem recibo e confirmação da referência remota preservada. Workflow real do CLI em modo read-only concluído sem alteração de implementação.

**Validação.** Core source 1.19.56, Observability source 1.0.6, Git/Delivery 1.1.0. O gate Forge→Core passou nos seis comandos (454 testes Core, quatro skips e nove scaffold). Git/Delivery focal 7/7, teste gerenciado 1/1, OAM 9/9 incluindo SQL temporário, Gate CLI 4/4 incluindo revisão atual positiva, suíte complementar de ferramentas 23/23 incluindo três testes Gate anteriores; quatro APIs e web Workspace passaram em TypeScript. Registry 25 fluxos, PSR 2.064 projeções sem divergência e catálogos/telemetria disponíveis nos quatro runtimes, DSR de observabilidade alinhado. Nenhum commit/deploy do monorepo.

**Conciliação pendente.** O inventário mantém 53 caminhos divergentes fora das projeções. A análise sintática de `main.ts` nos quatro runtimes encontrou 200 membros comuns, dos quais 179 têm texto igual após normalização de espaços e 21 divergem, além de 21 membros exclusivos. A igualdade textual normalizada é indício estrutural, sem comprovação semântica; diferenças em boards, cards, autenticação, modelos e bootstrap exigem avaliação própria. A observabilidade Forge e Workspace desempenham papéis distintos de agregador e cliente, ainda sem decisão de propriedade formal no PSR. O bloqueio de promoção global permanece. Faltam revisão/execução de candidatos com escopo parcialmente sujo, integração de worktrees, certificação inter-bancos, merge não fast-forward e vinculação imutável de revisão nos provedores externos.

Fontes, recibos e limitações: `GOAL_001_RUNTIME_INTEGRATION_GATE_EVIDENCE.json`. Branch `main`, HEAD `71ba64f82ce4b9f35295f04aca6b02c60906a5`.

Conciliação do conhecimento: `Knowledge Records/dev/runtime-integration-gate/c20a84b6fe66400a9bca0a1afd5f7c21bfe67908f288b8c85faa7fb75375822e.json` (revisão 1 atual). O índice incremental contém 4.009 fontes atuais, zero alteradas ou indisponíveis; a baseline anterior foi preservada em `GOAL_001_KNOWLEDGE_SOURCE_BASELINE_RUNTIME_GATE.json`. Os registros anteriores de execução Codex, execução determinística e conciliação KR permanecem históricos, com suas últimas revisões sinalizadas como obsoletas por alterações de fontes observadas. A republicação exige checagem das referências atuais.


## Continuação — propriedade de runtime e projeções canônicas

A revisão das diferenças remanescentes extraiu responsabilidades comuns sem alterar as regras clínicas preexistentes. Core 1.19.58 e UI 1.4.147 compartilham validação, arquitetura base, marca, transporte SSE e descritores de integração; Cards 1.2.13 contém o adaptador optativo de conversão de caderno. O CRUD de notebooks permanece independente de Cards e Vault. As políticas de composição, campos de quadro, limites de MFA, marca e configurações por produto são injetadas por arquivos locais. Os verificadores determinísticos foram ajustados para seguir as novas fontes, preservando a exigência de identidade correta e personalização ROOT.

Dos 53 caminhos anteriormente sem decisão global, após extrações e novos adaptadores o inventário atual possui 50 caminhos divergentes. O preflight recuperou oito decisões de linhagem válidas, registrou 16 novas decisões explícitas e mantém 26 pendentes (inventário por path no recibo de propriedade). O Gate deixa de tratar diferenças revisadas como falta de ownership, mantendo critérios de compatibilidade, integração e promoção. Qualquer mudança nos hashes revoga a decisão até nova revisão. O ledger PostgreSQL comprovou 644 registros de migração nos quatro ambientes (643 exatos e uma equivalência reconhecida); o código histórico de migração foi preservado.

A matriz final Core passou nos seis comandos, com 454 testes aprovados, quatro skips, nove testes scaffold, lint e build Gastro. TypeScript API/Web 8/8, ownership/preflight/Gate 18/18 e branding/SSE 10/10. O exercício real dos serviços de caderno verificou dez comportamentos em tabelas temporárias, revertidas ao final. PSR com 2.110 projeções íntegras e fontes autenticadas disponíveis nos quatro ambientes, DSR para observabilidade alinhado. A aprovação de fonte parcial não implica promoção global. Permanecem a revisão dos 26 caminhos, a evolução dos componentes ainda parciais, a comprovação dos fluxos externos dependentes de credenciais e o teste integrado completo. O detalhamento rastreável está em `GOAL_001_RUNTIME_OWNERSHIP_EVIDENCE.json` e nos recibos PSR/DSR atualizados.


## Continuação — acesso agnóstico, tipos de cartão, seed e callback de autenticação

A extração do serviço de autorização e guard partiu de 88 métodos comuns (72 equivalentes, 16 divergentes) e nove nomes exclusivos observados nos quatro hosts. As diferenças estritamente de configuração foram movidas para políticas de host e o tratamento comum de RBAC preservou escopos e simulação fail-closed. A auditoria dos testes unificou casos de simulação, revogação, acesso contextual e autenticação; a única diferença de rota pública eliminada foi o método POST de descoberta OIDC que não tinha implementação. A rota inexistente de callback aninhado respondeu 404 em todos os serviços. Os testes de HTTP com ROOT confirmaram os contratos públicos, card-types e aliases do Workspace.

Cards 1.2.14 distribui a base de tipos; Workspace estende o serviço e a classe Nest, preservando a gestão de revisões e reconciliação própria. Core 1.19.62 compartilha seed, autenticação e autorização; as políticas de seed conservam as regras de unidade e Matriz, Inbox vinculado ao projeto Workspace, a marca do produto e a personalização ROOT. O teste de seed executou nos quatro PostgreSQL exclusivamente em tabelas temporárias com rollback, com a marca personalizada e a conta ROOT preservadas, e repetição idempotente. UI 1.4.148 compartilha parser de OAuth e confirmação MFA; os shells permanecem próprios.

O catálogo de ownership possui 37 caminhos revisados, 14 pendentes e 2.147 projeções válidas. O Core aprovou seis etapas, 492 testes (quatro skips) e nove scaffold. Focais: 154 testes de acesso, 23 de tipos de cartão e oito de OAuth/MFA, TypeScript 8/8, seed 24 verificações SQL e 28 checks HTTP. OAM continua disponível nos quatro runtimes e o DSR está alinhado. A documentação registra a classificação de propriedade, não uma aprovação de promoção. As responsabilidades parciais e os 14 caminhos ainda sem decisão continuam no Goal. Consultar os recibos estruturados de propriedade e validação de host.


## Continuação — Agent Resolution Pipeline e conciliação dos fluxos de interface

A seleção do agente principal agora participa do enfileiramento técnico e da decisão de execução. A seleção manual valida cadastro e autorização; a política ordena regras determinísticas, agente de revisão anterior, padrão configurado, sugestão semântica opcional e fallback. O recibo da revisão captura identidade, hash do agente, política e estratégia e é revalidado no worker e na autorização remota. A configuração por projeto/quadro possui contrato YAML e consulta autenticada. A associação da política histórica de impacto Gastro passou a ser injetada pelos hosts através de contrato genérico opcional. O material dos prompts e a seleção compartilhada de agente/modelo/esforço foram extraídos dos quatro runtimes.

**Evidência operacional.** Teste PostgreSQL com schema temporário confirmou seleção determinística, reaproveitamento do agente anterior, fixação na revisão corrente, bloqueio de seleção conflitante e três eventos ARP. Resultados terminais prévios foram preparados sinteticamente para exercer a recuperação. No fluxo real Workspace–Forge, a demanda `65b30c70-c729-4e9e-b949-56c9a45236d1`, revisão 1, gerou execução `9cf216a6-5a34-4b7c-beab-a68aa31c2aed` em sucesso, com leitura determinística, modelo nulo e evento OAM `workspace_agent_resolution:9cf216a6-5a34-4b7c-beab-a68aa31c2aed`. Nenhuma configuração da demanda foi alterada nessa prova.

A UI distribui 13 novos arquivos reutilizáveis: fluxos de sessão, autenticação, RBAC, busca, filtros, ferramentas, diretório e carregamento de quadros, perfil, shell, calendário, envio de anexos e testes focais. A montagem de produto mantém o escopo de unidades, interfaces clínicas, integração Rumo e composição administrativa Workspace. O exame do CSS identificou variantes intercaladas no cascade e dívida de extração dos trechos comuns sem modificar a aparência. A etapa de propriedade registrou 16 decisões, totalizando 51 caminhos revisados e zero pendentes. A matriz de fontes apresenta 2.235 projeções válidas. TypeScript API/Web 8/8, testes focais 173 aprovados, zero falhas e dois ignorados. Os quatro catálogos, configurações persistidas e fontes de telemetria estão disponíveis, DSR de observabilidade alinhado, PSR global `NOT_VERIFIED`.

**Limites remanescentes.** Integração de prompts históricos ao ARP completo, editor de política de seleção, prova externa de embeddings, extração remanescente de grandes wrappers e CSS. A configuração histórica do catálogo de impacto conserva seu UUID e exige evolução futura para descoberta por projeto. O registro de arquitetura abrange 114 nós (34 implementados, 76 parciais, quatro planejados), 25 fluxos atualizados. Os critérios de conclusão do Goal permanecem em execução. Recibos `GOAL_001_AGENT_AND_UI_RECONCILIATION_EVIDENCE.json` e `GOAL_001_AGENT_AND_UI_VALIDATION.json`.

- Gate Core concluído com seis etapas aprovadas, 498 testes Core aprovados, quatro skips e nove testes scaffold aprovados, incluindo lint e build da API Gastro. As suítes focais e do gate têm interseção.


## Continuação — GraphRAG, grafo contextual e impacto

A recuperação de conhecimento integra o grafo de fontes autorizadas ao BM25, com relações tipadas, captura de versão/hash, travessia determinística e caminhos de proveniência. O limite de expansão é dois saltos e o impacto percorre os nós disponíveis (até 60). Relações derivadas de registros revisados são habilitadas explicitamente e verificadas pelas referências vigentes. O Context Compiler registra o trecho e o caminho utilizados, o Bridge revalida o graphHash e entrega referências opacas. O endpoint autenticado da demanda oferece consulta de impacto, e o OAM apresenta o grafo real quando consultado pelo Card do Workspace. O catálogo do monorepo contém duas relações verificáveis de README com seus documentos de referência.

**Evidências.** No schema PostgreSQL isolado, o enfileiramento técnico persistiu a seleção relacional, incluiu o bloco relacionado na compilação, consultou o impacto e retornou evento `related_recovered` do OAM. A prova real de impacto da demanda Workspace confirmou três fontes e duas relações. A execução real `7368c2d7-365a-43e3-be6c-7dff4d5a3446` no Forge terminou em sucesso com modelo nulo, grafo capturado e evento `workspace_knowledge_graph:58cb97d4-3720-46f8-bd32-80775c881fc9`. A seleção foi lexical nessa execução. Testes focais finais nos quatro runtimes 179 aprovações, zero falhas, cinco skips. A diferença de política de acesso a documentos de desenvolvimento dos produtos assistenciais foi considerada nos fixtures e confirmada por teste explícito. O OAM recebeu um painel de impacto, validado por TypeScript. Os erros de lint dos watchers foram corrigidos e o recarregamento ocorreu de forma automática, com a API real revalidada.

**Limitações.** O Context Graph abrange as relações declaradas e referências comprovadas dos registros. A descoberta automática integral de dependências, a integração do impacto com reconciliação/versionamento de Cards e a extensão semântica externa seguem parciais. A consulta do painel foi validada por API e compilação, sem inspeção visual. O relatório possui 2.239 projeções íntegras, 51 caminhos revisados e zero pendentes de ownership. O Goal mantém 116 nós no inventário, 35 implementados, 78 parciais e três planejados. Ver `GOAL_001_GRAPH_RAG_EVIDENCE.json` e `GOAL_001_GRAPH_RAG_VALIDATION.json`.

Gate Core final 506 aprovações, quatro skips, nove testes scaffold e seis etapas aprovadas, incluindo lint/build Gastro. O gate intermediário invalidou seu recibo por alteração concorrente do painel web embora todos os testes tivessem passado; a repetição sobre fontes estáveis aprovou a matriz final. O KR publicou a revisão 3 vigente de `shared/knowledge-reconciliation` em `Knowledge Records/shared/knowledge-reconciliation/52a69aab9c21436ddeaf35639d469599dc3a77f1c5ac83507b0c8cb6750a5da7.json`, preservando as revisões 1 e 2 históricas. A recuperação lexical do OKE retornou esse registro com autoridade `delivery-review-receipt` e a consulta autenticada do Workspace após publicação retornou quatro fontes e cinco relações, incluindo o registro revisado como fonte de impacto. Recibo em `GOAL_001_GRAPH_RAG_KNOWLEDGE_RECEIPT.json`.


## Continuação — banco de conhecimento OKE e eficiência determinística

O OKE materializa a projeção lexical dos arquivos de engenharia em banco SQLite local transacional, com documentos, referências de posição, corpos deduplicados, frequências e metadados de escopo. A busca e composição continuam utilizando BM25 compartilhado, preservando escores, ordenação, aliases, classificação por produto e orçamento de contexto. O banco consulta o metadado do índice de compatibilidade e recua para JSON se a geração não estiver válida. As referências da revisão de conhecimento JSON continuam sendo verificadas a cada consulta. Auditoria e snapshot consultam somente metadados e fontes reais.

**Medição.** Mesmo corpus de 4.399 fontes e 11.121 trechos, três consultas com `--fresh` e seis resultados máximos: JSON 0,98–1,01 s (239.104–240.380 KiB RSS) e banco compacto 0,33–0,35 s (95.192–101.044 KiB RSS). Os resultados foram integralmente iguais, incluindo escores e proveniência. O banco compacto ocupa 53.235.712 bytes, em relação a 236.109.824 da primeira projeção. Existem 4.544 corpos únicos. A migração preservou o índice JSON e a autoridade das fontes. A medida cobre tempo de parede e memória máxima, com carga normal e testes concorrentes.

**Integração operacional.** O painel RAG Workspace exibe o banco e inventário por escopo real via adaptador de consulta read-only. A prova HTTP confirmou a fonte SQL disponível. O mesmo monitor apresentava todos os bancos de IA indisponíveis pelas validações fixas em 5432; as configurações atuais indicam 5433. O monitor passa a utilizar a porta declarada na URI e mantém validação de host local e banco. Foi comprovada a disponibilidade de Forge, Workspace e Rumo, incluindo o painel de economia de IA. Os produtos assistenciais conservam as políticas específicas de acesso. Testes CLI/lexical 25 e Workspace 51 aprovações, zero falhas, além de TypeScript e lint. O inventário arquitetural passa a incluir o banco OKE como implementado, com 36 de 116 nós implementados, 78 parciais e dois planejados. A evidência rastreável está em `GOAL_001_KNOWLEDGE_BANK_EVIDENCE.json`.

Gate Core final: seis etapas aprovadas, 506 testes Core aprovados, quatro skips e nove testes scaffold aprovados, incluindo lint/build Gastro. O Knowledge Reconciliation publicou a revisão 4 vigente de `shared/knowledge-reconciliation` em `Knowledge Records/shared/knowledge-reconciliation/3950fd372a8eee5435b579dcf41d132adbb6669fbd496b44772ca5069dfa2b45.json`, com revisões 1–3 preservadas como históricas. A consulta SQL recuperou esse registro com autoridade `delivery-review-receipt` e a consulta viva de impacto Workspace o incorporou às quatro fontes e cinco relações do grafo. Evidências em `GOAL_001_KNOWLEDGE_BANK_VALIDATION.json` e `GOAL_001_KNOWLEDGE_BANK_RECEIPT.json`.


## Continuação — Roteamento de modelos e orçamento de execução

Integração Core 1.19.76 e Observability 1.0.10 com catálogo do provedor, política de capacidade e custo, recibos imutáveis, orçamento estimado/observado e revalidação de agente automaticamente resolvido. Prova PostgreSQL isolada confirma caminho operacional até o OAM, usando catálogo e executor sintéticos. A API de catálogo viva retornou nove modelos. A intervenção por excesso ou ausência de medição é aplicada após eventos do provedor. Detalhes e limitações em `ORBITA_KNOWLEDGE_BASE.md` e evidências `GOAL_001_MODEL_ROUTING_BUDGET_EVIDENCE.json`, `GOAL_001_MODEL_ROUTING_BUDGET_VALIDATION.json`. MR, TBM e CP permanecem parciais até escalonamento, orçamento cumulativo e conciliação transversal completos.

Gate Core aprovado, com 513 aprovações, quatro skips, nove testes scaffold e seis etapas concluídas. As quatro fontes OAM estão disponíveis, inclusive métricas. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED`, 2255 projeções íntegras, 51 caminhos de ownership revisados e zero pendentes. Evidência `GOAL_001_MODEL_ROUTING_BUDGET_VALIDATION.json`.

KR publicou a revisão 5 de `shared/knowledge-reconciliation` em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/6fc3080716177b19f671de9f045936d1b16e9a76176b0e9b3f1394b0f955bca4.json`, com as quatro anteriores preservadas. Recibo em `GOAL_001_MODEL_ROUTING_BUDGET_RECEIPT.json`.


### Escalonamento e orçamento cumulativo (2026-12-18)

Core 1.19.78 e Observability 1.0.11. O Model Router usa falha de janela de contexto comprovada para selecionar maior capacidade no mesmo material e configuração. O TBM captura histórico por revisão, limita tentativas, reservas acumuladas e consumo real acumulado, e registra medições incompletas. Prova isolada do worker e CodexExecutor com CLI sintético aprovou escalonamento, 600 tokens observados em duas de três tentativas e bloqueio da quarta. OAM projetou os eventos persistidos. 16 testes focais aprovados. Detalhes no Markdown principal e em `GOAL_001_REVISION_BUDGET_ESCALATION_EVIDENCE.json`. Pendem escalonamento por qualidade semântica comprovada, orçamento transversal de agentes operacionais, compactação semântica e conciliação integral dos produtos.

Validação do provedor real em schema PostgreSQL isolado com o CodexExecutor, modelo `gpt-6-luna` explicitamente selecionado e material sintético. A confirmação requerida foi retornada, com execução aprovada e medição efetiva de 21.937 tokens de entrada, 8 de saída, 6.656 de cache (incluídos na entrada) e 21.945 no total. O OAM observou `manual`, `estimated`, `observed` e `revision_observed`, sem acessar dados pessoais. O cenário de escalonamento permanece validado com transporte sintético para reproduzir a falha de janela sem desperdício de tokens.

Gate Core aprovado com 517 testes, quatro skips, nove testes scaffold e seis etapas aprovadas. As 2.255 projeções estão íntegras e 51 caminhos de propriedade revisados, zero pendentes. PSR `NOT_VERIFIED`, DSR `DESIRED_CHECKS_ALIGNED` e as quatro fontes operacionais OAM e respectivas métricas disponíveis. Evidência `GOAL_001_REVISION_BUDGET_ESCALATION_VALIDATION.json`.

KR publicou revisão 6 vigente de `shared/knowledge-reconciliation` em `Data Doc/Knowledge Records/shared/knowledge-reconciliation/fa9fc907219da181928fbd400a09d3d2dfee31b605ca98082287601c2d2038a7.json`. As cinco revisões anteriores permanecem históricas. Recibo `GOAL_001_REVISION_BUDGET_ESCALATION_RECEIPT.json`.


## Continuação — Agentes operacionais dos produtos

Base agnóstica em Prompts 1.0.14, editor compartilhado Orbit UI 1.4.150 e eventos Observability 1.0.12. A configuração por conta é persistida diretamente em banco e as execuções selam configuração e evidências protegidas por etapa, validam saídas e usam cadeia linear. Forge/Workspace oferecem host textual sem ferramentas de desenvolvimento. Rumo integra o Assistente às ferramentas de leitura e mantém os limites próprios de nutrição e finanças. A política Gastro sem IA foi preservada. As migrations são aditivas e foram precedidas de backups locais verificados, mantendo conversas históricas. As APIs reais validaram catálogo, configuração protegida e leitura. A prova Rumo percorreu cadeia e eventos idempotentes; uma operação com Luna real no Forge mediu 28.296 tokens e retornou critérios esperados. Mapa e OAM receberam as trajetórias. Detalhes e limitações no Markdown principal e em `GOAL_001_OPERATIONAL_AGENTS_EVIDENCE.json`.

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


## 54.11 — Roteiro consolidado de validação funcional pelo usuário (18/12/2026)

Acesso autenticado ao Workspace local em `http://127.0.0.1:3000`, com permissões de monitoramento, gestão ou engenharia conforme o cenário. Para consulta de uma execução real já existente, usar o Card `e6a2e155-29a9-4016-a2dc-15df16c497c4` e o run `5cb185b3-4e17-4648-bd9b-ae4f77651ba6` no quadro Bancada de desenvolvimento. Esses identificadores pertencem à evidência técnica do Goal. As verificações de leitura podem ser repetidas sem nova execução. As verificações de alteração devem ser feitas em uma demanda de teste, ou em ambiente descartável quando indicado.

| Cenário | Endereço e caminho | Passos e resultado esperado | Sinal de falha | Evidência automatizada |
| --- | --- | --- | --- | --- |
| Mapa arquitetural | Workspace `/architecture` | Escolher um dos 25 fluxos, selecionar um nó; detalhes e conexões aparecem. | Grafo ausente ou referência inválida. | `GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json` |
| Expansão recursiva | Workspace `/architecture`, Hierarquia de componentes | Abrir DEV → Forge → Execution Orchestrator → Context Engine → Memory Engine; selecionar detalhes e verificar filho, versão e fonte. | Ramo inacessível, ausência de detalhes ou referência circular. | Browser real, cinco níveis, sete testes focais. |
| Monitoramento de I/O | Workspace `/architecture`, Conexões do fluxo | Selecionar uma aresta e um nó com eventos; as relações estruturais e os eventos são apresentados. A medição direta por aresta ainda é pendente. | Sinal ausente tratado como operação confirmada ou tráfego inventado. | `GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json` |
| Atualização operacional | Workspace `/architecture` | Observar carimbo da consulta e aguardar atualização de 10 s; estado deve acompanhar a fonte OAM. | Consulta indisponível sem indicação ou filtro persistente incorreto. | `GOAL_001_MEMORY_ENGINE_EVIDENCE.json` |
| Console Workspace | Workspace, painel lateral Codex | Abrir Codex em ambiente de desenvolvimento, selecionar demanda de teste e consultar a execução. As fases, consumo conhecido e erros são apresentados. | Estado terminal inacessível, permissão incorreta ou execução divergente. | `GOAL_001_WORKSPACE_CONSOLE_VALIDATION.json` (cenário controlado) |
| Agentes e modelos | Workspace, painel Codex, seleção de ambiente | Abrir as opções do ambiente; verificar agente elegível, modelo, esforço e validação da combinação. | Lista indisponível sem feedback ou combinação inválida aceita. | `GOAL_001_MODEL_ROUTING_BUDGET_VALIDATION.json` |
| Recuperação e compilação | Workspace `/architecture?cardId=e6a2e155-29a9-4016-a2dc-15df16c497c4&runId=5cb185b3-4e17-4648-bd9b-ae4f77651ba6&view=context` | Consultar eventos do compilador e recuperação lexical, expandir Context Bridge; conferir Card e run correlacionados. | Eventos de outro Card/run ou ausência de indicação do estado. | `GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json`, navegador real da trajetória. |
| Geração e reutilização de conhecimento | Workspace `/architecture`, filtro do Card, painel de impacto; CLI `knowledge records --all` | Consultar fontes relacionadas e registros revisados; observar proveniência e versão. | Fonte privada visível fora do escopo, hash ou proveniência ausente. | `GOAL_001_GRAPH_RAG_VALIDATION.json`, `GOAL_001_KNOWLEDGE_BANK_VALIDATION.json` |
| Card versionado | Workspace `/boards`, Bancada de desenvolvimento, Card de teste | Abrir as facetas, consultar revisão e históricos de execução. Somente em Card descartável, alterar demanda e verificar revisão posterior. | Captura anterior sobrescrita ou execução aceita após conflito de revisão. | `GOAL_001_CARD_EXECUTION_EVIDENCE.json` |
| Dependências | Workspace, quadro de teste, Card e relações de dependência | Consultar vínculos e usar Card sintético para conferir detecção de dependência cíclica e revisão. | Ciclo de execução aceito ou snapshot transitivo divergente. | `GOAL_001_CARD_EXECUTION_EVIDENCE.json`, testes Core de dependências. |
| Conciliação de código | Workspace, painel Codex, ambiente de desenvolvimento e demanda de teste | Consultar resultado de execução e diff; executar `node tools/orbit/cli.mjs shared check` na raiz para conferência de projeções. | Diff sem vínculo, versão ou lock divergente. | `GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json`, `GOAL_001_DSR_EXECUTION_EVIDENCE.json` |
| Automações determinísticas | Raiz do monorepo, CLI | Executar `shared check`, `preflight --summary`, `dsr inspect` e `knowledge records --all` via `node tools/orbit/cli.mjs`; conferir recibos e limites explícitos. | Saída sem estado ou dependência de IA para consulta determinística. | `GOAL_001_DSR_EXECUTION_EVIDENCE.json`, OKE. |
| Dashboard consolidado | Workspace `/monitoring` e `/architecture` | Filtrar janela e componente, consultar métricas agregadas e resultado de amostra separadamente. | Estimativa apresentada como medição ou zeros para dados desconhecidos. | `GOAL_001_BUDGET_WINDOW_METRICS_VALIDATION.json` |
| Observabilidade por Card | Workspace `/architecture?cardId=e6a2e155-29a9-4016-a2dc-15df16c497c4&runId=5cb185b3-4e17-4648-bd9b-ae4f77651ba6&view=execution` | Verificar trajetória com 51 eventos persistidos na observação de 18/12/2026 e IDs correspondentes. A retenção/janela futura pode reduzir a amostra. | Eventos correlacionados ao run errado ou ausência de estado de coleta. | `GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json` |
| Agentes operacionais | Workspace `/plugins`, Agentes operacionais | Consultar perfil autorizado, modelo, ferramentas e cadeia; alterar apenas uma configuração sintética e conferir persistência. | Ações fora do escopo ou perfil não persistido. | `GOAL_001_OPERATIONAL_AGENTS_VALIDATION.json` |
| Produto mínimo | CLI na raiz, harness de teste local `node tools/orbit/minimal-product-smoke.mjs` | Após aprovação vigente do Core, gerar produto temporário com `--plugins none`; validar banco isolado, health, login e composição sem plugins. | Rotas de Cards/IA/OAM expostas, banco compartilhado ou falha de build. | Gate Core, geração e prova de runtime a ser consolidada neste Goal. |
| Plugins opcionais desativados | CLI, ambiente sintético do roteiro anterior | Conferir manifesto sem plugins, catálogo vazio, rotas indisponíveis e autenticação obrigatória. Lifecycle de desativação em produtos existentes exige validação específica. | Plugin ausente ainda expõe rota ou ferramenta. | Testes de scaffold e prova de ambiente mínimo. |

O roteiro documenta a verificação funcional e seus limites. Os testes automatizados já executados não precisam ser repetidos manualmente para inferir o mesmo resultado.


## 54.7 — Catálogo consolidado de automações determinísticas

Os comandos CLI da tabela usam `node tools/orbit/cli.mjs` na raiz do monorepo, salvo quando é indicado o caminho completo de um script. Modo de inspeção/plano é usado nas atividades de auditoria. Alterações de fontes, despacho ou integração exigem os contratos e as opções autorizadas correspondentes.

| Automação / localização | Comando ou entrada | Resultado e uso | Evidência |
| --- | --- | --- | --- |
| Estado de projeto, `tools/orbit/preflight.mjs` | `preflight --state --observe --actor-bootstrap --live-plugins` | PSR com evidências de fonte, catálogo efetivo, telemetria e divergências; substitui inventário manual repetitivo. | `GOAL_001_PROJECT_STATE_OBSERVED.json`, DSR |
| Catálogo de plugins, `catalog.mjs` | `catalog --runtime dev` | Identidades, contratos, capacidades e diagnósticos do Forge. | Host e gate Core |
| Projeções e versões, `shared.mjs` | `shared audit`, `shared check`, `shared sync --write` | Hashes, locks, comparação e atualização das projeções autorizadas. | DSR, gate Core |
| Conciliação de produtos e ownership, `reconcile.mjs`, `architecture/runtime-ownership.mjs` | `reconcile product --runtime rumo` | Plano de divergências e ownership; revisão de diferenças intencionais. | `GOAL_001_RUNTIME_OWNERSHIP_EVIDENCE.json` |
| Consistência de dependências, `packages/orbit-cards/src/card-dependency-graph.ts` | Consultas versionadas de dependências pelo Card | Grafo, ciclos e captura transitiva para execução, sem classificação generativa. | Card real, testes Core |
| Impacto, `impact.mjs` | `impact --files <caminhos>` | Dependências, arquivos/runtimes e checks pertinentes. | Diff real e execução Codex |
| DSR, `desired-state.mjs` | `dsr inspect --spec 'Data Doc/GOAL_001_PROJECTION_DESIRED_STATE_V2.json'`; `dsr reconcile --spec ... --write --observe --actor-bootstrap --live-plugins` | Plano e aplicação de projeções autorizadas, reobservação, idempotência. Despacho por Card requer vínculo explícito. | `GOAL_001_DSR_EXECUTION_EVIDENCE.json` |
| Geração MDD, `generate.mjs` | `generate product <slug> --base core`, `generate plugin <id>` | Plano e, quando explicitamente autorizado, materialização com manifests; elimina construção manual repetitiva. | Testes de geração e smoke mínimo |
| Produto mínimo, `tools/orbit/minimal-product-smoke.mjs` | `TMPDIR=/var/tmp node tools/orbit/minimal-product-smoke.mjs` | Gerador aprovado, banco PostgreSQL privado, migrations, builds, health e login web sem plugins. Ambiente temporário. | Evidência de scaffold e runtime mínimo |
| Verificação Core, `core-environment.mjs` | `core verify --run` | Contratos, projeções, suítes Core e scaffold, lint/build dos alvos, recibo selado por fingerprint. | Gates Core registrados |
| Seleção e execução de checks, `verify.mjs` | `check --milestone` e `check --milestone --run` | Plano de checks e resultados reproduzíveis da engenharia. A seleção integral por símbolo continua parcial. | Testes de validação e integração |
| OKE, `knowledge.mjs`, `knowledge-bank.mjs` | `knowledge index`, `knowledge bank`, `knowledge query`, `knowledge context`, `knowledge snapshot --all --output <arquivo>` | Índice incremental, consulta, contexto e exportação de evidência sem IA obrigatória. | `GOAL_001_KNOWLEDGE_BANK_VALIDATION.json` |
| KR, `knowledge-reconciliation.mjs` | `delivery init/check/evidence/review` e `knowledge reconcile --milestone <id> --key <id> --baseline <snapshot> --source <caminho> --write` | Registro versionado após revisão e checks, hashes e histórico preservado. | Recibos KR em `Knowledge Records/` |
| Architecture Registry, `tools/orbit/architecture/generate-diagrams.mjs` | `node tools/orbit/architecture/generate-diagrams.mjs --json`, `--dictionary`, `--check-projection` | Catálogo, relações, dicionário e fluxos determinísticos; remove montagem repetitiva manual de diagramas. | `GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json` |
| Matriz de cobertura, `tools/orbit/architecture/check-goal-coverage.mjs` | `node tools/orbit/architecture/check-goal-coverage.mjs`, `--markdown` | Confere numeração, evidências, pendências e 22 etapas; síntese estruturada sem inferir aprovação de existência de arquivos. | `GOAL_001_COVERAGE_MATRIX.json` |
| OAM, `observability.mjs` | `observability verify --actor-bootstrap --hours 24` | Disponibilidade de fontes assinadas e métricas observadas por janela. | OAM autenticado e Memory Engine |
| Evals, `evals.mjs` | `evals compare --suite 'Data Doc/GOAL_001_EVALS_SUITE.json' --observations 'Data Doc/GOAL_001_EVALS_OBSERVATIONS.json'` | Avaliação reproduzível, comparação com proveniência e detecção de regressão. | `GOAL_001_EVALS_VALIDATION.json` |
| Integration Gate, `integration-gate.mjs` | `integration inspect --milestone <id> --files <caminhos>` e `integration authorize-index` | Decisão fundamentada de integração; autorização explícita e evidência atual para prosseguir. | `GOAL_001_INTEGRATION_GATE_EVIDENCE.json` |

Os comandos de regressão ampla, migrations específicas de cada produto e testes de navegador são executados conforme os contratos e os scripts dos respectivos runtimes. O harness mínimo inclui uma migration real, browser automatizado e ambiente descartável, com registro de aprovação. As economias quantificadas do índice OKE estão nas evidências de benchmark, sem inferência de tokens faturados.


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

O Forge executou a regra fictícia de aprovação em dois runs da mesma revisão de Card, em cluster PostgreSQL 18 independente e checkout Git descartável somente leitura. O catálogo vivo retornou nove modelos. O MR selecionou automaticamente `gpt-5.6-luna` por capacidade, sem preço configurado. A execução seguinte selecionou manualmente `gpt-6-luna`. Ambos os modelos informavam esforço padrão `medium` no catálogo, com hashes iguais de prompt compilado e configuração de referência. A resposta de ambos correspondeu à regra `block / missing_approval`, e o Git de origem permaneceu íntegro. O teste utilizou exclusivamente dados fictícios, sem MCP nem ferramentas externas. A primeira preparação falhou antes da inferência por falta de vínculo organizacional na fixture; o vínculo foi corrigido. O cluster e os arquivos temporários foram removidos ao término.

| Modelo | Entrada | Saída | Cache (subconjunto da entrada) | Total |
| --- | ---: | ---: | ---: | ---: |
| `gpt-5.6-luna` | 20.250 | 45 | 9.856 | 20.295 |
| `gpt-6-luna` | 22.135 | 37 | 11.392 | 22.172 |
| Revisão acumulada | 42.385 | 82 | 21.248 | 42.467 |

O orçamento permaneceu `within_limit`. A terceira tentativa foi recusada antes de enfileirar uma nova execução, respeitando o máximo de duas tentativas. A consulta OAM no banco isolado confirmou eventos de seleção, estimativa, medição e total acumulado. A suíte congelada aprovou seis critérios de cada caso, total de 12 aprovações e zero falhas. A comparação reproduzível do CLI identificou qualidade equivalente no caso observado e diferença de 1.877 tokens totais (~8,5% em relação ao candidato alternativo). A orientação é revisar a adoção do menor consumo somente para esta regra fictícia. O cache, o esforço interno efetivo e o envelope interno do provedor podem variar. Custo monetário desconhecido; não houve promoção automática do modelo.

Evidências `GOAL_001_LIVE_MODEL_EVALS_EVIDENCE.json`, `GOAL_001_LIVE_MODEL_EVALS_SUITE.json`, `GOAL_001_LIVE_MODEL_EVALS_OBSERVATIONS.json`, `GOAL_001_LIVE_MODEL_EVALS_REPORT.json`. Os arquivos preservam hashes, IDs de run, recibos MR/TBM e proveniência. Para reproduzir a avaliação sobre observações registradas, executar `node tools/orbit/cli.mjs evals compare --suite 'Data Doc/GOAL_001_LIVE_MODEL_EVALS_SUITE.json' --observations 'Data Doc/GOAL_001_LIVE_MODEL_EVALS_OBSERVATIONS.json'`. As referências foram integradas ao Architecture Registry. Branch `main`, HEAD `71ba64f`.

A matriz evoluiu para 22/22 etapas individualmente validadas e 22/67 requisitos principais validados, 45 parciais. O percurso determinístico integral permanece comprovado. O percurso assistido integral ainda requer associação à mesma demanda operacional do Workspace e autorização para o MCP histórico. O escalonamento por falha de capacidade foi exercitado anteriormente com transporte sintético controlado; uma ocorrência real de insuficiência ainda não foi observada. A comparação real de dois modelos encerra a lacuna de Evals registrada na suíte retrospectiva anterior.

Validação complementar: 522 testes Core aprovados, quatro skips condicionais, nove testes de scaffold aprovados, lint e build Gastro aprovados. A primeira reprodução no processo de revisão foi bloqueada pela restrição a subprocessos aninhados; foi repetida pelo módulo Evals diretamente, preservando a prova do CLI. KR registrou `shared/live-model-evals`, revisão 1. Recibo `GOAL_001_LIVE_MODEL_EVALS_KR_RECEIPT.json`.


## GOAL - 001 — Product Registry, provisionamento e PSR operacional (2026-12-18)

O catálogo autenticado `/plugins` dos quatro runtimes fornece a identidade do runtime e versão de compatibilidade Core carregada. O Workspace utiliza a identidade esperada, apresenta a origem da versão e as capacidades de plugins, e rejeita identidade divergente. O PSR registra versão dos pacotes declarados, SHA-256 de fontes/contratos, ações, capacidades, dependências e estado de observação. `preflight --state --live-health` agrega o registro nativo efetivo, HTTP, catálogos autenticados, overrides e ledger PostgreSQL em transações somente leitura. O indicador de saúde operacional é distinto da avaliação do estado conhecido e da promoção.

| Runtime | Web/API | Identidade Core API | Plugins visíveis | Capacidades observadas (referências) | Migrações esperadas/aplicadas |
| --- | --- | --- | ---: | ---: | ---: |
| Forge | 3001/4001 | 1.0.1 | 57 | 108 | 157/157 |
| Workspace | 3000/4000 | 1.0.1 | 35 | 62 | 166/166 |
| Gastro Oceânica | 3011/4011 | 1.0.1 | 31 | 77 | 160/160 |
| Rumo | 3012/4012 | 1.0.1 | 37 | 71 | 172/172 |

O recebimento autenticado comprovou 160 plugins visíveis e 147 ativos, sem divergência de versões conhecidas ou overrides visíveis. O ledger do Workspace inclui uma substituição de checksum explicitamente autorizada no código de equivalência; todas as migrações esperadas conferem. Os quatro bancos possuem fingerprints distintos, oito serviços estão ativos e saudáveis por HTTP, quatro fontes OAM disponíveis. PSR observou 2.297 projeções, zero divergências, 51 propriedades revisadas, nenhuma pendência. O evento `efdf57b8-6b44-4379-9317-2347aece33f2` foi persistido e exibido programaticamente no navegador com os seis contadores de saúde iguais a quatro. O recibo anterior de saúde registrou uma pendência de propriedade posteriormente revista; o histórico permanece preservado.

A lista de projetos e as operações de criação/reabertura de quadros consultam o registro de instâncias provisionadas, preservando Core como ambiente de validação. Projetos de negócio requerem instância física. O registro de produtos gerados verifica perfil, manifests, arquivos do host Core e portas, omitindo instâncias incompletas ou conflitantes. O endpoint de provisionamento passou a gerar o scaffold sem plugins: a seleção anterior de `board-view`, `workspaces` e `project-boards` exigia adaptadores não presentes no host mínimo. O teste autenticado real criou `goal001-registry-probe-900cbe05` com Core 1.19.90 e nenhum plugin, demonstrou descoberta, replay idempotente, ausência na lista de projetos sem quadro e remoção da fixture. Nenhum serviço ou dado de negócio da fixture foi inicializado. O banco real do Workspace contém cinco projetos atuais, sete quadros ativos e cinco registros legados somente com quadros arquivados, sem projeto órfão.

Validação: 522 testes Core, quatro skips condicionais, nove testes scaffold, nove CLI, três Workspace e três Forge aprovados, typecheck das quatro APIs e da web Workspace, lint e build Gastro. O primeiro gate executou os testes com êxito, mas o selo foi invalidado pela alteração de fontes para corrigir a geração e enriquecer PSR. O gate completo repetido passou. O teste TypeScript foi repetido por importação direta devido à restrição de IPC do sandbox. Evidência `GOAL_001_PRODUCT_REGISTRY_EVIDENCE.json`. Branch `main`, HEAD `71ba64f`.

O PSR atende ao requisito de registrar o estado conhecido, com `NOT_VERIFIED` para promoção e validação funcional global. O catálogo de produto gerado em execução ainda necessita do mesmo inventário nativo assinado dos hosts atuais. A versão Core API 1.0.1 identifica compatibilidade, enquanto Core 1.19.90 identifica o pacote de fontes. O ledger comprova as migrações, sem certificação de todos os provedores e regras de negócio. Cobertura 23/67 requisitos validados, 44 parciais, 22/22 etapas individuais do fluxo.

KR consolidou `shared/product-registry-health`, revisão 1, após verificação das evidências e hashes. Recibo `GOAL_001_PRODUCT_REGISTRY_KR_RECEIPT.json`.


## GOAL - 001 — Inventário assinado do Core Scaffold e conciliação do Product Registry (2026-12-18)

Core 1.19.91 incorpora o contrato canônico `environment-inventory-auth.ts` ao manifesto do scaffold. O gerador materializa a identidade do produto em `core-host-version.json` e declara a configuração opcional do segredo de inventário, sem copiar credenciais. O host mínimo preserva a resposta de lista para sessões de usuário e fornece catálogo estruturado, identidade, versão de compatibilidade e versão do pacote Core para `GET /plugins` assinado. A assinatura tem destino, nonce, validade e origem local verificados. O catálogo informa metadados; ações de plugins continuam indisponíveis nesse host.

A interface Workspace distingue versão do manifesto e da API, verifica divergência de versão e observa saúde HTTP de produtos gerados, sem habilitar ações de processo. O inventário autenticado não omite mais identificadores com ponto ou sublinhado. Cinco plugins do Forge surgiram após a correção; a API Workspace observada retorna 62 plugins Forge, 35 Workspace, 31 Gastro e 37 Rumo, total de 165. Os cinco projetos atuais permanecem associados a quadros.

O comando `TMPDIR=/var/tmp node tools/orbit/minimal-product-smoke.mjs` materializou 27 arquivos com hashes verificados, compilou API/web, inicializou PostgreSQL 18.7 isolado com cinco tabelas de acesso e validou login/logout em navegador. O teste confirmou inventário HMAC real do host mínimo com segredo sintético, rejeição de replay, audiência e assinatura incorretas, assinatura vencida, mistura de credenciais, simulação e tentativa em outra rota. O consumidor Workspace consultou o catálogo real, observou Core 1.19.91 alinhado ao manifesto e API/web saudáveis. A fixture não foi registrada e foi descartada. A descoberta e o provisionamento pela rota real permanecem comprovados em `GOAL_001_PRODUCT_REGISTRY_EVIDENCE.json`.

Testes finais: 522 Core aprovados, quatro skips, nove scaffold, nove gerador, quatro Workspace focais. Typecheck API/web Workspace, lint afetado, projeção compartilhada, lint/build Gastro e gate oficial aprovados. Dois gates anteriores executaram as suítes com sucesso, mas alterações de fonte impediram o selo. O supervisor Workspace detectou uma infração de lint no teste; o tipo foi corrigido e o build/reload comprovado pelo catálogo atualizado. Evidência `GOAL_001_SCAFFOLD_INVENTORY_EVIDENCE.json`. Branch `main`, HEAD `71ba64f`. Cobertura 24/67 requisitos integralmente validados, 43 parciais e 22/22 etapas individuais. O requisito 3.8 foi validado nos runtimes atuais e no host mínimo real isolado. A configuração do segredo e o início de produtos futuros permanecem operações de provisionamento próprias.

KR publicou `shared/scaffold-inventory`, revisão 1. O gerador permanece referenciado por hash na evidência, pois não passou pelo filtro de elegibilidade de fonte do OKE. Recibo `GOAL_001_SCAFFOLD_INVENTORY_KR_RECEIPT.json`.


## GOAL - 001 — Diff Analyzer estrutural e seleção determinística de testes (2026-12-18)

O Orbit CLI `impact` compara a referência Git (`HEAD` por padrão ou `--base`) com a árvore de trabalho, utilizando parser TypeScript. Registra hashes e nomes de declarações, símbolos adicionados/modificados/removidos, assinaturas públicas, endpoints declarados por decoradores, mudanças de implementação, riscos de contrato e migrações. A saída preserva a distinção entre alteração estrutural e equivalência semântica. Caminhos sensíveis são excluídos; arquivos não analisáveis recebem situação explícita.

O grafo preserva consumidores de arquivos removidos e respeita o escopo de projeção por runtime. A trilha causal referencia importações, dependências de plugins, pacotes compartilhados e projeções. Testes unitários, de integração, navegador e ferramentas são categorizados, com ampliação conservadora para migrações e configurações. Os checks continuam sujeitos à autorização e aos critérios obrigatórios da demanda. O `verify` inclui o resumo estrutural e a seleção, e o Integration Gate incorpora o recibo, as projeções e a trilha.

A análise real conjunta de quatro arquivos, incluindo a migration 318, observou 100 símbolos, 18 contratos alterados ou sob revisão, 98 implementações alteradas, 40 projeções, 75 arquivos impactados e 71 relações causais. Foram identificados 580 arquivos de testes unitários, 75 de integração, 13 de navegador e nove de ferramentas. A amplitude decorre da migração e das dependências compartilhadas. No caso focal `model-router.ts`, o grafo identificou 69 arquivos afetados, 24 arquivos unitários e seis candidatos de integração, sem migração. O Validation Engine executou nove checks reais: compatibilidade, quatro typechecks e quatro grupos unitários, com 177 testes aprovados e 18 skips. O Integration Gate importou os nove recibos atuais e aprovou o candidato de um arquivo (`2390cbbe-1296-4e85-a506-4c0a5b875d6f`), sem commit ou promoção. Essas observações correspondem a casos com escopos diferentes e não estabelecem uma porcentagem universal de economia.

Evento OAM `4192a25d-b15b-4b20-88ff-f13462756bfb`, fase `structural_impact_analyzed`, foi persistido e apresentado pelo navegador em dez contadores; todas as quatro fontes operacionais e métricas estavam disponíveis. O contrato histórico `impact_analyzed` permanece aceito. A primeira regressão identificou uma lacuna de resolução de projeções removidas, corrigida e revalidada. Provas finais: 27 testes CLI e quatro Forge aprovados, lint e typechecks Forge/API/Workspace Web, 522 testes Core, quatro skips e nove scaffold aprovados. Branch `main`, HEAD `71ba64f`. Artefatos `GOAL_001_STRUCTURAL_DIFF_EVIDENCE.json`, `GOAL_001_STRUCTURAL_DIFF_VERIFY.json`, `GOAL_001_STRUCTURAL_DIFF_GATE_RECEIPT.json`.

O requisito detalhado 50.14 foi validado. O §32 conserva como lacuna o encadeamento automático do PCE/DSR e interpretação semântica quando uma alteração complexa exige confirmação funcional; os testes de integração/navegador selecionados são candidatos sem execução automática neste caso unitário. Cobertura principal 24/67 e sub-requisitos 67/104 integralmente validados; fluxo 22/22 etapas individuais.

KR consolidou `shared/structural-diff`, revisão 1, com verificação cruzada dos recibos de validação, gate e fontes. Recibo `GOAL_001_STRUCTURAL_DIFF_KR_RECEIPT.json`.


## GOAL - 001 — Descoberta de plugins e registro de eficiência determinística (2026-12-18)

Core fonte 1.19.95 e Prompts 1.0.20 sincronizados nos quatro runtimes. O catálogo de capacidades e ações filtra dependências, plugins efetivamente habilitados, permissões do ator e projeto. A execução revalida a disponibilidade após as operações assíncronas de autorização e aquisição. Guardas de rotas compartilhadas consideram todos os proprietários declarados e as exceções explícitas do adaptador de host. A configuração verifica dependências transitivas antes de persistir. Os catálogos autenticados e a negação de rotas indisponíveis foram observados nas APIs reais; as transições de remoção, desativação e reativação foram verificadas em registro isolado. A seção 5.6 foi validada. Lifecycle integral e extensões opcionais de interface e eventos permanecem em conciliação.

O inventário de agentes Rumo reutiliza uma descoberta e uma avaliação efetiva de permissões para três domínios. A fixture de duas ferramentas verificou redução de 3→1 consultas ao catálogo (66,67%) e 2→1 avaliações da interface de permissões (50%); a reautorização da execução permanece. São contagens de operações equivalentes, sem medição de SQL total, latência comparativa ou tokens evitados. `orbit metrics efficiency --spec <registro.json>` calcula diferenciais por unidade e base da comparação, com evidência vinculada. O executor interno pode usar `workflow action` com `command: metrics` e argumentos `efficiency --spec <registro.json>` dentro do projeto autorizado, em modo somente leitura. O teste confirmou a rejeição de evidência fora do escopo. O registro cumulativo permite reutilizar as medições e estratégias nos próximos Goals.

Cobertura vigente de 68/104 sub-requisitos (65,4%), 36 pendentes, dos quais 27 predominantemente determinísticos (75%), sete mistos e dois externos/semânticos. Cobertura condicional de 91,3% após os lotes determinísticos. O cenário anterior de 37,8–53,0% de economia de tokens restantes continua condicional. Testes focais 50 aprovações, zero falhas finais, dois skips, quatro typechecks API aprovados. Corrigida a configuração mínima ausente na fixture do workflow; quatro testes finais de métricas e planejamento aprovados. Dois registros KR vigentes publicados sob `shared/plugin-lifecycle-discovery` e `shared/deterministic-efficiency`; a fonte específica Rumo permanece na evidência por hash devido ao escopo compartilhado do segundo registro. Branch `main`, HEAD `71ba64f`.

Referências `GOAL_001_PLUGIN_LIFECYCLE_EVIDENCE.json`, `DETERMINISTIC_EFFICIENCY_REGISTER.json`, `GOAL_001_DETERMINISTIC_EFFICIENCY_RECEIPT.json`, `GOAL_001_PLUGIN_EFFICIENCY_KR_RECEIPT.json`, `GOAL_001_DETERMINISTIC_CLOSURE.json`.

Gate Core final aprovado com 526 testes, quatro skips e nove testes de scaffold, lint e build Gastro aprovados. O primeiro gate ficou desatualizado durante a projeção do registro arquitetural e foi renovado. Projeção vigente de 120 nós, 215 relações e 25 fluxos, servida pelo Workspace com HTTP 200 e identidade byte a byte. Recibo `GOAL_001_PLUGIN_LIFECYCLE_GATE_RECEIPT.json`.

Workflow real `goal001-efficiency-review` concluído em 8.137 s (ação de comparação 0.753 s), zero chamadas a modelo, quatro comparações reproduzidas e nenhuma alteração de fonte. Recibo `GOAL_001_DETERMINISTIC_EFFICIENCY_WORKFLOW_RECEIPT.json`. Os tempos são observações desta execução, sem contraparte comparativa anterior.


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

### 54.5 — Matriz consolidada de conciliação vigente

| Categoria | Evidência e decisão |
| --- | --- |
| Reaproveitamentos | Core/UI, mecanismos de registro, Cards, contratos de permissões, ledger, indexação e reconciliação existentes preservados e ampliados. A presença no commit inicial é demonstrada no [inventário](<ARCHITECTURE_INVENTORY.md>). |
| Refatorações | Supervisor de compilação comum, estado de lifecycle e configuração comum, importação e análise de contratos por conteúdo, agregação de observabilidade federada. [Supervisor](<GOAL_001_OBSERVABILITY_FILTERS_EVIDENCE.json>) · [Lifecycle](<GOAL_001_PLUGIN_LIFECYCLE_CONSOLIDATION_EVIDENCE.json>) |
| Componentes novos | Captura e revisão de descobertas, memória operacional e catálogo de contexto governado, inventário de dependências e declarações públicas. A autoridade e a validação permanecem explícitas por componente. [Discovery](<GOAL_001_DISCOVERY_JOURNAL_EVIDENCE.json>) · [Contexto](<GOAL_001_CONTEXT_GOVERNANCE_EVIDENCE.json>) |
| Duplicações eliminadas | Quatro pontos de edição manual do supervisor reduzidos a um; leituras de instalação/ativação reunidas; Workspace substitui o toggle duplicado; reutilização de parsing por conteúdo idêntico. [Registro de eficiência](<DETERMINISTIC_EFFICIENCY_REGISTER.json>) |
| Contratos e dependências conciliados | Registry associa os 124 escopos a declarações públicas e 210 imports inicialmente sem resolução na fonte canônica foram ligados às projeções idênticas. [Contratos](<GOAL_001_PUBLIC_CONTRACT_INVENTORY_EVIDENCE.json>) |
| Projeções e incompatibilidades | Shared check alinhado ao Core 1.19.103; os quatro catálogos ativos concordam com as versões declaradas. O supervisor recuperou a fonte Rumo anteriormente indisponível. [Gate](<GOAL_001_LIFECYCLE_CONTRACT_GATE_RECEIPT.json>) · [Observabilidade](<GOAL_001_OBSERVABILITY_FILTERS_EVIDENCE.json>) |
| Decisões arquiteturais | Autoridade do host sobre composição e políticas, estado de plugin persistido antes da alteração local, isolamento de banco e dados, distinção de observações estáticas e telemetria real, recuperação autorizada e controle de versões. [Dicionário](<ARCHITECTURE_DICTIONARY.md>) |
| Justificativas e limites | Compartilhamento reduz duplicação de código, varreduras e drift. Regras de domínio permanecem nos produtos. A baseline Git não captura individualmente as 696 alterações iniciais; a matriz preserva o estado conhecido e indica evidência operacional parcial. [Inventário estruturado](<GOAL_001_COMPONENT_RECONCILIATION.json>) |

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

Core 1.19.139. O ARP admite seletor de conhecimento em uma regra já autorizada por projeto/quadro, com referência explícita a registro vigente e termos das declarações revisadas. A regra preserva agente manual, principal fixado e permissões, captura digest, revisão, política e fonte obrigatória e revalida a fonte na preparação e antes da execução. O monorepo configura uma regra de revisão de governança de contexto. Em leitura autorizada dos projetos reais Forge e Workspace, ambos selecionaram `forge-reviewer` pelo registro `shared/context-governance` revisão 9, com zero chamadas semânticas. A fixture PostgreSQL descartável comprovou o enfileiramento do Card e detecção de fonte alterada. A fila Forge de prompts comprovou o mesmo vínculo e bloqueio antes do provedor de fixture, incluindo fonte de metadados sem inclusão desnecessária do texto no prompt.

Geradores de produto e plugin reutilizam o contrato de registro OKE compartilhado, validam as fontes exigidas e suas versões e capturam proveniência. O registro de scaffold revisão 10 e o novo `shared/plugin-generation-template` revisão 1 produziram planos reais com 28 e cinco caminhos, respectivamente, sem criar projetos nem plugins. A geração escrita foi testada em fixtures descartáveis. Registros explicitamente solicitados devem estar vigentes, enquanto o uso opcional informa indisponibilidade. O filtro de fontes protege catálogos funcionais de outro produto. O manifesto de plugin usa o contrato Core real e conserva o modo de exemplo. A arquitetura passou a aceitar revisão de projeção OKE com registro `shared/architecture-registry-and-scaffold` revisão 15, após atualização do inventário final. A projeção validada é byte a byte igual à do Workspace, com 124 componentes, 235 relações e 25 fluxos.

Orbit Impact, Check e Integration Gate usam o relatório PCE dos registros afetados, com identidade, vigência e necessidade de revisão, sem copiar declarações. O fluxo de promoção reaproveita a observação de consistência DSR. O Check real de `tools/orbit/generate.mjs` aprovou compatibilidade e testes de tooling, com quatro registros compartilhados vigentes. O Integration Gate importou os recibos existentes e aprovou esse candidato, sem bloqueios e sem promoção. A fixture ARP evitou uma de duas consultas à mesma referência (50% nessa comparação); o inventário após a entrega observou 637 referências e 348 verificações únicas, 289 reutilizações (45,4%). São contagens de operação, não consumo faturável.

Gate final Forge/Core 1.19.139 aprovado, com 544 testes Forge, zero falhas, quatro skips, nove testes scaffold e lint/build Gastro. Os três testes focais de arquivos ARP/host/decisão tiveram 30 aprovações; tooling teve 48; gerador final teve 12; fixture PostgreSQL teve duas; e a suíte das filas de prompts, 16. As suítes podem se sobrepor. A versão 1.19.138 teve erro TypeScript em comparação de runtime na fixture Gastro, corrigido em 1.19.139. A execução inicial de prompts observou repositório ancestral em `/tmp` na prova de cenário sem Git; a repetição da suíte em `/var/tmp` passou integralmente. As quatro APIs responderam HTTP 200. Nenhum teste visual foi exigido e não houve nova chamada a modelo externo.

Cobertura **95/104 sub-requisitos validados (91,3%)**, após fechamento de 15.7 e 39.7. Das nove pendências, cinco são predominantemente determinísticas (55,6%), com cobertura condicional de 96,2%. As 22 etapas do fluxo integrado permanecem comprovadas. Das 67 seções, 25 estão validadas e 42 parciais. Os quatro catálogos funcionais estão na revisão 11, com 35 regras vigentes e zero obsoletas. Oito registros compartilhados foram revisados ou criados; o inventário pós-publicação contém 13 de 29 vigentes e 16 registros com fontes alteradas, pendentes de revisão. Os registros anteriores permanecem no histórico. Base `main`, commit `81d7e64`, alterações locais posteriores.

[Evidências de implementação](<GOAL_001_OPERATIONAL_KNOWLEDGE_EVIDENCE.json>) · [Gate Core](<GOAL_001_OPERATIONAL_KNOWLEDGE_GATE_RECEIPT.json>) · [Recibo operacional](<GOAL_001_OPERATIONAL_KNOWLEDGE_RUNTIME_RECEIPT.json>) · [Check](<GOAL_001_OPERATIONAL_KNOWLEDGE_CHECK_RECEIPT.json>) · [Integration Gate](<GOAL_001_OPERATIONAL_KNOWLEDGE_INTEGRATION_RECEIPT.json>) · [Registros compartilhados](<GOAL_001_OPERATIONAL_KNOWLEDGE_SHARED_KR_RECEIPT.json>) · [Registros funcionais](<GOAL_001_OPERATIONAL_KNOWLEDGE_FUNCTIONAL_KR_RECEIPT.json>).


## GOAL - 001 — Grafo funcional e observabilidade contextual (2026-12-18)

Core 1.19.142, UI 1.4.154 e Observability 1.0.30. O grafo vigente de quatro produtos reúne 207 entidades e 424 relações (Forge 74/151, Workspace 48/101, Gastro 38/74 e Rumo 47/98) com fontes, regras e dependências revisadas. A consulta real do Workspace comprovou 53 nós e 106 arestas após composição com as fontes autorizadas, oito caminhos de impacto e rejeição de identificador estrangeiro (404). O catálogo estruturado exigiu leitura especializada de até 1 MB vinculada ao hash revisado e sem aumento do limite de leitura agentiva. Revisões funcionais 13, 42 regras vigentes, zero obsoletas. A recuperação semântica expande por arestas com revalidação de âncora e uma única consulta ao mecanismo semântico.

Os quatro endpoints de monitoramento e saúde responderam HTTP 200. O Workspace registrou 5 execuções determinísticas e 328 assistidas na janela observada, e Rumo apresentou 3 operações de IA com tokens medidos. Os agregados coincidiram com consultas independentes por banco. Gastro apresentou IA desabilitada. O OAM federado apresentou as quatro origens disponíveis, 17 eventos reais no recorte assistido e ausência explícita de estimativas capturadas no histórico operacional. Teste com tabelas temporárias PostgreSQL e rollback comprovou os recibos conhecidos e nulos, filtro por execução e negação de escopo externo nos quatro adaptadores. A unidade e moeda permanecem indeterminadas quando não declaradas.

Gate Core aprovado com 548 testes Forge, zero falhas, quatro skips, nove testes de scaffold, lint e build Gastro. Quatro typechecks Web e o teste focal de agregados Web aprovados. A projeção Registry reúne 124 componentes, 243 relações e 25 fluxos. A regeneração do catálogo observou 284 referências e 145 leituras únicas, poupando 139 observações (48,9%); a contagem refere-se a operações de fonte. O monitoramento classifica modos na consulta de filas existente.

Cobertura **98/104 (94,2%)**, 6 parciais, dos quais cinco predominantemente determinísticos (83,3%). A conclusão condicional dos cinco alcançaria 99,0%. 27/67 seções principais plenamente validadas, 22/22 etapas integradas. Restam regressão global, recuperação progressiva e documentação de fechamento. A revisão das fontes mutáveis do OKE continua; limites de histórico e de integrações externas permanecem documentados.

[Evidência](<GOAL_001_FUNCTIONAL_GRAPH_EVIDENCE.json>) · [Gate](<GOAL_001_FUNCTIONAL_GRAPH_GATE_RECEIPT.json>) · [Registros funcionais](<GOAL_001_FUNCTIONAL_GRAPH_FUNCTIONAL_KR_RECEIPT.json>).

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

### 54.12 — Pendências vigentes e critérios objetivos

| Requisito | Componente / impacto | Motivo e dependência atual | Critério de encerramento | Evidência principal |
|---|---|---|---|---|
| 1 Missão integral | Integração geral | Fechar os requisitos parciais e o fluxo integrado sem confundir entrega de componentes com homologação integral. | Fechar requisitos essenciais ou registrar impedimentos incontornáveis com evidência. | [GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json](<GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json>) |
| 4 Arquitetura em camadas | Acoplamento residual e evolução das camadas | Dos 1.527 nós sem papel de camada identificado, 1.495 fontes observadas agrupam-se em 453 fontes distintas para revisão de responsabilidade; 32 nós não possuem texto observado. A seleção é ordenada por dependências e proprietários, com os gates atuais aprovados. Os candidatos de compartilhamento sem projeção ainda exigem revisão. | Revisar responsabilidades mistas, separar regras e adaptadores quando necessário e executar os gates. | [GOAL_001_RUNTIME_OWNERSHIP_EVIDENCE.json](<GOAL_001_RUNTIME_OWNERSHIP_EVIDENCE.json>) |
| 9 PCE | Reuso/contexto obsoleto entre demandas | Interpretar conflitos semânticos e realizar versionamento seletivo de demandas quando houver mudança contextual efetiva. A propagação por manifestos MDD e o plano determinístico de revisão OKE por mudança de fonte estão operacionais, com os registros afetados e suas baselines distintas. | Demonstrar conflito semântico e propagação seletiva com demanda real. | [GOAL_001_CARD_EXECUTION_EVIDENCE.json](<GOAL_001_CARD_EXECUTION_EVIDENCE.json>) |
| 20 Token Budget Manager | Orçamentação de assistência complementar | A política por etapa está implementada em execução técnica, prompts e agentes operacionais. Estender configuração de limites às entradas de assistência de texto genéricas quando aplicável e validar operações transversais que ainda não usam plano de orçamento. Recibos de consumo sem medida continuam explícitos. | Propagar política explícita a entradas de assistência ainda não governadas, com prova de bloqueio e recibo. | [GOAL_001_REVISION_BUDGET_ESCALATION_EVIDENCE.json](<GOAL_001_REVISION_BUDGET_ESCALATION_EVIDENCE.json>) |
| 21 Context Compactor | Compactação semântica condicionada | Conservar evidências de compactação quando um contexto exigir transformação semântica; não chamar modelo adicional quando o limite determinístico for suficiente. | Demonstrar transformação semântica autorizada quando o filtro determinístico não couber no orçamento, preservando proveniência. | [GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json](<GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json>) |
| 32 Diff Analyzer | Efeitos dinâmicos e semânticos de alterações | Completar interpretação semântica, dependências dinâmicas e efeitos comportamentais quando pertinentes; homologar promoção integral. A seleção por modelagem declarativa já é determinística. | Validar efeitos comportamentais e dependências dinâmicas pertinentes mediante testes e evidência de promoção. | [GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json](<GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json>) |
| 42 Telemetry Engine | Cobertura transversal de telemetria | Completar retenção e cobertura de I/O, recursos por operação, cache e componentes não instrumentados. Recursos globais dos quatro processos e taxas por conexão já estão observados no OAM. | Instrumentar fontes restantes relevantes, verificar I/O, disponibilidade, recursos, retenção e throughput por evidência operacional. | [GOAL_001_MEMORY_ENGINE_EVIDENCE.json](<GOAL_001_MEMORY_ENGINE_EVIDENCE.json>) |
| 43 Métricas por componente | Indicadores específicos faltantes | Expandir métricas nativas aos componentes ainda sem fontes específicas. O painel apresenta recursos globais e taxas médias por relação observada, sem atribuir medidas globais a demandas filtradas. | Associar cada componente e conexão a métricas nativas observadas ou ausência explícita justificada. | [GOAL_001_BUDGET_WINDOW_METRICS_VALIDATION.json](<GOAL_001_BUDGET_WINDOW_METRICS_VALIDATION.json>) |
| 46 Prompt Engine | Compatibilidade de prompts e MCP externo | Homologar MCP externo histórico e completar extração de wrappers que ainda pertencem aos hosts. | Executar integração autorizada do MCP histórico e revisar responsabilidades específicas dos hosts. | [GOAL_001_PROMPT_ENGINE_RECONCILIATION_VALIDATION.json](<GOAL_001_PROMPT_ENGINE_RECONCILIATION_VALIDATION.json>) |
| 48 Práticas transversais | Integração real de agentes colaboradores | Consolidar LLMOps e agentes colaboradores em fluxo integrado real. | Demonstrar fluxo com delegação autorizada, orçamento e evidências de validação. | [GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json](<GOAL_001_CODEX_MCP_EXECUTION_EVIDENCE.json>) |
| 49 Produtos e plugins | Integrações externas | Concluir as integrações externas ainda parciais nos respectivos contratos, como a sessão OLX dependente de CAPTCHA/2FA e os dados reais Pluggy dependentes das credenciais do provedor. Os catálogos e testes de fixture estão disponíveis. | Concluir sessão autenticada OLX, inclusive CAPTCHA/2FA manual, e validação de dados Pluggy mediante credenciais do fornecedor. | [GOAL_001_RUNTIME_HOST_VALIDATION.json](<GOAL_001_RUNTIME_HOST_VALIDATION.json>) |
| 56 Definition of Done | Conclusão integral | Há requisitos essenciais ainda parciais e ausência de prova integral. Goal ativo. | Executar os critérios essenciais e documentar resultados, limitações e impedimentos reais. | [GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json](<GOAL_001_ARCHITECTURE_REGISTRY_EVIDENCE.json>) |
| 57 Saída final | Entrega final | Entregar síntese final após fechamento do Goal. | Emitir síntese objetiva com resultados consolidados e referência Git. | [GOAL_001_COVERAGE_MATRIX.json](<GOAL_001_COVERAGE_MATRIX.json>) |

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

Durante a atualização dos catálogos, a omissão de `--routes` revelou uma perda de referências à matriz de rotas derivada. A matriz foi recuperada integralmente e a ferramenta passou a reutilizar a referência anterior validada por padrão. A repetição confirmou quatro catálogos reutilizados, zero regras obsoletas e igualdade das associações de rota com a baseline: Forge 645, Workspace 681, Gastro 629 e Rumo 723 métodos montados. Recibo [GOAL_001_FUNCTIONAL_ROUTE_PRESERVATION_EVIDENCE.json](<GOAL_001_FUNCTIONAL_ROUTE_PRESERVATION_EVIDENCE.json>).

A conciliação do lote revisou 15 referências em 17 novas revisões e confirmou 29 registros OKE atuais, zero obsoletos. A especificação desejada V9 teve quatro fontes e métricas disponíveis, zero divergências ou ações, sem autorização de promoção integral. [GOAL_001_COMPUTED_DEPENDENCY_KR_RECEIPT.json](<GOAL_001_COMPUTED_DEPENDENCY_KR_RECEIPT.json>).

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

O registro arquitetural agora tem 131 nós, 268 relações e 25 visões. Foram classificadas 2928/4287 fontes, com 1359 em 426 grupos por concluir e zero violações/ciclos observados. Nove pontos de chamada Google/Microsoft reutilizam uma implementação de medição, comparação de locais de código com um cenário de implementações independentes. O coletor preserva o ID de relatórios sem confirmação para impedir dupla contagem. A medição de transporte representa corpos de aplicação, latência e estados de operação. CPU, RAM e bytes de TLS por operação permanecem em aberto. O navegador e provedores externos foram simulados nas provas, sem acionamento real.

[Evidência](<GOAL_001_INTEGRATION_COVERAGE_EVIDENCE.json>) · [Recibo de conciliação](<GOAL_001_INTEGRATION_COVERAGE_KR_RECEIPT.json>).


## GOAL 001 — Configuração e persistência do Prompt Engine (2026-12-19)

A configuração de IA do quadro passou de quatro implementações idênticas para uma. As quatro fachadas passaram de 2304 para 1658 linhas, com as fontes comuns distribuídas pelo manifesto. O inventário atual tem 2955 de 4309 fontes classificadas e 1354 em 425 grupos a revisar, sem ciclos ou violações nas fronteiras verificadas. A execução histórica com provedor externo e os recursos nativos por operação em outras áreas permanecem no Goal.

[Evidência](<GOAL_001_PROMPT_CONFIGURATION_EVIDENCE.json>) · [Recibo](<GOAL_001_PROMPT_CONFIGURATION_KR_RECEIPT.json>).

## 2026-12-19 · GOAL 001 · Análise de decisões e inventário

O inventário classificou mais 37 fontes de apresentação e passou nos controles de ciclos e fronteiras. A atualização dos catálogos preservou as regras de negócio e renovou as referências do OKE. O DA mantém revisão de efeitos complexos. A medição real deste lote registrou zero revisões evitadas.

Base `5ef5efa7`. Evidências em [GOAL_001_DISPATCH_EVIDENCE.json](GOAL_001_DISPATCH_EVIDENCE.json).

## 2026-12-19 · GOAL 001 · Portas de backup e propriedade dos ambientes

Core 1.19.213 removeu os imports de sistema de arquivos e do adaptador Google no serviço de backup. A consulta de opções passou de quatro leituras para duas em fixture de resultado idêntico. O PSR reconheceu 46 revisões e o OAM retornou disponível. A medição cobre a amostra local e a validação externa continua pendente.

Base `4b596485`. [Evidências](GOAL_001_BACKUP_PORTS_EVIDENCE.json).


### GOAL 001 · Contratos públicos de IA

As arestas de importação de produção para módulos internos de IA caíram de 78 para 56. A contagem inclui referências de tipos. O recorte ainda tem vínculos de composição e adaptadores. A inspeção V33 observou o OAM, as quatro APIs e os catálogos autenticados. Os frontends de Gastro e Rumo não estavam disponíveis na sonda local.

[Evidências de validação](GOAL_001_AI_PORTS_EVIDENCE.json)


### GOAL 001 · Retenção de recibos de recuperação

Nas 100 gravações do ensaio isolado, os planos de exclusão passaram de 100 para zero no caminho da requisição. A operação periódica mantém a retenção por idade. O ensaio não mediu tempo de entrega, CPU ou tokens.

[Evidências](GOAL_001_RETRIEVAL_RETENTION_EVIDENCE.json)


### GOAL 001 · CPU por operação de CLI

O OAM apresentou CPU medida por operação de CLI para inspeção PSR, análise de impacto e consulta OKE. O resultado não inclui CPU dos subprocessos, APIs ou banco. A medição não demonstra economia de CPU ou tokens.

[Evidências](GOAL_001_CLI_CPU_EVIDENCE.json)


### GOAL 001 · Memória e I/O por operação de CLI

A captura real da indexação OKE observou aproximadamente 615 MiB de RSS no pico e reaproveitou 5.346 dos 5.387 documentos. O recorte mede o processo local e constitui linha de base para avaliar a indexação. Não houve comparação de economia de memória ou tokens.

[Evidências](GOAL_001_CLI_RESOURCES_EVIDENCE.json)


### GOAL 001 · Reutilização do índice de conhecimento

O ensaio controlado com 900 documentos reduziu a mediana de tempo em 23.27% e o pico de RSS em 32.95%. O conteúdo indexado e o resultado da busca foram iguais. A operação evita serializar o JSON existente, de 13817605 bytes, quando o acervo e o escopo permanecem iguais.

[Evidências](GOAL_001_INDEX_REUSE_EVIDENCE.json)


### GOAL 001 · Atualização seletiva da projeção SQLite

No ensaio de atualização parcial, a mediana de tempo caiu 11.79% e a CPU da CLI caiu 11.50%. O pico de memória ficou praticamente estável. A redução de cálculos de hash se refere à camada SQLite.

[Evidências](GOAL_001_INDEX_INCREMENTAL_EVIDENCE.json)


### GOAL 001 · Reaproveitamento de hashes no OAM

A janela observada no OAM mostrou 99.30% de hashes reaproveitados em duas indexações com medição. O resultado representa a reutilização de assinaturas na projeção SQLite.

[Evidências](GOAL_001_INDEX_HASH_OAM_EVIDENCE.json)


### GOAL 001 · Portas de conhecimento e compactação

O inventário classificou 3059 de 4344 nós. Restam 408 grupos por revisar. A auditoria de runtime registrou aligned e 0 divergências declarativas.

[Evidências](GOAL_001_KNOWLEDGE_PORTS_EVIDENCE.json)


### GOAL 001 · Repositório de execução de prompts

A execução de prompts mantém as decisões de contexto, coordenação e autorização. O repositório concentrou as 23 instruções SQL distintas. O ensaio PostgreSQL confirmou que o worker sem propriedade deixa o comentário e o job intactos.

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

### 2026-12-20 — Conciliação de planejamento entre Workspace e Forge

A associação ativa inconsistente foi regularizada por cadastro via API autenticada e mapa explícito verificado, removendo seis aliases inativos inválidos. A reaplicação foi idempotente. Sessão de planejamento real concluída com uma chamada do provedor, e evento OAM identificado pelo run. A inspeção PSR/DSR passou a incluir o mapa; V57 apresenta zero divergências declaradas. Evidências e limites em `GOAL_001_PLANNING_MAP_ACTIVATION_EVIDENCE.json`. A validação MCP histórica continua pendente.

### 2026-12-20 — Compartilhamento de quadros e invariantes de Records

Core 1.19.253 separa regras e caso de uso de compartilhamento da transação/SQL e mantém as chamadas dos produtos. Records separa invariantes do adaptador HTTP/Ajv. Projeções dos quatro runtimes conciliadas. 39 testes focados e integração PostgreSQL 18 descartável passaram; ciclos e fronteiras aprovados. Inventário reduziu os grupos sem classificação de 83 para 81. Evidência `GOAL_001_BOARD_RECORD_LAYER_EVIDENCE.json`.

### 2026-12-20 — Relocações no DA e validação local

Correspondências inequívocas de declarações idênticas agrupam revisão de relocações, mantendo a necessidade de avaliar dependências. Na amostra real, de 82 para 70 grupos. A ferramenta local oferece seleção múltipla e o OAM agrega os grupos e as ocorrências com contadores específicos. Core 1.19.255 regulariza a porta editorial ausente na projeção Workspace e o gate rejeita imports locais pendentes. Evidência `GOAL_001_DIFF_RELOCATION_EVIDENCE.json`.

### 2026-12-20 — Orçamento, escopo e escalonamento

O histórico técnico é isolado por projeto e a evidência de capacidade exige política vigente. Escalonamento validado após falha sintética e execução subsequente por provedor real autenticado, com orçamento medido. Planejamento Forge associa notificações antecipadas ao turno confirmado. Intervenção real reconhecida pelo provedor em excesso observado; resultado local de erro e terminal externo concluído. O protocolo não oferece limite de saída por turno. Evidência `GOAL_001_BUDGET_SCOPE_AND_ESCALATION_EVIDENCE.json`.


### 2026-12-20 — Consulta histórica MCP com Astra

Em PostgreSQL 18 e checkout descartáveis, o Prompt Engine histórico executou `gpt-6.3-astra` Low pelo Codex CLI 0.175.0 autenticado. O catálogo MCP autorizado foi consultado, mas o modelo respondeu indisponibilidade sem invocar `context.describe`. O OAM registrou abertura e encerramento, o checkout foi preservado e a repetição idempotente não chamou o provedor. Consumo observado de 61.605 tokens (61.468 de entrada, 40.907 em cache e 137 de saída). A tentativa preliminar a partir das fontes terminou antes do despacho por ausência do entrypoint JavaScript, corrigida utilizando o build existente. Ambiente descartável removido. A pendência §46 continua aberta; repetir a mesma configuração não agrega evidência. Recibo `GOAL_001_HISTORICAL_MCP_ASTRA_EVIDENCE.json`.


### 2026-12-20 — Segurança de recursos e composição dos hosts

Core 1.19.264 e Prompts 1.0.53 separam a política de identificação e remoção de material sensível, acesso a recursos por filesystem e adaptação do ambiente. Os casos de uso de execução, resolução de agentes, compilação de contexto, registro de projetos, recuperação de conhecimento e diagnóstico de ferramentas recebem capacidades por contratos explícitos. Os quatro hosts de Prompts fornecem o redator na composição; as quatro APIs injetam a mesma porta em ProjectRegistry. A fachada de compatibilidade preserva as operações e assinaturas de segurança. A avaliação intermediária da fachada como adaptador revelou 39 dependências entre aplicação e adaptador, eliminadas na versão final. O inventário passou de 4366/4627 para 4396/4652 fontes classificadas, de 81 para 80 grupos pendentes e de 261 para 256 ocorrências físicas. Fronteiras classificadas, ciclos e resolução de imports aprovados.

A suíte focal Forge aprovou 109 testes e ignorou um. O gate final aprovou sete comandos, 604 testes e quatro ignorados. A primeira execução focal exigiu TMPDIR=/var/tmp devido a um marcador Git externo em /tmp. A primeira tentativa do gate expôs três chamadas antigas da fachada Gastro, também presentes nas fachadas Rumo e Workspace, corrigidas e recompiladas. O ciclo transitório entre registro de projetos e contrato agregado de host foi substituído pelo token independente da porta. A validação preserva as políticas de autorização, caminhos, redação e escopo de IA. Não houve execução de modelo neste lote. Evidências `GOAL_001_EXECUTION_RESOURCE_SECURITY_EVIDENCE.json` e `GOAL_001_EXECUTION_RESOURCE_SECURITY_ACTIVATION.json`.


DSR V61 confirmou zero discrepâncias, saúde e mapa Workspace–Forge alinhados, 46 revisões de propriedade sem pendência e quatro fontes OAM disponíveis. A compilação do registro e das fachadas Prompts foi observada nos quatro runtimes. O gate registrou telemetria de aprovação, preservando os dados de negócio. Foram reconciliados 19 registros técnicos e quatro catálogos funcionais, com 29 registros vigentes e zero desatualizados. Recibo `GOAL_001_EXECUTION_RESOURCE_SECURITY_KR_RECEIPT.json`. A cobertura permanece em 60/67 requisitos (89,6%).


### 2026-12-20 — Observabilidade de Chromium dedicado

Core 1.19.265 e Observability 1.0.61 instrumentam o navegador Chromium dedicado a publicações/edições Rumo OLX através de agregados de requisições e amostras de processos. O medidor limita concorrência e volume de leituras, não aguarda a coleta para concluir a operação e não captura URLs, cabeçalhos, corpos, credenciais ou identificadores de processo. Os campos aditivos federados preservam os contadores de resultado legados. A migração 338 foi aplicada pelo mecanismo versionado aos quatro bancos identificados, sem exclusão de dados de negócio. O coletor reaproveita a fila, deduplicação e retenção de 30 dias existentes.

A prova real local com Chromium, servidor HTTP descartável e PostgreSQL 18.7 observou 3 requisições, 2 conclusões, 1 falha controlada e 2 tamanhos conhecidos: 12 bytes enviados e 47 recebidos nos corpos medidos. Duas amostras CDP resultaram em 400.000 µs de CPU observada e 346.932 KiB de maior RSS agregado amostrado. Valores são observações do processo local, com CPU como limite inferior e RSS incluindo páginas compartilhadas. A migração preservou um recibo legado desconhecido, rejeitou duas alterações incoerentes e a projeção federada preservou o formato anterior dos quatro contadores de resultado. Nenhuma conexão OLX ou publicação real foi feita e nenhum evento sintético foi inserido nas bases operacionais. Login manual e checagem de sessão continuam fora dessa instrumentação.

Evidências `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_EVIDENCE.json` e `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_ACTIVATION.json`.


O gate Core aprovou sete comandos, 604 testes e quatro ignorados. A suíte direcionada da API aprovou 23 testes e ignorou 15 dependentes de banco; a prova descartável executou de fato SQL, Chromium e validação de contrato. Dez testes de métricas Web e typecheck Rumo aprovados. DSR V62 sem discrepâncias, quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes, 25 fluxos projetados e catálogo funcional sem regras desatualizadas. O OAM real não apresentou operação OLX na janela. Foram conciliados 15 registros técnicos e quatro funcionais (29 vigentes, zero desatualizados). Recibo `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_KR_RECEIPT.json`. A cobertura global continua 60/67 (89,6%).


### 2026-12-20 — Observabilidade da autenticação OLX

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

Core 1.19.274/Observability 1.0.65 conciliados nos quatro hosts. O OAM declara 143 nós, 281 relações e 25 fluxos, incluindo sete origens HTTP adicionais. Projeções e fontes de catálogo alinhadas, gate Core e validação de fronteiras aprovados. Limitações de chamadas reais a fornecedores e recursos remotos permanecem no requisito §42; o percentual de requisitos plenamente validados continua 89,6%. Evidências `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_EVIDENCE.json`, `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_ACTIVATION.json` e `GOAL_001_ADDITIONAL_PROVIDER_OBSERVATIONS_KR_RECEIPT.json`.


### 2026-12-20 — Telemetria semântica e federação dos gateways (§42)

Core 1.19.275 e Observability 1.0.67 conciliados. Architecture Registry com 148 nós, 286 relações e 25 fluxos. A evidência operacional distingue as três consultas diagnósticas de embeddings locais e as demais provas por fixtures. Os quatro ambientes estão alinhados no DSR V69; a política de federação foi corrigida e qualificada por teste de regressão. A arquitetura continua com 65 grupos de responsabilidades pendentes de revisão ou separação e percentual global de requisitos validados de 89,6%. Evidências `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_EVIDENCE.json`, `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_ACTIVATION.json` e `GOAL_001_SEMANTIC_GATEWAY_OBSERVATIONS_KR_RECEIPT.json`.


### 2026-12-20 — Camadas de integrações externas, webhooks e notificações (§4)

Core 1.19.279 projetado nos quatro runtimes. Os arquivos canônicos de portas, domínio, aplicação, adaptadores e infraestrutura estão enumerados na evidência. As declarações e controladores HTTP são separados; os módulos antigos fornecem exportações compatíveis. O registro arquitetural aponta para os casos de uso e portas efetivos. O verificador de compatibilidade foi atualizado para reconhecer o contrato público de notificações no ponto de exportação e na porta de aplicação, preservando a regra específica de Suindá. Validação focal (50 aprovações, um skip), contratos (80 aprovações), Typecheck Forge, prova PostgreSQL isolada e gate Core (604 aprovações, quatro skips) passaram. Conjuntos de testes sobrepostos. DSR V70 sem discrepâncias, 46 revisões de propriedade vigentes, quatro fontes OAM disponíveis, 25 fluxos sincronizados. O inventário reduziu 65 grupos a 61. A prova de PostgreSQL não implica homologação de OAuth, webhooks ou canais externos reais.

Evidências `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_EVIDENCE.json` e `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_ACTIVATION.json`.

Revisão de conhecimento: 18 registros técnicos e 4 funcionais conciliados; 49 referências agrupadas em 20 grupos, evitando 29 revisões repetidas. Evidência `GOAL_001_EXTERNAL_INTEGRATION_NOTIFICATION_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Camadas de configuração e identidade visual de grupos (§4)

Core 1.19.282 projeta 12 novas fontes canônicas dos dois componentes nos quatro runtimes. O verificador de compatibilidade referencia as chaves na fonte de domínio e verifica todas as fontes de identidade visual quanto ao agnosticismo de produto. O registry expõe os contratos dos novos casos de uso. A prova PostgreSQL confirma defaults, escopo de autorização por porta sintética, auditoria, alteração de domínio e filtro de domínio verificado/grupo arquivado. A prova de arquivos confirma preservação de entradas independentes, divisão API/web, permissões e mascaramento, limites de campos e backup sintético posterior à gravação. 17 testes focais passaram; Typecheck Forge e gate Core de sete comandos aprovados (604 testes passaram, quatro ignorados, conjuntos sobrepostos). Uma inconsistência de tipo de erro de backup foi corrigida e o gate inicial exigiu atualizar scaffold. DSR V71 sem discrepâncias e quatro fontes assinadas OAM disponíveis. Não foram executados DNS externo, backup real nem alterações de configuração operacional.

Evidências `GOAL_001_SETTINGS_BRANDING_LAYERS_EVIDENCE.json` e `GOAL_001_SETTINGS_BRANDING_LAYERS_ACTIVATION.json`.

Reconciliação de conhecimento: 7 registros técnicos e 4 funcionais atualizados, 29 vigentes e nenhum desatualizado. O plano agrupou 22 referências em 15 grupos, evitando sete revisões repetidas. Evidência `GOAL_001_SETTINGS_BRANDING_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Diff Analyzer: destinos relativos por fonte e reaproveitamento de análise (§32)

Novo módulo de análise de destino relativo em tools/orbit/diff-module-targets.mjs, integrado ao DA, CLI, gateway Forge e rótulos OAM. Os contratos JSON são retrocompatíveis com recibos anteriores e nenhum schema operacional precisou de migração. A verificação inicial encontrou um tipo possivelmente nulo em três contadores, corrigido e revalidado; a emissão durante recarga não persistiu, seguida de evento final confirmado. Regras funcionais afetadas pelo hash de código em dev/prod foram revistas, e os quatro catálogos mantiveram zero regras desatualizadas e contratos equivalentes. Na observação real os 16 contadores foram consultados pelo gateway assinado e corresponderam à emissão. O caso de conteúdo diferente com especificador igual foi comprovado por fixture; os três aliases heterogêneos do recorte real permanecem candidatos de revisão. Reaproveitamento medido de nove entre 12 análises potenciais de arquivos, sem estimativa de tokens. Testes focais 28 tooling, 23 Forge (15 skips), dez Web, typechecks Forge e Web e lint Forge aprovados; gate completo 604 testes passaram e quatro skips, conjuntos sobrepostos. DSR V71 alinhado. Permanecem resolução dinâmica, inicialização e efeitos complexos fora da prova estática.

Evidências `GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json` e `GOAL_001_DIFF_MODULE_TARGET_ACTIVATION.json`.

Reconciliação de conhecimento: sete registros técnicos e dois funcionais atualizados. 29 vigentes, nenhum desatualizado. As 20 referências foram agrupadas em dez grupos, evitando dez revisões repetidas. Evidência `GOAL_001_DIFF_MODULE_TARGET_KR_RECEIPT.json`.


### 2026-12-20 — Grupos e assistência de IA a cartões (§4)

Core 1.19.285 projeta 12 novas fontes canônicas de grupos e assistência de IA aos quatro runtimes, com módulos de compatibilidade preservando os exports. O registro arquitetural expõe as portas e casos de uso efetivos. A prova com PostgreSQL isolado e AccessService real confirma proprietário protegido, papel gestor, isolamento, permissões de leitura/escrita de recursos, grupo arquivado, revogação e compare-and-set de origem do quadro. A assistência usa provedor sintético: duas gerações simultâneas geram 29 e zero itens inéditos, com 61 linhas de histórico (inclusive excluídos). Replay da implementação anterior a partir do commit Git registra 60 INSERTs; versão atual registra dois, com mesmas linhas e resultados. Dois testes de regressão foram adicionados a suítes existentes. 65 focais, duas integrações Records/Cofre e Typecheck Forge aprovados. A revisão de propriedade das suítes de acesso foi renovada por hash, preservando as cópias específicas e o histórico. Nenhuma inferência paga ou migração operacional. DSR V72 e contratos de quatro ambientes alinhados. Inventário de 57 grupos pendentes. O gate inicial executou os sete comandos com sucesso, mas recusou o recibo quando a projeção arquitetural foi atualizada durante a validação; a repetição usa fontes estabilizadas.

Evidência `GOAL_001_WORKSPACE_GROUP_AI_LAYERS_EVIDENCE.json`.

Gate final Core aprovado em sete comandos, 605 testes aprovados, 4 ignorados, zero falhas e telemetria registrada. Os conjuntos focais e o gate têm sobreposição. Evidência `GOAL_001_WORKSPACE_GROUP_AI_LAYERS_ACTIVATION.json`.

Reconciliação de conhecimento: sete registros técnicos e quatro funcionais atualizados, 29 vigentes e nenhum desatualizado. 22 referências agrupadas em 15 grupos, evitando sete revisões repetidas. Evidência `GOAL_001_WORKSPACE_GROUP_AI_LAYERS_KR_RECEIPT.json`.


### 2026-12-20 — Camadas de Cloudflare Tunnel e Delivery versionado (§4)

Core 1.19.288 projeta 13 novas fontes canônicas para Cloudflare Tunnel e Delivery. Declarações/controladores e fachadas preservam compatibilidade, portas explicitam lease, processo, credenciais, execução e persistência. O Architecture Registry aponta para o caso de uso Delivery e novas referências de contrato. Prova PostgreSQL descartável termina backend detentor do advisory lock, comprova exclusividade, recusa escrita de lease perdido e preserva identidade de novo proprietário. O ciclo de entrega local Git/deploy/test/approval/promotion/bypass foi validado, incluindo bloqueio de edição ativa, revalidação de plano e uso do snapshot sob alteração concorrente. A primeira execução da integração detectou chave sintética restaurada antes da regressão de snapshots, corrigida pela ordem de teste. Replay baseline: 20 snapshots equivalentes mediante um INSERT atual em vez de 20 anteriores. Redator reutilizado: uma consulta versus três, saída equivalente. 29 testes focais e uma integração real descartável, Typecheck Forge aprovado, quatro contratos e DSR V73 alinhados, sem migração operacional, tunnel externo ou inferência paga. 55 grupos pendentes. As contagens de operações não constituem medição de latência integral ou tokens.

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

Serviços comuns separados em controlador, casos de uso, domínio, portas, adaptador e persistência. Contratos funcionais e rotas preservados nos quatro ambientes. A validação complementar confirmou a recusa de execução local no Rumo e a concorrência em banco isolado. O inventário atual mantém 47 grupos em revisão. Ver `GOAL_001_WORKER_GUARD_ACTIVATION.json` e `GOAL_001_COVERAGE_MATRIX.json`.

## 2026-12-20 — Camadas de telemetria e recursos do Rumo

As quatro projeções da observabilidade 1.0.69 usam as regras de domínio e consultas SQL separadas. O histórico de recursos e o coletor de integração importam as capacidades diretamente. A fachada Trello foi revisada sem alterar a ativação de conectores. O inventário mantém 45 grupos em análise. Ver `GOAL_001_TELEMETRY_LAYERS_ACTIVATION.json`.


## 2026-12-20 · Goal 001 · Cards 1.2.25

O inventário passou de 45 para 43 grupos por revisar e de 100 para 90 ocorrências em 5.484 nós. A seção 4 continua parcial. Permanecem 60 de 67 seções validadas e sete parciais. Os percentuais representam seções com peso igual.

As fachadas `packages/orbit-cards/src/cards-dependencies.ts` e `cards-succession.ts` preservam a API pública. Os casos de uso em `application/card-links.ts` recebem portas para acesso, auditoria, redação de dados sensíveis e transações. A captura de execução mantém a transação do chamador. UUIDs de vínculo são normalizados antes das verificações de duplicidade e autorreferência. A consulta recursiva limita a leitura a conflitos e à cadeia sucessora. O cálculo global de impacto ainda lê o grafo completo.

Na fixture isolada, quatro vínculos exigiram um INSERT em lote com o mesmo conteúdo do histórico, redução de 75% nas instruções de inserção dos vínculos. A consulta de ciclo retornou duas das quatro linhas existentes. A revisão inicial agrupou 16 referências em seis grupos. As medidas não estimam tokens ou tempo. Foram conciliados quatro catálogos funcionais e nove registros técnicos, com 29 registros vigentes.

Evidências em `GOAL_001_CARD_LINK_LAYERS_EVIDENCE.json`, `GOAL_001_CARD_LINK_LAYERS_ACTIVATION.json` e `GOAL_001_CARD_LINK_LAYERS_KR_RECEIPT.json`.


## 2026-12-20 · Goal 001 · Origem de símbolos reexportados

A seção 32 segue parcial. Os sete arquivos dos serviços comuns produziram 202 grupos de revisão e 45 candidatos a relocação. Dois aliases ficaram sem resolução. Esse recorte não apresentou nomes reexportados confirmados. Na simulação em Git temporário, o validador do Forge aceitou uma mudança de origem atrás de fachadas idênticas. Somente as análises do projeto foram enviadas à telemetria real.

Em `tools/orbit/diff-module-targets.mjs`, um nome pode atravessar listas de exportação, aliases locais importados e `export *`. A declaração explícita tem prioridade. Uma estrela não propaga o export default. Caminhos convergentes só confirmam a origem quando chegam ao mesmo arquivo e nome na mesma versão. Arquivos diferentes com bytes iguais, ramos inacessíveis, ciclos, namespaces e estouro de limites permanecem sem confirmação. São até oito arestas por ponto de importação, contando todos os ramos, com leitura Git em lote. A observação não comprova equivalência em execução.

Na fixture de convergência, o cache por extensão e conteúdo evitou cinco análises sintáticas entre 12 leituras (41,7%). A revisão agrupou 11 referências em seis grupos. Não há extrapolação para tokens. Apenas o catálogo funcional do Workspace precisou de atualização. Cinco registros técnicos foram conciliados e os 29 registros estão vigentes.

Evidências em `GOAL_001_DIFF_BARRELS_EVIDENCE.json`, `GOAL_001_DIFF_BARRELS_ACTIVATION.json` e `GOAL_001_DIFF_BARRELS_KR_RECEIPT.json`.


## 2026-12-21 · Goal 001 · Core 1.19.302 · CMS e correio

O inventário de 5.549 nós tem 80 ocorrências em 41 grupos a revisar, antes 90 em 43. Sem ciclos ou imports locais pendentes. A seção 4 segue parcial e a matriz mantém 60 de 67 seções validadas.

Os pontos de entrada em `packages/orbit-core/src/plugins/cms.plugin.ts` e `mail/mail.service.ts` mantêm as contribuições e os exports. As regras em `domain/{cms,mail}.ts` e os casos de uso em `application/` usam portas independentes da persistência. Na conversão de correio em cartão, o PostgreSQL serializa a consulta e a criação por dono, provedor, conexão, tipo e identificador externo. Na fixture concorrente, oito pedidos retornaram o mesmo cartão. O provedor foi simulado. O bloqueio se limita ao caminho de criação.

O CMS troca o laço por associação em lote. Na fixture com cinco termos, um repetido, foram quatro vínculos e uma instrução INSERT em vez de cinco (80% menos instruções de associação). Uma referência inexistente reverteu conteúdo, histórico e termos. Omitir a lista preserva vínculos e enviar uma lista vazia os remove. O CMS permanece desativado no Forge, sem tabelas de conteúdo. A migração 225 é inerte e sua menção a 325 para CMS está desatualizada. Apenas o banco temporário recebeu o esquema histórico. A revisão agrupou 19 referências em 12 grupos e conciliou quatro catálogos e sete registros técnicos. Os 29 registros estão vigentes. Sem extrapolação para tokens.

Evidências em `GOAL_001_CMS_MAIL_LAYERS_EVIDENCE.json`, `GOAL_001_CMS_MAIL_LAYERS_ACTIVATION.json` e `GOAL_001_CMS_MAIL_LAYERS_KR_RECEIPT.json`.


## 2026-12-21 — Goal 001 · Prompt Engine (§46) validado

OAM confirmou emissão de context.describe e a comparação do identificador confirmou recebimento pelo modelo. O ensaio usou lease compartilhado, dados sintéticos e configuração temporária. Sem generalização para outros modelos ou descoberta espontânea. Ver `GOAL_001_HISTORICAL_MCP_NESTED_EVIDENCE.json` (main, base d2c63cd9).


## 2026-12-21 — Goal 001 · Namespaces no Diff Analyzer

Os pontos de exportação sem confirmação caíram de 16 para dez em oito cenários pareados. A redução de 37,5% vale apenas para a amostra. Sem estimativa de economia de tokens. DSR V81 alinhado, quatro catálogos verificados e OAM assinado disponível. Evidências em `GOAL_001_DIFF_NAMESPACE_EVIDENCE.json`, `GOAL_001_DIFF_NAMESPACE_ACTIVATION.json` e `GOAL_001_DIFF_NAMESPACE_KR_RECEIPT.json` (main, base d2c63cd9).


## 2026-12-21 · Goal 001 · Prompts 1.0.55 · Assistente WhatsApp

O inventário de 5.578 nós tem 77 ocorrências em 38 grupos a revisar, antes 80 em 41. Sem ciclos ou imports locais pendentes. A seção 4 segue parcial e a matriz mantém 61 de 67 seções validadas.

A versão 1.0.55 de @orbit/prompts-source distribui o assistente WhatsApp a Forge, Workspace e Rumo, respeitando instalação, ativação e contratos locais. O plugin delega para api/whatsapp.controller.ts, adapters/whatsapp.ts e application/whatsapp.ts com regras em domain, contrato em ports e SQL em infrastructure. As configurações só podem ser alteradas pelo responsável, inclusive em gravações simultâneas. Uma data futura de mensagem não abre a janela de resposta direta. Reservas e histórico são atômicos por operação, sem garantia de entrega externa exatamente uma vez.

Na base isolada, oito entregas duplicadas geraram uma entrada no histórico, a falha de histórico desfez a inclusão e quatro consumidores reservaram 23 lembretes distintos. Reservar dez lembretes passou de 13 comandos PostgreSQL para um, por contagem estrutural. Não foi medida economia de tokens.

Evidências em `GOAL_001_WHATSAPP_LAYERS_EVIDENCE.json`, `GOAL_001_WHATSAPP_LAYERS_ACTIVATION.json` e `GOAL_001_WHATSAPP_LAYERS_KR_RECEIPT.json`.


## 2026-12-21 · Goal 001 · Core 1.19.304 · Layouts de cartões

O inventário de 5.609 nós tem 72 ocorrências em 36 grupos a revisar, antes 77 em 38. Sem ciclos ou imports locais pendentes. A seção 4 segue parcial e a matriz mantém 61 de 67 seções validadas.

O Core compartilha os casos de uso de layout, facetas e impacto. O Workspace preserva a consulta ao catálogo do Forge e os metadados de compatibilidade do Gastro em adaptador e persistência locais. As demais APIs usam o catálogo local. A alteração de plugins e campos exige boards.write e falha sem serviço de autorização. Em PostgreSQL descartável, tanto no esquema inicial quanto no ampliado, dois escritores na mesma revisão resultaram em uma atualização aceita. O histórico preservou a decisão manual após sugestão de IA.

A decoração em lote indexa layouts e impactos por cartão e obtém os plugins uma vez. Nos quatro lotes sintéticos de 100 cartões, as chamadas a registry.list() caíram de 900 para quatro, com igualdade profunda dos resultados. A contagem de chamadas locais não estima tempo, consultas SQL ou tokens.

Ver `GOAL_001_CARD_LAYOUT_LAYERS_EVIDENCE.json`, `GOAL_001_CARD_LAYOUT_LAYERS_ACTIVATION.json` e `GOAL_001_CARD_LAYOUT_LAYERS_KR_RECEIPT.json`.

## 2026-12-21 — Goal 001 · Agentes operacionais em camadas

Prompts 1.0.57 preserva contratos funcionais em Forge, Workspace, Rumo e Gastro. Com uma etapa e provedor simulado, a execução caiu de nove para seis consultas SQL (33,3%). A repetição protegida e o preparo ficaram fora da contagem. Duas tentativas concorrentes resultaram em uma autorização. Duas interrupções não deixaram etapas abertas. Sem estimativa de tokens ou homologação externa.

Ver [evidências](GOAL_001_OPERATIONAL_AGENT_LAYERS_EVIDENCE.json), [validação](GOAL_001_OPERATIONAL_AGENT_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_OPERATIONAL_AGENT_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Sincronização pública OLX no Rumo

O teste comparativo de sincronização pública OLX contou três consultas diretas antes e duas depois, excluindo o ledger simulado. A redução de 33,3% se restringe ao acesso direto do worker nesse cenário. Nenhum envio externo, estimativa de tokens ou homologação de conta real.

Ver [evidências](GOAL_001_OLX_WORKER_LAYERS_EVIDENCE.json), [validação](GOAL_001_OLX_WORKER_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_OLX_WORKER_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Múltiplos membros por namespace

Em oito comparações entre ded17d51 e a árvore local, o número de pontos de exportação sem confirmação caiu de 16 para 10. As leituras físicas de alvos subiram de 16 para 32. Três casos revelaram origens alteradas. A revisão semântica foi mantida e não há medição de economia de tokens. Ver [evidências](GOAL_001_DIFF_MULTI_NAMESPACE_EVIDENCE.json), [validação](GOAL_001_DIFF_MULTI_NAMESPACE_ACTIVATION.json) e [reconciliação](GOAL_001_DIFF_MULTI_NAMESPACE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Impacto em regras funcionais

A análise de execution.service.ts e do main.ts do Workspace identificou 12 vínculos diretos e três indiretos. A interseção independente das fontes dos catálogos com as dependências confirmou 15 vínculos de 13 regras em quatro arquivos. O agrupamento reduz pontos de inspeção repetidos. Não houve medição de economia de tokens. Ver [evidências](GOAL_001_FUNCTIONAL_RULE_IMPACT_EVIDENCE.json), [validação](GOAL_001_FUNCTIONAL_RULE_IMPACT_ACTIVATION.json) e [reconciliação](GOAL_001_FUNCTIONAL_RULE_IMPACT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Planejador em camadas

A seleção diária de usuários com regra ativa e proativa exclui quem já recebeu sugestão diária desde o início do dia no banco. Em PostgreSQL isolado, 20 usuários proativos geraram 21 consultas antes e uma depois, com os mesmos dez elegíveis. O resultado cobre a seleção num único instante. Não garante exclusão mútua entre processos. Sem geração externa ou medição de tokens. Ver [evidências](GOAL_001_PLANNER_LAYERS_EVIDENCE.json), [validação](GOAL_001_PLANNER_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_PLANNER_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Gestão de ambientes no Workspace

O componente control do registro de arquitetura referencia as novas camadas de gestão de ambientes. A gravação concorrente de 16 relatórios em pasta temporária produziu um documento íntegro e privado. Uma falha de serialização preservou a versão anterior e não deixou resíduos. A ordem de conclusão decide qual relatório permanece. Ver [evidências](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_EVIDENCE.json), [validação](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_ENVIRONMENT_OPERATIONS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Material das sessões de prompts

A suíte de filas do Forge registrou 52 leituras de configuração antes e 26 depois em base simulada. A redução observada de 50% vale para essas consultas. O registro de eficiência ainda carece de projetos completos comparáveis com e sem Órbita para estimar economia de tokens. Para planejamento, uma parcela hipotética de 50% do consumo em tarefas repetíveis e uma redução hipotética de metade dessa parcela resultam em 25% de economia. Ver [evidências](GOAL_001_PROMPT_SESSION_MATERIAL_EVIDENCE.json), [validação](GOAL_001_PROMPT_SESSION_MATERIAL_ACTIVATION.json) e [reconciliação](GOAL_001_PROMPT_SESSION_MATERIAL_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Origem de exportações padrão

Na comparação local de 20 pares de arquivos, a versão anterior tratou os 40 pontos como diretos. A nova manteve quatro diretos, encontrou 12 pontos com origem indireta e deixou 24 sem confirmação. Detectou seis mudanças de origem com 60 leituras físicas contra 40 anteriores. Nenhum caso recebeu prova automática de equivalência. O custo extra não permite inferir economia de tokens. Ver [evidências](GOAL_001_DIFF_DEFAULT_ORIGIN_EVIDENCE.json), [validação](GOAL_001_DIFF_DEFAULT_ORIGIN_ACTIVATION.json) e [reconciliação](GOAL_001_DIFF_DEFAULT_ORIGIN_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Camadas editoriais do Forge

Em PostgreSQL descartável, duas edições concorrentes resultaram em uma gravação, uma revisão histórica e um conflito 409. Também passaram a publicação agendada, o ciclo de eventos e a revisão de contato. A leitura da página inicial agora seleciona apenas revisão e conteúdo. Cinco imagens com a mesma origem usaram uma consulta de mídia em vez de cinco na simulação. O reaproveitamento termina ao concluir a requisição. Ver [evidências](GOAL_001_FORGE_EDITORIAL_LAYERS_EVIDENCE.json), [validação](GOAL_001_FORGE_EDITORIAL_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_FORGE_EDITORIAL_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Acesso a tarefas e auditoria de tipos de cartão

Na simulação de 100 tarefas distribuídas em dois quadros, o assistente passou de 100 verificações de permissão para duas. A auditoria de um cartão passou de cinco consultas de cartões para três, incluindo a leitura sob bloqueio. As respostas dos dois cenários permaneceram iguais. Duas auditorias idênticas usaram uma chamada de gateway simulado em PostgreSQL descartável. A economia de tokens permanece sem aferição. Ver [evidências](GOAL_001_CARD_ACCESS_LAYERS_EVIDENCE.json), [validação](GOAL_001_CARD_ACCESS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_CARD_ACCESS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Contagem local de tokens e assistência documental

Na codificação o200k_base, oito consultas focais nos quatro ambientes somaram 75.485 tokens no JSON completo e 9.847 nos resumos, redução de 86,96%. O resumo exibe até 20 relações em cada sentido. Para revisão exaustiva é preciso consultar o inventário completo. Para planejar cotas, multiplique a fração elegível do total original pela redução desse material, mantendo o restante constante. Se a política reduzida em 86,95% representasse 30% do total anterior, o efeito global seria de 26,1%. A participação real, saídas, cache e custos de novas consultas não foram medidos. Ver [evidências](GOAL_001_DOCUMENT_TOKEN_AUDIT_EVIDENCE.json), [validação](GOAL_001_DOCUMENT_TOKEN_AUDIT_ACTIVATION.json) e [reconciliação](GOAL_001_DOCUMENT_TOKEN_AUDIT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Marketplace e chat OLX no Rumo

Em oito tentativas concorrentes, o chat fez um envio simulado. Oito entregas do mesmo evento geraram uma notificação. A troca de anúncio impediu três escritas obsoletas. A persistência no envio confirmado passou de três consultas para duas. O resumo de contatos agrupa contagem e última mensagem em uma consulta lateral por conversa. Nenhum ganho de tokens foi inferido. Uma interrupção após a reserva pode deixar o envio em queued e exige investigação antes de qualquer nova tentativa. Ver [evidências](GOAL_001_MARKETPLACE_CHAT_LAYERS_EVIDENCE.json), [validação](GOAL_001_MARKETPLACE_CHAT_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_MARKETPLACE_CHAT_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Conferência das execuções e eventos

O verificador do fluxo integrado compara demanda, revisão de desenvolvimento, manifesto, contexto, recuperação, validação, histórico KR e eventos do Workspace. O modo conectado confere identidades e hashes de duas execuções no Forge. A consulta reutiliza os recibos de 18 de dezembro. Não reexecuta o provedor, não induz falhas de capacidade e não verifica visualmente as telas. Uma resposta MCP emitida não demonstra sozinha que o modelo a consumiu. Ver [evidências](GOAL_001_RUN_CORRELATION_EVIDENCE.json), [validação](GOAL_001_RUN_CORRELATION_ACTIVATION.json) e [reconciliação](GOAL_001_RUN_CORRELATION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Calendário e vínculos com cartões

CalendarService mantém o contrato Nest. O Core passou a usar application/calendar.ts, domain/calendar.ts, ports/calendar.ts e infrastructure/calendar.ts. Na simulação com cem fontes de um único provedor, as verificações de ativação caíram de cem para uma e os cem itens foram preservados. Resolver o provedor durante a edição de um evento passou de duas consultas para uma. São contagens locais de operações. Não foram inferidos ganhos de tokens ou latência. Ver [evidências](GOAL_001_CALENDAR_LAYERS_EVIDENCE.json), [validação](GOAL_001_CALENDAR_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_CALENDAR_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Google Calendar e Outlook

Os módulos calendar/google-calendar.plugin.ts e calendar/outlook-calendar.plugin.ts preservam controllers, definições e exportações públicas. Os adaptadores em adapters/ usam application/calendar-mirror.ts, domain/calendar-mirror.ts e as portas de calendário. Os repositórios infrastructure/calendar-provider.ts e infrastructure/calendar-mirror.ts concentram as consultas e serializam a projeção local por fonte. O filtro de listagem por titular e provedor também se aplica ao Google. Ver [evidências](GOAL_001_CALENDAR_MIRROR_EVIDENCE.json), [validação](GOAL_001_CALENDAR_MIRROR_ACTIVATION.json) e [reconciliação](GOAL_001_CALENDAR_MIRROR_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Sessões de prompts e fila de comentários

Os componentes domain, application, ports e infrastructure de prompt-session pertencem a packages/orbit-prompts. Os adaptadores plugins/ai/prompt-sessions.ts preservam as decisões específicas de contexto e execução. A política colaborativa do Forge, o bloqueio de IA local e a fila de revisões do Workspace, o orçamento do Rumo e as regras do Gastro continuam separados. A comparação anterior e atual usa uma barreira após as doze leituras concorrentes. Ambos admitiram uma única entrada. Onze exceções PostgreSQL 23505 deram lugar a onze respostas controladas 409. Ver [evidências](GOAL_001_PROMPT_SESSION_LAYERS_EVIDENCE.json), [validação](GOAL_001_PROMPT_SESSION_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_PROMPT_SESSION_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Cartões vinculados a registros

O controlador e a definição pública permanecem em plugins/record-cards/record-cards.plugin.ts. Em packages/orbit-core/src, os arquivos record-cards.ts em adapters, application, domain, ports e infrastructure separam HTTP e autorização, abertura e modelos, planejamento de fases, contrato transacional e PostgreSQL. A projeção cardProjection de ExtensionRecords conserva a leitura autorizada sem consultar todo o histórico. A barra lateral clínica usa application/gastro-sidebar.ts, domain/gastro-sidebar.ts e ports/gastro-sidebar.ts no Gastro. As quatro rotas preservam seus contratos. Sem unidades acessíveis, a busca de agenda é dispensada. A separação do serviço geral de registros continua pendente. Ver [evidências](GOAL_001_RECORD_CARDS_LAYERS_EVIDENCE.json), [validação](GOAL_001_RECORD_CARDS_LAYERS_ACTIVATION.json) e [reconciliação](GOAL_001_RECORD_CARDS_LAYERS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Agenda e unidades do Gastro

Em products/gastro-oceanica/app/apps/api/src, gastro-clinic-scheduling.ts e plugins/gastro-units/units-api.ts preservam a interface HTTP. Os módulos clinic-schedule.ts e clinic-units.ts nas pastas application, domain, ports e infrastructure separam coordenação, regras, contratos e SQL. A troca de matriz verifica vínculos no esquema ativo. A projeção do registro arquitetural e as referências de três regras funcionais foram atualizadas. O ajuste em gastro-finance.plugin.ts preserva a recusa da exclusão e não encerra o grupo financeiro. Ver [evidências](GOAL_001_GASTRO_AGENDA_UNITS_EVIDENCE.json), [validação](GOAL_001_GASTRO_AGENDA_UNITS_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_AGENDA_UNITS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Estoque do Gastro

Em products/gastro-oceanica/app/apps/api/src, gastro-inventory.plugin.ts preserva as rotas e injeta o contexto. Os módulos gastro-inventory.ts de application, domain, ports e infrastructure separam autorização e coordenação, validações, contratos e SQL. A edição evita consultas de histórico quando a unidade e o controle de lote permanecem iguais. O replay usa uma consulta de movimento. O cliente é liberado antes da auditoria. Ver [evidências](GOAL_001_GASTRO_INVENTORY_EVIDENCE.json), [validação](GOAL_001_GASTRO_INVENTORY_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_INVENTORY_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Relatórios do Gastro

Em products/gastro-oceanica/app/apps/api/src, gastro-reports.plugin.ts preserva os controladores e adapta a leitura de registros autorizados. Os módulos gastro-reports.ts de application, domain, ports e infrastructure separam casos de uso, períodos e faixas, contratos e consultas SQL. A consulta ainda usa detail. O limite de concorrência se aplica por solicitação de profissionais. Ver [evidências](GOAL_001_GASTRO_REPORTS_EVIDENCE.json), [validação](GOAL_001_GASTRO_REPORTS_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_REPORTS_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Catálogo OLX do Rumo

Em products/rumo/app/apps/api/src, plugins/rumo-olx/rumo-olx.service.ts adapta NestJS e decodificação de arquivos. Os módulos rumo-olx-catalog.ts em application, domain, ports e infrastructure separam coordenação, validação, contratos e PostgreSQL. A prontidão usa uma agregação lateral das imagens para obter quantidade, soma e máximo. Ver [evidências](GOAL_001_RUMO_OLX_CATALOG_EVIDENCE.json), [validação](GOAL_001_RUMO_OLX_CATALOG_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_OLX_CATALOG_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Spider do Forge

Em forge/app/apps/api/src, plugins/external-project-spider/spider.service.ts adapta NestJS, as permissões, o transporte público e a assistência de IA. Os módulos external-spider.ts de application, domain, ports e infrastructure separam coordenação, regras, contratos e PostgreSQL. O lote de até 40 rascunhos usa um INSERT com validação das fontes sob bloqueio. A paginação com cursor usa uma consulta. Em ensaios locais com 40 rascunhos, os comandos SQL da operação passaram de 44 para 6 (redução de 86,36%). Com cursor, a leitura de página passou de 2 para 1. Não foram medidos tempo de produção ou economia de tokens. Ver [evidências](GOAL_001_FORGE_SPIDER_EVIDENCE.json), [validação](GOAL_001_FORGE_SPIDER_ACTIVATION.json) e [reconciliação](GOAL_001_FORGE_SPIDER_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Assistente do Rumo

Em products/rumo/app/apps/api/src, plugins/rumo-assistant.ts mantém a composição NestJS e o transporte HTTP e SSE. Os arquivos rumo-assistant.ts de domain, application, ports e infrastructure separam instruções, autorização e execução, contratos e acesso ao PostgreSQL. O teste descartável confirmou a recusa de uma atualização com vínculo obsoleto. Ver [evidências](GOAL_001_RUMO_ASSISTANT_EVIDENCE.json), [validação](GOAL_001_RUMO_ASSISTANT_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_ASSISTANT_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Nutrição do Rumo

Em products/rumo/app/apps/api/src, plugins/rumo-nutrition.ts compõe o serviço e as rotas. Os arquivos rumo-nutrition.ts de domain, application, ports e infrastructure isolam validações, casos de uso, contratos, persistência protegida e catálogo TACO com consulta alternativa USDA. O bloqueio da linha de consentimento serializa a primeira revisão de uma mesma chave por usuário e coordena gravações com a revogação. Ver [evidências](GOAL_001_RUMO_NUTRITION_EVIDENCE.json), [validação](GOAL_001_RUMO_NUTRITION_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_NUTRITION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Finanças do Rumo

Em products/rumo/app/apps/api/src, plugins/rumo-finance.ts mantém a composição NestJS, as rotas e os temporizadores. Os arquivos rumo-finance.ts em domain, application, ports e infrastructure separam regras, casos de uso, contratos e adaptadores. Uma execução antiga não pode persistir versões ou finalizar uma sincronização após substituição da sua concessão. O nó usda_fooddata em tools/orbit/architecture/registry.mjs referencia infrastructure/rumo-nutrition.ts. Ver [evidências](GOAL_001_RUMO_FINANCE_EVIDENCE.json), [validação](GOAL_001_RUMO_FINANCE_ACTIVATION.json) e [reconciliação](GOAL_001_RUMO_FINANCE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Financeiro do Gastro

Em products/gastro-oceanica/app/apps/api/src, gastro-finance.plugin.ts delega a domain, application, ports e infrastructure/gastro-finance.ts. O adaptador controla as transações e recupera o resultado com RETURNING. Criação e repetição passaram respectivamente de 8 e 6 para 7 e 5 comandos SQL no cenário local. Ver [evidências](GOAL_001_GASTRO_FINANCE_EVIDENCE.json), [validação](GOAL_001_GASTRO_FINANCE_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_FINANCE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Plugin clínico do Gastro

Em products/gastro-oceanica/app/apps/api/src, gastro-clinic.plugin.ts registra esquemas e permissões. application/gastro-clinic.ts coordena acesso, vínculos e agenda pelo RecordValidationContext. domain/gastro-clinic.ts valida modelos e horários e cria a descrição do agendamento da lista de espera. O formatador de fuso é reutilizado entre início e fim de cada intervalo. Ver [evidências](GOAL_001_GASTRO_CLINIC_EVIDENCE.json), [validação](GOAL_001_GASTRO_CLINIC_ACTIVATION.json) e [reconciliação](GOAL_001_GASTRO_CLINIC_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Serviço de voz no Core 1.19.312

Em packages/orbit-core/src, alexa-orbit/alexa-orbit.service.ts delega a reserva e conclusão a application/voice-request.ts. O contrato ports/voice-store.ts aceita implementação injetável via ORBIT_VOICE_STORE e usa infrastructure/voice-store.ts por padrão. As migrações 063 e 064 existentes cobrem o armazenamento. Ver [evidências](GOAL_001_ALEXA_VOICE_EVIDENCE.json), [validação](GOAL_001_ALEXA_VOICE_ACTIVATION.json) e [reconciliação](GOAL_001_ALEXA_VOICE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Git no Core 1.19.313

Em packages/orbit-core/src, git/git.plugin.ts usa o contrato ports/git-store.ts, injetável via GIT_STORE, e a implementação infrastructure/git-store.ts. application/git-project.ts reúne a leitura da configuração. Das 51 chamadas SQL, três reutilizam comandos idênticos. git/pipeline.ts preserva a exportação dos tipos do provedor e do destino. Ver [evidências](GOAL_001_GIT_STORE_EVIDENCE.json), [validação](GOAL_001_GIT_STORE_ACTIVATION.json) e [reconciliação](GOAL_001_GIT_STORE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Records no Core 1.19.314

Em packages/orbit-core/src, plugins/records/records.service.ts usa application/record-operation.ts e domain/record-search.ts. ports/record-store.ts define leitura e transação. infrastructure/record-store.ts centraliza as consultas, bloqueios e a conexão usada pelos eventos. As quatro suítes locais de permissões e prazos usam o adaptador transacional com cliente simulado. A verificação de integração usa migrações PostgreSQL em ambiente descartável. Ver [evidências](GOAL_001_RECORD_STORE_EVIDENCE.json), [validação](GOAL_001_RECORD_STORE_ACTIVATION.json) e [reconciliação](GOAL_001_RECORD_STORE_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Inicialização e retenção

tools/orbit/diff-analysis.mjs e seu teste cobrem inicialização e carregamento de módulos sem registrar os literais das expressões. A validação em PostgreSQL temporário executou as consultas de runtime-resource-history.ts e integration-observation-collector.ts, idênticas nas quatro APIs. O descarte depende do coletor e pode exigir várias rodadas. Ver [análise](GOAL_001_DIFF_INITIALIZATION_EVIDENCE.json), [validação](GOAL_001_DIFF_INITIALIZATION_ACTIVATION.json), [conciliação](GOAL_001_DIFF_INITIALIZATION_KR_RECEIPT.json) e [retenção](GOAL_001_RETENTION_BATCH_EVIDENCE.json).

## 2026-12-21 — Goal 001 · Retenção de perdas de telemetria

Em packages/orbit-observability/src, IntegrationLossJournal.pending aceita a data mínima e IntegrationObservationCollector.persistLossReport usa o mesmo corte no lote e na conferência de pendências. O Diff Analyzer relacionou a regra de sessão OLX diretamente e duas de quadros por dependência. Os vínculos foram revisados sem mudar regras de negócio. Ver [análise](GOAL_001_LOSS_RETENTION_EVIDENCE.json), [validação](GOAL_001_LOSS_RETENTION_ACTIVATION.json) e [conciliação](GOAL_001_LOSS_RETENTION_KR_RECEIPT.json).

## 2026-12-21 — Goal 001 · Correlação de execuções assistidas

O validador de forge/app/apps/api/src/architecture-run-link.ts e tools/orbit/architecture-run.mjs aceitava somente implementação e execução. Agora distingue análise, revisão e implementação Codex da execução por plugin. Em 5cb185b3, o Bridge emitiu duas respostas autorizadas sem confirmação de consumo. Em 4ad185e4, o agente estava selecionado, o modelo era manual e havia política de orçamento sem limite finito, com zero respostas MCP. Os recibos não são intercambiáveis. A auditoria não altera o histórico nem promove o resultado. Ver [análise](GOAL_001_ASSISTED_BINDINGS_EVIDENCE.json), [validação](GOAL_001_ASSISTED_BINDINGS_ACTIVATION.json) e [conciliação](GOAL_001_ASSISTED_BINDINGS_KR_RECEIPT.json).

## 2026-12-22 — Goal 001 · Histórico de conhecimento

Base main ded17d51 com mudanças locais. DSR V97. Os testes knowledge-host.spec.ts e context-registry.spec.ts cobrem o histórico e o isolamento entre ambientes. Ver [análise](GOAL_001_RECORD_HISTORY_EVIDENCE.json), [validação](GOAL_001_RECORD_HISTORY_ACTIVATION.json) e [conciliação](GOAL_001_RECORD_HISTORY_KR_RECEIPT.json).

## 2026-12-22 — Goal 001 · Seleção de registros no contexto

Base main ded17d51 com alterações locais. Core 1.19.317, DSR V98. Fontes em packages/orbit-core/src/execution, arquivos knowledge-host.ts, project-registry.ts e knowledge-host.spec.ts. As linhas citadas no catálogo foram comparadas antes de atualizar as referências. Ver [análise](GOAL_001_RECORD_SELECTION_EVIDENCE.json), [validação](GOAL_001_RECORD_SELECTION_ACTIVATION.json) e [conciliação](GOAL_001_RECORD_SELECTION_KR_RECEIPT.json).


## Aditivo P16 — conferência da Definition of Done e roteiro de homologação (24/12/2026 UTC)

A revisão item a item da tabela de pendências da seção 54.12 encontrou o seguinte estado da matriz atual:

| Critério da Definition of Done | Estado atual | Resultado e condição de encerramento |
|---|---|---|
| §1 — missão integral | PARCIAL | Depende de fechar os requisitos parciais e demonstrar o fluxo sem confundir componentes entregues com homologação integral. |
| §4 — arquitetura em camadas | VALIDADO | Mantido conforme matriz; não reaberto por P16. |
| §9 — PCE | VALIDADO | Mantido conforme matriz. |
| §20 — Token Budget Manager | VALIDADO | Mantido conforme matriz. |
| §21 — Context Compactor | VALIDADO | Mantido conforme matriz. |
| §32 — Diff Analyzer | PARCIAL | Faltam efeitos comportamentais/dinâmicos pertinentes e prova de promoção integral. |
| §42 — Telemetry Engine | PARCIAL | Faltam operações externas e atribuições/retensão operacionais listadas na própria matriz; fixtures não substituem eventos reais. |
| §43 — métricas por componente | VALIDADO | Mantido conforme matriz. |
| §46 — Prompt Engine | VALIDADO | Mantido conforme matriz. |
| §48 — práticas transversais | VALIDADO | Mantido conforme matriz. |
| §49 — produtos e plugins | VALIDADO | Mantido dentro do escopo aprovado da matriz; limitações condicionais continuam registradas nos respectivos incrementos. |
| §56 — Definition of Done | PARCIAL | O inventário de critérios e impedimentos está documentado, mas requisitos essenciais §§1, 32 e 42 continuam sem prova integral. |
| §57 — saída final | PARCIAL | A síntese P16 é intermediária; a saída de encerramento só cabe após o fechamento da missão. |

Cobertura recalculada pelo comando real `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings`: matriz válida; 67 seções (62 validadas, 5 parciais), 104/104 subrequisitos, 22/22 etapas integradas; prova E2E determinística vinculada, fluxo assistido parcial, `goalComplete=false`. Os cinco parciais são §§1, 32, 42, 56 e 57. P16 não reclassifica provas antigas nem transforma ausência de telemetria em aprovação.

### Roteiro de homologação atualizado

1. Em checkout `main`, executar `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings` e conferir as contagens, os IDs parciais e `goalComplete=false` no recibo.
2. Abrir `Data Doc/GOAL_001_COVERAGE_MATRIX.json` e verificar os estados dos §§1, 4, 9, 20, 21, 32, 42, 43, 46, 48, 49, 56 e 57, confrontando com a tabela acima.
3. Ler `P16_EVIDENCE.json`, `P15_EVIDENCE.json` e o histórico deste relatório. Não inferir telemetria real a partir de fonte disponível nem considerar teste de fixture como operação externa homologada.
4. Para inspeção de produto, aguardar Goal autorizado com prova funcional automatizada; nesta trilha P não realizar inspeção visual manual nem operações externas.

**Síntese intermediária P16:** matriz válida, 62/67 requisitos principais, 104/104 subrequisitos e 22/22 etapas integradas. §§1, 32 e 42 seguem parciais, portanto §§56 e 57 também permanecem parciais. §52 mantém prova integrada registrada, sem substituir as lacunas dos requisitos individuais. P15 sincronizou a projeção arquitetural; catálogo `dev` divergente, KR stale e OAM sem eventos permanecem limitações documentadas. GOAL 001 não encerrado. Evidências, condições de retomada e referência Git estão no checkpoint e nos artefatos P16.


## Revisão P16 do GOAL 003 consolidado — 25/12/2026

A matriz vigente contém 67 requisitos: 62 validados e cinco parciais (§§1, 32, 42, 56 e 57), 104/104 subrequisitos validados e 22/22 passos integrados reportados. §§1, 32 e 42 continuam sem prova integral; §56 não satisfaz o DoD e §57 não pode ser emitido como encerramento. P06/R10, P14/R20 e P15/R21 preservam os bloqueios e as condições de retomada. P07/R11 continua validado. Esta revisão não encerra GOAL 001 nem GOAL 003. Evidências por etapa estão em `Data Doc/GOAL_003_CONSOLIDADO/`.


## P16 · Recontagem após P14/R20 e conciliação de P15

P16 em 62ccc871 · R23 passou na conciliação de 67 seções, 104 subrequisitos e 22 etapas determinísticas com vínculos atuais. O GOAL 001 tem 62 seções validadas e cinco parciais. R24 conserva §§1, 32, 42, 56 e 57 em aberto e goalComplete=false. Aceites locais de P14 passaram em sete ensaios. Catálogo e projeção corrigidos em P15. A conciliação do conhecimento e a janela operacional do Workspace seguem em aberto. O recibo anterior não sustenta uma aprovação integral. §1 · A jornada determinística de uma única execução foi conferida. A missão global ainda depende do fechamento auditável dos requisitos essenciais de análise e telemetria.

§32 · P07/R11 e as seis entradas confrontadas com os consumidores e o Gate de G34 cobrem o contrato vigente. Mantidos os testes ambíguos e a revisão de impacto. A identidade da captura P06/R10 exige o conjunto histórico integral ou uma fonte comprovadamente equivalente. Revisão de 29 grupos e quatro candidatos com oito destinos reconstruídos não recupera a origem. Manter avaliação de efeitos complexos e resolução dinâmica conforme o risco demonstrado.

§42 · Leitura local e fixtures da sessão em P14/R20 aceitas no escopo autorizado. Sessão real desconhecida. Permanecem atribuição a operações assíncronas, cobertura de retenção das demais fontes e correlação de telemetria no escopo observável. Três eventos amostrados em 1 h. OAM com origem nativa do Workspace indisponível e 0/9 conexões observadas. GPU e recursos de hardware fora da medição continuam desconhecidos. Não inferir custo ou atividade a partir da janela. Sem exigência de login interativo ou operação externa enquanto vigorar a dispensa.

§56 · R24 parcial. A Definition of Done exige a revisão dos itens essenciais §§1, 32 e 42 e a aceitação de P15, que depende da revisão de P06.

§57 · A saída preserva o caráter intermediário. O fechamento exige validar §56 e recalcular a matriz sob os critérios originais. Consulte `Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md` e `P16_COMO_TESTAR.md`.

## P16 · Decisão após as 27 revisões de P15

**GOAL 001 parcial.** R23 passou. A matriz tem 62 de 67 seções aceitas, 104 de 104 subrequisitos validados e 22 passos determinísticos correlacionados na mesma execução. A avaliação assistida continua parcial. A revisão dos 13 critérios da Definition of Done confirmou oito aceitos e cinco parciais. R24 continua bloqueado. Faltam evidências de origem e efeitos dinâmicos em §32 e atribuição, retenção e correlação operacional em §42. O resultado mantém §§1, 56 e 57 em aberto.

### Mudança desde o recibo anterior

A base `main/4f6748f1dc5f27b042c6be0a425510b700c3e352` incorpora a revisão de P15. A versão anterior de P16 está em `172d1da1cbd2e0564386a92900e469e3711a3c89`. As seis entradas diferentes são checkpoint e evidência de P15, G33 e G34. Os demais 13 hashes do corte anterior continuam válidos. O novo inventário também protege as 27 versões publicadas e o teste do adaptador de telemetria. A versão de G33 anterior à contagem atual preserva a decisão parcial de R10, R21 e R24. Os 30 testes aprovados de G34 continuam limitados à revisão transversal.

O OKE tem 32 chaves atuais e 0 vencidas. 27 entregas e 53 grupos de revisão resolvidos. A leitura DSR em modo de proposta registrou zero divergências nas 27 chaves. Os quatro catálogos mantêm 70 regras vigentes. Cada entrega possui elo com a anterior. O auditor conferiu 27 revisões por responsável. 671 fontes distintas e 2.120 referências conferidas. A identidade preservada de P08 está vinculada ao arquivo de V4. A entrega de P15 retirou a dependência do arquivo local ignorado do Forge da revisão atual do executor.

O Workspace respondeu HTTP 200 na web e na API. A origem nativa do OAM permaneceu indisponível. Em 1 h e 24 h foram amostrados 0 e 20 eventos respectivamente, com 0 de 9 conexões instrumentadas observadas nas duas janelas. O inventário local mostrou 185 de 190 migrações aplicadas. Faltam 343 a 347. 300 testes de contrato e uma prova PostgreSQL 16 em laboratório passaram no corte de P15. O adaptador real falhou por ausência da tabela de identidades até o esquema 346. Após a migração 347, recuperou o cartão e a execução anteriores e respeitou o escopo vazio. A diferença de esquema explica a falha reproduzida. O diagnóstico em uso é a resposta parcial documentada em [P15](<GOAL_003_CONSOLIDADO/P15_RELATORIO.md>).

### Critérios §§52 a 55

Execução determinística `0880cec8-2c18-4327-8d2d-e839ce05856c` com revisão `d87240dd-31ca-46c8-90bc-41cd89180ee8`. Os sete vínculos e 24 eventos preservam a execução original. O ciclo assistido `5cb185b3-4e17-4648-bd9b-ae4f77651ba6` mantém avaliação própria em PARCIAL. §52 validado no ramo determinístico. A verificação antes e depois de atualizar as causas produziu o mesmo JSON e preservou o hash das duas leituras. O relato de P03 confirma respostas do adaptador de contexto e mantém o consumo final pelo modelo em aberto.

§53 vincula os documentos e os checkpoints. §54 preserva a síntese principal, seus recortes e o roteiro de homologação. §55 mantém os artefatos estruturados com matriz, vínculos vivos e a projeção de arquitetura conferida em P15. Os três permanecem aceitos.

### Checagem do §56

O quadro original de 24/12 no relatório principal delimita 13 itens. A revisão confirmou os 482 vínculos com 343 arquivos distintos. Os oito requisitos já validados mantêm seus limites de produto, versão e ambiente. A matriz preserva as referências históricas. O objeto `acceptanceReview` identifica a lista de referências de cada linha pelo resumo SHA-256.

| Seção | Requisito | Resultado | Prova vigente ou condição de aceite |
|---|---|---|---|
| §1 | Missão integral | PARCIAL | Os 22 passos determinísticos preservam o vínculo de uma execução. O aceite integral exige demonstrar os efeitos aplicáveis em §32 e a cobertura operacional de §42. |
| §4 | Arquitetura em camadas | VALIDADO | Conferidos o registro de responsabilidades e a projeção dos 25 fluxos em P15. Contratos e cópias do corte mantêm seus responsáveis. |
| §9 | PCE | VALIDADO | O mapa causal registra dependências e consumidores por revisão. O vínculo de impacto atual foi revisto em R11. |
| §20 | Token Budget Manager | VALIDADO | Recibos do orçamento separam estimativa, consumo acumulado e medições do ciclo autorizado. A revisão de P15 cobriu as regras de reserva. |
| §21 | Context Compactor | VALIDADO | A evidência do compilador distingue conteúdo obrigatório, limites e origem. A entrega local manteve a política de compactação no escopo da matriz. |
| §32 | Diff Analyzer | PARCIAL | P07/R11 e as seis entradas confrontadas com os consumidores e o Gate de G34 cobrem o contrato vigente. Mantidos os testes ambíguos e a revisão de impacto. A identidade da captura P06/R10 exige o conjunto histórico integral ou uma fonte comprovadamente equivalente. Revisão de 29 grupos e quatro candidatos com oito destinos reconstruídos não recupera a origem. Manter avaliação de efeitos complexos e resolução dinâmica conforme o risco demonstrado. |
| §42 | Telemetry Engine | PARCIAL | P15 fechou KR. A leitura do Workspace, a correlação e a retenção seguem pendentes no OAM. |
| §43 | Métricas por componente | VALIDADO | As métricas por componente preservam a comprovação específica do DSR. A conectividade entre todas as origens é verificada em §42. |
| §46 | Prompt Engine | VALIDADO | O contrato do Prompt Engine e as políticas de turno têm prova nas entregas Forge e produto em P15. A revisão limitou a produção de contexto ao escopo efetivo. |
| §48 | Práticas transversais | VALIDADO | Práticas de contexto, determinismo e isolamento conferidas por manifesto, histórico de entrega e recusa do vínculo vencido. |
| §49 | Produtos e plugins | VALIDADO | Shared, catálogos e KR conferidos por runtime. Os quatro inventários validados vinculam 70 regras a fontes atuais. |
| §56 | Definition of Done | PARCIAL | Oito dos 13 critérios do quadro de aceite permanecem validados. R24 parcial até comprovar os requisitos essenciais §§1, 32 e 42. P15 encerrou as revisões KR. O aceite de R21 depende da fonte do Workspace e da cobertura operacional aplicável. |
| §57 | Saída final | PARCIAL | Síntese intermediária disponível. Emitir o encerramento após validar §56 e repetir a conciliação da matriz com os vínculos atuais. |

### Condições para reabrir

- P06/R10 · §32. Reconciliar a origem histórica dos 29 agrupamentos e quatro candidatos com a captura original ou equivalente rastreável. Preservar os testes por símbolo, as decisões de efeito e os casos que exigem revisão dinâmica.
- P15/R21 · §42. Conferir o histórico de migrações no ambiente autorizado. Após a regularização por operação própria do ambiente, consultar a saúde local e repetir a leitura assinada de OAM com cobertura por origem e conexão na janela aplicável. Cobrir atribuição assíncrona, retenção e correlação nas origens aplicáveis, com identificação da janela e das execuções.
- P16/R24 · §§1, 56 e 57. Recalcular os critérios essenciais e o resultado final com os aceites aplicáveis de P06 e P15. A revisão do GOAL 001 permanece restrita a P16.

### Roteiro de homologação por delta

1. No checkout deste recibo, compare o hash da matriz com `matrixCut.after`. Confira os 47 hashes em `inputs` e os 140 do P15, consultando registros e documentos locais em modo leitura.
2. Execute `node tools/orbit/cli.mjs knowledge review-plan --all --limit 100`. Verifique 32 atuais e zero pendentes, incluindo os quatro catálogos e o escopo compartilhado. Compare os recibos de entrega pelas chaves em `r21Delta.inventory`.
3. Execute `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings` e confira 67 seções, 104 subrequisitos e 22 passos. Compare os IDs dos ciclos e as contagens de eventos com o campo `coverage.proof`. O resultado desta revisão foi `goalComplete=false`.
4. Consulte a seção §52 e o relatório de P15. O teste com banco descartável confirma a dependência de esquema. Em ambiente autorizado, use o roteiro de leitura de P15 para conferir HTTP, migrações, origens e conexões nas duas janelas. Uma base íntegra com emissão de prova atribuível permite rever §42.
5. Reavalie a lista do §56 e confira o registro de R10 antes de concluir a missão. As provas dispensadas têm estado próprio e devem ser reavaliadas se a dispensa mudar. Preservar no Git a unidade da evidência anterior e a autoria do novo corte.

Reprodução em DEV por CLI e análise documental. O recibo PostgreSQL comprova a dependência de esquema em DEV. A causa exata do erro interno no ambiente em uso segue sem recibo direto. A leitura externa ou pessoal e o uso de provedores reais seguem dispensados por decisão do operador. Essa dispensa preserva as provas locais, a ausência de medição e o limite de promoção.

A etapa está em `feature/P16-corte-kr`, com recibos em [P16](<GOAL_003_CONSOLIDADO/P16_EVIDENCE.json>). Localize a revisão desta decisão pelo histórico do checkpoint. O corte técnico de G33 a G35 permanece identificado pelos commits originais até a revisão do impacto por seus responsáveis.

## P16 · 26/12/2026 · Fechamento do GOAL 001 em DEV

GOAL 001 encerrado no escopo DEV aplicável. R23 e R24 validados. A decisão não encerra o GOAL 003. Sem inspeção visual manual na trilha P. Uso real de provedores e provas dependentes do operador dispensados até segunda ordem. Ramo assistido parcial. PSR NOT_VERIFIED, 14 divergências de responsabilidade em P15. Sem autorização de promoção.

Base main em `6bac3089c481823078d737760b3244bd246fdafb`. P06 em `c6a43b38`, P15 em `6bac3089` e P16 anterior em `1d9bf904`. Para localizar a revisão de fechamento, execute `git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/P16_CHECKPOINT.json"`.

### §§53–55 · Documentação e homologação

[Relatório](<GOAL_003_CONSOLIDADO/P16_RELATORIO.md>) · [Matriz](<GOAL_001_COVERAGE_MATRIX.json>) · [Recibo](<GOAL_003_CONSOLIDADO/P16_EVIDENCE.json>) · [Roteiro](<GOAL_003_CONSOLIDADO/P16_COMO_TESTAR.md>)

Na raiz, use Node 24.20.0, dependências instaladas e o ambiente local autorizado para leitura. Para os ensaios isolados, configure `ORBIT_TEST_PG16_BIN` com o diretório dos binários PostgreSQL 16 e use usuário sem privilégios de administrador. Execute um comando por vez.

1. Execute `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings`. Confira `liveBindingsVerified`, `singleEndToEndProven` e `goalComplete` verdadeiros. O estado assistido é PARCIAL.
2. Execute `node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs` e `node --test --test-concurrency=1 --test-name-pattern='literal lazy imports|declared runtime module candidates|impact through verification and gate|dynamic reads, bound receivers|runtime initialization order|import and reexport dependency order' tools/orbit/catalog.test.mjs tools/orbit/diff-analysis.test.mjs tools/orbit/integration-gate.test.mjs`. Confira sete testes de cada grupo e a recusa da ambiguidade.
3. Execute `node --test --test-concurrency=1 tools/orbit/p16-telemetry.postgres.test.mjs`. Confira um teste aprovado com descarte apenas em tabelas de laboratório.
4. Consulte `P16_EVIDENCE.json` em `p15Windows` e `rehearsal`. Se precisar renovar a prova, execute `node tools/orbit/cli.mjs evolution demo` e compare versão, commit e artefato entre os dois destinos na mesma execução. Cada ensaio cria novos identificadores.
5. Execute `node tools/orbit/cli.mjs evolution inventory` em leitura. Neste corte, R10 consta como resolvido e a concessão global permanece falsa. Não promover nem inspecionar a interface manualmente.

### §56 · Decisão por requisito

Os 13 itens do quadro de §54.12 foram comparados com a matriz e os recibos atuais. As dispensas abrangem somente a execução externa ou pessoal. O histórico de cada seção permanece acessível no Git.

| Seção | Requisito | Decisão no escopo DEV |
|---|---|---|
| §1 | Missão integral | P15 vinculou 22 passos da mesma execução determinística. A revisão de efeitos (§32) e a telemetria (§42) completam o recorte de desenvolvimento. A variante assistida permanece parcial. |
| §4 | Arquitetura em camadas | Conferidos o registro de responsabilidades e a projeção dos 25 fluxos em P15. Contratos e cópias do corte mantêm seus responsáveis. |
| §9 | PCE | O mapa causal registra dependências e consumidores por revisão. O vínculo de impacto atual foi revisto em R11. |
| §20 | Token Budget Manager | Recibos do orçamento separam estimativa, consumo acumulado e medições do ciclo autorizado. A revisão de P15 cobriu as regras de reserva. |
| §21 | Context Compactor | A evidência do compilador distingue conteúdo obrigatório, limites e origem. A entrega local manteve a política de compactação no escopo da matriz. |
| §32 | Diff Analyzer | R10 conciliou 29 grupos e quatro candidatos. R11 vincula o analisador aos consumidores. Sete testes cobrem carregamento dinâmico, inicialização, receptores, efeitos e recusa de ambiguidade. O laboratório promoveu o mesmo artefato para homologação e réplica. |
| §42 | Telemetry Engine | Quatro fontes com histórico de recursos, cache e I/O. Taxas por origem e relação observada, sete de nove relações com tráfego, nove verificadas isoladamente. Correlação assíncrona, expiração em sete tabelas e preservação em 29 verificadas em PostgreSQL privado. |
| §43 | Métricas por componente | OAM separa eventos observados, vínculos declarados e ausência de recibos. I/O de processo não é custo por tarefa. Permanecem desconhecidas as medições ausentes. |
| §46 | Prompt Engine | Políticas de turno e contexto verificadas por P15. A dispensa cobre o uso externo do provedor. O MCP histórico mantém somente o alcance do seu recibo. |
| §48 | Práticas transversais | Manifestos, autorização, orçamento e revisão do contexto têm evidência local e histórica. Sem nova execução assistida com provedor. |
| §49 | Produtos e plugins | Quatro catálogos, cinco pacotes compartilhados, 70 regras e 32 chaves verificadas em P15. OLX e Pluggy reais dispensados pelo operador, sem homologação externa. |
| §56 | Definition of Done | Os 13 itens do quadro de aceite foram revistos com as dispensas vigentes. Não restam requisitos locais pendentes na matriz do GOAL 001. A promoção operacional depende de validações próprias do GOAL 003. |
| §57 | Saída final | Síntese final de oito linhas no relatório de consolidação, com resultado, escopo, medições, limites, roteiro e referências Git. |

### §57 · Síntese

1. O GOAL 001 está concluído para os requisitos aplicáveis em DEV.
2. A matriz confirma 67 seções, 104 subrequisitos e 22 passos da mesma execução determinística.
3. R10 e R11 foram conciliados. O analisador recusou a importação ambígua.
4. O laboratório confirmou o artefato em homologação e réplica e recusou o destino real.
5. Quatro fontes responderam. Sete relações tiveram tráfego e as nove passaram em banco privado.
6. As sete tabelas operacionais respeitaram os 30 dias. As 29 sentinelas foram preservadas.
7. Ramo assistido parcial, provedores dispensados e promoção bloqueada. G33 a G35 seguem parciais.
8. Base main em 6bac3089. Consulte GOAL_003_CONSOLIDADO/P16_COMO_TESTAR.md e o histórico do checkpoint.
