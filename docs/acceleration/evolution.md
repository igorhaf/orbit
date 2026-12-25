# Baseline comum e recuperação de gerações

A próxima demanda de engenharia precisa identificar a origem da árvore inteira. Uma referência local isolada indica o que está disponível naquele checkout. Para usar a origem, o host confere escopos, tags, objetos Git, contratos, migrações, artefatos e saúde com o inventário fixado e os dois responsáveis independentes.

## Conferir o checkout DEV

Na raiz do monorepo, com Node 22 e as dependências de desenvolvimento instaladas, execute um dos inventários.

```bash
node tools/orbit/cli.mjs evolution inspect
node tools/orbit/cli.mjs evolution inspect --directory ../orbit-g02-candidate
```

O segundo comando lê também o candidato irmão de G02. Localize `head`, `dirty`, `comparison`, `baseline` e `observations`. A comparação entre fontes indica quais componentes mudaram. O campo `current.differences` mostra inconsistências internas do catálogo e das projeções. Uma origem sem prova global leva a `baseline.baseline = null`. Os destinos reservados continuam com a autoridade já vigente. Em caso de divergência, preserve a árvore, confirme proprietário e execução ativa e encaminhe a conciliação ao responsável.

## Executar o ensaio de G10

Use um usuário DEV sem privilégio de root. Aponte `ORBIT_TEST_PG16_BIN` ao diretório local de binários nativos do PostgreSQL 16 verificado, incluindo pg_dump e pg_restore. A fixture usa um socket Unix privado. Execute em série.

```bash
nice -n 15 timeout 145s node --max-old-space-size=640 tools/orbit/cli.mjs evolution demo
nice -n 16 node --max-old-space-size=710 --test --test-concurrency=1 tools/orbit/evolution.test.mjs
```

O ensaio cria banco, projetos sintéticos, chaves efêmeras e repositórios temporários. Transpila o contrato Core existente e os dois hosts mínimos. Usa a toolchain já instalada no Forge. Só o corpus fixo do ensaio roda nos processos descartáveis. O comando emite um recibo JSON e encerra a infraestrutura local ao sair. Guarde o JSON fora da árvore de trabalho se precisar comparar execuções. IDs e hashes pertencem a cada ensaio.

1. Compare `workspace.revision` e `workspace.status` com a origem em `baseline`. Os três alvos em `development.targets` partem da mesma revisão. A geração estável conduz o Workflow, a reconciliação de Core, o cálculo de impacto, a revisão de valor, o Delivery e a decisão sobre o índice.
2. Confira a versão, o commit, os testes e os consumidores em `candidate`. O escopo do gate é `candidate`. O mesmo digest de artefato deve aparecer em `candidate`, `homolog` e `replica`. Os dois últimos são destinos locais descartáveis. Compare também a geração e o commit observados nas sondas de saúde.
3. Em `conflicts`, confira o rascunho preservado e a reserva de uso. Em `next`, o grupo ocupado continua na geração anterior. A geração ociosa recebe a sucessora. Para repetir os testes de interrupção, lock SQLite e recusa de conflitos use o segundo comando.
4. Em `history`, acompanhe a intenção, o recibo da restauração de teste, a migração, a troca, as sondas e a confirmação. Em `failures`, confira a transação preservada no erro SQL e a manutenção da expansão compatível após a falha de troca. A retomada repetida em `recovery` é idempotente. O estado de uma tentativa que falhou permanece no histórico.
5. Confira `evidence` e `workspace`. O registro do Card e a evidência de execução chegam ao Git e às projeções de conhecimento do G09. A evidência liga o Card, o manifest, o gate, o Registry e os eventos de recuperação.

## Limite de execução

O gerenciador de baseline exige origem fixada pelo host e confirmação externa atual por escopo. O plano DEV usa o mesmo lock de integração e trava os três alvos. Prepara a árvore sucessora, confere a origem e a autorização novamente e só então altera o ponteiro de geração. A lease do host é independente da limpeza do Git. Um alvo ocupado ou com trabalho local gera um recibo de conflito. A retomada usa entradas idênticas e uma geração de sequência superior precisa ser descendente da anterior.

O supervisor estável guarda a intenção e a geração saudável anterior. Cada transição exige um identificador inédito e aprovações distintas sobre o alvo, o antecessor, o manifest, o artefato e a prova de homologação aplicável. A operação verifica o backup por restauração independente e compara as colunas e os dados. A expansão aditiva é a única migração admitida no ensaio. Dados incompatíveis exigem reconciliação manual. A reversão da aplicação mantém alterações compatíveis. Um banco de serviço exige política específica de recuperação.

O adaptador de laboratório testa a fronteira de CONTROL. G11 é responsável pelo supervisor externo e pela tela de ambientes. G12 detém o gate global. O registro operacional é consultável pelo terminal. G23 e G27–G29 recebem as projeções e contratos de conhecimento, arquitetura e monitoramento. A geração só autoriza homologação e réplica locais em DEV. O comando público de inspeção é somente leitura.

## G12 · Conciliação global e validação incremental

O GRG integra o Gate do Forge com a baseline assinada. A transição observa o predecessor, a revisão DA, o catálogo e as projeções antes de admitir o manifesto. O supervisor verifica novamente a aprovação em cada troca de artefato. Execute `node tools/orbit/cli.mjs evolution inventory` para o diagnóstico de DEV e `node tools/orbit/cli.mjs evolution grg` para o ensaio privado completo. Consulte o [contrato e os testes](global-reconciliation.md).
