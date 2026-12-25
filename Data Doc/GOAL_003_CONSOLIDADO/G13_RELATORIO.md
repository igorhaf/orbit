# G13 · Cards JSON, EVR e artefatos por execução

## Resultado

T12 e T16 passaram em DEV isolado. O opt-in Cards JSON lê as revisões do PostgreSQL e registra envelopes no UCS. Um registro privado imutável guarda o corpo autorizado, a captura de eventos, o diff, o contexto e os resultados. As referências que seguem ao Git de metadados e ao OKE são escopadas por runtime, Grupo, projeto e repositório. O adaptador exige autorização para ler histórico ou materializar dados privados. A descoberta de dados pelo índice continua sujeita à autorização do host.

A execução fica vinculada a uma revisão do Card. A mesma execução aceita múltiplas tentativas. Para a comparação de código, o DA lê árvores fixadas, limita os caminhos com a política e identifica exclusões. A mudança no título da revisão seguinte apareceu no comparador de snapshots. Registros de falha, cancelamento, transferência, interrupção e execução sem alteração foram mantidos. O diff autorizado vinculou o único commit de código por `Orbit-EVR`, com a árvore e o pai verificados. A reconstrução histórica usa os tags UCS e o histórico Git autorizado. A adulteração de revisão foi rejeitada. O outbox completou 27 transições.

## Verificação

A suíte focada passou em 80 casos. Após os últimos deltas, a própria Orbit CLI repetiu a fixture final em 2,40 segundos, com pico de RSS de 119.828 KiB para o comando medido. A mesma fixture executou dois Git descartáveis, um PostgreSQL 16 local e um subprocesso com protocolo Codex. O teste conservou três eventos e excluiu três eventos e dois campos. O manifesto efetivo foi cotejado pelo hash. A CLI contou dois snapshots, sete tentativas, nove tags de metadados e um commit de código vinculado. O relatório de impacto selecionou tooling, sem runtimes. Os tempos e recibos estão em [evidências](G13_EVIDENCE.json).

## Pendências e limites

- G14 é responsável pela interface de histórico. O encaixe do adaptador no ciclo de execução e nos conectores reais é trabalho de G16 e G18. A CLI de laboratório usa o protocolo Codex com eventos sintéticos e uma ferramenta executada por subprocesso. Nenhuma conta ou provedor externo foi acionado.
- O DA preserva hashes de objetos e modos de arquivos. Diff de Card por campos e diffs de árvore são calculados. O host fornece referências, diffs semânticos de relações, releases, relatórios e versões de contexto quando disponíveis. Árvores temporárias fora de refs dependem da retenção do host. O registro não cria tag de release ou promoção.
- Impact selecionou a faixa transversal de tooling. Para G13 foram exercitados o delta de registro UCS, a integração PostgreSQL, o DA e a entrada de CLI. A matriz completa de tooling permanece para o marco aplicável. P06/R10 segue parcial e P07/R11 validado.

## Git e checagem

O candidato foi preparado em `feature/G13` a partir de `f70312d1ec9d19a6400778412d96d339c187c4a9`. O encerramento Git é referenciado pelo commit de publicação do checkpoint. O roteiro reproduz o caminho pela CLI e descreve as recusas observadas. [Checkpoint](G13_CHECKPOINT.json) · [Como testar](G13_COMO_TESTAR.md).
