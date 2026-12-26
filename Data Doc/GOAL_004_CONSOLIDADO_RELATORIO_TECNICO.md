# GOAL 004 consolidado | Parecer técnico de integração do GOAL 003

## Decisão na entrada de G35

**O pacote está parcial. O gate de promoção está fechado.** 108 critérios aceitos em 111 na matriz G33 (97,3%). Estado geral de 46 em 52 etapas, 88,5% por contagem. A validação da etapa G35 exige a cadeia integral e o cumprimento de R24. P06 em R10, P15 em R21 e P16 em R24 permanecem parciais, com reflexo nos despachos G33, G34 e G35. A publicação em Git conserva o relatório intermediário. O roteiro soma 425,625 créditos de referência. A parcela das etapas aceitas vale 372,5 créditos e equivale a 87,5% do peso do plano. Essas referências descrevem a composição de esforço do planejamento. Custo, tokens faturados e prazo de trabalho restante estão sem medição confiável.

Base do corte G35 `d32d58677fd2e7e61ebd1a0ec7d0378a3132e997`. As referências apontam ao código de cada entrega, ao recibo consolidado e ao hash utilizado. O commit que contém esta edição é recuperável por `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G35_CHECKPOINT.json"`. Cópias anteriores permanecem no histórico, incluindo o registro `1aab36cb6165737b0d18b525ec6e79c352ea60c5`. A decisão adota os limites e dispensas de cada caso. A base de observação da retomada P01 é `24b08076219908f3bdfa3a705bb838aa6cc5b319`. G03 tem seu próprio inventário em `80f89e58e6a95f856bc7bc09d9a538c147f26b24`. O registro de política permite reconciliar o acervo antes de considerar reexecução e exige manter o critério de aceitação de cada etapa.

A entrada de G35 tem base main e origin/main coincidentes. O despacho local é a única alteração de ticket. Os dois relatórios correspondem ao corte desta revisão. O controle permaneceu no HEAD inicial observado em worktree separada. Tags que apontam para a base nesta cópia Git: 0. O consolidado anterior dizia haver 44 etapas sem início porque consultava apenas um subconjunto. O manifesto traz referências de 14 etapas do acervo, verificadas pelo contrato de reuso. O ledger integra as evidências novas e as retomadas, cobrindo todas as etapas.

## Composição e diferenças desde o GOAL 001

A fonte das partes comuns vive nos pacotes versionados. O Forge executa a engenharia. O Workspace concentra demanda, governança e saúde operacional. O Core é uma faixa de compatibilidade independente, sem runtime de produto ou banco. Um plugin de domínio declara dependências, versão de contrato, ACL e ações próprias. Cada consumidor possui uma cópia física e conferida por lock. As aprovações registradas para um candidato só servem para a revisão coberta por seu manifesto.

- Entregas preservadas: identidade de usuário, Grupo e Card, isolamento por produto, catálogo e API de plugin, garantia do gate e jornada anterior têm prova na retomada P01 a P16. O caminho de cada recibo acompanha a matriz da regressão.
- Contratos consolidados: o corte conecta o governo da execução à versão do Card, ao executor e ao commit. A camada de telemetria decorre de observações autorizadas, compondo um registro específico por produto. As fases de qualidade conduzem à revisão da próxima execução. Há automações determinísticas de branch, release, diagnóstico, registro e reuso.
- Falhas corrigidas no delta atual: numeração de Card no Git preservando namespace, compatibilidade na ausência de tabela de identidade e herança de política do Bridge na execução de unidade. O Gate de importação aceita somente referências de tipo de rota geradas na entrada Next de cada runtime. O scanner continua cobrindo referências ausentes reais.
- P15 atualizou o catálogo funcional e os dois documentos de cada produto quando impactados. As 70 regras estão válidas. A revisão de 43 referências manteve o texto das fontes. O registro de arquitetura deriva de dados versionados. Uma modificação na fonte requer projeção e verificação. O tipo de UI e a compatibilidade visual acompanham os registros do proprietário. O corte de regressão antecede a correção de metadados da projeção por P15. Os testes de projeção de P15 cobrem o delta. A integração com dados reais de fornecedor e os comportamentos operacionais externos estão nas dispensas deste corte.

### Fontes comuns

- @orbit/core-source 1.19.344 · `packages/orbit-core` · árvore `c53353d259d5`.
- @orbit/ui-source 1.5.8 · `packages/orbit-ui` · árvore `e462ff2e8a50`.
- @orbit/cards-source 1.2.28 · `packages/orbit-cards` · árvore `f2002de6471e`.
- @orbit/observability-source 1.0.73 · `packages/orbit-observability` · árvore `520c54b1d91a`.
- @orbit/prompts-source 1.0.59 · `packages/orbit-prompts` · árvore `4253af9c543c`.

