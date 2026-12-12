# Análise de lacunas — Gastro Oceânica

**Data da análise original:** 10/12/2026  
**Atualização de implementação:** 10/12/2026  
**Escopo:** a análise original foi uma leitura estática do código, documentação de produto e fontes oficiais públicas. Esta atualização documenta as capacidades implementadas depois da análise e seus limites; não altera banco, configurações operacionais ou serviços.

## Síntese executiva

A Gastro Oceânica já tem uma base útil de **cadastro e operação administrativa**: pessoas atendidas, profissionais, equipes, agenda, bloqueios, lista de espera, serviços, vínculos de convênio, estoque básico, livro financeiro auxiliar e alguns relatórios. Os registros são versionados e há controles de permissão por unidade. Isso dá sustentação a uma demonstração de interface e a parte do fluxo de recepção.

O principal descompasso é que o produto **ainda não fecha o ciclo assistencial de uma clínica**. O atendimento agora aceita uma nota livre opcional, mas não oferece seções clínicas estruturadas, avaliação, conduta, prescrição, resultado de exame nem assinatura. Os modelos continuam em rascunho e não são submetidos ao atendimento. Portanto, o produto segue como sistema administrativo com registro textual limitado, não como prontuário completo pronto para atendimento real.

Após a análise, foram acrescentados: nota livre opcional no atendimento; início manual do atendimento a partir de um agendamento aguardando; fila diária de chegadas; alerta indicativo de duplicidade por CPF exato; e exportação CSV dos relatórios existentes. Esses avanços melhoram a operação administrativa, mas não completam o prontuário clínico. A conclusão permanece sobre **escopo funcional visível no repositório**, não é uma declaração de conformidade ou desconformidade legal. O uso com pacientes reais exige validações institucionais, clínicas, operacionais, de segurança e regulatórias que não podem ser inferidas do código.

## Como interpretar os achados

- **Implementado com limites:** há um fluxo executável, mas não cobre o ciclo completo.
- **Ausência explícita:** a documentação do produto registra que a função não existe ou não está habilitada; não é um defeito acidental demonstrado.
- **Lacuna a confirmar:** a ausência foi observada no código/documentação disponível, mas precisa ser comparada com o escopo real da unidade.
- **Não verificado:** leitura estática não demonstra o comportamento em runtime, a configuração local, a aceitação dos usuários ou a conformidade.

As prioridades abaixo são de produto e segurança operacional, não uma classificação jurídica ou clínica.

## Funcionalidades implementadas desde a análise

| Área | Implementado | Limite atual |
| --- | --- | --- |
| Atendimento | Nota livre opcional, protegida em repouso, versionada e com permissões próprias de leitura/escrita. Atendimento pode ser iniciado explicitamente a partir de agendamento em espera ou vinculado manualmente a um agendamento compatível. | Não define seções clínicas, protocolo, diagnóstico, prescrição, documento ou assinatura; a nota não substitui um prontuário completo. |
| Agenda e recepção | Ação **Registrar chegada**, fila diária paginada na unidade selecionada e abertura do agendamento. A fila mostra horário/unidade e ordena pelo horário marcado. | Não grava hora de chegada, não define prioridade clínica, atraso, sala, capacidade ou comunicação. |
| Identidade | Alerta quando CPF válido coincide exatamente com cadastro que o ator pode consultar na unidade escolhida. | É indicativo, não bloqueia nem mescla; a busca tem limite de 100 resultados e não resolve homônimos, responsáveis ou cadastros entre unidades. |
| Relatórios | Baixar CSV dos resultados já autorizados, com as colunas exibidas e neutralização de conteúdo interpretável como fórmula. | Usa o conjunto retornado pelos relatórios existentes; não cria exportação do prontuário nem novos critérios clínicos, como CID ou retorno. |

As capacidades e respectivas ressalvas também aparecem nas seções por fluxo e no registro de implementação ao fim deste documento.

## Achados prioritários

