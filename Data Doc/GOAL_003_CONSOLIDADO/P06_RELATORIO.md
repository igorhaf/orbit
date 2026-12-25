# P06 — Revisão dos grupos de identidade visual

Resultado **parcial**. No corte `19a62d6667ae5e25bf84a3b01db804601b57ad84`, foram revisados individualmente 29 grupos reconstruídos e quatro candidatos. O rastreio em `P06_GRUPOS_RASTREIO.json` registra símbolos, arquivos/linhas de origem e destino históricos, contratos, impacto, ocorrências atuais, avaliação, confiança, testes e lacuna por grupo. `P06_GRUPOS_PRELIMINAR.md` apresenta a tabela e os quatro fluxos de rota, injeção, autorização e dependências. As ocorrências textuais são pistas, não demonstração de binding.

A fonte histórica detalhada está truncada; o hash de referência reproduzido diverge do histórico. O recibo anterior já procurou as versões ausentes nas fontes Git e sessão; sem fonte nova, a busca não foi repetida. A correspondência exata dos grupos históricos permanece indeterminada e R10 não é aprovado. Recuperar snapshot e ferramentas identificados no recibo histórico, reconciliar cada grupo e vincular a cobertura por símbolo. P15, G33 e G35 devem preservar esse limite.

Os oito arquivos do recorte reconstruído coincidem com os hashes registrados; cinco recibos coincidem com o índice arquivado. Os testes fonte e compilado de Workspace, Rumo e Gastro correspondem aos hashes dos recibos. Nove testes por runtime foram registrados anteriormente em builds compilados; não há prova de todos os inputs transitivos do build, logo não são apresentados como teste atual dos 29 grupos. Não foi feita inspeção visual, execução de serviço, DNS real ou alteração de código de produto. P07/R11 permanece validado; §32 e R10 permanecem parciais.

Os artefatos de P06 foram gerados em `Data Doc/GOAL_003_CONSOLIDADO/`; a matriz, progresso, base de conhecimento e cobertura foram complementados sem apagar histórico. O roteiro de conferência é gerado por `dispatch.py finish`. Git: base `19a62d66`, publicação da documentação após finish conforme Principal. Não há release ou promoção operacional.

## Revalidação

No HEAD 3743dbf455a4a3376e6f9ed30c0e8d56b1ba7d4e, recontados 29 grupos e quatro candidatos, com oito arquivos do recorte inalterados por SHA-256. A identidade histórica continua indeterminada e R10 permanece parcial. Nenhum teste de runtime foi repetido nesta retomada. Evidência em P06_REVALIDACAO.json.
