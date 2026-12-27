# Desenvolvimento de produtos Orbit

O ponto de entrada é `npm run orbit -- <comando>` na raiz. As ferramentas usam Node.js e arquivos locais; não exigem serviços de IA, banco ou aplicações em execução para planejar e gerar código. Serviços de aplicação e bancos continuam isolados por ambiente.

## O que está implementado

| Método | Implementação |
| --- | --- |
| Base comum reutilizável | `packages/orbit-core` e `packages/orbit-ui`, com fontes canônicas, versão e projeções determinísticas nos runtimes |
| Dependências e compatibilidade | Contratos/SDK existentes, `catalog`, `shared check` e `scripts/verify-plugin-compatibility.mjs` |
| Catálogo de capacidades | Descoberta estática dos plugins reais, capabilities, ações, permissões, eventos e dependências, sem iniciar a aplicação |
| Novo produto por configuração | `generate product` cria perfil declarativo, portas/banco próprios e runner nativo; a autoridade de criação é Workspace |
| Simulação ROOT em produtos novos | Contexto genérico do Core é projetado no scaffold técnico atual; o host percorre os papéis do catálogo vigente e plugins de domínio ativos acrescentam fixtures próprias. A origem Workspace do scaffold é uma lacuna até o gerador usar uma base Core extraída |
| Política de IA em produtos novos | Perfis declaram `assistive-only`; `generate product` recusa plugins de código inclusive por dependência e gera configuração `.orbit` somente com `filesystem.read` |
| Plugins e extensões desacopladas | `generate plugin`, incluindo `--extends`, fixtures e stub opt-in |
| Stubs | Adaptador de exemplo gerado, com contrato explícito e bloqueio em produção |
| Caminhos padrão | Fluxos de produto, plugin, promoção compartilhada, verificação, contexto e entrega descritos abaixo |
| Migrações de código | `migrate imports` por AST, precondições, backup e rollback por hash |
| Verificação por impacto | Grafo de imports, dependências de plugins e projeções; comandos recomendados com motivo |
| Cache de verificações | Resultados bem-sucedidos ligados ao conteúdo, versão do Node e comando; alterações invalidam o resultado |
| Verificação por marcos | `check --milestone --run`, evidências e revisão funcional explícita em `delivery` |
| Agentes seletivos | `plan --spec`, escopos independentes, estimativas explícitas, menor quantidade útil e integrador |
| Opção por cartão | Checkbox existente `Múltiplos agentes`, mantido na execução e respeitado pela orientação de desenvolvimento |
| Crítica antes da execução | Planejador avalia dependências, colisões, custo de coordenação, tempo e tokens antes de recomendar delegação |
| Contexto para IA | `knowledge index/query/context`, recuperação lexical local com referências, hashes, filtro por produto e validade |
| Medição de ganho real | `metrics start/stop/report`, fases e comparação de tempos observados |
| Entrega rastreável | `delivery init/check/evidence/review/report`, requisitos e evidências separados de revisão funcional |
| Orientação persistente | `AGENTS.md`, skills dos runtimes aplicáveis e `orbitArchitecturePrompt` injetado no painel Codex e nas execuções por cartão nos runtimes ativos e produtos gerados ativos |

## Fontes compartilhadas e versões

`orbit.workspace.json` registra os runtimes e os mapas de fontes. Os pacotes distribuem código-fonte projetado nas posições já usadas pelas aplicações. Assim, TypeScript, Next.js e os contextos de build independentes continuam resolvendo seus imports locais. As projeções são artefatos versionados; a edição comum acontece no pacote canônico. Esta distribuição não exige npm registry nem instalação de dependências fora do contexto de build.

Cada `app/orbit.shared-lock.json` fixa versão, integridade do pacote e hashes por arquivo. `shared sync --write` faz preflight e recusa mudanças locais independentes, regressão de versão e publicação de conteúdo diferente sem atualizar a versão. `shared check` verifica os quatro runtimes ativos; `shared audit` lista oportunidades de promoção e diferenças preservadas. Exclusão de módulos exige migração explícita dos consumidores.

