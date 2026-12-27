# Handoff — continuação da topologia Git

Data: 2026-12-27
Estado do Goal externo: ativo; a migração completa ainda tem trabalho pendente.

## Etapa entregue

O despacho Workspace → Forge agora pode carregar `componentId`, `projectEnvironmentId`, `checkoutPath`, `stage: dev` e a branch DEV configurada. O alvo participa do fingerprint do despacho e valida a relação componente/ambiente/caminho. O recurso exige `ORBIT_PRODUCT_REPOSITORY_DISPATCH=enabled` no Workspace. O Forge exige `ORBIT_REPOSITORY_ROOT`, valida que o checkout é um repositório Git físico dentro da raiz configurada e compara sua branch ativa com a branch enviada. Sem a opção, o caminho operacional anterior continua em uso.

## Evidência

- Commit publicado em `origin/main`: `9e0ccf3185f5a625530c5fa35ff0281d4156451f`.
- `git diff --check`: passou antes do commit.
- API Workspace: TypeScript, ESLint nos arquivos alterados e `workspace-run-repository.spec.ts` passaram; 14 passaram, 1 teste com DB foi pulado por ausência de `DATABASE_URL`.
- API Forge: TypeScript, ESLint nos arquivos alterados e `workspace-run-repository.spec.ts` + `repository-checkout.spec.ts` passaram; 15 passaram, 1 teste com DB foi pulado por ausência de `DATABASE_URL`.
- A validação de checkout criou um repositório Git temporário, confirmou o branch DEV, rejeitou branch diferente e caminho ausente, removendo o temporário ao final.
- Nenhuma migration foi aplicada, nenhum serviço reiniciado, e o despacho de produto não foi ativado. Os checkouts sob `products/` ainda não estão materializados para Workspace, Forge e Core.

## Backup

Release externo: `/home/meada/projetos/backups-orbit/releases/orbita-monorepo-pre-split-2026-12-26-r7`.
Criado depois do commit `9e0ccf31`; `git bundle verify` e `sha256sum -c SHA256SUMS` passaram. O bundle tem 65 refs e inclui o commit publicado.

## Teste operacional futuro

Pré-condições: migrações 348/349 aplicadas em ambiente autorizado; checkout do produto materializado em `products/<id>` no branch DEV configurado; raiz `ORBIT_REPOSITORY_ROOT` apontando ao monorepo correto; serviços atualizados e configuração explícita da opção no Workspace.

No Workspace, enfileirar uma execução determinística de leitura para um cartão vinculado ao projeto `orbit`. Esperado: o despacho registra `workspace` / `orbit` / `products/workspace` / `dev` / `workspace-dev`; Forge confirma o checkout Git e lê somente dentro dele. Observado nesta etapa: não executado, porque as pré-condições físicas e a ativação operacional não existem. Repetir em Forge, Gastro Oceânica e Rumo depois de conferir os projetos de ambiente e os respectivos checkouts. Core não é alvo de execução.

## Pendências da migração maior

1. Materializar ou realocar com segurança os checkouts DEV sob `products/` sem quebrar os runtimes ativos e preservando o histórico verificado no candidato r3.
2. Aplicar 348/349 e validar a interface autenticada depois da implantação autorizada da API.
3. Executar compatibilidade Forge → Core e validar isolamento dos runtimes e dados.
4. Implementar a matriz de releases e promoções DEV → HOM → produção com aprovação e recibos, conciliando com a regra atual do `AGENTS.md` que mantém Control descontinuado e administra operações no Workspace.
5. Ativar o despacho por repositório somente após os checkouts e testes operacionais comprovados.

## Estado de despacho

Na leitura feita em 2026-12-27, `scripts/dispatch.py mode show` informou `manual`. `scripts/dispatch.py show` apontou G35 como `concluido_declarado`, com quatro impedimentos operacionais registrados anteriormente. Isso não completa a migração descrita pelo Goal externo. A política persistente exige um ticket autorizado para continuar um micro-Goal do pacote; não foi criado nem iniciado um novo ticket neste handoff.

