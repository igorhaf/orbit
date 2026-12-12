# Goal de estabilidade da Orbita

**Prioridade atual:** entregar uma versão estável do que já existe, nos produtos ativos, antes de ampliar capacidades.

**Escopo ativo:** Forge, Workspace, Rumo e Gastro Oceânica. Adope, Safdoulas e Suindá continuam preservados e suspensos; não alterar seus diretórios, bancos, plugins ou configurações. Core continua como gate, sem runtime próprio.

## Objetivo desta fase

Consolidar o trabalho já feito em uma versão integrada e previsível da Orbita. Corrigir regressões e incompatibilidades comprovadas, fechar os fluxos usados no dia a dia e registrar evidência objetiva. Não iniciar novas frentes grandes durante esta fase. A especificação ampla que continua depois desta entrega foi preservada integralmente em [docs/project/PROJECT-SPECS-NEXT-PHASE.md](docs/project/PROJECT-SPECS-NEXT-PHASE.md).

Estabilidade significa que os fluxos de aceitação abaixo funcionam de ponta a ponta nos runtimes ativos, que as fontes compartilhadas e projeções concordam, que a compatibilidade Forge → Core está aprovada e que não há falhas conhecidas nos checks dirigidos. Não significa paridade completa com outro produto nem ausência absoluta de defeitos.

## Regras que continuam obrigatórias

- Monorepo único na branch `main`, operação nativa e dados isolados por runtime/produto.
- Workspace é a interface de trabalho, registro de demandas e operações autorizadas; não executa código. Forge é o único executor e fonte de verdade para conciliação. Core é a base limpa e gate, sem runtime ou banco próprios.
- Todo quadro canônico do Workspace pertence a exatamente um projeto de ambiente. Não criar quadros automaticamente nem permitir quadro solto.
- Preservar os cartões híbridos Gestão/Desenvolvimento, suas revisões, proveniência e dados existentes. A atualização de conteúdo usa revisão esperada; não apagar histórico nem inventar versões.
- Preservar os dois modos do console Codex: reconciliar cartões sem executar; ou reconciliar e despachar explicitamente uma demanda elegível ao Forge. A autorização do segundo modo não aprova diff, integração, commit ou deploy.
- Manter autorização, limites de escrita, isolamento entre produtos e segurança dos dados. Não contornar proteção para acelerar validações.
- A arquitetura de IA assistiva, RAG, índices e caches só inicia em produtos que declarem e autorizem essas capacidades. Workspace monitora por telemetria autorizada e não executa IA para monitoramento.
- Não reiniciar serviços, aplicar migrations em bancos de produto, fazer commit, tag, push ou deploy como parte da validação sem uma solicitação específica.

## Critérios de aceite da versão estável

1. `node tools/orbit/cli.mjs shared check` passa sem drift; versões, projeções e locks estão sincronizados.
2. `node scripts/verify-plugin-compatibility.mjs` passa para os quatro runtimes ativos.
3. Forge reconcilia o conjunto ativo; depois `core verify --run` aprova a versão corrente de `@orbit/core-source`. Guardar recibo e hashes usados.
4. Typecheck e suítes dirigidas para os caminhos alterados passam nos runtimes atingidos. A matriz integral dos quatro runtimes roda uma vez no fechamento; evitar repetições sobre as mesmas fontes sem mudança não reduz a cobertura final.
5. Fechar as lacunas funcionais já acordadas: cartão único com Gestão e Desenvolvimento conciliadas nas duas direções; migrar/reconciliar todos os cartões atuais dos quadros e ambientes ativos, inclusive arquivados e internos, sem perda de conteúdo ou histórico nem duplicações; toda execução relevante (cartão, console ou fila) identifica demandas afetadas e registra revisão/proveniência; cards obsoletos são arquivados e permanecem recuperáveis; etiquetas e balões mostram ação, trecho e versão correta.
6. A verificação funcional cobre: login e home; abrir quadros vinculados; editar e revisar Gestão/Desenvolvimento; console Codex em ambos os modos; despacho e estado terminal pelo Forge; recuperação do histórico, logs e abertura do diff em modal; operações essenciais de saúde e inventário; login e fluxo principal de Rumo; prontuário e agenda de Gastro.
7. O console fecha o contrato já solicitado para o fluxo Codex: equivalentes às opções da extensão Visual Studio Code documentadas na matriz de paridade, respeitando capacidades reais do executor; reconciliação sem execução; reconciliação seguida de execução; balões antes da saída ao vivo; replay do histórico; cancelamento; diffs e interações pendentes onde o executor suporta. Funcionalidade indisponível não pode aparecer como ativa.
8. Há zero falhas conhecidas nos fluxos acima. Qualquer falha reproduzível nesses fluxos é corrigida e retestada. Problemas opcionais fora deles são registrados para a fase seguinte, sem mascarar ou declarar como resolvidos.
9. O relatório final lista comandos realmente executados, resultados, fluxos não cobertos, limitações restantes e estado do repositório. Não declarar estabilidade por inferência ou por checks planejados.

