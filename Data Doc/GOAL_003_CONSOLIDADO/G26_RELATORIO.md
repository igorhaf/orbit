# G26 · Biblioteca e administração de agentes de desenvolvimento

A jornada de G24 passou a consultar o registro canônico e o ARP para propor, revisar e confirmar equipes. O PostgreSQL preservou definições projetadas, versões e histórico de decisões. O cenário de implantação DEV ligou o agente principal à tentativa de execução e guardou a evidência das duas revisões locais em sequência.

N19 a N22 passaram no Workspace DEV isolado. A prova cobriu oito perfis existentes, registro, edição concorrente, ativação, pausa, autorização e versões por Card. A prévia manual e automática exigiu confirmação e preservou o modelo. A navegação em Chromium cobriu foco, teclado, links e histórico a 360 px. Foram 28 testes aprovados em quatro execuções sequenciais. O navegador registrou zero chamadas externas.

## Registro, publicação e continuidade

O host DEV lê os documentos que o projeto declara em `.orbit/orbit.yaml` pelos serviços ProjectRegistry e AgentRegistry. O arquivo `tools/orbit/agent-library-host.mjs` chama o resolvedor existente. Os oito IDs do registro recebem nomes de papéis vinculados às capacidades disponíveis. BAA usa a especialidade de negócio. TSA usa revisão de contratos. QAA usa o perfil de testes. DSA usa experiência e acessibilidade. As áreas de implementação e revisão complementam a seleção conforme a demanda. Os arquivos de perfil do pacote orientam responsabilidades. Só um documento autorizado e revisado do projeto pode originar um cadastro.

O administrador pode vincular um documento e uma instância revisados, editar o nome de exibição e as tags, ativar ou desativar e consultar os hashes das versões. A atualização exige versão esperada, impressão do documento atual e permissão da operação. A primeira escolha persiste na revisão. A mudança de agente principal exige outra revisão e prévia aceita. A desativação preserva as referências e torna a escolha antiga inelegível. A projeção permite leitura por quadro e ator com dados de capacidade, origem e histórico, filtrando entradas ocultas por ACL. Os documentos de execução são alterados pelo fluxo de engenharia versionado e vinculados ao cadastro por hash.

As instâncias operacionais usam o adaptador PostgresAgentStore. O ensaio armazena um identificador opaco DEV e usa instâncias efêmeras. A definição aprovada, sua versão administrativa, configuração da instância, autorização e roteamento têm identificadores próprios. A rota de contrato conserva o mesmo modelo antes e depois da escolha. A aprovação de G24 registra o agente e a política de resolução. O checkpoint ESM e o recibo EHP conferem a instância e a política do principal. As revisões auxiliares são verificações determinísticas em ordem de confirmação com referência à prova anterior. O ensaio permanece sem execução remota e sem delegação paralela.

## Decisão, impacto e validação

O host projeta a demanda do Card, a revisão e o contexto autorizado. O ARP aplica preferências do quadro, ação, ferramentas elegíveis, política de escopo, disponibilidade, uso anterior e limite de papéis. A equipe depende de aceite humano explícito na interface. O operador dispensou a intervenção pessoal nos ensaios automatizados. Os testes executaram o mesmo contrato de consentimento com dados sintéticos. A projeção indica lacunas e preserva a instância anterior até a revalidação. A revisão do Designer registra uma sugestão de interação, fontes e roteiro de acessibilidade. O histórico guarda o aceite, sem editar o requisito. A autoria completa dos demais papéis pertence a G32. A proposta visual é determinística e limitada à jornada de demonstração.

A execução em loopback usa a sessão autenticada da prévia do Workspace. O adaptador de laboratório aplica RBAC sintético, ferramentas permitidas e testes locais. O caminho operacional ainda depende das portas aprovadas de identidade, política do quadro, disponibilidade, autorização e configuração protegida. A captura de uso exige checkpoint de execução e recibo de continuidade real da fixture. A avaliação foi feita em PostgreSQL privado, Git temporário e Chromium headless. Ela verifica rótulos, foco, navegação e ausência de transbordamento em tela estreita. A validação manual com leitor de tela permanece dispensada.

## Custo e manutenção

Os hashes atuais de dmr.mjs, mpr.mjs e mpr-policy.mjs coincidem com a prova integrada de G22. Essa comparação substitui, nesses três contratos, as referências históricas divergentes de G20. A análise de impacto apontou o serviço e a interface. A regressão seletiva incluiu o quadro G24, a composição G25 e a continuidade G17, além das regras originais de resolução do Core. As funções de prévia, edição, administração e aceite consultam as regras e o contexto sem inferência. A prova não exige modelo pago ou chave de provedor. A disponibilidade e o uso observado decorrem de instâncias e recibos próprios da sessão.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G27 após o fechamento Git.

Base `037cafedc50088cc984778f7661eaca70cf406d6` na branch `feature/G26`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G26_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G26_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G26_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G26_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/agent-library-host.mjs`
- `tools/orbit/agent-library-laboratory.mjs`
- `tools/orbit/agent-library-ui.test.mjs`
- `tools/orbit/agent-library-workspace.mjs`
- `tools/orbit/agent-library.mjs`
- `tools/orbit/agent-library.sql`
- `tools/orbit/agent-library.test.mjs`
- `tools/orbit/feature-laboratory.mjs`
- `tools/orbit/feature-workspace.mjs`