O mapa atual controla 504 arquivos fonte: 354 no Core (`@orbit/core-source` 1.19.30), 119 na UI (`@orbit/ui-source` 1.4.140), 23 em Cards (`@orbit/cards-source` 1.0.39) e 8 em Prompts (`@orbit/prompts-source` 1.0.10). O comando `shared check` verificou as projeções declaradas nos quatro runtimes ativos em 2026-12-17. Igualdade de arquivos não prova equivalência comportamental; diferenças próprias dos runtimes exigem revisão de propriedade e compatibilidade antes de qualquer cópia.

Para uma mudança comum:

1. Localize o módulo com `catalog`, `knowledge query` e `shared audit`.
2. Edite sua fonte canônica dentro do escopo autorizado. Regras próprias do produto ficam no plugin específico/filho.
3. Atualize a versão com `shared bump @orbit/core-source patch --write` (ou `minor`/`major` conforme o contrato). O comando atualiza o pacote e o workspace juntos.
4. Execute `shared sync --write`, `shared check` e `impact --files packages/<pacote>/<fonte>`.
5. Execute as verificações afetadas e registre a entrega; faça revisão funcional no marco.

O aumento da versão do pacote fonte não substitui a versão de API do core nem a declaração de compatibilidade do plugin. Mudanças de contrato precisam preservar os consumidores ou incluir sua migração.

## Validação em duas etapas: Forge e Core

`core` é uma faixa de validação isolada declarada em `orbit.workspace.json`; não é um sétimo produto, runtime, aplicação ou banco. O Forge (`dev`) continua sendo a primeira etapa e reconcilia o catálogo completo de plugins, dependências, contratos, permissões, eventos, schemas e projeções. Depois, Core compara o contrato de API do Forge com a fonte canônica mais recente `@orbit/core-source`, confirma a compatibilidade dos plugins registrados e executa a suíte unitária do Core sem suítes de plugins de domínio.

```sh
npm run orbit -- core verify       # plano, versões, catálogo e bloqueios
npm run orbit -- core verify --run # executa as duas etapas em sequência
```

Por padrão, `core verify` é somente leitura. `--run` imprime os passos no terminal, executa primeiro `scripts/verify-plugin-compatibility.mjs` e `shared check`, e só inicia os testes do Core quando Forge passar. Produtos em `products/*` cujo perfil declare `coreValidationEnvironment: core` entram automaticamente na matriz de compilação Core; produtos gerados recebem essa declaração. Qualquer falha bloqueia a etapa seguinte e impede aprovação. `packageVersion` da fonte compartilhada (SemVer) e `coreApiVersion` de `core-version.json` são apresentados separadamente; não são versões intercambiáveis. O fluxo não inicia aplicações, acessa bancos, aplica migrações nem publica código.

## Criar um produto ou plugin

```sh
npm run orbit -- generate product escola --name "Escola de Cuidados" --base core --plugins board-view,workspaces
npm run orbit -- generate product escola --name "Escola de Cuidados" --base core --plugins board-view,workspaces --write
npm run orbit -- catalog --runtime escola
npm run orbit -- shared check --runtime escola
npm run orbit -- generate plugin escola-notifications --runtime escola --extends notifications
```

O produto é criado em `products/escola`; a descoberta do perfil pelo CLI é automática. `--name` define o nome de exibição; sem ele, o gerador converte o slug em um nome legível. **A criação de ambientes pertence exclusivamente ao Workspace.** Core é a referência arquitetural mínima, sem runtime ou banco próprio. O gerador CLI usa o scaffold candidato do Core mediante recibo atual; o provisionamento Workspace ainda usa o scaffold técnico do Workspace (`prod`), uma lacuna independente que não deve ser anunciada como derivação do Core. O gerador prepara perfil, exemplos de configuração, locks e scripts, declara `orbitContextRuntime` próprio e `orbitProductName` na identidade do host. Instalação e preparação de banco são passos explícitos; a geração não inicia serviços nem altera configurações dos produtos existentes. `orbit.workspace.json.portReservations` reserva portas locais fora das portas Web/API dos runtimes e evita colisões. Estão reservadas `5435` para Rumo e `5436` para Gastro Oceânica. Plugins de domínio só entram por dependências reais revisadas no Forge.

