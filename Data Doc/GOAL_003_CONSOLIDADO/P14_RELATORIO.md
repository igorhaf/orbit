# P14 — Verificar Rumo e OLX

Resultado **parcial** em `main/6696f03871075448bb4708b4ace0fbb5f9af9c41`. A leitura OAM read-only de 24 horas respondeu com fontes nativas disponíveis, mas não trouxe observações de componente OLX. Isso não revela se uma sessão está válida ou expirada. O comando `preflight --runtime rumo --state --live-health` retornou `BLOCK`, runtime `divergent` e `sourceStatus=NOT_VERIFIED`; o próprio comando declara que não certifica saúde do provedor externo.

O teste focado atual de sessão e observabilidade passou 5, falhou 0 e ignorou 1 em 6,339 s. Os testes usam respostas sintéticas e não solicitam OLX; cobrem classificação explícita de expiração, ambiguidades, alerta na transição, falha de rede e redação de observações. Essa prova não representa estado de sessão real.

R20 permanece bloqueado pela ausência de evento OAM atual `olx_session_check` ou de uma leitura autorizada do estado da sessão Rumo. O inventário histórico de sessão não é evidência atual. Não houve login, publicação, mensagem, consulta à OLX, exportação de cookies, CAPTCHA ou 2FA. A condição de retomada é obter uma das fontes atuais autorizadas descritas acima.

P14_CHECKPOINT e P14_EVIDENCE arquivados conferem com o índice SHA256; foram reaproveitados, sem repetir buscas históricas. Arquivos desta etapa: este relatório, `P14_EVIDENCE.json`, `P14_CHECKPOINT.json`, `Data Doc/PROGRESS.md`, `Data Doc/COVERAGE_REPORT.md`, `Data Doc/ORBITA_KNOWLEDGE_BASE.md` e `Data Doc/GOAL_001_COVERAGE_MATRIX.json`.

## Revalidação em bbc1d6fee5f7ec07c8bc91e8bd309268be335078

A consulta read-only OAM respondeu com amostra de 100 eventos e zero observações de componente OLX. O preflight Rumo retornou BLOCK, runtimeHealth divergent e sourceStatus NOT_VERIFIED. A fixture atual passou 5 testes e ignorou 1 teste condicionado a provider. Não se autenticou nem consultou OLX. O estado atual da sessão segue desconhecido; P14 permanece parcial.
