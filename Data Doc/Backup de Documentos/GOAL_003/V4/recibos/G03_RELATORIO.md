# G03 — Engenharia reversa determinística dos ambientes

Status parcial. O inventário incremental identifica quatro runtimes registrados e seus commits/árvores Git, catálogo de plugins, diagnósticos, hashes dos manifests, hashes de entrada, fingerprint, delta e campos desconhecidos. A CLI é `node tools/orbit/cli.mjs reverse-inventory [--previous arquivo.json] [--fixture-orphan]`.

N01 observa os runtimes registrados. Core e Orbit UI aparecem como código-fonte, e ACM tem apenas fonte de integração identificada. CONTROL e estado de implantação/execução de HOMOLOG e PROD permanecem desconhecidos porque não há registro/recibo operacional disponível. Não inferi deployment a partir do HEAD. Os projetos Rumo e Gastro, commits DEV/HOMOLOG/PROD e escopos são completados pelo inventário de topologia G02, reutilizado em sua baseline registrada. A extração e os contratos continuam evidenciados em G02_EVIDENCE.json.

N02 passou. Duas execuções idênticas produziram fingerprint igual. A comparação indicou reutilização de todas as seis entradas. A função de delta distingue added, changed, reused e removed.

N03 passou como fixture. Um registro órfão sintético gera proposta `report-only` em `dry-run`. Não grava arquivos nem exclui história. Três testes unitários cobrem repetição, delta e órfão.

Limites: ausência de acesso OAM autorizado a processos, artifacts e revisions deployed; nenhum banco foi lido. A lista de desconhecidos é explícita no JSON. Dados e registry existentes não foram modificados. Reuso inclui P04/P05/P15 e G02 sem reexecutar as auditorias antigas.

Comandos de conferência ficam em G03_COMO_TESTAR.md após dispatch finish. Evidência detalhada em G03_EVIDENCE.json.
