---
name: orbita-git-release
description: "Gerir baseline, worktree, branch de feature e release candidata; usar no GVM/SEE/CONTROL/GRG."
---

# orbita-git-release

Confirmar repo, branch, commit, trabalho concorrente, autorização e identidade de Goal. Usar uma branch isolada por Goal nos repositórios afetados. Preservar as referências permanentes. Validar manifest/artefato e GRG incremental. Nenhum push forçado, reset, merge ou promoção real sem autorização específica. HOMOLOG valida hash exato; CONTROL PROD promove após gate. Registrar tag/candidato e rollback. No-op não cria commit/release falso.

Na composição de produtos, consultar `node control/project-bindings.mjs --preflight` e separar o estágio do executor do alvo da integração. Workspace e Forge de produção usam o Core aprovado para desenvolver Rumo e Gastro Oceânica. DEV e HOM nativos atendem somente à evolução da Orbita. Abrir a branch do Goal sobre DEV ou, para uma correção de homologação, sobre a revisão de HOM. Integrar em DEV e homologar novamente. Proibir edição em HOM e produção. Conferir as três revisões nativas no destino antes de cada promoção de produto.

Para trabalho direto autorizado, conferir `node control/goal-branch.mjs --plan <produto> <dev|hom> <nome>` e usar `--prepare` com os mesmos argumentos e o digest conferido. Editar na worktree indicada pelo plano. Para tarefas da fila, manter a autorização do Forge e as verificações de escopo e revisão do cartão.

Aplicar as regras comuns do pacote e do repositório. Ler somente referências necessárias. Não autoriza gasto, spawn, mudança de modelo, publicação ou ação destrutiva. Guardar evidência e atualizar Data Doc/ quando modificar o projeto.
