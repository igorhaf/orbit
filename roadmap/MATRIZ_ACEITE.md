# Matriz de aceite — 111 critérios

T01–T38 originais; T39–T48 GRG/incremental; U01–U14 WCX (complemento anterior); N01–N22 notas V2; R01–R24 retomada do GOAL 001 (anexo 23/12). Cada critério tem dono de implementação; o Goal de regressão comprova todos no estado integrado. Fixture, simulação, análise estática e validação real são tipos distintos.

| ID | Cenário | Resultado esperado | Goals responsáveis |
|---|---|---|---|
| N01 | Inventariar todos os ambientes registrados | Relações código/contrato/estado observado, origem/escopo/hash; ausente é desconhecido. | G03, G33 |
| N02 | Reexecutar inventário sem mudança e após delta | Resultado determinístico, reuso cache e atualização só do recorte; zero inferência em operação rotineira. | G03, G33 |
| N03 | Simular divergência de registros e artefato órfão | Plano dry-run e conciliação segura, sem excluir histórico/dados ou tocar PROD. | G03, G33 |
| N04 | Propor regra específica de produto dentro do Forge/Core | Gate detecta destino inadequado, sugere extensão/produto e bloqueia. | G07, G33, G34 |
| N05 | Propor capacidade geral reutilizável ou automação local | Gate aceita justificativa/evidência/testes ou aponta duplicação; nenhuma aprovação privilegiada autônoma. | G07, G33 |
| N06 | Introduzir dependência circular ou API incompatível | Fitness check bloqueia e indica impacto/testes. | G07, G33, G34 |
| N07 | Executar operação existente antes/depois de refatorar | Sem regressão; medidas comparáveis e benefício/limitação documentados. | G08, G33 |
| N08 | Adicionar extensão especializada | Preservar interfaces Core/Forge e evitar mudança/rebuild não necessário; comprovar isolamento ou explicar dependência real. | G08, G33 |
| N09 | Forçar violação de fronteira após refatoração | Gate permanente no pipeline rejeita; recuperação e compatibilidade preservadas. | G08, G33, G34 |
| N10 | Agrupar Cards relacionados em uma feature | Um Goal, identidade e origem dos critérios preservadas; sem Cards artificiais. | G24, G33 |
| N11 | Alterar Card A com dependente B e pré-requisito C | Solicitar/reconciliar contexto afetado antes de execução; marcar B obsoleto, preservar C se compatível, registrar fontes. | G24, G33 |
| N12 | Simular ciclo, conflito ou concorrência de Cards | Bloquear com motivo; sem sobrescrever revisão ou cruzar escopo. | G24, G33, G34 |
| N13 | Gerar novamente Goal sem mudanças | Contexto mínimo idempotente, reuso de evidências, nenhuma duplicação de Card/Goal. | G24, G33 |
| N14 | Executar Feature Goal e falhar critério de um Card | Jornada permanece incompleta, checkpoint/retomada preservam evidência; não fechar todos falsamente. | G24, G33, G34 |
| N15 | Criar branch a partir de um Goal com vários Cards | Uma identidade lógica de branch por Goal, baseline e rastros; reexecutar não duplica. | G25, G33 |
| N16 | Goal com dois repos afetados e terceiro inalterado | Branches só nos repos afetados com composição única; preservar concorrência. | G25, G33, G34 |
| N17 | Concluir jornada e gerar release candidata | Tag/artefato/manifesto ligados a Goal, branch, Cards e testes; promoção só via gates e hash aprovado. | G25, G33, G34 |
| N18 | Falha de gate, hash divergente e Goal sem alteração | Bloquear publicação indevida e não criar release/commit falso; preservar histórico. | G25, G33 |
| N19 | Administrar biblioteca de agentes com e sem permissão | Campos e versões válidos, bloqueio de acesso, referências preservadas. | G26, G33, G34 |
| N20 | Selecionar agentes usando tags/chips | Principal e colaboradores elegíveis, versões/ordem e validações claras. | G26, G33 |
| N21 | Auto selecionar em Goal conhecido sem IA | ARP determinístico produz proposta explicada; confirmar/ajustar conforme permissão; sem chamadas extras. | G26, G33, G34 |
| N22 | Usar designer e autores no Workspace | Papéis distintos do modelo, sugestões com prévia/aceite e limites; UI acessível, histórico. | G26, G31, G32, G33 |
| T01 | Executar features estáveis de Core, Forge, Workspace, plugins e produtos antes/depois | Sem regressão nas rotas, contratos, ações e regras afetadas; resultados comparáveis no relatório | G01, G33, G35 |
| T02 | Levantar ambiente/produto com IA e contextualização desligadas | PostgreSQL e features operacionais funcionam; ausência de projeção Git/JSON de dados de negócio; UI não exige IA | G15, G33 |
| T03 | Alterar código/contratos do próprio Workspace/Forge/Core usando geração estável | DEV isolado, baseline reconciliada, build, teste e evidência; tela de ambientes mostra commit e versão reais | G10, G33 |
| T04 | Trabalhar simultaneamente em DEV e detectar branch suja/desalinhada | BSM não sobrescreve mudanças; registra conflito e ação segura; UI indica drift e motivo | G10, G33 |
| T05 | Simular/validar promoção DEV → HOMOLOG → PROD isolado com mudança em componentes compartilhados | Gate exige composição compatível, promoção do artefato validado; versões reais e evidências na UI | G12, G33, G34 |
| T06 | Falha em smoke test/migration/promover versão e recuperar geração conhecida | LKG e rollback/migração compatível; falha não se transforma em sucesso; histórico operacional na BIOS | G10, G33 |
| T07 | Forge e Workspace indisponíveis | CONTROL continua acessível e permite ações autorizadas de recuperação; verificar interface e API | G11, G33 |
| T08 | Abrir CONTROL DEV/HOMOLOG ou executar suas verificações | Não controla ambientes/conexões PROD; UI identificada como candidata/simulação; testes negativos de autoridade | G11, G33 |
| T09 | Acionar reinício pela tela existente do Workspace | Mesma autoridade/API do CONTROL, sem gerenciador duplicado; resultado e logs consistentes nas duas interfaces | G11, G33 |
| T10 | Registrar Rumo e Gastro Oceânica como projetos/repositórios externos | Branches, versões e escopos distintos, compatibilidade dos plugins; migração local validada ou remoto bloqueado comprovado | G02, G33 |
| T11 | Criar Cards concorrentes e consultar/restaurar backup do contador | UUID estável, numeração legível sem colisão nem reutilização indevida; UI exibe Card/projeto, commit quando existir | G04, G33 |
| T12 | Executar múltiplas versões do Card, incluindo execução sem mudança | Registrar snapshots/execuções e diffs, commits e tags conforme política; rastreio histórico sem hash autorreferente | G05, G13, G33 |
| T13 | Alterar Card que afeta outros Cards e restaurar revisão antiga | Grafo de impacto, revisão nova e contexto histórico, sem apagar versões; tela mostra diferenças e dependências | G15, G33 |
| T14 | Comparar dois JSONs com adição, remoção, alteração, lista/reordenação e subárvore recolhida | Diff lado a lado em árvore, marcação correta de ancestrais e caminhos, raw JSON opcional, filtros e sincronização | G14, G33 |
| T15 | Interromper gravação entre PostgreSQL, Git e índice e reexecutar evento | Outbox/reconciliação recupera sem duplicar versões, efeitos ou tags; painel indica pendente/reconciliado | G09, G33, G34 |
| T16 | Capturar uma execução CLI/SDK com ferramentas, mensagens e resultado | EVR rastreia conteúdo disponibilizado e autorizado, diffs, teste, commit e contexto; lacunas e redações identificadas | G13, G33 |
| T17 | Habilitar contexto mais tarde em produto que armazenava tudo em banco | Projeção seletiva/backfill idempotente e fonte preservada; nenhum dump total; status visual da capacidade | G15, G33 |
| T18 | Consumir UCS por dois produtos e diferentes camadas | Mesmo contrato/envelope e adapters; payload/extensões compatíveis, projeções compactas por destino e validação local | G09, G33 |
| T19 | Alterar fonte, regra, dependência ou versão de schema | Invalidação seletiva, PCE detecta conflito e HCE recupera versões corretas; reuso de contexto vigente e autorização respeitada | G15, G33 |
| T20 | Criar/configurar agente, trocar seu modelo e retomar sessão | Definição/instância/memória independentes de fornecedor; auditoria de versão; sem duplicação de agente | G17, G33 |
| T21 | Ativar política de ARP do quadro com múltiplos agentes | Ordem, elegibilidade, capacidade e handoff conforme política; sugere somente agentes permitidos; console mostra sequência | G17, G33 |
| T22 | Testar ACM com conexão real autorizada e adapters locais | Autenticação oficial, saúde, erros, cancelamento e metadados suportados; testes com fixture claramente classificados | G18, G33 |
| T23 | Operar com somente Codex; somente Claude; com ambos; sem nenhum | Seleção intra/interfornecedor, aprendizado preservado; sem IA continua determinístico; UI explica indisponibilidade | G20, G33 |
| T24 | Introduzir novo modelo e atualizar custo/capacidade, simular retirada/stale | DMR descobre e revisa catálogo, elegibilidade, snapshot econômico antigo preservado; UI apresenta vigência e origem | G19, G33 |
| T25 | Modelo com esforço ou capacidade indisponível e custo desconhecido | Não seleciona configuração inválida, não inventa custo zero; decisão e motivo visíveis | G19, G20, G33 |
| T26 | Alterar seletor 1, 50 e 100 em candidatos controlados | Scoring prioriza economia/consistência adequadamente, respeitando mínimos e orçamento; explicação reproduzível na UI | G20, G33 |
| T27 | Atingir limite, receber erro transitório e provocar fallback no meio da tarefa | Circuit breaker, retry budget, handoff e retomada sem duplicar efeitos; console mostra motivo e contexto transferido | G16, G20, G33, G34 |
| T28 | Proibir fornecedor/conta paga ou transferência de dados | Fallback não contorna política; bloqueio claro, nenhum gasto ou vazamento indevido | G18, G20, G33, G34 |
| T29 | Alimentar EPR com resultados comparáveis, falhas e dados escassos | Qualidade/custo vinculados a evidência, confiança e coortes; aprendizado muda parâmetros autorizados sem inferência extra | G21, G22, G33 |
| T30 | Variar preço, qualidade e disponibilidade após aprendizado | OCL usa observações atuais, preserva histórico e evolui escolha; opera com cada fornecedor isoladamente e cold start | G22, G33 |
| T31 | Verificar atlas em duas versões/ambientes da mesma composição | Nós com commit/tag/release correto dentro da caixa, status real, drill-down, I/O e comparação histórica | G27, G29, G33 |
| T32 | Modificar um contrato/regra e executar um Card que o afeta | OKE/OKP atualizam somente conhecimento/páginas dependentes, links para evidências e histórico; anotação humana preservada | G23, G28, G33 |
| T33 | Acompanhar execução pela arquitetura e console | Eventos reais percorrem módulos previstos; entradas/saídas autorizadas, duração, estado, uso e links correlacionados | G29, G33 |
| T34 | Simular falha de telemetria ou ausência de medição | UI indica desconhecido/atrasado/não instrumentado, não apresenta zero ou sucesso fictício | G29, G33 |
| T35 | Testar acesso cruzado, injeção em Card/JSON, alteração privilegiada, material secreto | Ferramentas, recuperação, projeções, ACLs, Git, logs e dashboards respeitam isolamento; evidência negativa | G06, G33, G34 |
| T36 | Executar fluxo integrado do Card à construção, conhecimento, validação, release candidata e próxima baseline | Cada fase gera evidência, diff, versão, histórico e reflexo no atlas/portal/OAM; próxima demanda reutiliza conhecimento | G16, G33, G34, G35 |
| T37 | Executar build, typecheck, lint, unitários, integração, e2e e migrations necessárias em ambientes descartáveis | Resultados reais e regressões corrigidas ou bloqueio objetivo; compatibilidade de dados testada | G33, G34, G35 |
| T38 | Reproduzir artefatos/diagramas/relatório via script sem chamadas de IA | Saídas consistentes em mesma entrada/versão; mudanças incrementais e evidência de redução de retrabalho/tokens quando mensurável | G01, G33, G35 |
| T39 | Alterar apenas funcionalidade de um subproduto | GRG verifica composição global, sem alterar componentes não afetados. | G12, G33 |
| T40 | Executar promoção rotineira sem conflito | Gate, validação local, manifesto e promoção simulada ocorrem com zero chamadas adicionais de inferência; comprovar contador/eventos. | G12, G33, G34 |
| T41 | Manter dependências, entradas e evidências válidas | Reutilização verificável, sem rebuild/reteste desnecessário. | G12, G33 |
| T42 | Alterar contrato, schema ou política | Invalidar seletivamente provas pertinentes; repetir validações obrigatórias. | G12, G33 |
| T43 | Alterar dependência compartilhada | Impacto transitivo detectado por grafo. | G12, G33 |
| T44 | Introduzir incompatibilidade ou evidência ausente | Promoção bloqueada com motivo e precondição. | G12, G33, G34 |
| T45 | DEV concorrente com mudanças locais | Não sobrescrever; candidato usa versão identificada e escopo aprovado. | G12, G33 |
| T46 | Modificar artefato após homologar | Promoção rejeitada; somente hash homologado passa. | G12, G33 |
| T47 | Concluir promoção simulada e sincronizar DEV | Nova baseline registrada, alinhamento seguro sem perder trabalho. | G12, G33 |
| T48 | Acompanhar GRG no OAM/OPA | Versões e revalidado/reusado, estado e consumo real visíveis; atraso/desconhecido explícitos. | G12, G29, G33 |
| U01 | Criar rapidamente demanda de negócio | Título, contexto e campos pertinentes; sem formulário burocrático. | G30, G31, G33 |
| U02 | Refinar texto com BAA | Proposta verificável e ambiguidades explícitas. | G32, G33 |
| U03 | Gerar critérios de aceite | Critérios testáveis, sem inventar requisito. | G32, G33 |
| U04 | Gerar especificação com TSA | Referências técnicas, dependências, escopo e teste; preserva negócio. | G32, G33 |
| U05 | Revisar com QAA | Cenários positivos, negativos e regressões; prontidão real. | G32, G33 |
| U06 | Aceitar, rejeitar ou editar sugestão | Diff, autor, versão e confirmação; nenhuma sobrescrita silenciosa. | G32, G33 |
| U07 | Editar, salvar, mover, abrir e listar Card | Sem chamadas adicionais de inferência. | G31, G32, G33 |
| U08 | Navegar perspectivas do mesmo Card | Mesma identidade e fonte; status distintos, campos contextuais. | G30, G31, G33 |
| U09 | Visualizar thumbnail Kanban/lista | ID/título claros, sem excesso de labels, telemetria ou redundância. | G31, G33 |
| U10 | Abrir Cards existentes e editar | Histórico/funcionalidades preservados, migração compatível. | G30, G31, G33 |
| U11 | Consultar históricos Cards JSON e versão | Diff, evidências e contexto corretos. | G30, G32, G33, G34 |
| U12 | Executar demanda refinada no Forge | ARP/MPR, execução e validação integradas. | G32, G33 |
| U13 | Usar teclado, tamanhos de tela e contraste | Interface acessível e legível. | G31, G33 |
| U14 | Usuário sem permissão tenta acessar/alterar outra demanda | Isolamento e autorizações respeitados. | G30, G32, G33, G34 |