| Runtime e caminho | Hash da árvore no corte | Segundos por build G33 |
|---|---|---:|
| `forge/app` | `05329b81c330` | 260 |
| `workspace/app` | `0f5aaead00f2` | 212 |
| `products/gastro-oceanica/app` | `4b647d9a5558` | 201 |
| `products/rumo/app` | `dfa85e60d8ad` | 212 |

São tempos do laboratório, em série e com afinidade por um núcleo. Os produtos não dependem de pacotes baixados no runtime por esse roteiro. As dependências de compilação foram instaladas por npm ci offline sobre os locks. O inventário G03 separa 21 alvos de composição de quatro ambientes de produto localizados. `GOAL_003_CONSOLIDADO/G03_INVENTARIO.json` registra o corte de inventário, os diretórios de código e os estados que continuaram desconhecidos. O catálogo de plugins, a classificação de escopo e os hashes das projeções determinam o que se pode gerar. A prova de build foi guardada com o candidato da regressão. A verificação de serviço segue um gate independente do catálogo de fonte.

**Worktrees observadas por leitura, na entrada**

- `orbit` · `d32d58677fd2e7e61ebd1a0ec7d0378a3132e997` · `refs/heads/feature/G35`.
- `orbit-g02-dev` · `3ca8afea4030ec4913795654a84a06d48f465344` · `refs/heads/feature/G02`.

A origem ativa do monorepo é main. A feature/G35 tem escopo DEV e pode integrar por avanço linear com Git. A branch lógica da jornada é uma identidade de testes nos repos selecionados. Branch sem versão de base ou projeto correspondente é recusada. O modelo preserva uma árvore de CONTROL em seu checkout existente. A operação Git de controle, a migração de componente e a promoção não integram a rotina de fechamento de checkpoint. O inventário situa os quatro limites de produto e as áreas comuns pela revisão do merge. Nenhuma publicação de tag ou release operacional foi feita por esta consolidação.

### Diferencial por componente

O campo `goals[].files` de [Matriz com hashes e arquivos](GOAL_003_CONSOLIDADO/G35_REQUIREMENTS_EVIDENCE.json) agrupa os arquivos declarados pelos owners. Para identificar inclusões, mudanças, renomeações e remoções, usar `git diff --name-status 24b08076219908f3bdfa3a705bb838aa6cc5b319 d32d58677fd2e7e61ebd1a0ec7d0378a3132e997 -- packages forge workspace products tools scripts`. Para rastrear a sequência e conciliar nomes alterados, consultar `git log --first-parent --oneline 24b08076219908f3bdfa3a705bb838aa6cc5b319..d32d58677fd2e7e61ebd1a0ec7d0378a3132e997` e o log do caminho. A revisão registrada no recibo também aponta ao relatório por etapa. Um arquivo referenciado para teste não equivale a uma autoria comprovada.

## GOAL 001 e condições de retomada

O GOAL 001 cobre 62 das 67 seções e seus 104 subrequisitos. O cenário determinístico integrou os 22 passos em uma única execução. A seção 52 passou, o ramo assistido continua parcial. A matriz preserva as seções 1, 32, 42, 56 e 57 com resultado parcial. O despacho inicial da matriz consolidada inclui evidências de 14 etapas reaproveitadas dos recibos históricos, com validação de identidade por contrato e SHA-256.

- §1 · Missão integral · PARCIAL
- §32 · Diff Analyzer · PARCIAL
- §42 · Telemetry Engine · PARCIAL
- §52 · Fluxo integrado obrigatório · VALIDADO
- §53 · Documentação obrigatória · VALIDADO
- §54 · Relatório principal · VALIDADO
- §55 · Artefatos estruturados · VALIDADO
- §56 · Definition of Done · PARCIAL
- §57 · Saída final · PARCIAL

O monitor da cobertura conecta os recibos atuais ao controle determinístico do próprio run. Nos anexos, R22 aceita a conferência de vínculos, com §52 validada e §42 parcial. As sete relações de execução e a janela com 24 eventos no Workspace estão separadas da prova assistida em P15. O P03 preservou o recibo de emissão em duas leituras autorizadas. Entrega de referência, consumo de ferramenta e execução do modelo são observações distintas. O status de P14 se limita ao contrato remoto dispensado e ao delta local. P14 recebeu aceite DEV com a verificação autorizada e sete provas locais. A origem do Rumo respondeu sem registros de sessão OLX na janela observada. A situação atual da conta foi classificada como desconhecida. Login real, mensagens e operações sobre contas pessoais ficam fora dos testes executados.

