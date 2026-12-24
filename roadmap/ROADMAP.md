# Roadmap consolidado — 52 etapas históricas e ativas, 111 critérios

14 validações preservadas e 38 contratos ativos. Disparo por P07, revisão de P06 parcial mediante recibos verificados. Ver a ordem efetiva em `manifest.json` e os estados em `CONCILIACAO.json`. Ordem nominal não é dependência rígida. Ao concluir, próximo modelo/versão/esforço via despacho direto; parar e autorizar.

## Fila inicial

Consultar o ticket antes de retomar. O manifesto guarda a sucessão nominal em next para compatibilidade dos recibos. A ordem abaixo é filtrada pelo despacho conforme os resultados da sessão anterior.

P07 → G03 → P06 → P14 → P15 → P16 → G04 → G05 → G06 → G07 → G08 → G09 → G10 → G11 → G12 → G13 → G14 → G15 → G16 → G17 → G18 → G19 → G20 → G21 → G22 → G23 → G24 → G25 → G26 → G27 → G28 → G29 → G30 → G31 → G32 → G33 → G34 → G35

## Histórico de dependências e configurações

| Goal | Entrega | Modelo / esforço | Fortes | Revisão |
|---|---|---|---|---|
| B00 | Preparar, reparar e validar o pacote completo e a continuidade | GPT-6 Luna / High | — | — |
| P01 | Conciliar o registro pendente | GPT-6 Luna / High | B00 | — |
| P02 | Diagnosticar a consulta lexical MCP | GPT-6.1 Terra / High | P01 | — |
| P03 | Validar o caminho assistido após P02 | GPT-6 Luna / High | P02 | — |
| P04 | Resolver módulos no Diff Analyzer | GPT-6.2 Sol / Medium | P01 | — |
| P05 | Analisar efeitos e contratos | GPT-6.2 Sol / High | P04 | — |
| P06 | Revisar os grupos de identidade visual | GPT-6.1 Terra / High | P05 | — |
| P07 | Integrar o resultado do Diff Analyzer | GPT-6.2 Sol / High | P05 | P06 |
| P08 | Correlacionar operações assíncronas | GPT-6.2 Sol / Medium | P01 | — |
| P09 | Medir recursos externos e GPU | GPT-6 Luna / High | P08 | — |
| P10 | Completar a retenção de telemetria | GPT-6.1 Terra / Medium | P09 | — |
| P11 | Validar falhas e recuperação | GPT-6.2 Sol / Medium | P10 | — |
| P12 | Verificar gateways e Cloudflared | GPT-6 Luna / High | P01 | — |
| P13 | Verificar o transporte de migração de credenciais | GPT-6.2 Sol / High | P01 | — |
| P14 | Verificar Rumo e OLX | GPT-6 Luna / High | P01 | — |
| P15 | Revalidar arquitetura e produtos | GPT-6 Luna / High | — | P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11, P12, P13, P14 |
| P16 | Consolidar e decidir o encerramento | GPT-6 Luna / High | — | P15 |
| G01 | Baseline, inventário e ferramentas de checkpoint | GPT-6 Luna / High | P01 | P16 |
| G02 | Topologia DEV/HOMOLOG/PROD e repositórios | GPT-6.2 Sol / Medium | G01 | — |
| G03 | Engenharia reversa determinística de todos os ambientes | GPT-6 Luna / High | G01, G02 | — |
| G04 | Identidade global e numeração dos Cards | GPT-6.2 Sol / Medium | G01, G02, G03 | — |
| G05 | GVM: commits, tags, versões e manifests Git | GPT-6 Luna / High | G02, G04 | — |
| G06 | Contratos compartilhados, conciliação e segurança base | GPT-6.2 Sol / Medium | G01, G02, G04, G03 | — |
| G07 | Forge/Core: contratos de extensão e gate de valor | GPT-6.2 Sol / Medium | G03, G06 | — |
| G08 | Refatoração incremental do Forge e isolamento de extensões | GPT-6.2 Sol / High | G07, G06, G03 | — |
| G09 | UCS, schemas, outbox e consistência entre fontes | GPT-6.2 Sol / High | G04, G05, G06, G07, G08 | — |
| G10 | Baseline, SEE e autoevolução isolada | GPT-6.2 Sol / High | G02, G05, G06, G08 | — |
| G11 | CONTROL supervisor e BIOS visual independente | GPT-6.2 Sol / High | G02, G06, G10 | — |
| G12 | GRG: promoção global determinística e incremental | GPT-6.2 Sol / High | G09, G10, G11, G07, G08, P07 | — |
| G13 | Cards JSON, EVR e artefatos por execução | GPT-6.2 Sol / Medium | G04, G05, G09 | — |
| G14 | Comparador de JSON em árvore e histórico visual | GPT-6.1 Terra / Medium | G13 | — |
| G15 | Contexto opcional, HCE e ciclo de autoridade do conhecimento | GPT-6.2 Sol / Medium | G06, G09, G13, P02 | — |
| G16 | ESM, handoff e conclusão baseada em evidências | GPT-6.2 Sol / Medium | G06, G09, G13, G15, G07 | — |
| G17 | Agentes, instâncias, memória e ARP | GPT-6.2 Sol / Medium | G09, G15, G16 | — |
| G18 | ACM, conectores Codex/Claude e PDP | GPT-6.2 Sol / High | G11, G16, G17 | — |
| G19 | DMR: catálogo, preços e descoberta de modelos | GPT-6 Luna / High | G18 | — |
| G20 | MPR, APE, TBM e roteamento multifornecedor | GPT-6.2 Sol / High | G16, G17, G18, G19 | — |
| G21 | EPR: dados de desempenho e atribuição de custo | GPT-6 Luna / High | G13, G16, G19, G20, P08 | — |
| G22 | OCL e interface de IA adaptativa | GPT-6.2 Sol / Medium | G20, G21 | — |
| G23 | OKE e KR: conhecimento vivo e versionado | GPT-6.2 Sol / Medium | G13, G15, G16, G21, G22, P01, P02 | — |
| G24 | Jornada de feature: múltiplos Cards em um Goal contextualizado | GPT-6.2 Sol / High | G13, G15, G16, G17, G23, G07 | — |
| G25 | Feature Goal → branch filha → release rastreável | GPT-6.2 Sol / High | G24, G05, G10, G11, G12 | — |
| G26 | Biblioteca e administração de agentes de desenvolvimento | GPT-6.2 Sol / Medium | G17, G20, G23, G24 | — |
| G27 | OPA e Architecture Registry: atlas dinâmico | GPT-6.2 Sol / Medium | G12, G15, G23, G03, G24, G25, G26 | — |
| G28 | OKP: portal de conhecimento e documentação viva | GPT-6.1 Terra / High | G23, G27 | — |
| G29 | OAM: telemetria, console, GRG e diagramas | GPT-6.2 Sol / Medium | G12, G16, G20, G22, G23, G27, G28, G25, G26, G07, G08, P08 | P09, P10, P11, P12, P13, P14 |
| G30 | WCX: Card canônico, auditoria de campos e perspectivas | GPT-6.2 Sol / Medium | G04, G13, G15, G17, G23, G29, G24, G26 | — |
| G31 | WCX: redesign de thumbnails, Kanban, detalhe e acessibilidade | GPT-6.1 Terra / High | G14, G29, G30, G26 | — |
| G32 | WCX: BAA, TSA, QAA e autoria assistida | GPT-6.2 Sol / Medium | G17, G20, G23, G30, G31, G26, G24 | — |
| G33 | Regressão integrada, automações e evidências finais | GPT-6 Luna / High | — | B00, P01–P16, G01–G32 |
| G34 | Astra: revisão transversal crítica e correção de lacunas | GPT-6.3 Astra / Medium | — | G33 |
| G35 | Consolidação final, relatórios GOAL 004 e handoff | GPT-6 Luna / High | — | G34 |

G33–G35 podem produzir relatório parcial sem declarar conclusão.
