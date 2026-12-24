# Cobertura e proveniência

Fonte primária: Texto colado(1).txt (SHA256 45fc33b5b52b9dbe64694b40fb40239d90f6aef66ff11798c07ee98948122dd2). Seções 0–36 foram distribuídas sem supressão intencional de requisitos; 0/29/31/34 foram adaptadas à execução modular. Notas soltas no final foram formalizadas como A1–A7 e prevalecem quanto a agrupamento e branch por feature. A seção WCX aprovada na conversa anterior foi mantida, embora não numerada no anexo; acrescentar Designer. Não presumir que o estado atual do código implemente as especificações.

| Origem | Responsabilidade | Destino |
|---|---|---|
| §0 | Missão e autoridade deste Goal | AGENTS.md / Principal |
| §1 | Self-Hosting Development Architecture — arquitetura de desenvolvimento autohospedada | G02 |
| §2 | Repositórios, branches e ambientes | G02 |
| §3 | BSM — Baseline Synchronization Manager | G10 |
| §4 | SEE — Self Evolution Engine | G10 |
| §5 | CONTROL — supervisor e BIOS visual independente | G11 |
| §6 | Conceitos de promoção e recuperação | G10 |
| §7 | Global Identity — identidade global | G04 |
| §8 | GVM — Git Version Manager | G05 |
| §9 | Cards JSON — subplugin opcional do Cards Base | G13 |
| §10 | Visualizador comparativo de JSONs — Orbit UI | G14 |
| §11 | Idempotent Execution, Artifact Registry e consistência entre fontes | G09 |
| §12 | Optional Context Architecture — contextualização opcional por capacidade | G15 |
| §13 | UCS — Universal Context Schema (esquema universal de contexto) | G09 |
| §14 | HCE — Historical Context Engine (motor de contexto histórico e Historical Reconstruction) | G15 |
| §15 | Knowledge Provenance, Authority, Invalidation e Lifecycle | G15 |
| §16 | Agent Architecture — agentes como entidades independentes | G17 |
| §17 | ACM — AI Connectivity Manager (gerenciador de conexões de IA) | G18 |
| §18 | DMR — Dynamic Model Registry (registro dinâmico de modelos) | G19 |
| §19 | MPR — Model & Provider Router (roteador de modelos e fornecedores) | G20 |
| §20 | EPR — Execution Performance Registry (registro de desempenho) | G21 |
| §21 | OCL — Orbita Continuous Learning (ciclo contínuo de aprendizado) | G22 |
| §22 | ESM — Execution State Machine (máquina de estados da execução) | G06 (§22.2), G16 (§22 e 22.1) |
| §23 | EBC — Evidence-Based Completion (conclusão baseada em evidências) | G16 |
| §24 | Segurança, isolamento e governança | G06 |
| §25 | OKE — Orbita Knowledge Engine (motor de conhecimento do Órbita) | G23 |
| §26 | OPA — Orbita Project Atlas (atlas dinâmico do projeto) | G27 |
| §27 | OKP — Orbita Knowledge Portal (portal de conhecimento versionado) | G28 |
| §28 | OAM — Orbita Architecture Monitor (monitoramento arquitetural) | G29 |
| §29 | Sequência interna de implementação | roadmap/ROADMAP.md e Principal |
| §30 | Automação permanente e economia de tokens | G01 |
| §31 | Matriz de aceite obrigatória | roadmap/MATRIZ_ACEITE.md |
| §32 | Fechamento do ciclo — invariantes arquiteturais | G33 |
| §33 | Documentação obrigatória e retorno do GOAL 004 | G35 |
| §34 | Definição de pronto | G35 |
| §35 | Conciliação global obrigatória e governança dos ambientes | G12 |
| §36 | Conciliação determinística, incremental e econômica | G12 |
| WCX §37 (conversa anterior) | Campos, redesign, autores e QA | G30, G31, G32 |
| A1 | Agrupar Cards em um Goal, branch e release | G24, G25 |
| A2 | Biblioteca, administração, tags e Auto selecionar agentes | G26, G32 |
| A3 | Redesign de Cards com agente Designer | G26, G31 |
| A4 | Multi-Goals sob um Goal principal, economia de tokens | GOAL_003_PRINCIPAL.md, AGENTS.md, roadmap/*, G24 |
| A5 | Engenharia reversa e conciliação determinística de todos os ambientes | G03, G23, G27 |
| A6 | Contexto solicitado nos Cards dependentes antes de execução, jornada contextualizada e branch filha | G24, G25 |
| A7 | Forge/Core enxutos, desacoplados, avaliar valor, performance, abstração e determinismo | G07, G08, G12 |

## V3 — retomada histórica GOAL 001 (não confundir suas seções com GOAL 003)

Fonte: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, SHA256 64b5ad8fae66947151438b74c68fba886f40a82e3000afb2a1f9442528877f03. Matriz histórica de 22/12: 62/67; §§1,32,42,56,57 pendentes. 22 passos determinísticos com evidência reportada; assistido parcial. Confirmar HEAD real (referência anterior ded17d51 + alterações locais).

| Bloco | Responsabilidade | Critérios | Evolução que consome |
|---|---|---|---|
| P01 | Conciliar o registro pendente | R01, R02 | G01/G23 |
| P02 | Diagnosticar a consulta lexical MCP | R03, R04 | G06/G15/G23 |
| P03 | Validar o caminho assistido após P02 | R05 | G15/G16/G18/G23 |
| P04 | Resolver módulos no Diff Analyzer | R06, R07 | G03/G07/G12 |
| P05 | Analisar efeitos e contratos | R08, R09 | G03/G07/G12 |
| P06 | Revisar os grupos de identidade visual | R10 | G03/G27/G31 |
| P07 | Integrar o resultado do Diff Analyzer | R11 | G06/G07/G08/G12/G23 |
| P08 | Correlacionar operações assíncronas | R12, R13 | G16/G21/G29 |
| P09 | Medir recursos externos e GPU | R14 | G21/G29 |
| P10 | Completar a retenção de telemetria | R15, R16 | G29 |
| P11 | Validar falhas e recuperação | R17 | G29 |
| P12 | Verificar gateways e Cloudflared | R18 | G11/G29 |
| P13 | Verificar o transporte de migração de credenciais | R19 | G06/G18/G29 |
| P14 | Verificar Rumo e OLX | R20 | G29/G33 |
| P15 | Revalidar arquitetura e produtos | R21, R22 | G27/G29/G33 |
| P16 | Consolidar e decidir o encerramento | R23, R24 | G01/G33/G35 |

## Histórico de preparação e continuidade
B00 precede P01, valida arquivos/skills visíveis, schemas, manifesto, scripts e fluxo de pausa. B01–B03 adicionais. A conciliação preserva os IDs, os critérios e as fontes. P01 depende B00. G33 revalida B01–B03. A verificação do operador é obrigatória em todos.

## Consolidação
A execução de R11 exige P05 e revisão do inventário de P06. Conservar R10 parcial até revalidação. G12 depende de P07 validado. Consultar CONCILIACAO.json para os 52 registros.
