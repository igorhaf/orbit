# P06 — Grupos de identidade visual

Estado parcial. O recibo GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json registra 29 grupos e quatro candidatos no recorte de oito arquivos de identidade visual. A lista histórica foi truncada e o recibo não contém hashes do snapshot de destino. GOAL_001_DIFF_RELOCATION_EVIDENCE.json registra outro recorte, com 70 grupos e 12 candidatos. Por isso não é possível vincular com segurança as identidades históricas dos 29 grupos às atuais apenas pela contagem.

A análise atual usa baseline d2c63cd9 e HEAD 087d9068, com os oito arquivos byte a byte iguais aos de ded17d51. Uma cópia temporária do analisador P05 ampliou somente o limite de detalhes de 24 para 100. A análise retornou 29 grupos e quatro candidatos, todos enumerados em P06_RECONSTRUCAO.json com símbolos, caminhos observados, efeitos, contratos observados e decisão de revisão necessária. A análise é atual, não prova de que cada grupo corresponde à lista histórica. Os testes históricos constam como agregados e não foram atribuídos indevidamente a símbolos individuais.

Para concluir R10, recuperar o snapshot de destino e a lista completa/recibo original identificado por hash, comparar cada grupo e revisar os vínculos e contratos, com teste aplicável a cada decisão. Sem esses insumos, permanece parcial. P07 depende de P06; trabalhos independentes podem continuar conforme despacho. Nenhuma interface foi alterada ou inspecionada visualmente.

## Retomada em f5f75bf0b03796156254d7eb09f1ae951aa57a2e

A recontagem do arquivo P06_RECONSTRUCAO.json contém 29 grupos. Os SHA256 dos oito arquivos atuais coincidem com os oito hashes da reconstrução anterior. O histórico Git disponível do recibo GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json contém uma única versão no commit ded17d51. Nenhum arquivo adicional foi encontrado na busca por caches cujo conteúdo mencione a baseline. O recibo ainda não identifica o snapshot de destino histórico e sua lista detalhada está truncada. A igualdade de contagens e arquivos atuais não prova a identidade dos 29 grupos históricos nem os contratos ou testes individuais. R10 continua bloqueado. Conferência por leitura de JSON e hashes, sem inspeção de interface. Ver P06_RETOMADA_EVIDENCE.json.

## P06 — Recibo complementar de identidade visual

O recibo GOAL_001_SETTINGS_BRANDING_LAYERS_EVIDENCE.json, de 12:20 UTC, registra hashes dos dois arquivos Core. Eles coincidem com os oito arquivos atuais nos quatro runtimes. O recibo da análise dos grupos foi capturado às 12:32 UTC e não registra hashes dos oito arquivos nem prova sua identidade naquele instante. A reconstrução conserva 29 grupos e quatro candidatos. Os testes históricos são agregados, sem atribuição individual. A correspondência histórica continua sem comprovação. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_FONTES_COMPLEMENTARES.json. Git baseline d96779e5.

## P06 — Teste focal no Forge

Nove testes do build compilado de workspace-branding no Forge passaram em 580 ms, com zero falhas. Cobrem validação, contraste, escopo, domínio e proxy. A execução não estabelece identidade dos 29 grupos históricos nem cobertura dos demais runtimes. Busca local pelo símbolo identificou somente a reconstrução e não foram encontrados commits inacessíveis no Git. R10 segue parcial. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_TESTE_BRANDING.json. Baseline Git 1470f79935498e04577b4a975bba0c55d938f377.

## P06 — Testes focados nos runtimes

Workspace, Rumo e Gastro passaram nove testes de branding cada em builds compilados, em 609, 578 e 555 ms TAP. A prova complementa os nove testes anteriores do Forge. Não identifica o snapshot histórico nem atribui resultados aos 29 grupos. O recibo de relocação com oito entradas refere-se a outro recorte. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_TESTES_RUNTIME.json. Baseline Git 62cf9476b4bee30e6b984d68fd4d7f0718bc62c3. R10 segue parcial.

## P06 — Busca da saída histórica

Busca por nome do analisador, recibo e símbolo na sessão Codex local de 20/12/2026 não encontrou correspondências. A busca não abrange outras bibliotecas não conectadas. A análise histórica permanece truncada e o vínculo dos 29 grupos não está demonstrado. Evidência: Data Doc/GOAL_003_MODULAR_V4/P06_BUSCA_SESSAO.json. Baseline a5d19211.

## P06 — Comparação do hash histórico

A reprodução da análise atual sobre a baseline histórica retornou 29 grupos e quatro candidatos. O referenceHash atual 5e5e81f5cf24137cf1a3350f53b0b9f2d55ef6b2621a6f26413b35f6012bf376 difere do histórico 249af1f24ad9136e29bfe63a998937b369888cf0892ae633fc04c86d9f05e90b. O hash inclui entradas e analisador, portanto não identifica sozinho qual componente mudou. Foram examinados 9.140 blobs Git locais entre 5 KB e 500 KB; as versões de diff-analysis, diff-module-targets e architecture-observation registradas no recibo não foram encontradas. A evidência e o limite da busca estão em Data Doc/GOAL_003_MODULAR_V4/P06_HASH_HISTORICO.json. Git baseline 4cf99431853b30cc2994d931816a2c9daa8095db. R10 permanece parcial.