## Continuação do Goal Git após ea8bbbc0

Esta migração foi solicitada separadamente e segue o Goal Git ativo. O ticket de G35 não controla trabalho fora daquele programa. A referência histórica acima a Core fora do despacho descrevia a limitação de 9e0ccf31. Core agora participa como fonte editável por Forge e continua sem runtime e banco.

O verificador compartilhado encontrou seis projeções divergentes em ea8bbbc0. O Core 1.19.345 contém o contrato e reautoriza o alvo. Cada host injeta o adaptador próprio. A montagem mantém Git em ../orbit-repositories, DEV em products/dev/<id> e HOM em products/hom/<id>. A interface preserva rascunhos dos demais produtos. O catálogo do Forge foi reconciliado com platform-operations 1.2.0.

O PostgreSQL local de desenvolvimento recebeu somente 348 e 349 em transação após backup criptografado no diretório externo ../backups-orbit/releases/workspace-dev-repositories-348-349. SHA256 ed527dbe10a5c5c76b262a9d1c6ac3202db231f14e71d2dfede85cd718889969. A verificação do arquivo incluiu descriptografia e leitura do índice com pg_restore. Foram lidos os cinco destinos por quadro. As cinco URLs continuam nulas. Nenhum projeto técnico estava vinculado à nova pasta DEV. A ativação exige resolver isso primeiro.

Reprodução local com Node 22 e PostgreSQL instalado
- node --test tools/orbit/repository-dispatch.postgres.test.mjs executou 16 casos Forge e 18 Workspace sem falhas nem omissões em socket privado, incluindo concorrência e migrações.
- node --test tools/orbit/composition-manifest.test.mjs tools/orbit/repository-extraction.test.mjs tools/orbit/repository-mount.test.mjs cobre sete cenários de topologia, com ensaio Git real em diretório temporário.
- A primeira verificação completa Forge → Core após conciliar o catálogo passou nos comandos individuais, mas o resultado conjunto ficou inválido por mudanças de ferramentas durante a execução. Exigir uma verificação com fontes fixas antes da montagem.

## Corte 9f828ace e montagem r4

O backup verificável anterior à extração foi mantido em ../backups-orbit/releases/orbita-monorepo-pre-split-2026-12-26-r8. Os builds de Workspace e Forge passaram em diretórios de saída separados. A repetição com fontes fixas em 9f828ace passou nos sete comandos de Forge → Core, incluindo 609 testes aprovados de 613, quatro omitidos e zero falhas. Evidência local em .orbit/local/topology-9f828ace.log. A execução foi sem emissão de recibo de produção.

A montagem r4 foi aplicada e verificada. Os históricos locais preservam 103 commits de Workspace, 90 de Forge, 79 de Core e 71 de cada um dos produtos Gastro Oceânica e Rumo. As quinze branches começaram nos cinco commits do orbit.composition.lock.json. Há dez checkouts DEV e HOM em products e nenhum remote de produto. O ensaio de leitura usou bindings do banco local, identidade sintética e raiz autorizada fornecida ao adaptador do Forge. Os cinco alvos DEV foram reconhecidos e HOM foi recusada. O ensaio não percorreu a fila operacional.

Verificação do supervisor com node control/inventory.mjs e node --test control/repositories.test.mjs. O teste usa Git temporário, recusa assinatura duplicada, plano alterado, composição incompatível, observação inválida e falta de homologação. Exercita as duas transições, repetição do recibo e preservação de main. Roteiro de consulta na seção de montagem de docs/architecture/product-repository-topology.md.

Pendências operacionais incluem habilitar projetos técnicos e despacho, validar o isolamento dos ambientes extraídos, conectar o supervisor à autoridade real e substituir as origens anteriores apenas depois de validar os consumidores. Não houve mudança de serviços nem promoção real.

## Fila isolada após fa7c2f0f

