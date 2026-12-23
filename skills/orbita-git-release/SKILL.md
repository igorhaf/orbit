---
name: orbita-git-release
description: "Gerir baseline, worktree, branch de feature e release candidata; usar no GVM/SEE/CONTROL/GRG."
---

# orbita-git-release

Confirmar repo, branch, commit, trabalho concorrente, autorização e identidade de Goal. Preferir uma branch lógica por jornada e somente repos afetados; preservar refs. Validar manifest/artefato e GRG incremental. Nenhum push forçado, reset, merge ou promoção real sem autorização específica. HOMOLOG valida hash exato; CONTROL PROD promove após gate. Registrar tag/candidato e rollback. No-op não cria commit/release falso.

Aplicar as regras comuns do pacote e do repositório. Ler somente referências necessárias. Não autoriza gasto, spawn, mudança de modelo, publicação ou ação destrutiva. Guardar evidência e atualizar Data Doc/ quando modificar o projeto.
