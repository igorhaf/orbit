# G30 · WCX · Card canônico e perspectivas

O Workspace DEV oferece criação rápida e edição por quatro perspectivas do mesmo Card. A aprovação acompanha a versão da demanda, as facetas, as dependências e a política do quadro. Uma alteração técnica invalida a evidência vigente da jornada.

U01, U08, U10, U11 e U14 passaram. A matriz executou 36 testes em série, em uma CPU, com PostgreSQL 16 privado e leitura HTTP local. Foram conferidos o legado, o conflito de edição, o diff de Git, os recibos de contexto e a revogação de acesso.

## Inventário e decisões de UX

| Elemento existente | Autoridade e tratamento |
|---|---|
| Título, descrição, tipo de Card Base | Essenciais à demanda. Criar e salvar a demanda com duas entradas. Título e descrição legados das facetas permanecem no armazenamento original e as respectivas revisões ficam acessíveis pelo histórico. |
| Gestão, orientação funcional, resultado, critérios, limites e referências | Negócio. Salvar só a faceta aberta. Campos adicionais ficam recolhidos na tarefa simples. Regras locais do quadro e natureza de engenharia podem exigir detalhes. |
| Desenvolvimento, resumo funcional, escopo, arquivos, contratos, tarefas, testes e riscos | Detalhes técnicos do mesmo Card. Resultado esperado e critérios técnicos têm escopo próprio. Arquivos efetivamente alterados vêm da árvore Git. A especificação manual descreve intenção. |
| Reaproveitamento, conciliação e migração | O store do plugin Base fornece os conteúdos e as revisões. Manter metadados e tipos legados, inclusive coleções, ao salvar um campo. A origem do conteúdo integra o histórico. Exigir revisão vinculada aos fatos atuais em demandas complexas. |
| Dependências tipadas e relações do quadro | Negócio exibe vínculos funcionais e Desenvolvimento exibe os de execução. A autoridade de dependências é o quadro. Omitir alvo sem acesso e bloquear preparo se houver restrição ou referência obrigatória vencida. |
| Pessoas, etiquetas, anexos, checklist, agenda, conversas, mover, arquivar e ações de quadro | Ações dos consumidores existentes do plugin Base. A interface WCX usa o vínculo do Card e preserva os dados legados. A composição detalhada do modal pertence ao G31. |
| Andamento, Kanban e validação | Lista e conclusão pertencem ao quadro. Refinamento usa os requisitos e a decisão vigente. O despacho lê a prontidão. A execução identifica a tentativa e sua fase. Uma execução validada preserva o estado Kanban. |
| Provedor, modelo, esforço e política | Configuração anterior da demanda fica preservada. O recibo efetivo de continuidade informa a rota e o agente da tentativa. Atribuições e validações vêm dos checkpoints. |
| Execução, console, consumo e custo | O ID de execução é a chave de correlação com G29. O laboratório expõe evidência e progresso. Métricas e custo ficam indisponíveis quando ausentes. O console integral continua sob a autoridade do monitor. |
| Histórico, Cards JSON e conhecimento | Projeção de revisões por família, antes e depois, decisão, commit, caminho alterado, snapshot, contexto e hashes de evidência. Os artefatos privados passam por verificação antes da projeção. Tags e releases dependem da publicação oficial da jornada. |

## Limites

O adaptador pertence ao host Workspace DEV descartável e usa ator sintético vinculado à sessão local. A tabela de Cards continua única. A leitura preserva o histórico legado e as edições utilizam revisão esperada. O quadro de teste executa a seleção original da jornada G24. A composição visual detalhada segue em G31. A homologação visual e o uso em ambiente operacional ficam pendentes. O G30 usou HTTP local, sem abrir navegador ou reiniciar serviços. A matriz serial terminou em 13,1 s. O arquivo de evidências registra o impacto dos seis arquivos e as entradas reutilizadas.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G31 após o fechamento Git.

Base `769b1ff5b50d3563ec7e776a2dd48a6892c22529` na branch `feature/G30`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G30_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G30_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G30_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G30_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G30_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/card-perspectives.mjs`
- `tools/orbit/card-perspectives.test.mjs`
- `tools/orbit/card-workspace.mjs`
- `tools/orbit/feature-goal.mjs`
- `tools/orbit/feature-laboratory.mjs`
- `tools/orbit/feature-workspace.mjs`
