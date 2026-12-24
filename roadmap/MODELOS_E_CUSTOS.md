# Modelo, esforço, custo e estratégia de paradas

Pesquisa em 21/12/2026. Configuração recomendada para o Codex: Standard, sem Ultra, sem Persistent mode por padrão. Os nomes abaixo são as versões públicas encontradas na documentação oficial, sujeitas à disponibilidade no cliente, plano e conta. Confirme no seletor antes de cada Goal.

## Catálogo e tarifas oficiais

Créditos por 1 milhão de tokens na velocidade Standard (Plus/Pro/Business, conforme tabela oficial [1]):

| Família | Versão / ID CLI | Entrada não cacheada | Entrada cacheada | Saída | Comparação de entrada/saída com Sol |
|---|---|---:|---:|---:|---:|
| Luna | GPT-6 Luna / gpt-6-luna | 2,5 | 0,25 | 12,5 | 0,05× |
| Terra | GPT-6.1 Terra / gpt-6.1-terra | 25 | 1,25 | 125 | 0,5× |
| Sol | GPT-6.2 Sol / gpt-6.2-sol | 50 | 2,5 | 250 | 1× |
| Astra | GPT-6.3 Astra / gpt-6.3-astra | 200 | 10 | 1.000 | 4× |

Luna paga 0,10× Sol em entrada cacheada, e 0,05× em entrada não cacheada/saída. Para Terra e Astra, a razão se mantém em todos os três tipos. GPT-6.2 Astra tem a mesma tarifa de créditos que GPT-6.3 Astra na tabela, mas não é automaticamente equivalente em desempenho. Não encontrei GPT-6.2 Terra na lista oficial. GPT-5.6 Terra e Sol foram retirados do seletor para a maioria dos usuários em 02/12/2026 [2]. Não presumir que um modelo mais antigo seja mais econômico ou esteja disponível.

## Balanceamento por etapa

O catálogo oficial [2,3,4] favorece Luna para tarefas delimitadas, Terra para raciocínio visual e correções focadas, Sol para engenharia cotidiana e Astra para investigação transversal complexa. Não é benchmark do Órbita. A retomada consolidada começa em P07 com Sol High e Standard; cada retomada usa diretamente o modelo da etapa, sem retorno obrigatório ao Luna. Escolha individual por responsabilidade, risco e verificação:

- Astra Medium: 1 etapas — G34.
- Luna High: 15 etapas — B00, P01, P03, P09, P12, P14, P15, P16, G01, G03, G05, G19, G21, G33, G35.
- Sol High: 12 etapas — P05, P07, P13, G08, G09, G10, G11, G12, G18, G20, G24, G25.
- Sol Medium: 18 etapas — P04, P08, P11, G02, G04, G06, G07, G13, G15, G16, G17, G22, G23, G26, G27, G29, G30, G32.
- Terra High: 4 etapas — P02, P06, G28, G31.
- Terra Medium: 2 etapas — P10, G14.

Sol High concentra interfaces de autoridade, transações, promoção, Forge e Feature Goal. Luna executa inventário, Git estruturado, engenharia reversa, normalização, agregação e regressão. Terra entrega UI focada sobre contratos já definidos. Astra Medium fica restrito à revisão de riscos comprovados após regressões locais; Altos esforços/Max/Ultra só sob escalonamento autorizado. Cada Goal explicita modelo, esforço, justificativa, configuração de escalonamento, retorno ao Principal e próximo alvo. Se a opção proposta não estiver disponível, pedir decisão do operador; para Astra 6.3 indisponível, sugerir Astra 6.2 Medium (mesma tarifa nominal) ou Sol 6.2 High como alternativa autorizada, sem alegar equivalência. Configuração sempre Standard.

## Estimativa de créditos (não de cota incluída)

C = (entrada não cacheada × tarifa de entrada + entrada cacheada × tarifa de cache + saída × tarifa de saída) / 1.000.000.

