# G02 — Topologia e repositórios

T10 validado na migração local. Origem main `3ca8afea4030ec4913795654a84a06d48f465344`. Desenvolvimento isolado em `feature/G02` no diretório irmão `orbit-g02-dev`. As versões candidatas usam o SHA de cada produto. A entrega Git do operador usa main. O recibo Git posterior ao fechamento identifica o commit do G02.

## Inventário e decisão

A auditoria encontrou main e origin/main, quatro runtimes em orbit.workspace.json e o catálogo nativo do Workspace. As chaves legadas dev do Forge e prod do Workspace designam hosts. A etapa é identificada separadamente por stage. O arquivo local .vscode/settings.json pertence ao operador. G01 forneceu o ponto de partida e a referência do checkpoint. A CLI reutiliza loadWorkspaceConfig, buildCatalog, inspectShared, as projeções do gerador e os IDs de project_environment_id. O vínculo com quadros usa o identificador de projeto existente. A conferência em banco depende da transição autorizada. Os registros externos estão na lista projects da CLI e no recibo persistente. A operação com o Workspace continua usando os caminhos originais da coluna registryLink.

O catálogo gera 18 alvos. Orbit local contém 9 refs de Workspace, Forge e Core. Cada produto possui 3 refs próprias. As 3 identidades futuras de CONTROL nativo pertencem ao orbit-control, reservado ao G11. O campo acm contém a revisão da integração reutilizável e a localização candidata no supervisor, com versão independente e integração sob responsabilidade de G18. Forge executa a próxima geração a partir da baseline conciliada, Workspace coordena, Core valida fontes e Orbit UI fornece componentes. Cada Feature Goal parte de uma faixa DEV e compartilha a identidade entre Cards. As refs de produção locais identificam a baseline da preparação. A promoção exige aprovação operacional, homologação do hash e gates de integração e GRG em G12. Tags, artefatos e commits implantados aguardam recibos.

## Migração comprovada

| Produto | Commit externo | Árvore comum à origem e à extração | Histórico | Capacidades | Arquivos compartilhados |
|---|---|---|---:|---:|---:|
| rumo | f05e9d4ecd3e85eb2fc6373335ed84e15bfa9c93 | ab01be845502a74124dda92bc0b721efabcf333d | 62 | 27 | 993 |
| gastro-oceanica | 96345087510cce4bd0a5bd5c72dd553bf3367ed1 | a2a5a16185df095f5d999a86678dec8ea15e6475 | 62 | 22 | 945 |

O split preservou autoria, datas, assuntos e arquivos rastreados. Os identificadores de commits mudaram pela alteração da raiz. O recibo inclui SHA original, árvore, hash de linhagem, versão de API, locks de Core/UI e pacotes, versões dos plugins e escopo. A versão de pacote API coincide em 1.0.0. A identidade de geração inclui repositório, SHA e árvore. As branches DEV, HOMOLOG e PROD partem do mesmo commit por produto. A comparação do catálogo aceitou 51 e 45 plugins registrados respectivamente. As três árvores DEV montadas são Workspace, Rumo e Gastro. As demais montagens ficam sob demanda. O Core executa apenas validações.

## Provas e limites

A etapa preparou cópias Git privadas fora da origem. O diretório local do operador é `../orbit-g02-candidate`. O escopo autorizado cobre somente versões Git e fixtures. A reaplicação validou as árvores e os refs. Git fsck confirmou conectividade nos dois produtos. O teste sintético reservou vinte portas simultâneas no loopback e separou dez diretórios temporários. Os casos negativos recusaram conflitos de portas, dados, escopos de credencial, processos e permissões, além de referências inválidas e destino interno. As 27 provas de compatibilidade e contratos rodaram nas duas árvores independentes com dependências Node locais do Forge. O catálogo comparou as versões dos cinco pacotes projetados com os locks atuais e avaliou as dependências e faixas dos plugins. O launcher runtime.mjs ainda requer perfil operacional próprio para banco e portas. A configuração do plano é uma reserva. Bancos reais, ACLs do SO, migração de dados, serviços, prontuários e implantação ficam fora da prova.

Os dois repos extraídos têm zero remotes. A publicação externa depende de destinos fornecidos e autorizados, revisão do histórico, permissões e validação de restauração e integração. Manter a origem até homologação. Para recuar basta continuar usando o catálogo vigente e reservar as cópias como evidência. Em caso de divergência, escolher outro diretório privado, corrigir a origem autorizada e auditar o delta. O console futuro de G29 e o supervisor G11 devem mostrar os dados de Git e a implantação em separado. A conferência atual usa CLI.

## Reprodução

Na raiz com Node, Git subtree, histórico completo e dependências locais, use `node tools/orbit/cli.mjs topology` para o plano. Para criar em máquina nova use o comando de auditoria com `--apply` somente em um diretório irmão novo. A auditoria é reproduzível por leitura do candidato existente.

```sh
node tools/orbit/cli.mjs topology --baseline 3ca8afea4030ec4913795654a84a06d48f465344 --directory ../orbit-g02-candidate
ORBIT_TOPOLOGY_FIXTURE=../orbit-g02-candidate node --test tools/orbit/topology.test.mjs
```

Defina `ORBIT_ROOT="$PWD"` na raiz e em cada árvore de produto entre em `app`. Execute `NODE_PATH=$ORBIT_ROOT/forge/app/node_modules TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import "$ORBIT_ROOT/forge/app/node_modules/tsx/dist/loader.mjs" --test --test-concurrency=1 apps/api/src/plugins/core-compatibility.spec.ts apps/api/src/plugins/contract.spec.ts`. Os detalhes estão em G02_EVIDENCE.json, G02_CHECKPOINT.json e G02_COMO_TESTAR.md. As listas de alterações e hashes dos inputs estão no checkpoint e no recibo.