- **P06 · R10 · Integridade de origem.** A cópia histórica de identidade visual diverge da referência fixada. A sequência preservada permite rever 29 grupos, quatro candidatos e oito arquivos. Recuperar a origem integral com revisão e hash verificáveis e reconciliar bindings, testes e mudanças posteriores por símbolo. Preservar o acervo arquivado. [P06 · passos](GOAL_003_CONSOLIDADO/P06_COMO_TESTAR.md)
- **P15 · R21 · Conhecimento e telemetria.** Os quatro catálogos passaram nas 70 regras. Restam 27 registros de conhecimento com revisão vencida. A origem nativa do Workspace ficou indisponível no corte do OAM. Nenhuma das nove relações instrumentadas teve recibo na janela. Usar o índice de 53 grupos, reavaliar as afirmações pelas fontes de cada responsável e vincular o arquivo P08 preservado. Validar a fonte local e uma nova janela observada após recuperação. [P15 · passos](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md)
- **P16 · R24 · Fechamento cumulativo.** A matriz restringe o aceite global das seções 1, 32, 42 e das duas seções finais. Conciliar os recibos aplicáveis e seus limites. Recalcular os gates de 56 e 57 com o verificador de bindings e preservar a separação do ramo assistido. [P16 · passos](GOAL_003_CONSOLIDADO/P16_COMO_TESTAR.md)

O recibo R23 verifica a documentação e a matriz de decisão, conservando as duas seções finais parciais. O fechamento de R24 exige reavaliação dos bloqueadores e dos vínculos da mesma execução. O relatório original GOAL 004 de Cards segue no histórico de origem. O relatório arquitetural do GOAL 002 conserva o corte de P16. A comprovação de até 15 linhas encontra-se no fechamento desta etapa.

## Arquitetura e contratos de manutenção

1. **Card e autorização.** Entidade organizacional, projeto de ambiente, quadro e revisão delimitam o escopo. A revisão de uma demanda registra origem e conteúdo. As projeções de lista, Kanban e detalhe consomem a mesma identidade. A conversão em proposta, a revalidação após edição e o histórico precisam concordar sobre titular e versão. [G04](GOAL_003_CONSOLIDADO/G04_RELATORIO.md), [G30](GOAL_003_CONSOLIDADO/G30_RELATORIO.md), [G31](GOAL_003_CONSOLIDADO/G31_RELATORIO.md) e [G32](GOAL_003_CONSOLIDADO/G32_RELATORIO.md).
2. **Jornada.** O Goal reúne Cards e as dependências, rejeita ciclo, isola acesso, controla critérios e registra falhas. A biblioteca de agentes mantém versões, histórico e aprovação de seleção. A interface apresenta proposta local por campo. Confirmar critérios de negócio precede a proposta técnica. A resolução de referências exige ACL vigente sob o mesmo contexto editorial. [G23](GOAL_003_CONSOLIDADO/G23_RELATORIO.md), [G24](GOAL_003_CONSOLIDADO/G24_RELATORIO.md), [G26](GOAL_003_CONSOLIDADO/G26_RELATORIO.md).
3. **Fila, memória e execução.** A concessão do host vincula checkout, revisão e capacidade. Workspace oferece a demanda e Forge é o executor. Uma quebra de identidade ou perda de lease exige recusa. Revisões de acesso e de contexto invalidam a entrega indevida. PostgreSQL, outbox, Git e índice se conciliam por versão e recibo. O consumidor volta a autorizar cada leitura. A tentativa de reexecução preserva efeito comprovado. [G06](GOAL_003_CONSOLIDADO/G06_RELATORIO.md), [G09](GOAL_003_CONSOLIDADO/G09_RELATORIO.md), [G16](GOAL_003_CONSOLIDADO/G16_RELATORIO.md).
4. **Desenvolvimento e compatibilidade.** A seleção mede o efeito sobre contratos, cobertura, regras e projeções. Um import ambíguo exige revisão. O check deve observar o mesmo candidato em cada consumidor. O gate cruza fontes testadas, staging, identidade e ticket de integração. Forge reconcilia a composição dos plugins. A faixa Core decide em seguida a compatibilidade canônica sem plugins de domínio. Uma regra específica deve ser proposta ao plugin que responde por aquele produto. [G07](GOAL_003_CONSOLIDADO/G07_RELATORIO.md), [G08](GOAL_003_CONSOLIDADO/G08_RELATORIO.md), [G12](GOAL_003_CONSOLIDADO/G12_RELATORIO.md) e [G34](GOAL_003_CONSOLIDADO/G34_RELATORIO.md).
5. **Release e próxima baseline.** A jornada produz branch versionada nos repositórios com mudança, preserva as referências de repositórios intactos e compõe um candidato único. A execução seguinte usa evidência de publicação e recibos de identidade técnica. O manifesto, os objetos Git e os consumidores relevantes fixam o corte. A validação recusa aprovação vencida e substituição do artefato. A prova de laboratório do ensaio DEV foi conservada. [G12](GOAL_003_CONSOLIDADO/G12_RELATORIO.md), [G16](GOAL_003_CONSOLIDADO/G16_RELATORIO.md) e [G25](GOAL_003_CONSOLIDADO/G25_RELATORIO.md).
6. **Aprendizado.** A base de conhecimento distingue fonte, versão, recibo da entrega e decisão de revisão. A autorização depende do corte do ator e do produto. KRs vencidos ficam fora das leituras normais. Uma demanda posterior usa a próxima baseline elegível. Atlas e Portal registram proveniência. O OAM correlaciona eventos, custos e medições permitidas. A telemetria de fallback é local e o modelo de impacto expõe lacunas de evidência. [G27](GOAL_003_CONSOLIDADO/G27_RELATORIO.md), [G28](GOAL_003_CONSOLIDADO/G28_RELATORIO.md) e [G29](GOAL_003_CONSOLIDADO/G29_RELATORIO.md).