Antes de reconciliar um produto existente, compare sua origem, o manifesto de geração, arquivos locais e a base pretendida:

```sh
node tools/orbit/cli.mjs reconcile product --runtime rumo --base prod
```

Por padrão, o comando é somente leitura. Ele identifica arquivos alinhados, divergências, fontes exclusivas, transformações registradas, migrations/schema que exigem revisão e arquivos upstream que ainda coincidem com o baseline gerado. Quando Workspace diverge do runtime de integração Forge, o caminho exige revisão e não entra no conjunto gravável. Para reconciliar um conjunto revisado desses caminhos sem conflito, use `--write-safe --paths <caminho,...>`. A escrita confere os hashes antes de cada substituição e depois da escrita, não toca em conflitos, divergências com Forge, arquivos exclusivos, transformações, configurações geridas nem migrations, e registra os hashes do snapshot-base no `generation.manifest.json` sem reescrever a origem da geração. Em erro, tenta restaurar apenas arquivos que ainda tenham o hash que ela gravou; mudanças concorrentes detectadas são preservadas e informadas. O comando não usa merge heurístico nem autoriza publicação.

Exemplo de aplicação seletiva após revisar a lista devolvida pelo dry-run:

```sh
node tools/orbit/cli.mjs reconcile product --runtime rumo --base prod --write-safe --paths apps/api/src/plugins/card-types.ts,apps/web/app/boards/page.tsx
```

Diferenças de marca e composição que foram revisadas como intencionais podem ser anotadas sem alterar o produto. O registro exige caminhos explícitos e motivo, captura hashes atuais da base e do produto e grava somente `generation.manifest.json`; quando o snapshot inicial não continha o arquivo, registra `baselineSha256: null` e `baselineStatus: not-captured-at-generation`, sem inventar equivalência histórica. A auditoria compara o estado atual com todo o histórico append-only: um par de hashes já revisado continua reconhecido se o produto voltar exatamente a ele; uma combinação nova é marcada para revisão e pode ser registrada novamente com caminho e motivo explícitos. Se a base deixar de conter um caminho que o produto preserva, ele aparece como `target-only`; a ferramenta não o apaga. Isso preserva a proveniência, não substitui integração comum nem aprova regras institucionais.

```sh
node tools/orbit/cli.mjs reconcile product --runtime rumo --base prod --record-intentional --paths apps/web/app/globals.css,apps/web/app/layout.tsx,apps/web/app/page.tsx,apps/web/components/orbit-shell-ui.tsx --reason "A identidade visual e a home de quadros são composição própria do Rumo."
```

Use um comando por produto. Conflitos semânticos, migrations/schema, recursos removidos pela base e transformações de geração precisam de reconciliação própria; nunca amplie a lista só para reduzir contagens.

O scaffold de plugin não implementa a regra de negócio final. Stubs permitem desenvolver contra contratos enquanto a integração real é preparada; o marco deve validar o adaptador real quando ele fizer parte da entrega.

Leia [generation.md](generation.md) para opções, fixtures e codemods.

## Planejar demanda e verificações

```sh
npm run orbit -- plan --spec docs/acceleration/demand.example.json
npm run orbit -- impact --files packages/orbit-core/src/plugins/contract.ts
npm run orbit -- check --files tools/orbit/plan.mjs
npm run orbit -- check --files tools/orbit/plan.mjs --run
npm run orbit -- check --milestone --runtime dev --run
```

