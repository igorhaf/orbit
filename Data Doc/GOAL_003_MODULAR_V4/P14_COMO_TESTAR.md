# P14 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P14_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Consultar observabilidade Rumo e OLX
- Modo: cli
- Local/comando/rota: Raiz; `node tools/orbit/cli.mjs observability verify --actor-bootstrap --hours 24`
- Critérios: R20
- Pré-condições:
  - Bootstrap OAM autorizado.
  - Consulta sem alteração de sessão ou operação OLX.

Passos:
1. Executar o comando de observabilidade de 24 horas.
2. Conferir sourceStatus/metricSourceStatus de Rumo e contagens de evento/componentes.
3. Se não houver amostras OLX, registrar estado operacional como não observado.

**Esperado:** Fonte Rumo disponível e evento OLX atual com estado de sessão, resultado, timestamp e origem quando emitido.
**Observado:** Fonte disponível em 107 ms; zero eventos e zero observações de componente em 24 h. Estado de sessão atual não provado.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P14_EVIDENCE.json

## 2. Executar fixtures de sessão e telemetria Rumo
- Modo: fixture
- Local/comando/rota: products/rumo/app; browser-session.spec.ts e rumo-marketplace-observability.spec.ts
- Critérios: R20
- Pré-condições:
  - Dependências locais Rumo instaladas.
  - Fixtures usam respostas sintéticas, sem sessão OLX real.

Passos:
1. Executar `cd products/rumo/app && TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/rumo-olx/browser-session.spec.ts apps/api/src/rumo-marketplace-observability.spec.ts`.
2. Conferir classificação de respostas 401, redirects reconhecidos, respostas desconhecidas e falha de rede.
3. Conferir que recibos omitem cookie, URL de login, identidade e corpos.

**Esperado:** Fixtures distinguem validade/expiração/desconhecido e observações ficam sanitizadas; nenhuma chamada ao provedor.
**Observado:** 5 aprovados, 0 falhas, 1 ignorado; Playwright e respostas sintéticas locais.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P14_EVIDENCE.json

## 3. Conferir baseline histórica e limite operacional
- Modo: document
- Local/comando/rota: Data Doc/GOAL_001_OLX_SESSION_OBSERVATIONS_EVIDENCE.json e P14_EVIDENCE.json
- Critérios: R20
- Pré-condições:
  - Acesso aos arquivos de evidência e fontes atuais.

Passos:
1. Comparar hashes dos arquivos de sessão atuais com os hashes históricos registrados.
2. Conferir que o inventário histórico indicava zero sessão configurada e identificar a data original.
3. Separar essa fotografia histórica da janela OAM atual.

**Esperado:** Hash identificado por fonte; evidência histórica não apresentada como estado atual.
**Observado:** Hashes de browser-session.ts e browser-resource-observation.ts coincidem; inventário antigo registrava zero sessões, mas não prova estado atual.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P14_EVIDENCE.json

## Bloqueios / como retomar
- A janela OAM não contém evento de integração OLX e a leitura bootstrap disponível não expõe o estado da sessão do ator. O inventário de sessão encontrado é histórico. — escopo R20, validade atual da sessão OLX, alerta de expiração e correlação operacional de origem.; retomar quando Obter evento atual `olx_session_check` no OAM ou leitura read-only autorizada do estado de sessão Rumo. Quando houver autenticação humana, concluir o acesso no fluxo normal e retomar com consulta read-only autorizada.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P14_EVIDENCE.json
