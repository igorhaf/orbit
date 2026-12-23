# Roadmap V3 — 51 entregas, 108 critérios

Prioridade P01–P16 (retomada) e G01–G35 (evolução). Ordem nominal não é dependência rígida. Dependências fortes exigem validação; revisão admite parcial/bloqueado com evidência e escopo. Sempre retornar ao Principal Luna High/Standard; nenhuma troca automática.

| Goal | Entrega | Modelo / esforço | Fortes | Revisão | Créditos/unidade hipotética |
|---|---|---|---|---|---:|
| P01 | Conciliar o registro pendente | GPT-6 Luna / High | — | — | 0.625 |
| P02 | Diagnosticar a consulta lexical MCP | GPT-6.1 Terra / High | P01 | — | 5.625 |
| P03 | Validar o caminho assistido após P02 | GPT-6 Luna / High | P02 | — | 0.625 |
| P04 | Resolver módulos no Diff Analyzer | GPT-6.2 Sol / Medium | P01 | — | 11.25 |
| P05 | Analisar efeitos e contratos | GPT-6.2 Sol / High | P04 | — | 11.25 |
| P06 | Revisar os grupos de identidade visual | GPT-6.1 Terra / High | P05 | — | 5.625 |
| P07 | Integrar o resultado do Diff Analyzer | GPT-6.2 Sol / High | P06 | — | 11.25 |
| P08 | Correlacionar operações assíncronas | GPT-6.2 Sol / Medium | P01 | — | 11.25 |
| P09 | Medir recursos externos e GPU | GPT-6 Luna / High | P08 | — | 0.625 |
| P10 | Completar a retenção de telemetria | GPT-6.1 Terra / Medium | P09 | — | 5.625 |
| P11 | Validar falhas e recuperação | GPT-6.2 Sol / Medium | P10 | — | 11.25 |
| P12 | Verificar gateways e Cloudflared | GPT-6 Luna / High | P01 | — | 0.625 |
| P13 | Verificar o transporte de migração de credenciais | GPT-6.2 Sol / High | P01 | — | 11.25 |
| P14 | Verificar Rumo e OLX | GPT-6 Luna / High | P01 | — | 0.625 |
| P15 | Revalidar arquitetura e produtos | GPT-6 Luna / High | — | P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11, P12, P13, P14 | 0.625 |
| P16 | Consolidar e decidir o encerramento | GPT-6 Luna / High | — | P15 | 0.625 |
| G01 | Baseline, inventário e ferramentas de checkpoint | GPT-6 Luna / High | P01 | P16 | 0.625 |
| G02 | Topologia DEV/HOMOLOG/PROD e repositórios | GPT-6.2 Sol / Medium | G01 | — | 11.25 |
| G03 | Engenharia reversa determinística de todos os ambientes | GPT-6 Luna / High | G01, G02 | — | 0.625 |
| G04 | Identidade global e numeração dos Cards | GPT-6.2 Sol / Medium | G01, G02, G03 | — | 11.25 |
| G05 | GVM: commits, tags, versões e manifests Git | GPT-6 Luna / High | G02, G04 | — | 0.625 |
| G06 | Contratos compartilhados, conciliação e segurança base | GPT-6.2 Sol / Medium | G01, G02, G04, G03 | — | 11.25 |
| G07 | Forge/Core: contratos de extensão e gate de valor | GPT-6.2 Sol / Medium | G03, G06 | — | 11.25 |
| G08 | Refatoração incremental do Forge e isolamento de extensões | GPT-6.2 Sol / High | G07, G06, G03 | — | 11.25 |
| G09 | UCS, schemas, outbox e consistência entre fontes | GPT-6.2 Sol / High | G04, G05, G06, G07, G08 | — | 11.25 |
| G10 | Baseline, SEE e autoevolução isolada | GPT-6.2 Sol / High | G02, G05, G06, G08 | — | 11.25 |
| G11 | CONTROL supervisor e BIOS visual independente | GPT-6.2 Sol / High | G02, G06, G10 | — | 11.25 |
| G12 | GRG: promoção global determinística e incremental | GPT-6.2 Sol / High | G09, G10, G11, G07, G08, P07 | — | 11.25 |
| G13 | Cards JSON, EVR e artefatos por execução | GPT-6.2 Sol / Medium | G04, G05, G09 | — | 11.25 |
| G14 | Comparador de JSON em árvore e histórico visual | GPT-6.1 Terra / Medium | G13 | — | 5.625 |
| G15 | Contexto opcional, HCE e ciclo de autoridade do conhecimento | GPT-6.2 Sol / Medium | G06, G09, G13, P02 | — | 11.25 |
| G16 | ESM, handoff e conclusão baseada em evidências | GPT-6.2 Sol / Medium | G06, G09, G13, G15, G07 | — | 11.25 |
| G17 | Agentes, instâncias, memória e ARP | GPT-6.2 Sol / Medium | G09, G15, G16 | — | 11.25 |
| G18 | ACM, conectores Codex/Claude e PDP | GPT-6.2 Sol / High | G11, G16, G17 | — | 11.25 |
| G19 | DMR: catálogo, preços e descoberta de modelos | GPT-6 Luna / High | G18 | — | 0.625 |
| G20 | MPR, APE, TBM e roteamento multifornecedor | GPT-6.2 Sol / High | G16, G17, G18, G19 | — | 11.25 |
| G21 | EPR: dados de desempenho e atribuição de custo | GPT-6 Luna / High | G13, G16, G19, G20, P08 | — | 0.625 |
| G22 | OCL e interface de IA adaptativa | GPT-6.2 Sol / Medium | G20, G21 | — | 11.25 |
| G23 | OKE e KR: conhecimento vivo e versionado | GPT-6.2 Sol / Medium | G13, G15, G16, G21, G22, P01, P02 | — | 11.25 |
| G24 | Jornada de feature: múltiplos Cards em um Goal contextualizado | GPT-6.2 Sol / High | G13, G15, G16, G17, G23, G07 | — | 11.25 |
| G25 | Feature Goal → branch filha → release rastreável | GPT-6.2 Sol / High | G24, G05, G10, G11, G12 | — | 11.25 |
| G26 | Biblioteca e administração de agentes de desenvolvimento | GPT-6.2 Sol / Medium | G17, G20, G23, G24 | — | 11.25 |
| G27 | OPA e Architecture Registry: atlas dinâmico | GPT-6.2 Sol / Medium | G12, G15, G23, G03, G24, G25, G26 | — | 11.25 |
| G28 | OKP: portal de conhecimento e documentação viva | GPT-6.1 Terra / High | G23, G27 | — | 5.625 |
| G29 | OAM: telemetria, console, GRG e diagramas | GPT-6.2 Sol / Medium | G12, G16, G20, G22, G23, G27, G28, G25, G26, G07, G08, P08 | P09, P10, P11, P12, P13, P14 | 11.25 |
| G30 | WCX: Card canônico, auditoria de campos e perspectivas | GPT-6.2 Sol / Medium | G04, G13, G15, G17, G23, G29, G24, G26 | — | 11.25 |
| G31 | WCX: redesign de thumbnails, Kanban, detalhe e acessibilidade | GPT-6.1 Terra / High | G14, G29, G30, G26 | — | 5.625 |
| G32 | WCX: BAA, TSA, QAA e autoria assistida | GPT-6.2 Sol / Medium | G17, G20, G23, G30, G31, G26, G24 | — | 11.25 |
| G33 | Regressão integrada, automações e evidências finais | GPT-6 Luna / High | — | P01–P16, G01–G32 | 0.625 |
| G34 | Astra: revisão transversal crítica e correção de lacunas | GPT-6.3 Astra / Medium | — | G33 | 45 |
| G35 | Consolidação final, relatórios GOAL 004 e handoff | GPT-6 Luna / High | — | G34 | 0.625 |

G33–G35 podem consolidar resultado parcial sem declarar conclusão. Retomar bloqueados por ID e revalidar dependentes afetados.
