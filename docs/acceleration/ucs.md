# Contexto universal e registro de artefatos

Na raiz do monorepo DEV, use Node 22 e as dependências locais do Forge. A CLI carrega o validador Ajv já instalado e o serializador canônico do Core. Os comandos de consulta do contrato funcionam sem iniciar o banco.

```sh
node tools/orbit/cli.mjs ucs registry
node tools/orbit/cli.mjs ucs profiles
```

O primeiro comando lista o JSON Schema draft-07, identificador, limite e exemplo do payload de cada tipo. O segundo informa os dez perfis de recuperação. O validador fica em [ucs-contract.mjs](../../tools/orbit/ucs-contract.mjs). Para conferir um exemplo de envelope completo, use os dados sintéticos de [ucs-examples.mjs](../../tools/orbit/ucs-examples.mjs). Tipos de negócio entram sob namespace e exigem registro, exemplo, projeção autorizada e prova positiva e negativa. O inventário de exemplo pertence à extensão.

## Produção e leitura

O produtor autorizado entrega o ID estável, a revisão, runtime, ambiente, repositório, projeto, Grupo, origem, aprovação, janela UTC, autoridade, dependências e visibilidade. A versão do schema e a revisão da entidade têm ciclos distintos. A versão 1 aceita no máximo 65.536 bytes UTF-8 por envelope. A origem conserva o conteúdo elegível. Objetos grandes usam chave, tamanho e SHA-256. O host deve validar a ACL do objeto antes da leitura e conferir os bytes recuperados. Um hash indica igualdade de conteúdo e sozinho não autentica uma decisão.

A entrada de compatibilidade de versão 0 tem exatamente `schemaVersion`, `kind` e `data`. O host acrescenta metadados de confiança. Os adaptadores explícitos leem revisões de Card, fontes de contexto v1 disponíveis e registros OKE revisados com digest independente. Uma entrada de versão desconhecida ou escopo diferente exige correção no produtor. Alterações incompatíveis recebem novo identificador de schema e revisão do adaptador. Conserve o original e os históricos assinados. Não inferir autoridade de uma conversa, memória ou comentário.

A seleção começa pelo host autenticado. Fixe ator, projeto, Grupo, origem, produto, consumidor, versão de ACL, instante UTC, orçamento e IDs obrigatórios. O callback de autorização síncrono verifica os recibos reais e retorna estritamente `true` quando a ação está autorizada. Uma lista de visibilidade somente restringe uma concessão já comprovada. Para RAG, o recuperador entrega hash da consulta e pontuações das versões exatas. A projeção conserva origem, citações e confiança. Os perfis ARP e MPR produzem entradas de decisão de capacidades e orçamento. Roteamento efetivo permanece com os respectivos responsáveis.

`projectContext` organiza primeiro o fechamento das dependências obrigatórias. O consumidor recebe entradas com motivos e corpos compartilhados por hash. Regras e evidências essenciais são obrigatórias. O orçamento é medido em bytes do JSON canônico entregue. O manifesto separado guarda versões, hashes, política, autoridade, blocos adiados e composição. Sem recibo do provedor, o contador de bytes UTF-8 é uma estimativa conservadora. Tokens reportados somente podem vir do host. Uma seleção que não comporta informação indispensável bloqueia. `readPage` aplica novamente as concessões e rejeita cursor obsoleto. `resolveReference` exige o pin completo e o fechamento de dependências. O compilador real aplica uma segunda verificação de orçamento. Conferir também suas decisões antes de entregar o resultado.

A consulta inclui o hash da política e da seleção. Para um checkpoint, guarde o cursor com seu snapshot e a lista de pendências. Para reaproveitar uma entrega, o host lê de um recibo já confirmado os hashes do item e do payload e a chave de política. Mudança de versão, produto, papel, principal, ACL ou escopo invalida o reaproveitamento. Uma chamada direta ao Context Compiler reidrata os corpos selecionados. O compiler trata os documentos como material documental, incluindo uma regra documental. Apenas a política do host pode conferir privilégio.

## Histórico operacional e recuperação

O esquema [ucs-ledger.sql](../../tools/orbit/ucs-ledger.sql) é de adesão explícita em DEV. O serviço autorizado injeta pool PostgreSQL, política de acesso, diretório privado e repositório Git *bare* dedicado. Separe raiz, banco e conta por fronteira de confiança. A pasta privada precisa ser legível apenas pelo projetor autorizado. Eventos aprovados para publicação nesse repositório devem ter permissão para os destinos configurados. Manter conteúdo sensível no banco operacional quando a política impedir o Git. O serviço deve autenticar a aprovação, a propriedade do recurso e a autorização para cada projeção. As permissões de leitura da conta SQL devem ser restritas por schema e ambiente.

