# Quadros de desenvolvimento por ambiente

Inventário de referência para associar os quadros do Workspace ao produto certo e estruturar demandas por componente. O status aqui descreve somente a existência e a população dos quadros; não declara implementação ou homologação das funcionalidades.

## Regra de composição

Cada quadro de desenvolvimento tem `project_environment_id` explícito e obrigatório. Um projeto só existe enquanto tiver pelo menos um quadro vinculado e pode ter vários quadros para organização; Inbox é um quadro interno. Grupos continuam sendo o escopo de compartilhamento; `ai_projects` continua sendo contexto técnico de IA. As colunas representam componentes/áreas do produto, e cada cartão registra uma capacidade ou regra verificável. Core não tem runtime nem banco, mas pode ter quadros de desenvolvimento quando houver demanda.

## Inventário atual do Workspace

Fotografia do inventário depois da migration 228 e da migração administrativa para o Workspace em 2026-11-30; desde a migration 245, cada ambiente pode ter quadros adicionais. Na captura original, todos os projetos do catálogo tinham um quadro; Inbox e Coleções eram internos. Os cartões abaixo são demandas/regras estruturadas, não declaração de que cada requisito está implementado ou homologado.

| Ambiente | ID | Quadro existente | Cartões | Ação |
| --- | --- | --- | ---: | --- |
| Forge | `orbit-dev` | Orbit legado, fechado | 6 | Preservado; continua vinculado ao Forge |
| Workspace | `orbit` | Workspace | 15 | Quadro registrado na captura; desenvolvimento, governança e operações administrativas |
| Core | `core` | Core · Base limpa e validação | 3 | Quadro de desenvolvimento no Workspace; Core não ganhou runtime ou banco |
| Safdoulas | `safdoulas` | SafDoulas | 8 | Quadro registrado na captura; processo, dossiê, avaliação e governança |
| Suindá | `suinda` | Suindá · Plataforma acadêmica | 7 | Quadro registrado na captura; instituições, aprendizagem e integrações |
| Gastro Oceânica | `gastro-oceanica` | Gastro Oceânica · Requisitos de desenvolvimento | 268 | Preservado; nenhuma duplicata criada |
| Rumo | `rumo` | Rumo · Gestão organizacional | 5 | Quadro registrado na captura; trabalho, integrações e IA assistiva |
| Adope | `adope` | Adope | 14 | Preservado e vinculado |
| Muda | `muda` | Muda | 6 ativos, 1 arquivado | Requisitos de comércio estruturados; cartão de teste `aaaa` arquivado |
| Semente | `semente` | Semente | 59 ativos, 13 arquivados antes do encerramento | Quadro fechado; histórico preservado, sem exclusão de cartões |

Inbox e Coleções são quadros internos do produto e permanecem vinculados ao Workspace. Na validação feita durante a migration 228, foram encontrados zero vínculos nulos, zero quadros sem projeto, zero projetos duplicados e foi aplicada a regra de um quadro por ambiente, posteriormente substituída pela migration 245 para permitir quadros múltiplos. A migration 228 separou Muda e Semente pelos títulos existentes e os quadros foram vinculados aos ambientes correspondentes. Em 2026-11-30, os sete cards do antigo quadro Orbita Control foram movidos ao Backlog do quadro Workspace, preservando IDs, conteúdo, revisões, autoria e atividade; o quadro e o registro de ambiente `control` foram removidos. As operações administrativas agora são uma capacidade do runtime Workspace. O quadro de teste de Muda foi preservado no histórico por arquivamento, não apagado. Semente foi fechado pela API autenticada, preservando seus cartões e vínculo para auditoria; não permanece como quadro ativo. Core continua sendo somente uma faixa de validação e não recebeu runtime ou banco.

## Estrutura proposta dos cartões

Os cartões abaixo descrevem critérios de produto derivados das regras e documentação vigentes. Permanecem em listas de componente para não confundir capacidade requerida com status de entrega.

### Forge — `orbit-dev`

**Catálogo e compatibilidade**