A primeira execução da fila real do Forge em PostgreSQL descartável recusou três raízes sem perfil de leitura. As referências DEV locais avançaram em Core (5bd267d), Gastro Oceânica (9a17079) e Rumo (333eb17) somente para declarar a leitura pelo Forge. HOM e produção conservam as árvores r4. Registro em control/verified-dev.json. O teste de fila com fontes limpas repetiu cinco resultados idênticos. A autorização remota, as contas e os vínculos foram simulados. O cadastro operacional continua com os caminhos antigos. Não declarar ativação ou aprovação de produção.

O release local ../backups-orbit/releases/orbita-products-dev-2026-12-27-r1 contém os cinco bundles independentes, manifesto, recibos e SHA256SUMS. git bundle verify confirmou todos, com as três referências permanentes de cada componente. O backup do monorepo permanece separado.

## Vínculos técnicos e composição DEV de e900b099

O ensaio de restauração temporária confirmou main do bundle r8 em ea8bbbc0 e as referências de todos os bundles r1 de produto. O release complementar ../backups-orbit/releases/orbita-products-dev-2026-12-27-r2 preserva o Workspace DEV 155a22f, o patch, as referências e a leitura da fila. As demais origens continuam em r1. As branches de HOM e produção não avançaram.

O projeto Workspace DEV recebeu o cadastro administrativo de contexto por produto e commit. A compilação da API e da web isoladas passou, incluindo 31 páginas. Os dez testes de controlador, cadastro e operações de ambiente passaram. O supervisor publicou e verificou 66 recursos de contexto em cinco diretórios privados, sem expor os checkouts ao Workspace. Em dois bancos temporários, cinco pares de cadastros concorrentes resultaram em cinco projetos únicos. O executor e a verificação independente do Forge confirmaram todos os arquivos esperados. Identidades e transporte de autorização simulados.

A verificação da composição e900b099 gerou a árvore temporária 00d2c632eaf20ac6657fd5341fa34e3c3951c4df e passou nos sete comandos. Referências e hash da evidência local .orbit/local/verify-composition-dev.log em control/verified-dev.json. A etapa Core registrou 609 testes aprovados, quatro omitidos e nenhuma falha. Três casos específicos de bloqueio de execução em produtos passaram em separado nos runtimes Rumo e Gastro Oceânica correspondentes às mesmas árvores de aplicação. A concorrência em PostgreSQL tem cobertura anterior com a mesma projeção do Forge. Não foi emitido recibo de produção.

A leitura local encontrou 73 configurações ativas. 38 cruzam repositórios, 24 abrangem só o supervisor, quatro apontam para produto diferente do quadro, seis ficam no produto esperado e uma não tem escopo efetivo. Nenhuma configuração de cartão foi modificada. A classificação por caminho não comprova equivalência de contexto nem autoriza conversão automática.

A API autenticada do Forge de desenvolvimento criou cinco projetos técnicos. A consulta pelo registro do Forge confirmou os cinco sem avisos. A API ativa do Workspace devolveu 404 na nova rota. Faltam a integração do cadastro ao host estável, os cinco projetos de origem e o mapeamento real. O despacho continua desligado. Para consultar sem alterar, execute node control/project-bindings.mjs --inspect. O roteiro de ensaio e ativação está em docs/architecture/product-repository-topology.md.

## Control e BIOS após b1ab2688

O Control em main agora oferece consulta autenticada e confirmação local de propostas assinadas. O bootstrap depende de configuração privada externa. A aplicação concorre com o Forge pelo coordenador do Core, revalida a observação e a matriz e usa o supervisor de processos. Repetições válidas devolvem o recibo original. Interrupções que deixem uma tentativa pendente exigem conciliação manual.

O roteiro e os pré-requisitos estão em docs/architecture/product-repository-topology.md. Os sete testes em série passaram em 8,54 segundos, incluindo formulário HTTP, duas promoções temporárias, contenção entre Forge e Control em bancos diferentes e rejeição de evidências inválidas. Evidência local .orbit/local/control-promotion-api.log com SHA256 7f26e17f2f2d1785a487582fe43ed45e43c20115c2ec04dfdb4ae49d1c7f7030. O ensaio --projects após compartilhar a montagem de PostgreSQL repetiu os cinco resultados anteriores byte por byte em .orbit/local/queue-with-control-fixture.json com SHA256 2c86e5fe725193af6d61791a4c33447eb89749583cf3eeca114b45143ac2e75e.

