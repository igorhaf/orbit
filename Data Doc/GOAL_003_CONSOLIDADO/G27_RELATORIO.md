# G27 · OPA e Architecture Registry

O Atlas reúne os mapas do Goal 001, a topologia e as versões dos componentes com o histórico dos Cards e as evidências da jornada DEV. A rota autenticada permite explorar relações e comparar capturas por data e ambiente.

T31 passou em laboratório DEV. A matriz original manteve 148 nós, 286 relações e 25 mapas. A composição DEV de referência reuniu 932 nós, 2.206 relações e 30 mapas. Os testes verificaram o vínculo entre quatro Cards e execuções, a candidata Git, a comparação entre ambientes e a separação de versões. O leitor distingue uma observação vencida de uma implantação ativa.

## Fontes e decisões

O adaptador usa a matriz publicada e o layout de grafos do Workspace. Os nós derivados carregam o objeto Git, o pacote e o último commit que alterou a fonte quando presente no histórico consultado. O índice limita a consulta a 60 commits da primeira linha de ancestrais. Origem ausente ou sem revisão observável produz versão desconhecida. O painel apresenta a topologia do checkout local como plano e separa o estado instalado, o observado e o desejado. A comparação verifica versões, contratos e identidades dos arquivos, inclui alterações nas relações e abre os registros causais. A documentação do registro permanece consultável por metadados e vínculos versionados.

O acesso exige sessão de revisor local, código temporário, mesma origem e token do formulário. O host DEV captura apenas os insumos Git fixados e a jornada descartável da própria sessão. A projeção imutável revalida visibilidade na consulta, na comparação e após leitura assíncrona. A habilitação da rota depende da montagem explícita no host de G24. O histórico da jornada associa Goal, quatro Cards, revisões, tentativas, EVR, tags locais e alterações Git dos componentes. A projeção da matriz Forge e Core inclui medidas locais OAM. O ensaio usou a verificação do candidato de G25, sem emitir aprovação operacional.

## Resultados e limites

A suíte T31 executou 8 testes em 30,08 s com uma CPU, incluindo Chromium em 1170 e 360 px e os worktrees privados. A suíte de regressão aprovou 15 testes de OAM e biblioteca de agentes. A tentativa inicial de carregar o teste do quadro em Node puro falhou ao interpretar TypeScript. O comando de G24 com TSX resolveu a carga e validou o mesmo cenário de quadro em PostgreSQL isolado. Foram 24 testes aprovados ao fim da correção. O analisador identificou cinco arquivos de implementação e teste no delta.

A camada de runtime depende de autorização do host e recibos por repositório, destino, ambiente e tempo. Os testes de saúde e instalação injetaram leituras controladas. HOMOLOG e PROD usaram apenas composição Git e destinos declarados, sem atestar disponibilidade ou release ativa. Integração no serviço diário e telemetria operacional seguem sujeitas aos respectivos hosts e à autorização de implantação. Git da jornada e dados dos Cards são de ensaio. O tag local da candidata identifica somente a composição DEV.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G28 após o fechamento Git.

Base `a04ff16577a85bb6f276eaa1d7fbdd801565cdaf` na branch `feature/G27`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G27_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G27_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G27_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G27_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G27_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/atlas-evidence.mjs`
- `tools/orbit/atlas-workspace.mjs`
- `tools/orbit/feature-workspace.mjs`
- `tools/orbit/project-atlas.mjs`
- `tools/orbit/project-atlas.test.mjs`
