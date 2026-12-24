# P09 — Medir recursos externos e GPU

**Status:** validado para R14 no limite dos recursos observáveis. Baseline `d233f3387c86016190a3546a2a9a115f9b6932af`; GPT-6 Luna (`gpt-6-luna`) / High / Standard, seleção atestada pelo operador.

## Resultado

- OAM já expõe CPU, memória/RSS, I/O de processo e banco, recursos de processos provedores e metadados de transporte externo com origem, unidade e janela.
- Recibos locais de embeddings de 20/12 foram reutilizados: três ambientes habilitados; Gastro desabilitado. O hash atual de `embeddings.ts` coincide com o recibo. Nenhuma chamada foi repetida.
- GPU e CPU/RAM de hardware remoto permanecem indisponíveis pelo contrato atual; ausência não é convertida em zero. A fixture rejeita um campo GPU inventado com valor zero.
- Quatro suites focadas: 37 PASS, 0 FAIL, 15 SKIP (casos PostgreSQL sem `DATABASE_URL`). Operações concorrentes e dados ausentes permanecem sem dupla atribuição.
- A primeira invocação dos specs canônicos pelo runner Forge não resolveu imports locais; a execução foi corrigida para as projeções Forge e passou.
- Sem chamadas externas, driver, restart ou inspeção visual. Sem alteração funcional de produto; uma asserção de contrato foi adicionada ao teste OAM.

## Pendências e limites

Não há fonte autorizada de GPU nem leitura de recursos do host remoto. As 15 provas que exigem PostgreSQL não rodaram nesta chamada; provas isoladas prévias estão referenciadas na evidência, sem se apresentarem como resultado desta execução. Não atualizar a seção 42 para completa, pois ela conserva outras pendências.

## Teste

No diretório `forge/app`, executar o comando literal em `P09_COMO_TESTAR.md`. Esperado: 37 PASS, 0 FAIL, 15 SKIP; sem chamadas ou mutações de produto.

## Arquivos

`forge/app/apps/api/src/architecture-observability.spec.ts`; `Data Doc/GOAL_001_COVERAGE_MATRIX.json`; `Data Doc/PROGRESS.md`; `Data Doc/ORBITA_KNOWLEDGE_BASE.md`; `Data Doc/GOAL_003_MODULAR_V4/P09_RESOURCE_EVIDENCE.json`; relatório e checkpoint P09. Referências: base `d233f3387c86016190a3546a2a9a115f9b6932af`, branch `main`; commit local P09 autorizado, sem push pela restrição da trilha P.