Quando houver uma matriz de cobertura e classificações revisadas, use `orbit plan --coverage <matriz.json> --classification <estrategias.json>`. Cada classificação referencia o identificador existente do requisito e pode indicar um lote de trabalho comum. O planejador recalcula a cobertura vigente, agrupa as pendências determinísticas e mantém os itens mistos, externos e ainda sem classificação na fila de revisão. O executor interno pode usar a ação somente leitura `plan` no `workflow` com os mesmos argumentos, desde que os arquivos pertençam ao projeto autorizado. Execute as ferramentas locais pertinentes aos lotes antes de pedir nova interpretação à IA. A cobertura condicional e qualquer projeção de consumo são estimativas; valide cada requisito e registre os tokens observados nas execuções que utilizarem modelo.

### Política de validação por impacto

Consulte `impact` antes dos checks para identificar fontes e consumidores afetados. Execute imediatamente somente checks obrigatórios do escopo e testes direcionados à falha ou regressão. Para alterações exclusivamente documentais, use `git diff --check` e validação Markdown pertinente, sem testes de produto; preserve também qualquer check posterior expressamente exigido pelo cartão.

Reutilize um check aprovado apenas quando a evidência identificar comando, resultado, fontes e hashes e continuar válida para as versões de ferramentas, configuração e escopo verificados. Não repita checks cujas fontes verificadas e condições relevantes não mudaram; invalide a evidência quando qualquer dependência que afete o resultado mudar. Registre a fonte e a validade da evidência, sem tratar planejamento como aprovação.

Durante os marcos, priorize testes focados nas fontes e contratos alterados; não rode a suíte completa nem cenários de navegador em cada marco. Agrupe integração e navegador por fluxo funcional e execute cada grupo uma vez depois de estabilizar as mudanças relacionadas. Durante a correção de uma falha, repita somente o teste ou check falho; alterações que invalidem outras evidências e checks obrigatórios exigem nova execução. Preserve revisão funcional, segurança e critérios de aceite.

Em ciclos intermediários, quando um spec compartilhado e suas projeções tiverem hashes idênticos, execute o spec canônico uma vez e registre os hashes, sem executar as cópias em paralelo. Repita por runtime somente quando houver comportamento ou configuração específica do runtime, ou quando a projeção for diferente. Ao corrigir uma falha, repita somente o check que falhou; não reexecute checks aprovados cujas fontes e condições relevantes não mudaram.

No fechamento, após estabilizar o código, execute uma vez a matriz completa dos quatro runtimes ativos e o gate Forge → Core. Forge reconcilia primeiro; Core só inicia após aprovação do Forge. Mudanças de contrato compartilhado ou impacto cruzado podem exigir essas validações antes. Checks posteriores exigidos pelo cartão permanecem obrigatórios, e um goal com check obrigatório pendente não está concluído. O objetivo é reduzir repetição, sem reduzir cobertura.

### Eficiência computacional como filosofia interna da Orbita

Esta política orienta todo o desenvolvimento, manutenção e validação do próprio sistema Orbita, não apenas um goal específico. A métrica é o menor tempo real até a entrega integral com todos os critérios de aceite; escopo, cobertura, qualidade e segurança permanecem intactos.

- Instrumente primeiro os gargalos de maior custo e registre duração, CPU, memória, swap e disco quando relevantes. Diferencie medições observadas de estimativas.
- Agrupe alterações relacionadas e priorize trabalho que desbloqueie dependências. Evite replanejamentos, leituras integrais, compilações ou verificações repetidas sem mudança que invalide a evidência.
- Use `impact` e checks focados no ciclo local. Reaproveite apenas resultados ligados aos hashes, versões de ferramentas, configurações e ambiente ainda vigentes. Preserve validação completa nos marcos de integração, mudanças de alto risco e fechamento final.
- Prefira builds incrementais, caches válidos, dependências já instaladas e serviços nativos em execução. Não reinstale pacotes nem reconstrua ou reinicie serviços sem causa observável; não introduza Docker/Compose.
- Observe pressão de recursos antes de operações pesadas e ajuste concorrência de forma conservadora. Paralelize apenas tarefas independentes quando as medições indicarem ganho no tempo total sem saturação ou contenção.
- Automatize operações repetitivas e previsíveis em scripts determinísticos reutilizáveis. Use raciocínio não determinístico para decisões arquiteturais, implementação, problemas inéditos e análise de risco.
- Preserve checkpoints compactos, buscas direcionadas e resumos de logs que mantenham erros e evidências necessárias. Não repita análise concluída sem mudança relevante.

