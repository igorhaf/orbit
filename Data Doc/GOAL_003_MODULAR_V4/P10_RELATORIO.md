# P10 — retenção de telemetria

Status: parcial. Base Git `7b8775a90e41d553830e0673cd4171e7b55b7b85`; modelo GPT-6.1 Terra / Medium / Standard.

O inventário estático de quatro consultas classificou 46 candidatos; 30 correspondem a fontes identificadas. Evidências de contexto e descoberta preservam histórico; registros de execução, auditoria e atividade ficam preservados até haver política própria. O prazo de consulta OAM não autoriza exclusão. O inventário não comprova exaustividade de todos os hosts.

Fixture PostgreSQL isolada: 1/1 passou; as consultas atuais das sete tabelas processaram lotes de 1.000 ou 10.000 e preservaram fronteira de 30 dias, dados atuais e sentinela de evidência. A primeira versão da fixture falhou por timestamps de transações distintos; foi corrigida e passou. Duas suites do Forge passaram 19/19, incluindo replay SQLite, supressão de duplicações e coleta. A prova de replay usa adaptador de banco simulado e não comprova deduplicação PostgreSQL do coletor.

Pendências: cobrir todas as fontes de todos os hosts; definir políticas próprias para as fontes de execução e auditoria sem prazo demonstrado; provar deduplicação do coletor em PostgreSQL isolado. Condição de retomada: inventário completo por contrato/fonte e políticas aprovadas, com fixture de persistência idempotente. Nenhum dado real foi removido.

Arquivos: `tools/orbit/p10-retention.postgres.test.mjs`, inventário P10, checkpoint, roteiro, despacho, matriz de cobertura, progresso e base de conhecimento.

## Retomada autorizada

A fixture `tools/orbit/webhook-correlation.postgres.test.mjs` passou 1/1 e testou o coletor real, com repetição de recibos em PostgreSQL isolado; R16 passa. A extração adicional dos quatro hosts examinou 13 arquivos e encontrou referências a `boards`, `cards`, `lists` e `vault_items`, que permanecem protegidas como fontes de domínio/autorização. A classificação e abrangência integral de R15 ainda não estão comprovadas. As alterações locais preexistentes no checkout foram preservadas.

## Conclusão da retomada

R15 validado para as fontes das projeções OAM dos quatro hosts: 71 candidatos classificados e hashes de 13 arquivos verificados. `boards`, `cards`, `lists` e `vault_items` são referências de autorização/domínio e seguem seus ciclos próprios; execução, uso e auditoria sem prazo comprovado são preservados, com expurgo dependente de política específica. A agregação usa janelas 1/24/168/720h e buckets por hora/dia; janela de consulta não determina exclusão. R16 inclui duas fixtures PostgreSQL isoladas; nenhum dado operacional foi alterado. A abrangência é a projeção OAM identificada, não todas as tabelas ou subsistemas do monorepo.
