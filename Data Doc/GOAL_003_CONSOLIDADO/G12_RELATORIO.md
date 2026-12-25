# G12 · GRG, promoção global determinística e incremental

**G12 validado em ambiente isolado.** A prova cobriu T05 e T39–T48. O inventário real devolveu a decisão `blocked`. A ativação estável permanece pendente. O despacho registrou GPT-6.2 Sol (`gpt-6.2-sol`), esforço High, velocidade Standard, pelo atestado do operador.

[Como testar](G12_COMO_TESTAR.md) · [Painel do ensaio](G12_PAINEL.html) · [Eventos](G12_EVENTOS.json) · [Recibos](G12_EVIDENCE.json) · [Checkpoint](G12_CHECKPOINT.json) · [Despacho](DESPACHO_ATUAL.json)

## Origem e revisão

G12 partiu de main, com HEAD e origin/main em `2b3beab48e75016498532b6e199a3bbe90bd277a`, sem alterações locais. A retomada autorizou somente G12. O candidato é `feature/G12`. O repositório independente `orbit-control` partiu de `26ca8f0ceb036f1577cc6079020828ec57fe03fd` em control-dev, sem upstream. Seu candidato na mesma branch de feature apareceu no recibo de fontes de CONTROL. Consulte os commits reais via `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G12_CHECKPOINT.json"` e `git -C ../orbit-g02-g03/trees/control-dev rev-parse control-dev`. O Git do ensaio, demanda, chaves e tags pertencem ao laboratório. A autoridade operacional observada permaneceu com Workspace.

O analisador de impacto, o recibo da demanda e a revisão reconstituída de P07/R11 foram verificados. A revisão das fontes arquivadas P04–P06 inclui hashes, classificações, compatibilidade e arquivos de origem. O recibo consolidado P07 cobre a entrada corrente. Cada prova usada no candidato exige a mesma revisão da análise, comando, digest do código e evidência do Gate. Acompanhar o hash histórico de P06/R10 continua obrigatório. Com a classificação parcial a produção fica bloqueada. P07/R11 foi mantido validado. Reuso e checks de G02, G07–G11 estão vinculados por hash em G12_EVIDENCE.json.

## Resultado executado

| Dado | Observado |
| --- | --- |
| Inventário efetivo no snapshot DEV | 222 itens. 211 plugins, 5 pacotes, quatro aplicações, CONTROL e ACM |
| Aplicações registradas | forge · gastro-oceanica · rumo · workspace |
| Composição DEV da fixture | acm 1.0.0 · control 1.0.0 · core 1.0.1 · forge 1.0.1 · gastro-oceanica 1.0.1 · rumo 1.0.1 · workspace 1.0.1 |
| Baseline e sucessora | 1 → 2, com a revisão eff1c57d700da1665809c0d8101ef45d2cf46cd8 |
| Tag e versão do ensaio | laboratory/1.0.1 · 1.0.1 |
| Manifesto qualificado | `ed3210ee53fb5c40be4c825bdd64378d6e106dc52bb64efc5411911e0fd1b28e` |
| Artefato em HOMOLOG e na réplica | `2f0d01a2b4ecb4e60e00923b727074ab8c54636668dc6e82bb2d6f684c4a1b95` |
| Baseline global recomposta | `82ae58f5e4a2d792a846de341eeda8bc03f19d4a66fd4c03595638cc295f3429` |
| Matriz e política assinadas | `2a69407fe45520c438c6b445d100a012dd6acae93e2e4bedb888618a1e7dcd25` |
| Evidência de integração | `6d55808ab07843f17315deee97cd39da6705f8d4451834914866696895532eff` e 9 verificações do plano |
| Imagem do supervisor | Pacote DEV de 12 arquivos, SHA-256 `08fc920883b83985571cae26640c355301a63b50ef468cb917f89a144d53def3` |
| Ações recusadas | 7, incluindo autoaprovação, replay, salto de homologação e deriva de imagem |
| Medição limitada | 40.09 s para o ensaio completo. Decisão e transições síncronas com 0 chamadas HTTP adicionais e 0 tokens de inferência. CPU observada de 1564239 µs no intervalo acumulado até a réplica. |

No ensaio o Core afetou os quatro hosts das projeções. core · forge · gastro-oceanica · rumo · workspace passaram pela nova validação. acm · control mantiveram seus pins. O Forge compilou os quatro consumidores. Somente dois hosts HTTP e os bancos de laboratório foram acionados. Os alvos homolog e replica ficaram saudáveis após a troca. O operador confere os valores na [matriz](G12_PAINEL.html) e no [JSON](G12_EVENTOS.json).

