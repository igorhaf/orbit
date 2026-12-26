# GOAL 004 consolidado | Parecer técnico de integração do GOAL 003

**26/12/2026 · G35 · validado em DEV.** Das 52 etapas, 51 foram validadas e uma reutilizada com validação. Os 111 critérios aplicáveis passaram. A autorização de promoção continua bloqueada. A decisão vale para o corte de código de G34 e os documentos e verificadores de G35. O inventário liga cada etapa à sua prova e conserva a decisão do titular à época.

[Resumo para compartilhar](GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md) · [Índice estruturado](GOAL_003_CONSOLIDADO/G35_REQUIREMENTS_EVIDENCE.json) · [Delta de G35](GOAL_003_CONSOLIDADO/G35_RELATORIO.md) · [Roteiro](GOAL_003_CONSOLIDADO/G35_COMO_TESTAR.md) · [Aceite esperado por ID](../roadmap/MATRIZ_ACEITE.md)

## Origem, alterações e publicação

A referência do GOAL 001 é `ded17d517cd657ca6363ebf0a7b045757d89a8fc`. O recibo B00 registrou `main` em `24b08076219908f3bdfa3a705bb838aa6cc5b319` com 88 caminhos já modificados. As árvores abaixo identificam objetos versionados. Para mudanças locais anteriores à consolidação vale o inventário original. Na entrada de G35, o monorepo estava limpo em `main` e `origin/main` em `7e17f916e2a7975cee0e80b55236409c9d9fb95f`. A worktree adjacente `orbit-g02-dev` seguia em `feature/G02`, `3ca8afea4030ec4913795654a84a06d48f465344`. Ela foi preservada. Os componentes abaixo permanecem nesse monorepo. G35 altera apenas a documentação e as ferramentas do fechamento.

| Componente | Árvore em B00 | Árvore em G34 |
|---|---|---|
| forge/app | 436f904e0d97654ae25a9615f15c27d537a28b94 | 05329b81c330107790a5421ea37dd885541fdc13 |
| workspace/app | 8fcc8ffd66607e337c32f76baec1d4ffa3aa82d5 | 0f5aaead00f29eff193c430b5a9c4c0cbd89fca3 |
| products/gastro-oceanica/app | 20a83685775a60fe7876485ae5ad9be67340a250 | 4b647d9a55582885c22f5b89d2306ee29832cd4d |
| products/rumo/app | c8ec7481a3533feef0d0650ad567f86376160cdf | dfa85e60d8ade8b867f5d9fd5954bd4904161358 |
| packages/orbit-cards | 0b2cf44bd5abd43acd44880eca72f3e1ffc37994 | f2002de6471e9597ad16493ec21cd21199426c08 |
| packages/orbit-core | a2788c45da28883b7e810bb3b620eb5118f1ad39 | c53353d259d54cb10b440eea3a52a9e0447ab8f1 |
| packages/orbit-observability | fade7209c8f282fc6e5b7ee746690cfd6ac5978d | 520c54b1d91aa66f5d249d7ad6584d29fd5feb3a |
| packages/orbit-prompts | 4253af9c543c58d769e3a4c47a586cd2786c686d | 4253af9c543c58d769e3a4c47a586cd2786c686d |
| packages/orbit-ui | 0021ea6fca0237c295ce0e61926743972d1e8a98 | e462ff2e8a504d5a29d1f4d3a3fb68d30e7e0f50 |

O check das cinco fontes comuns retornou `written=false`. Versões conferidas no corte de G35.

- @orbit/core-source 1.19.344 · `packages/orbit-core` · árvore `c53353d259d5`.
- @orbit/ui-source 1.5.8 · `packages/orbit-ui` · árvore `e462ff2e8a50`.
- @orbit/cards-source 1.2.28 · `packages/orbit-cards` · árvore `f2002de6471e`.
- @orbit/observability-source 1.0.73 · `packages/orbit-observability` · árvore `520c54b1d91a`.
- @orbit/prompts-source 1.0.59 · `packages/orbit-prompts` · árvore `4253af9c543c`.

Entre B00 e G34 houve alterações em 1.177 arquivos versionados, incluindo documentação e acervo. Para obter o delta por módulo, use `git diff --name-status 24b08076 7e17f916 -- packages forge workspace products tools scripts`. Consulte `goals[].files` no índice para cada declaração de etapa, incluindo arquivos inspecionados. Use `git log --first-parent --oneline 24b08076..7e17f916` para a sequência de integração. O commit do relatório é obtido com `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G35_CHECKPOINT.json"`. Confirme sua presença com `git branch -r --contains <commit>` após a publicação em main. O próprio recibo não incorpora seu hash Git. G35 não cria tag, branch de ambiente ou release.

## O que mudou desde o GOAL 001

| Escopo | Decisão e prova |
|---|---|
| Base preservada | Grupo, revisão do Card, isolamento de produto, composição por plugin e autorização por ator continuam vigentes. A matriz histórica de 62/67 progrediu para 67 seções, 104 subrequisitos e 22 passos determinísticos. [Síntese](GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md) e [matriz](GOAL_001_COVERAGE_MATRIX.json). |
| Recuperação | P06 distinguiu 29 grupos com 24 nomes e quatro candidatos de relocação pela referência original comum a P07. P16 revalidou cinco consumidores em cada cenário, aceitou o caso seguro e bloqueou o import ambíguo. O reconciliador deixou de exigir o hash obsoleto do checkpoint parcial sem perder a verificação histórica. [P06](GOAL_003_CONSOLIDADO/P06_RELATORIO.md) e [P16](GOAL_003_CONSOLIDADO/P16_RELATORIO.md). |
| Integração e refatoração | N01–N09 cobrem inventário por engenharia reversa, classificação de domínio, ciclos, compatibilidade e comparação funcional. G03 distingue 21 alvos de composição dos quatro ambientes de produto localizados. G07 recusa domínio no Core e G08 preserva a interface. Forge reconcilia o catálogo antes da validação da faixa Core sem plugins de domínio. |
| Fluxos novos | N10–N18 unem Cards a Goal, dependências, aprovação, branch e candidato. N19–N22 cobrem administração com e sem permissão, tags, seleção local e autoria por papel. G25 exercitou dois repositórios alterados e preservou o terceiro. P16 vinculou versão, tag, commit e artefato em homologação e réplica privadas, com quatro consumidores e sete negativas. |
| Correções | G33 preservou namespace da numeração, compatibilidade sem tabela de identidade e política do Bridge. O verificador de imports admite as referências de rota geradas pelo Next na entrada de cada runtime e continua recusando ausências reais. G34 passou a comparar a resolução física com os manifestos e locks. |
| Migrações | 343 correlaciona operações de webhook, 344 as do gateway, 345 recupera migração de credencial, 346 transporta a credencial e 347 fixa a identidade no Workspace. A manutenção local separada usou DEV. P15 observou 190/190 migrações e HTTP 200. Os ensaios de transporte usaram dados sintéticos. G35 não executou DDL. |

## Arquitetura e contratos de manutenção

1. **Card e autorização.** Entidade organizacional, projeto de ambiente, quadro e revisão delimitam o escopo. A revisão de uma demanda registra origem e conteúdo. As projeções de lista, Kanban e detalhe consomem a mesma identidade. A conversão em proposta, a revalidação após edição e o histórico precisam concordar sobre titular e versão. [G04](GOAL_003_CONSOLIDADO/G04_RELATORIO.md), [G30](GOAL_003_CONSOLIDADO/G30_RELATORIO.md), [G31](GOAL_003_CONSOLIDADO/G31_RELATORIO.md) e [G32](GOAL_003_CONSOLIDADO/G32_RELATORIO.md).
2. **Jornada.** O Goal reúne Cards e as dependências, rejeita ciclo, isola acesso, controla critérios e registra falhas. A biblioteca de agentes mantém versões, histórico e aprovação de seleção. A interface apresenta proposta local por campo. Confirmar critérios de negócio precede a proposta técnica. A resolução de referências exige ACL vigente sob o mesmo contexto editorial. [G23](GOAL_003_CONSOLIDADO/G23_RELATORIO.md), [G24](GOAL_003_CONSOLIDADO/G24_RELATORIO.md), [G26](GOAL_003_CONSOLIDADO/G26_RELATORIO.md).
3. **Fila, memória e execução.** A concessão do host vincula checkout, revisão e capacidade. Workspace oferece a demanda e Forge é o executor. Uma quebra de identidade ou perda de lease exige recusa. Revisões de acesso e de contexto invalidam a entrega indevida. PostgreSQL, outbox, Git e índice se conciliam por versão e recibo. O consumidor volta a autorizar cada leitura. A tentativa de reexecução preserva efeito comprovado. [G06](GOAL_003_CONSOLIDADO/G06_RELATORIO.md), [G09](GOAL_003_CONSOLIDADO/G09_RELATORIO.md), [G16](GOAL_003_CONSOLIDADO/G16_RELATORIO.md).
4. **Desenvolvimento e compatibilidade.** A seleção mede o efeito sobre contratos, cobertura, regras e projeções. Um import ambíguo exige revisão. O check deve observar o mesmo candidato em cada consumidor. O gate cruza fontes testadas, staging, identidade e ticket de integração. Forge reconcilia a composição dos plugins. A faixa Core decide em seguida a compatibilidade canônica sem plugins de domínio. Uma regra específica deve ser proposta ao plugin que responde por aquele produto. [G07](GOAL_003_CONSOLIDADO/G07_RELATORIO.md), [G08](GOAL_003_CONSOLIDADO/G08_RELATORIO.md), [G12](GOAL_003_CONSOLIDADO/G12_RELATORIO.md) e [G34](GOAL_003_CONSOLIDADO/G34_RELATORIO.md).
5. **Release e próxima baseline.** A jornada produz branch versionada nos repositórios com mudança, preserva as referências de repositórios intactos e compõe um candidato único. A execução seguinte usa evidência de publicação e recibos de identidade técnica. O manifesto, os objetos Git e os consumidores relevantes fixam o corte. A validação recusa aprovação vencida e substituição do artefato. A prova de laboratório do ensaio DEV foi conservada. [G12](GOAL_003_CONSOLIDADO/G12_RELATORIO.md), [G16](GOAL_003_CONSOLIDADO/G16_RELATORIO.md) e [G25](GOAL_003_CONSOLIDADO/G25_RELATORIO.md).
6. **Aprendizado.** A base de conhecimento distingue fonte, versão, recibo da entrega e decisão de revisão. A autorização depende do corte do ator e do produto. KRs vencidos ficam fora das leituras normais. Uma demanda posterior usa a próxima baseline elegível. Atlas e Portal registram proveniência. O OAM correlaciona eventos, custos e medições permitidas. A telemetria de fallback é local e o modelo de impacto expõe lacunas de evidência. [G27](GOAL_003_CONSOLIDADO/G27_RELATORIO.md), [G28](GOAL_003_CONSOLIDADO/G28_RELATORIO.md) e [G29](GOAL_003_CONSOLIDADO/G29_RELATORIO.md).

### Esquemas, persistência e recuperação

O manifesto está em [roadmap/manifest.json](../roadmap/manifest.json), o checkpoint em [checkpoint.schema.json](../roadmap/checkpoint.schema.json). O índice por dono descreve o conjunto de entradas de origem por hash. O produto grava a autoridade de negócio em banco isolado. Uma execução aplicada guarda revisão, identidade, lease e recibos estruturados. O host mantém referências Git e armazenamento de artefatos por identidade e revisão. Uma fonte de índice continua sujeita à autorização da regra e ao hash da origem. Na retenção em lotes, o checkpoint identifica o último lote confirmado. Em falha dupla, recibo ausente deixa resultado desconhecido. Consultar [P10](Backup%20de%20Documentos/GOAL_003/V4/recibos/P10_RELATORIO.md) e [P11](Backup%20de%20Documentos/GOAL_003/V4/recibos/P11_RELATORIO.md).

Recortes dos objetos de observação do checkpoint e do índice.

```json
{"goal":"G35","status":"validado","next":null}
```

```json
{"progress":{"acceptedSteps":52,"steps":52,"matrixAccepted":111,"matrixTotal":111,"pending":[]}}
```

Para alterar contratos, selecionar o dono canônico e registrar a compatibilidade que o produto precisa preservar. A evolução de banco usa migrations ordenadas e compatíveis com o schema anterior. Aplicar em banco descartável e verificar o número da versão, os dados sintéticos e a reentrada. O reset automatizado fica restrito ao ambiente criado pelo teste. Para serviço, promover pelo pipeline autorizado em cada ambiente, medir a saúde contra o mesmo candidato e manter referência de recuperação. Em rollback revalidar a composição e os dados antes de encerrar o incidente. A reconciliação em G09 preservou a versão dos efeitos e a decisão de retry. Em G33 as oito bases receberam a aplicação real do schema em isolamento.

### Políticas, agentes e desempenho

G20 seleciona a capacidade por autorização, orçamento e política. A qualidade combina o seletor normalizado `(valor − 1) / 99` com parâmetros e evidências locais. A reserva antecede chamada. A quota disponível por conta reduz candidaturas. A volta após erro transitório exige tentativa idempotente e reavaliação de consentimento. Uma autorização anterior não concede acesso a outro provedor. A continuidade preserva aquilo que foi concluído, com recibo e política atuais. A qualificação dos agentes é por versão e papel. A biblioteca usa o histórico de execução autorizado e rejeita associação não permitida. Custos de reserva, consumo observado, deduções e projeção permanecem separados. Consultar [G18](GOAL_003_CONSOLIDADO/G18_RELATORIO.md), [G20](GOAL_003_CONSOLIDADO/G20_RELATORIO.md) e [G26](GOAL_003_CONSOLIDADO/G26_RELATORIO.md).

Em G29 são observadas as associações aplicáveis por execução. Tokens e preços do catálogo são as referências válidas no escopo do contrato e do recibo. Para aferir economia, executar o mesmo corpus, política de acesso e versão de fonte em ambiente autorizado. Comparar a taxa de acerto, o custo medido, o volume de chamadas e a qualidade da prova. As medidas sintéticas ficam identificadas por classe. Uma nova referência de preço implica revalidação de cota.

### Segurança, isolamento e limitações

