# Mapa de Goals — auditoria reversa do Orbita por um projeto demonstrativo

**Objetivo:** organizar a validação completa do projeto Orbita em jornadas de feature, Cards contextualizados e evidências funcionais reproduzíveis. Este mapa é abstrato e considera os Goals e capacidades já definidos como parte do baseline executado; não conjectura que algum deles esteja pendente. A auditoria verifica o comportamento e a cobertura presentes no projeto.

## Entrada do programa AUD-000

Este é o último kit estruturante preparado diretamente pelo editor. Para o trabalho seguinte, toda demanda passa pela Orbita. A extensão do VS Code atende intervenções estruturantes com a mesma identificação, revisão, prompt, contexto, regras, permissões, modelos, agentes, histórico, telemetria, versionamento, aceite e retomada da aplicação. Workspace registra a demanda. Forge executa a engenharia.

A definição física em [current.json](../data/cards/orbita/AUD-000/current.json) contém o prompt coordenador, as nove jornadas e os 23 Cards iniciais com critérios, perfis e dependências. O [guia operacional](../data/knowledge/orbita/AUD-000.md) descreve vinculação e retomada. O programa começa em AUD-000. A verificação das fontes de telemetria abre a medição e a leitura da economia ocorre depois do processamento interno.

### Preparação reproduzível

- `node tools/orbit/validator-kit.mjs` mostra a ordem por dependências.
- `node tools/orbit/validator-kit.mjs --card AUD-000` prepara o título, o prompt de entrada e o perfil solicitado para o programa.
- `node tools/orbit/validator-kit.mjs --manifest` lista os recursos resolvidos e os hashes das fontes físicas.
- `node tools/orbit/validator-kit.mjs --card AUD-080-C03 --expected HASH` interrompe a prévia se o hash físico divergir da referência previamente aceita. Substitua HASH pelo valor real.

A prévia prepara material para o projeto raiz. O acionamento é manual pela Orbita. O operador associa os identificadores externos aos registros autorizados no quadro de desenvolvimento. O programa tem um único ponto de entrada. O manifesto de cada execução inclui os IDs reais e revisões de origem. A cada alteração, o host atualiza o contexto do trecho impactado e preserva os resultados históricos.

## Autoridade de conteúdo em toda a Orbita

Quando um mesmo conteúdo existir em arquivo físico versionado no Git e no banco, **prevalece o arquivo físico da revisão autorizada**. A regra abrange qualquer artefato, em qualquer pasta ou formato. Vale tanto para uma regra antiga quanto para um Goal novo, um prompt, uma skill, um roteiro ou uma configuração.

Se o banco possuir uma edição diferente, mostre a diferença permitida e preserve o delta. Uma inconsistência exige aviso com identificação, origem, motivo, revisões e impacto. Suspenda a ação afetada até a decisão registrada. Qualquer exceção à precedência precisa de justificativa rastreável. As permissões, transações, revisões monotônicas e trilhas de execução continuam sob gestão do host. AUD-080-C03 cobre leitura, escrita, busca, importação e retomada nas duas interfaces.

## Jornada, versão e entrevista

Uma jornada reúne Cards e critérios por feature. O programa pode ser disparado uma vez, com retomada por identidade. Cards e tentativas da mesma entrega compartilham a branch lógica de feature segundo o fluxo Git vigente. Um repositório com alteração recebe a referência física correspondente. Registre origem, baseline, manifesto integrado, evidências e candidato. A promoção segue os gates e autorizações da Orbita.

A entrevista substitui a caixa de comentários. A IA propõe alterações, a pessoa vê o antes e depois e decide. Aprovação usa a revisão esperada e segue o fluxo de gravação versionado. Em conflito, a pessoa recebe a comparação atualizada. O histórico anterior permanece consultável. Sub-Cards substituem subtarefas e sub-Goals agrupam entregas com aceite próprio. O despacho de código tem ação explícita na aba Desenvolvimento.

## Cards bloqueados e Goals interrompidos · v1.2.0

O próprio AUD-000 registra o impedimento e consulta a trilha física antes de preparar cada prompt. O integrador usa `--record-event` com os dois hashes aceitos e a entrada JSON autorizada. O kit grava `events` e o índice `cards` na mesma troca de arquivo. Em cada despacho, `--step` interrompe a preparação com código 2 se houver pendência. O Card AUD-020-C03 valida também a apresentação da trilha no produto. A pessoa vê imediatamente o motivo, a origem direta ou herdada, a consequência, quem responde, qual decisão ou correção falta e em que ponto a jornada parou. Identifique também os Cards dependentes e as frentes que podem seguir.

