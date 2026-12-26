# G15 · Contexto opcional e recuperação histórica

A capacidade opcional usa o UCS e o outbox existentes. O host declara campos, finalidade, escopo, schema, autoridade e retenção. O dry-run valida a seleção e produz recibos. O backfill gera a projeção selecionada e repete a operação sem duplicar versões. A fonte operacional permanece no PostgreSQL.

A invalidação segue hashes de origem e dependências transitivas no mesmo escopo. O histórico valida a composição original e os recibos Git com as permissões atuais. Em laboratório, recuperou 5 após a origem passar a 6 e invalidou duas derivações. A restauração criou a revisão 3 a partir da 1, conservou as versões e marcou atualização do contexto dependente.

Cinco casos de integração passaram em série no PostgreSQL 16 e Git descartáveis, incluindo regressão do outbox UCS. O teste usou um núcleo. As medidas e os resultados estão no JSON de evidência.

## Pendências registradas no fechamento inicial

- O T02 exige prova em um produto completo com a capacidade desativada. O laboratório provou apenas PostgreSQL operacional e zero projeções antes do opt-in.
- O adaptador está disponível para composição pelo host. Faltam montagem operacional, status visual, interface de restauração, consulta por Card, execução ou referências de release e aplicação da retenção nos destinos. A restauração de conteúdo foi provada em fixture com grafo e controle monotônico.
- A recuperação histórica parte do hash do manifesto efetivamente entregue. O adaptador não opera rollback de código ou release. As rotas atuais precisam adotar as guardas de leitura/publicação e o port de edição deve gravar o recibo e a revisão juntos.
- P06/R10 segue parcial. A prova de P03 com provedor real permanece pendente. Nenhum provedor foi acionado nesta etapa.

[Checkpoint](G15_CHECKPOINT.json) · [Roteiro](G15_COMO_TESTAR.md) · [Evidências](G15_EVIDENCE.json).


## Revalidação

A retomada verificou T02 no Gastro Oceânica com API real em loopback, migrações e conta sintética sobre PostgreSQL 16 descartável. Saúde, login e Grupos responderam. A rota de IA retornou 409. O schema UCS e os caminhos das projeções ficaram ausentes. Dez casos de política, operações clínicas e navegação passaram.

O HCE procurou o recibo pelo Card, pela execução e pelo intervalo, recuperou o manifesto de origem pelo EVR e repetiu a recuperação por tag UCS verificada. O port também admite commit completo verificado pelo histórico de Cards JSON. O teste conservou as duas versões de contexto e a recusa após revogação. Cinco casos da suíte HCE/UCS passaram.

T02 foi revalidado em produto DEV. T13, T17 e T19 passaram no laboratório com PostgreSQL, Git e grafo de Cards. A interface interativa do Workspace e a conciliação operacional dos destinos ficam registradas para G30 e G23. O Git anterior conserva o fechamento parcial e seus bloqueios originais.
