# G31 · WCX · Kanban, lista e detalhe acessível

No Workspace DEV, o quadro e a lista abrem a mesma demanda pelo número G04. A visão geral orienta o próximo passo e permite editar o contexto e mover o Card. O detalhe reúne refinamento, desenvolvimento, execução e histórico, com equipe e situação de entrega sob demanda.

Os sete critérios do G31 passaram em ensaios locais. Foram 29 testes da experiência e das dependências, mais três testes das projeções de quadro e numeração com o carregador TS. A autorização atual dispensa capturas e inspeção interativa no navegador. O roteiro documenta as conferências visuais opcionais.

## Decisões de UX e caminhos

O perfil Designer orientou a sequência de tarefas do analista e do desenvolvedor. Acionei o painel de engenharia do G26 no modo de ensaio integrado. A origem do percurso é /workspace no servidor temporário. A rota de Cards é /workspace/quadros/cards. A sessão se restringe ao host local. A preferência de navegação acompanha os formulários de abertura.

| Contexto | Informação ou ação disponível |
|---|---|
| Quadro e lista | Título e sequencial de G04. A migração 347 e o gatilho cuidam de Cards já existentes e entradas novas. Três listas pertencem ao mesmo quadro autorizado. A lista mostra a coluna de cada Card. A miniatura mostra a atribuição ao revisor quando registrada, as prioridades relevantes e sinais de bloqueio, execução ou conclusão aplicáveis. A projeção de teste cobre um projeto e um revisor. |
| Registro | Criar Card pede título e contexto. Detalhes da tarefa simples ficam recolhidos. A demanda de engenharia expõe a seção técnica e mostra as exigências de política. |
| Visão geral | Mostrar contexto e próximo passo e permitir edição direta e troca de lista com ação nativa. O token considera a coluna, a conclusão e a versão dos conteúdos. A edição concorrente recebe conflito e o texto em formato copiável. |
| Negócio e Desenvolvimento | Fazer a revisão de um campo na perspectiva pertinente. O servidor aplica as regras da G30 com estampa de edição. Conferir aceite usa uma ação explícita sobre o registro vigente. |
| Execução e Histórico | Fase da tentativa, validações, contexto e comprovantes. Versões e diff passam pela G14. Histórico com prova antiga continua visível. |
| Jornada | Exibir título agregado, versão, avanço e vínculos permitidos pela jornada G24. O detalhamento leva ao contrato, relações e critérios. Dados de branch e tag dependem do candidato DEV estável G25. Alterar o conteúdo técnico invalida a referência de entrega. |
| Equipe | Resumo da G26, pesquisa por tag e ferramenta de composição em /workspace/quadros/jornadas/agentes. A seleção determinística pode ser revisada pelo operador. O aceite do papel de design salva um registro no histórico da equipe. Modificação assistida de texto com aceite de patch pertence ao G32. |

## Impacto e riscos

O quadro aplica a migração de identidade no PostgreSQL privado após a carga dos Cards de teste. A lista, a leitura da demanda e a biblioteca validam associação efetiva com as colunas autorizadas. Uma lista externa é recusada. Os consumidores da jornada usam o conjunto de posições autorizado e preservam o vínculo ao quadro. Reaproveitamos o plugin Base, o histórico de revisões, a conciliação de equipe e a composição de entrega.

A integração continua no host DEV do Workspace com dados sintéticos, sessão local e provedor determinístico. A simulação de entrega se restringe ao laboratório de release. A biblioteca distingue principal e colaboradores e registra confirmação e prévia de design. A telemetria de execução e a versão longa ficam nas perspectivas correspondentes. A criação, edição, movimento e seleção de apresentação conservaram os contadores de chamadas e o histórico do executor. O ensaio utilizou propostas determinísticas, com zero acionamentos de provedor externo.

## Acessibilidade e validação

Formulários nativos, navegação com página corrente, disclosure por details/summary, aviso em role status, conflito em role alert, CSP com nonce de resposta, foco visível e esquema de cor forçada. A grade cede espaço a uma coluna quando falta largura e a navegação quebra por botão. U13 cobre eventos no Node, regras CSS reais e contraste calculado. A revisão em navegador com o dispositivo e tecnologia assistiva segue dispensada. O responsável pela verificação óptica quando autorizada é o perfil Designer do G31. O relatório de impacto cobriu nove arquivos. O ensaio serial focado concluiu em 33,28 segundos e a suíte TS em 5,17 segundos. A primeira tentativa de executar as projeções TS com o carregador padrão encontrou erro de sintaxe. Reexecutei essas duas suítes com o carregador local do Workspace e obtive três aprovações.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G32 após o fechamento Git.

Base `c87fe6b44d3a478fd4b899bbed1b0dbea655babd` na branch `feature/G31`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G31_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G31_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G31_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G31_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G31_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/agent-library-laboratory.mjs`
- `tools/orbit/agent-library-workspace.mjs`
- `tools/orbit/card-board.mjs`
- `tools/orbit/card-board.test.mjs`
- `tools/orbit/card-perspectives.mjs`
- `tools/orbit/card-workspace.mjs`
- `tools/orbit/feature-laboratory.mjs`
- `tools/orbit/feature-release-laboratory.mjs`
- `tools/orbit/feature-workspace.mjs`
