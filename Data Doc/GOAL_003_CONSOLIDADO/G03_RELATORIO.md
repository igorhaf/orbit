# G03 — Engenharia reversa determinística de todos os ambientes

## Resultado

**Validado no escopo do inventário determinístico.** O snapshot, a comparação incremental e o plano dry-run estão atualizados no baseline `80f89e58e6a95f856bc7bc09d9a538c147f26b24`. N01–N03 passaram. A validação não declara estado operacional, deployment, mount em homolog/prod, nem autorização de promoção.

Modelo: GPT-6 Luna (`gpt-6-luna`) · High · Standard. O ticket G03 autorizado permanece o mesmo durante esta retomada.

## Inventário e proveniência

O snapshot atual representa quatro runtimes registrados, 18 alvos planejados e três escopos ACM. A topologia local privada `../orbit-g02-g03` foi criada a partir do commit atual e verificada novamente sem escrita: 18 alvos, três mounts de desenvolvimento e linhagem conferida para os repositórios de Rumo e Gastro Oceânica. CONTROL permanece planejado, Core fica em validação, e promoção continua bloqueada. Nenhum runtime, serviço, banco ou ambiente externo foi iniciado.

A extração/candidato G02 antigo segue preservada em `../orbit-g02-candidate`, pinada no commit anterior. O worktree `../orbit-g02-dev` continua na branch `feature/G02`, commit `3ca8afea4030ec4913795654a84a06d48f465344`, com mudanças locais preexistentes; não o editei nem copiei seu conteúdo. O candidato G03 novo fornece uma proveniência local verificável sem reescrever o histórico G02.

## Observabilidade e fatos desconhecidos

A leitura autorizada OAM de 720 horas retornou parcialmente: Forge, Rumo e Gastro Oceânica disponíveis; Workspace Native indisponível. A amostra trouxe 100 eventos e zero correspondências estruturadas com target para CONTROL, ACM, mounts ou deployments. Métricas agregadas não provam identidade/revisão implantada. Assim, 84 fatos em 21 grupos permanecem `unknown`, cada qual com owner, origem, escopo, corte e condição de nova coleta no JSON. Isso impede afirmação operacional e promoção, mas não invalida o inventário determinístico nem bloqueia as etapas que dependem dele.

## Testes e medições

- `node tools/orbit/cli.mjs reverse-inventory --directory ../orbit-g02-g03`: snapshot no baseline atual, fingerprint `e9b3922e48b9023c1da5e4bd10bcbe485a4ef8baa3d44f5398788f9d7e6a68e9`; 84 ausências explicitamente classificadas.
- Repeat com snapshot e SHA-256: fingerprint idêntico, quatro caches PSR reutilizados e zero rescans.
- `node --test --test-concurrency=1 tools/orbit/reverse-inventory.test.mjs`: 4/4 passaram (13,5 s); divergências/orphan geram dry-run não destrutivo.
- Topology apply para novo destino privado: 28,3 s. Verificação read-only subsequente: 1,9 s; mesmo baseline, refs, árvores e linhagem.
- `node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 720`: leitura parcial documentada, sem recibos por target.
- `python3 -B scripts/roadmap.py validate`: 52 etapas, 111 critérios e estrutura válida.
- Uso de tokens/provider não exposto; não estimado.

O roteiro `G03_COMO_TESTAR.md` contém os comandos reproduzíveis, seus limites e o estado observado. Não há tela de comparação homologada nesta etapa; a verificação operacional é CLI/JSON.

## Pendências preservadas

- 84 fatos de registry/mount/deployment/operação continuam desconhecidos até recibos autorizados, sanitizados e pinados; responsáveis e retries estão no inventário. Nenhum dado foi inventado.
- P06/R10 permanece parcial por falta de prova de conciliação histórica. P07/R11 permanece validado.
- Nenhuma migração, deploy, alteração de runtime ou promoção foi feita. G06 pode consumir o snapshot determinístico; leitura operacional deve continuar separada.

## Alterações e Git

Atualizados `G03_INVENTARIO.json`, `G03_REVALIDATION.json`, `G03_EVIDENCE.json`, `G03_CHECKPOINT.json`, este relatório, o roteiro gerado pelo dispatch e registros de progresso/cobertura. Código existente do inventário/topologia não precisou de alteração. A branch candidata é `feature/G03`, sobre `80f89e58e6a95f856bc7bc09d9a538c147f26b24`; release nulo. O fechamento Git desta etapa será registrado após `dispatch.py finish`, conforme o Goal Principal.
