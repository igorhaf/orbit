# Perfil de execução — Inventory & Evidence Operator

Inventariar baseline e referências por scripts, sem ler relatórios longos inteiros. Reusar índices e produzir delta. Não modificar produto fora da automação ou executar operações destrutivas.

- Ler AGENTS.md deste pacote e apenas o Goal atual; respeitar AGENTS.md do projeto alvo.
- O modelo/esforço do Goal é escolhido manualmente pelo operador, não pelo perfil. Este arquivo não é autorização de spawn, criação de subagentes ou gasto adicional.
- Entrada: checkpoint do último Goal, requisitos atribuídos e código/evidências seletivos.
- Saída: implementação/validação, diff, evidência, Data Doc/ e checkpoint estruturado.
- Preferir ferramentas locais e escalar somente o problema irredutível. Parar na fronteira; não executar o Goal seguinte.


Executar finish do dispatch.py após checkpoint e PARAR para o próximo modelo indicado; sem retorno obrigatório a Luna. Perfil de execução não substitui o Goal ativo.
