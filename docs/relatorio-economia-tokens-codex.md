# Economia de tokens no desenvolvimento da Orbita

**Parecer técnico e econômico · 26 de dezembro de 2026 · Forge, Workspace e uso direto do Codex**

## Decisão recomendada

Priorizar duas mudanças. Garantir que as instruções essenciais cheguem inteiras ao Codex e testar resumos de comandos volumosos no Forge. A primeira corrige um risco observado de perda de regras. A segunda pode reduzir o custo das investigações que exigem várias leituras de testes, buscas e logs. Adiar a aquisição ou adoção geral de plugins até medir o ganho adicional sobre a Orbita atual.

O critério de sucesso é o **custo por demanda aceita**, incluindo as tentativas que falharam. Em assinatura, acompanhar também tempo e entregas por período. Uma redução de tokens pode liberar capacidade sem reduzir a mensalidade. A análise usa código e relatórios locais e documentação pública. A economia financeira da Orbita permanece desconhecida. Os ensaios DEV citados usam cenários simulados.

## Dois achados que mudam a prioridade

**1. Há instruções fora da janela de leitura inicial.** O [AGENTS.md](../AGENTS.md) da raiz mede 53.636 bytes. O limite combinado padrão é 32.768 bytes. Com esse orçamento, 20.868 bytes, cerca de 39% do arquivo, ficam além do corte. A instrução recebida nesta sessão termina em “prescriçã”, exatamente nesse limite. As seções posteriores incluem regras de transição e decisões do operador. O efeito concreto é que um agente pode seguir uma regra antiga sem receber a exceção que governa a tarefa. Cada cliente e canal precisa de verificação própria. [Guia do Codex](https://developers.openai.com/codex/guides/agents-md/)

Como correção imediata, testar um limite que comporte a cadeia completa no cliente afetado e confirmar a entrega das últimas regras. Essa medida pode aumentar o consumo inicial. Depois, manter na raiz as regras universais, as condições que acionam exceções e as referências obrigatórias. Mover roteiros extensos para documentos versionados, com seleção explícita pelo host quando aplicáveis. Um agente iniciado na raiz pode editar um subdiretório sem carregar automaticamente suas instruções locais. Testar esse caso, sincronizar o contrato injetado pelo painel e bloquear a execução se faltar material obrigatório.

**2. O Forge já restringe MCP.** O [executor](../forge/app/apps/api/src/execution/codex-executor.ts) passa `mcp_servers={}` por padrão e aceita a configuração autorizada do Context Bridge. O [verificador](../tools/orbit/verify.mjs) já registra evidência e limita a mensagem de falha aos últimos 8.000 caracteres em um dos caminhos. Há espaço para preservar o primeiro erro e agrupar repetições. Cortar o texto no painel depois que o Codex processou o comando economiza espaço visual. Para economizar entrada, o comando precisa devolver a versão compacta ao modelo.

## Avaliação das seis ferramentas

| Recurso | Vantagem específica | O que substituir ou evitar | Decisão |
|---|---|---|---|
| [RTK](https://github.com/rtk-ai/rtk) | Filtra testes, diffs e logs antes da leitura. Ajuda quando centenas de linhas de sucesso escondem poucas falhas. | Substituir a leitura integral automática em comandos conhecidos. Evitar reescrita global de comandos e filtros em cascata. Um filtro pode ocultar avisos ou alterar o resultado observado. | Primeiro piloto, com chamadas explícitas em DEV. Comparar também com a saída resumida nativa do comando. |
| [context-mode](https://github.com/mksglu/context-mode) | Permite consultar trechos de uma saída grande várias vezes sem reenviar tudo. Vale mais em investigações longas. | Retirar cópias repetidas de logs do contexto. Um segundo índice geral cria obrigações de expiração, autorização e limpeza. | Testar recuperação por execução se o primeiro piloto mostrar muitas releituras. Usar o supervisor do Forge e delimitar o acesso às evidências. |
| [TokenEconomizer](https://github.com/microsoft/TokenEconomizer) | Pode identificar sequências caras recorrentes, como procurar a mesma definição em várias projeções geradas. | Reduzir explorações redundantes. Evitar outro histórico de sessões e instruções automáticas derivadas de conversas. | Aproveitar padrões agregados e revisados por projeto. Comparar com o aprendizado existente antes de habilitar hooks. [Integração Codex](https://github.com/microsoft/TokenEconomizer/blob/main/plugin/README.md) |
| [Headroom](https://github.com/headroomlabs-ai/headroom) | Comprime conteúdo em diferentes chamadas. Pode compensar se vários clientes repetirem grandes volumes que os filtros locais deixam passar. | Um proxy acrescenta outro ponto de passagem de conteúdo, falha e manutenção. Transformações posteriores à compilação dificultam provar o que foi entregue. | Adiar. Reavaliar se houver tráfego residual caro e compatibilidade comprovada com o cliente, o provedor e a auditoria. |
| [Caveman](https://github.com/JuliusBrussee/caveman) | Respostas operacionais curtas reduzem geração e leitura. A modalidade de proxy tem custos próprios. | Retirar repetição entre progresso e encerramento. Linguagem telegráfica pode esconder causa, impacto ou verificação pendente. | Aplicar concisão a atualizações rotineiras. Preservar explicações solicitadas, relatórios, incidentes e decisões clínicas. |
| [Ponytail](https://github.com/DietrichGebert/ponytail) | Estimula reaproveitar o que existe e evitar código desnecessário. Pode reduzir geração, revisão e manutenção. | Evitar criar outro roteador, cache ou plugin para uma função existente. Uma solução curta que edite só uma projeção gera divergência. | Adotar como critério de revisão. Manter a fonte canônica, seus consumidores e os testes necessários. |

**Exemplo de retorno.** Se a saída de terminal elegível representar 20% da entrada total e o filtro eliminar 75% dessa parcela, a redução direta será de 15% da entrada, antes de releituras e efeitos de cache. Se a prosa final corresponder a 4% da saída e cair pela metade, a economia será de 2% da saída. Ambos são exemplos aritméticos. A participação real de cada parcela precisa ser observada. Os percentuais dos projetos têm bases diferentes e somá-los distorce a previsão.

## O que pode sair e o que vale preservar

| Frente | Retirar ou reduzir após verificação | Preservar e motivo |
|---|---|---|
| Instruções e cache | Exemplos longos e trechos comprovadamente duplicados no mesmo pedido. Evitar timestamps e identificadores variáveis no começo do texto quando a API permitir. | Manter prioridade das instruções, permissões e revisão atual. O cache do provedor depende de prefixo idêntico e disponibilidade. O cache local de artefatos tem outra finalidade. [OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching) |
| MCP e CLI | Desativar apenas integrações ociosas confirmadas em perfis interativos. Usar CLI para leituras locais já autorizadas. | Preservar o Bridge para consultas com autorização e proveniência. Há suporte a carregamento sob demanda em APIs compatíveis. Verificar o cliente antes de atribuir o custo de todos os esquemas a cada turno. [Tool search](https://developers.openai.com/api/docs/guides/tools-tool-search) |
| Compactação | Eliminar resumos sucessivos do mesmo log e repetição de blocos já disponíveis sob referência válida. | Manter o orçamento inicial do compilador. A compactação do histórico atua durante a sessão. Antecipá-la pode gerar releituras e perda de decisões. Medir primeiro em sessões longas. [Configuração](https://developers.openai.com/codex/config-reference/) |
| Roteamento | Evitar inferência para consultas que o catálogo, a busca lexical ou o seletor de testes resolvem com precisão. | Reusar o roteador e os limites autorizados. Avaliar modelos leves para classificação verificável quando permitido. Contabilizar o repasse ao modelo principal, as correções e eventuais escaladas. Respeitar o perfil fixado pelo operador. |

**Componentes a manter.** O compilador controla o material inicial, o manifesto registra a entrega e o Bridge reautoriza consultas. A seleção por impacto reduz trabalho de validação e o cache de evidências evita repetições válidas. A telemetria registra entrada, cache e saída. O roteamento, o orçamento e o aprendizado avaliam custo e qualidade. Cada um cobre uma etapa que um filtro de terminal sozinho deixa descoberta. A retirada proposta incide sobre conteúdo repetido e trabalho redundante. Nenhum componente inteiro demonstrou ser dispensável nesta revisão.

## Piloto de menor custo

1. **Verificar instruções.** Comparar a presença de regras obrigatórias do início, meio e fim no VS Code, no Forge por cartão e no painel do Workspace encaminhado ao Forge. Usar cenários que dependam das exceções finais. Controlar a versão do arquivo e a configuração de cada cliente.
2. **Medir a situação atual.** Selecionar, como amostra inicial, 20 demandas representativas com buscas, testes ruidosos, alterações compartilhadas e tarefas curtas. Identificar comandos com maior volume e frequência de releitura. Manter o conteúdo sensível fora do painel. Medir bytes como volume e tokens do provedor como consumo.
3. **Comparar três variantes.** A usa o fluxo atual com instruções completas. B usa saída concisa nativa. C usa RTK explicitamente nos mesmos comandos. Manter revisão, modelo, esforço, permissões e verificações iguais. Alternar a ordem e registrar cache frio e aquecido. Começar com saídas autorizadas gravadas, depois validar o efeito na execução integral em ambiente autorizado.
4. **Testar a falha difícil.** Simular erro no início seguido por milhares de avisos repetidos e uma segunda falha no fim. Exigir as duas causas, arquivo, linha quando disponível, código de saída, indicação de corte e acesso autorizado ao detalhe. Em formato desconhecido, manter o caminho original. Preservar a execução e o resultado oficial de todos os testes.
5. **Decidir pela entrega.** Somar os custos de todas as tentativas e dividir pelo número de demandas aceitas. Quando o cache estiver incluído na entrada, descontá-lo da parcela de entrada comum antes de aplicar a tarifa específica. Registrar tempo mediano e p95, CPU, memória, disco, releituras, aprovações na primeira tentativa e regressões. Com assinatura sem tarifa observável, informar consumo e tempo separadamente.

**Critério proposto para ampliar o piloto.** Buscar pelo menos 10% de redução no custo por demanda aceita ou, sob assinatura, na entrada sem cache por demanda aceita, com saída e tempo sob controle. Exigir cobertura integral, nenhuma falha ocultada e preservação das permissões. O limiar é uma sugestão de gestão. Se a amostra for inconclusiva, ampliar antes de promover. Se B e C empatarem, preferir B pelo menor custo de manutenção. Reverter pelo seletor do Forge em caso de regressão. O Workspace pode exibir os recibos existentes sem disparar inferência.

## Evidências internas para revisão

- [Compilador do Forge](../forge/app/apps/api/src/execution/context-compiler-host.ts) e [Bridge](../forge/app/apps/api/src/execution/context-bridge-mcp.ts) documentam os pontos de controle de contexto.
- [Registro de atividade](../forge/app/apps/api/src/plugins/ai/activity-repository.ts) e [G19](<../Data Doc/GOAL_003_CONSOLIDADO/G19_RELATORIO.md>) mostram os campos e critérios para contabilização.
- [G20](<../Data Doc/GOAL_003_CONSOLIDADO/G20_RELATORIO.md>) e [G22](<../Data Doc/GOAL_003_CONSOLIDADO/G22_RELATORIO.md>) registram validação local de rotas, limites e aprendizado. A adoção operacional depende da integração e promoção de cada fluxo.
- [P07](<../Data Doc/GOAL_003_CONSOLIDADO/P07_RELATORIO.md>) registra o uso de impacto e a revalidação das evidências por revisão.