As vinculações de sessão usam usuário, escopo de produto, Grupo e autorização vigente. Um formulário cuja revisão venceu deve ser recusado antes de escrever. Metadados de ferramenta mantêm versão, tipo, origem e resultado. O produto sem capacidade de IA mantém apenas as primitivas funcionais genéricas. Na consulta de conteúdo contextual, a negociação é explícita, a política limita a fonte e a operação conserva apenas o necessário. Em Forge as operações de Git são autorizadas pela política plana, revisão aprovada e estado do índice. Os fluxos de simulação compartilham a identidade de auditoria, com barreiras de escrita e isolamento de produto. O relatório de versão aponta o comando autorizado para recuperar um fluxo por delta.

O [catálogo de G19](GOAL_003_CONSOLIDADO/G19_RELATORIO.md) fornece ofertas versionadas. Na política [MPR](../tools/orbit/mpr-policy.mjs), w representa o seletor normalizado. Para o mesmo escopo e classe, n resultados verificados têm peso n/(n+8) frente à adequação prévia. Abaixo de oito há incerteza explícita. A utilidade pondera qualidade por w e economia por 1−w e desconta 0,04 × latência e 0,06 × risco. O desempate considera entrada, nível e chave estável. Não se equiparam unidades diferentes sem referência. Mudança de tarifa, conta, permissão ou geração exige nova verificação. Quota de assinatura mede chamadas. Não há tarifa real inferida. O compilador exige todo o bloco obrigatório antes de incluir deltas opcionais. ACL, revisão, fonte, política e identidade limitam o reuso.

Em P15, 32 registros de conhecimento e 70 regras de quatro catálogos foram conferidos. Sete das nove relações tiveram tráfego. As nove passaram isoladas. P16 contou 3, 32, 773 e 3.539 eventos nas janelas sobrepostas de 1, 24, 168 e 720 horas. Não some as janelas. A prova de retenção em sete tabelas usou o limite de 30 dias e preservou 29 sentinelas de domínio. Treze tabelas sem retenção própria e volumes desconhecidos requerem interpretação por origem. O [recibo de P16](GOAL_003_CONSOLIDADO/P16_EVIDENCE.json) delimita a amostra.

## Testes, regressão e limites

A matriz ao fim deste arquivo lista B01–B03, R01–R24, N01–N22, T01–T48 e U01–U14 com modalidade, resultado e responsável. Para reproduzir um caso, encontre o ID em [G33](GOAL_003_CONSOLIDADO/G33_EVIDENCE.json), em `inventory.criteria`. Abra o relatório do titular no inventário e consulte `verification` no checkpoint indicado por `goals[].checkpoint`. Para os caminhos antigos de V4 use `Backup de Documentos/GOAL_003/V4/recibos/` dentro de Data Doc. As referências literais dos recibos originais permanecem históricas. Provas de contrato simuladas, checagens estáticas e execução real têm alcances distintos.

- **T01 e T37.** G33 consolidou 49 titulares e 293 entradas. O laboratório usou PostgreSQL 16.2, Git isolado, API, Chromium, tipagem, lint, oito preparos de esquema e quatro builds. As falhas iniciais de autorização, Git e ferramentas foram tratadas por delta, com nova prova em cópia limpa. Uma opção de teste ficou fora por exigir ativação. Consulte [regressão](GOAL_003_CONSOLIDADO/G33_RELATORIO.md) e [revisão crítica](GOAL_003_CONSOLIDADO/G34_RELATORIO.md). As repetições não somam novos casos.
- **T36 e correlação.** G33 vinculou seis decisões de autoria à revisão 2, uma tentativa e três validações com o mesmo contexto. Uma dependência vencida bloqueou a primeira aprovação. O monitor recuperou 21 eventos, inclusive três restaurações. Em outra execução, cinco componentes foram revalidados e dois reutilizados por destino, com zero chamadas adicionais na janela síncrona. A evidência histórica de P03 associa consultas e eventos, sem comprovar leitura pelo modelo. Preservar os IDs separados. Não inferir custo ou economia global.
- **T38, R23 e R24.** O gerador confere a matriz e os 30 critérios críticos, deriva as vistas do Atlas em DEV e reproduz os relatórios e o índice. Os estados de P16 e G34 foram revalidados por hash. Os arquivos GOAL 004 anteriores estão preservados. O ramo assistido continua parcial. Provedores reais e provas com intervenção do operador ficaram dispensados por decisão expressa e constam como `not_run`.

## Roteiro de verificação funcional e visual

Em DEV isolado use Node 24.20.0, npm 11.19.0, dependências pelo lock e PostgreSQL 16 local com `ORBIT_TEST_PG16_BIN` apontando para seu diretório de binários. Inicie uma demonstração por vez, abra a URL local terminada em `/workspace` e use somente o código efêmero exibido no terminal. Feche com Ctrl+C. Os ensaios de navegador automatizados pertencem à trilha G. A trilha P manteve a restrição de inspeção manual.

| Experiência | Rota ou entrada e ação | Esperado, observado e recibo |
|---|---|---|
| Card, filas e histórico | `node tools/orbit/card-workspace.mjs` imprime a URL da cópia DEV e o código efêmero. Em Workspace → Quadros → Cards, criar e mover, reabrir em duas sessões, salvar a revisão e testar o formulário antigo. | A lista e o quadro devem ter a mesma identidade. Atualização vencida é recusada. Os ensaios passaram via HTTP em [G31 · passos](GOAL_003_CONSOLIDADO/G31_COMO_TESTAR.md). |
| Autoria | Na experiência de Cards, abrir a ação de refinar, confirmar um requisito de negócio e sugerir casos de teste. Revisar e aceitar campos, reler o histórico. | A prévia é editável. A confirmação é por campo, com identificação do ator e do fornecedor local. Em [G32 · passos](GOAL_003_CONSOLIDADO/G32_COMO_TESTAR.md), 36 casos do fluxo autenticado e de regressão passaram. |
| Jornada e agentes | `node tools/orbit/feature-workspace.mjs` e `node tools/orbit/agent-library-workspace.mjs` no DEV, separadamente. Usar tags manuais e automáticas, vincular dois Cards, simular falta de autorização e alterar uma revisão. | Respeitar a ACL na proposta e invalidar o aceite quando a revisão exige. Respostas DEV e motivos em [G24 · passos](GOAL_003_CONSOLIDADO/G24_COMO_TESTAR.md), [G25 · passos](GOAL_003_CONSOLIDADO/G25_COMO_TESTAR.md) e [G26 · passos](GOAL_003_CONSOLIDADO/G26_COMO_TESTAR.md). |
| Versão e composição | No roteiro da jornada, conferir entrega em dois repositórios e o terceiro preservado. Tentar fechar com aprovação antiga apenas na fixture. | O recibo cobre duas cargas, duas tags e quatro revisões. A negação e o novo manifesto são reproduzíveis em [G25 · passos](GOAL_003_CONSOLIDADO/G25_COMO_TESTAR.md). |
| Arquitetura e conhecimento | Abrir Arquitetura no Workspace autorizado e conferir o fluxo de contexto e suas dependências. No Atlas e Portal selecionar a fonte e comparar a prova do corte da tela com a seleção autorizada. | A projeção e os contratos passaram nos ensaios registrados em [G27 · passos](GOAL_003_CONSOLIDADO/G27_COMO_TESTAR.md), [G28 · passos](GOAL_003_CONSOLIDADO/G28_COMO_TESTAR.md) e [P15 · passos](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md). O dashboard informa o que está medido e o que não foi observado. |
| Fontes e produtos | Conferir a composição projetada nos quatro catálogos funcionais, consultar a placa de disponibilidade do produto e simular um consumidor incompatível no ensaio privado. | Cada runtime deve conservar seus plugins físicos, regras e projeções. Incompatibilidade bloqueia o Gate. Conferir [G07 · passos](GOAL_003_CONSOLIDADO/G07_COMO_TESTAR.md), [G12 · passos](GOAL_003_CONSOLIDADO/G12_COMO_TESTAR.md) e [G34 · passos](GOAL_003_CONSOLIDADO/G34_COMO_TESTAR.md). |

Em `/workspace/quadros/jornadas/agentes` filtre a equipe por tag. Em `/workspace/quadros/cards` confira a prévia e a revisão. Em `/workspace/quadros/jornadas` confira a dependência e os critérios. Para as demais telas, inicie separadamente `node tools/orbit/atlas-workspace.mjs`, `node tools/orbit/monitor-workspace.mjs` ou `node tools/orbit/portal-workspace.mjs`. No Atlas, selecione o nó e confira a origem em `/workspace/arquitetura/atlas`. No Monitor, revise fluxo, recuperação e revogação em `/workspace/arquitetura/monitor`. No Portal, procure um registro autorizado em `/workspace/conhecimento` e confira proveniência e versão em [G28](GOAL_003_CONSOLIDADO/G28_RELATORIO.md).

Capturas de Chromium em G33 para comparação visual com o ambiente efêmero
- [BIBLIOTECA](GOAL_003_CONSOLIDADO/G33_BIBLIOTECA.png)
- [DESIGNER](GOAL_003_CONSOLIDADO/G33_DESIGNER.png)
- [JORNADA](GOAL_003_CONSOLIDADO/G33_JORNADA.png)
- [WCX](GOAL_003_CONSOLIDADO/G33_WCX.png)
- [VALIDACAO](GOAL_003_CONSOLIDADO/G33_VALIDACAO.png)
- [ATLAS](GOAL_003_CONSOLIDADO/G33_ATLAS.png)
- [GRG](GOAL_003_CONSOLIDADO/G33_GRG.png)

## Operação dos scripts e CI

Na raiz, em checkout Git completo com a árvore de entrega, usar Python 3 e Node locais. Scripts de consulta são somente leitura salvo a opção explícita de gravação. Se houver delta inesperado, conferir recibos, origem e gates do componente novo. Restaurar a origem confirmada em clone novo antes de atribuir um erro à arquitetura. As suítes anteriores foram selecionadas pela evidência e por hash. Flags do usuário para provedores permanecem ativas.

| Checagem | Comando | Resultado no corte |
|---|---|---|
| Manifesto | `python3 -B scripts/roadmap.py validate` | Valida a estrutura de 52 etapas e 111 IDs. |
| Pacote | `python3 -B scripts/bootstrap.py check` | Arquivos e contratos íntegros no pacote atual. |
| Roteiro e tickets | `python3 -B scripts/test_roadmap.py` e `python3 -B scripts/test_dispatch.py` | Conferem finalidade das dependências e limites de execução em laboratório. |
| Inventário offline | `python3 -B scripts/regression_matrix.py` | A seleção determinística de 49 responsáveis reproduz a composição do recibo G33. T37 é o teste do próprio executor. |
| R23 e ledger | `python3 -B scripts/goal003_closure.py --check` | A detecção padrão é dry-run. --write grava somente o ledger e as seções de inventário entre demarcadores dos dois relatórios. --check retorna código 1 em divergência. Os insumos de G35 fazem parte da decisão agregada e ficam fora do próprio hash de fontes. |
| Projeção | `node tools/orbit/architecture/generate-diagrams.mjs --check-projection` | Fonte e grafo web conferem nas 25 vistas de arquitetura. |
| Cobertura | `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings` | Prova única determinística, IDs separados do ramo assistido e 67 seções validadas. |
| Fontes | `node tools/orbit/cli.mjs shared check` | Cinco pacotes, sem escrita. |
| Conciliação | `node tools/orbit/cli.mjs evolution inventory` | 222 componentes, leitura DEV, autorização negada. |
| Relatórios | `python3 -B scripts/goal003_handoff.py --check` | Recalcula textos, tabelas, árvores, diagramas, links e índice em memória. Falha se houver diferença. |

Use o último comando em CI com histórico Git completo. O modo `--write` restaura somente os três arquivos gerados. Em nova versão, preserve a prova anterior, reveja os modelos de texto em `scripts/goal003_reports` e confira o diff antes de publicar. Se a fonte divergir, volte ao recibo do titular e revalide o delta em isolamento. Para separar tempo, memória e economia, registre segundos e RSS por processo com `/usr/bin/time -f '%e %M'`, compare o mesmo corpus e valide a qualidade antes de atribuir ganho. No corte atual, projeção, cobertura, fontes e inventário levaram 0,09 / 0,29 / 0,42 / 3,76 segundos em série, com pico de 412.264 KiB no inventário.

## O que impede a promoção

1. G12 precisa observar a release estável e o supervisor pela mesma identidade. A passagem de controle requer um recibo autorizado de transição, sem reativar o produto Control descontinuado. Os diagramas retratam também destinos planejados.
2. ACM ainda precisa comprovar estabilidade. Mantenha as contas e ações externas bloqueadas até a revisão das políticas de acesso.
3. O catálogo acusa `gastro-oceanica/alexa-orbit → gastro-oceanica/ai` sem registro. Revisar o manifesto da extensão inativa no Forge, preservar Gastro sem IA e verificar o conjunto em Forge e depois em Core. Reconciliar as 14 divergências de responsabilidade de P15 antes de confiar no PSR global.
4. O Forge local foi recusado pela verificação física de dependências. Há seis links inesperados e duas ausências. Usar um checkout limpo pelo lock, repetir a checagem de G34 e medir a saúde do candidato. O laboratório passou com 732 pacotes e dois links internos por instalação, 105 opcionais ausentes. A prévia consultiva da ferramenta segue sem ADR revisado e provas anexadas. A documentação não aprova a integração ou a promoção.
5. A próxima autorização precisa abranger os destinos e o candidato. Verificar a composição novamente e preservar o artefato anterior e o backup compatível. Se houver falha, interromper a propagação, recuperar o artefato com recibo e revalidar schema, saúde e referências. Nunca atribuir novos códigos aos Cards para simular rollback. Nenhum dado de DEV segue para produção.

## Dicionário, hierarquia e diagramas

O [registro canônico](../workspace/app/apps/web/public/architecture-registry.json) contém 148 nós e 286 relações. Cruze o ID abaixo com responsabilidade, entrada, saída e evidência no fim deste arquivo. Consulte `contracts` para a interface física, `fundamentalRules` para regras e `projectedTo` para projeções. Um traço indica informação ausente ou sem aplicação. A autoridade do código é o módulo fonte. Cada runtime guarda dados em seu banco autorizado. Git responde por versões, o catálogo Forge por contratos de plugin e o host por leases, permissões e execução. Projeções e caches não concedem acesso. O estado de cada nó e o alcance dos testes são independentes. As setas mostram a ordem lógica do mapa, sem presumir tráfego ou implantação.

