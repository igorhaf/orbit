# Lista de espera administrativa

A lista de espera usa os registros versionados do plugin `gastro-clinic` e fica disponível em **Extensões → Gestão clínica administrativa → Novo registro → Lista de espera**. Cada item aponta para uma pessoa atendida ativa no mesmo workspace. O exemplo ROOT é sintético, somente de leitura e só aparece quando a simulação tem a permissão de consulta.

## Ciclo

- Criar o registro no estado `waiting` (Aguardando), escolhendo a pessoa existente. Os campos de agendamento são opcionais enquanto a espera estiver aberta.
- Ao selecionar **Agendado**, a pessoa responsável informa profissional ativo, início, fim posterior e finalidade administrativa. O Core cria um registro `appointment` no mesmo workspace e transação, valida as referências ativas e grava a relação versionada entre a espera e o agendamento. A transação também verifica sobreposição com agendamentos e bloqueios ativos do profissional; não há reserva durante o período de espera.
- A conversão é idempotente pela chave da operação. Se o agendamento falhar, a mudança de estado da espera também é revertida. O identificador do vínculo é preenchido pelo sistema e não pode ser fornecido pelo formulário.
- Remover pela transição versionada para `removed` (Removido). O estado final é imutável e preserva o histórico de auditoria do Orbit.
- A validação usa a resolução de registros autorizada pelo Core, que limita a busca ao workspace corrente e aplica permissão de leitura. Referência inexistente, inativa, de outro tipo ou sem acesso é recusada.

## Limites observados

O horário é administrativo: a aplicação só evita sobreposição local com agendamentos/bloqueios ativos do mesmo profissional; não verifica recorrência, disponibilidade externa, elegibilidade de convênio ou regras clínicas. Agendar não envia lembretes, comunicação, cobrança ou integrações. O estado `removed` substitui a exclusão visual observada para preservar a trilha versionada do Orbit.