## Escopo desta fase

- Integrar e corrigir apenas regressões, incompatibilidades e bugs que impeçam os critérios de aceite.
- Concluir ou desativar com segurança qualquer alteração parcial que afete um fluxo de aceite; opções ainda não homologadas não podem ser anunciadas como disponíveis.
- Preservar a implementação e o histórico já existentes de revisão de cartões, reconciliação, Forge → Core, monitoramento e operação dos produtos ativos.
- Auditar a diferença entre a árvore local e o único repositório Orbita. Não perder, sobrescrever ou distribuir mudanças em repositórios internos.
- Aplicar validação proporcional, sem reduzir a cobertura necessária: para uma mudança pequena, isolada a um componente, executar lint/typecheck e o teste focalizado desse componente; não repetir suítes de runtimes sem alteração. Para uma mudança compartilhada, de contrato, persistência, autorização ou execução, testar o contrato e as projeções realmente afetadas, incluindo integração quando houver banco. Agrupar verificações de compatibilidade e fontes compartilhadas depois de um conjunto coerente de mudanças, não após cada ajuste local. No fechamento, executar uma única rodada de matriz e gate que o impacto realmente exigir. Registrar os checks não executados e por quê.

## Fora desta fase; preservar para a próxima

Somente expansões não necessárias para fechar os comportamentos já pedidos ficam para depois. Nenhuma lacuna funcional acordada, correção encontrada ou dado necessário à aceitação é removido do escopo. O goal completo e seus detalhes estão arquivados em `docs/project/PROJECT-SPECS-NEXT-PHASE.md`.

- Servidores MCP novos, provedores adicionais, handoff para nuvem e modalidades de agente além das opções que a matriz de paridade declara necessárias para o console. Opções prometidas na matriz continuam no escopo; capacidades indisponíveis ficam explicitamente desabilitadas até haver suporte real.
- Interface Git de administração de branches, commits e PRs além do versionamento de cartões, histórico de execução e inspeção do diff em modal exigidos nesta fase.
- Novos produtos e recursos administrativos que não fazem parte das operações existentes: expansão do spider externo, novas integrações, capacidades adicionais de exportação/wiki/Loja e extensões de provisionamento ou pipeline.
- Limpeza ampla de legado sem relação demonstrada com bugs, incompatibilidade ou aceitação. Na fase atual, remover somente código comprovadamente inativo que cause falha ou impeça estabilidade.
- Otimizações arquiteturais adicionais de RAG, cache, custo e multiagentes que não sejam necessárias para a precisão, isolamento e operação já contratados.
- Qualquer trabalho nos produtos suspensos Adope, Safdoulas e Suindá.

## Encerramento desta fase

A fase termina quando todos os critérios de aceite forem demonstrados e o relatório final estiver atualizado. Falhas em critérios de aceite continuam no escopo até serem corrigidas. Itens fora do escopo permanecem listados para retomada, não são marcados como concluídos. A especificação original preservada em `docs/project/PROJECT-SPECS-NEXT-PHASE.md` continua sendo o plano da fase seguinte, com requisitos e decisões anteriores intactos.