| ID | Nome | Sigla | Pai | Filhos | Módulo | Versão | Runtime | Fonte | Dependências | Estado |
|---|---|---|---|---|---|---|---|---|---|---|
| core | Orbit Core | — | — | scaffold, validation, plugin_sdk, ports | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src | — | implemented |
| ui | Orbit UI | UI | — | presentation | @orbit/ui-source | 1.5.8 | — | packages/orbit-ui/src | — | implemented |
| cli | Orbit CLI | CLI | — | evals, projection, psr, pce, dsr, mdd, diff, git, oke | Orbit CLI | 1.0.0 | — | tools/orbit/cli.mjs | — | implemented |
| forge | Forge | — | dev | orchestrator, delivery, gate, telemetry, adapters, infrastructure, forge_gateway | dev/api | 1.0.0 | dev | forge/app/apps/api/src/main.ts | — | implemented |
| workspace | Workspace | — | prod | control, oam, api_layer, use_cases, workspace_gateway | prod/api | 1.0.0 | prod | workspace/app/apps/api/src/main.ts | — | implemented |
| scaffold | Core Scaffold | — | core | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/scaffold | knowledge_records | implemented |
| validation | Core Validation | — | core | — | Orbit CLI | 1.0.0 | — | tools/orbit/core-environment.mjs | diff | implemented |
| evals | Evals de agentes, modelos e contexto | — | cli | — | Orbit CLI | 1.0.0 | — | tools/orbit/evals.mjs | — | partial |
| control | Controle administrativo (Workspace) | — | workspace | products | prod/api | 1.0.0 | prod | workspace/app/apps/api/src/plugins/environment-management | — | implemented |
| products | Product Registry | — | control | — | prod/api | 1.0.0 | prod | workspace/app/apps/api/src/plugins/environment-management | — | implemented |
| projection | Source Projection | — | cli | — | Orbit CLI | 1.0.0 | — | tools/orbit/shared.mjs | — | implemented |
| api_supervisor | Supervisor de APIs de desenvolvimento | — | infrastructure | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/dev-watch-core.mjs | — | implemented |
| dev | DEV | — | — | forge | dev/api | 1.0.0 | dev | forge/app | — | implemented |
| prod | PROD | — | — | workspace | prod/api | 1.0.0 | prod | workspace/app | — | implemented |
| plugin_sdk | Plugin SDK / Registry | — | core | core_events | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins | — | implemented |
| plugins | Plugins | — | — | cards, prompt_engine, trello, vault, settings, notifications, spider, google_calendar, google_authorization, microsoft_graph, dropbox, github, gmail, outlook_mail, webhooks, google_drive, alexa_certificate, meta_whatsapp, cloudflare_ready | Pacotes Órbita | manifesto v1 | — | packages | — | implemented |
| cards | Cards Base | — | plugins | workspace_cards, task_cards, market_cards, record_cards, cvm, card_dependencies | @orbit/cards-source | 1.2.28 | — | packages/orbit-cards/src/cards.plugin.ts | — | implemented |
| workspace_cards | Workspace Cards | — | cards | — | @orbit/cards-source | 1.2.28 | — | packages/orbit-cards/src/workspace-cards.plugin.ts | — | implemented |
| task_cards | Rumo Tasks Cards | — | cards | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-task-cards.ts | — | implemented |
| market_cards | Rumo Marketplace Cards | — | cards | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-marketplace-cards.ts | — | implemented |
| record_cards | Record Cards | — | cards | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/record-cards/record-cards.plugin.ts | — | implemented |
| cvm | Card Version Manager | CVM | cards | card_succession, acceptance | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/card-versions.ts | — | partial |
| psr | Project State Registry | PSR | cli | — | Orbit CLI | 1.0.0 | — | tools/orbit/preflight.mjs | — | implemented |
| pce | Project Consistency Engine | PCE | cli | — | @orbit/cards-source | 1.2.28 | — | packages/orbit-cards/src/card-dependency-graph.ts | card_dependencies, diff, knowledge_records, manifest | partial |
| dsr | Desired State Reconciler | DSR | cli | — | Orbit CLI | 1.0.0 | — | tools/orbit/desired-state.mjs | psr, pce, projection | implemented |
| card_dependencies | Cards Dependency Store | — | cards | dependency_snapshot | @orbit/cards-source | 1.2.28 | — | packages/orbit-cards/src/cards-dependencies.ts | — | partial |
| dependency_snapshot | Snapshot transitivo de dependências | — | card_dependencies | — | @orbit/cards-source | 1.2.28 | — | packages/orbit-cards/src/cards-dependencies.ts | card_dependencies | implemented |
| card_succession | Sucessão de demandas | — | cvm | — | @orbit/cards-source | 1.2.28 | — | packages/orbit-cards/src/cards-succession.ts | — | partial |
| pcr | Project Context Registry | PCR | ce | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/project-registry.ts | — | partial |
| ce | Context Engine | CE | orchestrator | pcr, cc, memory, context_retention, discovery_journal, discovery_review, hybrid, manifest, bridge, knowledge_record_host | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/execution/context-builder.ts | — | partial |
| cc | Context Compiler | CC | ce | compactor | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/execution/context-compiler.ts | manifest | implemented |
| memory | Memory Engine | ME | ce | historical_manifest | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/operational-memory.ts | manifest, context_retention | implemented |
| context_retention | Knowledge Retention | — | ce | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/context-retention.ts | — | implemented |
| discovery_journal | Discovery Journal | — | ce | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/discovery-journal-host.ts | manifest, context_retention | implemented |
| discovery_review | Discovery Review | — | ce | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/discovery-review-runtime.ts | discovery_journal | implemented |
| historical_manifest | Manifestos de revisões anteriores | — | memory | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/sql/migrations/160_context_manifests.sql | — | implemented |
| lexical | Lexical Retrieval | — | hybrid | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/knowledge-retrieval.ts | — | implemented |
| semantic | Semantic Retrieval | — | hybrid | embedding_local, embedding_openai | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/ai/knowledge-retrieval.ts | context_retention | implemented |
| hybrid | Hybrid RAG | RAG | ce | lexical, semantic, versioned, graph | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/knowledge-retrieval.ts | — | implemented |
| versioned | Versioned RAG | — | hybrid | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/knowledge-record-host.ts | — | implemented |
| graph | GraphRAG | GraphRAG | hybrid | context_graph | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/knowledge-graph.ts | context_graph | implemented |
| context_graph | Context Graph | — | graph | knowledge_impact | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/knowledge-host.ts | — | implemented |
| knowledge_impact | Impacto de fontes de conhecimento | — | context_graph | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/knowledge-graph.ts | — | implemented |
| index | Indexing Engine | — | oke | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/knowledge-retrieval.ts | — | partial |
| manifest | Context Manifest | — | ce | — | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/execution/context-manifest.ts | — | implemented |
| bridge | Context Bridge | — | ce | mcp | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/execution/context-bridge.ts | — | implemented |
| mcp | MCP Adapter | MCP | bridge | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/codex-context-bridge.ts | — | partial |
| agent_registry | Agent Registry | — | orchestrator | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/project-registry.ts | — | partial |
| arp | Agent Resolution Pipeline | ARP | orchestrator | manual, deterministic, semantic_suggestion, prior_agent, default_agent, agent_authorization, fallback | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/agent-resolution.ts | knowledge_record_host | partial |
| router | Model Router | MR | orchestrator | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/model-router.ts | — | partial |
| budget | Token Budget Manager | TBM | orchestrator | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/token-budget.ts | — | implemented |
| compactor | Context Compactor | CP | cc | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/context-compactor.ts | — | implemented |
| orchestrator | Execution Orchestrator | — | forge | ce, agent_registry, arp, router, budget, registered_collaboration, codex, tools, controlled_recovery | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/execution.service.ts | — | partial |
| prompt_engine | Prompt Engine | — | plugins | operational_agents | dev/api | 1.0.0 | dev | forge/app/apps/api/src/plugins/ai/prompt-sessions.ts | — | partial |
| registered_collaboration | Colaboração registrada | — | orchestrator | — | @orbit/prompts-source | 1.0.59 | — | packages/orbit-prompts/src/card-prompt-collaboration.ts | agent_registry, budget, router, manifest, codex | implemented |
| delivery | Delivery Pipeline | — | forge | independent_validation, tests_evidence | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/delivery-run.ts | — | partial |
| codex | Codex Bridge | CB | orchestrator | — | dev/api | 1.0.0 | dev | forge/app/apps/api/src/plugins/codex-ide | — | implemented |
| tools | Local Tool Executor | LTE | orchestrator | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/local-tool-executor.ts | — | implemented |
| mdd | Model-Driven Development | MDD | cli | — | Orbit CLI | 1.0.0 | — | tools/orbit/domain-model.mjs | plugin_sdk, tools | implemented |
| diff | Diff Analyzer | DA | cli | — | Orbit CLI | 1.0.0 | — | tools/orbit/diff-analysis.mjs | knowledge_records | partial |
| gate | Integration Gate | IG | forge | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/git/integration-gate.ts | pce, knowledge_records | partial |
| git | Git / Releases | — | cli | github_actions, gitlab_ci, bamboo | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/git/git.plugin.ts | — | implemented |
| kr | Knowledge Reconciliation | KR | oke | knowledge_records | Orbit CLI | 1.0.0 | — | tools/orbit/knowledge-reconciliation.mjs | — | partial |
| knowledge_records | Registros versionados de conhecimento | — | kr | — | Orbit CLI | 1.0.0 | — | tools/orbit/knowledge-reconciliation.mjs | — | implemented |
| knowledge_record_host | Recuperação de registros no contexto | — | ce | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/knowledge-record-host.ts | knowledge_records | implemented |
| oke | Orbita Knowledge Engine | OKE | cli | index, kr, architecture, knowledge_bank | Orbit CLI | 1.0.0 | — | tools/orbit/knowledge.mjs | — | partial |
| architecture | Architecture Registry | — | oke | — | Orbit CLI | 1.0.0 | — | tools/orbit/architecture/registry.mjs | knowledge_records | partial |
| telemetry | Telemetry Engine | — | forge | workspace_remote_runs, workspace_native_runs, rumo_native_runs, gastro_native_runs, monitored_components, metrics, integration_collector | dev/api | 1.0.0 | dev | forge/app/apps/api/src/architecture-observability.ts | — | partial |
| integration_collector | Coletor de integrações | — | telemetry | — | @orbit/observability-source | 1.0.73 | — | packages/orbit-observability/src/integration-observation-collector.ts | — | implemented |
| google_calendar | Google Calendar | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/calendar/google-calendar.plugin.ts | — | implemented |
| google_authorization | Autorização Google | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/google/credentials.ts | — | implemented |
| microsoft_graph | Microsoft Graph | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/calendar/microsoft-graph.ts | — | implemented |
| dropbox | Dropbox | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/dropbox/dropbox.client.ts | — | implemented |
| github | GitHub | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/github/github.client.ts | — | implemented |
| gmail | Gmail | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/mail/connection-client.ts | — | implemented |
| outlook_mail | Outlook Mail | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/mail/connection-client.ts | — | implemented |
| webhooks | Webhooks | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/webhook-delivery.ts | — | implemented |
| google_drive | Google Drive | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/google/drive-backup.plugin.ts | — | implemented |
| github_actions | GitHub Actions | — | git | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/git/pipeline.ts | — | implemented |
| gitlab_ci | GitLab CI | — | git | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/git/pipeline.ts | — | implemented |
| bamboo | Bamboo | — | git | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/git/pipeline.ts | — | implemented |
| alexa_certificate | Certificados Alexa | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/alexa-orbit/security.ts | — | implemented |
| meta_whatsapp | Meta WhatsApp | — | plugins | — | @orbit/prompts-source | 1.0.59 | rumo | packages/orbit-prompts/src/plugins/meta-whatsapp-assistant/meta-whatsapp-assistant.plugin.ts | — | implemented |
| usda_fooddata | USDA FoodData Central | — | rumo_nutrition | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/infrastructure/rumo-nutrition.ts | — | implemented |
| embedding_local | Embeddings locais | — | semantic | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/ai/embeddings.ts | — | implemented |
| embedding_openai | Embeddings OpenAI | — | semantic | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/ai/embeddings.ts | — | implemented |
| forge_gateway | Gateway de execução Forge | — | forge | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/forge-run-service-client.ts | — | implemented |
| workspace_gateway | Gateway de execução Workspace | — | workspace | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/forge-run-service-client.ts | — | implemented |
| cloudflare_ready | Disponibilidade Cloudflared | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/cloudflare-tunnel/cloudflared-adapter.ts | — | implemented |
| workspace_remote_runs | Execuções remotas do Workspace | — | telemetry | — | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/execution/workspace-run-repository.ts | — | partial |
| workspace_native_runs | Execuções locais do Workspace | — | telemetry | — | prod/api | 1.0.0 | prod | workspace/app/apps/api/src/workspace-native-observability.ts | — | partial |
| rumo_native_runs | Execuções locais do Rumo | — | telemetry | — | @orbit/observability-source | 1.0.73 | rumo | packages/orbit-observability/src/product-native-observability.ts | — | partial |
| gastro_native_runs | Execuções locais do Gastro | — | telemetry | — | @orbit/observability-source | 1.0.73 | gastro-oceanica | packages/orbit-observability/src/product-native-observability.ts | — | partial |
| oam | Orbita Architecture Monitor | OAM | workspace | dashboard, structural_view, operational_view | prod/web | 1.0.0 | prod | workspace/app/apps/web/plugins/environment-management/ArchitectureMapPage.tsx | architecture, telemetry | partial |
| dashboard | Dashboard | — | oam | — | @orbit/ui-source | 1.5.8 | — | packages/orbit-ui/src/components/product-operations-panel.tsx | — | implemented |
| gastro | Gastro Oceânica | — | — | domain | gastro-oceanica/api | 1.0.0 | gastro-oceanica | products/gastro-oceanica/app | — | implemented |
| rumo | Rumo | — | — | rumo_calendar, rumo_notebooks, rumo_planner, rumo_tasks, rumo_marketplace, rumo_nutrition, rumo_finance | rumo/api | 1.0.0 | rumo | products/rumo/app | — | implemented |
| trello | Trello | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/trello | cards, external | implemented |
| olx | Rumo OLX | — | rumo_marketplace | olx_controller, olx_ledger, olx_worker, olx_chat, olx_oauth, olx_official | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx | — | partial |
| postgres | PostgreSQL | — | — | — | dev/api | 1.0.0 | dev | forge/app/apps/api/sql/migrations | — | implemented |
| external | Serviços externos | — | — | — | dev/api | 1.0.0 | dev | forge/app/apps/api/src/plugins | — | implemented |
| presentation | Apresentação Next.js / React | — | ui | — | prod/web | 1.0.0 | prod | workspace/app/apps/web/app | — | partial |
| api_layer | API NestJS | — | workspace | — | prod/api | 1.0.0 | prod | workspace/app/apps/api/src/main.ts | — | implemented |
| use_cases | Aplicação / casos de uso | — | workspace | — | prod/api | 1.0.0 | prod | workspace/app/apps/api/src | — | partial |
| domain | Domínio / regras de negócio | — | gastro | — | gastro-oceanica/api | 1.0.0 | gastro-oceanica | products/gastro-oceanica/app/apps/api/src | — | partial |
| ports | Portas e contratos públicos | — | core | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/contract.ts | — | partial |
| adapters | Adaptadores | — | forge | — | dev/api | 1.0.0 | dev | forge/app/apps/api/src | — | partial |
| infrastructure | Infraestrutura | — | forge | api_supervisor | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/db.ts | — | partial |
| manual | Seleção manual | — | arp | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/agent-resolution.ts | — | partial |
| deterministic | Regras determinísticas | — | arp | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/agent-resolution-policy.ts | — | partial |
| semantic_suggestion | Sugestão semântica | — | arp | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/ai/agent-suggestion.ts | — | partial |
| prior_agent | Agente da versão anterior | — | arp | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/execution.service.ts | — | partial |
| default_agent | Padrão da plataforma / quadro | — | arp | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/agent-resolution-policy.ts | — | partial |
| agent_authorization | Agente cadastrado e autorizado | — | arp | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/agent-resolution.ts | — | partial |
| fallback | Fallback ou intervenção | — | arp | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/execution-recovery.ts | — | partial |
| independent_validation | Validação independente | — | delivery | — | Orbit CLI | 1.0.0 | — | tools/orbit/verify.mjs | — | partial |
| controlled_recovery | Recuperação controlada | — | orchestrator | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/execution/execution-recovery.ts | — | implemented |
| acceptance | Card e critérios de aceite | — | cvm | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/card-versions.ts | — | partial |
| tests_evidence | Testes e evidências | — | delivery | — | Orbit CLI | 1.0.0 | — | tools/orbit/verify.mjs | — | implemented |
| knowledge_bank | Banco de conhecimento OKE | — | oke | — | Orbit CLI | 1.0.0 | — | tools/orbit/knowledge-bank.mjs | — | implemented |
| core_events | Contratos de eventos do Core | — | plugin_sdk | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/contract.ts | — | partial |
| monitored_components | Componentes monitorados | — | telemetry | — | dev/api | 1.0.0 | dev | forge/app/apps/api/src | — | partial |
| metrics | Agregação de métricas | — | telemetry | — | dev/api | 1.0.0 | dev | forge/app/apps/api/src/architecture-observability.ts | telemetry | partial |
| structural_view | Visão estrutural | — | oam | — | prod/web | 1.0.0 | prod | workspace/app/apps/web/plugins/environment-management/ArchitectureRegistryPanel.tsx | architecture | partial |
| operational_view | Visão operacional | — | oam | — | prod/web | 1.0.0 | prod | workspace/app/apps/web/plugins/environment-management/ArchitectureMapPage.tsx | telemetry | partial |
| vault | Vault | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/vault/vault.plugin.ts | — | implemented |
| settings | Settings | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/plugins/settings.ts | — | implemented |
| notifications | Notifications | — | plugins | — | @orbit/core-source | 1.19.344 | — | packages/orbit-core/src/application/notification-delivery.ts | — | implemented |
| spider | External Project Spider | — | plugins | — | dev/api | 1.0.0 | dev | forge/app/apps/api/src/plugins/external-project-spider | — | partial |
| rumo_calendar | Calendário Rumo | — | rumo | — | @orbit/core-source | 1.19.344 | rumo | packages/orbit-core/src/calendar/calendar.service.ts | — | implemented |
| rumo_notebooks | Cadernos Rumo | — | rumo | — | @orbit/core-source | 1.19.344 | rumo | packages/orbit-core/src/plugins/notebooks.ts | — | implemented |
| rumo_planner | Planejador Rumo | — | rumo | — | @orbit/core-source | 1.19.344 | rumo | packages/orbit-core/src/planner/planner.plugin.ts | — | partial |
| rumo_tasks | Tasks Rumo | — | rumo | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-task-cards.ts | — | implemented |
| rumo_marketplace | Marketplace Rumo | — | rumo | olx | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-marketplace-cards.ts | — | implemented |
| operational_agents | Agentes operacionais | — | prompt_engine | — | @orbit/prompts-source | 1.0.59 | — | packages/orbit-prompts/src/operational-agents.ts | — | implemented |
| rumo_nutrition | Agente nutricional | — | rumo | usda_fooddata | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-nutrition.ts | — | partial |
| rumo_finance | Pluggy / finanças | — | rumo | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/pluggy-client.ts | — | partial |
| olx_controller | Rumo OLX Controller | — | olx | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/rumo-olx.controller.ts | — | partial |
| olx_ledger | Operation Ledger | — | olx | olx_snapshot | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts | — | partial |
| olx_worker | OLX Worker | — | olx | olx_browser, olx_https | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/worker.ts | — | partial |
| olx_browser | Browser Adapter | — | olx_worker | olx_session | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/browser-adapter.ts | — | partial |
| olx_session | Sessão cifrada | — | olx_browser | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.ts | — | partial |
| olx_https | Spider HTTPS | — | olx_worker | — | @orbit/core-source | 1.19.344 | dev | packages/orbit-core/src/plugins/external-project-spider/secure-web-request.ts | — | partial |
| olx_snapshot | Snapshot externo | — | olx_ledger | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts | — | partial |
| olx_chat | Chat Service | — | olx | olx_webhook | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/chat-service.ts | — | partial |
| olx_oauth | OAuth OLX | — | olx | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/api-connection.ts | — | partial |
| olx_webhook | Webhook OLX | — | olx_chat | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/chat-service.ts | — | partial |
| olx_official | API oficial OLX | — | olx | — | rumo/api | 1.0.0 | rumo | products/rumo/app/apps/api/src/plugins/rumo-olx/olx-client.ts | — | partial |

