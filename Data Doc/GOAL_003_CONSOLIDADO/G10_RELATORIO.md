# G10 · Baseline, SEE e autoevolução isolada

T03, T04 e T06 passaram em DEV isolado. A geração estável verificou quatro consumidores e o mesmo artefato chegou aos dois destinos de laboratório. O sincronizador preservou o trabalho concorrente. Três falhas e uma interrupção recuperaram a versão saudável.

## Origem observada

O trabalho começou em `feature/G10` com `main` e `origin/main` em `e5bc844b0cbacc7b5c3fed942ae83d87a766ca38`. A inspeção de leitura encontrou 18 destinos de G02 e três reservas adicionais de G03. O checkout montado no candidato G02 aponta a `3ca8afea4030ec4913795654a84a06d48f465344`. Há divergência em runtimes, pacotes comuns, componentes, scaffold e configuração. O catálogo atual teve zero inconsistências internas nas projeções. A origem publicada segue em `unproven` porque falta o manifest global com prova operacional. O inventário preservou os checkouts e suas referências.

| Alvo DEV | Estado observado | Revisão ou ref |
|---|---|---|
| workspace-dev | origin-unproved | 3ca8afea4030 |
| forge-dev | ownership-unconfirmed | 3ca8afea4030 |
| core-dev | ownership-unconfirmed | 3ca8afea4030 |
| control-dev | reserved | — |
| rumo-dev | origin-unproved | f05e9d4ecd3e |
| gastro-oceanica-dev | origin-unproved | 96345087510c |
| acm-dev | reserved | — |

O inventário registra a árvore de engenharia em edição antes do fechamento Git. Uma leitura após o commit mostrará um novo HEAD. O estado de uma referência local só ganha autoridade de baseline quando o host valida a composição completa, escopos e confirmação de saúde por duas autoridades independentes.

## T03 · Da demanda à geração sucessora

O Workspace registrou a revisão 1 do Card sintético no PostgreSQL usando a migração de G04 e a reconciliação UCS de G09. O orquestrador vinculou revisão, origem e escopo autorizado. No ensaio a geração estável validou a composição por inventário fixado, assinaturas Ed25519 de revisão e supervisão, refs, sondas de saúde e artefatos lidos pelo host. Os três alvos DEV partiram de `c9a031807a17a6f4f3ef522ced635cf2c97afb4c`. A participação de cada produto no Git usa escopos sintéticos do mesmo repositório descartável.

O supervisor estável preparou worktrees isoladas usando uma nova geração. O Forge executou a preparação e a conciliação, o contrato de revisão Core, o cálculo de impacto, o fluxo de entrega, a revisão de valor e o Integration Gate. A fixture contém uma cópia do contrato Core em quatro consumidores sintéticos, com hosts mínimos de Forge e Workspace. TypeScript 5.9.3 veio do cache local. O catálogo e as verificações reais de compatibilidade da árvore DEV foram conferidos à parte.

As nove verificações cobriram compatibilidade e quatro pares de tipagem e unidades. O índice aprovado no escopo `candidate` teve seu pai e os 15 caminhos comparados com o diff da árvore integral. A versão 1.0.1 resultou no commit `09501dfa3d3e68cd5e51503d025a8ac5f4de5b7d`, tag local anotada `laboratory/1.0.1` e manifest `c9b332ccd9837da52635fb5a02b262377a45136a275adc9631f253348a25c05c`. As sondas executaram os dois módulos transpilados em processos independentes e em série. A homologação e a réplica descartáveis usaram o artefato `06f7535f82006d7b400a5750dfe5f4691d1f2acb22316aac0f19a596eecfcac3`. Os recibos atestam o mesmo hash, commit, tag, migração aditiva e configuração. A autoridade do candidato limita-se à elaboração da mudança. O host estável verifica a revisão, a elegibilidade e as assinaturas vinculadas à transição.

A evidência agregada vinculou a revisão da demanda, o manifest, o parecer, cinco componentes do Architecture Registry e as referências das recuperações. Os dois registros chegaram ao Git, ao índice OKE, ao atlas e ao portal do G09 em estado `reconciled`. O Registry recebeu os caminhos do orquestrador, da CLI e dos componentes Git. A projeção gerada passou na conferência. A CLI e o JSON fornecem o registro funcional. O destino visual é G11.

## T04 · Divergência sem perda de trabalho

O plano exige os três alvos pertencentes ao mesmo repositório. A execução serializa a integração e cada ambiente com transações SQLite. O gestor registra a origem imutável, prepara uma worktree sucessora e volta a conferir identidade, ocupação, referência e aprovação antes de publicar o ponteiro. A preparação é idempotente. O avanço exige ancestralidade e sequência crescente. A suíte interrompeu o processo lógico entre criação e publicação, disputou o lock nativo e simulou a perda do aval. Os testes mantiveram índice, rascunho, commit local e ponteiro ativo.

Workspace DEV tinha um rascunho. Forge e Core estavam atrasados. O plano preservou o grupo em `c9a031807a17` e gravou a necessidade de conciliação. Uma reserva de trabalho também bloqueou uma árvore limpa. O grupo ocioso recebeu `09501dfa3d3e` após as duas verificações de saúde e a consolidação. Nenhuma atualização forçada ou troca de branch de serviço foi executada.

## T06 · Recuperação da última geração saudável

Cada troca gravou intenção e backup verificado. O PostgreSQL 16 privado produziu seis dumps e seis restaurações em bancos distintos. A verificação comparou dados, quantidade e atributos das colunas. O recibo contém seis negativas de admissão, incluindo autoaprovação, desvio do manifest, omissão de homologação, destino real, retomada pendente e replay.