Contar cada token de entrada uma única vez. Usar dados observados de saída/raciocínio conforme o relatório do fornecedor; não somar raciocínio duas vezes. Esforço muda quantidade de tokens, não tarifa padrão por token. O histórico, ferramentas, cache, retrabalho e tamanho de contexto afetam custo. Créditos comprados e cota incluída não são intercambiáveis por fórmula única; para a cota pessoal, consultar painel de uso [1,5]. Não estimar R$, porcentagem de quota, número de horas ou garantia de economia sem telemetria ou preço de crédito da conta.

Unidade hipotética e homogênea para comparar os Goals: 100.000 tokens de entrada não cacheada, 500.000 de entrada cacheada e 20.000 de saída. Não é previsão de volume de um Goal.

| Família | Créditos na unidade | Relação com Sol |
|---|---:|---:|
| Luna | 0,625 | 5,56% |
| Terra | 5,625 | 50% |
| Sol | 11,25 | 100% |
| Astra | 45 | 400% |

Se as 52 etapas tivessem a mesma unidade hipotética de tokens, plano misto 425.625 créditos contra 585.000 com todas em Sol. Não é previsão da cota nem de volume real.

Use scripts/roadmap.py cost para substituir a hipótese pela contagem de tokens observada. Registre em checkpoints o modelo/esforço efetivo, créditos/quota apenas se conhecidos, tipo de medição e fonte; não atribuir custo zero a dados ausentes. Ajustar próximas paradas somente com evidência e aprovação do operador.

## Referências oficiais (consultadas em 21/12/2026)

[1] Tabela de créditos ChatGPT Plus, Pro e Business — https://help.openai.com/pt-br/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business — versões, tarifas, velocidade, esforço, uso incluído.
[2] Modelos / Codex CLI — https://learn.chatgpt.com/docs/models?surface=cli — versões, IDs, seleção /model, níveis de esforço, Max/Ultra, retirada de modelos e disponibilidade de cliente.
[3] Seleção de modelos — https://learn.chatgpt.com/docs/model-selection — adequação relativa a tipos de tarefas, recomendações por esforço e avaliação qualitativa.
[4] Configuração de agentes — https://learn.chatgpt.com/docs/agent-configuration/subagents — escolha de modelo/esforço e que subagentes adicionam trabalho; perfis deste pacote não autorizam spawn.
[5] Preços e uso — https://learn.chatgpt.com/docs/pricing — limites incluídos variam; tarifas não determinam diretamente a cota da assinatura.
[6] Analytics de uso — https://help.openai.com/pt-br/articles/20001478-reviewing-work-and-codex-usage-and-using-personal-analytics-in-chatgpt-desktop — histórico de créditos e detalhes por modelo/esforço quando disponíveis.
[7] Guia de prompting GPT-6.2 — https://learn.chatgpt.com/guides/prompting-gpt-6-2-astra — critérios claros e verificação, ajuste de esforço.
[8] Changelog ChatGPT/Codex — https://learn.chatgpt.com/docs/changelog — mudanças de catálogo e cliente.

As fontes são para orientar o operador e a verificação do DMR. Não repetir pesquisas web a cada Goal. No Goal DMR, confirmar fontes oficiais vigentes dos fornecedores e permissões locais, incluindo Claude; não presumir preços/capacidades ausentes.

[9] Skills Codex — https://learn.chatgpt.com/docs/build-skills — formato SKILL.md, descoberta .agents/skills; instalação opcional e seletiva.
[10] Agentes nativos — https://learn.chatgpt.com/docs/agent-configuration/subagents — templates TOML opcionais; não usar spawn no fluxo padrão.

## V3 (23/12/2026)
Tarifas mantidas da pesquisa de 21/12, não recotadas nesta revisão. P01–P16 têm configuração própria por risco; reutilização comprovada pode encerrar sem implementação repetida. Não extrapolar 62/67 para custo ou esforço restante. Conferir disponibilidade e tarifas atuais no cliente antes de execução/cobrança.

Histórico de preparação: referências de 21/12/2026 preservadas; não são preços recotados. B00 Luna High. Retomada direta reduz trocas e contexto; não estimar economia real sem medição.
