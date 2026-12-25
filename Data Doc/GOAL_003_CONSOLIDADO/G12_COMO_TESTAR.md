# G12 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G12_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T05 · Comparar o mesmo pacote nas três fases de ensaio
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs evolution grg
- Critérios: T05
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.
  - Usar usuário local sem privilégios, PostgreSQL 16 de ensaio em diretório privado, porta efêmera, diretório temporário gravável e espaço para as worktrees temporárias. ORBIT_TEST_PG16_BIN deve apontar para a pasta que contém pg_ctl, initdb e postgres. O laboratório cria e encerra seu próprio cluster e filhos locais.

Passos:
1. Executar o comando uma vez. Preservar a saída do candidato e os dois caminhos locais informados ao final. Usar essa mesma execução nos outros critérios do ciclo.
2. Conferir arquivos e nove recibos em candidate. Em reconciliation.events conferir a matriz de versões, ações e o estado do Gate.
3. Comparar commit, manifest, tag e artifact de candidate, homolog e replica. Conferir health.ok e a igualdade dos digests. A réplica local ocupa o papel de PROD isolado.
4. Comparar as provas do supervisor com a execução local de node tools/orbit/control-candidate.mjs test e conferir a recusa do grant booleano.

**Esperado:** Gate exige composição compatível, promoção do artefato validado; versões reais e evidências na UI
**Observado:** Quatro consumidores do Core passaram pelas verificações reais. O mesmo release 1.0.1 e o SHA-256 2f0d01a2b4ecb4e60e00923b727074ab8c54636668dc6e82bb2d6f684c4a1b95 chegaram aos dois destinos saudáveis. O destino real foi recusado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 2. T39 · Isolar o delta de um único produto
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
- Critérios: T39
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.

Passos:
1. Localizar T39 T41. Comparar o catálogo inicial de seis entradas da fixture com a revisão que altera o hash de product.
2. Conferir a lista dos validadores chamados e os pins das cinco entradas inalteradas. Para examinar o escopo DEV real, executar node tools/orbit/cli.mjs evolution inventory e comparar catalog, components e blockers.

**Esperado:** GRG verifica composição global, sem alterar componentes não afetados.
**Observado:** A validação recebeu apenas product. Os cinco pares de chave e prova restantes conservaram a evidência. A inspeção local percorreu 222 entradas e manteve as cinco restrições de produção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 3. T40 · Medir o trecho determinístico sem conflito
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs evolution grg
- Critérios: T40
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.
  - Usar usuário local sem privilégios, PostgreSQL 16 de ensaio em diretório privado, porta efêmera, diretório temporário gravável e espaço para as worktrees temporárias. ORBIT_TEST_PG16_BIN deve apontar para a pasta que contém pg_ctl, initdb e postgres. O laboratório cria e encerra seu próprio cluster e filhos locais.

Passos:
1. Usar o recibo do T05, sem repetir o build. Conferir os dois campos measured em reconciliation.events.
2. Comparar calls, tokens, cpuMicros e source. Executar evolution inventory e comparar os campos de consumo quando não há amostra.

**Esperado:** Gate, validação local, manifesto e promoção simulada ocorrem com zero chamadas adicionais de inferência; comprovar contador/eventos.
**Observado:** Na janela síncrona de decisão, os canais Node HTTP e Undici contaram 0 chamadas, 0 tokens. Sem provedor medido, tokens e chamadas do host ficaram nulos. Promoção material continua desautorizada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 4. T41 · Reaproveitar uma prova dentro da validade
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
- Critérios: T41
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.

Passos:
1. Conferir o segundo planejamento em T39 T41 depois de instalar os recibos ainda válidos. A função de teste extra falha se chamada.
2. No recibo do T05, comparar a origem, versão, tag, artefato e prova dos dois componentes reutilizados.

**Esperado:** Reutilização verificável, sem rebuild/reteste desnecessário.
**Observado:** O segundo planejamento consumiu os recibos sem chamar o validador. A matriz do ciclo conservou as versões de ACM e CONTROL em 1.0.0.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 5. T42 · Invalidar contratos e critérios
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
- Critérios: T42
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.

Passos:
1. No cenário T42 T43, observar as variações de contrato, migrations, versão, configuração e regra de aceite do plugin.
2. Conferir a lista invalidatedBy e a diferença entre uma prova expirada e uma mudança de código. Alterar um campo do recibo e exigir nova validação.

**Esperado:** Invalidar seletivamente provas pertinentes; repetir validações obrigatórias.
**Observado:** Mudanças pertinentes atingiram plugin, extensão e aplicação. Mudança da política de um alvo propagou a revisão aos dependentes. Configuração e aceitação globais invalidaram o catálogo inteiro.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 6. T43 · Percorrer consumidores indiretos
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
- Critérios: T43
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.

Passos:
1. Executar o caso T42 T43. A entrada dos componentes contém as arestas core → plugin → extensão → aplicação.
2. Alterar a fonte de core no plano e inspecionar a causa na aplicação. Conferir o nó independente e repetir com o ciclo do teste.

**Esperado:** Impacto transitivo detectado por grafo.
**Observado:** O núcleo atingiu os três níveis indiretos. A busca terminou com ciclo e conservou as provas independentes. O ciclo integrado também detectou os quatro hosts consumidores.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 7. T44 · Rejeitar falta de escopo, revisão e evidência
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
- Critérios: T44
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.