- **Conciliar o catálogo de plugins:** Forge é a fonte de verdade de definições, versões, dependências, permissões, eventos, schemas e referências de Core. Mudanças de plugin devem manter compatibilidade com o conjunto e os runtimes que o consomem.
- **Validar o conjunto antes de promovê-lo:** a primeira etapa reconcilia o catálogo no Forge. Só depois do sucesso Core valida contra a versão mais recente de `@orbit/core-source` e sem plugins de domínio.

**Execução de desenvolvimento**

- **Centralizar desenvolvimento no Forge:** a interface gráfica Codex existe somente no Workspace e encaminha conversas e cards para execução pelo Forge. Workspace não inicia processos de desenvolvimento localmente; Control e Forge não expõem a interface Codex.
- **Coordenar as filas no Core:** preparação, executor, verificações e drenagem usam a coordenação física do Core; perda de ownership interrompe a execução e pode colocar o projeto em quarentena.

**Contexto e recuperação**

- **Versionar contexto entregue por execução:** manifestos registram fontes, escopo, versões, hashes e material entregue; outputs históricos não são reescritos para parecer atuais.
- **Manter recuperação lexical autorizada:** BM25 usa somente fontes autorizadas e revalidadas. Resultados recuperados são dados com proveniência, nunca aprovação ou instrução privilegiada.

**Integrações e release**

- **Publicar integrações no catálogo da Loja:** implementações são versionadas e compatibilizadas no Forge; Workspace só anuncia instalar/remover quando o fluxo de pacote e operação real existir.
- **Limitar descoberta externa:** spider usa allowlist de hosts, bloqueia rede privada, revalida redirecionamentos e limita páginas, profundidade, bytes e frequência; revisão humana antecede a criação de demandas.

### Workspace — `orbit`

**Grupos, projetos e quadros**

- **Vincular cada quadro ao projeto correto:** toda criação recebe `project_environment_id`; Workspace valida o ambiente no catálogo e persiste ID/nome pela própria API autenticada. A interface oferece todos os projetos existentes, mesmo quando já têm outros quadros. A API permite múltiplos quadros no mesmo projeto e o banco rejeita vínculos nulos. Grupos e `ai_projects` não substituem esse vínculo.
- **Manter Grupo separado de produto:** `workspace_id` identifica o Grupo e suas permissões; ele não substitui o vínculo de ambiente nem `ai_projects`.

**Cartões e revisões**

- **Versionar título e descrição pelo Core:** `card_revision` monotônica é capturada do mesmo snapshot usado pela execução. Resultado só substitui descrição com `expected_card_revision`; conflitos retornam 409.
- **Preservar histórico ao reconciliar requisitos:** cartões obsoletos são arquivados; revisões imutáveis são preservadas, sem criar cartões retroativos para simular versões.

**IA e operação Codex**

- **Manter autorun opt-in por usuário:** executa revisão de título/descrição pela fila `card_ai_runs`; movimentações e alterações operacionais não disparam execução.
- **Exibir feed operacional autorizado:** aba Codex mostra metadados de execuções, cartões, comentários e contexto, sem revelar prompts, respostas completas, corpos documentais ou credenciais.

**Contexto e execução segura**

- **Compilar contexto com orçamento explícito:** seleção, compilação e entrega são etapas separadas; material obrigatório que não cabe bloqueia em vez de cair silenciosamente no legado.
- **Reautorizar buscas dinâmicas:** Context Bridge e recuperação lexical são read-only, limitados ao manifesto, runtime, Grupo, ator e revisão capturados; cache não concede acesso.
- **Usar checkout isolado somente quando homologado:** worktree é opt-in do host, sem fallback ao checkout original, commit ou integração automática.

**Monitoramento**

- **Concentrar telemetria de IA no Workspace:** o painel administrativo consulta eventos/metadados autorizados; a barra de IA não aparece no rodapé ROOT.

### Safdoulas — `safdoulas` (popular o quadro existente)

**Governança e fontes**

