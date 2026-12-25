# G11 · CONTROL supervisor e BIOS visual independente

A BIOS recuperou Forge e Workspace descartáveis com ambos fora do ar. DEV e HOMOLOG ficaram sem autoridade. A tela Ambientes e a BIOS exibiram o mesmo recibo de reinício. Os critérios T07–T09 foram aprovados em DEV isolado. A adoção de serviços do host real exige o gate de release.

## Candidato

Partida em d7e69d6c13858864ca546e745ee11d72d9345dc6, main sincronizada. feature/G11 é o candidato do monorepo. O repositório independente orbit-control de G02 fica em ../orbit-g02-g03/trees/control-dev, branch control-dev, sem upstream configurado. O pacote local portátil está em tools/orbit/control/. O SHA-256 do pacote é 125a36542d71248f7ff0d1476417f9f12071bd62e358e80a448a51d4ac11e33d. O registro vincula os 12 arquivos e permite reproduzir a verificação em clone do monorepo.

- O supervisor nativo lê o catálogo fechado, verifica os recursos disponíveis e grava intenção, geração e resultado em SQLite. As operações têm escopo, confirmação, chave idempotente, baseline, limite de tempo e trava por alvo. Recuperação após falha confere a versão saudável anterior e o histórico encadeado.
- A BIOS HTML oferece matriz, estados, recursos, conexões e histórico em loopback independente. O ACM aparece como processo. Apenas metadados permitidos e atuais são projetados. As prévias control-dev e control-homolog são sintéticas. A referência control exige a aprovação do host. A unidade nativa e o bootstrap externo têm ciclo próprio de verificação, instalação e recuperação.
- O Workspace preserva a tela Ambientes, permissões e gestão vigente até a transferência explícita. A seleção de CONTROL fixa uma autoridade por processo. Indisponibilidade da chave ou da API bloqueia as mutações. Ações de release reais continuam condicionadas à autorização externa. A reativação da gestão anterior requer transferência controlada com reconciliação dos processos.
- O lint do build detectou dois erros anteriores na fonte comum do Git. A remoção de um símbolo sem uso e a validação equivalente dos caracteres de controle exigiram patch do Core 1.19.341, sincronização das projeções, respectivos locks e atualização do scaffold. O manifesto de workspace foi conferido pelo check compartilhado e pelas quatro verificações de compatibilidade.

## Como reproduzir

Na raiz DEV, com Node 22 e dependências instaladas, execute em série. Os testes usam arquivos privados temporários, portas efêmeras e processos descartáveis. Cada verificação registra o resultado em [evidências](G11_EVIDENCE.json).

| Critério | Comando | Observado |
| --- | --- | --- |
| T07 | `node tools/orbit/control-candidate.mjs test` | Com Forge e Workspace descartáveis parados, a BIOS autenticada e a API responderam. A recuperação funcionou. A falha induzida compensou a operação com o hash anterior. |
| T08 | Mesma execução de T07 | As duas prévias recusaram escrita. O bootstrap externo verificou duas assinaturas e restaurou a versão saudável após falha. Autoridade real desativada. |
| T09 | `node --test --test-concurrency=1 tools/orbit/control-integration.test.mjs` | A confirmação da página gerou uma chamada, PID diferente e recibo done comum à BIOS e ao Workspace. API offline devolveu 503 com zero mutações nativas. |

O [manual](../../docs/acceleration/control.md) traz a verificação visual. Abra o endpoint de `node tools/orbit/control-candidate.mjs laboratory` e recupere os dois alvos. Em Workspace de teste, acompanhe um reinício do Forge em /environments e confira a BIOS. A inspeção visual em navegador ficou a cargo do operador. O ensaio automatizado executou o componente React e seu manipulador, o controlador do Workspace, a rede local entre adaptador e supervisor e filhos HTTP. O contêiner de sessão, permissões e transporte da tela foi fornecido pelo ensaio.

## Verificações e decisões