O comando --check do bootstrap recusou a ausência de provisionamento local como esperado. A autoridade operacional e as promoções reais continuam pendentes. O inventário preservou os quinze históricos e os dez checkouts. As únicas quatro referências que avançaram desde a montagem seguem em DEV. Os cinco vínculos do lado Workspace continuam pendentes. Não houve mudança de processos ativos nem inspeção visual em navegador.

## Comparação de escopos após 37144423

A consulta somente leitura node control/scopes.mjs --compare verificou 73 configurações ativas. Das seis restritas ao produto do quadro, as duas do Forge somam três referências de arquivo e as quatro do Workspace somam sete. As dez coincidiam nas duas árvores. Nas seis mudariam a raiz e o contexto técnico, incluindo recursos de agente. Nas duas do Forge também mudariam os checks obrigatórios. O Core continua exigindo escopo não vazio. Nenhum Card foi redirecionado. A fila permanece na configuração anterior.

Os dois testes de escopo passaram, incluindo alteração de política com bytes idênticos, divergência de conteúdo, novo arquivo e symlink. O resultado de duas consultas foi idêntico em .orbit/local/scopes-comparison.json com SHA256 1f71e99e7a5b2a7d12c1d9edb7f536baab1ed40d04491c6444e014e3e39e768c. A comparação é sintática e não substitui a autorização nem a recompilação por execução. O roteiro está na seção de conferência dos Cards de docs/architecture/product-repository-topology.md.

## Provisionamento dos remotes após 145379dc

O GitHub CLI 2.108.0 foi instalado no perfil local e o SHA256 do pacote conferido contra a publicação oficial. O supervisor usa igorhaf/orbit. A conta SSH é rfsolucoesfamiliares-tech. O gh ainda não possui sessão autenticada. A consulta ao Workspace local e aos cinco repositórios confirmou que todos os remotes de produtos continuam vazios. Nenhum destino novo foi publicado. A criação depende da escolha e autenticação da conta titular. O roteiro de preparação e aplicação está em docs/architecture/product-repository-topology.md.

Os sete testes de composição e extração passaram. Os seis testes de remotes e de cadastro passaram com repositórios temporários e respostas simuladas. Log .orbit/local/product-remotes-tests.log SHA256 58b6d7c3a58e02368a7c7718cfe006c9388da7ef991ab664d00e87de13d91ec8. A publicação de vínculos recusou reuso da identidade de origem com commit diferente e conflito de mapeamento em control/dispatch-bindings.test.mjs. A integração do vínculo ao executor do Forge está em validação na branch filha de DEV.

## Forge DEV ce8c733 e composição do supervisor 64d0f7c7

O Forge DEV avançou de 4327b37 para ce8c733 pela branch feature/git-topology-dispatch-pin. Antes do ajuste, o build não encontrava cinco fontes do Core e um avanço em DEV anterior à primeira autorização não invalidava a publicação. O build completo da API e da web passou após os reparos. As duas alterações de caminhos temporários geradas pelo Next foram conferidas e removidas. Não houve reinício. HOM e produção mantêm 4327b37. O release complementar privado ../backups-orbit/releases/orbita-products-dev-2026-12-27-r3 preserva as quatro referências do Forge, patch, build e prova de fila. git bundle verify, comparação de referências e SHA256SUMS passaram.

O ensaio --pinned rejeitou um destino incompatível e verificou os cinco projetos temporários com os mesmos resultados de --projects. Os 66 arquivos de contexto foram verificados. Os sete comandos da composição 45a60a237aee56a3034bc67eb74c9ef9629c0f1c passaram, com nove testes de contrato e 609 testes de Core aprovados. Quatro casos foram omitidos no ambiente do Core. A concorrência em PostgreSQL passou na nova rodada isolada do Forge com 17 testes aprovados e nenhuma omissão. Os outros três casos mantêm cobertura nos produtos Gastro Oceânica e Rumo com as mesmas árvores e resultados anteriores. Logs locais e hashes em control/verified-dev.json. O procedimento está em docs/architecture/product-repository-topology.md.