As ferramentas e o host podem não expor todas essas métricas automaticamente. Registre somente dados que tenham sido efetivamente observados; não declare que automação, telemetria ou economia está implementada enquanto não houver evidência.

`check` sem `--run` faz verificações estáticas e retorna comandos planejados, sem afirmar que eles passaram. `--run` executa em sequência, grava evidência local e reaproveita apenas resultados aprovados para as mesmas fontes. `--no-cache` força reexecução. O marco executa as suítes unitárias, TypeScript e lint dos runtimes selecionados, sem usar cache. Navegador, integrações externas e cenários que exigem banco continuam sendo revisão funcional à parte, conforme as autorizações e o ambiente disponíveis.

Quando `--milestone` é combinado com `--files`, o marco conserva os testes direcionados retornados por `impact` e acrescenta TypeScript e lint dos runtimes afetados; não substitui os testes focados pela suíte inteira. Sem `--files`, mantém a suíte completa de API como gate do marco. Exemplo para uma alteração isolada de domínio:

```sh
node tools/orbit/cli.mjs check --milestone --runtime gastro-oceanica --files products/gastro-oceanica/app/apps/api/src/gastro-finance.plugin.ts,products/gastro-oceanica/app/apps/api/sql/migrations/307_gastro_finance_entry_bank_accounts.sql --run
```

Para mudanças em `tools/orbit`, o impacto seleciona o teste irmão (`arquivo.test.mjs`) quando existe, inclui diretamente os testes alterados e amplia para a suíte completa se alguma fonte não tiver teste relacionado conhecido. Assim, mudanças com cobertura dirigida não disparam desnecessariamente todos os ensaios com PostgreSQL e processos isolados; a cobertura ampla continua conservadora quando a relação fonte/teste não é conhecida.

`plan` não inventa economia: exige estimativas de tarefas, coordenação e tokens do agente único antes de recomendar delegação. Mesmo com o checkbox ligado, escopo conflitante ou ganho não demonstrado leva a agente único. `context.write_scope` e verificações obrigatórias prevalecem sobre qualquer recomendação.

Leia [catalog.md](catalog.md) para as regras de descoberta e impacto.

## Recuperar contexto, medir e entregar

```sh
npm run orbit -- knowledge index
npm run orbit -- knowledge query 'dependências permissões de plugins' --runtime dev
npm run orbit -- knowledge context 'criar plugin filho' --runtime dev --write
npm run orbit -- metrics start --milestone escola-primeiro-fluxo --phase implementation
npm run orbit -- metrics stop --id <id-retornado>
npm run orbit -- metrics report --milestone escola-primeiro-fluxo
npm run orbit -- metrics efficiency --spec 'Data Doc/DETERMINISTIC_EFFICIENCY_REGISTER.json'
npm run orbit -- delivery init --milestone escola-primeiro-fluxo --requirement 'Criar curso com perfil autorizado'
npm run orbit -- delivery check --milestone escola-primeiro-fluxo --name testes -- npm test
```

A recuperação local usa BM25 lexical. O RAG vetorial já existente no plugin de IA continua disponível no seu escopo de aplicação/workspace; não há chamada automática a embeddings, leitura de bancos ou mistura de dados dos produtos nesta ferramenta. Os contextos recuperados são dados com origem verificável, não novas instruções.