## Critérios adicionais da retomada (R01–R24)

| ID | Cenário | Resultado esperado | Goals responsáveis |
|---|---|---|---|
| R01 | Conferir review-plan e recibo integrated-run-result | Registro KR aponta para fontes verificadas; estados atuais/obsoletos/indisponíveis separados. | P01, G33 |
| R02 | Rodar teste integrated-evidence e conciliar revisão específica | Histórico preservado; nenhum grupo não revisado aprovado. | P01, G33 |
| R03 | Testar knowledge.search com acentos, UTF-8, vazio, limite omitido e fronteiras | Esquema/binding concordam; causas distinguíveis, sem log da consulta. | P02, G33 |
| R04 | Testar escopo, autorização e limites de MCP; histórico ausente | Rejeições corretas e razão histórica indeterminada quando não demonstrável. | P02, G33, G34 |
| R05 | Inspecionar o mesmo run assistido Workspace → Forge | Autorização, capacidades, agente, modelo, orçamento, uso, escopo e OAM correlacionados; emissão, entrega e consumo distintos. Prova real somente quando autorizada. | P03, G33, G34 |
| R06 | Resolver pacote, exports, aliases e configuração TS em fixtures | Alvo e proveniência coincidem com resolução efetiva, sem execução de módulos. | P04, G33 |
| R07 | Testar caminhos ambíguos e escapes | Revisão explícita; respeita limites de leitura; sem promoção automática. | P04, G33, G34 |
| R08 | Comparar inicialização, efeitos, chamadas dinâmicas e receptores | Mudança de comportamento detectada em fixtures controladas. | P05, G33 |
| R09 | Testar múltiplos namespaces e contratos além de limites | Incerteza explicitada; encaminhar revisão sem promoção automática. | P05, G33, G34 |
| R10 | Recontar 29 grupos e quatro candidatos históricos de relocação | Todos rastreados por símbolos, origem/destino, contrato, teste, impacto e decisão; deltas posteriores separados. | P06, G33 |
| R11 | Consumir impact nos cinco consumidores com casos seguro e ambíguo | PCE, DSR, Validation Engine, OKE e Integration Gate usam a mesma revisão; migrações/projeções/testes/riscos e gate corretos. | P07, G33, G34 |
| R12 | Correlacionar fila, worker, tentativa e callback sob concorrência, erro e cancelamento | Operação/produto/run vinculados sem duplicação. | P08, G33 |
| R13 | Distinguir métricas individuais e agregadas | Sem atribuição individual falsa ou dupla contagem. | P08, G33, G34 |
| R14 | Medir CPU, memória, GPU e serviços externos quando acessíveis | Unidade, origem, janela; ausência distinta de zero e recibos válidos reutilizados. | P09, G33 |
| R15 | Inventariar fontes de retenção além das sete tabelas e diário SQLite | Política por fonte, agregação e exceções justificadas. | P10, G33 |
| R16 | Simular expiração, deduplicação e lotes em banco temporário | Evidência preservada; limites e isolamento comprovados; sem apagar dados reais. | P10, G33, G34 |
| R17 | Simular falhas do banco/diário, ambas, sobrecarga e retomada | Recuperáveis reproduzidos uma vez; memória limitada, perda desconhecida explícita, sem segredos. | P11, G33, G34 |
| R18 | Consultar health autorizada de gateways e Cloudflared | Disponibilidade/latência/falha/origem correlacionadas; sem abrir túnel, DNS ou publicar; bloqueio documentado se não observável. | P12, G33 |
| R19 | Testar transporte de migração de credenciais sintéticas | Caminho real isolado, autorização/recusa, idempotência, recuperação e telemetria sanitizada em ambas pontas; nenhuma credencial real. | P13, G33, G34 |
| R20 | Verificar saúde OLX por leitura autorizada e expiração por fixture | Sessão, expiração e OAM correlacionados; sem publicação, mensagens, cookies, CAPTCHA ou 2FA automatizado. | P14, G33 |
| R21 | Executar checks CLI, DSR e oito diagramas originais | Consistência Core/Forge/Workspace/Rumo/Gastro, catálogo, KR e projeções, mapeamento para diagramas atuais e testes funcionais. | P15, G33 |
| R22 | Revalidar 22 passos integrados e cobertura GOAL 001 §§1,32,42,52 | Evidências da mesma execução, ramo determinístico e assistido separados; regressões/lacunas explícitas. | P15, G33, G34 |
| R23 | Consolidar matriz e diffs das evidências GOAL 001 §§53–57 | Docs, Git, roteiro de homologação e critérios de §56 rastreados, sem perda de histórico. | P16, G33, G35 |
| R24 | Decidir encerramento com síntese de até 15 linhas | GOAL 001 encerra só por prova aplicável; pendências mantêm parcial com IDs e condição de retomada. | P16, G33, G35 |

## Preparação do pacote original

| ID | Cenário | Resultado esperado | Goals responsáveis |
|---|---|---|---|
| B01 | Integridade, ausência e restauração de arquivo do pacote | Skills visíveis; recuperar somente faltantes de ZIP; divergências preservadas | B00, G33 |
| B02 | Validar manifesto, contratos e suites offline | 52 etapas, 111 critérios, testes aprovados; sem confundir com validação do produto | B00, G33 |
| B03 | Pausar, retomar, bloquear modelo/ticket divergente e gerar roteiro | Próxima etapa calculada, confirmação manual e passos concretos; sem execução automática | B00, G33 |
