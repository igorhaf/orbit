# P02 — Consulta lexical MCP

Estado: parcial. O contrato agora anuncia o limite em bytes UTF-8 e distingue consulta vazia, excesso de bytes e limite de resultados inválido sem reproduzir a consulta. O limite omitido continua sendo definido pelo binding. A causa do erro histórico do run d87240dd-31ca-46c8-90bc-41cd89180ee8 é indeterminada: o recibo não contém os argumentos.

A suíte focal `forge/app/node_modules/.bin/tsx --test packages/orbit-core/src/execution/context-bridge-mcp.spec.ts packages/orbit-core/src/execution/context-bridge-knowledge.spec.ts` passou 33 testes. O caso novo exercita UTF-8, caracteres acentuados, vazio, omissão, limites e ausência da consulta nos erros; testes existentes cobrem autorização e escopo. Core 1.19.318 foi sincronizado nos quatro runtimes; `shared check` passou e scaffold foi atualizado como candidato. `impact` terminou, identificando consumidores e registros afetados.

Pendências para conclusão: reconciliar os sete registros KR agora obsoletos por mudanças de Core/scaffold (sem aprovar o README preexistente fora do escopo); concluir conciliação DSR e validação obrigatória Forge seguida de Core, e revisar cartões de negócio eventualmente afetados. O plano de revisão mostra 21 atuais, 8 obsoletos (incluindo README anterior), 0 indisponíveis. Sem essas provas não se declara validação global.

Baseline Git: main/2c6db50838587294af158bf881a192cf423eefdf. Alterações locais preservadas; sem commit ou push de etapa parcial. Código canônico, projeções, locks, versão e manifesto de scaffold constam no diff Git.