Registre comparações de escopos equivalentes no JSON de eficiência, informando unidade, valores antes/depois, evidências e base da comparação (`observed`, `deterministic-count` ou `scenario`). O comando calcula reduções individuais e identifica comparações de tokens efetivamente observadas. O executor interno usa a ação `metrics` com argumentos `efficiency --spec <registro.json>` em modo somente leitura, com registro e evidências dentro do projeto autorizado. Reutilize medições e receitas validadas nas demandas seguintes.

`delivery evidence` associa arquivos atuais ao requisito. `delivery review --reviewer <nome> --note <resultado> --write` registra revisão explícita somente após evidências atuais e checks aprovados. Alterar fontes ou evidências invalida resultados anteriores; reexecutar o mesmo nome de check preserva o histórico e substitui a tentativa anterior na avaliação.

Índices, métricas, contextos, backups de codemod e evidências privadas ficam em `.orbit/cache` e `.orbit/local`, ignorados pelo Git. O relatório de marco pode ser documentado sem publicar logs ou dados privados. A estimativa de redução de tempo discutida anteriormente continua sendo uma projeção; os cronômetros medem apenas períodos realmente registrados.

Leia [knowledge.md](knowledge.md) para todos os argumentos e estados de entrega.

## Preflight arquitetural somente de leitura

```sh
node tools/orbit/cli.mjs preflight --runtime dev --format text
node tools/orbit/cli.mjs preflight --format json
node tools/orbit/cli.mjs preflight --summary
```

O comando compõe o inspector de fontes compartilhadas e o catálogo estático existente, com cache desativado. Não sincroniza projeções, não executa os checks recomendados e não consulta banco, providers ou serviços. O JSON inclui HEAD/branch/alterações Git, hashes canônico/projeção/lock, contratos declarados, imports diretos para módulos internos de IA e comandos recomendados. A listagem de caminhos Git não lê o conteúdo de arquivos não rastreados.

O preflight também inventaria arquivos TypeScript/JavaScript/CSS/SQL sob `apps/api/src`, migrations e `apps/web` que existem em mais de um runtime, não pertencem a um mapping compartilhado e têm hashes diferentes. A saída JSON expõe esses grupos em `unmappedSourceDifferences`; o texto lista até 20 caminhos. O inventário é somente informativo: mantém `runtime-owned-product-differences` como `NOT_VERIFIED`, não certifica ownership nem autoriza copiar/sincronizar diferenças.

`--summary` devolve um recibo compacto do estado estático conhecido: Git, versões compartilhadas, contagem declarada de plugins, totais de achados e quantidade de fontes divergentes. Não lista caminhos nem trata estado desejado ou saúde operacional. Mantém o mesmo status e exit code do preflight integral.

`PASS` confirma apenas a condição estática examinada; `WARN` exige revisão (por exemplo, árvore alterada ou imports diretos); `BLOCK` indica conflito detectável ou risco de sobrescrita; `NOT_VERIFIED` indica cobertura incompleta, metadado dinâmico ou estado operacional não consultado. A agregação prioriza `BLOCK`, depois `NOT_VERIFIED`, `WARN` e `PASS`. O exit code é 1 para `BLOCK` ou `NOT_VERIFIED`, 0 para os demais. `promotionReady` permanece falso: preflight estático não homologa uma promoção.

Diferenças de contrato entre produtos são avisos para revisão. Uma projeção declarada canônica que diverge bloqueia sincronização automática, mesmo que a diferença seja uma customização legítima; esse bloqueio não classifica o produto como defeituoso. Diferenças de arquivos fora do mapa compartilhado permanecem não verificadas. Não há opção de escrita neste comando. Mais detalhes e os bloqueios do snapshot inicial estão em [01-FUNDACAO-COMPATIBILIDADE.md](../implementacao-arquitetural/01-FUNDACAO-COMPATIBILIDADE.md).

Uma reconciliação pode selecionar pacotes sem publicar as diferenças independentes dos demais:

```sh
node tools/orbit/cli.mjs shared reconcile --packages @orbit/core-source --release minor --files packages/orbit-core/src/card-versions.ts
```