### Esquemas, persistência e recuperação

O manifesto está em [roadmap/manifest.json](../roadmap/manifest.json), o checkpoint em [checkpoint.schema.json](../roadmap/checkpoint.schema.json). O índice por dono descreve o conjunto de entradas de origem por hash. O produto grava a autoridade de negócio em banco isolado. Uma execução aplicada guarda revisão, identidade, lease e recibos estruturados. O host mantém referências Git e armazenamento de artefatos por identidade e revisão. Uma fonte de índice continua sujeita à autorização da regra e ao hash da origem. Na retenção em lotes, o checkpoint identifica o último lote confirmado. Em falha dupla, recibo ausente deixa resultado desconhecido. Consultar [P10](Backup%20de%20Documentos/GOAL_003/V4/recibos/P10_RELATORIO.md) e [P11](Backup%20de%20Documentos/GOAL_003/V4/recibos/P11_RELATORIO.md).

Recortes dos objetos de observação do checkpoint e do ledger:

```json
{"goal":"G35","status":"parcial","next":null}
```

```json
{"progress":{"acceptedSteps":46,"steps":52,"matrixAccepted":108,"matrixTotal":111,"pending":["R10","R21","R24"]}}
```

Para alterar contratos, selecionar o dono canônico e registrar a compatibilidade que o produto precisa preservar. A evolução de banco usa migrations ordenadas e compatíveis com o schema anterior. Aplicar em banco descartável e verificar o número da versão, os dados sintéticos e a reentrada. O reset automatizado fica restrito ao ambiente criado pelo teste. Para serviço, promover pelo pipeline autorizado em cada ambiente, medir a saúde contra o mesmo candidato e manter referência de recuperação. Em rollback revalidar a composição e os dados antes de encerrar o incidente. A reconciliação em G09 preservou a versão dos efeitos e a decisão de retry. Em G33 as oito bases receberam a aplicação real do schema em isolamento.

### Políticas, agentes e desempenho

G20 seleciona a capacidade por autorização, orçamento e política. A qualidade combina o seletor normalizado `(valor − 1) / 99` com parâmetros e evidências locais. A reserva antecede chamada. A quota disponível por conta reduz candidaturas. A volta após erro transitório exige tentativa idempotente e reavaliação de consentimento. Uma autorização anterior não concede acesso a outro provedor. A continuidade preserva aquilo que foi concluído, com recibo e política atuais. A qualificação dos agentes é por versão e papel. A biblioteca usa o histórico de execução autorizado e rejeita associação não permitida. Custos de reserva, consumo observado, deduções e projeção permanecem separados. Consultar [G18](GOAL_003_CONSOLIDADO/G18_RELATORIO.md), [G20](GOAL_003_CONSOLIDADO/G20_RELATORIO.md) e [G26](GOAL_003_CONSOLIDADO/G26_RELATORIO.md).

