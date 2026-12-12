# Agenda administrativa

## Escopo implementado

- Agendamentos e bloqueios de horário são registros versionados do plugin `gastro-clinic`, isolados por workspace.
- Uma espera pode gerar um agendamento pela transição **Agendado**. O Core cria o registro da agenda e o vínculo com a espera dentro da mesma transação; o formulário exige pessoa e profissional ativos, intervalo positivo e finalidade administrativa. Repetir a mesma chave não duplica o agendamento e falhas revertem os dois registros.
- Agendamentos exigem pessoa atendida e profissional ativos, início/fim em ordem e uma finalidade administrativa curta. Podem referenciar procedimento/serviço e convênio cadastrados, ativos e do mesmo workspace. Esses vínculos são opcionais para preservar registros anteriores e porque a evidência não demonstra obrigatoriedade geral; não acionam cobertura, preço, cobrança ou faturamento. O calendário compartilhado mostra somente horário e estado, sem nome, finalidade ou dados de contato.
- Agendamentos não podem sobrepor outro agendamento ativo do mesmo profissional nem um bloqueio ativo do mesmo profissional. Bloqueios não podem ser criados sobre agendamentos ativos. A regra é por workspace, os intervalos são semiabertos (um termina quando o outro começa sem conflito) e estados `no_show`, `completed` e `cancelled` não ocupam horário.
- A validação consulta cada estado ativo sob lock transacional compartilhado por profissional, antes de gravar agendamento ou bloqueio. Se não conseguir verificar todos os registros (consulta indisponível ou limite de 1.000 por estado atingido), recusa a operação. A mesma regra vale para a conversão da lista de espera; não há reserva enquanto a pessoa permanece esperando.
- Bloqueios avulsos exigem profissional ativo e intervalo positivo. `all_day` é um marcador booleano declarado; não cria ocorrências recorrentes. Descrição é campo protegido e não aparece no calendário.
- Edição cria uma revisão imutável. Cancelamento é uma transição terminal auditável; os eventos cancelados deixam de aparecer na projeção do calendário.
- O menu de situação oferece Agendado, Confirmado, Aguardando atendimento, Não compareceu e Paciente atendido. O estado `completed` conserva a chave persistida anterior e agora usa o rótulo observado “Paciente atendido”. `Não compareceu`, atendimento e cancelamento são estados terminais.
- **Registrar chegada** é uma ação administrativa explícita para agendamentos `scheduled` ou `confirmed`. Ela usa a transição versionada existente para `waiting` (Aguardando atendimento); não registra horário de chegada, não define ordem clínica e não inicia atendimento.
- A página de agendamentos mostra a **fila de chegadas de hoje**, filtrada para a unidade selecionada e paginada. A projeção contém horário/unidade e abre o registro sob a autorização normal; a ordem é pelo horário marcado e não representa prioridade clínica.
- Para um agendamento em `waiting`, um perfil com escrita de atendimento pode iniciar manualmente um registro administrativo vinculado. Isso não conclui o agendamento, não assina nem preenche conteúdo clínico.
- Cancelamento fica fora do menu de situação. A ação própria exige confirmação e registra um dos motivos observados; “Não excluir” não envia uma solicitação nem altera o registro. A chamada usa a revisão esperada e o histórico normal de transições do Orbit.
- O calendário consulta registros somente depois de verificar a autorização do ator para cada recurso. A projeção inclui apenas ID, workspace, estado, início/fim e, para bloqueios, o booleano de dia inteiro.
- A ação **Imprimir agenda** abre a impressão do navegador usando somente a visualização já carregada e autorizada. Não faz nova consulta, exporta arquivo, inclui campos ocultos nem altera registros. Na Gastro, a agenda clínica segue somente leitura e mantém os títulos genéricos fornecidos pela projeção autorizada.

## Limites conhecidos

- Recorrência de consultas e bloqueios não está habilitada: a referência não confirmou persistência nem comportamento consistente das séries.
- A referência aceitou algumas sobreposições, sem documentar uma política geral. Para evitar dupla alocação administrativa, este produto adota a regra local conservadora acima; ela não afirma paridade com a política interna da referência nem avalia capacidade clínica, duração de procedimento ou disponibilidade externa.
- A referência observou seleção de procedimento e convênio no formulário; a implementação liga esses campos aos catálogos existentes e valida status/escopo. Não modela múltiplos procedimentos, quantidades, elegibilidade do convênio nem regras de faturamento.
- A referência confirma os rótulos do menu e os motivos de cancelamento, mas não a matriz completa de transições entre situações. Para este protótipo, a sequência permitida é conservadora: agendado pode ser confirmado, aguardar, encerrar como falta ou atendimento; confirmado pode aguardar ou encerrar; aguardando pode encerrar. Estados terminais não reabrem. Essa escolha administrativa não cria atendimentos, cobranças, notificações ou efeitos clínicos.
- Agenda não cria cobranças, links de pagamento, comunicação com pessoas atendidas nem conteúdo clínico.
- A conversão da lista de espera valida o intervalo no momento do agendamento, dentro da transação. A espera não reserva horários. A verificação não avalia capacidade clínica, cobertura, elegibilidade ou disponibilidade externa.
- A agenda clínica do calendário Orbit é somente leitura. Criar e alterar registros ocorre no catálogo `Agendamentos` ou `Bloqueios de horário`, que usa os contratos de registros, ACL e auditoria do Orbit.
- A impressão cobre apenas o intervalo e a visualização que estão no calendário no momento do clique; paginação, exportação e formatos específicos não foram inferidos. O comportamento da caixa de impressão do navegador ainda precisa de homologação visual em runtime.

## Validação técnica

- Testes direcionados do catálogo, agenda, referências de procedimento/convênio e calendário Gastro: 16/16 aprovados.
- Testes do plugin clínico e calendário: 15/15; teste do registro Core para transições ocultas e ações confirmadas: 2/2.
- Projeção do campo `all_day`: 1/1 em cada um dos seis runtimes.
- A impressão local está presente nos seis calendários; ESLint, TypeScript e builds Web de produção passaram nos seis. A caixa de impressão não foi aberta durante esta validação.
- Builds de API e verificação de compatibilidade de plugins: seis runtimes aprovados.
- Não houve acesso a banco operacional nem validação visual assistida nesta etapa.