| Situação | Ação |
|---|---|
| Esperando uma decisão | Mostrar pergunta, alternativas, responsável e condição de aceite. |
| Inconsistência de fonte, código ou regra de negócio | Apresentar a divergência, a versão afetada e a prova necessária para corrigir. |
| Colisão de escrita ou revisão | Identificar as partes, resguardar os deltas e reconciliar a referência antes da retomada. |
| Goal interrompido | Mostrar o motivo em cada Card atingido, vincular a tentativa anterior e o último passo seguro. |
| Uma de várias causas resolvida | Manter as demais visíveis. Quando todas tiverem solução, aguardar a retomada autorizada. |

A definição física aponta para [history.json](../data/cards/orbita/AUD-000/history.json). O [guia de eventos](../data/knowledge/orbita/AUD-000.md#histórico-físico-e-recibos-por-card) contém o formato de entrada e os critérios. Use `node tools/orbit/validator-kit.mjs --history --card AUD-020-C03` para ler os eventos vinculados. O parecer final reconcilia os critérios obrigatórios com impedimentos em aberto.

## Acesso e dados sintéticos para a primeira versão

O kit 1.3.1 usa a mesma identidade ROOT informada pelo operador como referência para os ambientes autorizados. Cada ambiente autentica e confirma o perfil em sessão própria. A definição física contém apenas as referências de configuração do host. A vinculação e a validação das credenciais ocorrem no fluxo de execução autorizado.

| Card obrigatório do kit | Condição de aceite |
|---|---|
| AUD-050-C03 · Workspace | Somente ROOT opera o Workspace nesta fase. A estrutura de Grupos e os vínculos de ambiente ficam aplicados. A operação compartilhada é futura. |
| AUD-050-C04 · Rumo | RBAC efetivo no backend e na interface. Papéis do catálogo com dados sintéticos de trabalho coerentes e isolamento entre Grupos. |
| AUD-050-C05 · Gastro Oceânica | RBAC efetivo no backend e na interface. Papéis com dados sintéticos de agenda e prontuário, isolados por unidade, papel e autorização do registro. |

O coordenador recebe a política desde o inventário e exige os três recibos no fechamento. Cada lacuna recebe impedimento na jornada correspondente. As provas incluem contagens e IDs de teste autorizados, sem conteúdo pessoal. Consulte o [guia do kit](../data/knowledge/orbita/AUD-000.md#operação-por-produto-nesta-versão) para as verificações por domínio.

## Kit de recursos e modelos por etapa

O kit deve ser tratado como catálogo integrado, e não como pastas independentes de prompts. Cada recurso recebe identidade, tipo, origem/projeto dono, categoria, versão/hash, capabilities, compatibilidade, permissões/escopo, dependências, modo de execução, estado de validade e referências de uso. Tipos incluem modelos/providers, agentes, skills, MCPs/ferramentas, prompts/templates, scripts/automations, plugins/extensões e outros recursos carregados pelo host.

Uma **configuração de etapa** compõe esses recursos: perfil padrão do projeto → override opcional de Goal → override de sub-Goal → override de prompt/ação. Herança mantém consistência e o override cobre necessidades específicas; incompatibilidades e escopo de permissão bloqueiam a composição. Na execução, registrar o modelo/provider e parâmetros efetivos, versões/hashes dos recursos carregados, origem do perfil e overrides, para reproduzir e auditar o resultado. O catálogo deve distinguir recursos disponíveis, aprovados/compatíveis e efetivamente carregados.

## Roteiro de teste acionado pela pessoa

Cada jornada/ação de teste expõe campo editável para instruções ou prompt, indicador de execução determinística ou não determinística, seleção independente de captura (imagem/vídeo/ambos/nenhum) e botão explícito **Executar teste**. Salvar o roteiro não o executa. A execução registra versão do texto, perfil/recursos escolhidos, ambiente, papel, fixture, resultado e artefatos selecionados. Testes determinísticos devem usar passos e dados controlados; roteiros assistidos identificam claramente a parte variável. Execução em ambientes que possam causar efeitos externos exige fixture/sandbox e autorização apropriadas.

## Projeto demonstrativo sugerido

**Oficina Clara — SaaS de assistência técnica de bicicletas.** Candidato demonstrativo para avaliar cobertura sobre o projeto inteiro: receber bicicleta, registrar cliente/problema, fazer triagem/orçamento, agendar reparo, acompanhar serviço e registrar retirada. Exercita perfis, permissões, cadastros, listas/Cards, agenda, notificações, anexos, relatórios e telas responsivas sem reutilizar dados reais. A escolha final deve ser comparada ao inventário completo de capacidades. Dados e contas de teste são sintéticos e isolados.

Estoque/peças, faturamento e pagamentos entram como lacunas a investigar, não como funcionalidades presumidas. IA assistiva só entra se houver capacidade e autorização próprias; o projeto demonstrativo não precisa habilitar IA para testar o restante da plataforma.

## Jornadas do programa

```text
  AUD-000 Programa de auditoria integral
   ├─ AUD-010 Inventário do projeto e do kit de recursos
   ├─ AUD-020 Modelo de Goals, sub-Goals, Cards e prompts
   ├─ AUD-030 Projeto demonstrativo e cobertura do domínio
   ├─ AUD-040 Roteiros de teste acionados pela pessoa e evidências
   ├─ AUD-050 Jornadas de feature de todos os produtos/componentes
   ├─ AUD-060 VS Code/Codex e outros pontos de entrada relevantes
   ├─ AUD-070 Telemetria interna e economia calculada pelo Orbita
   ├─ AUD-080 Knowledge, Cards, migração e back_docs
   └─ AUD-090 Apresentação técnica + negócios
```

A primeira ação de AUD-080 é C03, vinculada a AUD-020. O arquivo documental depende também de AUD-050. O inventário integral classifica as features antes de decidir sua decomposição. Goals de infraestrutura (modelo, roteiros/evidência, estrutura documental) podem habilitar ferramentas comuns, mas não delimitam quais features do Orbita entram. Cada feature inventariada vira jornada ou é ligada a uma jornada existente. Correções descobertas voltam à própria jornada/Goal como Cards rastreáveis e recebem regressão relacionada. Dependências técnicas reais são registradas pelo que o código, os contratos e a operação demonstrarem, não presumidas pelo número ou recência dos Goals.

## Goals e critérios de saída

| ID | Jornada | Resultado verificável / limite | Donos de trabalho |
|---|---|---|---|
| AUD-010 | Inventário integral e kit de recursos | Mapear recursos e features do projeto inteiro; classificar projeto, categoria, origem, versão, compatibilidade, permissões e consumidor. Separar estado encontrado de status de execução do Goal; não inferir ausência a partir de uma lista parcial. | Inventário/arquitetura + integrador + UX |
| AUD-020 | Jornada e entrevista | Exercitar sub-Cards, sub-Goals, proposta, recusa, aprovação por revisão, conflito e histórico consultável. | Produto + engenharia + UX/UI |
| AUD-030 | Projeto demonstrativo e cobertura | Escolher o domínio após comparar a matriz integral; documentar regras, papéis, estados, erros e fixtures sintéticas. Não inventar recursos de domínio do Orbita. | Domínio + arquitetura + UX/UI |
| AUD-040 | Roteiros e evidências acionados pela pessoa | Campo editável, classificação determinística/assistida, opções imagem/vídeo/ambos/nenhum e execução somente por clique. Registrar artefatos e resultados sem alegar execução antecipada. | Automação/browser + UX/UI |
| AUD-050 | Jornadas de feature de todo o projeto | Cobertura classificada por feature, produto, runtime, componente, papel, API/persistência e evidência; validar interface e comportamento. Cada falha vira Card dentro da jornada relacionada e recebe regressão. | Engenharia por domínio + UX/UI + especialistas necessários |
| AUD-060 | Paridade entre canais | Trocar a interface durante a mesma execução e demonstrar autorização, contexto, histórico e versão equivalentes. | Engenharia de integrações + revisão |
| AUD-070 | Telemetria interna e economia | Usar eventos e APIs internos do Orbita para registrar consumo e calcular economia depois do processamento. Definir unidades, fórmula, baseline, completude e ACL; identificar estados estimados/desconhecidos separadamente. | Observabilidade/API + análise de produto + UX/UI |
| AUD-080 | Conciliação e arquivo | Verificar precedência física universal, aviso de inconsistência, referências, restauração e arquivo em `back_docs`. | Inventário + engenharia |
| AUD-090 | Síntese para apresentação | Cruzar arquitetura, jornada técnica e impacto de negócios usando evidências dos Goals anteriores. Manter o roteiro em `apresentacao_pp.md`. | Agente técnico + agente de negócios + integrador |

## Reutilização em cada feature

O modelo de AUD-050 usa a identidade do projeto e da feature para agrupar os Cards. A matriz cobre ambiente, superfície, papel e cenário. O inventário identifica o total aplicável por produto e o piloto da Oficina Clara cobre o ciclo de uma bicicleta. Fluxos exclusivos recebem validação no produto de origem. Automatize inventários, comparação, validação e coleta por script. Cadastre recursos reutilizáveis no catálogo da Orbita com escopo por projeto. Exponha ao MCP apenas as capacidades autorizadas. Concilie engenharia, UX/UI e os demais especialistas por entrega.

## Protocolo de visita e evidências

Registre ambiente, revisão, rota, papel, fixture, passos, esperado, observado, autorização e persistência. Se a pessoa selecionar mídia, capture os formatos escolhidos em condições equivalentes antes e depois da correção. Classifique diferenças funcionais, visuais, de acessibilidade, conteúdo e ambiente.

## Fechamento da versão

Feche pela matriz integral e registre o parecer de aptidão. Lacunas comprovadas viram Cards da própria jornada com responsável, aceite e regressão. A documentação é classificada e reconciliada antes do arquivo em `back_docs`. Fontes ativas mantêm seus leitores e contratos até o aceite da transição. Consulte somente a API interna da Orbita para o consumo e a economia já processados. Use o roteiro da raiz para relacionar as provas à decisão de estabilidade.

## Recibo de preparação local do kit 1.0.0

| Verificação | Resultado observado |
|---|---|
| Origem | Checkout local em `main`, base `6a7b6425`. A versão física em preparação inclui alterações de trabalho. |
| Fontes públicas | Git reconheceu a definição JSON e o guia em Markdown. As regras de exclusão preservam arquivos operacionais vizinhos. |
| Grafo | Prévia de AUD-000 com nove jornadas, 19 Cards e 28 entradas ordenadas. A conferência com o hash do manifesto aceitou a revisão correspondente. Uma referência divergente interrompeu a prévia com aviso. |
| Instrução geral | AGENTS.md, experiência de produto, regra de desenvolvimento e prompt canônico sincronizados. Core 1.19.323 projetado pelo mecanismo compartilhado nos quatro runtimes registrados. |
| Verificação | `node tools/orbit/cli.mjs core verify --run` passou na execução final. A primeira detectou alteração de fonte durante o processo e foi invalidada. Forge conciliado, 9 verificações de host e 607 testes Core aprovados, 4 ignorados. Recibo em `.orbit/validations/core-latest.json`. |
| Alcance | Preparação local e validação de contratos. A vinculação a IDs operacionais, o despacho do programa e a conciliação com registros ao vivo exigem a execução autenticada na Orbita. AUD-080-C03 especifica a prova de precedência geral. A decisão de estabilidade pertence a AUD-090. |

## Recibo de preparação do kit 1.1.0

Base local `9ae491fe`. A entrada AUD-000 agrega nove jornadas e 20 Cards, totalizando 29 nós ordenados além do coordenador. A prévia de evento de decisão sobre AUD-020-C02 identificou o Card de origem e 12 dependentes. O arquivo de histórico ficou vazio, pois a demonstração usa dados sintéticos. A prévia com referência divergente encerrou com código 1 e avisou sobre a inconsistência. Os três cenários de regressão em `node --test tools/orbit/validator-blocks.test.mjs` passaram. O aceite de interface e persistência autenticada pertence a AUD-020-C03.

## Recibo do controlador local AUD-000 v1.2.0

Base de trabalho `9ae491fe` em main. O filtro de impedimentos pertence ao próprio kit e vale no início de cada tentativa. O contrato físico em `data/cards/orbita/AUD-000/current.json` declara os comandos de registro e preparação. O integrador registra um evento pela entrada padrão e recupera o recibo. O histórico em `data/cards/orbita/AUD-000/history.json` apresenta o índice por Card e os eventos de origem. A consulta usa o grafo para manter bloqueios herdados e frentes independentes.

- `node --test tools/orbit/validator-blocks.test.mjs` passou nos quatro cenários. Em uma cópia temporária, interromper AUD-020 gravou a origem nos Cards, suprimiu o prompt de AUD-020-C02, manteve AUD-010-C02 disponível para análise e rejeitou gravação com hash antigo. Só a retomada revalidada voltou a preparar o prompt. O histórico real do programa contém zero ocorrências até essa conferência.
- `node tools/orbit/cli.mjs core verify --run` parou na conciliação Forge. A projeção `forge/app/apps/api/src/execution/execution.integration.spec.ts` tem alterações independentes. A etapa de Core exige conciliação pelo responsável daquela frente. A ferramenta invalidou o recibo de aprovação anterior. O relatório local está em `.orbit/local/aud-000-kit-1.2-core.log`.
- A identidade do ator, o despacho autenticado, a sincronização da interface e a autorização de retomada são verificados no host. O controlador local aplica o histórico físico e exige as referências de autorização e validação fornecidas pelo integrador.

## Kit 1.3.0 · Escopo de operação por produto

A versão contém nove jornadas e 23 Cards. A política física alimenta o programa, o inventário, as prévias de cada produto, o roteiro de AUD-050 e o aceite técnico. O caso de cada produto referencia o próprio critério. A leitura de perfis e a conciliação de dados dependem da execução autenticada no ambiente correspondente.