### Complementos do Atlas no commit de G34

| ID | Contrato | Pai | Entradas | Saídas | Fonte | Camada |
|---|---|---|---|---|---|---|
| journey | Contrato G24 · Jornada de funcionalidade | workspace_cards | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/feature-goal.mjs, Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json | implementado |
| feature_approval | Contrato G24 · Escopo e contrato por origem | journey | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/feature-plan.mjs, Data Doc/GOAL_003_CONSOLIDADO/G24_EVIDENCE.json | validado |
| candidate | Contrato G25 · Manifesto de entrega | git | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/feature-release.mjs, Data Doc/GOAL_003_CONSOLIDADO/G25_EVIDENCE.json | implementado |
| global_gate | Contrato G12 · Conciliação global de releases | gate | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/global-reconciliation.mjs | implementado |
| catalog_dev | Contrato G26 · Biblioteca de engenharia | agent_registry | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/agent-library.mjs, Data Doc/GOAL_003_CONSOLIDADO/G26_EVIDENCE.json | implementado |
| evr | Contrato G13 · Recibo de execução do Card | versioned | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/cards-json.mjs | validado |
| continuity | Contrato G17 · Identidade por tentativa | arp | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/agent-continuity.mjs | validado |
| reconciliation | Contrato G23 · Revisão de conhecimento | oke | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/knowledge-reconciliation.mjs, Data Doc/GOAL_003_CONSOLIDADO/G23_EVIDENCE.json | validado |
| atlas | Contrato G27 · Atlas dinâmico do projeto | architecture | Vínculos de escopo, versões e permissões | Projeção versionada e evidências | tools/orbit/project-atlas.mjs | implementado |

#### oam-1 · Produtos e fundação

```mermaid
flowchart LR
  n_core["Orbit Core (core)"]
  n_ui["Orbit UI (ui)"]
  n_workspace["Workspace (workspace)"]
  n_forge["Forge (forge)"]
  n_control["Controle administrativo (Workspace) (control)"]
  n_products["Product Registry (products)"]
  n_plugin_sdk["Plugin SDK / Registry (plugin_sdk)"]
  n_plugins["Plugins (plugins)"]
  n_core --> n_ui --> n_workspace --> n_forge --> n_control --> n_products
  n_core --> n_plugin_sdk --> n_plugins
```

#### oam-2 · Bases, ambientes e reversão

```mermaid
flowchart LR
  n_git["Git / Releases (git)"]
  n_candidate["Manifesto de entrega (candidate)"]
  n_global_gate["Conciliação global de releases (global_gate)"]
  n_gate["Integration Gate (gate)"]
  n_controlled_recovery["Recuperação controlada (controlled_recovery)"]
  n_dev["DEV (dev)"]
  n_forge["Forge (forge)"]
  n_control["Controle administrativo (Workspace) (control)"]
  n_prod["PROD (prod)"]
  n_workspace["Workspace (workspace)"]
  n_git --> n_candidate --> n_global_gate --> n_gate --> n_controlled_recovery
  n_dev --> n_forge --> n_control --> n_prod --> n_workspace
```

#### oam-3 · Evolução da plataforma

```mermaid
flowchart LR
  n_workspace_cards["Workspace Cards (workspace_cards)"]
  n_journey["Jornada de funcionalidade (journey)"]
  n_forge["Forge (forge)"]
  n_git["Git / Releases (git)"]
  n_validation["Core Validation (validation)"]
  n_core["Orbit Core (core)"]
  n_global_gate["Conciliação global de releases (global_gate)"]
  n_control["Controle administrativo (Workspace) (control)"]
  n_workspace["Workspace (workspace)"]
  n_workspace_cards --> n_journey --> n_forge --> n_git --> n_validation --> n_core
  n_global_gate --> n_control --> n_workspace
```

#### oam-4 · Supervisão e inspeção

```mermaid
flowchart LR
  n_control["Controle administrativo (Workspace) (control)"]
  n_api_supervisor["Supervisor de APIs de desenvolvimento (api_supervisor)"]
  n_workspace["Workspace (workspace)"]
  n_forge["Forge (forge)"]
  n_core_events["Contratos de eventos do Core (core_events)"]
  n_monitored_components["Componentes monitorados (monitored_components)"]
  n_control --> n_api_supervisor --> n_workspace --> n_forge
  n_control --> n_core_events --> n_monitored_components
```

#### oam-5 · Cards, versões e autoria

```mermaid
flowchart LR
  n_workspace_cards["Workspace Cards (workspace_cards)"]
  n_cvm["Card Version Manager (cvm)"]
  n_pcr["Project Context Registry (pcr)"]
  n_git["Git / Releases (git)"]
  n_journey["Jornada de funcionalidade (journey)"]
  n_evr["Recibo de execução do Card (evr)"]
  n_card_succession["Sucessão de demandas (card_succession)"]
  n_workspace_cards --> n_cvm --> n_pcr --> n_git --> n_journey --> n_evr
  n_workspace_cards --> n_card_succession
```

#### oam-6 · Dados operacionais e projeções

```mermaid
flowchart LR
  n_postgres["PostgreSQL (postgres)"]
  n_core_events["Contratos de eventos do Core (core_events)"]
  n_projection["Source Projection (projection)"]
  n_record_cards["Record Cards (record_cards)"]
  n_memory["Memory Engine (memory)"]
  n_postgres --> n_core_events --> n_projection
  n_record_cards --> n_postgres --> n_memory
```

#### oam-7 · Contexto e invalidação

```mermaid
flowchart LR
  n_pcr["Project Context Registry (pcr)"]
  n_ce["Context Engine (ce)"]
  n_cc["Context Compiler (cc)"]
  n_memory["Memory Engine (memory)"]
  n_context_retention["Knowledge Retention (context_retention)"]
  n_lexical["Lexical Retrieval (lexical)"]
  n_hybrid["Hybrid RAG (hybrid)"]
  n_versioned["Versioned RAG (versioned)"]
  n_context_graph["Context Graph (context_graph)"]
  n_graph["GraphRAG (graph)"]
  n_knowledge_impact["Impacto de fontes de conhecimento (knowledge_impact)"]
  n_index["Indexing Engine (index)"]
  n_pcr --> n_ce --> n_cc --> n_memory --> n_context_retention
  n_lexical --> n_hybrid --> n_versioned --> n_context_graph
  n_graph --> n_knowledge_impact --> n_index
```

#### oam-8 · Agentes e cooperação

```mermaid
flowchart LR
  n_agent_registry["Agent Registry (agent_registry)"]
  n_catalog_dev["Biblioteca de engenharia (catalog_dev)"]
  n_arp["Agent Resolution Pipeline (arp)"]
  n_agent_authorization["Agente cadastrado e autorizado (agent_authorization)"]
  n_orchestrator["Execution Orchestrator (orchestrator)"]
  n_continuity["Identidade por tentativa (continuity)"]
  n_registered_collaboration["Colaboração registrada (registered_collaboration)"]
  n_delivery["Delivery Pipeline (delivery)"]
  n_agent_registry --> n_catalog_dev --> n_arp --> n_agent_authorization --> n_orchestrator
  n_continuity --> n_registered_collaboration --> n_delivery
```

#### oam-9 · Integrações de IA

```mermaid
flowchart LR
  n_forge["Forge (forge)"]
  n_router["Model Router (router)"]
  n_delivery["Delivery Pipeline (delivery)"]
  n_codex["Codex Bridge (codex)"]
  n_tools["Local Tool Executor (tools)"]
  n_mcp["MCP Adapter (mcp)"]
  n_projection["Source Projection (projection)"]
  n_integration_collector["Coletor de integrações (integration_collector)"]
  n_forge --> n_router --> n_delivery --> n_codex
  n_router --> n_tools --> n_mcp
  n_projection --> n_integration_collector
```

#### oam-10 · Modelo e orçamento