A inspeção real confirma cinco projetos do Forge e nenhum vínculo novo do Workspace. Restam o cadastro no host local, os pares reais, a conciliação de escopos e a ativação autorizada do despacho. O GitHub CLI permanece sem login. As aprovações do Control, a promoção e a transferência dos serviços atuais continuam separadas desta validação.

## Perfis nativos e catálogo vazio após e6de6c88

A instalação vazia de Workspace DEV em 155a22f falhou com SQLSTATE 23503 na migração 349. A 246 havia removido os projetos sem quadros. O vínculo exigia que houvesse projetos dos cinco produtos antes do primeiro quadro. A árvore SQL de HOM em 12aa9e7 é a mesma, a0b5a5acf343c1eea0dd802fb8c8d7c589287060. O ensaio inicial ficou desligado e isolado em ../orbit-stages/.diagnostics/workspace-155a22f. Nenhum banco operacional foi alterado.

A branch fix/repository-catalog-bootstrap avançou workspace-dev para bdabcfe por fast-forward. A nova migração 348_workspace_repository_catalog.sql preserva os bytes e o histórico das migrações anteriores e separa as identidades do catálogo dos projetos com quadros. O teste abrange a instalação vazia e a atualização após a 349 com remote, branch personalizada e auditoria preservados. Passaram o build da API e web do Workspace e os quatro testes de configuração com PostgreSQL descartável. O backup complementar ../backups-orbit/releases/orbita-products-dev-2026-12-27-r4 teve as referências, o bundle, o patch e os hashes conferidos.

O ensaio --pinned validou os cinco alvos com a nova migração e os mesmos hashes de leitura. Os sete comandos Forge → Core da composição ab030166cc2e7a2a29a61516735b57fa3a00bcf9 passaram. Nove testes de contrato e 609 testes de Core passaram. Os quatro omitidos mantêm evidência das mesmas árvores de Forge, Rumo e Gastro Oceânica. Ver control/verified-dev.json. Não houve promoção real.

A preparação nativa aplicou 193 migrações no Workspace DEV, 181 por etapa no Forge, 179 por etapa na Gastro Oceânica e 196 por etapa no Rumo. Foram verificados sete clusters independentes desligados, sem cópia de dados reais, com socket privado, papel sem superusuário e recusa da conexão administrativa e do banco e papel da outra etapa. As aplicações não foram iniciadas. A separação dos perfis locais não equivale a sandbox de sistema operacional. O Core não recebeu runtime. A BIOS distingue os sete recibos de preparação de Workspace HOM, cuja correção aguarda promoção autorizada. Os seis testes do Control e de perfis passaram. Evidências .orbit/local/seven-stages.json SHA256 536d6f3706b8fe0c419ac6c3ab85e7c9717240eba6b4d3e6560b55fa61665907 e .orbit/local/stage-control-tests.log SHA256 c9bfc23fd13d49614e25b61aba2c410e2839d0dcfcf48ab63c0df922bee89981. Roteiro em docs/architecture/product-repository-topology.md, seção Dados dos estágios DEV e HOM.

O gh segue sem login. Os cinco destinos do Forge continuam sem vínculos no host Workspace ativo e o despacho novo permanece desligado. O cadastro no host estável, a migração dos escopos e a autoridade operacional do Control continuam pendentes.

## Verificação de revisões, gateways e remotes após 31536d46

O supervisor admite reuso offline de bancos quando somente a revisão de código avançou e reconfere a composição DEV versionada completa ou o recibo HOM. A verificação dos sete perfis existentes passou sem iniciar os clusters. O ensaio com metadados históricos em `.orbit/local/verify-stage-history.mjs` aceitou Forge 4327b37d → ce8c7338, Gastro Oceânica 2bf35a6b → 9a170790 e Rumo ab7aa4ae → 333eb17d e recusou Workspace 12aa9e78 → bdabcfee porque a árvore SQL mudou. Também recusou árvores adulteradas. Os recibos reais permaneceram iguais. Workspace HOM continua pendente.

