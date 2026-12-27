# Topologia Git dos produtos Orbita

## Repositório principal

O repositório principal contém a base operacional estável do Orbit, o supervisor e a BIOS na raiz, manifests de composição, contratos comuns e ferramentas de integração. Sua branch operacional é `main`. Ela executa o Workspace, Forge e Core estáveis usados para administrar a criação, revisão e validação de mudanças nos produtos.

## Repositórios de produto

Cada componente versionado separadamente tem um checkout independente dentro de `products/`, um repositório Git próprio e três branches permanentes:

| Branch | Uso |
|---|---|
| `<produto>-dev` | Desenvolvimento e testes do próprio produto no ambiente DEV isolado. |
| `<produto>-hom` | Validação do candidato em HOMOLOG. |
| `<produto>` | Versão de produção. Equivale a `main` no repositório daquele produto. |

Aplicações e pacotes previstos incluem Workspace, Forge, Core, Gastro Oceânica e Rumo. Core é fonte compartilhada e faixa de validação, sem runtime de produto. Os nomes concretos dos repositórios e os remotes ficam configuráveis no Workspace. Remotes de produto permanecem vazios até o operador os cadastrar.

O Git principal não rastreia outro repositório como pasta comum. O manifesto principal mantém identidade, localização, branch, remote opcional e commit fixado de cada componente. Checkouts físicos vivem sob `products/<id>`. Não instalar por symlink, submodule ou projeção que oculte de qual commit veio o conteúdo.

## Fluxo de trabalho

O Orbit operacional em `main` é a ferramenta estável usada para desenvolver e revisar os produtos. Execuções por Card escrevem no branch `<produto>-dev` por meio do Forge e usam o ambiente DEV isolado daquele produto. Uma Feature Goal pode criar branch filha temporária a partir de `<produto>-dev`. Trabalho direto em `<produto>` fica proibido.

Promoções seguem DEV → HOMOLOG → produção. O Control na raiz prepara uma composição imutável com commit e árvore de cada repositório, versões, dependências, checks e recibos. Ele apresenta a ação de sincronizar os branches de produção dos produtos somente após homologação e autorização. Atualizações multi-repositório são retomáveis, registram sucesso ou falha por destino e preservam alterações concorrentes. Não fazem force-push nem movem branches silenciosamente.

Branches podem iniciar no mesmo commit-base. Após desenvolvimento, os commits divergem. Igualdade entre ambientes significa correspondência com os candidatos aprovados para cada estágio, não identidade permanente dos três branches.

## Configuração

O Workspace oferece configuração autenticada por operador para cada repositório e estágio. A tela registra nome lógico, local de checkout, remote opcional, branch, estado da conexão e commit observado. Não coleta nem persiste credenciais nos manifests ou arquivos versionados. URLs de remote podem permanecer vazias. Com remote vazio, verificação e teste locais permanecem disponíveis e publicação externa aparece como não configurada.

## Migração do monorepo

Antes de extrair os repositórios, preservar uma cópia completa verificável da história e alterações locais. Extrair arquivos com histórico quando possível, registrar a correspondência entre commits antigos e novos e verificar os owners e projeções compartilhadas. Manter um manifesto global para identificar uma composição coerente através dos repositórios.

Não migrar dados operacionais entre ambientes. Cada produto mantém banco, portas, credenciais e processos próprios. Uma pasta de produto não implica permissão para acessar recursos de outro ambiente.

## Estado materializado e manifesto

`orbit.composition.json` é o manifesto inicial da composição desejada. Ele declara o repositório principal `orbit` em `main`, os cinco repositórios de componente, caminhos de checkout sob `products/`, branches DEV/HOM/produção e remotes vazios. `tools/orbit/composition-manifest.mjs` valida esse contrato. O manifesto não prova que os repositórios ou branches já foram extraídos.

No estado observado em 26/12/2026, somente Rumo e Gastro Oceânica têm diretórios de produto em `products/`; Workspace continua em `workspace/app`, Forge em `forge/app`, e Core em `packages/orbit-core`. Os diretórios `products/workspace`, `products/forge` e `products/core` ainda não são checkouts Git. A ferramenta `tools/orbit/topology.mjs` ainda prepara apenas Orbit, Rumo e Gastro Oceânica e não executa a extração completa de cinco repositórios. A tela autenticada `/repositories` e as rotas `GET/PUT /environment-management/repositories` estão implementadas no Workspace. As migrações 348 e 349 armazenam os branches/remotes e ligam unicamente cada repositório ao ID do projeto de ambiente; remotes permanecem nulos por padrão. O código está no repositório, mas as migrações de banco ainda não foram aplicadas e os serviços não foram reiniciados. Portanto, a migração segue parcial: o contrato e a interface existem, mas checkouts Git e operação em runtime ainda estão pendentes.

Teste manual da configuração após aplicar a migração e disponibilizar a nova API: entrar no Workspace com `environments.read`, abrir `/repositories` e confirmar `orbit/main` e os cinco produtos. Com `environments.manage`, salvar um remote vazio e branches padrão; confirmar a resposta sem credenciais e que nenhum processo Git/publicação iniciou. Para testar uma edição, alterar um branch para outro nome Git válido, salvar, atualizar a página e confirmar persistência; restaurar o nome padrão depois.

