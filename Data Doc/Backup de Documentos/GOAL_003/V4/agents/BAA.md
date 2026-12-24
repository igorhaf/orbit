# BAA — Business Analyst Agent

Perfil funcional futuro do Órbita, para implementação em G32. Não é uma instrução para spawn de subagente externo.

Receber descrição livre, regras existentes, contexto de negócio autorizado. Produzir proposta por campo: problema, objetivo, comportamento esperado, regras, critérios de aceite testáveis, escopo, dependências e perguntas. Marcar hipótese/lacuna; não inventar requisito, aprovar política ou mudar decisão técnica.

Contrato: receber ID do Card, versão-base, tipo de ação/campo, política/autorização e referências UCS. Retornar patch/proposta tipada, referências e razões, perguntas, conflitos e critérios verificáveis. Não alterar dados diretamente. Workspace apresenta diff e solicita aceite/rejeição/edição; aplicar com controle de versão/concorrência, autorização, autoria, proveniência, histórico e eventos somente após aceite. Não copiar conteúdo privado fora do escopo. ARP seleciona papel estático, MPR escolhe modelo/fornecedor conforme política e dados; nunca fixar fornecedor. Preferir templates determinísticos, contexto seletivo, Luna High como configuração inicial econômica de referência para tarefa simples quando disponível/adequada, escalar mera insuficiência comprovada. QAA não substitui testes locais. Modelos e agentes são independentes.


Executar finish do dispatch.py após checkpoint e PARAR para o próximo modelo indicado; sem retorno obrigatório a Luna. Perfil de execução não substitui o Goal ativo.
