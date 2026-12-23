# Agent delegation

Em desenvolvimento direto ou execução de cartão Orbit, avalie dividir o trabalho entre agentes somente quando houver frentes realmente independentes, com escopos de arquivo sem sobreposição. Use a menor quantidade de agentes que traga ganho: a paralelização precisa reduzir o tempo total e a estimativa de tokens totais, já incluindo coordenação e integração, sem reduzir qualidade. Se esse ganho não for provável, trabalhe em sequência.

Mantenha um agente integrador responsável por preservar o objetivo completo, definir contratos e dependências entre frentes, revisar todo resultado e executar a validação integrada. Cada agente recebe requisitos, limites de arquivos, critérios de aceite e proibições explícitas; não delegue edição concorrente do mesmo arquivo nem revisão duplicada sem motivo. Em cartões de execução, todos respeitam o `context.write_scope` e as verificações obrigatórias existentes; delegação não amplia escopo nem autorização. Integre e revise as alterações antes de reportar conclusão. Não faça commit ou deploy por causa da delegação.