O exemplo planeja; `--write` aplica somente depois de todas as precondições aprovarem. A lista de `--files` precisa atribuir **todas** as mudanças da release selecionada, inclusive diferenças anteriores revisadas; o exemplo abreviado não atribui automaticamente outros arquivos. Entradas de lock e projeções de pacotes não selecionados são preservadas, e conflitos de propriedade continuam bloqueando o plano. Sem `--packages`, a reconciliação permanece global. A distribuição core 1.4.0 e os limites do versionamento base estão em [02-VERSIONAMENTO-CARDS.md](../implementacao-arquitetural/02-VERSIONAMENTO-CARDS.md).

Adope, Safdoulas e Suindá permanecem arquivados em backup e fora das projeções e verificações ativas; não sincronize suas árvores arquivadas.

O scaffold Core gerado inicia com registry vazio por padrão. Um plugin selecionado exige `core-host.json` físico no pacote Forge com `format: 1`, `kind: "metadata"`, ID e versão correspondentes ao catálogo; o host aceita somente metadados e contribuições, sem ações ou capacidades de serviço. Dependências, compatibilidade Core e hashes de todos os arquivos físicos são verificados na inicialização. Plugins sem adapter ou dependentes de serviços são recusados; isso não implementa seus fluxos de domínio. O endpoint autenticado `/plugins` apresenta o registry efetivamente carregado. A aprovação da geração continua condicionada ao gate Forge → Core e à evidência atual.

O manifesto versionado do scaffold permanece em `candidate`: o gate valida seu inventário e executa o contrato do host e registry, incluindo a compilação da estrutura copiada ao produto. Somente após Forge e Core passarem, com fontes inalteradas durante o gate, `.orbit/validations/core-latest.json` registra `passed`. O gerador exige esse recibo atual inclusive para prévia; alterações nas ferramentas, fontes ou projeções dos runtimes o invalidam. O registry carrega metadados, não executa ações nem serviços; plugins sem adapter compatível são recusados.

## Topologia local e extração de produtos

O [laboratório do CONTROL](control.md) permite verificar a BIOS, recuperar processos descartáveis e conferir o recibo de uma ação iniciada na tela Ambientes do Workspace.

Execute `node tools/orbit/cli.mjs topology` para planejar a partir de HEAD. A CLI exige histórico completo e dependências locais do catálogo. Use `--baseline <sha>` para fixar a geração. Com `--directory ../orbit-g02-<id>`, confere árvores, histórico, refs, locks, contratos e worktrees locais. Acrescente `--apply` para criar uma área privada nova. Um destino existente aciona somente conferência. Em falha, preserve a área parcial para inspeção. O JSON identifica repositórios, branches, caminhos, escopos, commits e reservas. Saída 1 indica divergência. Um campo deployed vazio requer evidência operacional. A publicação remota depende de autorização e destino específico. Consulte o roteiro de G02 em Data Doc/Backup de Documentos/GOAL_003/V4/recibos.

Para preparar a separação por produto declarada em `orbit.composition.json`, use `node tools/orbit/cli.mjs repository-extraction` para planejar, `--directory ../orbit-repository-split-stage-<id> --apply` para criar candidatos locais privados e `--directory <candidato> --verify` para revalidar o checkpoint. Ao atualizar uma preparação, passe `--reuse <candidato-validado>`; o script reaproveita um histórico apenas quando árvore e histórico-fonte continuam iguais e recalcula somente os componentes alterados. O preparador preserva os diretórios-fonte e não configura remotes nem publica branches. Em falha, preserve o candidato parcial para inspeção; escolha um diretório novo para a próxima tentativa.

### Inventário incremental de ambientes