O teste `--signed` passou nos cinco alvos DEV. As chamadas HTTP assinadas de envio e consulta, o mapeamento de contas e projetos e o retorno pela fila foram exercitados com as duas APIs compiladas em processo, contas e permissões sintéticas e snapshot de cartão simulado. Foram registrados 11 nonces no Forge e 21 no Workspace, incluindo os dois casos negativos assinados. Ambos os gateways recusaram chamadas sem assinatura. Os arquivos lidos coincidiram com as publicações. O ensaio direto `--pinned` reproduziu byte a byte a evidência anterior. Evidências locais com SHA256

- `.orbit/local/review-signed.json` 4526aec54fa6363e9a3ae798d0db1cebcfee82b0ae1789f36546ecf4f7858fbc
- `.orbit/local/review-pinned.json` 2c86e5fe725193af6d61791a4c33447eb89749583cf3eeca114b45143ac2e75e
- `.orbit/local/control-review.log` 3161a9358a30b1296c5ddc8482587834a3f159b33c3b6b03f361f3b55fd7c2e3, 18 testes do Control aprovados.

O preparo dos remotes agora consulta os cinco destinos antes da primeira criação e recusa reescrita Git ou conta SSH incompatível com novos repositórios privados. O CLI gh 2.108.0 permanece sem login. A chave SSH identifica rfsolucoesfamiliares-tech e o supervisor fica em igorhaf/orbit. Nenhum destino externo foi criado ou presumido. A comparação autenticada com o Workspace confirmou os cinco remotes vazios. Os roteiros estão em `docs/architecture/product-repository-topology.md`. Não houve habilitação de despacho, promoção, alteração de host ou reinício de serviço.

## Ensaio das cinco montagens de produção em 32a92d49

O ensaio descartável de `control/rehearse-split.mjs` preservou os diretórios ativos. Na cópia, os cinco checkouts independentes em `products/<id>` coincidiram com as árvores estáveis de main. Foram remapeados 736 campos do catálogo. A descoberta identificou quatro runtimes e a conferência verificou cinco pacotes com 3.930 projeções, sem divergência de arquivos ou locks. Evidência local `.orbit/local/split-rehearsal.json` SHA256 68a9682d7944f6208859442157f390072e09fd984083321dab06c25f9ba53667. Os dois testes de transformação e recusa passaram. Ver a seção Ensaio do layout de produção em `docs/architecture/product-repository-topology.md`.

O inventário textual encontrou 50 arquivos .mjs fora dos testes em control e tools/orbit com ocorrências de forge/app, workspace/app ou packages/orbit-core no commit de referência. Há caminhos de dependências, referências históricas e também correspondências parciais dentro de caminhos DEV. A contagem não representa 50 falhas. Restam revisar os consumidores operacionais, tratar dados locais ignorados, conciliar o bloqueio de produção montada no Control e obter as autorizações de implantação. Nenhum checkout estável foi substituído, nem houve alteração das branches de produto.

## Caminhos estáveis, registro de arquitetura e promoção montada

O supervisor 55032af0 passou a resolver as raízes estáveis a partir do catálogo completo. Control, ferramentas de conhecimento, consultas de configuração e conciliação reconhecem o layout anterior e o layout separado. No novo layout Workspace e Forge são as próprias raízes das respectivas aplicações. Os testes recusaram seleção parcial, atalhos para DEV/HOM, links de origem, configuração em products/.env e referência ao arquivo externo de outro ambiente. O cadastro histórico da linhagem mantém o caminho original e exige a identidade do runtime e os hashes das cópias. O catálogo real permaneceu no layout anterior.

