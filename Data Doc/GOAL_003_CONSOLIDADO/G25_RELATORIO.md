# G25 · Branch e release rastreável por jornada

A jornada de G24 recebeu uma branch DEV compartilhada entre repositórios com alteração de código. O manifesto identifica o Goal, as revisões dos Cards, a baseline, os EVRs e cada commit candidato. Em DEV, a API e a web usaram a mesma branch e o catálogo reaproveitou a versão. A simulação de promoção ficou vinculada ao hash aprovado e o rollback referenciou a composição anterior.

N15 a N18 passaram em Git temporário e PostgreSQL privado. Foram 9 testes da jornada de release e 22 de regressão de contexto, IG, GRG e CONTROL. A prévia HTTP autenticada exibiu branch, duas bases, commits, tag, manifesto e simulação. O diagnóstico só registrou as versões existentes. A homologação operacional e a promoção continuam pendentes.

## Decisões e escopo

A jornada é a unidade de atribuição Git. A identidade goal/<projeto>/<Goal>-<feature> é reutilizada na mesma versão. Reabertura aprovada recebe sufixo de revisão e vínculo com o histórico anterior. O supervisor confere autorização, contexto, baseline DEV, contratos, dependências e revisões com G24. A reserva serializa a composição sob locks físicos de G10. A intenção fica no diário antes das worktrees. O índice, os arquivos concorrentes e as referências existentes são protegidos por verificações de identidade e comparação com o commit esperado.

G05 registra a integridade do pacote em formato histórico. A prova de G25 inclui o hash atual de versioning.ts e exercita seus trailers, mensagens de tag e verificação do manifesto nos repositórios locais.

O ensaio usa três repositórios Git privados em DEV, branches filhas somente em api e web. O componente catalog integra o mesmo manifesto com a referência anterior. GVM fornece mensagem por Card, trailers, SemVer, manifesto e tag anotada. A qualificação liga bytes do delta, revisão e provas obrigatórias. O IG verifica o índice contra o conjunto revisado. A matriz incremental do GRG inclui todos os componentes e suas dependências. Mudanças em contexto, referência, vitrine de artefatos ou aprovação vencida impedem a ação. Ao repetir a selagem com o mesmo manifesto assinado, o serviço verifica os objetos locais e conserva o resultado da matriz.

A marca pendente antecede as tags. A versão candidata só aparece após conferir a composição e os objetos de todos os repositórios afetados. O manifesto local liga as revisões ao EVR, ao agente, à tentativa, a critérios, evidências e ao contexto imutável. O supervisor exige a mesma árvore e o mesmo hash na simulação de homologação e na decisão separada de CONTROL DEV. As tentativas, bloqueios e o alvo de retorno ficam no histórico encadeado. A revisão fechada conserva as referências e as worktrees. Dependências abertas e trabalho local impedem encerramento.

## Ambiente e limites

O host de G25 atende somente ao laboratório DEV. O ensaio reutiliza o contrato de CONTROL G12 e as chaves efêmeras de laboratório. A política de qualificação compara arquivos sintéticos e o GRG verifica as árvores Git resultantes. A interface é a prévia HTTP isolada do Workspace. A publicação operacional continua condicionada à homologação exata, à autoridade operacional e à autorização específica. Não houve implantação, tag remota, alteração da referência PROD ou cópia de dados entre ambientes. Nenhum provedor ou chamada de IA participou da preparação, dos commits e da simulação.

## Verificação e recuperação

A execução usou uma CPU e prioridade reduzida. A seleção de impacto indicou o teste de release. O delta adicional validou as jornadas e a interface de G24, o índice Git, o GRG e os contratos estáveis. Verificar o método status para consultar a branch, as origens dos commits, o candidato, o estado da promoção e o destino de rollback. Para diagnosticar o bloqueio, comparar a última versão do Goal, as entradas do plano e o diário. Preservar os diretórios com alterações para conciliação. O checkout do pacote guarda o código e as provas. Os objetos Git sintéticos pertencem ao ciclo de vida da fixture.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G26 após o fechamento Git.

Base `07a951b261fdbaad44d66ff47764aba3294c31c9` na branch `feature/G25`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G25_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G25_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G25_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G25_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/feature-release-laboratory.mjs`
- `tools/orbit/feature-release.mjs`
- `tools/orbit/feature-release.test.mjs`
- `tools/orbit/feature-workspace.mjs`