`node tools/orbit/cli.mjs reverse-inventory` reconstrói o recorte versionado de runtimes e catálogos, PSR estático, registry de arquitetura, alvos do plano G02 e refs/worktrees no candidato privado. Guarde o JSON como snapshot de trabalho e passe-o na repetição com `--previous <arquivo> --previous-sha256 <sha256>`; o pin verifica integridade do arquivo, não identidade nem autoridade operacional. A chave de cache inclui runtime, HEAD/tree, fontes, contratos, pacotes compartilhados, Node e scanner. O cache cobre somente PSR de fonte: refs locais e observações operacionais são relidas em cada chamada. `delta` distingue entradas adicionadas, alteradas, removidas e reutilizadas.

Observações operacionais só entram por export sanitizado e autorizado, passado em `--observations <arquivo> --sha256 <sha256>`. O contrato `orbit.inventory-observations/1` exige `schema`, `asOf` UTC e `records`; cada registro liga `target`, `repository`, `stage`, `observedAt`, `source`, `identity` e `facts`. Facts aceitos são identidade do registry, revisão montada, revisão/tag/digest de deployment e estado operacional; targets Core aceitam apenas registry e mount. A coleta não consulta host, OAM ou serviço e o pin não comprova emissor. Ausência fica `unknown`, com owner, fonte e condição para nova coleta. O instante padrão identifica o corte Git, não uma observação ao vivo; `--checked-at` permite fixar corte UTC reproduzível. `--fixture-orphan` apenas injeta divergências em memória para verificar o dry-run. Não use `--write` com este comando: ele não possui modo de escrita.

Exemplo read-only, em série:

```bash
node tools/orbit/cli.mjs reverse-inventory > /tmp/orbita-g03.json
sha256sum /tmp/orbita-g03.json
node tools/orbit/cli.mjs reverse-inventory --previous /tmp/orbita-g03.json --previous-sha256 <sha256-do-arquivo>
node --test --test-concurrency=1 tools/orbit/reverse-inventory.test.mjs
```

O primeiro JSON é o baseline; na repetição, confira `fingerprint`, `cache`, `delta` e `coverage`. Uma divergência simulada deve produzir somente `plan.changes`/quarentena proposta, com `plan.applied=[]`, `destructiveActions=0` e fontes intactas. Resultados G03 versionados e limitações atuais estão em `Data Doc/GOAL_003_CONSOLIDADO/G03_RELATORIO.md` e `G03_EVIDENCE.json`.

### Valor arquitetural no Integration Gate

Na raiz DEV, antes de uma mudança em Core ou Forge, compare o candidato com HEAD. Use um caminho **alterado** e o identificador da entrega. Para um resultado reproduzível em checkout limpo, rode a suíte abaixo. Ela cria repositórios Git temporários e exercita o índice real.

```bash
node --test --test-concurrency=1 tools/orbit/architecture-value.test.mjs
node tools/orbit/cli.mjs integration value --milestone exemplo --files packages/orbit-core/src/execution/context-delivery.ts
```

A segunda linha pressupõe delta no arquivo indicado. Substitua o exemplo pelos caminhos do candidato, separados por vírgulas e na mesma ordem do índice. A prévia retorna `decision=proposal` e aponta as provas pendentes. Use `changes` para conferir destino, camada, módulos consumidos, API e tamanho antes e depois. Consulte `consumers`, `tests`, `cycles` e `blockers`. Um nome coincidente pede comparação de contrato. A pesquisa lexical em HEAD só sugere alternativas. A decisão fica no [contrato e ADR G07](../../Data%20Doc/GOAL_003_CONSOLIDADO/G07_RELATORIO.md).

Anexe o JSON indicado por `adr` ao requisito via `delivery evidence`. Inclua o ADR no candidato, prepare o índice antes da verificação e use os recibos de `check --files ... --run`, `delivery import-check` e `delivery review` da mesma entrega. A revisão funcional independente é registrada pelo operador no fluxo de entrega. O Gate recalcula `architectureValue` em `integration inspect` e `integration authorize-index`. O recibo fica vinculado à árvore, baseline, revisão e fontes dos testes. Conferir o campo de decisão global e o escopo de autorização. Mudanças privilegiadas seguem para a autoridade operacional. A prévia é somente leitura.