Ordem incremental: (1) manter e verificar o backup; (2) validar e publicar o manifesto sem mover os runtimes ativos; (3) implementar configuração autenticada no Workspace com remotes nulos por padrão e validação dos nomes/branches; (4) extrair e preservar histórico para cada checkout, com verificação de árvores, refs e owners; (5) executar compatibilidade Forge → Core e confirmar isolamento de processos/dados; (6) habilitar despacho para DEV e promoções aprovadas por Control somente após recibos por repositório. Cada etapa registra o estado observado, hashes e evidências, sem converter plano em estado implantado.

## Corte preservado

O backup pré-extração em `../backups-orbit/releases/orbita-monorepo-pre-split-2026-12-26` contém `orbit-history.bundle`, patch binário das alterações versionadas locais e arquivo compactado dos documentos não rastreados. O bundle foi validado por `git bundle verify`. A cópia externa não é um remote nem uma publicação GitHub.

SHA-256 observados: `orbit-history.bundle` `55f89d975613b43ddf8b2cb5392d2f5763c0fc1e087e7e2408a9124bc1e00495`; `local-changes.patch` `efa19b113f4289b28877d4b0f21173a6c8987bcf26db95789d04ab090f76bb97`; `untracked-documents.tar.gz` `1515d0bfc62aa29081f61b1e9fab46db96db84755a432cf878ed59f45fd71f2d`.

O release externo r6, registrado antes do despacho DEV, está em `../backups-orbit/releases/orbita-monorepo-pre-split-2026-12-26-r6`; contém bundle integral de refs, verificação e `SHA256SUMS`. O preparador está em `tools/orbit/repository-extraction.mjs`. A preparação inicial em `../orbit-repository-split-stage-20261226-r1` registrou baseline `44256bbf53042c4009850cfdbaf2a92c56c78b58`; a r2 registrou `47b26433cc1ae896d87039071761d66d9c652d33`. A preparação atual em `../orbit-repository-split-stage-20261226-r3` usa baseline `93b349e4129dbf7ddd40e958bb0fe70a4e3f5ffe`; recalculou Workspace e reutilizou os outros quatro somente após conferir árvore e histórico iguais.

Verificação do candidato atual: Workspace 101 commits; Forge 88; Core 78; Gastro Oceânica 70; Rumo 70. O verificador conferiu a árvore extraída contra cada diretório-fonte, comparou metadados da linha histórica, confirmou os três refs, ausência de remotes e worktree DEV limpo. Os repositórios registram explicitamente o vínculo do projeto de ambiente: `orbit` → Workspace, `orbit-dev` → Forge, `core` → Core, e IDs próprios para Gastro Oceânica/Rumo. DEV/HOM/produção apontam ao mesmo commit-base por produto e somente DEV tem worktree montado. Isso valida a extração local, sem representar cutover dos runtimes ou execução das matrizes de produto. Os checkouts atuais em `workspace/app`, `forge/app` e `products/*` permanecem em uso e rastreados pelo monorepo.

## Lacunas operacionais confirmadas

O candidato de extração ainda não substitui os diretórios rastreados no monorepo. Também não há despacho por repositório: `workspace/app/apps/api/src/execution/forge-run-contract.ts` não leva identidade de produto, branch ou checkout no `ForgeRunDispatch`; o Workspace não lê `workspace_product_repositories` durante esse despacho. A configuração da tela ainda é catálogo persistido, não rota de execução.

O pipeline de promoção continua legado. `ReleaseOperationsService` fixa os caminhos `forge/app` e `workspace/app`, anuncia `publication: false` e `nativePromotion: false`. O cliente Control só resume `orbit/main`; não observa a matriz dos cinco repositórios. Promoções DEV → HOM → produção pelo Control e recibos por componente continuam pendentes.

O contrato de despacho Workspace → Forge agora pode incluir, sob a opção explícita `ORBIT_PRODUCT_REPOSITORY_DISPATCH=enabled`, o componente, projeto de ambiente, caminho de checkout, estágio `dev` e branch configurado. A fila inclui esses campos no fingerprint integral do despacho. O Forge exige `ORBIT_REPOSITORY_ROOT`, confirma que o checkout físico resolvido está diretamente sob essa raiz e verifica via Git que a raiz e o branch ativo correspondem ao alvo antes de usar o checkout. A opção permanece desligada por padrão. As migrações 348/349 ainda não foram aplicadas, e os diretórios `products/workspace`, `products/forge` e `products/core` ainda não estão montados como checkouts; portanto, o despacho de produto não foi ativado nem exercitado operacionalmente. Sem esse recurso, o caminho legado continua ativo. Com o recurso habilitado antes da existência das migrações ou do checkout válido, a execução não deve prosseguir por fallback.

Ativação futura exige aplicar as migrações 348/349, materializar o checkout DEV no caminho catalogado, confirmar o branch ativo, configurar `ORBIT_REPOSITORY_ROOT` no Forge e só então ativar `ORBIT_PRODUCT_REPOSITORY_DISPATCH=enabled` no Workspace. O teste operacional deve enfileirar uma execução de leitura no ambiente Workspace, conferir no histórico o alvo `workspace`/`orbit`/`products/workspace`/`workspace-dev`, e verificar que Forge leu o checkout DEV. Repetir para Forge, Gastro Oceânica e Rumo; Core permanece fora do despacho de execução por ser somente faixa de validação. Não reiniciar serviços nem ativar o recurso até que os checkouts e a configuração sejam materializados.
