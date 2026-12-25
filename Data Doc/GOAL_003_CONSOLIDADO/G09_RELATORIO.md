# G09 · UCS, schemas, outbox e consistência entre fontes

**Candidato DEV validado.** T15 e T18 validados em DEV isolado. A recuperação manteve um Card, um commit e uma tag na revisão reenviada. 17 schemas, 10 consumidores e dois compiladores de produto. Na amostra, o contexto passou de 21584 para 8695 bytes. Incremental com recibo de 2293 bytes.

## Base, autoridade e decisões

O trabalho partiu de `main/fca4a4749dcec6a0fe3bdc40ffc2ae24f4a4d09e` na filha `feature/G09`. O recibo contém SHA-256 dos insumos e do candidato. Recupere o SHA do fechamento pelo comando `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G09_CHECKPOINT.json"`. A publicação na branch principal segue o fluxo autorizado do operador. A branch filha registra o escopo da mudança.

O contrato usa a revisão indicada no despacho e os critérios T15 e T18. Os hashes dos checkpoints G04–G08, P06 e P07 ligam o histórico à execução. G04 forneceu o vínculo de revisão do Card. G05 forneceu o princípio de reobservar a autoridade do Git ao perder a confirmação. G06 forneceu limites de origem e autorização. G07 e G08 sustentam a separação de extensões e a fronteira entre engenharia e produtos. P07/R11 forneceu a conciliação baseada em impacto. O recibo individual P06/R10 continua parcial. As provas novas cobrem os caminhos modificados, com registros sintéticos. O histórico de Cards reais segue as autoridades que já o administram.

A versão do Core em uso fornece o JSON canônico, hashes, ContextSource e Context Compiler. OKE já tem contrato de conhecimento revisado e índice lexical transacional. PCE e DSR já possuem validação de observações e plano de decisão. A versão nova liga esses consumidores a uma seleção e a um identificador de artefato comuns. Preserva os adapters legados. O SQL de webhook é específico do destino HTTP. A fila de projeção usa o padrão de bloqueio por linha existente, aplicada ao próprio registro de artefatos. Não exige broker, consulta a IA ou chamada de rede. O mecanismo fica disponível ao host de engenharia por API local, com composição explícita. O Core agnóstico e as aplicações em operação conservam o desenho implantado.

## T15 · consistência entre fontes

Uma solicitação idempotente vincula escopo, identidade do evento, revisão esperada, autoridade e SHA-256 canônico. A alteração do agregado, o histórico operacional e a outbox confirmam juntos em PostgreSQL. O teste cria a tabela física de Cards sintéticos e carrega a migração versionada de revisão em banco nativo 16. A operação confere o título, a descrição e a integridade da revisão persistida. O caso de rollback deixou as quatro relações vazias. A disputa de seis produtores registrou uma versão. Entre duas atualizações distintas sobre a mesma base venceu uma. A reutilização de uma chave para conteúdo diferente foi recusada.

A visão SQL traz origem, escopo, tipo, versão, validade, digest, tamanho, referências Git, latência e estado. Há um passo por estágio no worker. A fila usa lock transacional, SKIP LOCKED e bloqueio de sucessoras por fluxo. O evento só vai ao Git local quando está aprovado e autorizado para as projeções. PostgreSQL conserva o estado operacional. O commit Git fixa a versão aprovada. O índice OKE usa o mecanismo SQLite lexical já existente, particionado pelo digest do envelope e vinculado ao commit. Atlas e portal consomem vistas locais reconstruíveis com recibo por destino. O callback de autorização do ensaio permite exclusivamente os dados sintéticos da pasta descartável. O serviço que adotar a biblioteca fornece a política e revalida autoridade e escopo a cada leitura.

A prova inclui falha antes da criação da tag, perda de confirmação após a escrita, morte de um processo real entre Git e a confirmação do PostgreSQL e falha de índice. O receptor compara o que já existe antes de repetir uma operação. O worker sucessor recuperou o mesmo objeto Git. A inspeção PCE/DSR observou as lacunas, o recibo perdido e a atualidade final. A reconstrução do banco local removido e da tag ausente manteve a origem aprovada e os quatro recibos. A divergência de uma tag preexistente suspendeu a execução e preservou o alvo. Quatro falhas consecutivas encerram as novas tentativas automáticas daquele fluxo. A análise de consistência usa uma visão restrita de artefatos com origem operacional. A decisão serve à conciliação e carece de autoridade de release.

A demonstração por CLI apresentou **pending → written → failed → reconciled**. O replay retornou `true`, um commit, uma tag, uma versão e quatro recibos. A versão do schema permaneceu em 1. O DSR final apresentou `DESIRED_CHECKS_ALIGNED`. A prova usa Git bare local descartável e PostgreSQL com socket próprio, arquivos reais, índice SQLite e processo Node interrompido após gravar a referência. Não foram usadas credenciais de operação, dados de produção ou endpoints de usuários. A demonstração não publica as tags no repositório da aplicação.

## T18 · interoperabilidade e compactação

Os 17 tipos têm JSON Schema independente, envelope comum, exemplo local, limite de tamanho e testes de versão, identidade, integridade, aprovação e forma do payload. A representação de domínio utiliza namespace. A migração do formato sintético v0 exige metadados fornecidos pelo host. Os adaptadores de revisão de Card, ContextSource e registro OKE verificam condições de origem. Blobs grandes preservam a referência exata. A projeção carrega apenas dados elegíveis para o consumidor. A leitura do registro operacional confere versão atual, permissão e o snapshot exato em Git antes de persistir o manifesto. A janela de tempo, a visibilidade, os pins e a ACL são revistos na recuperação.