- **Preservar originais e versões normativas:** registrar vigência, fonte, matriz, modelos e política de cegamento sem reescrever documentos-fonte.
- **Manter divergências como decisão institucional:** não inferir punições, habilitação ou interpretação de prazos quando as fontes divergem.

**Cadastro e solicitação**

- **Compor o dossiê institucional:** formadora, representante, curso, ofertas, equipe, proposta pedagógica, matriz, práticas e modelo de certificado são declarações e evidências da solicitação.
- **Protocolar e triar cada requisito:** submissão cria protocolo único; triagem confere evidências e encaminha complementação quando necessário.

**Cegamento e habilitação**

- **Separar originais de cópias cegadas:** preservar o original, retirar identificadores configurados e exigir revisão independente por categoria.
- **Habilitar avaliadoras com evidências:** alinhamento integral, termo, validade, disponibilidade e conflitos são verificados antes de distribuir avaliações.

**Avaliação e deliberação**

- **Avaliar critérios sem decisão automática:** oitenta critérios em nove dimensões recebem justificativas, evidências e pareceres individuais; divergência substancial exige terceira avaliação.
- **Consolidar votos com quórum configurado:** registrar fundamentação, recomendações, condições e comunicação; pontuação auxilia análise, mas não concede deferimento/indeferimento.

**Diligências e reuniões**

- **Preservar ciclos de diligência e recurso:** cada resposta mantém seu ciclo; relógios podem ser suspensos e retomados com registro.
- **Registrar reuniões formais:** convocação, participantes, ata e resultado ficam associados ao processo.

**Concessão e acompanhamento**

- **Exigir decisão e documentos para conceder:** minuta, assinatura recebida, escopo, validade, selo e autorização de publicação são registros separados; não simular homologação externa.
- **Acompanhar recomendações e renovação:** ocorrências de uso do selo, suspensão/cancelamento e renovação mantêm vínculo com o processo original.

**Segurança e limites**

- **Restringir acesso e auditar o dossiê:** preservar confidencialidade, retenção e backups; não incluir aulas, matrículas ou notas de estudantes.
- **Não expor IA no Safdoulas:** backend, registry e permissões não registram capacidades de IA; exemplos de processo são fictícios e somente de leitura.

### Suindá — `suinda`

**Instituições e acesso**

- **Isolar gestão por instituição e unidade:** permissões e escopos são verificados no Grupo/unidade correspondente; perfis de acesso do plugin não alteram papéis globais.
- **Proteger dados acadêmicos em repouso:** campos sensíveis exigem chave provisionada e autorização também na leitura/exportação.

**Cursos e aprendizagem**

- **Organizar cursos, turmas e conteúdo:** inscrição, unidades curriculares, atividades e progresso obedecem ao catálogo e às regras acadêmicas versionadas.
- **Manter comunidade e dúvidas no escopo do curso:** tópicos, respostas e interações não ampliam acesso a dados de outra unidade.

**Avaliação e acompanhamento**

- **Separar avaliação docente de progresso do aluno:** filas, justificativas e revisões preservam autoria e histórico; atividade concluída não equivale a certificação.
- **Tratar frequência e pesquisa com critérios explícitos:** avisos, listas de espera e elegibilidade seguem regras documentadas e não geram decisões automáticas.

**Bolsas e finanças**

- **Registrar bolsas, créditos e contrapartidas:** valores, condições e entregas permanecem no escopo da unidade; baixa manual mantém evidência e auditoria.
- **Isolar integrações externas:** Mercado Pago, ERP, CRM, WhatsApp e certificados exigem configuração e validação próprias; fixtures não equivalem a homologação.

**Certificados e relatórios**

- **Versionar certificados e documentos acadêmicos:** revisões curriculares, termos e assinaturas preservam histórico, titular e credencial institucional.
- **Exportar dados sob autorização:** relatórios e dados do titular respeitam escopo, paginação, consentimento e política de retenção.

### Rumo — `rumo`

**Projetos e quadros**

- **Organizar trabalho por Grupo, quadro, listas e cartões:** projetos de gestão ficam na navegação principal; `ai_projects` permanece contexto técnico separado.
- **Aplicar integrações somente após instalação:** Trello e Google são versionados no Forge e expostos no Rumo apenas quando instalados e compatíveis.

