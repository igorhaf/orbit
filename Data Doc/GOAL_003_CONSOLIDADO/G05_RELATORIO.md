# G05 — GVM: commits, tags, versões e manifests Git

**Status: validado no escopo G05;** as automações do Goal passaram em fixtures locais. Os itens futuros permanecem limitados às responsabilidades G08/G13 descritas abaixo. O despacho seguinte continua G06. O operador confirmou GPT-6 Luna (`gpt-6-luna`), High, Standard; essa confirmação foi registrada como manual e não como detecção do runtime.

## Baseline e decisões

- Baseline observado: `main` em `27dbbc8b393f6bfc42521f7adf7aeea22793ce6e`. A implementação está na branch local `feature/G05`, derivada dessa revisão. Nenhuma referência remota foi alterada durante os testes.
- A fonte canônica `@orbit/core-source` foi atualizada para `1.19.337`; `shared sync --write` projetou os arquivos e locks em Forge, Workspace, Rumo e Gastro Oceânica. `shared check` terminou sem divergências.
- Quando o catálogo Workspace fornece o código permanente e a revisão do Card, commits gerados por Card usam `[CARD][<número>] - <descrição>` e trailers de identidade, revisão, execução quando associada, projeto, repositório, baseline e Cards afetados. Em runtimes sem esse catálogo, o código não é inventado e o fluxo anterior continua disponível.
- Tags semver com namespace, como `workspace/1.0.0` e `plugin/cards/1.2.0`, são anotadas. A anotação contém fatos estruturados e o manifesto JSON; o SHA-256 é calculado sobre payload canônico sem incluir a própria soma. Colisão ou anotação divergente bloqueia movimento silencioso.
- A indexação usa `workspace_delivery_refs` quando o banco oferece esse contrato. Se a tag já existe com a anotação idêntica, o fluxo pode retomar a indexação; recibo divergente é rejeitado. Git e PostgreSQL não compartilham uma transação: se a gravação do recibo falhar após criar a tag, o retry idempotente recupera a indexação sem mover a tag.

## Delta entregue

1. Adicionado `git/versioning.ts` com composição determinística de commits, validação de namespaces/SemVer, proteção de colisão e manifesto não autorreferencial.
2. Integrado o snapshot de código/revisão do Card ao fluxo de commit; os trailers preservam baseline, ID técnico, revisão e referências existentes.
3. Implementadas tags formais anotadas com manifesto, projeção do recibo de entrega e recuperação idempotente da etapa de indexação.
4. Registrados os novos arquivos no manifesto de distribuição e sincronizadas as quatro projeções compartilhadas. Nenhuma tag/release real foi criada.

## Verificação

- `workspace/app/apps/api/src/git/versioning.spec.ts`, `draft.spec.ts` e `workflow.spec.ts`: **7/7 passaram** em série. Incluem commit de Card versionado, tag anotada, colisão, retry após falha de recibo, duas revisões e execução sem mudança.
- `delivery.spec.ts` — cenário local do executor, executado isoladamente: **1/1 passou**. Uma execução junto com outras suítes atingiu o limite curto de 1 s; a repetição isolada passou.
- A bateria focada e o TypeScript do API Workspace terminaram juntos com **código 0**; tempo observado do comando completo: 29,36 s. `tsc -p workspace/app/apps/api/tsconfig.json --noEmit --incremental false --pretty false` não imprimiu erros.
- `node tools/orbit/cli.mjs shared check`: **ok**, fonte `1.19.337`, hash `adf3cddeea76dc78bea7b9032ff86bb9d576e75351eafd62748cf055410c6317`, 728 arquivos projetados.
- `git diff --check`: sem erros.
- O contrato PostgreSQL de recibos, revisões, commits e vínculos válidos reutiliza a evidência G04 em `G04_EVIDENCE.json`; a fixture de G05 também confirma que o serviço envia tag e hash do manifesto à operação de indexação. Não foi repetido o cluster completo.

## Pendências e limites

- O catálogo atual não liga automaticamente caminhos alterados a IDs canônicos de componente nem fornece a relação completa de Cards adicionais. O trailer informa `unclassified` quando essa fonte não existe, em vez de inferir IDs. Essa ligação deve ser retomada quando o catálogo de componentes/Cards estiver disponível; não bloqueia G06.
- A trilha completa de múltiplas execuções reais, versões formais e integração operacional continua como validação T12 de G13. G05 validou a mecânica com Git temporário, sem executar serviços, remotes, produção ou uma publicação.
- Não existe interface GVM dedicada nesta etapa. A checagem reproduzível está em CLI/fixture; a UI operacional permanece para os Goals que especificam a superfície.

## Referências

- Checkpoint: `Data Doc/GOAL_003_CONSOLIDADO/G05_CHECKPOINT.json`.
- Evidências: `Data Doc/GOAL_003_CONSOLIDADO/G05_EVIDENCE.json`.
- Roteiro gerado pelo despacho: `Data Doc/GOAL_003_CONSOLIDADO/G05_COMO_TESTAR.md`.
- Dependências reutilizadas: `G04_CHECKPOINT.json`, `G04_EVIDENCE.json` e `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/G02_CHECKPOINT.json`.
- Próxima etapa nominal: G06, definida pelo manifesto/despacho após `dispatch.py finish`.