| Fase | Erro observado | Dados | Geração restaurada |
|---|---|---|---|
| migration | 22012 | transaction-preserved | c9a031807a17 |
| cutover | lost-cutover-acknowledgement | keep-compatible-expansion | c9a031807a17 |
| smoke | unhealthy-generation | transaction-preserved | c9a031807a17 |

A migração recebeu uma divisão por zero real e a transação foi preservada. A perda da confirmação ocorreu depois de gravar o ponteiro local. No smoke, a sonda recebeu uma condição de saúde negativa injetada. Cada falha voltou à geração saudável e executou suas sondas. A expansão de dados compatível permaneceu no banco. O supervisor conserva a recuperação de dados como decisão independente de reverter a aplicação.

Uma quarta tentativa interrompida deixou a intenção persistida. O supervisor estável releu o histórico, bloqueou outra transição e recuperou o antecessor. A segunda retomada ficou ociosa. O diário contém 26 eventos e quatro reversões identificadas. Somente as tentativas novas qualificadas chegaram ao estado saudável. Compatibilidade de dados insuficiente demanda conciliação manual.

## Execução e reuso

O inventário `nice -n 15 timeout 145s node --max-old-space-size=640 tools/orbit/cli.mjs evolution inspect --directory ../orbit-g02-candidate` levou 5.835 s. O ensaio `nice -n 15 timeout 145s node --max-old-space-size=640 tools/orbit/cli.mjs evolution demo` levou 23.658 s. A CLI usou PostgreSQL 16 com socket Unix privado. O Node v22.22.1 advertiu sobre a API SQLite experimental. Consulte env, parâmetros, hashes e resultados no [recibo](G10_EVIDENCE.json). O resultado do laboratório pode ser repetido com outro UUID e outra identidade Git descartável.

O DA selecionou 67 arquivos para as 12 entradas de código, documentação técnica e projeção. O catálogo registrou conhecimento observado e zero arquivos desconhecidos. A bateria serial de 20 arquivos terminou com 258 aprovações, uma omissão condicional e zero falhas em 51.035 s. A suíte final de G10 teve seis aprovações, zero omissões e zero falhas em 31.35 s, com RSS máximo dos filhos de 314772 KiB. Quatro casos aparecem nas duas baterias. O caso G02 com ORBIT_TOPOLOGY_FIXTURE requer uma referência compatível para reaplicar o inventário. A comparação histórica foi somente leitura.

Reutilizei as provas G09 de 47 arquivos com SHA-256 idêntico, mesmo Node e sem dependência direta das entradas de CLI e Registry modificadas. A revisão PostgreSQL usa o caso focado de G09 após a extração da fixture. O recibo de G09 explicita a interrupção da primeira bateria, os casos completos, a continuação e os testes condicionais do provedor híbrido e de topologia. A tipagem web e quatro testes do grafo afetado passaram. A projeção conferiu 25 fluxos. Core em duas fases e a compatibilidade dos quatro runtimes passaram. A estratégia foi serial e de baixa prioridade.

## Pendências e autoridade

- A composição publicada real depende de prova global observável. O inventário bloqueou a concessão e preservou os alvos.
- As assinaturas, tags, escopos por produto e permissões do supervisor pertencem ao ensaio. Produção continua sob G11, G12 e aprovação explícita.
- A restauração em banco independente verifica a fixture. A contração, a restauração de base de serviço e escritas incompatíveis exigem plano autorizado de convergência.
- O painel de ambientes e a BIOS ficam em G11. Terminal e recibo versionado são os pontos de conferência nesta etapa.
- P06/R10 parcial segue preservado até a prova de conciliação. P07/R11 permanece validado.

## Git e documentação

A entrega segue em `feature/G10` como candidata DEV. A tag do ensaio só existiu no repositório temporário. Consulte o commit real com `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G10_CHECKPOINT.json"`. O despacho consolidado identifica o próximo contrato. [Provas](G10_EVIDENCE.json) · [Roteiro](G10_COMO_TESTAR.md) · [Checkpoint](G10_CHECKPOINT.json) · [Despacho](DESPACHO_ATUAL.json).

O [progresso](../PROGRESS.md), a [cobertura](../COVERAGE_REPORT.md) e o [manual](../../docs/acceleration/evolution.md) descrevem o uso no terminal. Os caminhos alterados em engenharia e no guia constam abaixo. Os hashes, os caminhos de documentação e as referências dos Goals reaproveitados constam no recibo e no checkpoint.

- [docs/acceleration/evolution.md](../../docs/acceleration/evolution.md)
- [tools/orbit/architecture/component-metadata.mjs](../../tools/orbit/architecture/component-metadata.mjs)
- [tools/orbit/cli.mjs](../../tools/orbit/cli.mjs)
- [tools/orbit/evolution-engineering.mjs](../../tools/orbit/evolution-engineering.mjs)
- [tools/orbit/evolution-laboratory.mjs](../../tools/orbit/evolution-laboratory.mjs)
- [tools/orbit/evolution-runtime.mjs](../../tools/orbit/evolution-runtime.mjs)
- [tools/orbit/evolution.mjs](../../tools/orbit/evolution.mjs)
- [tools/orbit/evolution.test.mjs](../../tools/orbit/evolution.test.mjs)
- [tools/orbit/generation-baseline.mjs](../../tools/orbit/generation-baseline.mjs)
- [tools/orbit/generation-release.mjs](../../tools/orbit/generation-release.mjs)
- [tools/orbit/generation-store.mjs](../../tools/orbit/generation-store.mjs)
- [workspace/app/apps/web/public/architecture-registry.json](../../workspace/app/apps/web/public/architecture-registry.json)