**Atividades e comunicação**

- **Oferecer Alexa para operações autorizadas:** criação e atualização de atividades respeitam permissões e eventos do Rumo.
- **Conectar Meta WhatsApp com lista permitida:** remetentes autorizados podem conversar com IA assistiva e controlar atividades/lembretes; templates e janela de atendimento são obrigatórios.

**IA assistiva e segurança**

- **Limitar IA a assistência organizacional:** geração/edição/execução de código fica bloqueada no backend.
- **Usar contexto e cache conforme política:** consultas respeitam o ambiente, ator e permissões; dados recuperados mantêm proveniência e não se tornam instruções.

### Administração da plataforma — Workspace

**Inventário, saúde e telemetria**

- **Consolidar saúde de frontend, API e Forge:** inventário único distingue disponibilidade real e origem do estado.
- **Monitorar RAG somente em produtos habilitados:** leitura autorizada; ambientes sem IA não exibem métricas ou componentes RAG.
- **Separar economia observada de estimativas:** não apresentar projeções como consumo faturado.

**Ambientes, plugins e entrega**

- **Publicar a Loja a partir do catálogo conciliado do Forge:** listar versões e compatibilidade; instalação/remoção só se anuncia após execução física completa.
- **Provisionar ambientes e quadros com vínculo obrigatório:** o Workspace gera scaffolds e cadastra `project_environment_id`; não instala dependências, migra bancos nem inicia serviços.
- **Unificar operações administrativas no Workspace:** telas e APIs autenticadas vivem no runtime Workspace; não deve haver ponte para um runtime Control.
- **Promover Forge para Workspace com gates e evidências:** falhas bloqueiam a promoção e preservam a versão em produção.

**Descoberta externa**

- **Acompanhar rastreios externos sem IA no Workspace:** intervenções são operacionais, usam evidências de fontes públicas e exigem revisão humana antes de criar demandas.

O runtime, produto, banco e quadro de Control foram descontinuados. Os sete cartões anteriores estão no Backlog do quadro Workspace.

## Fontes de negócio

- `AGENTS.md` e `docs/product-experience.md` — contratos arquiteturais, segurança e relação entre ambientes.
- `docs/products/safdoulas/app/docs/products/safdoulas/03-escopo-fechado.md` e `06-quadros-de-curso-e-grupos-de-trabalho.md`.
- `docs/products/suinda/app/SUINDA.md`, `docs/products/suinda/app/docs/products/suinda/ARQUITETURA.md` e `REQUISITOS.md`.
- `docs/products/rumo/README.md` e instruções canônicas de Rumo em `AGENTS.md`.
- `docs/product-experience.md` e `docs/reports/migrations/control-retirement-2026-11-30.md`.
- `docs/products/adope/docs/site-cms.md` e `products/gastro-oceanica/app/docs/features/prontuario.md`.

### Escopo do Workspace e integrações pessoais

Workspace é reservado ao desenvolvimento e à saúde operacional da plataforma. Conectores pessoais de produtividade, incluindo Trello, Gmail, Google Calendar/Drive, Outlook, Dropbox e Teams, pertencem ao Rumo. O backend impede a exposição desses plugins no Workspace, inclusive diante de registros legados de instalação. O perfil Rumo solicita os conectores que já têm implementação; sua exposição efetiva ainda exige instalação explícita por ambiente e configuração de credenciais.

### Loja de plugins no Workspace

A Loja consulta o catálogo do Forge por gateway autenticado e permite criar várias demandas no quadro de cada projeto selecionado. Cada cartão identifica plugin, ação, versão e ambiente; não há escrita do Workspace nos checkouts dos produtos. Ao executar o cartão, Forge deve copiar ou remover arquivos físicos versionados em `products/<id>/app/plugins`, instalar junto dependências base, atualizar configuração e metadados de exportação e passar pelas validações Forge → Core. Uma solicitação em cartão ainda não representa instalação concluída.