- OKE lexical e Diff Analyzer selecionaram 68 arquivos. 19 arquivos passaram por execução atual, com o detalhamento de correções e omissões abaixo. Para 49 arquivos de contexto anterior foi conferido o hash em G10. As omissões históricas permanecem explícitas no recibo.
- Nove testes diretos e dois de integração passaram. API Workspace com 19 casos, web com 15 e pares de regressão Git com seis em cada um dos outros três hosts. Checagens API e web nos três hosts e build integral do Workspace aprovado em cópia privada com fontes conferidas. Último build antes do commit em 231.34 s e 762464 KiB de RSS máximo registrado, um núcleo. Contratos dos quatro hosts, integridade compartilhada e projeção de arquitetura passaram.
- A topologia recusou a baseline do checkout modificado. A prova em cópia Git privada confirmou as três faixas e autoridade operacional desativada. A suíte de geometria passou em 15 casos, omitiu a repetição condicional do inventário G02 e precisou repetir o ciclo T03/T04/T06 com Git privado, inventário completo e PostgreSQL 16 isolado. O ciclo passou. Os 176 casos do delta de ferramentas foram complementados pelos três casos de TypeScript aprovados com o loader tsx do Forge. Os hashes das fontes conferem entre as cópias.
- A validação do Core registrou plano. O ciclo de evolução verificou a integração local. A precedência Forge → Core permanece obrigatória para release. A homologação real, a instalação de unidades e a troca de autoridade aguardam aprovação. G18 é responsável pela conectividade do ACM. P06/R10 continua parcial e P07/R11 validado.

## Referências e reversão

Após o fechamento consulte `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G11_CHECKPOINT.json"` e `git -C ../orbit-g02-g03/trees/control-dev rev-parse control-dev`. O recibo no monorepo permite conferir a árvore publicada como candidata. Para encerrar um laboratório use Ctrl+C. Para descartar uma versão defeituosa, mantenha a última geração saudável e submeta uma correção ao fluxo de revisão. O ensaio do bootstrap cobre a restauração da imagem anterior.

[Checkpoint](G11_CHECKPOINT.json) · [Roteiro](G11_COMO_TESTAR.md) · [Progresso](../PROGRESS.md) · [Cobertura](../COVERAGE_REPORT.md) · [Despacho](DESPACHO_ATUAL.json)

## Arquivos da entrega

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G11_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G11_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G11_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G11_RELATORIO.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/README.md`
- `docs/acceleration/control.md`
- `forge/app/apps/api/src/delivery/git-service.ts`
- `forge/app/apps/api/src/git/versioning.ts`
- `forge/app/orbit.shared-lock.json`
- `orbit.workspace.json`
- `packages/orbit-core/package.json`
- `packages/orbit-core/scaffold/product-manifest.json`
- `packages/orbit-core/src/delivery/git-service.ts`
- `packages/orbit-core/src/git/versioning.ts`
- `products/gastro-oceanica/app/apps/api/src/delivery/git-service.ts`
- `products/gastro-oceanica/app/apps/api/src/git/versioning.ts`
- `products/gastro-oceanica/app/orbit.shared-lock.json`
- `products/rumo/app/apps/api/src/delivery/git-service.ts`
- `products/rumo/app/apps/api/src/git/versioning.ts`
- `products/rumo/app/orbit.shared-lock.json`
- `tools/orbit/architecture/component-metadata.mjs`
- `tools/orbit/control-candidate.mjs`
- `tools/orbit/control-integration.test.mjs`
- `tools/orbit/control-registry.mjs`
- `tools/orbit/control-workspace-view.mjs`
- `tools/orbit/control/candidate.json`
- `tools/orbit/control/orbit-control.patch`
- `tools/orbit/reverse-inventory.mjs`
- `tools/orbit/topology.mjs`
- `workspace/app/apps/api/src/application/environment-operations.ts`
- `workspace/app/apps/api/src/delivery/git-service.ts`
- `workspace/app/apps/api/src/git/versioning.ts`
- `workspace/app/apps/api/src/plugins/environment-management/runtime/control-client.ts`
- `workspace/app/apps/api/src/plugins/environment-management/runtime/host-monitor.ts`
- `workspace/app/apps/api/src/plugins/environment-management/runtime/release-operations.ts`
- `workspace/app/apps/api/src/ports/environment-operations.ts`
- `workspace/app/apps/web/plugins/environment-management/EnvironmentsPage.tsx`
- `workspace/app/apps/web/public/architecture-registry.json`
- `workspace/app/orbit.shared-lock.json`

## Fonte independente em control-dev

- `README.md`
- `api.mjs`
- `bios.mjs`
- `bootstrap.mjs`
- `catalog.mjs`
- `control.test.mjs`
- `disposable.mjs`
- `laboratory.mjs`
- `native.mjs`
- `orbit-control.service`
- `service.mjs`
- `supervisor.mjs`
