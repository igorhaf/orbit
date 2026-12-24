# Órbita — instruções comuns do programa GOAL 003 V3

Respeitar AGENTS.md e regras do repositório alvo. Este arquivo aplica-se ao pacote/tasks quando explicitamente solicitado; não substituir instruções existentes. Fonte primária: anexo final. O Goal Principal coordena somente; o executor ativo implementa somente o bloco autorizado. Novas notas de feature prevalecem sobre interpretações de branches por Card; WCX anterior preservado.

## Regras de execução e parada
- Principal sempre GPT-6 Luna High / Standard. Usar consulta local de manifesto, estado e checkpoints; não carregar todos os prompts ou relatórios. Em cada despacho, mostrar modelo/esforço exatos e aguardar troca manual no seletor/CLI. Não afirmar que troca automática existe.
- Micro-Goal: confirmar seleção efetiva; se não puder confirmar, perguntar/pedir seleção. Ler apenas Goal, perfil declarado, skills pertinentes, estado e evidências seletivas. Não executar outro Goal. Em bloqueio comprovado, salvar checkpoint e parar com alvo de escalonamento, sem gastar por conta própria.
- Ao terminar, retornar obrigatoriamente ao Principal em Luna High/Standard, mesmo se modelo igual. Não iniciar próxima etapa até autorização explícita. Checkpoint com evidência real; teste dependente de etapa futura registra dono e motivo, sem PASS fictício.
- Usar uma identidade de Feature Goal para agrupar vários Cards de uma jornada. Branch filha logicamente por Goal de feature (por repo afetado), não por Card; release candidata ligada aos critérios e evidências, publicação só por GRG/HOMOLOG/IG/CONTROL PROD autorizado. Os micro-Goals do roadmap são entregas de engenharia, não exigir criação de 51 Cards de negócio. Se nó já validado ou não altera código, registrar no-op/reuso, sem versão artificial. Enquanto gate não existir, preparar candidatos localmente.
- Conciliação global antes de qualquer promoção; processamento incremental, cache válido, zero inferência adicional em promoção comum. Não sobrescrever trabalho concorrente ou copiar dados DEV para PROD. Preservar evolução funcional e comercial.
- Cada Goal atualiza Data Doc/ e documentação existente, registra alterações, decisões, regras, impactos, testes, resultados, pendências, limitações, Git, arquivos criados/atualizados e roteiro visual. Arquivos de retorno em Data Doc/GOAL_003_MODULAR_V3/. Sem perder histórico.
- Agentes e skills: perfis de execução não são autorização de spawn. Definições de agentes de produto devem ser mapeadas para catálogo existente; não criar duplicatas. Usar ferramentas/scripts locais e evitar chamadas de IA desnecessárias. Credenciais e conteúdo privado não entram em Git, prompts de relatório ou telemetria.
- Não executar promoção real, push destrutivo, reset, migrations destrutivas, gasto externo ou alteração de credenciais sem autorização específica.

## Diretrizes originais adaptadas à execução modular
## 0. Missão e autoridade deste Goal

Implementar integralmente a evolução arquitetural especificada abaixo, consolidando as decisões e propostas discutidas após o GOAL 001. A plataforma deverá poder desenvolver seus próprios componentes e produtos, administrar ambientes isolados, abstrair conexões com fornecedores de IA, selecionar recursos de forma adaptativa, reconstruir contextos históricos, produzir conhecimento versionado, documentar sua evolução e monitorar o ciclo de ponta a ponta.

Este é um programa executável único, operado pelo Goal Principal e repartido em micro-Goals testáveis. A inspeção inicial alimenta a implementação; não parar no planejamento. Parar obrigatoriamente nas fronteiras de modelo e retornar ao Principal conforme protocolo.

### 0.1. Regra de não repetição — prioridade máxima

O relatório completo do GOAL 001 já está no ambiente local. Não solicitar que seja reenviado ao ChatGPT nem reproduzi-lo na saída. Consultar as fontes locais mais recentes: AGENTS.md, especificações, Data Doc, OKE, Architecture Registry, catálogos, manifests, evidências de testes, histórico Git e ferramentas determinísticas existentes.

Para cada requisito deste Goal, classificar:
- Implementado e validado: preservar, reutilizar e referenciar evidências atuais.
- Implementado, mas sem a integração nova: estender apenas o contrato ou conexão necessária.
- Parcial: completar a responsabilidade ausente.
- Incorreto ou incompatível com o escopo aprovado: corrigir/refatorar com evidências e testes.
- Inexistente: implementar.
- Duplicado: conciliar sem perder consumidores.
- Bloqueado externamente: seguir com as atividades independentes e registrar impedimento verificável.