1. `recordChange` recebe ID de evento, envelope, versão anterior, política e opcionalmente a função que altera o agregado pelo mesmo cliente SQL. O par alteração/outbox confirma ou reverte junto. Use o mesmo evento para recuperar o resultado de uma confirmação SQL incerta. A função de mutação executa somente operações SQL transacionais locais. Quando a origem é a tabela de Cards, a fotografia e o hash da revisão têm de conferir.
2. `drainOne` processa um estágio de uma revisão elegível com bloqueio de linha. O histórico operacional inclui rascunhos. A publicação exige aprovação vigente e concessão do host. Um fluxo espera os antecessores e permite que fluxos independentes continuem. A tag local é `refs/tags/orbit-ucs/<stream>/<revision>`. O caminho aprovado é um envelope canônico em Git. A reexecução verifica a tag antes de criar um objeto. A apresentação de uma tag divergente exige revisão.
3. O banco de conhecimento OKE deriva uma partição local do material aprovado. Atlas recebe dependências. A projeção de portal recebe apenas estado e identificadores. Ambas são arquivos locais aplicados de forma atômica. A tabela de recibos mantém uma impressão por versão e destino. A visão `orbit_ucs.registry` permite observar a espera, estado, tentativas, validade, localização e versão sem exibir o payload. Não confundir autoridade operacional com fonte aprovada ou cache de consulta.
4. `reconcileEvent` observa por padrão. PCE e DSR identificam o desvio entre evento, Git, recibos e materialização. Uma reparação explicitamente autorizada volta a enfileirar artefatos reconstruíveis. Quatro erros acumulados, dúvida de autoridade e divergência de hash suspendem a fila desse fluxo para revisão. O operador deve comparar origem, versão, autoridade e recibos antes de autorizar recuperação. Nunca mover uma referência conflitante para forçar aceite. A interface de revisão recebe atraso, estágio e motivos sanitizados.
5. `deliverFromLedger` exige pins exatos, autorização atual e conferência do commit. Rejeita uma revisão superada, inclusive quando a revisão sucessora aguarda projeção. O manifesto persistido permite auditar política e composição sem duplicar conteúdo. A autorização é refeita em toda hidratação. Aprovação revogada impede entrega futura, inclusive com cache aquecido. A administração da retenção nas fontes e nas réplicas cabe ao host autorizado.

## Limites de operação

A entrega é uma biblioteca de host com ensaio por CLI. Adote a implementação por consumidor, em modo sombra, conferindo o digest da revisão, o escopo e a lista de regras com o compilador v1 antes de ativar uma leitura. O recebimento por um segundo consumidor requer autorização independente. O modo de demonstração usa atores e registros gerados em disco privado. Cada finalidade requer segregação equivalente. Um leitor de status consulta `orbit_ucs.registry` filtrando chave e escopo autorizados. Na integração com o ledger, prefira `reconcileEvent` para medir divergências. G27 cobre o atlas dinâmico, G28 o portal de conhecimento e G29 o console de observação.

## Perfis, integridade e escopo

O comando de projeção é local e determinístico. Durante a gravação o PostgreSQL é a fonte operacional. No histórico aprovado, o commit em Git é a fonte canônica. O índice OKE e as vistas são derivados. Uma execução pendente de aprovação permanece em `operational`. O trabalhador verifica a janela temporal e a permissão OKE a cada estágio. O relógio e a autorização pertencem ao host. Um conflito exige revisão da referência. O consumidor pode prosseguir após a correção da fonte e uma nova autorização vinculada ao evento. No exemplo isolado há quatro destinos, cada um com sua própria chave de confirmação. O replay atende o contrato de entrega ao menos uma vez e valida o efeito por destino. Em um serviço sem recibo conferível uma resposta ambígua requer decisão humana.

Para consultar, use `deliverFromLedger` com escopo do principal e pins. A raiz Git privada precisa estar disponível. O host resolve o blob referenciado por chave e confirma seu tamanho e SHA-256. O compilador não executa ferramentas, chamadas a modelo ou prompts contidos no histórico. Atores de um produto só podem receber material de outro mediante escopo de origem exato, concessão explícita para esse produto e perfil, e conferência independente da autoridade. Intenção do produtor, histórico permitido, conhecimento aprovado e seleção entregue são registros diferentes.

## Ensaio descartável

Instale as dependências locais e aponte `ORBIT_TEST_PG16_BIN` para a pasta dos binários PostgreSQL 16 validados. Por exemplo, use `export ORBIT_TEST_PG16_BIN=/usr/lib/postgresql/16/bin` se essa for a instalação local. É necessário Git e um usuário local sem privilégios de root capaz de executar initdb. O comando cria banco por socket privado, objetos Git e índice em diretórios temporários e encerra o cluster ao sair. O acesso da fixture é exclusivo dos dados sintéticos.

```sh
nice -n 15 timeout 60s node --max-old-space-size=540 tools/orbit/cli.mjs ucs demo
nice -n 15 timeout 105s node --max-old-space-size=620 --test --test-concurrency=1 tools/orbit/ucs.test.mjs tools/orbit/ucs.postgres.test.mjs
```

No ensaio, acompanhe `pending → written → failed → reconciled`, versão de schema, commit, atraso e lacunas. A falha induzida ocorre entre Git e índice. O relógio de retry é adiantado apenas no banco de teste. O mesmo comando repetido cria um novo laboratório. Na mesma execução, o replay mantém uma versão, uma tag, um commit e quatro recibos. A prova de interrupção abrupta encerra só o processo filho do teste no intervalo entre a atualização Git e o recibo SQL.

A reversão em DEV começa suspendendo o consumidor da fila dedicada e retornando a leitura ao adaptador anterior. Preserve o schema, recibos e referências já válidos. Para retomar, compare o alvo por escopo, examine cada divergência em leitura e recoloque apenas projeções derivadas cuja origem esteja comprovada. O laboratório demonstra operações locais. A adoção contínua do trabalhador e a interface remota dependem do ambiente explicitamente habilitado.