```mermaid
flowchart LR
  n_router["Model Router (router)"]
  n_budget["Token Budget Manager (budget)"]
  n_compactor["Context Compactor (compactor)"]
  n_fallback["Fallback ou intervenção (fallback)"]
  n_agent_authorization["Agente cadastrado e autorizado (agent_authorization)"]
  n_independent_validation["Validação independente (independent_validation)"]
  n_router --> n_budget --> n_compactor --> n_fallback
  n_agent_authorization --> n_independent_validation
```

#### oam-11 · Avaliação e aprendizagem

```mermaid
flowchart LR
  n_evr["Recibo de execução do Card (evr)"]
  n_evals["Evals de agentes, modelos e contexto (evals)"]
  n_acceptance["Card e critérios de aceite (acceptance)"]
  n_tests_evidence["Testes e evidências (tests_evidence)"]
  n_discovery_journal["Discovery Journal (discovery_journal)"]
  n_discovery_review["Discovery Review (discovery_review)"]
  n_knowledge_bank["Banco de conhecimento OKE (knowledge_bank)"]
  n_evr --> n_evals --> n_acceptance --> n_tests_evidence
  n_discovery_journal --> n_discovery_review --> n_knowledge_bank
```

#### oam-12 · Conhecimento e portal

```mermaid
flowchart LR
  n_knowledge_records["Registros versionados de conhecimento (knowledge_records)"]
  n_oke["Orbita Knowledge Engine (oke)"]
  n_reconciliation["Revisão de conhecimento (reconciliation)"]
  n_atlas["Atlas dinâmico do projeto (atlas)"]
  n_manifest["Context Manifest (manifest)"]
  n_index["Indexing Engine (index)"]
  n_knowledge_records --> n_oke --> n_reconciliation --> n_atlas
  n_manifest --> n_index --> n_oke
```

#### oam-13 · Execução e validação

```mermaid
flowchart LR
  n_orchestrator["Execution Orchestrator (orchestrator)"]
  n_forge["Forge (forge)"]
  n_validation["Core Validation (validation)"]
  n_gate["Integration Gate (gate)"]
  n_global_gate["Conciliação global de releases (global_gate)"]
  n_independent_validation["Validação independente (independent_validation)"]
  n_acceptance["Card e critérios de aceite (acceptance)"]
  n_controlled_recovery["Recuperação controlada (controlled_recovery)"]
  n_orchestrator --> n_forge --> n_validation --> n_gate --> n_global_gate
  n_independent_validation --> n_acceptance --> n_controlled_recovery
```

#### oam-14 · Monitor de arquitetura

```mermaid
flowchart LR
  n_core_events["Contratos de eventos do Core (core_events)"]
  n_monitored_components["Componentes monitorados (monitored_components)"]
  n_telemetry["Telemetry Engine (telemetry)"]
  n_metrics["Agregação de métricas (metrics)"]
  n_oam["Orbita Architecture Monitor (oam)"]
  n_dashboard["Dashboard (dashboard)"]
  n_structural_view["Visão estrutural (structural_view)"]
  n_operational_view["Visão operacional (operational_view)"]
  n_core_events --> n_monitored_components --> n_telemetry --> n_metrics --> n_oam --> n_dashboard
  n_structural_view --> n_operational_view --> n_oam
```

#### oam-15 · Card até a próxima execução

```mermaid
flowchart LR
  n_workspace_cards["Workspace Cards (workspace_cards)"]
  n_ce["Context Engine (ce)"]
  n_cc["Context Compiler (cc)"]
  n_orchestrator["Execution Orchestrator (orchestrator)"]
  n_forge["Forge (forge)"]
  n_gate["Integration Gate (gate)"]
  n_git["Git / Releases (git)"]
  n_candidate["Manifesto de entrega (candidate)"]
  n_global_gate["Conciliação global de releases (global_gate)"]
  n_control["Controle administrativo (Workspace) (control)"]
  n_projection["Source Projection (projection)"]
  n_knowledge_records["Registros versionados de conhecimento (knowledge_records)"]
  n_oke["Orbita Knowledge Engine (oke)"]
  n_workspace_cards --> n_ce --> n_cc --> n_orchestrator --> n_forge --> n_gate --> n_git
  n_candidate --> n_global_gate --> n_control --> n_projection
  n_knowledge_records --> n_oke --> n_cc
```

## Inventário determinístico por etapa

Os nomes de etapas apontam para os relatórios dos responsáveis. O hash é o commit que registrou o recibo. No acervo histórico, pode corresponder à consolidação.

| Etapa | Entrega e evidência | Estado | Registro Git |
|---|---|---|---|
| B00 | [Preparar, reparar e validar o pacote completo e a continuidade](Backup%20de%20Documentos/GOAL_003/V4/recibos/B00_RELATORIO.md) | validado | `9975e6c872` |
| P01 | [Conciliar o registro pendente](Backup%20de%20Documentos/GOAL_003/V4/recibos/P01_RELATORIO.md) | validado | `9975e6c872` |
| P02 | [Diagnosticar a consulta lexical MCP](Backup%20de%20Documentos/GOAL_003/V4/recibos/P02_RELATORIO.md) | reutilizado_validado | `9975e6c872` |
| P03 | [Validar o caminho assistido após P02](Backup%20de%20Documentos/GOAL_003/V4/recibos/P03_RELATORIO.md) | validado | `9975e6c872` |
| P04 | [Resolver módulos no Diff Analyzer](Backup%20de%20Documentos/GOAL_003/V4/recibos/P04_RELATORIO.md) | validado | `9975e6c872` |
| P05 | [Analisar efeitos e contratos](Backup%20de%20Documentos/GOAL_003/V4/recibos/P05_RELATORIO.md) | validado | `9975e6c872` |
| P06 | [Revisar os grupos de identidade visual](GOAL_003_CONSOLIDADO/P06_RELATORIO.md) | validado | `c6a43b384b` |
| P07 | [Integrar o resultado do Diff Analyzer](GOAL_003_CONSOLIDADO/P07_RELATORIO.md) | validado | `5ae4b6e1d6` |
| P08 | [Correlacionar operações assíncronas](Backup%20de%20Documentos/GOAL_003/V4/recibos/P08_RELATORIO.md) | validado | `9975e6c872` |
| P09 | [Medir recursos externos e GPU](Backup%20de%20Documentos/GOAL_003/V4/recibos/P09_RELATORIO.md) | validado | `9975e6c872` |
| P10 | [Completar a retenção de telemetria](Backup%20de%20Documentos/GOAL_003/V4/recibos/P10_RELATORIO.md) | validado | `9975e6c872` |
| P11 | [Validar falhas e recuperação](Backup%20de%20Documentos/GOAL_003/V4/recibos/P11_RELATORIO.md) | validado | `9975e6c872` |
| P12 | [Verificar gateways e Cloudflared](Backup%20de%20Documentos/GOAL_003/V4/recibos/P12_RELATORIO.md) | validado | `9975e6c872` |
| P13 | [Verificar o transporte de migração de credenciais](Backup%20de%20Documentos/GOAL_003/V4/recibos/P13_RELATORIO.md) | validado | `9975e6c872` |
| P14 | [Verificar Rumo e OLX](GOAL_003_CONSOLIDADO/P14_RELATORIO.md) | validado | `ac80499f1f` |
| P15 | [Revalidar arquitetura e produtos](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) | validado | `6bac3089c4` |
| P16 | [Consolidar e decidir o encerramento](GOAL_003_CONSOLIDADO/P16_RELATORIO.md) | validado | `6e91046f59` |
| G01 | [Baseline, inventário e ferramentas de checkpoint](Backup%20de%20Documentos/GOAL_003/V4/recibos/G01_RELATORIO.md) | validado | `9975e6c872` |
| G02 | [Topologia DEV/HOMOLOG/PROD e repositórios](Backup%20de%20Documentos/GOAL_003/V4/recibos/G02_RELATORIO.md) | validado | `9975e6c872` |
| G03 | [Engenharia reversa determinística de todos os ambientes](GOAL_003_CONSOLIDADO/G03_RELATORIO.md) | validado | `55e89dc51e` |
| G04 | [Identidade global e numeração dos Cards](GOAL_003_CONSOLIDADO/G04_RELATORIO.md) | validado | `27dbbc8b39` |
| G05 | [GVM: commits, tags, versões e manifests Git](GOAL_003_CONSOLIDADO/G05_RELATORIO.md) | validado | `80f89e58e6` |
| G06 | [Contratos compartilhados, conciliação e segurança base](GOAL_003_CONSOLIDADO/G06_RELATORIO.md) | validado | `50ceeac2fd` |
| G07 | [Forge/Core: contratos de extensão e gate de valor](GOAL_003_CONSOLIDADO/G07_RELATORIO.md) | validado | `45b9967102` |
| G08 | [Refatoração incremental do Forge e isolamento de extensões](GOAL_003_CONSOLIDADO/G08_RELATORIO.md) | validado | `fca4a4749d` |
| G09 | [UCS, schemas, outbox e consistência entre fontes](GOAL_003_CONSOLIDADO/G09_RELATORIO.md) | validado | `e5bc844b0c` |
| G10 | [Baseline, SEE e autoevolução isolada](GOAL_003_CONSOLIDADO/G10_RELATORIO.md) | validado | `d7e69d6c13` |
| G11 | [CONTROL supervisor e BIOS visual independente](GOAL_003_CONSOLIDADO/G11_RELATORIO.md) | validado | `2b3beab48e` |
| G12 | [GRG: promoção global determinística e incremental](GOAL_003_CONSOLIDADO/G12_RELATORIO.md) | validado | `f70312d1ec` |
| G13 | [Cards JSON, EVR e artefatos por execução](GOAL_003_CONSOLIDADO/G13_RELATORIO.md) | validado | `e777f67d5b` |
| G14 | [Comparador de JSON em árvore e histórico visual](GOAL_003_CONSOLIDADO/G14_RELATORIO.md) | validado | `c87fe6b44d` |
| G15 | [Contexto opcional, HCE e ciclo de autoridade do conhecimento](GOAL_003_CONSOLIDADO/G15_RELATORIO.md) | validado | `ffb636183e` |
| G16 | [ESM, handoff e conclusão baseada em evidências](GOAL_003_CONSOLIDADO/G16_RELATORIO.md) | validado | `4afe970890` |
| G17 | [Agentes, instâncias, memória e ARP](GOAL_003_CONSOLIDADO/G17_RELATORIO.md) | validado | `c2db5ca3e7` |
| G18 | [ACM, conectores Codex/Claude e PDP](GOAL_003_CONSOLIDADO/G18_RELATORIO.md) | validado | `a81a91bc5d` |
| G19 | [DMR: catálogo, preços e descoberta de modelos](GOAL_003_CONSOLIDADO/G19_RELATORIO.md) | validado | `466dfe3306` |
| G20 | [MPR, APE, TBM e roteamento multifornecedor](GOAL_003_CONSOLIDADO/G20_RELATORIO.md) | validado | `a6fae21644` |
| G21 | [EPR: dados de desempenho e atribuição de custo](GOAL_003_CONSOLIDADO/G21_RELATORIO.md) | validado | `4392a4601c` |
| G22 | [OCL e interface de IA adaptativa](GOAL_003_CONSOLIDADO/G22_RELATORIO.md) | validado | `351045030e` |
| G23 | [OKE e KR: conhecimento vivo e versionado](GOAL_003_CONSOLIDADO/G23_RELATORIO.md) | validado | `8cac20e1c0` |
| G24 | [Jornada de feature: múltiplos Cards em um Goal contextualizado](GOAL_003_CONSOLIDADO/G24_RELATORIO.md) | validado | `07a951b261` |
| G25 | [Feature Goal → branch filha → release rastreável](GOAL_003_CONSOLIDADO/G25_RELATORIO.md) | validado | `037cafedc5` |
| G26 | [Biblioteca e administração de agentes de desenvolvimento](GOAL_003_CONSOLIDADO/G26_RELATORIO.md) | validado | `a04ff16577` |
| G27 | [OPA e Architecture Registry: atlas dinâmico](GOAL_003_CONSOLIDADO/G27_RELATORIO.md) | validado | `00ab31df14` |
| G28 | [OKP: portal de conhecimento e documentação viva](GOAL_003_CONSOLIDADO/G28_RELATORIO.md) | validado | `e104769b04` |
| G29 | [OAM: telemetria, console, GRG e diagramas](GOAL_003_CONSOLIDADO/G29_RELATORIO.md) | validado | `769b1ff5b5` |
| G30 | [WCX: Card canônico, auditoria de campos e perspectivas](GOAL_003_CONSOLIDADO/G30_RELATORIO.md) | validado | `ef3eff8f15` |
| G31 | [WCX: redesign de thumbnails, Kanban, detalhe e acessibilidade](GOAL_003_CONSOLIDADO/G31_RELATORIO.md) | validado | `8d93ad35b6` |
| G32 | [WCX: BAA, TSA, QAA e autoria assistida](GOAL_003_CONSOLIDADO/G32_RELATORIO.md) | validado | `69f8de9a72` |
| G33 | [Regressão integrada, automações e evidências finais](GOAL_003_CONSOLIDADO/G33_RELATORIO.md) | validado | `96b2829720` |
| G34 | [Astra: revisão transversal crítica e correção de lacunas](GOAL_003_CONSOLIDADO/G34_RELATORIO.md) | validado | `7e17f916e2` |
| G35 | [Consolidação final, relatórios GOAL 004 e handoff](GOAL_003_CONSOLIDADO/G35_RELATORIO.md) | validado | este corte |

### Matriz de aceite por ID

Escopo do titular e da regressão G33. Os limites deste aceite, os deltas e as pendências de G35 ficam discriminados no capítulo de validação.