| Prioridade | Lacuna | Evidência no produto | Consequência prática |
| --- | --- | --- | --- |
| **P0 — antes de atendimento real** | O atendimento ainda não fecha um ciclo clínico-documental completo. | `encounter` agora aceita nota livre opcional, protegida e versionada; permanecem ausentes campos clínicos estruturados, diagnóstico, prescrição, documentos e assinatura. | O profissional pode registrar texto livre, mas o sistema não garante completude, semântica, autoria documental ou assinatura clínica exigidas pelo fluxo da unidade. |
| **P0 — antes de dados reais** | Retenção, cópia do prontuário, correção e contingência precisam de validação operacional. | O CSV dos relatórios administrativos existe, mas não exporta o prontuário. PDF/impressão/compartilhamento clínico e backup/restauração não foram verificados nesta revisão. | A instituição precisa saber recuperar, corrigir por adendo e fornecer o registro clínico sem apagar o histórico, inclusive após falha operacional. |
| **P0 — antes de dados reais** | A política de acesso clínico ainda depende de decisão institucional; associação de profissionais não concede acesso. | `assigned_professional_ids` é informativo; permissões clínicas são explícitas e não são concedidas automaticamente. | Um profissional pode aparecer associado à pessoa sem ter acesso ao prontuário; substituição, equipe assistencial e acesso de recepção precisam de regras claras. |
| **P1 — continuidade do cuidado** | Paciente, agendamento e atendimento ainda não formam um fluxo longitudinal completo. | Um registro administrativo pode ser iniciado explicitamente a partir de agendamento em espera e é vinculado a pessoa/profissional; a criação não preenche conteúdo clínico, e a data de criação pode não corresponder à data da consulta. | O vínculo reduz registros soltos, mas o histórico assistencial segue incompleto até aprovação e implementação do conteúdo clínico. |
| **P1 — identidade e privacidade** | Ainda não há política completa de identidade ou reconciliação. | O cadastro mostra alerta de CPF válido exatamente igual entre registros autorizados, sem bloquear/mesclar; CPF, RG e e-mail não têm unicidade, e a consulta de alerta tem limite. | A mesma pessoa ainda pode ter prontuários separados; homônimos, responsáveis e compartilhamento entre unidades não são reconciliados. |
| **P1 — planos de saúde** | Cobertura é cadastro, não verificação de elegibilidade ou faturamento. | Operadora, plano e vínculo existem, mas não consultam elegibilidade, autorização, procedimento coberto ou glosa; TISS não está implementado. | A recepção pode ver um vínculo e interpretá-lo incorretamente como cobertura vigente ou autorização de uma consulta/procedimento. |
| **P1 — documentação clínica** | Prescrições, solicitações de exames, laudos, atestados e relatórios não têm fluxo de emissão completo. | A aba de prescrições não tem formulário confirmado; modelos clínicos são rascunhos com prévia local, sem submissão ligada ao atendimento. | A clínica não consegue completar no sistema tarefas que normalmente acompanham a consulta; documentos não herdam identidade, data/hora, assinatura e vínculo ao prontuário. |
| **P1 — operação da agenda** | Faltam recursos de operação diária além de horários. | Há ação de chegada, fila diária paginada por horário agendado e início manual de atendimento vinculado; ainda não há hora de chegada persistida, prioridade, atraso, recorrência, sala/recurso, lembrete entregue ou conversão automática. | A equipe ainda precisa controlar prioridade, atraso, sala, preparo e limites de capacidade. |
| **P2 — ciclo administrativo** | Comunicação, financeiro e estoque não se conectam ao cuidado. | Comunicação fica em rascunhos e prévias; financeiro é livro auxiliar; estoque registra produtos/lotes/movimentos administrativos. | Não há prova de envio de lembrete, conta por consulta/procedimento, faturamento de convênio, consumo clínico ou reposição por fornecedor. |
| **P2 — gestão e interoperabilidade** | Relatórios, integração e governança operacional são parciais ou não verificadas. | Relatórios existentes têm CSV local limitado às colunas visíveis; RNDS, TISS, CNES e rotina institucional de segurança não foram verificados como fluxos integrados. | A unidade pode ter trabalho paralelo, retrabalho e relatórios com critérios que não coincidem com suas definições oficiais. |

