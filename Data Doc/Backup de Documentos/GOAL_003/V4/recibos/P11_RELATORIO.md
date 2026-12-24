# P11 — Validar falhas e recuperação

R17 validado em fixture sobre main `08e130ccc1224fdde51d31e836236c3f2813f859`. P10 validado. Configuração do ticket GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, atestada pela retomada.

O recibo histórico de retenção cobre o corte de idade. O teste anterior de replay usava banco simulado. A nova prova executa o coletor Forge, o diário SQLite e as consultas OAM com PostgreSQL privado. Os hashes de coletor e diário coincidem entre os quatro hosts. A execução local cobre a projeção Forge.

1 PASS, 0 falhas. 2.048 entradas, fila de 1.024, 768 persistidas, 256 sem confirmação e 1.024 descartadas. Cinco relatórios únicos, três inválidos. Sem checkpoint durável, total desconhecido.

A fila encheu com 1.024 eventos. Duas descargas de 128 ficaram sem confirmação. A retomada preservou os IDs dos relatórios após perda de resposta do banco e erro no reconhecimento local. O teste também recusou a abertura do arquivo e confirmou a via direta ao banco. A prova de privacidade verifica marcador sintético e lista de campos. O produto já oferece o comportamento exercitado. A mudança acrescenta cobertura de regressão.

Para operação, use as contagens por motivo. Trate gravações sem confirmação como incertas. Se o processo terminar antes de persistir no diário ou banco, registre o intervalo como desconhecido. O operador precisa de uma fonte independente para quantificá-lo. O diário recupera contagens agregadas. O cenário usa injeção local, sem queda de serviço real. Os limites verificados se referem à fila e ao lote.

## Como conferir

Na raiz com Node 22.22.1, dependências Forge e PostgreSQL nativo disponível para usuário comum, executar `nice -n 15 timeout 75s node --max-old-space-size=192 --test --test-concurrency=1 tools/orbit/p11-loss-recovery.postgres.test.mjs`. Conferir o TAP e os contadores em P11_EVIDENCE.json. Prova por CLI. O §42 segue com pendências externas e o GOAL 001 continua aberto.

## Arquivos da etapa

- `tools/orbit/p11-loss-recovery.postgres.test.mjs`
- `Data Doc/GOAL_003_MODULAR_V4/P11_EVIDENCE.json`
- `Data Doc/GOAL_003_MODULAR_V4/P11_RELATORIO.md`
- `Data Doc/GOAL_003_MODULAR_V4/P11_CHECKPOINT.json`
- `Data Doc/GOAL_003_MODULAR_V4/P11_COMO_TESTAR.md`
- `Data Doc/GOAL_003_MODULAR_V4/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_001_COVERAGE_MATRIX.json`
- `Data Doc/PROGRESS.md`
- `Data Doc/ORBITA_KNOWLEDGE_BASE.md`
- `Data Doc/COVERAGE_REPORT.md`

## Despacho após finish

O despacho retornou bloqueado_sem_elegivel. O campo next do checkpoint indica a ordem nominal. P12 já tem checkpoint parcial e requer retomada autorizada com amostra OAM de leitura e fixture isolada conforme o bloqueio documentado.
