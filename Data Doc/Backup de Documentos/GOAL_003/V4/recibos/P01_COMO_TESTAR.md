# P01 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/P01_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Estado OKE do registro conciliado
- Modo: cli
- Local/comando/rota: raiz do repositório; tools/orbit/cli.mjs knowledge review-plan e knowledge records
- Critérios: R01
- Pré-condições:
  - Node.js disponível e baseline local em /home/meada/projetos/orbit.
  - A consulta é local/read-only; não aciona serviços externos.

Passos:
1. Rodar node tools/orbit/cli.mjs knowledge review-plan --all --limit 100.
2. Conferir que shared/integrated-run-result não aparece nos groups stale e que os contadores current/stale/unavailable são separados.
3. Consultar knowledge records --runtime shared e selecionar a revisão 38 de integrated-run-result.
4. Comparar hashes observados de integrated-evidence.mjs e integrated-evidence.test.mjs com as fontes atuais.

**Esperado:** Revisão 38 aponta para fontes atuais; grupo stale não relacionado permanece explicitamente identificado; nenhuma fonte indisponível é tratada como atual.
**Observado:** 28 registros atuais, 1 stale em README/shared/knowledge-reconciliation, 0 indisponíveis. Revisão 38 encadeia a 37; ambos os arquivos integrados têm status current e hashes iguais.
**Estado:** pass
**Evidência:** Saída pós-reconciliação do review-plan e knowledge records; revisão KR 38 no Data Doc.

## 2. Teste determinístico integrado e entrega KR
- Modo: cli
- Local/comando/rota: raiz do repositório: tools/orbit/architecture/integrated-evidence.test.mjs
- Critérios: R02
- Pré-condições:
  - Node.js disponível.
  - Arquivos locais de evidência usados pelo teste estão presentes; nenhuma sessão ou serviço externo é iniciado.

Passos:
1. Rodar node --test tools/orbit/architecture/integrated-evidence.test.mjs.
2. Conferir 25 testes aprovados e 0 falhas.
3. Rodar node tools/orbit/cli.mjs delivery report --milestone g003-v4-p01-integrated-run-result-refresh e conferir completed/verification passed.
4. Conferir que o registro KR 38 foi gravado com previousDigest da revisão 37.

**Esperado:** Validações determinísticas passam e a revisão KR focal permanece vinculada a um manifesto revisado e às fontes atuais.
**Observado:** 25/25 testes aprovados; entrega focal completed/verification passed; reconciliação gravou revisão 38, mantendo as 16 afirmações históricas.
**Estado:** pass
**Evidência:** P01_KR_CHECK_EVIDENCE.json, P01_KR_DELIVERY.json e arquivo da revisão KR 38.