Em G29 são observadas as associações aplicáveis por execução. Tokens e preços do catálogo são as referências válidas no escopo do contrato e do recibo. Para aferir economia, executar o mesmo corpus, política de acesso e versão de fonte em ambiente autorizado. Comparar a taxa de acerto, o custo medido, o volume de chamadas e a qualidade da prova. As medidas sintéticas ficam identificadas por classe. Uma nova referência de preço implica revalidação de cota.

### Segurança, isolamento e limitações

As vinculações de sessão usam usuário, escopo de produto, Grupo e autorização vigente. Um formulário cuja revisão venceu deve ser recusado antes de escrever. Metadados de ferramenta mantêm versão, tipo, origem e resultado. O produto sem capacidade de IA mantém apenas as primitivas funcionais genéricas. Na consulta de conteúdo contextual, a negociação é explícita, a política limita a fonte e a operação conserva apenas o necessário. Em Forge as operações de Git são autorizadas pela política plana, revisão aprovada e estado do índice. Os fluxos de simulação compartilham a identidade de auditoria, com barreiras de escrita e isolamento de produto. O relatório de versão aponta o comando autorizado para recuperar um fluxo por delta.

## Regressão

Na primeira rodada integrada, os quatro produtos registraram 3.032 aprovações, 10 falhas e 29 saltos em 3.071 casos. Os sete casos de autorização do Bridge passaram na repetição do arquivo, com 10/10. As três falhas do Git expuseram o caso do prefixo de Card e dois produtos sem a tabela opcional de identidades. As quatro repetições de Git passaram em 20 casos. Os quatro builds, oito inicializações de schema em banco privado, verificações de tipo e lint passaram. Na faixa Core, o verificador foi corrigido para reconhecer as declarações geradas pelo Next sem dispensar o restante dos imports. Esse gate passou no clone limpo. Os deltas permanecem separados dos totais da primeira execução.

Na revisão transversal, 30/30 critérios próprios tinham vínculo de prova e dez verificações focais passaram novamente no corte anterior. A segunda revisão confrontou 91 entradas inalteradas e seis recibos atualizados. A dependência de G33 mantém a decisão formal parcial.

O registro dos 108 aceites da matriz original de G33 classifica 93 como fixtures, 13 como provas reais e dois como inspeções estáticas. A decisão de aceite das etapas considera também o todo dos critérios da mesma etapa e as dependências fortes ou de revisão. A retomada da sessão é reprodutível por ticket e o programa continua parcial. Os tempos de build estão publicados em segundos de parede do candidato por host descartável. O nome prod designa o produto Workspace em comandos de seleção do teste. Todos os comandos de escrita de teste trabalharam em cópias e bancos DEV. Os ensaios usaram HTTP, projeções, arquivos, fixtures sintéticas e Git local, com roteiro de testes visuais nos recibos. O host não permite inspeção visual de navegador. A simulação de promoção é restrita a DEV.

### Critérios do agregador

- T01 · pass · G01 mediu as APIs antes e depois, 171 casos web e oito verificações de tipos. G33 cobre os quatro produtos, contratos do Core e repetições das falhas de autorização e Git. P15 prova as mudanças de grafo por 15 testes de representação.
- T36 · pass · A sequência integrada de G16 passou no laboratório. A revisão complementar de G34 verificou a resolução das dependências e o mesmo artefato, a falha por autorização e a nova baseline. As reposições das provas integradas ocorreram em clone isolado.
- T37 · pass · Quatro builds com oito inicializações de schema passaram. As sete falhas do Forge e três de integração Git ficaram nos recibos iniciais. A prova por delta foi verificada pelos quatro ambientes e pelo Core. Browser dispensado no host.
- T38 · pass · Inventário, dois blocos Markdown e a matriz de arquitetura reproduzidos em série sobre a mesma entrada. Cada comando retorna o delta e preserva os hashes de origem.
- R23 · pass · O relatório traz as seções da matriz, entregas, Git, dependências e o roteiro de verificação para a entrega seguinte. Os pendentes de §§56 e 57 estão destacados.
- R24 · blocked · P06 em R10, P15 em R21 e P16 em R24 permanecem parciais, com reflexo nos despachos G33, G34 e G35. A publicação em Git conserva o relatório intermediário.

## Roteiro de verificação funcional e visual

