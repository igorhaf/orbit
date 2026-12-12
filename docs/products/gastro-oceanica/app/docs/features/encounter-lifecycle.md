# Ciclo administrativo de atendimento

O plugin `gastro-clinic` oferece um registro de atendimento ligado a uma pessoa atendida e a um profissional ativos do mesmo espaço. A partir de um agendamento em `Aguardando atendimento`, um perfil com permissão de escrita de atendimento pode iniciar o registro administrativo vinculado à mesma pessoa, profissional e agendamento. Também pode apontar opcionalmente para um agendamento compatível ao criar o atendimento manualmente. A criação requer ação explícita, não ocorre automaticamente e não registra conteúdo clínico. O registro começa em `Em andamento` e pode ser finalizado uma única vez; a versão final fica imutável no histórico de registros Orbit.

O atendimento oferece um campo opcional de texto livre para o profissional registrar uma nota/evolução em rascunho. O produto não impõe seções, protocolo, diagnóstico, exame, conduta, prescrição ou recomendação automática e não avalia o conteúdo. O campo é protegido em repouso e tem permissões próprias de leitura e escrita (`plugin.gastro-clinic.encounter_content.read` / `plugin.gastro-clinic.encounter_content.write`); seu conteúdo permanece versionado pelo Orbit junto ao atendimento. O estado final continua explicitamente “Finalizado sem assinatura”.

O acesso ao ciclo usa `plugin.gastro-clinic.encounter.write` e os contratos existentes de records versionados, escopo do workspace, auditoria e validação de referências. A nota requer também a permissão de conteúdo acima. Um registro sem pessoa ou profissional ativo, do mesmo espaço e produto, é recusado.

O detalhe do atendimento mostra um temporizador administrativo derivado das versões persistidas: começa no timestamp da revisão `Em andamento` e congela no timestamp de `Finalizado sem assinatura`. A apresentação não persiste duração adicional e não representa duração clínica, produtividade ou valor faturável. Se os timestamps estiverem ausentes ou inconsistentes, o temporizador informa indisponibilidade.

Não há suporte nesta etapa para edição após finalização, reabertura, cancelamento, assinatura, concorrência de dois profissionais, adendos ou vínculo automático com agendamento. O vínculo manual opcional valida no servidor que pessoa e profissional coincidam com os do agendamento. O texto livre não fornece estrutura clínica nem substitui modelos aprovados pela instituição; uma vez finalizado, o registro inteiro permanece imutável.

Dados demonstrativos ROOT são somente leitura e sintéticos; não representam atendimento real.