O primeiro carregamento dos módulos no candidato falhou porque o registro de arquitetura ainda procurava forge/app/apps/api/src/main.ts. A correção ea188058 atualizou as referências ativas. Uma comparação em memória confirmou que os 148 nós e 25 fluxos gerados na topologia atual eram idênticos aos da revisão anterior. O ensaio com `--hosts` em 4a21aed6 carregou os módulos, identificou os mesmos oito perfis e preservou o estado individual das 232 revisões nos dois layouts. Em 50 os hashes de todas as evidências continuavam atuais. As outras 182 exigem revisão de evidência e não foram aprovadas por equivalência. Os dados e processos ativos não fizeram parte do ensaio. Foram verificadas 3.930 projeções de cinco pacotes. Evidência `.orbit/local/registry-split.json` SHA256 d79c7f47d70120c1b861e74b59c3641e4f79a88862e556ca34a513de3b48e5a9.

A revisão 4a21aed6 também inclui a aprovação específica do checkout de produção montado e o vínculo à declaração de manutenção. Passaram os três testes de promoção em laboratório com chaves de teste, coordenação física e PostgreSQL descartável. O Control real permanece sem ativação da autoridade de promoção. A verificação conjunta dos módulos do supervisor passou em 139 testes, com PostgreSQL 16.2 reaproveitado para OKE e UCS. Após o ajuste do registro, passaram 39 verificações direcionadas do catálogo, da observabilidade e da responsabilidade. Há sobreposição entre as suítes.

A projeção do Workspace estava na versão 1.19.344 do Core. A regeneração canônica alterou somente os 76 valores de versão para 1.19.345. A branch fix/architecture-core-version avançou workspace-dev de bdabcfe para 7f3f3a2 por fast-forward. O build com lint da API e web e os 15 testes web dos diagramas e métricas passaram. Em `npm run test:unit`, 604 passaram, quatro foram omitidos pelo perfil e um não conseguiu criar um diretório de teste porque o HOME de isolamento apontava para /nonexistent. O mesmo teste passou isoladamente com HOME temporário gravável. Os dois logs foram preservados. O ensaio HTTP assinado reproduziu as leituras dos cinco destinos e o supervisor verificou os 66 recursos publicados. O backup local complementar `../backups-orbit/releases/orbita-products-dev-2026-12-27-r5` teve o bundle, as referências, o patch reverso e os nove hashes verificados. SHA256 do arquivo SHA256SUMS d63344fd7f35b7d1fbaa071b57bcfd2b31250f8930542c8c35d44dd73f6e1233.

A restauração descartável do bundle r5 passou em `git fsck --full --strict`, com todas as referências e a projeção recuperadas byte a byte. A composição DEV 6aeee9d73b6300e28b4a93448e2d55412d70300b em 4a21aed6 confirmou os 25 fluxos e os sete comandos Forge → Core. Passaram nove testes de contrato e 609 de Core, com quatro omissões do perfil Forge. As árvores de Forge e dos dois produtos de domínio permaneceram idênticas às da verificação anterior. Os hashes de evidência estão em `control/verified-dev.json`, commit b3838818. Os sete perfis desligados passaram, seis na revisão original e Workspace DEV em `compatible-offline` com as mesmas 193 migrações entre bdabcfe e 7f3f3a2. A BIOS mostra a revisão diferente do recibo original. Conferir com `node control/prepare-stages.mjs --verify workspace-dev`. Evidência `.orbit/local/registry-stage-check.json` SHA256 5d11e511e391c859dbd4c434ff7ddbd833965fd92eedbe01674e4fb293816584.

Os roteiros constam em `docs/architecture/product-repository-topology.md`. O supervisor e as dez montagens locais mantiveram as referências HOM e de produção. A cópia estável do Workspace segue na versão anterior até a promoção. Os cinco remotes estão vazios nas três camadas e o gh local segue sem sessão. Ainda faltam a conta proprietária autenticada, o cadastro dos projetos de origem no Workspace ativo, a conciliação das 73 configurações de execução, a autoridade operacional e as aprovações de promoção e troca dos serviços. Os testes de importação cobrem os módulos indicados, sem certificar todos os consumidores históricos ou o arranque de aplicações nos novos caminhos.