O laboratório executou Git e PostgreSQL transitórios, subprocessos HTTP, supervisão de saúde, recuperação, compilações e revisões de impacto. O ensaio envolveu duas aprovações Ed25519 distintas sob responsabilidade do laboratório, introdução de falhas, recuperação e reconciliação de registros. O sistema recuperou o predecessor após falhas de migração, chaveamento e smoke. Uma interrupção foi recuperada de modo idempotente. Ao testar uma troca de bytes entre HOMOLOG e a réplica, o Gate recusou a operação com `candidate-drift`. O apontador atual e o recibo foram conferidos novamente antes da mudança. A sequência 2 fixou o hash do manifesto qualificado, os comprovantes de saúde e a matriz de arquivos por release.

A sincronização registrou a sucessora DEV conciliada para o conjunto livre e preservou a origem dos três alvos em uso. A edição local de Workspace DEV em `13f7f35f1ba337364a4acdc81670e8805e572f1b` ficou com ação `preserve-and-reconcile`. O ensaio manteve `next.eligible=false` para a seleção concorrente.

## Decisões e operação do gate

- Forge executa o gate global como extensão do Integration Gate. IG local com pré-verificação aprovada continua sem autoridade de publicar. O supervisor DEV, uma alteração de branch e uma chave de operador isoladamente são insuficientes. Os dois assinantes independentes vinculam manifesto, observação, versão, árvore, tag, configuração, baseline, políticas, registos e comprovantes.
- BSM verifica a origem, o candidato exato, edição concorrente e sucessão. O catálogo de produtos, plugins, contratos projetados, a saúde, o estado desejado, DSR e PCE limitam a composição. A chave da prova considera a revisão de ferramentas, configuração, aceite, contrato, migração e entradas de todos os fornecedores alcançáveis. Um cadastro novo entra pelo catálogo e requer seus próprios testes. Referência sem destino, revisão vencida ou incompleta e discrepância impedem uma autorização.
- T39, T41 e T42 usam entradas isoladas do planejador e do cache. O ensaio integrado real de T05 exercita mudança compartilhada. A validação local percorreu o catálogo do monorepo em leitura. O ensaio de PostgreSQL usa um catálogo sintético menor com sete componentes, refs geradas e dois aprovadores efêmeros.
- A API do Workspace preserva plano e validação do checkout e bloqueia o endpoint antigo de publicação mesmo com plano legado. O bootstrap externo e o adaptador nativo do CONTROL exigem prova global da composição e chaves independentes. Ambos verificam a autoridade do host, o digest e os artefatos homologados. O operador continua responsável por inventário protegido, assinaturas de produção e instalação autorizada.
- A réplica de laboratório exerce o contrato de handover em isolamento. A política de transferência nativa está fechada. Os módulos de G11 permaneceram independentes do Forge, bancos de aplicação e IA. O acervo local de CONTROL tem fonte própria e recibo portável que o monorepo verifica por arquivo.
- A transição gera dois eventos no histórico encadeado. Os hashes entram na evidência do ciclo G09, verificada pelo PostgreSQL de teste. Os nós vêm do Architecture Registry. CLI, HTML e JSON apresentam observação, dependências, revisão, reutilização e consumo. A telemetria HTTP e Undici cobre somente a janela síncrona de conciliação. A tabela de consumo mantém o custo evitado desconhecido e deixa em branco os medidores ausentes. A publicação de telemetria no ambiente externo e a tela permanente estão reservadas ao G29.

## Escopo e observação

O painel foi produzido em isolamento a partir dos eventos do laboratório, com verificação automatizada e exportação para leitura no navegador do operador. A extensão permanente do OAM e do OPA aguarda G29. Os bloqueios de autoridade aplicam-se à composição operacional.

## Situação real e condições para liberação

A inspeção da composição candidata leu 222 registros no checkout e informou cinco impedimentos. Para o candidato atual, `gastro-oceanica/alexa-orbit` declara dependência de `gastro-oceanica/ai` e essa entrada está ausente do catálogo. O domínio é proprietário da decisão sobre a declaração. A restrição de IA do produto continua obrigatória. A correção funcional de conectores não pertence a esta etapa. O gate preservou o bloqueio.

| Bloqueio observado | Pré-condição para retomar a publicação material |
| --- | --- |
| Versão estável e supervisor sem observação independente | Conferir a baseline assinada com os alvos, tags, saúde, matriz e recibos vivos. |
| P06/R10 parcial | Preservar o levantamento parcial até conciliação histórica individual com hashes e revisão verificável. |
| Autoridade operacional do supervisor ainda em transição | Aprovar handover independente e confirmar o processo estável habilitado pelas referências de release. |
| ACM ainda planejado | G18 deve provar conectividade, permissão e saúde pelo contrato de host. |
| gastro-oceanica/alexa-orbit->gastro-oceanica/ai | Resolver o contrato do plugin com o dono do produto e refazer a validação afetada. |

