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