## Cadastro e autorização de cartões em 15d97eec

A conferência `node control/project-bindings.mjs --preflight` validou as cinco árvores limpas, o recibo versionado e os contextos publicados. No ambiente ativo há cinco projetos de destino no Forge e zero origens correspondentes no Workspace. Nenhum par foi ativado. O supervisor passou a conferir a composição antes do cadastro e do vínculo e a gravar os commits privados antes de expor novos pares no mapa. Os 22 testes direcionados passaram, incluindo conflito de revisão, edição concorrente do arquivo e retomada. Evidência local `.orbit/local/dispatch-preflight.json` SHA256 0f32c4c51ba9ce553704a02fe3c0b50e95f2c44acd829b37fdb8193c0f7dabcf.

O roteiro em `docs/architecture/product-repository-topology.md` inclui o novo modo `--cards`. Em dois bancos descartáveis, a API DEV do Workspace preparou cinco cartões sintéticos. O serviço de autorização verificou o manifesto, a configuração, a revisão e o destino no envio e durante o processamento. O Forge devolveu as cinco leituras assinadas com hashes iguais aos de `control/verified-dev.json`. O reenvio idempotente preservou cada ID. As cinco tentativas com alteração de Desenvolvimento entre envio e processamento receberam recusa 409 na origem e terminaram sem saída. As permissões de entrada nos gateways e identidades são de teste. A verificação cobre leitura e sincronização de resultados, sem escrita de código ou uso de provedores.

Evidência local `.orbit/local/cards-rehearsal.json` SHA256 e8282daec6a317d13eb766067381c86f1c1828964c7d2809ff82d1d4345e7eeb. A regressão `--signed` produziu em `.orbit/local/dispatch-signed-after.json` o mesmo SHA256 4526aec54fa6363e9a3ae798d0db1cebcfee82b0ae1789f36546ecf4f7858fbc da composição anterior. O GitHub CLI 2.108.0 continua sem sessão e os cinco destinos privados não estão configurados. Permanecem pendentes a conta proprietária, o cadastro na API ativa, a revisão das configurações antigas e as aprovações operacionais.

## Escopos, projetos de prompt e fontes compartilhadas em 7d615659

A consulta de leitura em desenvolvimento encontrou cinco quadros de produto abertos, com 390 cartões ativos, sem Inbox ou coleções. Os 84 do quadro de Workspace herdam o projeto de prompt do quadro. Entre as 73 configurações de execução habilitadas, o projeto de prompt coincide em duas, difere em 62 e está ausente em nove. São escolhas distintas. Não aplicar uma substituição coletiva nem inferir o projeto de execução pelo padrão de prompt.

O relatório privado de `node control/scopes.mjs --review` em 7d615659 conferiu 73 cartões, 628 caminhos, 224 referências a projeções e 25 ocorrências de fontes ausentes do escopo em 11 cartões. Nenhuma das 224 referências apresentou divergência de hash com fonte e lock. As 73 revisões de Desenvolvimento coincidiram com seus históricos. Em 38 cartões o escopo atravessa repositórios, em 24 cabe apenas ao supervisor, em quatro aponta a outro produto, em um está ausente e em seis está inteiramente no produto do quadro. Os seis continuam com diferenças de contexto. Nenhum vínculo, permissão, arquivo de produto ou cartão foi modificado.

A conferência local do HTML de SHA256 f64e341485c83b467ca2ad2abf3c064f90be4c34b76d724b658d06e1118a7c87 validou 73 links únicos, 11 atalhos internos, 628 itens e acesso 0400. A tela /repositories respondeu HTTP 200 após a compilação inicial. Os seis testes de escopo passaram e o carregamento dos módulos do supervisor reconheceu os oito perfis. Para reproduzir, seguir a seção Revisão por cartão de `docs/architecture/product-repository-topology.md`. O relatório contém as revisões observadas no momento da consulta e muda ao avançar main. Ele é local, sem validade de aprovação para o despacho.