| ID | Resultado | Modo | Registro |
|---|---|---|---|
| B01 | pass | fixture | Checkpoint de B00. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| B02 | pass | fixture | Checkpoint de B00. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| B03 | pass | fixture | Checkpoint de B00. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N01 | pass | real | Checkpoint de G03. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N02 | pass | real | Checkpoint de G03. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N03 | pass | fixture | Checkpoint de G03. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N04 | pass | fixture | Checkpoint de G07. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N05 | pass | fixture | Checkpoint de G07. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N06 | pass | fixture | Checkpoint de G07. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N07 | pass | real | Checkpoint de G08. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N08 | pass | fixture | Checkpoint de G08. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N09 | pass | fixture | Checkpoint de G08. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N10 | pass | fixture | Checkpoint de G24. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N11 | pass | fixture | Checkpoint de G24. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N12 | pass | fixture | Checkpoint de G24. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N13 | pass | fixture | Checkpoint de G24. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N14 | pass | fixture | Checkpoint de G24. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N15 | pass | fixture | Checkpoint de G25. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N16 | pass | fixture | Checkpoint de G25. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N17 | pass | fixture | Checkpoint de G25. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N18 | pass | fixture | Checkpoint de G25. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N19 | pass | fixture | Checkpoint de G26. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N20 | pass | fixture | Checkpoint de G26. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N21 | pass | fixture | Checkpoint de G26. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| N22 | pass | fixture | Checkpoint de G26, G31, G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R01 | pass | real | Checkpoint de P01. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R02 | pass | fixture | Checkpoint de P01. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R03 | pass | fixture | Checkpoint de P02. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R04 | pass | fixture | Checkpoint de P02. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R05 | pass | real | Checkpoint de P03. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R06 | pass | fixture | Checkpoint de P04. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R07 | pass | fixture | Checkpoint de P04. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R08 | pass | fixture | Checkpoint de P05. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R09 | pass | fixture | Checkpoint de P05. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R10 | pass | static | A referência histórica comum a P06 e P07 foi reproduzida. Os 29 grupos têm identificadores distintos, com 24 nomes de símbolo e quatro candidatos de relocação. Consulte P06_CONCILIACAO.md, P06_REPRODUCAO.json e P06_VERIFICACAO.json. |
| R11 | pass | fixture | P07 mantém a observação histórica. Os dois ensaios de P16 confirmam cinco consumidores no mesmo digest por cenário, caso seguro aprovado e importação ambígua bloqueada. |
| R12 | pass | fixture | Checkpoint de P08. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R13 | pass | fixture | Checkpoint de P08. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R14 | pass | fixture | Checkpoint de P09. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R15 | pass | static | Checkpoint de P10. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R16 | pass | fixture | Checkpoint de P10. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R17 | pass | fixture | Checkpoint de P11. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R18 | pass | real | Checkpoint de P12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R19 | pass | fixture | Checkpoint de P13. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R20 | pass | fixture | P14 · R20 foi verificado em DEV com sete testes locais, sem falhas ou saltos. O aviso de expiração passou com transporte simulado. A leitura nativa do Rumo respondeu sem evento de sessão na amostra. A saúde da conta continua desconhecida e o runtime aparece divergente no preflight. A decisão do operador dispensou conta real na OLX e comprovação interativa até segunda ordem. Válido para a leitura e as verificações locais em DEV. Qualquer atestado de sessão vigente ou implantação operacional fica fora deste aceite. |
| R21 | pass | real | P15 tem 162 entradas íntegras. Cinco pacotes, quatro catálogos com 70 regras, 32 registros atuais e oito diagramas nas 25 visões. Leitura das quatro fontes e verificação isolada das nove relações. PSR global segue sem aprovação. |
| R22 | pass | static | P15 e P16 preservam a execução determinística de 22 passos, com vínculos verificados. Ramo assistido parcial. |
| R23 | pass | real | P16 conciliou os 13 itens do quadro de aceite, o relatório e a matriz com 67 seções e 104 subrequisitos validados. |
| R24 | pass | real | P16 encerrou o GOAL 001 em DEV com os vínculos atuais e uma síntese de oito linhas. Provedores reais dispensados, sem promoção. |
| T01 | pass | real | Checkpoint de G01. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T02 | pass | real | Checkpoint de G15. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T03 | pass | fixture | Checkpoint de G10. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T04 | pass | fixture | Checkpoint de G10. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T05 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T06 | pass | fixture | Checkpoint de G10. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T07 | pass | fixture | Checkpoint de G11. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T08 | pass | fixture | Checkpoint de G11. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T09 | pass | fixture | Checkpoint de G11. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T10 | pass | real | Checkpoint de G02. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T11 | pass | fixture | Checkpoint de G04. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T12 | pass | fixture | Checkpoint de G05, G13. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T13 | pass | fixture | Checkpoint de G15. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T14 | pass | fixture | Checkpoint de G14. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T15 | pass | real | Checkpoint de G09. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T16 | pass | fixture | Checkpoint de G13. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T17 | pass | fixture | Checkpoint de G15. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T18 | pass | fixture | Checkpoint de G09. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T19 | pass | fixture | Checkpoint de G15. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T20 | pass | fixture | Checkpoint de G17. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T21 | pass | fixture | Checkpoint de G17. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T22 | pass | fixture | Checkpoint de G18. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T23 | pass | fixture | Checkpoint de G20. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T24 | pass | fixture | Checkpoint de G19. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T25 | pass | fixture | Checkpoint de G19, G20. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T26 | pass | fixture | Checkpoint de G20. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T27 | pass | fixture | Checkpoint de G16, G20. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T28 | pass | fixture | Checkpoint de G18, G20. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T29 | pass | fixture | Checkpoint de G21, G22. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T30 | pass | fixture | Checkpoint de G22. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T31 | pass | fixture | Checkpoint de G27, G29. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T32 | pass | fixture | Checkpoint de G23, G28. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T33 | pass | fixture | Checkpoint de G29. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T34 | pass | fixture | Checkpoint de G29. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T35 | pass | real | Checkpoint de G06. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T36 | pass | fixture | Checkpoint de G16. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T37 | pass | fixture | Migrações, testes, integração, typecheck, lint, build e Core nos recibos de G33 com correções focadas. Árvores preservadas. E2E em Chromium local, PostgreSQL e Git de laboratório. As restrições externas continuam vigentes. |
| T38 | pass | real | Checkpoint de G01. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T39 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T40 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T41 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T42 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T43 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T44 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T45 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T46 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T47 | pass | fixture | Checkpoint de G12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| T48 | pass | fixture | Checkpoint de G12, G29. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U01 | pass | fixture | Checkpoint de G30, G31. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U02 | pass | fixture | Checkpoint de G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U03 | pass | fixture | Checkpoint de G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U04 | pass | fixture | Checkpoint de G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U05 | pass | fixture | Checkpoint de G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U06 | pass | fixture | Checkpoint de G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U07 | pass | fixture | Checkpoint de G31, G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U08 | pass | fixture | Checkpoint de G30, G31. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U09 | pass | fixture | Checkpoint de G31. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U10 | pass | fixture | Checkpoint de G30, G31. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U11 | pass | fixture | Checkpoint de G30, G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U12 | pass | fixture | Checkpoint de G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U13 | pass | fixture | Checkpoint de G31. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| U14 | pass | fixture | Checkpoint de G30, G32. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |

### Contrato dos componentes

O arquivo JSON versionado no Workspace contém a hierarquia, a proveniência, as regras, os consumidores e o histórico. O campo evidence em cada nó localiza sua fonte.

