# P15 — Revalidação da arquitetura e dos produtos

**R21 e R22 validados no escopo de P15.** A leitura nativa do Workspace voltou a responder. As cinco seções parciais do GOAL 001 permanecem na matriz para revisão de P16. Não houve mudança no código do produto, reinício de serviço, acesso a provedor ou escrita no banco local do produto.

Base `main/c6a43b384b01aeb70729e32f30469e6e5a66db2f`. Seleção manual de GPT-6.3 Astra High Standard pelo operador ao retomar o despacho de P15. O relatório anterior está em `git show 4f6748f1dc5f27b042c6be0a425510b700c3e352:"Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md"`. O commit deste corte é identificado por `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/P15_CHECKPOINT.json"`.

## O que mudou

Das 140 entradas verificadas do corte anterior, 139 mantiveram o SHA-256. A alteração foi o checkpoint de P06. Os recibos de P01 a P14 foram conferidos pelas referências efetivas do manifesto. O inventário e os hashes estão em [P15_EVIDENCE.json](P15_EVIDENCE.json). Os resultados de P03/R05, P06/R10, P07/R11 e P14/R20 são distintos.

- P03: recibo existente consultado nos limites da sessão autorizada. As ferramentas de descrição e recuperação emitiram respostas. O consumo final pelo modelo segue desconhecido.
- R10 validado em c6a43b38. Recibo e hashes da reprodução verificados. 29 grupos e quatro candidatos conciliados individualmente. O resultado não generaliza efeitos dinâmicos de outras mudanças.
- P07/R11: o delta e os cinco consumidores referenciam o mesmo contrato. A seleção foi confrontada com o recibo de integração G34 e a revisão isolada do Gate.
- P14 passou em R20 no laboratório DEV. O adaptador do produto respondeu na verificação atual. Uso externo continua dispensado.
- R21 e R22 validados para este corte. P16 deve revisar os limites de §§32 e 42 e consolidar os critérios finais.

## R21 — Consistência funcional

Os cinco pacotes passaram em shared check, inclusive @orbit/core-source 1.19.344. O Core continua uma base de validação. Os quatro catálogos funcionais passaram com identidade, fingerprint e fontes atuais. A comparação por runtime verificou a igualdade integral dos respectivos recibos.

| Runtime | Regras atuais | Fontes verificadas |
|---|---:|---:|
| dev | 24 | 155 |
| prod | 23 | 130 |
| gastro-oceanica | 8 | 61 |
| rumo | 15 | 87 |

O plano KR conferiu 2.190 referências em 689 fontes distintas, com 32 chaves atuais e nenhum grupo obsoleto. As revisões anteriores de 27 chaves continuam disponíveis em knowledge.owners. A [proposta DSR](P15_DSR.json) deriva da configuração atual e cobre as 32 chaves nos cinco escopos. A inspeção em modo de leitura retornou DESIRED_CHECKS_ALIGNED sem divergências. A proposta mede consistência com as declarações locais. A promoção continua sem aprovação.

### Saúde local e observabilidade

O identificador técnico prod aponta ao Workspace de desenvolvimento verificado neste host. API e web retornaram HTTP 200. O catálogo autenticado confirmou a identidade, o Core está alinhado e o banco informa 190/190 migrações, sem faltas ou divergências. A regularização de 343–347 ocorreu anteriormente, fora da trilha P. O teste histórico do adaptador e seu diagnóstico de 42P01 continuam identificados em runtime.test.

O preflight global retornou código 1 e NOT_VERIFIED. As 14 diferenças entre cópias de produto já estavam nos fontes do corte anterior. Em runtime.pendingOwnership constam os caminhos, hashes, cópias que mudaram desde a última revisão e referências vencidas. Forge deve revisar a responsabilidade de cada cópia antes de integrar mudanças nessas fontes. O aviso de árvore modificada inclui o trabalho em curso. Nenhum desses avisos foi convertido em aprovação.

