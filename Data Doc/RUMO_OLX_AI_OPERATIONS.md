# IA — pendente

O plugin existente do Rumo oferece geração textual assistiva. Este incremento não conecta IA a produtos, imagens, preços, mensagens ou diagnósticos, e não fez chamadas a modelos. Consumo desta implementação: nenhuma chamada observada; contabilização futura deve preservar uso desconhecido como desconhecido.

Continuação: endpoint `POST /olx/suggestions` gera sugestão textual via `completeUntrustedText` com validação de JSON; exige autorização para IA. A interface apresenta a sugestão e permite aplicação explícita. Nenhuma chamada real foi feita; imagens e preços não são analisados.


## Limites atualizados

O input assistivo atual é texto facts (até 10.000 caracteres) e opções model/effort; retorno estritamente title, description, missing e uncertainties. Não recebe imagens, não sugere preço com comparáveis, não interpreta mensagens nem diagnostica operações. Não há contabilização dedicada de tokens nesta chamada. Preço e imagem não estão implementados. Nenhuma chamada a IA foi realizada nesta retomada.

## Adendo 2026-12-15

- Sugestão de anúncio pode consultar até três imagens JPEG/PNG/WebP da conta atual (máximo 2 MiB por arquivo e 6 MiB agregado), sempre com fatos em contexto não confiável e ferramentas Codex desabilitadas. Resultado continua como sugestão que o usuário revisa; não grava automaticamente.
- Sugestão de resposta de chat usa no máximo 20 mensagens recentes e atributos do anúncio. Regras explícitas proíbem inventar preço, estado, entrega ou garantia. Não envia nem salva automaticamente.
- Não foi implementada sugestão automática de preço porque não há amostra comparável rastreável. Estimativa sem dados não é apresentada como pesquisa de mercado.
- Diagnóstico operacional reutiliza o código de erro e contexto fechado, sem logs ou credenciais; a sugestão é hipótese e não altera nem concilia a operação.



## Preço com base rastreável

O apoio de preço agora é determinístico: usa referências OLX inseridas pelo usuário, limita a janela a 90 dias, agrupa por região, filtra condição quando ambos os lados informam e mostra a mediana como preço pedido. O painel declara que não são preços vendidos e não muda preço do produto. Não foi adicionada chamada IA para esse cálculo nem coleta automática de anúncios; portanto ele economiza tokens e deixa a origem auditável, mas depende de registro manual e amostra suficiente.

A interface oferece a mediana como referência copiável para “Valor pretendido” somente a partir de três comparáveis; a cópia é uma escolha explícita, exige salvamento manual e não chama IA.
