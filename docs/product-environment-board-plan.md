# Quadros de desenvolvimento por ambiente

Inventário de referência para associar os quadros do Workspace ao produto certo e estruturar demandas por componente. O status aqui descreve somente a existência e a população dos quadros; não declara implementação ou homologação das funcionalidades.

## Regra de composição

Cada quadro de desenvolvimento tem `project_environment_id` obrigatório. Grupos continuam sendo o escopo de compartilhamento; `ai_projects` continua sendo contexto técnico de IA. As colunas representam componentes/áreas do produto, e cada cartão registra uma capacidade ou regra verificável. Não se cria um runtime ou quadro próprio para Core: Core é a etapa de validação posterior ao Forge.

## Inventário do Workspace

Snapshot confirmado no banco Workspace após as migrations 226 e 227:

| Ambiente | ID | Quadro existente | Cartões | Ação |
| --- | --- | --- | ---: | --- |
| Forge | `orbit-dev` | Orbit legado, fechado | 6 | Criar quadro atual; preservar o legado vinculado ao Forge |
| Workspace | `orbit` | Quadros de usuário e recursos do produto | — | Criar quadro próprio de desenvolvimento |
| Safdoulas | `safdoulas` | SafDoulas | 0 | Popular o quadro existente |
| Suindá | `suinda` | — | 0 | Criar quadro |
| Gastro Oceânica | `gastro-oceanica` | Gastro Oceânica · Requisitos de desenvolvimento | 268 | Preservar; não criar duplicata |
| Rumo | `rumo` | — | 0 | Criar quadro |
| Orbita Control | `control` | — | 0 | Criar quadro |
| Adopê | `adope` | Adopê | 14 | Preservar e manter vinculado; já está populado |

Inbox e Coleções são quadros internos do produto e permanecem vinculados ao Workspace. Quadros genéricos de usuário continuam no ambiente Workspace. Não há linhas com `project_environment_id` nulo após a migration; portanto, não existe quadro órfão a excluir neste snapshot. Quadros do usuário só devem ser removidos se perderem o vínculo e não puderem ser associados com segurança.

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

- **Publicar integrações no catálogo da Loja:** implementações são versionadas e compatibilizadas no Forge; Control só anuncia instalar/remover quando o fluxo de pacote e operação real existir.
- **Limitar descoberta externa:** spider usa allowlist de hosts, bloqueia rede privada, revalida redirecionamentos e limita páginas, profundidade, bytes e frequência; revisão humana antecede a criação de demandas.

### Workspace — `orbit`

**Grupos, projetos e quadros**

- **Exigir projeto de ambiente no quadro:** toda criação recebe `project_environment_id`; Control valida o ambiente e envia ID/nome por API. Cópias herdam o vínculo e o banco rejeita nulos.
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

- **Concentrar telemetria de IA no Control:** Workspace fornece eventos/metadados autorizados; a barra de IA não aparece no rodapé ROOT do Workspace.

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

### Orbita Control — `control`

**Inventário e saúde**

- **Consolidar ambientes num inventário único:** frontend, API, telemetria e estado de processo mostram fontes e atualização operacional sem espalhar os mesmos dados em telas diferentes.
- **Respeitar a disponibilidade real do produto:** estado não é inferido pelo catálogo; indisponível, desligado e sem capability são estados distintos.

**RAG e economia de IA**

- **Monitorar RAG em leitura apenas:** exibir estado, latência e métricas permitidas dos produtos com IA; ambientes sem IA não recebem componentes RAG.
- **Medir economia de tokens como estimativa:** separar valores observados de projeções; Control não executa IA e não altera configurações de produto.

**Loja e provisionamento**

- **Usar Forge como fonte da Loja:** listar plugins versionados e compatibilizados; instalação/remoção só aparece quando pacote, arquivos, configuração e recursos têm operação real.
- **Criar produtos sem inicializá-los:** scaffold usa Workspace como base e permanece parado; Control não instala dependências, migra bancos ou inicia processos nessa etapa.
- **Criar quadros pelo endpoint autenticado do Workspace:** ambiente escolhido vira `project_environment_id`; grupo e ambiente são validados e a criação exige as permissões necessárias.

**Pipeline e descoberta**

- **Promover Forge para Workspace com gates:** mostrar versão atual, passos, logs e falhas; qualquer falha bloqueia a promoção e preserva a versão ativa.
- **Acompanhar spider sem executar IA no Control:** intervenções são operacionais; fontes públicas, evidência e revisão humana continuam no Forge/Workspace.

## Fontes de negócio

- `AGENTS.md` e `docs/product-experience.md` — contratos arquiteturais, segurança e relação entre ambientes.
- `docs/products/safdoulas/app/docs/products/safdoulas/03-escopo-fechado.md` e `06-quadros-de-curso-e-grupos-de-trabalho.md`.
- `docs/products/suinda/app/SUINDA.md`, `docs/products/suinda/app/docs/products/suinda/ARQUITETURA.md` e `REQUISITOS.md`.
- `docs/products/rumo/README.md` e instruções canônicas de Rumo em `AGENTS.md`.
- `products/control/app/README.md` e `docs/product-experience.md`.
- `docs/products/adope/docs/site-cms.md` e `products/gastro-oceanica/app/docs/features/prontuario.md`.
