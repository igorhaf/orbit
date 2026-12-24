# P02 — Consulta lexical MCP

Estado: parcial. O contrato agora anuncia o limite em bytes UTF-8 e distingue consulta vazia, excesso de bytes e limite de resultados inválido sem reproduzir a consulta. O limite omitido continua sendo definido pelo binding. A causa do erro histórico do run d87240dd-31ca-46c8-90bc-41cd89180ee8 é indeterminada: o recibo não contém os argumentos.

A suíte focal `forge/app/node_modules/.bin/tsx --test packages/orbit-core/src/execution/context-bridge-mcp.spec.ts packages/orbit-core/src/execution/context-bridge-knowledge.spec.ts` passou 33 testes. O caso novo exercita UTF-8, caracteres acentuados, vazio, omissão, limites e ausência da consulta nos erros; testes existentes cobrem autorização e escopo. Core 1.19.318 foi sincronizado nos quatro runtimes; `shared check` passou e scaffold foi atualizado como candidato. `impact` terminou, identificando consumidores e registros afetados.

Pendências para conclusão: reconciliar os sete registros KR agora obsoletos por mudanças de Core/scaffold (sem aprovar o README preexistente fora do escopo); concluir conciliação DSR e validação obrigatória Forge seguida de Core, e revisar cartões de negócio eventualmente afetados. O plano de revisão mostra 21 atuais, 8 obsoletos (incluindo README anterior), 0 indisponíveis. Sem essas provas não se declara validação global.

Baseline Git: main/2c6db50838587294af158bf881a192cf423eefdf. Alterações locais preservadas; sem commit ou push de etapa parcial. Código canônico, projeções, locks, versão e manifesto de scaffold constam no diff Git.

## Retomada no HEAD 88a2abd91ea2c2e1a34aecd6169a3ef381bc9b8d

As 33 fixtures MCP passaram novamente em 1,80 s, com execução serial. `shared check` passou para Core 1.19.321 e demais pacotes. O plano OKE atual identificou 14 registros atuais e 17 obsoletos em 13 grupos. A fonte MCP aparece alterada em quatro registros; cada registro exige revisão antes de conciliação. DSR informa apenas DECLARATION_SELF_CHECK e live NOT_VERIFIED. `core verify` sem --run é somente plano. O recibo Core de 7ddc23b5 é histórico e não comprova o snapshot atual. Nenhum registro foi aprovado automaticamente e nenhuma inspeção visual foi feita. P02 continua parcial até conciliação KR/DSR e gates Forge → Core com entradas atuais. Evidência: P02_RETOMADA_EVIDENCE.json.

## Retomada de 24/12/2026 — estado parcial

33 fixtures MCP aprovadas; Forge → Core passou no commit f8efecef com 607 aprovados e quatro ignorados. Criado KR específico mcp-lexical-contract. Seis registros amplos relacionados permanecem stale. Preflight read-only observou migrações 343–346 ausentes nos quatro runtimes e web Workspace indisponível; DSR permanece bloqueado. Causa do erro histórico indeterminada.

O gate sequencial consumiu 119,16 s e pico RSS de 748844 KiB. A fixture confirmou limites, acentos, ausência da consulta nos erros e autorização. As migrações operacionais e a revisão ampla dos registros exigem seus respectivos fluxos autorizados. Evidências e lista de fontes: P02_ATUAL_EVIDENCE.json. Baseline main/f8efecef.

## Reenquadramento do aceite P02 — 24/12/2026

R03 e R04 estão validados pelas 33 fixtures e hashes atuais. O recibo Forge → Core pertence ao commit f8efecef e não autoriza promoção no HEAD atual. A conciliação DSR foi executada e permaneceu bloqueada por saúde operacional. Os seis registros amplos seguem obsoletos. Essas pendências de integração global permanecem atribuídas ao P15, critério R21, sem aprovação automática. A causa histórica continua indeterminada. O checkpoint anterior foi preservado em P02_CHECKPOINT_ANTES_REENQUADRAMENTO.json e no Git f22283db. Nenhum teste pesado foi repetido nesta retomada.
