# G03 — Engenharia reversa determinística de todos os ambientes

## Resultado

**Parcial.** O inventário local e o plano dry-run são reproduzíveis e reutilizáveis. Os campos sem observação operacional são explicitamente `unknown`; o pacote não consulta serviços nem promove candidatos. Para o mesmo snapshot e as mesmas fontes, a comparação estável manteve fingerprint, reaproveitou os quatro caches PSR e não revarreu runtimes. A fixture de divergência não alterou o catálogo.

Modelo autorizado: GPT-6 Luna (`gpt-6-luna`) · High · Standard. Ticket ativo: `46382e904c3ca665fcbc3e9816a52497ab36dcf7b371cc29fd98a4bac392d2d4`. A tentativa de `dispatch.py resume` informou que não havia despacho pendente de autorização porque o ticket já constava `em_execucao`; o mesmo G03 foi continuado sem abrir outro ticket.

## Estado observado

O corte foi `main`/`5ae4b6e1d68e487cf0b66f2af3544e72aa254e99`, executado no checkout candidato `feature/G03`. O inventário inclui quatro runtimes configurados (dev, prod, Gastro Oceânica e Rumo), 18 alvos G02, três escopos de validação ACM, 15 refs e três worktrees candidatos. O catálogo de arquitetura tem 148 nós, 286 relações e oito referências de diagramas; a projeção corresponde ao registro canônico. Os catálogos de runtime enumeram 70, 58, 58 e 62 plugins, respectivamente.

O primeiro repeat detectou a alteração indexada em `tools/orbit/cli.mjs` entre as leituras: o hash de `architecture/modules` mudou junto com a fonte do CLI. O repeat seguinte, sem novas mudanças de fonte, teve fingerprint igual, zero entradas diferentes, quatro caches reutilizados e nenhuma revarredura. Essa diferença é registrada como delta real, não como prova de falha de determinismo.

A ausência do export OAM/registry autorizado deixa 84 campos operacionais desconhecidos, agrupados em 21 alvos/serviços. As divergências de checkout/tree contra a extração G02 e os registros de conhecimento stale ficaram como propostas de revisão, sem escrita. O plano reporta zero ações autorizadas e zero mutações.

## Testes e medições

- `node --check` nos módulos e testes G03: passou.
- `node --test --test-concurrency=1 tools/orbit/reverse-inventory.test.mjs`: 4/4 passaram em 6,13 s. Inclui delta/cache, relato de órfão/porta e fixture de artefato sem proprietário; valida que o catálogo fica byte a byte igual.
- `node tools/orbit/cli.mjs reverse-inventory`: passou. Leitura fria em 6,79 s, pico 245.976 KiB, limite de heap 460 MB não excedido.
- Repetição com snapshot e SHA-256: fingerprint e conteúdo estáveis após o delta da fonte do CLI; caches `dev`, `prod`, `gastro-oceanica`, `rumo` reutilizados, zero rescans.
- `python3 -B scripts/roadmap.py validate`: passou estruturalmente (52 etapas, 111 critérios, dependências acíclicas, perfis, skills e paradas). Isso não substitui validação de produto.
- Nenhum ambiente foi iniciado, nenhum serviço consultado, nenhum banco/segredo acessado, nenhum dado operacional inferido e nenhuma alteração de registry foi aplicada.

O roteiro em `G03_COMO_TESTAR.md` reproduz a leitura, a repetição pinada e o teste de fixture. A interface da gestão de ambientes não foi declarada validada; o comando e o JSON são a verificação desta etapa. A comparação visual dos estados desejado/observado/implantado depende da UI/OAM atribuída a Goals posteriores (G27/G29).

## Pendências preservadas

1. Conectar fonte OAM/registro autorizada e recibos sanitizados de registry, mount e deployment para CONTROL, ACM e targets homolog/prod; fornecer corte e identidade compatíveis. Só então preencher os fatos desconhecidos por delta.
2. Revisar as diferenças report-only entre árvore extraída, fontes atuais, refs locais e vínculo de checkout G02. Sem essa proveniência, não reconciliar nem aplicar alterações.
3. Registros de arquitetura stale seguem sob revisão nos Goals responsáveis; a projeção gerada atual está alinhada e não foi tratada como evidência de deployment.
4. P06/R10 continua parcial até prova da conciliação histórica dos 29 grupos e quatro candidatos. P07/R11 continua validado em `5ae4b6e1`.

Essas pendências impedem declarar conclusão operacional do G03. Não bloqueiam o registro do inventário, a execução de etapas independentes nem autorizam migração, deploy ou mudança de autoridade.

## Alterações desta etapa

Código: `tools/orbit/reverse-inventory.mjs`, `tools/orbit/inventory-observations.mjs`, `tools/orbit/reverse-inventory.test.mjs`, `tools/orbit/cli.mjs`; projeção canônica gerada: `workspace/app/apps/web/public/architecture-registry.json`. Documentação: `docs/acceleration/README.md`, `Data Doc/PROGRESS.md`, `Data Doc/COVERAGE_REPORT.md`, `Data Doc/ORBITA_KNOWLEDGE_BASE.md`, `Data Doc/GOAL_003_CONSOLIDADO/CONCILIACAO.md`. Evidências e snapshot: `G03_EVIDENCE.json`, `G03_INVENTARIO.json`.

Checkout da entrega: branch candidata `feature/G03`, base `5ae4b6e1d68e487cf0b66f2af3544e72aa254e99`. O commit e a integração em `main` são registrados após `dispatch.py finish`, conforme Principal; não há release operacional.

## Retomada no HEAD 1aab36cb6165737b0d18b525ec6e79c352ea60c5

A leitura local registrou quatro runtimes, 18 alvos, 15 refs, três worktrees e 84 fatos ausentes. O segundo inventário preservou o fingerprint, reutilizou quatro caches e não rescaneou runtimes. `node --test --test-concurrency=1 tools/orbit/reverse-inventory.test.mjs` passou 4/4. As fontes de deployment/OAM de CONTROL, ACM e mounts homolog/prod seguem indisponíveis. A etapa continua parcial. Nenhuma conexão live ou promoção ocorreu. Evidência resumida em `G03_REVALIDATION.json`.

## Verificação OAM adicional

A consulta read-only da janela de 24 horas respondeu com 100 eventos e 17 observações de componente. Nenhuma amostra correspondia a metadados de CONTROL, ACM, mount ou deployment. Isso descreve somente a amostra da janela, não prova ausência no sistema inteiro. Os 84 fatos seguem unknown e G03 continua parcial.