Passos:
1. Localizar T39 T44 e T44 T46. Inspecionar recusas de dependência desconhecida, prova ausente, duas chaves coincidentes, revisão de impacto divergente e estado observado incompatível.
2. Executar node --test --test-concurrency=1 tools/orbit/control-integration.test.mjs e node tools/orbit/control-candidate.mjs test para verificar a negativa dos caminhos antigos.
3. Conferir blockers em node tools/orbit/cli.mjs evolution inventory. Preservar as dependências ausentes para análise do produto.

**Esperado:** Promoção bloqueada com motivo e precondição.
**Observado:** O gate rejeitou prova ausente e composição alterada. A API recusou a requisição antiga com HTTP 409. O supervisor exigiu recibo protegido e duas assinaturas. O inventário real bloqueou gastro-oceanica/alexa-orbit->gastro-oceanica/ai.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 8. T45 · Preservar um DEV que possui edição concorrente
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/evolution.test.mjs
- Critérios: T45
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.
  - Usar usuário local sem privilégios, PostgreSQL 16 de ensaio em diretório privado, porta efêmera, diretório temporário gravável e espaço para as worktrees temporárias. ORBIT_TEST_PG16_BIN deve apontar para a pasta que contém pg_ctl, initdb e postgres. O laboratório cria e encerra seu próprio cluster e filhos locais.

Passos:
1. Na suíte serial observar T04. A worktree com arquivo local e o grupo ocupado devem continuar no predecessor.
2. No JSON de T05 comparar development.origin, baseline, next.previous e next.pending. Conferir que o candidato segue o commit formal da demanda e que o operador recebe a divergência.

**Esperado:** Não sobrescrever; candidato usa versão identificada e escopo aprovado.
**Observado:** A origem ficou indexada. O diretório workspace-dev preservou o arquivo concorrente. O grupo em uso manteve a baseline anterior e uma reconciliação aberta.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 9. T46 · Rejeitar adulteração posterior à homologação
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/evolution.test.mjs
- Critérios: T46
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.
  - Usar usuário local sem privilégios, PostgreSQL 16 de ensaio em diretório privado, porta efêmera, diretório temporário gravável e espaço para as worktrees temporárias. ORBIT_TEST_PG16_BIN deve apontar para a pasta que contém pg_ctl, initdb e postgres. O laboratório cria e encerra seu próprio cluster e filhos locais.

Passos:
1. Verificar no ciclo T03 T04 T06 o caso altered-after-homolog. O teste acrescenta um byte ao pacote de laboratório logo após a aprovação.
2. Comparar a recusa, o digest de homolog e o de replica após a reposição dos mesmos bytes no diretório de teste. Conferir também a expiração e a troca de assinatura na suíte unitária.

**Esperado:** Promoção rejeitada; somente hash homologado passa.
**Observado:** candidate-drift após alteração dos bytes. A réplica recebeu o hash original. Controle de configuração e prova da homologação também passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 10. T47 · Registrar a próxima geração e alinhar DEV com segurança
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs evolution grg
- Critérios: T47
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.
  - Usar usuário local sem privilégios, PostgreSQL 16 de ensaio em diretório privado, porta efêmera, diretório temporário gravável e espaço para as worktrees temporárias. ORBIT_TEST_PG16_BIN deve apontar para a pasta que contém pg_ctl, initdb e postgres. O laboratório cria e encerra seu próprio cluster e filhos locais.

Passos:
1. Na saída de T05 compare next.revision a candidate.commit. Confira next.verified e o hash da nova baseline nos eventos.
2. Inspecionar next.idle, next.eligible, next.pending e next.previous. Conferir a restauração após falha e o histórico sequencial do supervisor.

**Esperado:** Nova baseline registrada, alinhamento seguro sem perder trabalho.
**Observado:** A composição assinada avançou para a sequência 2 em 82ae58f5e4a2d792a846de341eeda8bc03f19d4a66fd4c03595638cc295f3429. O grupo ocioso recebeu a geração sucessora, o grupo ocupado reteve uma pendência sem perder as mudanças.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json

## 11. T48 · Conferir a projeção local de monitoramento e arquitetura
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs evolution grg
- Critérios: T48
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, Linux, Git e Node 22.22, dependências de desenvolvimento locais, um núcleo livre. Executar em série. Sem chave, login ou autoridade de produção.
  - Usar usuário local sem privilégios, PostgreSQL 16 de ensaio em diretório privado, porta efêmera, diretório temporário gravável e espaço para as worktrees temporárias. ORBIT_TEST_PG16_BIN deve apontar para a pasta que contém pg_ctl, initdb e postgres. O laboratório cria e encerra seu próprio cluster e filhos locais.

Passos:
1. Usar o arquivo indicado em dashboard ou ler Data Doc/GOAL_003_CONSOLIDADO/G12_PAINEL.html e Data Doc/GOAL_003_CONSOLIDADO/G12_EVENTOS.json em modo local seguro. A página é autônoma e funciona sem serviço externo.
2. No histórico OPA comparar esses dois artefatos, o estado de saúde, a baseline, chamadas e tokens. Na matriz OAM localizar consumidores do Core, prova e versão dos itens reutilizados.
3. No terminal rodar node --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs e localizar T48. Comparar relógio no futuro, atraso de mais de 60 segundos, ausência de eventos e bloqueio. Consultar os dois digests em evidence.inputs.reconciliation.

**Esperado:** Versões e revalidado/reusado, estado e consumo real visíveis; atraso/desconhecido explícitos.
**Observado:** O ensaio gravou dois eventos da mesma matriz com nós registrados e recibo conciliado em G09. A réplica mostrou cinco revalidações, dois reúsos e dois alvos lógicos saudáveis ao longo do ciclo. HTML e JSON verificados por código. A integração da tela permanente pertence a G29.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G12_EVIDENCE.json