O gate aplica a revisão da origem e recusa dependência ausente mesmo após checks locais. A trava mantém o GOAL operacional em DEV. Ativação real exige novo recibo global, HOMOLOG com saúde atual, aprovações do host e transição formal do supervisor. Esta entrega limita-se à implementação, ensaio isolado e restrições do G12. A inspeção em navegador ficou reservada ao operador.

## Validação

A suíte do gate passou nos seis cenários focados. O ciclo completo de evolução passou nos seis testes, incluindo T03, T04 e T06. A campanha de dependências, Gate e arquitetura passou em 111 verificações, com uma omissão condicional. Outras 170 regressões de ferramentas passaram. API, interface e permissões do Workspace somaram 19, 15 e 3 passagens nas suítes focadas. O supervisor passou nos nove testes. Há sobreposição entre esses conjuntos. O pré-build integral do Workspace passou em cópia privada com um núcleo, 213.4 s e RSS observado de 840096 KiB. O registro arquitetural e a compatibilidade dos plugins foram conferidos. Um caso opcional de topologia depende do inventário externo original e foi omitido. Preservados os dois skips de origem no histórico em vez de transformá-los em provas atuais. Houve uma falha inicial no relatório por política de diretório, e uma fixture antiga de sequência 2 omitia a matriz. As duas correções passaram na verificação do ciclo atual. O recibo firmado, a cópia CLI observada em checkout privado e os comandos exatos constam em G12_EVIDENCE.json.

O Diff Analyzer selecionou 69 suites. 23 arquivos específicos tiveram verificação presente, de acordo com os contratos impactados. A comparação anterior encontrou 46 hashes de testes sem delta. O recibo distingue escopo selecionado, histórico e execuções novas, incluindo a suite de autorização e integração controle. Os dados operacionais deste Goal pertencem somente à composição sintética. Não houve deploy em PROD, ativação de host, sessão de IA de produto ou alteração de credenciais do operador.

## Handoff e cheque de escopo

No DEV, use `node tools/orbit/cli.mjs evolution inventory`. No ensaio privado, execute `node tools/orbit/cli.mjs evolution grg` com Node 22 e a instalação isolada do PostgreSQL 16. O caminho para abrir o painel aparece em dashboard. Ver [roteiro](G12_COMO_TESTAR.md) para as onze verificações. O comando serial `node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs` cobre cache, produto, dependências, validade, adulteração e dados desconhecidos. Em controle de versão, conferir main com `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G12_CHECKPOINT.json"`, o pacote e as autoridades com `node tools/orbit/control-candidate.mjs test`.

Referências de P06, P07, G07, G08, G09, G10, G11 e G02 estão em [evidências](G12_EVIDENCE.json). O próximo arquivo segue o ticket do [despacho](DESPACHO_ATUAL.json). O candidato de G12 foi registrado em `feature/G12` nos dois repositórios. O candidato no checkout local de CONTROL não possui remoto nem autoridade operacional. A consulta `git -C ../orbit-g02-g03/trees/control-dev rev-parse control-dev` permite observar o commit após a integração local. A referência persistida do pacote contém todas as fontes aprovadas por hash e serve para comparar clones isolados.

### Arquivos do monorepo

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G12_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G12_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G12_EVENTOS.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G12_PAINEL.html`
- `Data Doc/GOAL_003_CONSOLIDADO/G12_RELATORIO.md`
- `Data Doc/GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md`
- `Data Doc/GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `docs/acceleration/evolution.md`
- `docs/acceleration/global-reconciliation.md`
- `tools/orbit/architecture/component-metadata.mjs`
- `tools/orbit/cli.mjs`
- `tools/orbit/control-integration.test.mjs`
- `tools/orbit/control-registry.mjs`
- `tools/orbit/control/candidate.json`
- `tools/orbit/control/orbit-control.patch`
- `tools/orbit/evolution-engineering.mjs`
- `tools/orbit/evolution-laboratory.mjs`
- `tools/orbit/evolution-runtime.mjs`
- `tools/orbit/evolution.mjs`
- `tools/orbit/evolution.test.mjs`
- `tools/orbit/generation-baseline.mjs`
- `tools/orbit/generation-release.mjs`
- `tools/orbit/global-reconciliation.mjs`
- `tools/orbit/global-reconciliation.test.mjs`
- `tools/orbit/integration-gate.mjs`
- `tools/orbit/reconciliation-laboratory.mjs`
- `tools/orbit/reconciliation-observation.mjs`
- `tools/orbit/reverse-inventory.mjs`
- `workspace/app/apps/api/src/plugins/environment-management/runtime/release-operations.ts`
- `workspace/app/apps/web/plugins/environment-management/ProductionPipelinePage.tsx`
- `workspace/app/apps/web/public/architecture-registry.json`

### Alterações na fonte independente de CONTROL

- `README.md`
- `bootstrap.mjs`
- `control.test.mjs`
- `native.mjs`
