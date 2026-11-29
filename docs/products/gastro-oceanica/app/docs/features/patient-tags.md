# Marcadores do prontuário da Gastro Oceânica

A tela sanitizada de prontuário da referência mostra **Adicionar Tag**. O mapeamento confirmou a criação e remoção de uma tag sintética com leitura após recarga; não avaliou catálogo compartilhado, associação entre pacientes, pesquisa, permissões de outros perfis ou semântica clínica. Evidências: RN-PRONTUARIO-007 em `/home/meada/projetos/iclinic/mapeamento_iclinic/91_REGRAS_NEGOCIO/catalogo.md` e fluxo em `07_PRONTUARIO/fluxos.md`.

Na Gastro, marcadores são uma lista local no registro versionado `gastro-clinic/patient`. O editor compartilhado de registros permite adicionar e remover itens ao editar a pessoa. Não há catálogo global, efeito em outros registros, agenda, cobrança ou comunicação.

Os valores são declarados sensíveis e cifrados pelo protetor de registros. Além da autorização normal do cadastro e do workspace, sua leitura exige `plugin.gastro-clinic.clinical.read` e sua alteração exige `plugin.gastro-clinic.clinical.write`. A chave `ORBIT_DATA_ENCRYPTION_KEY` é obrigatória; sem ela, o salvamento falha fechado.

Para limitar tamanho e duplicidade, a implementação aceita até 40 marcadores únicos, cada um com 1 a 80 caracteres. Esses limites são validações locais e não foram medidos na referência. Não há interpretação, classificação clínica ou valores sugeridos.

O campo só é apresentado a perfis com leitura clínica e continua protegido na API. Simulação ROOT não grava tags. Este marco foi validado por teste do contrato de plugin; não executou migrações nem acessou banco de produto ou runtime visual.