| Componente | Responsabilidade | Entrada | Saída | Evidência |
|---|---|---|---|---|
| core | Fundação White Label e contratos reutilizáveis. | Manifestos e extensões | Capacidades genéricas e contratos | packages/orbit-core/src |
| ui | Biblioteca de componentes e padrões de interação. | Propriedades e eventos de interface | Componentes reutilizáveis | packages/orbit-ui/src |
| cli | Interface determinística de engenharia. | Comandos, argumentos e manifests | Planos, artefatos e recibos | tools/orbit/cli.mjs |
| forge | Executar engenharia, conciliação e coleta de telemetria. | Demandas autorizadas e ferramentas | Resultados, evidências e eventos | forge/app/apps/api/src/main.ts |
| workspace | Coordenar demandas e apresentar a gestão e execução dos projetos. | Operações de usuário e resultados do Forge | Cards, planos, acompanhamento e comandos autorizados | workspace/app/apps/api/src/main.ts |
| scaffold | Materializar produtos mínimos a partir da fonte canônica. | Versões Core/UI, definição de produto e registro revisado do template | Projeto inicial e manifestos com proveniência | packages/orbit-core/scaffold |
| validation | Validar compatibilidade canônica e scaffold. | Fontes e checks de compatibilidade | Recibo de validação | tools/orbit/core-environment.mjs |
| evals | Comparar evidências de casos de IA com critérios objetivos. | Suíte e observações versionadas | Avaliações e comparações elegíveis | tools/orbit/evals.mjs |
| control | Exercer administração e coordenação dos ambientes no Workspace após descontinuação do Control independente. | Inventário e saúde dos ambientes | Operações administrativas autorizadas | workspace/app/apps/api/src/plugins/environment-management |
| products | Descobrir e registrar produtos, ambientes e capacidades. | Manifestos e instâncias descobertas | Catálogo de produtos | workspace/app/apps/api/src/plugins/environment-management |
| projection | Distribuir fontes canônicas e conferir versões e hashes. | Pacotes, mappings e locks | Projeções e diagnóstico de drift | tools/orbit/shared.mjs |
| api_supervisor | Recompilar e recarregar APIs após mudanças de fonte e projeção com fila livre. | Revisão do código, lock de projeções e estados das filas | API compilada e recarregada | packages/orbit-core/src/dev-watch-core.mjs |
| dev | Ambiente de desenvolvimento que hospeda a bancada. | Código, configuração e demandas | Runtime de engenharia | forge/app |
| prod | Ambiente de operação local que hospeda o Workspace. | Configuração e fontes projetadas | Runtime de gestão | workspace/app |
| plugin_sdk | Definir contratos, registro, descoberta e composição de plugins. | Manifestos e capacidades | Registro e contratos públicos | packages/orbit-core/src/plugins |
| plugins | Organizar as capacidades opcionais do ecossistema. | Plugins declarados e configuração | Composição de capacidades | packages |
| cards | Oferecer colaboração genérica de quadros, listas e cartões. | Operações de Cards e permissões | Cartões e histórico | packages/orbit-cards/src/cards.plugin.ts |
| workspace_cards | Especializar Cards para gestão e desenvolvimento. | Facetas, critérios e demandas | Cards de engenharia e negócio | packages/orbit-cards/src/workspace-cards.plugin.ts |
| task_cards | Especializar Cards para tarefas pessoais e recorrência. | Tarefas e regras de recorrência | Cards e histórico de conclusão | products/rumo/app/apps/api/src/plugins/rumo-task-cards.ts |
| market_cards | Especializar Cards para anúncios e negociação. | Anúncios e dados comerciais | Cards de Marketplace | products/rumo/app/apps/api/src/plugins/rumo-marketplace-cards.ts |
| record_cards | Relacionar colaboração a registros de domínio. | Identidade do registro e permissões | Projeção de Card vinculada | packages/orbit-core/src/plugins/record-cards/record-cards.plugin.ts |
| cvm | Versionar demandas, decisões e critérios. | Revisão, facetas e execução | Snapshots e versões imutáveis | forge/app/apps/api/src/card-versions.ts |
| psr | Registrar o estado conhecido e observado de projetos. | Manifestos, locks, catálogo e evidências | Estado com proveniência e limitações | tools/orbit/preflight.mjs |
| pce | Verificar consistência e impacto transitivo das demandas. | Dependências, versões e regras | Diagnóstico, conflitos e impactos | packages/orbit-cards/src/card-dependency-graph.ts |
| dsr | Planejar e aplicar conciliação de estado desejado. | Estado desejado e estado conhecido | Plano, ações autorizadas e reobservação | tools/orbit/desired-state.mjs |
| card_dependencies | Persistir e consultar dependências versionadas de Cards e fornecer observações autorizadas ao conhecimento do projeto. | Vínculos, revisões e identidade da demanda | Grafo, material do produto e referências de dependências entre produtos | packages/orbit-cards/src/cards-dependencies.ts |
| dependency_snapshot | Capturar dependências transitivas para execução. | Grafo autorizado e revisão | Snapshot com hash | packages/orbit-cards/src/cards-dependencies.ts |
| card_succession | Preservar predecessoras e sucessoras de demandas. | Cards e revisões | Vínculos de sucessão | packages/orbit-cards/src/cards-succession.ts |
| pcr | Catalogar referências autorizadas e identidade contextual. | Projeto, Card e referências | Manifesto de fontes candidatas | packages/orbit-core/src/execution/project-registry.ts |
| ce | Resolver e gerenciar contexto de execução. | Demanda, escopo e regras | Material contextual selecionado | forge/app/apps/api/src/execution/context-builder.ts |
| cc | Compilar material conforme regras, escopo e orçamento. | Blocos de contexto e configuração | Contexto compilado e métricas | forge/app/apps/api/src/execution/context-compiler.ts |
| memory | Recuperar metadados operacionais versionados autorizados. | Card, ator, escopo e corte temporal | Referências históricas opcionais | packages/orbit-core/src/application/operational-memory.ts |
| context_retention | Aplicar a política de vigência e retenção por categoria de contexto. | Categoria, ciclo de execução, versão e idade do cache | Seleção histórica limitada e expiração de cache reconstruível | packages/orbit-core/src/execution/context-retention.ts |
| discovery_journal | Capturar propostas estruturadas com escopo e evidências autorizadas. | Manifesto e envelope revisado pelo host | Propostas pendentes de revisão e recibo de captura | packages/orbit-core/src/execution/discovery-journal-host.ts |
| discovery_review | Registrar decisões editoriais e publicar recibos versionados de conhecimento elegível. | Proposta, política, evidência e autoridade de revisão | Histórico, publicação explícita autorizada e observações vigentes nos hosts com IA | packages/orbit-core/src/execution/discovery-review-runtime.ts |
| historical_manifest | Conservar capturas de revisões anteriores. | Manifestos persistidos | Referências disponíveis por escopo | packages/orbit-core/sql/migrations/160_context_manifests.sql |
| lexical | Recuperar fontes com correspondência lexical. | Termos de consulta e corpus | Resultados ordenados | packages/orbit-core/src/application/knowledge-retrieval.ts |
| semantic | Recuperar por similaridade semântica quando disponível e apropriada. | Consulta e fontes autorizadas | Resultados semânticos | packages/orbit-core/src/plugins/ai/knowledge-retrieval.ts |
| hybrid | Combinar estratégias de recuperação progressivamente. | Consulta, filtros e fontes | Resultados selecionados | packages/orbit-core/src/application/knowledge-retrieval.ts |
| versioned | Preservar versão e vigência das referências recuperadas. | Consulta e metadados de versão | Referências com proveniência | packages/orbit-core/src/execution/knowledge-record-host.ts |
| graph | Recuperar conhecimento pelas relações entre entidades. | Grafo autorizado e consulta | Resultados relacionais | packages/orbit-core/src/execution/knowledge-graph.ts |
| context_graph | Representar relações contextuais autorizadas de plugins, regras, fontes e dependências. | Catálogo funcional revisado, referências explícitas e dependências de Card | Grafo navegável com proveniência e âncoras de autorização | packages/orbit-core/src/execution/knowledge-host.ts |
| knowledge_impact | Consultar relações e impactos de fontes de conhecimento. | Identificador de fonte e escopo | Relações e caminhos de impacto | packages/orbit-core/src/execution/knowledge-graph.ts |
| index | Indexar fontes e invalidar conteúdo alterado. | Fontes versionadas e hashes | Índice recuperável | packages/orbit-core/src/application/knowledge-retrieval.ts |
| manifest | Registrar material selecionado, versão e autorização. | Referências, configuração e hashes | Manifesto persistido | forge/app/apps/api/src/execution/context-manifest.ts |
| bridge | Fornecer contexto mediante contrato de acesso controlado. | Solicitação, sessão e autorização | Referência ou conteúdo permitido | forge/app/apps/api/src/execution/context-bridge.ts |
| mcp | Expor capacidades de contexto pelo protocolo MCP. | Consulta MCP autorizada | Resultado ou erro do protocolo | packages/orbit-core/src/execution/codex-context-bridge.ts |
| agent_registry | Registrar agentes de desenvolvimento e seus perfis. | Identidade e configuração | Perfis e capacidades | packages/orbit-core/src/execution/project-registry.ts |
| arp | Resolver o agente autorizado por estratégia. | Demanda, regras, candidatos e conhecimento revisado autorizado | Agente, estratégia e evidências da escolha | packages/orbit-core/src/execution/agent-resolution.ts |
| router | Selecionar modelo conforme política de capacidades e custos. | Demanda, orçamento, catálogo | Modelo e motivo | packages/orbit-core/src/execution/model-router.ts |
| budget | Controlar estimativas, limites, tentativas e consumo de IA. | Política, estimativas e uso observado | Decisões e recibos de consumo | packages/orbit-core/src/execution/token-budget.ts |
| compactor | Reduzir contexto preservando regras obrigatórias. | Blocos e orçamento | Contexto reduzido e métricas | packages/orbit-core/src/application/context-compactor.ts |
| orchestrator | Coordenar ciclo autorizado de execução e recuperação. | Card, contexto e políticas | Execução, estado e resultados | packages/orbit-core/src/execution/execution.service.ts |
| prompt_engine | Gerenciar prompts e sessões com políticas do produto. | Instruções, contexto e modelo | Respostas, estados e eventos | forge/app/apps/api/src/plugins/ai/prompt-sessions.ts |
| registered_collaboration | Convocar um revisor registrado após a execução principal, com autoridade e orçamento verificados. | Política, manifesto principal e resultado | Revisão consultiva, manifesto e consumo próprios | packages/orbit-prompts/src/card-prompt-collaboration.ts |
| delivery | Conduzir etapas de entrega e evidências. | Demanda, execução e checks | Resultado da entrega | packages/orbit-core/src/application/delivery-run.ts |
| codex | Comunicar execução entre Forge e ambiente Codex. | Instruções, escopo e sessão | Eventos, respostas e resultados | forge/app/apps/api/src/plugins/codex-ide |
| tools | Executar ferramentas locais conforme autorização. | Ferramenta, argumentos e escopo | Resultado estruturado e estado | packages/orbit-core/src/execution/local-tool-executor.ts |
| mdd | Gerar plugins orientados a modelos de domínio e contratos versionados. | Modelo, schema e estados | Definição de plugin, manifesto e evidência de geração | tools/orbit/domain-model.mjs |
| diff | Identificar alterações e impactos no código. | Diff, referências Git e registros OKE | Arquivos, dependências, impacto em conhecimento e evidências | tools/orbit/diff-analysis.mjs |
| gate | Verificar evidências antes de permitir integração. | Políticas, Git e validações | Aprovação ou bloqueio justificado | packages/orbit-core/src/git/integration-gate.ts |
| git | Registrar operações Git e vínculos de entrega. | Checkout, referência e operação | Diff, commit e recibo | packages/orbit-core/src/git/git.plugin.ts |
| kr | Conciliar conhecimento com evidências revisadas de entrega. | Demanda, código, checks e revisão | Registro versionado de conhecimento | tools/orbit/knowledge-reconciliation.mjs |
| knowledge_records | Persistir registros revisados e histórico. | Referências verificadas e revisão | Registro versionável com hash | tools/orbit/knowledge-reconciliation.mjs |
| knowledge_record_host | Consumir conhecimento revisado por escopo. | Registros e consulta contextual | Fontes autorizadas | packages/orbit-core/src/execution/knowledge-record-host.ts |
| oke | Organizar, recuperar e exportar conhecimento estruturado. | Fontes, registros e consultas | Índice, registros e snapshots | tools/orbit/knowledge.mjs |
| architecture | Manter catálogo arquitetural estruturado e versionado. | Identidades, relações e evidências | Registro e diagramas | tools/orbit/architecture/registry.mjs |
| telemetry | Coletar e disponibilizar eventos operacionais existentes. | Eventos e recibos persistidos | Amostras, métricas agregadas por componente e recibos de passagem por conexão | forge/app/apps/api/src/architecture-observability.ts |
| integration_collector | Persistir lotes de observações e contabilizar perdas do coletor. | Recibos limitados e contagens de perdas | Histórico operacional | packages/orbit-observability/src/integration-observation-collector.ts |
| google_calendar | Operar agendas Google por conexão autorizada. | Calendários, eventos e permissões | Resposta de agenda | packages/orbit-core/src/calendar/google-calendar.plugin.ts |
| google_authorization | Gerenciar consentimento e renovação Google. | Escopo autorizado e conexão | Conexão ou token ao cliente autorizado | packages/orbit-core/src/google/credentials.ts |
| microsoft_graph | Operar os serviços Microsoft Graph pelos escopos concedidos. | Conexão e solicitação Graph | Resposta do serviço | packages/orbit-core/src/calendar/microsoft-graph.ts |
| dropbox | Operar arquivos por conexão autorizada do Dropbox. | Conexão e operação | Resposta e recibo de transporte | packages/orbit-core/src/dropbox/dropbox.client.ts |
| github | Operar repositórios por conexão autorizada GitHub. | Conexão e operação | Resposta e recibo de transporte | packages/orbit-core/src/github/github.client.ts |
| gmail | Operar mensagens por conexão autorizada Google. | Conexão e solicitação de e-mail | Resposta e recibo de transporte | packages/orbit-core/src/mail/connection-client.ts |
| outlook_mail | Operar mensagens por conexão autorizada Microsoft. | Conexão e solicitação de e-mail | Resposta e recibo de transporte | packages/orbit-core/src/mail/connection-client.ts |
| webhooks | Entregar eventos autorizados a destinos HTTPS públicos. | Evento, assinatura e tentativa | Estado de entrega e recibo de transporte | packages/orbit-core/src/application/webhook-delivery.ts |
| google_drive | Transferir backups e anexos pelo destino Google Drive autorizado. | Conexão e arquivos | Cópia confirmada e recibos por requisição | packages/orbit-core/src/google/drive-backup.plugin.ts |
| github_actions | Despachar e acompanhar workflows GitHub Actions. | Projeto, branch e execução | Estado e recibos HTTP | packages/orbit-core/src/git/pipeline.ts |
| gitlab_ci | Despachar e acompanhar pipelines GitLab. | Projeto, branch e execução | Estado e recibos HTTP | packages/orbit-core/src/git/pipeline.ts |
| bamboo | Despachar e acompanhar planos Bamboo. | Plano, branch e execução | Estado e recibos HTTP | packages/orbit-core/src/git/pipeline.ts |
| alexa_certificate | Obter certificados após validar o destino público Alexa. | URL de certificado validada | Certificado e recibo HTTP | packages/orbit-core/src/alexa-orbit/security.ts |
| meta_whatsapp | Entregar mensagens autorizadas ao serviço Meta WhatsApp. | Configuração e mensagem | Resultado e recibo sem medidas de conteúdo | products/rumo/app/apps/api/src/plugins/meta-whatsapp-assistant/meta-whatsapp-assistant.plugin.ts |
| usda_fooddata | Consultar composição de alimentos quando a tabela local não atende. | Consulta de alimento | Dados de catálogo e recibo HTTP | products/rumo/app/apps/api/src/infrastructure/rumo-nutrition.ts |
| embedding_local | Gerar vetores pelo provedor local autorizado. | Textos autorizados e modelo | Vetores validados e recibo de transporte | packages/orbit-core/src/plugins/ai/embeddings.ts |
| embedding_openai | Gerar vetores pelo provedor externo quando configurado. | Textos autorizados e modelo | Vetores validados e recibo de transporte | packages/orbit-core/src/plugins/ai/embeddings.ts |
| forge_gateway | Transmitir operações de execução assinadas ao Forge. | Solicitação autorizada e assinatura | Resposta e recibo de transporte | packages/orbit-core/src/execution/forge-run-service-client.ts |
| workspace_gateway | Transmitir autorização e operações assinadas ao Workspace. | Solicitação autorizada e assinatura | Resposta e recibo de transporte | packages/orbit-core/src/execution/forge-run-service-client.ts |
| cloudflare_ready | Consultar disponibilidade local do processo Cloudflared. | Identidade do processo e configuração de métricas | Estado e recibo HTTP | packages/orbit-core/src/cloudflare-tunnel/cloudflared-adapter.ts |
| workspace_remote_runs | Observar execuções despachadas do Workspace ao Forge. | Execuções remotas persistidas | Eventos correlacionados | forge/app/apps/api/src/execution/workspace-run-repository.ts |
| workspace_native_runs | Observar eventos nativos do Workspace. | Execuções e sessões nativas | Eventos de origem Workspace | workspace/app/apps/api/src/workspace-native-observability.ts |
| rumo_native_runs | Observar operações nativas do Rumo. | Execuções autorizadas do produto | Eventos de origem Rumo | products/rumo/app/apps/api/src/product-native-observability.ts |
| gastro_native_runs | Observar operações nativas da Gastro. | Execuções autorizadas do produto | Eventos de origem Gastro | products/gastro-oceanica/app/apps/api/src/product-native-observability.ts |
| oam | Apresentar arquitetura e telemetria coletada pelo Forge. | Registro, filtros e métricas | Mapa de tráfego observado, histórico e investigação operacional | workspace/app/apps/web/plugins/environment-management/ArchitectureMapPage.tsx |
| dashboard | Apresentar indicadores agregados, períodos e filtros. | Métricas observadas | Indicadores e navegação | packages/orbit-ui/src/components/product-operations-panel.tsx |
| gastro | Hospedar funcionalidades clínicas da Gastro Oceânica. | Operações clínicas autorizadas | Registros e fluxos do produto | products/gastro-oceanica/app |
| rumo | Hospedar organização pessoal, Marketplace e assistência. | Operações autorizadas do produto | Organização e serviços do Rumo | products/rumo/app |
| trello | Sincronizar cartões comuns com Trello por conexão autorizada, com controle de criação inconclusiva. | Quadro, listas, credenciais de host e vínculos | Cartões conciliados e pendências de confirmação | packages/orbit-core/src/plugins/trello |
| olx | Integrar anúncios e operações OLX sob autorização. | Anúncios, sessão e operações | Estado de integração e resultados | products/rumo/app/apps/api/src/plugins/rumo-olx |
| postgres | Persistir estado relacional isolado por runtime. | Transações e migrations | Registros persistidos | forge/app/apps/api/sql/migrations |
| external | Representar integrações externas contratadas. | Chamadas autorizadas | Respostas e erros externos | forge/app/apps/api/src/plugins |
| presentation | Apresentar funcionalidades por Next.js e React. | Estado, interação e API | Interface e comandos | workspace/app/apps/web/app |
| api_layer | Receber requisições e aplicar autenticação e autorização. | Requisições HTTP | Respostas e encaminhamentos | workspace/app/apps/api/src/main.ts |
| use_cases | Coordenar operações e casos de uso. | Comando autorizado | Resultado do caso de uso | workspace/app/apps/api/src |
| domain | Representar invariantes e regras de negócio do produto. | Entidades e comandos | Transições autorizadas | products/gastro-oceanica/app/apps/api/src |
| ports | Definir fronteiras e contratos das capacidades. | Tipos e interfaces declaradas | Contratos de extensão | packages/orbit-core/src/plugins/contract.ts |
| adapters | Conectar contratos à infraestrutura e serviços. | Operação contratada | Resultado do adaptador | forge/app/apps/api/src |
| infrastructure | Fornecer persistência e mecanismos de comunicação. | Operações de infraestrutura | Resultados e falhas | forge/app/apps/api/src/db.ts |
| manual | Validar a escolha explícita de agente. | Agente solicitado | Seleção ou rejeição | packages/orbit-core/src/execution/agent-resolution.ts |
| deterministic | Aplicar política determinística de resolução. | Demanda e regras | Seleção elegível | packages/orbit-core/src/execution/agent-resolution-policy.ts |
| semantic_suggestion | Solicitar sugestão de agente quando a política permitir. | Demanda minimizada e candidatos | Sugestão validável | packages/orbit-core/src/plugins/ai/agent-suggestion.ts |
| prior_agent | Considerar agente da versão anterior. | Histórico autorizado | Candidato anterior | packages/orbit-core/src/execution/execution.service.ts |
| default_agent | Aplicar padrão do quadro ou plataforma. | Configuração vigente | Candidato padrão | packages/orbit-core/src/execution/agent-resolution-policy.ts |
| agent_authorization | Validar identidade e autorização do agente. | Candidato e escopo | Agente autorizado ou rejeição | packages/orbit-core/src/execution/agent-resolution.ts |
| fallback | Aplicar fallback elegível ou encaminhar intervenção. | Falha de resolução | Escolha ou bloqueio | packages/orbit-core/src/execution/execution-recovery.ts |
| independent_validation | Verificar resultados por critérios objetivos. | Resultado, testes e contratos | Evidências de aprovação ou falha | tools/orbit/verify.mjs |
| controlled_recovery | Diagnosticar falhas verificadas, encadear tentativas limitadas e encaminhar intervenção. | Recibo do run, política projetada e diagnóstico de efeitos | Tentativa selada com agente, modelo e linhagem ou intervenção | packages/orbit-core/src/execution/execution-recovery.ts |
| acceptance | Associar critérios à revisão executada. | Card, facetas e critérios | Critérios versionados | packages/orbit-core/src/card-versions.ts |
| tests_evidence | Registrar resultados das verificações. | Comandos e resultados | Evidências verificáveis | tools/orbit/verify.mjs |
| knowledge_bank | Persistir índice estruturado para consulta local. | Fontes e hashes | Índice SQLite e estatísticas | tools/orbit/knowledge-bank.mjs |
| core_events | Definir contratos compartilhados de eventos. | Eventos das capacidades | Tipos e interfaces de evento | packages/orbit-core/src/plugins/contract.ts |
| monitored_components | Organizar origens operacionais monitoradas. | Fontes instrumentadas | Eventos por componente | forge/app/apps/api/src |
| metrics | Agregar métricas das fontes disponíveis. | Eventos, amostras de recursos, janela e filtros | Métricas por componente e histórico global de recursos | forge/app/apps/api/src/architecture-observability.ts |
| structural_view | Navegar estrutura e relações do Architecture Registry. | Registro e seleção | Grafo interativo, detalhes e medição de conexões disponíveis | workspace/app/apps/web/plugins/environment-management/ArchitectureRegistryPanel.tsx |
| operational_view | Visualizar estado e eventos operacionais. | Telemetria e filtros | Mapa de operação e séries por componente | workspace/app/apps/web/plugins/environment-management/ArchitectureMapPage.tsx |
| vault | Gerenciar credenciais conforme escopo e autorização. | Credencial e proprietário | Registro e acesso protegido | packages/orbit-core/src/plugins/vault/vault.plugin.ts |
| settings | Oferecer contratos de configuração reutilizáveis. | Configuração e permissões | Configurações vigentes | packages/orbit-core/src/plugins/settings.ts |
| notifications | Publicar notificações de operações autorizadas. | Eventos e destinatário | Alertas | packages/orbit-core/src/application/notification-delivery.ts |
| spider | Acessar projetos externos pelos contratos de integração. | Solicitação e autorização | Resultado externo normalizado | forge/app/apps/api/src/plugins/external-project-spider |
| rumo_calendar | Organizar agenda e eventos do Rumo. | Eventos e permissões | Agenda | products/rumo/app/apps/api/src/calendar/calendar.service.ts |
| rumo_notebooks | Gerenciar cadernos do Rumo. | Anotações e permissões | Cadernos | products/rumo/app/apps/api/src/plugins/notebooks.ts |
| rumo_planner | Gerenciar planejamento pessoal. | Itens de planejamento | Planejador | products/rumo/app/apps/api/src/planner/planner.plugin.ts |
| rumo_tasks | Operar tarefas e recorrência no Rumo. | Tarefas e datas | Estado de tarefas | products/rumo/app/apps/api/src/plugins/rumo-task-cards.ts |
| rumo_marketplace | Gerenciar anúncios e negociações no Marketplace. | Dados comerciais e ações | Anúncios e estado comercial | products/rumo/app/apps/api/src/plugins/rumo-marketplace-cards.ts |
| operational_agents | Configurar e executar agentes operacionais autorizados. | Perfil, ferramentas, entradas e políticas | Resultado operacional e auditoria | packages/orbit-prompts/src/operational-agents.ts |
| rumo_nutrition | Prestar assistência nutricional dentro do escopo do Rumo. | Dados nutricionais autorizados | Resultados assistivos | products/rumo/app/apps/api/src/plugins/rumo-nutrition.ts |
| rumo_finance | Consultar dados financeiros via Pluggy com autorização. | Conexão e consulta autorizada | Dados financeiros disponíveis | products/rumo/app/apps/api/src/plugins/pluggy-client.ts |
| olx_controller | Receber operações OLX e aplicar sua autorização. | Requisição de integração | Resposta da operação | products/rumo/app/apps/api/src/plugins/rumo-olx/rumo-olx.controller.ts |
| olx_ledger | Persistir operações e estados de conciliação OLX. | Operação e resultado | Registro e eventos de operação | products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts |
| olx_worker | Processar operações enfileiradas. | Operações e sessões autorizadas | Estado e resultado | products/rumo/app/apps/api/src/plugins/rumo-olx/worker.ts |
| olx_browser | Operar navegação OLX pelo adaptador de navegador e observar recursos do Chromium dedicado. | Operação e sessão | Resultado e medições locais do navegador | products/rumo/app/apps/api/src/plugins/rumo-olx/browser-adapter.ts |
| olx_session | Gerenciar estado de sessão cifrado e observar captura e verificação de validade. | Sessão autorizada | Estado reutilizável, validade e metadados de recursos | products/rumo/app/apps/api/src/plugins/rumo-olx/browser-session.ts |
| olx_https | Realizar solicitações HTTPS permitidas do Spider. | URL e política de acesso | Resposta HTTPS | forge/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts |
| olx_snapshot | Registrar estado externo observado para conciliação. | Resposta externa e operação | Snapshot e estado de conciliação | products/rumo/app/apps/api/src/plugins/rumo-olx/operation-ledger.ts |
| olx_chat | Gerenciar integração de conversas OLX. | Eventos e mensagens autorizadas | Estado de conversa | products/rumo/app/apps/api/src/plugins/rumo-olx/chat-service.ts |
| olx_oauth | Gerenciar conexão OAuth quando configurada. | Autorização e parâmetros | Estado de conexão | products/rumo/app/apps/api/src/plugins/rumo-olx/api-connection.ts |
| olx_webhook | Receber eventos da integração oficial. | Evento externo e autenticação | Evento aceito ou rejeitado | products/rumo/app/apps/api/src/plugins/rumo-olx/chat-service.ts |
| olx_official | Encapsular chamadas à API oficial quando disponível. | Operação e autenticação | Resposta ou falha da API | products/rumo/app/apps/api/src/plugins/rumo-olx/olx-client.ts |