## Análise por fluxo

### 1. Pessoa atendida e identidade

O cadastro tem muitos campos pessoais e complementares, inclusive CPF/RG, endereço, religião, etnia, escolaridade, profissão, pessoa relacionada e observações. A existência desses campos não significa que devam ser obrigatórios para cada consulta. Recomenda-se revisar campo a campo com a instituição: finalidade, necessidade, perfil autorizado, retenção e eventual exigência de coleta. A LGPD classifica dados de saúde como sensíveis e exige observar finalidade, necessidade, prevenção e segurança; um formulário amplo aumenta o volume de dado exposto sem provar utilidade clínica para cada campo. [LGPD, arts. 5º, 6º, 11 e 46](https://www.gov.br/mj/pt-br/assuntos/sua-protecao/sedigi/Lei13709.pdf#page=1)

O formulário alerta quando há CPF válido exatamente igual em cadastros autorizados da unidade selecionada; a busca não bloqueia nem mescla e pode ser truncada após 100 resultados. Ainda falta definir como lidar com homônimos, CPF ausente/inválido, cadastro por responsável, menores, atualização de nome/contato e reconciliação auditada. Para múltiplas unidades, precisa-se decidir se identidade e histórico são locais ou se existe cadastro mestre e compartilhamento autorizado.

O cadastro separa antecedentes clínicos, cirúrgicos, familiares e hábitos, com permissões e criptografia. Porém, alergias e medicamentos em uso ainda não são dados estruturados do fluxo clínico: a documentação registra que a fonte tinha seletores, mas que este produto não possui catálogo validado para implementá-los. Não convém improvisar opções clínicas; a lacuna deve ser validada com responsável técnico e processo da unidade.

### 2. Prontuário e atendimento

O prontuário é corretamente o centro da navegação. O registro `encounter` permite uma nota livre opcional, protegida e versionada, e pode ser finalizado sem assinatura. Ainda não há campos estruturados de queixa, história, exame, avaliação, diagnóstico, plano ou resultados; a nota livre não valida esses conteúdos nem equivale a um documento clínico completo.

A Resolução CFM nº 1.638/2002 define o prontuário como conjunto de informações sobre saúde e assistência, ligado à comunicação e continuidade do cuidado. Ela enumera identificação, anamnese, exame físico, exames solicitados e resultados, hipóteses/diagnóstico e tratamento, além de data/hora e identificação do profissional. Isso não obriga uma tela idêntica nem um template único, mas ajuda a revelar a distância entre o modelo atual de `encounter` e um prontuário assistencial. [Resolução CFM nº 1.638/2002, arts. 1º e 5º](https://sistemas.cfm.org.br/normas/arquivos/resolucoes/BR/2002/1638_2002.pdf#page=2)

A mesma resolução prevê Comissão de Revisão de Prontuários em estabelecimentos/instituições onde se presta assistência médica. A aplicação à estrutura específica da unidade e a forma de registro dessa governança precisam ser confirmadas com a direção técnica. [Resolução CFM nº 1.638/2002, arts. 3º–5º](https://sistemas.cfm.org.br/normas/arquivos/resolucoes/BR/2002/1638_2002.pdf#page=2)

**Decisões de produto necessárias:** quais tipos de atendimento existem; quais seções são configuráveis por especialidade; quais dados são estruturados ou texto; como registrar atendimento parcial, ausência, correção e adendo; qual ator assina; quais versões ficam imutáveis; como associar anexos, exames e documentos; e como garantir que uma consulta marcada e um atendimento realizado tenham um vínculo inequívoco.

Os modelos de formulário estão em estado de rascunho com prévia local. Ainda não geram uma resposta clínica versionada nem são anexados automaticamente ao atendimento. Assim, há administração de modelos sem o ciclo que lhes daria utilidade clínica.

### 3. Assinatura e documentos emitidos

Não foi encontrado ciclo funcional de assinatura clínica nem emissão completa de prescrições, solicitações de exames, laudos, relatórios e atestados. A Resolução CFM nº 2.381/2024 estabelece conteúdo mínimo de documentos médicos — identificação do médico e CRM/UF, RQE quando houver, identificação da pessoa, data, assinatura apropriada e dados/endereço profissional. A análise não avaliou se certificados, provedor ou requisitos técnicos de assinatura do produto atendem a qualquer padrão. [Resolução CFM nº 2.381/2024, arts. 1º–3º](https://sistemas.cfm.org.br/normas/arquivos/resolucoes/BR/2024/2381_2024.pdf#page=2)

Antes de implementar, a instituição precisa decidir quais documentos fazem parte do escopo, quem pode emiti-los, se o paciente pode pedir cópia, como são corrigidos, como se prova autoria/data/hora e como cada documento entra na linha do tempo do prontuário. Documentos não devem ser gerados apenas porque existe um botão ou um modelo visual.

### 4. Agenda, chegada e fila

A agenda já protege contra sobreposição por profissional e bloqueios avulsos; a lista de espera pode ser convertida em agendamento. A ação **Registrar chegada** move o agendamento para `Aguardando atendimento`; a fila diária agora lista essas chegadas por horário marcado e permite abrir o agendamento. Ela não define prioridade clínica nem registra hora de chegada. Permanecem em aberto atraso, sala/consultório, remarcação operacional, recorrência e confirmação de envio. A espera não reserva horário e a agenda não gera comunicação.

Sala, equipamento, procedimento de maior duração ou capacidade simultânea podem ser irrelevantes para uma consulta simples, mas precisam ser confirmados para uma clínica que realize exames/procedimentos. O produto não modela recursos físicos ou capacidade. A disponibilidade por profissional não garante disponibilidade de sala, equipamento, equipe auxiliar ou preparo.

O fluxo administrativo agora permite **agendamento → chegada → início manual de atendimento vinculado**. Conclusão clínica e próximo passo continuam fora do ciclo porque o atendimento não tem conteúdo clínico nem fluxo de assinatura.

### 5. Profissionais e equipe

Há cadastro de profissionais, especialidades, CBO, equipe e disponibilidade. O campo de profissionais associados à pessoa é informativo e não concede acesso; o controle clínico continua dependendo de permissões específicas. Precisa-se definir uma matriz real para médico assistente, profissional substituto, equipe clínica, recepção, faturamento, auditoria e responsável técnico; incluir concessão temporária/urgente se a instituição precisar, com justificativa e auditoria.

Revisar se cadastro contém e valida dados profissionais exigidos pelo fluxo institucional, como conselho/UF, número de registro, qualificação de especialista quando aplicável e vigência. A emissão de documento médico tem requisitos de identificação profissional; a presença de campos em uma tela não prova validação nem atualização cadastral.

### 6. Convênios, faturamento e ciclo de receita

O cadastro de operadora, plano e vínculo à pessoa existe, mas não representa elegibilidade, carência, autorização nem cobertura de procedimento. A documentação confirma essa limitação. A tela financeira registra recebíveis, pagamentos, estornos, contas e transferências como livro auxiliar, sem relação com consulta, item assistencial ou guia.

Se a clínica atende saúde suplementar e troca eletronicamente informações de atendimento com operadoras, o Padrão TISS é obrigatório para os agentes abrangidos; na consulta desta análise, a ANS indicava a edição **novembro/2026**. A TISS inclui componentes organizacional, conteúdo/estrutura, terminologia TUSS, segurança/privacidade e comunicação. A área TISS da Gastro documenta que não há geração, processamento ou transmissão de guias. [ANS — padrão TISS vigente](https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss/)

Escopo a confirmar: apenas consultas particulares, ou também convênios; autorização prévia; guias de consulta/SP-SADT; faturamento; demonstrativo de pagamento; glosa e recurso; conciliação bancária; repasse por profissional; regras contratuais por operadora. A ANS prevê que prazos, auditoria e contestação de glosas sejam definidos no contrato entre prestador e operadora. [ANS — faturamento, pagamento e glosas](https://www.gov.br/ans/pt-br/assuntos/prestadores/fator-de-qualidade-1/obrigatoriedade-do-contrato-escrito-1/faturamento-e-pagamento-dos-servicos-prestados)

### 7. Estoque

O estoque atual é um catálogo simples com lote, validade, entradas, saídas e mínimo. Não equivale a estoque clínico integrado: não há vínculo demonstrado a prescrição, atendimento ou procedimento, nem fluxo de compra/fornecedor, recebimento, devolução, inventário físico, perdas, alertas operacionais de vencimento ou aprovação de consumo. A própria especificação ressalta que o estoque é administrativo e não calcula dose ou consumo clínico.

Se a unidade usar apenas materiais administrativos, essa simplicidade pode ser suficiente. Se houver medicamentos, materiais de procedimento ou insumos sujeitos a controles específicos, é necessário definir categorias, rastreabilidade, lote/validade, permissões e regras institucionais antes de usar o módulo. O relatório não presume obrigação sanitária específica sem conhecer os itens e a licença da unidade.

### 8. Comunicação com pessoas atendidas

Há modelos e configurações de SMS/e-mail em rascunho e prévia local, sem provedor, envio, estado de entrega ou log de tentativa. O consentimento de lembrete começa desativado, mas é apenas um dado cadastral, não uma integração funcional.

Se forem ativados lembretes, confirmar finalidade, base e forma de autorização, canais, revogação, conteúdo mínimo, horário, falha/reenvio e registro de entrega. Mensagens de saúde podem revelar vínculo com a clínica; notificação de consulta não deve expor sintomas, diagnóstico ou procedimento em tela bloqueada/caixa postal.

### 9. Relatórios e indicadores

Os relatórios existentes são parciais; alguns usam definições locais como datas UTC e estado `completed`, e não são snapshots transacionais. CSV local dos resultados autorizados está disponível, limitado às colunas exibidas e com proteção contra fórmulas. Relatórios de retorno e CID continuam bloqueados por falta de regra validada; impressão não está implementada. A gestão precisa definir o que cada indicador mede antes de usá-lo para decisão.

Definir, por relatório: pergunta de negócio, população elegível, período e fuso, estado considerado, regra de inclusão/exclusão, proveniência, nível de detalhe, permissão, paginação, exportação e auditabilidade. Não criar relatório por CID ou “retorno” a partir somente do nome do menu.

### 10. Documentos, retenção e resposta a incidentes

O armazenamento de documentos tem versões, hash, verificações e vínculos administrativos, mas a documentação diz que o arquivo não vira automaticamente exame, laudo ou documento assistencial. Isso evita atribuir sentido clínico não confirmado, mas deixa faltando uma classificação/ligação clínica caso a unidade queira anexar resultados ao atendimento.

A Lei nº 13.787/2018 prevê integridade, autenticidade e confidencialidade na digitalização e diz que prontuários podem ser eliminados após prazo mínimo de 20 anos contado do último registro, ressalvadas hipóteses de prazo diferenciado. O sistema deve ser avaliado quanto a retenção configurável, bloqueio legal, exportação, restauração e eliminação autorizada — não basta ter histórico imutável de versões. [Lei nº 13.787/2018, arts. 2º, 4º e 6º](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13787.htm)

A Resolução CFM nº 1.821/2007, modificada pela Resolução nº 2.218/2018, trata dos requisitos para sistemas informatizados de guarda/manuseio e da eliminação do papel, incluindo referência ao nível de garantia de segurança 2. Como os requisitos técnicos e sua interpretação podem evoluir, a unidade deve validar o enquadramento atual do S-RES com responsável técnico e assessoria competente; esta análise não declara o sistema conforme ou não conforme. [Resolução CFM nº 1.821/2007](https://sistemas.cfm.org.br/normas/visualizar/resolucoes/BR/2007/1821)

Na leitura estática, não foi possível comprovar uma rotina operacional de backup e restauração, resposta a incidente, comunicação ao titular/autoridade, revisão periódica de acesso ou exercício de direito de cópia/correção. A LGPD requer medidas de segurança e comunicação de incidentes relevantes, mas a revisão não avaliou a infraestrutura nem os procedimentos da organização. [LGPD, arts. 18, 46–48](https://www.gov.br/mj/pt-br/assuntos/sua-protecao/sedigi/Lei13709.pdf#page=1)

### 11. Cadastro do estabelecimento e interoperabilidade

Confirmar cadastro e responsabilidade da unidade, inclusive CNES se ela se enquadrar como estabelecimento de saúde. O Ministério da Saúde informa que o CNES é obrigatório para estabelecimentos abrangidos e atribui a manutenção cadastral ao estabelecimento e ao gestor territorial. A Gastro deve decidir se a unidade mantém esse identificador e se precisa conciliá-lo com profissionais/serviços. [Ministério da Saúde — FAQ CNES](https://webatendimento.saude.gov.br/faq/cnes)

A RNDS oferece integração usando serviços REST e FHIR R4 para continuidade do cuidado; a fonte consultada não permite concluir que esta clínica específica esteja obrigada a integrar. É uma capacidade candidata a confirmar com a gestão, CNES, escopo de atendimento e contratos. [Guia de Integração RNDS](https://fhir.saude.gov.br/pt-BR/integracao.html)

### 12. Segurança do paciente e qualidade

Não há no produto um fluxo de registro e revisão de incidentes, quase-erros, reclamações clínicas, análise de causa e ações corretivas. A aplicabilidade e organização dependem do tipo de serviço: a RDC Anvisa nº 36/2013 abrange serviços de saúde públicos e privados, com exclusões expressas para consultórios individualizados, laboratórios, serviços móveis e atenção domiciliar. A instituição deve confirmar sua classificação e os controles aplicáveis; não se deve inferir obrigação de NSP sem conhecer o estabelecimento. [RDC Anvisa nº 36/2013, arts. 1º–2º](https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2013/rdc0036_25_07_2013.pdf)

## Itens que podem confundir ou não pertencer ao fluxo clínico

1. **Vínculo de profissional versus autorização:** a tela pode sugerir que um profissional está associado à pessoa, mas esse dado não concede acesso. O usuário precisa entender que o acesso é administrado separadamente.
2. **Financeiro com aparência de faturamento:** o livro auxiliar não está vinculado a consultas nem a guias. Deve ficar claramente rotulado como administrativo até existir ciclo de receita.
3. **Estoque com aparência clínica:** produtos e movimentações não significam prescrição, consumo por atendimento ou controle sanitário.
4. **Modelos clínicos com aparência de formulário ativo:** rascunho e prévia não significam aplicação, resposta assinada ou conteúdo incorporado ao prontuário.
5. **Módulos genéricos de gestão Orbit:** quadros, cartões, comentários, anotações, vault e configurações técnicas podem ser úteis à operação, mas não devem competir com prontuário, agenda e cadastros na navegação da equipe clínica. Texto livre em cartões não deve virar cópia de informação clínica.
6. **Cadastro excessivo por padrão:** religião, etnia, escolaridade e outros dados complementares precisam de justificativa e controle de acesso; não devem ser confundidos com requisitos necessários para marcar uma consulta.
7. **Relatórios sem critério institucional:** um nome como “retorno” ou “pacientes por CID” não define sozinho elegibilidade nem fórmula. Indicadores inferidos podem produzir decisões administrativas erradas.

## O que já é uma boa base

- Registros versionados com estados e histórico; atendimentos finalizados ficam imutáveis no fluxo atual.
- Agenda valida conflitos por profissional e por bloqueios dentro da unidade; vínculos de registros são revalidados no backend.
- Dados sensíveis do cadastro e antecedentes têm proteção por campo; sem chave, o fluxo falha fechado.
- Consentimento de lembrete inicia desligado; modelos de comunicação são apenas prévias e não enviam mensagens.
- Dados sintéticos de demonstração e ROOT em simulação são isolados/somente leitura conforme a documentação.
- A equipe evita inferir regras clínicas, cobertura, CID, prescrição ou TISS que não foram aprovadas.

Esses controles são boas decisões de arquitetura e segurança; não equivalem a uma validação de ambiente, perfis reais ou conformidade integral.

## Plano de descoberta recomendado

Antes de expandir o código, registrar decisões com responsável técnico, recepção, profissionais, faturamento e proteção de dados:

1. **Escopo da unidade:** consultório individual ou serviço com equipe; consulta apenas ou endoscopia/procedimentos; particular, convênio, SUS ou combinação; uma ou várias unidades.
2. **Ciclo clínico mínimo:** dados obrigatórios por atendimento, modelos, anexos/resultados, assinaturas, correções/adendos, documentos emitidos e quem pode consultar cada parte.
3. **Identidade e compartilhamento:** reconciliação de duplicatas, responsáveis/menores, acesso entre profissionais/equipes/unidades e correção auditada. Já há alerta indicativo por CPF válido igual, sem bloqueio ou mesclagem.
4. **Agenda do dia:** prioridade, salas/recursos, recorrência, atrasos, cancelamento, no-show e lembretes. Check-in, fila paginada e início manual de atendimento vinculado já estão implementados com os limites descritos acima.
5. **Receita de convênios:** operadoras efetivamente atendidas, versão TISS/TUSS aplicável, elegibilidade/autorização, guias, prazos contratuais, glosa e recurso.
6. **Dados e governança:** base/finalidade de cada campo, retenção, direitos do titular, papéis, auditoria, backup/restauração, continuidade e incidente.
7. **Integrações:** CNES, RNDS, laboratórios, assinatura eletrônica e comunicação — cada uma vinculada a caso de uso, credencial, permissão e teste isolado.

### Critérios de saída antes de operação com pacientes reais

- Já é possível registrar chegada e iniciar um atendimento administrativo vinculado; este critério ainda não está atendido, pois faltam conteúdo clínico estruturado, regras documentais/assinatura e linha do tempo clínica completa.
- A clínica aprovou os campos e modelos clínicos; os documentos emitidos têm regras de identidade, assinatura, correção, cópia e guarda definidas.
- Perfis e escopos foram ensaiados com contas de recepção, profissional, gestor e faturamento; associação não concede acesso implicitamente.
- Existe alerta limitado para CPF válido exatamente igual; responsável legal, correção auditada, mesclagem e compartilhamento entre unidades ainda precisam de fluxo aprovado.
- O mapa de retenção e o processo de backup/restauração foram demonstrados num ambiente de ensaio.
- Elegibilidade e faturamento estão claramente fora do escopo ou aprovados com TISS/TUSS e regras da operadora.
- Campos complementares passaram por revisão de necessidade, acesso e prazo de retenção.

## Limites desta análise

Foi feita leitura estática de código e documentação e pesquisa em fontes públicas oficiais em 10/12/2026. Não houve execução da aplicação, navegação de telas, consulta a banco, entrevista com usuários, teste de integração, revisão de infraestrutura, análise jurídica, validação clínica, CNES da unidade ou contato com operadoras. “Não encontrado” significa não identificado no material revisado — não prova inexistência em serviço externo ou configuração ainda não examinada.

## Implementações seguras concluídas após a análise original

- Agendamentos podem receber a ação **Registrar chegada**, que usa o estado versionado existente `waiting` e a permissão atual de escrita de agendamento. Não grava hora de chegada nem determina prioridade clínica.
- A fila de chegada do dia é paginada, mostra horários e unidade, e abre o agendamento sob as autorizações existentes; a ordenação é pelo horário marcado e não representa prioridade clínica.
- A partir do agendamento em espera, um perfil autorizado pode iniciar explicitamente um registro de atendimento vinculado; a validação exige mesma pessoa, profissional e unidade. O atendimento admite nota livre opcional protegida e versionada, sem protocolo, conteúdo automático, diagnóstico ou assinatura.
- Os relatórios podem ser baixados em CSV local com as linhas autorizadas já carregadas, somente colunas visíveis e neutralização de fórmulas; nenhuma consulta adicional é feita para exportar.
- O cadastro alerta para CPF válido exatamente igual entre registros que o ator pode consultar na unidade selecionada. A busca é só indicativa, possui limite explícito e não mescla nem bloqueia.

### Validação técnica da rodada de implementação (10/12/2026)

- ESLint da API Gastro e da Web Gastro: aprovado após correção do alerta de efeito React na fila.
- TypeScript da API e da Web Gastro: aprovado.
- Testes unitários direcionados de `gastro-clinic.plugin.spec.ts` e `gastro-clinic-sidebar.spec.ts`: 35/35 aprovados.
- `git diff --check` nos arquivos desta rodada: aprovado.
- A verificação global `scripts/verify-plugin-compatibility.mjs` permanece bloqueada por divergência compartilhada já presente no checkout: versão de `@orbit/ui-source` sem bump, projeções locais independentes em Gastro/Forge/Workspace/Rumo e locks compartilhados desatualizados. Não foi sobrescrita nenhuma dessas alterações preexistentes durante esta entrega.

## Bloqueios que dependem de decisão da clínica

- Seções clínicas estruturadas, definição de tipos de atendimento, critérios de completude, correção/adendo, autoria documental, assinatura, documentos emitidos e política de retenção/cópia. A nota livre atual não substitui esses fluxos.
- Matriz de acesso para profissionais, equipe, substitutos, recepção, faturamento e auditoria; compartilhamento de cadastro entre unidades e reconciliação/mesclagem de duplicatas.
- Escopo dos convênios, operadoras contratadas, ambiente/homologação e credenciais TISS, regras de autorização, faturamento e glosas; elegibilidade não será inferida do vínculo cadastral.
- Uso clínico do estoque, serviços/procedimentos realizados, salas/equipamentos/capacidade, prioridades, atrasos e preparo; lembretes reais, canal/provedor e consentimento.
- Dados cadastrais obrigatórios, campos pessoais necessários, CNES/RNDS e integração externa; classificação do estabelecimento e governança de segurança/qualidade.

Até essas decisões serem documentadas, os itens acima permanecem como lacunas explícitas; esta rodada não os converte em regras clínicas, financeiras ou regulatórias.

## Evidências locais principais

- [Prontuário e limites](docs/products/gastro-oceanica/app/docs/features/prontuario.md)
- [Ciclo de atendimento](docs/products/gastro-oceanica/app/docs/features/encounter-lifecycle.md)
- [Agenda](docs/products/gastro-oceanica/app/docs/features/agenda-management.md)
- [Cadastro de pessoas](docs/products/gastro-oceanica/app/docs/features/patient-registration.md)
- [Antecedentes clínicos](docs/products/gastro-oceanica/app/docs/features/patient-clinical-background.md)
- [Modelos clínicos](docs/products/gastro-oceanica/app/docs/features/clinical-form-templates.md)
- [Convênios e cobertura](docs/products/gastro-oceanica/app/docs/features/patient-coverage.md)
- [TISS](docs/products/gastro-oceanica/app/docs/features/tiss.md)
- [Financeiro administrativo](docs/products/gastro-oceanica/app/docs/features/administrative-finance.md)
- [Estoque](docs/products/gastro-oceanica/app/docs/features/inventory.md)
- [Relatórios](docs/products/gastro-oceanica/app/docs/features/administrative-reports.md)
- `products/gastro-oceanica/app/apps/api/src/gastro-clinic.plugin.ts` — schemas e validações de pessoa, agenda e atendimento.
- `products/gastro-oceanica/app/apps/api/src/plugins/gastro-clinic-sidebar.ts` e `products/gastro-oceanica/app/apps/web/plugins/gastro-clinic/GastroArrivalQueue.tsx` — projeção autorizada e interface da fila diária.
- `products/gastro-oceanica/app/apps/web/app/gastro-reports/page.tsx` — exportação CSV dos relatórios existentes.
- `products/gastro-oceanica/app/apps/web/plugins/records/GastroPatientChart.tsx` — abas do prontuário, histórico e ação de iniciar atendimento.