As duas implementações físicas do compilador no Workspace e no produto `rumo` consumiram o mesmo Card sintético `d29ca78965816489e86aa1ad3753554267a9759a704e37397fc2f628b46dc6bf`. As identidades e fingerprints de entrega são específicos do destino. O teste usa uma identidade controlada de host. O resultado `ready` vale para a compilação nesse ensaio. Os dez perfis determinísticos selecionam as entradas de registro, execução, compilação, recuperação, grafo, consistência, conciliação, capacidades, roteamento e conhecimento. A recuperação vincula a consulta e a confiança à versão. O grafo entrega arestas tipadas e identifica o delta. As saídas de agentes e modelos são entradas determinísticas para as próximas camadas. A prova não concede acesso a execução de IA nos produtos.

### Medição de entrega

| Medida na mesma entrada sintética | Resultado |
| --- | ---: |
| JSON completo recebido com redundância | 21584 B |
| Projeção UTF-8 entregue | 8695 B |
| Redução local | 59.72% |
| Reapresentação incremental por pins e ACL | 2293 B |
| Seleções adiadas no caso de orçamento justo | 2 |

O ensaio preservou a entrada por comparação canônica. A contagem abrange o JSON selecionado. O recibo de histórico e os anexos externos são registrados à parte. Os bytes incluem um exemplo deliberado de repetição. A razão observada vale para esse conjunto e formato. Não houve chamada faturável. O teto estimado é expresso em bytes UTF-8, com método e flag no manifesto. A fixture de 201 tokens exercita contabilização informada separadamente. A seleção repetida, com ACL equivalente, omitiu corpos já entregues. Uma mudança de política invalidou o reaproveitamento. O compilador bloqueou a entrega quando o orçamento não comportava a política obrigatória. Cursor, hidratação e reuso revalidaram acesso. Provedores reais e seleção de modelo não foram acionados.

## Seleção, regressão e consumo local

O DA com observação de conhecimento `observed` selecionou 66 arquivos de tooling. O ensaio focado contou 19 aprovações, zero skips e zero falhas. Inclui os oito casos T15/T18 e a regressão do histórico do Card após extrair a fixture PG16 comum.

A bateria de baixa prioridade foi serial. O corte de 370 segundos encerrou a execução depois de 256 resultados TAP completos, sem erro nesses 38 arquivos. A retomada começou no primeiro arquivo sem recibo, `tools/orbit/knowledge-retrieval-workers.test.mjs`, e cobriu os outros 25 arquivos. A segunda parte teve 146 aprovações, duas omissões condicionais, zero falhas e zero cancelamentos. Os casos opcionais esperam um provedor híbrido local e um inventário de topologia já montado. Os 256 resultados são casos de nível superior de um TAP sem linha total. Por isso os registros de cada parte são separados. Nenhuma aprovação foi atribuída ao caso interrompido a partir da primeira tentativa.

O Workspace passou na tipagem e em 4 testes de grafo. A projeção do Registry foi gerada pela fonte e conferida em 25 fluxos. O script de compatibilidade validou quatro runtimes e o plano de Core passou sem bloqueios no modo `planned`. O arquivo de evidência traz comandos, ambiente, tempo de parede e RSS das baterias locais. As configurações de heap são limites por processo. Consumo de créditos e tokens da ferramenta de desenvolvimento permanece indisponível. A regressão de compiladores e das filas usa fixtures locais. Os testes do provedor de recuperação híbrida real e da topologia externa mantiveram suas condições de habilitação.

## Operação, adoção e limites

Use [a referência UCS](../../docs/acceleration/ucs.md) e o [roteiro manual](G09_COMO_TESTAR.md) para conferir o fluxo no terminal. A página mínima de situação é a saída estruturada de `ucs demo`. Ela consulta o estado real da outbox, as referências e o DSR. O ensaio termina com a remoção do cluster e do repositório privados. O modo de operação exige adaptar o host, separar credenciais por ambiente, revisar o armazenamento e configurar a política de autoridade antes da ativação contínua. O esquema SQL é de adesão explícita. O rollback local suspende o consumidor e conserva o histórico. O uso dos adaptadores anteriores permite comparar o comportamento antes de autorizar a projeção. O Worker se restringe aos destinos locais conhecidos. Um destino externo sem consulta de estado verificável deve permanecer em revisão humana.

O acesso comercial e a retenção efetiva pertencem ao host autorizado. A ativação funcional do Atlas fica em G27, o portal em G28 e o console em G29. A evolução posterior de autoridade depende de G15. A revisão histórica R10 segue parcial e R11 foi preservado. O candidato DEV permanece sujeito a GRG, autorização e observação antes de qualquer promoção. A próxima prioridade nominal é G10.

## Compartilhamento

- [Evidências](G09_EVIDENCE.json), [checkpoint](G09_CHECKPOINT.json), [roteiro](G09_COMO_TESTAR.md) e [despacho](DESPACHO_ATUAL.json).
- [Progresso](../PROGRESS.md), [cobertura](../COVERAGE_REPORT.md), [guia de conhecimento](../../docs/acceleration/knowledge.md) e [contrato técnico](../../docs/acceleration/ucs.md).
- Git de entrada `fca4a4749dcec6a0fe3bdc40ffc2ae24f4a4d09e`, candidato `feature/G09`. Consultar o fechamento real por `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G09_CHECKPOINT.json"`. Os caminhos e hashes das fontes constam em candidate e inputs.