### Visões canônicas e as jornadas anexas

Sequências extraídas da projeção cuja igualdade com o registro foi conferida em P15.

#### Ecossistema integral

- core → scaffold → products → workspace
- core → plugin_sdk → plugins → gastro
- core → plugin_sdk → plugins → rumo
- ui → workspace
- cli → forge → validation

#### Core, UI, CLI, Forge e Workspace

- core → scaffold → validation
- core → plugin_sdk → forge → workspace
- ui → workspace
- cli → forge

#### Ambientes, runtimes e isolamento

- dev → forge → postgres
- prod → workspace → postgres
- prod → workspace → control
- products → rumo
- products → gastro

#### Ecossistema de plugins

- core → plugin_sdk → plugins → cards → workspace_cards
- cards → task_cards
- cards → market_cards
- cards → record_cards
- plugins → olx
- plugins → trello → external
- forge → trello
- rumo → trello

#### Governança, Cards e versionamento

- cards → workspace_cards → cvm → card_succession
- cards → task_cards → cvm
- cards → market_cards → cvm
- cards → record_cards

#### PSR, PCE e DSR

- workspace_cards → cvm → psr → pce → dsr → workspace → forge
- dsr → projection
- cards → card_dependencies → pce
- card_dependencies → dependency_snapshot → orchestrator
- cvm → card_succession → pce
- context_graph → knowledge_impact
- context_graph → pce
- card_dependencies → pcr → context_graph
- diff → pce
- knowledge_records → pce
- pce → gate
- manifest → pce → cvm

#### PCR, CE, CC e Memory Engine

- pcr → ce → cc → manifest → bridge
- memory → ce
- historical_manifest → memory
- oke → ce
- knowledge_records → knowledge_record_host → ce
- context_retention → memory
- context_retention → historical_manifest
- context_retention → knowledge_records
- context_retention → semantic
- manifest → discovery_journal → discovery_review → oke

#### Hybrid RAG, Versioned RAG e GraphRAG

- index → lexical → hybrid → ce
- index → semantic → hybrid
- manifest → versioned → ce
- context_graph → graph → hybrid → ce
- semantic → graph → ce
- card_dependencies → pcr → context_graph
- knowledge_records → context_graph
- plugins → context_graph

#### Agent Registry e resolução

- workspace_cards → arp → agent_registry → orchestrator
- pcr → arp
- knowledge_records → knowledge_record_host → arp
- workspace → operational_agents
- forge → operational_agents
- rumo → operational_agents
- agent_registry → registered_collaboration
- prompt_engine → registered_collaboration → budget

#### Router, orçamento e compactação

- arp → router → budget → compactor → orchestrator
- evals → router

#### Orquestração e Codex Bridge

- workspace_cards → workspace → forge → orchestrator → codex → tools
- card_dependencies → dependency_snapshot → orchestrator
- orchestrator → registered_collaboration → manifest
- registered_collaboration → codex

#### Ferramentas, adapters e MCP

- orchestrator → tools → external
- cc → manifest → bridge → mcp → codex

#### MDD, Diff Analyzer e conciliação

- workspace_cards → forge → tools → mdd → diff → gate
- plugin_sdk → projection → diff

#### Validação, gate, Git e releases

- diff → validation → gate → git → projection → products
- validation → evals
- projection → api_supervisor → dev
- api_supervisor → prod

#### KR, OKE e Architecture Registry

- workspace_cards → kr → knowledge_records → oke → architecture
- knowledge_records → knowledge_record_host → ce
- git → kr
- manifest → oke
- tests_evidence → kr
- card_dependencies → pcr → context_graph → ce
- discovery_journal → discovery_review → oke → pcr
- knowledge_records → scaffold
- knowledge_records → diff → validation
- knowledge_records → gate
- knowledge_records → architecture

#### OAM e telemetria

- core → forge → telemetry → oam → workspace
- workspace_remote_runs → telemetry
- workspace_native_runs → telemetry
- rumo_native_runs → telemetry
- gastro_native_runs → telemetry
- orchestrator → telemetry
- controlled_recovery → telemetry
- prompt_engine → telemetry
- registered_collaboration → telemetry
- delivery → telemetry
- card_dependencies → telemetry
- card_succession → telemetry
- bridge → telemetry
- cc → telemetry
- memory → telemetry
- discovery_journal → telemetry
- discovery_review → telemetry
- dsr → telemetry
- semantic → telemetry
- psr → telemetry
- kr → telemetry
- oke → telemetry
- diff → telemetry
- trello → telemetry
- olx_official → telemetry
- rumo_finance → telemetry
- google_calendar → integration_collector → telemetry
- google_authorization → integration_collector
- microsoft_graph → integration_collector
- dropbox → integration_collector
- github → integration_collector
- gmail → integration_collector
- outlook_mail → integration_collector
- webhooks → integration_collector
- google_drive → integration_collector
- github_actions → integration_collector
- gitlab_ci → integration_collector
- bamboo → integration_collector
- alexa_certificate → integration_collector
- meta_whatsapp → integration_collector
- usda_fooddata → integration_collector
- embedding_local → integration_collector
- embedding_openai → integration_collector
- forge_gateway → integration_collector
- workspace_gateway → integration_collector
- cloudflare_ready → integration_collector
- spider → integration_collector
- olx_https → integration_collector
- olx_browser → integration_collector
- olx_session → integration_collector
- architecture → oam → dashboard
- forge → dashboard
- rumo → dashboard
- workspace → dashboard
- gastro → dashboard

#### Demanda ao conhecimento

- workspace_cards → cvm → psr → pce → dsr → pcr → ce → hybrid → cc → arp → router → budget → orchestrator → tools → codex → diff → validation → gate → git → kr → oke → architecture → oam → workspace
- cc → orchestrator → tools → validation → kr
- card_dependencies → dependency_snapshot → orchestrator
- card_dependencies → pcr → context_graph → graph

#### Fluxo anexo 1 · Camadas

- presentation → api_layer → use_cases → domain → ports → adapters → infrastructure → postgres
- infrastructure → external

#### Fluxo anexo 2 · OKE e contexto

- git → oke → memory → ce → cc → manifest → bridge → mcp → agent_registry
- oke → index → lexical → ce
- oke → versioned → ce
- oke → context_graph → graph → ce
- oke → pcr → cc
- knowledge_records → knowledge_record_host → ce
- card_dependencies → pcr → context_graph
- discovery_review → oke

#### Fluxo anexo 3 · Resolução e execução

- acceptance → arp → agent_authorization → orchestrator → router → budget → compactor → independent_validation
- manual → arp
- deterministic → arp
- semantic_suggestion → arp
- prior_agent → arp
- default_agent → arp
- agent_authorization → fallback
- independent_validation → controlled_recovery → orchestrator
- controlled_recovery → router
- controlled_recovery → agent_registry
- agent_registry → registered_collaboration
- orchestrator → registered_collaboration → budget
- registered_collaboration → manifest

#### Fluxo anexo 4 · Reconciliação de conhecimento

- acceptance → kr → knowledge_records → oke → architecture
- diff → kr
- tests_evidence → kr
- git → kr
- oke → knowledge_bank
- oke → rumo
- oke → gastro

#### Fluxo anexo 5 · OAM

- core_events → monitored_components → telemetry → metrics → oam → structural_view → workspace
- arp → telemetry
- operational_agents → telemetry
- integration_collector → telemetry
- workspace_remote_runs → telemetry
- workspace_native_runs → telemetry
- rumo_native_runs → telemetry
- gastro_native_runs → telemetry
- architecture → oam → operational_view → workspace

#### Fluxo anexo 6 · Plugins

- core → plugin_sdk → plugins → cards → workspace_cards
- cards → task_cards
- cards → market_cards → olx
- cards → record_cards
- plugins → vault
- plugins → settings
- plugins → spider → olx
- plugins → notifications
- plugins → trello → external

#### Fluxo anexo 7 · Rumo

- rumo → rumo_calendar
- rumo → rumo_notebooks
- rumo → rumo_planner
- rumo → rumo_tasks → task_cards
- rumo → rumo_marketplace → market_cards → olx
- rumo → operational_agents → rumo_nutrition
- rumo → operational_agents → rumo_finance
- rumo → operational_agents → rumo_tasks
- rumo → operational_agents → rumo_marketplace

#### Fluxo anexo 8 · OLX

- rumo_marketplace → olx_controller → olx_ledger → olx_worker → olx_browser → olx_session
- olx_worker → olx_https → olx_snapshot → notifications
- olx_controller → olx_chat → olx_webhook → olx_official
- olx_controller → olx_oauth → olx_official

<!-- end:goal003:ledger -->