| Janela | Eventos amostrados | Eventos nas métricas | Relações com recibos |
|---|---:|---:|---:|
| 1 h | 3 | 3 | 0/9 |
| 24 h | 32 | 32 | 0/9 |
| 168 h | 100 | 773 | 7/9 |
| 720 h | 100 | 3539 | 7/9 |

Nas quatro janelas, Forge, Workspace, Rumo e Gastro Oceânica responderam para eventos, métricas e conexões. A amostra é limitada a 100 eventos. As janelas se sobrepõem e os eventos não representam operações únicas. Em 168 h e 720 h houve recibos reais de sete relações. Não houve observação de lexical>ce ou hybrid>cc. A ausência de evento não permite inferir pane nem atividade real dessas relações.

O [teste de integração](../../tools/orbit/oam-connections.postgres.test.mjs) usou PostgreSQL 16.2 descartável e o agregador real do Forge. Conferiu contagens e bytes das nove relações sob o mesmo cartão e execução. A consulta para escopo de outro cartão não devolveu conexões. A fixture exclui outra execução, bloqueia híbrido sem compilação pronta, não duplica resposta preparada e não inclui o corpo sintético. Essa prova complementa as leituras reais e não acrescenta tráfego ao monitoramento.

R21 exige verificação do OAM, consistência e testes funcionais. O CLI confirma as origens e a instrumentação. A amostra real e a fixture confirmam os vínculos nos escopos descritos. R21 não certifica tráfego real em todas as relações nem a retenção integral de §42.

### Diagramas e testes funcionais

A projeção manteve 148 nós, 286 relações e 25 vistas. As oito correspondências abaixo foram recontadas no registro do Workspace.

| Diagrama original | Vista atual | Sequências |
|---|---|---:|
| Fluxo anexo 1 · Camadas | `attached_layers` | 2 |
| Fluxo anexo 2 · OKE e contexto | `attached_context` | 8 |
| Fluxo anexo 3 · Resolução e execução | `attached_agents` | 13 |
| Fluxo anexo 4 · Reconciliação de conhecimento | `attached_knowledge` | 7 |
| Fluxo anexo 5 · OAM | `attached_oam` | 9 |
| Fluxo anexo 6 · Plugins | `attached_plugins` | 9 |
| Fluxo anexo 7 · Rumo | `attached_rumo` | 9 |
| Fluxo anexo 8 · OLX | `attached_olx` | 4 |

Os quatro testes adicionais de reconciliação do console passaram. As árvores de produtos, pacotes, ferramentas e configuração foram comparadas entre 4f6748f1 e a base atual. Reaproveitados os 15 testes de mapa e métricas, os 27 de compilação de contexto, os dez do adaptador de contexto e os recibos de CLI. Não foram contabilizados como nova execução. A inspeção visual manual continua fora desta trilha.

## R22 — Cobertura e amarração

Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada. A prova de cobertura conserva as lacunas do produto.

O ciclo determinístico `0880cec8-2c18-4327-8d2d-e839ce05856c` possui sete vínculos e 24 eventos no Workspace. O ciclo assistido `5cb185b3-4e17-4648-bd9b-ae4f77651ba6` permanece parcial. P03/R05 registra as respostas das ferramentas. Não demonstra consumo final pelo modelo. As duas provas não foram combinadas.

- §1 continua parcial até a avaliação de §§32 e 42 em P16.
- §32 tem origem histórica conciliada por P06. A análise de efeitos complexos e resolução dinâmica permanece delimitada pelas evidências de P07 e G34.
- §42 recuperou a origem nativa e a amostra correlacionada. Atribuição assíncrona e retenção integral ainda exigem conciliação em P16. Custos e recursos sem medição seguem desconhecidos.
- §52 preserva o resultado válido dos 22 passos da execução determinística.
- §§56 e 57 são de consolidação. P16 deve rever R24 sem promover o estado das demais seções por inferência.

Provedores reais e intervenções pessoais foram dispensados pelo operador e estão registrados como não executados. Não houve publicação operacional. O [roteiro](P15_COMO_TESTAR.md) contém os comandos e o [checkpoint](P15_CHECKPOINT.json) enumera todos os arquivos deste corte.