A prova neste host está limitada a testes em CLI, HTTP e de projeção com dados autorizados. O ensaio manual requer máquina permitida para essa atividade. No laboratório DEV usar as dependências do lock e PostgreSQL 16 em socket local, `ORBIT_TEST_PG16_BIN` definido e porta efêmera. Iniciar uma fixture por vez, testar com dados sintéticos e encerrar o processo local ao concluir. A execução deste roteiro está sujeita aos limites do proprietário. Até segunda ordem, verificações com provedores reais, usuários, intervenção manual e prova externa foram dispensadas. Não houve execução de navegador, publicação em produção ou alteração operacional em produto. O resultado de ambiente efêmero permanece atribuído ao seu próprio corte.

| Experiência | Rota ou entrada e ação | Esperado, observado e recibo |
|---|---|---|
| Card, filas e histórico | `node tools/orbit/card-workspace.mjs` imprime a URL da cópia DEV e o código efêmero. Em Workspace → Quadros → Cards, criar e mover, reabrir em duas sessões, salvar a revisão e testar o formulário antigo. | A lista e o quadro devem ter a mesma identidade. Atualização vencida é recusada. Os ensaios passaram via HTTP em [G31 · passos](GOAL_003_CONSOLIDADO/G31_COMO_TESTAR.md). |
| Autoria | Na experiência de Cards, abrir a ação de refinar, confirmar um requisito de negócio e sugerir casos de teste. Revisar e aceitar campos, reler o histórico. | A prévia é editável. A confirmação é por campo, com identificação do ator e do fornecedor local. Em [G32 · passos](GOAL_003_CONSOLIDADO/G32_COMO_TESTAR.md), 36 casos do fluxo autenticado e de regressão passaram. |
| Jornada e agentes | `node tools/orbit/feature-workspace.mjs` e `node tools/orbit/agent-library-workspace.mjs` no DEV, separadamente. Usar tags manuais e automáticas, vincular dois Cards, simular falta de autorização e alterar uma revisão. | Respeitar a ACL na proposta e invalidar o aceite quando a revisão exige. Respostas DEV e motivos em [G24 · passos](GOAL_003_CONSOLIDADO/G24_COMO_TESTAR.md), [G25 · passos](GOAL_003_CONSOLIDADO/G25_COMO_TESTAR.md) e [G26 · passos](GOAL_003_CONSOLIDADO/G26_COMO_TESTAR.md). |
| Versão e composição | No roteiro da jornada, conferir entrega em dois repositórios e o terceiro preservado. Tentar fechar com aprovação antiga apenas na fixture. | O recibo cobre duas cargas, duas tags e quatro revisões. A negação e o novo manifesto são reproduzíveis em [G25 · passos](GOAL_003_CONSOLIDADO/G25_COMO_TESTAR.md). |
| Arquitetura e conhecimento | Abrir Arquitetura no Workspace autorizado e conferir o fluxo de contexto e suas dependências. No Atlas e Portal selecionar a fonte e comparar a prova do corte da tela com a seleção autorizada. | A projeção e os contratos passaram nos ensaios registrados em [G27 · passos](GOAL_003_CONSOLIDADO/G27_COMO_TESTAR.md), [G28 · passos](GOAL_003_CONSOLIDADO/G28_COMO_TESTAR.md) e [P15 · passos](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md). O dashboard informa o que está medido e o que não foi observado. |
| Fontes e produtos | Conferir a composição projetada nos quatro catálogos funcionais, consultar a placa de disponibilidade do produto e simular um consumidor incompatível no ensaio privado. | Cada runtime deve conservar seus plugins físicos, regras e projeções. Incompatibilidade bloqueia o Gate. Conferir [G07 · passos](GOAL_003_CONSOLIDADO/G07_COMO_TESTAR.md), [G12 · passos](GOAL_003_CONSOLIDADO/G12_COMO_TESTAR.md) e [G34 · passos](GOAL_003_CONSOLIDADO/G34_COMO_TESTAR.md). |
| Saúde e custos | Conferir o delta no mapa de dependências, o contador de consumo e a correlação de check pelo roteiro de observabilidade. | Associações do OAM exibem a janela observada, sem assumir a cobertura total de um catálogo. Conferir [P14 · passos](GOAL_003_CONSOLIDADO/P14_COMO_TESTAR.md), [P15 · passos](GOAL_003_CONSOLIDADO/P15_COMO_TESTAR.md) e [G29 · passos](GOAL_003_CONSOLIDADO/G29_COMO_TESTAR.md). |

## Operação dos scripts e CI

Na raiz, em checkout Git completo com a árvore de entrega, usar Python 3 e Node locais. Scripts de consulta são somente leitura salvo a opção explícita de gravação. Se houver delta inesperado, conferir recibos, origem e gates do componente novo. Restaurar a origem confirmada em clone novo antes de atribuir um erro à arquitetura. As suites anteriores foram selecionadas pela evidência e por hash. Flags do usuário para provedores permanecem ativas.