Não repetir auditorias, pesquisas, refatorações ou implementações quando houver evidência suficiente e atual. Não ler indiscriminadamente relatórios enormes: utilizar busca local, índices, catálogos, referências, hashes e extração direcionada. Verificar atualidade da evidência em relação à baseline, configuração e código afetado. Se houver dúvida material, testar a responsabilidade específica. Não confundir documentação, código presente, mocks e validação operacional.

Este documento estabelece as responsabilidades de destino. Os nomes conceituais não obrigam a criação de um pacote, classe, tabela, microsserviço, runtime ou processo por sigla. Mapear responsabilidades para a implementação existente antes de criar abstrações novas. Consolidar nomes oficiais e aliases no Architecture Registry.

### 0.2. Escopo, estabilidade e autorização

Fica autorizada a refatoração necessária para atingir os requisitos, inclusive contratos, serviços, persistência, ferramentas, interfaces e fluxos de integração. Preservar funcionalidades, dados, regras de negócio, segurança, configurações, alterações locais anteriores e continuidade de entregas. Não congelar a evolução funcional dos produtos durante a transição.

Proteger produção: não realizar migrations destrutivas, reset/clean indiscriminado, force push, exclusão de repositórios/branches/tags, alterações de credenciais, mudanças irreversíveis de dados ou promoção operacional real sem autorização específica e preflight. Validar os fluxos de promoção e recuperação em ambientes isolados. Preparar versões candidatas efetivamente utilizáveis. Não expor segredos ou dados privados em Git, artefatos, testes, relatórios ou telemetria.

A meta é funcionamento integrado, não quantidade de código criado.

### 0.3. Deterministic First — utilizar a arquitetura que já construímos

A economia de tokens é uma obrigação de execução, não apenas uma feature futura. Antes de acionar raciocínio extenso:
1. Consultar o OKE (Orbita Knowledge Engine), Architecture Registry e conhecimento já validado.
2. Recuperar seletivamente referências com PCR, CE, RAG e CC, quando disponíveis.
3. Usar ferramentas do Orbit CLI, scripts locais, caches, índices e catálogos.
4. Utilizar DA, PCE, DSR e automações existentes para encontrar alterações, dependências, inconsistências, conciliação e testes afetados.
5. Usar IA apenas para implementação, interpretação semântica e decisões que não possam ser resolvidas por regras e ferramentas suficientes.
6. Transformar operações recorrentes, quando justificadamente vantajoso, em automações locais testadas.
7. Gerar registro, diffs, métricas, diagramas e relatórios a partir de fontes estruturadas, sem transcrever logs e código desnecessariamente.

Aplicar Deterministic Substitution (substituição de inferência por operações determinísticas sempre que puderem cumprir o contrato) e Incremental Processing. Utilizar processamento incremental e hashes, com chaves de cache que incluam versões, escopo, entradas, políticas e dependências pertinentes. Não utilizar cache desatualizado ou resultados de outra autorização. Não converter economia de tokens em perda de validação. Executar regressão integrada final.

Manter checkpoints persistentes e um ledger de requisitos com IDs, estado inicial, ação necessária, alteração, teste/evidência, estado final e impedimento. Atualizar incrementalmente e derivar os relatórios deste ledger. Parar ao final de cada micro-Goal e preservar checkpoint suficiente para retomar o mesmo Goal ou o Principal. Não avançar por conta própria.

## Saída compacta
Máximo 12 linhas no terminal: ID/status, delta, testes com evidências, impedimentos, refs Git, arquivos Data Doc/, checkpoint, configuração necessária para retorno ao Principal e PARAR. Não despejar logs, nem presumir cota a partir de créditos.

## Regra V3 — retomada e evidências incrementais
P01–P16 são a recuperação explícita do GOAL 001, antes da evolução G01–G35 em prioridade nominal. Ler roadmap/CENARIO_E_MIGRACAO.md e, na retomada, apenas o trecho da fonte original pertinente. Não repetir 62 seções ou 22 etapas já comprovadas: conferir validade e testar apenas delta. Preservar Core agnóstico e Gastro. Sem push, inspeção visual manual, ação externa com efeito ou credenciais reais em P; consultas read-only somente autorizadas. Se conflito, regra mais restritiva do bloco P prevalece. Trabalho independente continua mesmo com bloqueios, mas não validar caminho afetado nem promover sem gates. Todos os executores atualizam Data Doc/ e documentos anteriores, reportam alterações, decisões, regras, impacto, testes, resultados, limitações, pendências, Git e arquivos criados/atualizados. Checkpoints V3: revision, contract_sha256 e input_fingerprint obrigatórios, bloqueios estruturados. Não sobrescrever relatórios anteriores; G35 produz GOAL 004 V3 separado. O relatório parcial não encerra Goal.