| Checagem | Comando | Resultado no corte |
|---|---|---|
| Manifesto | `python3 -B scripts/roadmap.py validate` | Valida a estrutura de 52 etapas e 111 IDs. |
| Pacote | `python3 -B scripts/bootstrap.py check` | Arquivos e contratos íntegros no pacote atual. |
| Roteiro e tickets | `python3 -B scripts/test_roadmap.py` e `python3 -B scripts/test_dispatch.py` | Conferem finalidade das dependências e limites de execução em laboratório. |
| Inventário offline | `python3 -B scripts/regression_matrix.py` | A seleção determinística de 49 responsáveis reproduz a composição do recibo G33. T37 é o teste do próprio executor. |
| R23 e ledger | `python3 -B scripts/goal003_closure.py --check` | A detecção padrão é dry-run. --write grava somente o ledger e as seções de inventário entre demarcadores dos dois relatórios. --check retorna código 1 em divergência. Os insumos de G35 fazem parte da decisão agregada e ficam fora do próprio hash de fontes. |
| Projeção | `node tools/orbit/architecture/generate-diagrams.mjs --check-projection` | Fonte e grafo web conferem nas 25 vistas de arquitetura. |
| Cobertura | `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings` | Prova única determinística, IDs separados do ramo assistido e cinco seções parciais. |
| Locks de fonte | `node tools/orbit/cli.mjs shared check` | Cinco fontes compartilhadas verificadas sem novos locks no P15. |
| Matriz por produto | `node tools/orbit/cli.mjs regression --run --runtime dev` | Executar só em DEV isolado com Node e npm oficiais e PG local, substituindo dev pelo ID autorizado para uma nova prova. Recibos em G33. |

Réplica em CI requer histórico Git e caminhos dos recibos consolidados. O comando de escrita gera os dados e os blocos dos relatórios em bytes estáveis sobre os mesmos arquivos de origem e a mesma versão do script. Para um corte novo, preservar o texto revisado e os marcadores, atualizar as provas por proprietário, regenerar o inventário, comparar os limites do recibo e executar novamente o validador de cobertura e o dispatcher. Em uma cópia temporária, recuperar o escopo documental por versão Git se necessário. As páginas técnicas anteriores continuam no histórico do Git e permanecem fora do código entregue.
[Resumo executivo](GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md) · [Matriz com hashes e arquivos](GOAL_003_CONSOLIDADO/G35_REQUIREMENTS_EVIDENCE.json) · [Roteiro G35](GOAL_003_CONSOLIDADO/G35_COMO_TESTAR.md) · [Artefato G33](GOAL_003_CONSOLIDADO/G33_EVIDENCE.json)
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
| P06 | [Revisar os grupos de identidade visual](GOAL_003_CONSOLIDADO/P06_RELATORIO.md) | parcial | `7e6d774c3c` |
| P07 | [Integrar o resultado do Diff Analyzer](GOAL_003_CONSOLIDADO/P07_RELATORIO.md) | validado | `5ae4b6e1d6` |
| P08 | [Correlacionar operações assíncronas](Backup%20de%20Documentos/GOAL_003/V4/recibos/P08_RELATORIO.md) | validado | `9975e6c872` |
| P09 | [Medir recursos externos e GPU](Backup%20de%20Documentos/GOAL_003/V4/recibos/P09_RELATORIO.md) | validado | `9975e6c872` |
| P10 | [Completar a retenção de telemetria](Backup%20de%20Documentos/GOAL_003/V4/recibos/P10_RELATORIO.md) | validado | `9975e6c872` |
| P11 | [Validar falhas e recuperação](Backup%20de%20Documentos/GOAL_003/V4/recibos/P11_RELATORIO.md) | validado | `9975e6c872` |
| P12 | [Verificar gateways e Cloudflared](Backup%20de%20Documentos/GOAL_003/V4/recibos/P12_RELATORIO.md) | validado | `9975e6c872` |
| P13 | [Verificar o transporte de migração de credenciais](Backup%20de%20Documentos/GOAL_003/V4/recibos/P13_RELATORIO.md) | validado | `9975e6c872` |
| P14 | [Verificar Rumo e OLX](GOAL_003_CONSOLIDADO/P14_RELATORIO.md) | validado | `ac80499f1f` |
| P15 | [Revalidar arquitetura e produtos](GOAL_003_CONSOLIDADO/P15_RELATORIO.md) | parcial | `4f6748f1dc` |
| P16 | [Consolidar e decidir o encerramento](GOAL_003_CONSOLIDADO/P16_RELATORIO.md) | parcial | `1d9bf90470` |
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
| G33 | [Regressão integrada, automações e evidências finais](GOAL_003_CONSOLIDADO/G33_RELATORIO.md) | parcial | `b18e1ca572` |
| G34 | [Astra: revisão transversal crítica e correção de lacunas](GOAL_003_CONSOLIDADO/G34_RELATORIO.md) | parcial | `7c2c421b5b` |
| G35 | [Consolidação final, relatórios GOAL 004 e handoff](GOAL_003_CONSOLIDADO/G35_RELATORIO.md) | parcial | este corte |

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
| R10 | blocked | static | A prova de origem está truncada, com hash histórico divergente. A conferência de oito arquivos não recupera a fonte perdida. |
| R11 | pass | fixture | Checkpoint de P07. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R12 | pass | fixture | Checkpoint de P08. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R13 | pass | fixture | Checkpoint de P08. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R14 | pass | fixture | Checkpoint de P09. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R15 | pass | static | Checkpoint de P10. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R16 | pass | fixture | Checkpoint de P10. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R17 | pass | fixture | Checkpoint de P11. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R18 | pass | real | Checkpoint de P12. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R19 | pass | fixture | Checkpoint de P13. Aceite no escopo do proprietário. Conferir a coluna delta e a rodada integrada. |
| R20 | pass | fixture | P14 · R20 foi verificado em DEV com sete testes locais, sem falhas ou saltos. O aviso de expiração passou com transporte simulado. A leitura nativa do Rumo respondeu sem evento de sessão na amostra. A saúde da conta continua desconhecida e o runtime aparece divergente no preflight. A decisão do operador dispensou conta real na OLX e comprovação interativa até segunda ordem. Válido para a leitura e as verificações locais em DEV. Qualquer atestado de sessão vigente ou implantação operacional fica fora deste aceite. |
| R21 | blocked | real | P15 · KR em dia nos cinco escopos. Das 32 chaves, 27 receberam revisão funcional e cinco já estavam vigentes. O plano oficial passou de 27 pendências em 53 grupos para zero. Os quatro catálogos mantêm 70 regras atuais. O total de testes desta retomada inclui 300 casos de contrato e uma prova do adaptador do Workspace em PostgreSQL 16 descartável. OAM parcial. Workspace nativo indisponível em 1 h e 24 h. A janela de 24 h amostrou 20 eventos e registrou zero de nove conexões instrumentadas. A API e a web responderam HTTP 200. A inspeção local identificou 185 de 190 migrações aplicadas. Faltam 343 a 347. A consulta depende da relação criada pela 347. A reprodução isolada delimitou a falha de esquema. R21 permanece bloqueado pela leitura operacional. R22 passou por conferência dos vínculos da execução original. A base histórica e a revisão assistida seguem parciais. |
| R22 | pass | static | P15 · Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada. A prova de cobertura conserva as lacunas do produto. |
| R23 | pass | real | P16 · R23 passou. A matriz tem 62 de 67 seções aceitas, 104 de 104 subrequisitos validados e 22 passos determinísticos correlacionados na mesma execução. A avaliação assistida continua parcial. A revisão dos 13 critérios da Definition of Done confirmou oito aceitos e cinco parciais. O OKE tem 32 chaves atuais e 0 vencidas. 27 entregas e 53 grupos de revisão resolvidos. A leitura DSR em modo de proposta registrou zero divergências nas 27 chaves. Os quatro catálogos mantêm 70 regras vigentes. A prova automática recalculada manteve o mesmo resumo no corte atualizado. |
| R24 | blocked | static | P16 · R24 continua bloqueado. Faltam evidências de origem e efeitos dinâmicos em §32 e atribuição, retenção e correlação operacional em §42. O resultado mantém §§1, 56 e 57 em aberto. P06/R10 exige dados históricos suficientes para confirmar a identidade dos agrupamentos. P15/R21 depende do retorno do Workspace nativo, da amostra de conexões e da conciliação operacional. Rever P16/R24 após o novo corte das fontes responsáveis. |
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
| T37 | pass | fixture | Migrações, unitários de API e web, integração, typecheck, lint e build dos quatro ambientes locais. Execução no socket PostgreSQL privado. Teste de navegador dispensado. Sem publicação ou homologação operacional. Ver resultados iniciais e repetições por delta. |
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
