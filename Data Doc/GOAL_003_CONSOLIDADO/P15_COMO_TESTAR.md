# P15 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Verificar catálogo e coerência de projeção
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs catalog --functional --verify
- Critérios: R21
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Executar node tools/orbit/cli.mjs shared check. Conferir os pacotes e projetores.
2. Rodar o catálogo em verificação. Conferir 24, 23, 8 e 15 regras por runtime e zero divergências.
3. Executar node tools/orbit/architecture/generate-diagrams.mjs --check-projection. Conferir os oito fluxos attached_ entre os 25 grafos e repetir os ensaios de dados se a origem mudar.

**Esperado:** Igualdade de fonte e manifesto em quatro produtos. As regras permanecem ligadas às declarações verificadas.
**Observado:** A geração autenticada e a revisão de 43 referências sanaram a divergência. 70 regras vigentes e 25 fluxos na projeção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 2. Verificar KR e telemetria read-only
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs knowledge review-plan --all --limit 100
- Critérios: R21
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Conferir as entradas do plano de revisão por responsável no recibo. Comparar o hash do recibo P08 com o caminho de arquivo.
2. Executar node tools/orbit/cli.mjs observability verify --hours 1 --actor-bootstrap e confirmar a origem dos eventos e a cobertura observada.
3. Ler o preflight sem publicar e observar se há divergências. Registrar zero recepção como amostra insuficiente.

**Esperado:** Registros funcionais e técnicos atuais, OAM com telemetria correlacionada por origem.
**Observado:** 27 registros stale, 53 grupos de fonte, um realocado com hash preservado. Fonte Workspace indisponível no OAM. Zero de nove conexões observadas.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 3. Conferir evidência integrada e separação dos ramos
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
- Critérios: R22
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Conferir os agregados e as seções 1, 32, 42, 52, 56, 57.
2. Conferir proof.liveBindingsVerified e o run de revisão e do fluxo determinístico. Preservar o run assistido independente.
3. Abrir a sobreposição consolidada da matriz e consultar as remissões R05/R10/R11 e a regra R20 de DEV.

**Esperado:** Os 22 passos devem ter vínculo real e formar uma única execução sem usar trechos assistidos para fechar a prova determinística.
**Observado:** Cobertura atual de 62/67 seções e 104 subrequisitos. Os 22 passos determinísticos passaram no mesmo ciclo comprovado pelas chaves originais, com 7 vínculos e 24 eventos no Workspace. O ramo assistido segue parcial. A matriz mantém parciais §§1, 32, 42, 56 e 57. A seção 52 está validada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 4. Conferir mapa, dashboard e arquitetura
- Modo: fixture
- Local/comando/rota: bash -c 'cd workspace/app && node --import tsx --test --test-concurrency=1 apps/web/plugins/environment-management/architecture-graph.spec.ts apps/web/plugins/environment-management/architecture-observability-metrics.spec.ts'
- Critérios: R21
- Pré-condições:
  - Raiz do monorepo, dependências locais no lock vigente, sem navegador. Escopo de leitura e testes DEV. Não alterar sessão do usuário ou iniciar serviço.

Passos:
1. Executar o grupo gráfico e as métricas pelo tsx do Workspace e a verificação de registros na raiz.
2. Conferir o mapa com faixas cíclicas, as métricas de componente, o recibo de catálogo vencido, e a invalidação de vínculo duplicado.

**Esperado:** Os nós e as operações respeitam a origem, o escopo e as medições existentes.
**Observado:** A projeção de oito diagramas está sincronizada dentro de 25 fluxos e 148 componentes. Passaram 15 testes de grafo e métricas do Workspace e 32 de catálogo, evidência e topologia. A suíte HTTP anterior de Atlas e Portal foi aproveitada após conferência de revisão. Prova de navegador dispensada por decisão do operador e vedada no host.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## 5. Dispensa e limite do escopo
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md
- Critérios: R21, R22
- Pré-condições:
  - Decisão de dispensa de intervenção pessoal e provedor vigente.

Passos:
1. Consultar recibos locais e rotas do GOAL integrado. Nenhum uso de conta com envio externo.
2. Preservar os ensaios visuais que exigem navegador para host autorizado e separar o que foi observado da operação em produção.

**Esperado:** Rastreabilidade dos resultados e limitações.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. Provas visuais fora do host. Inspeção por HTTP, dados e automações locais.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json

## Bloqueios / como retomar
- Os 27 registros com delta cobrem 53 grupos únicos. O inventário local classificou 52 fontes com hash diferente e uma realocada para o arquivo do V4. A cópia de P08 confere byte a byte. O registro vigente consulta o caminho antigo. Cada nova revisão exige entrega, fontes, verificação e revisão funcional por proprietário. A projeção atualizada alterou uma entrada que agora também exige revisão. — escopo R21 · referências do conhecimento versionado nos quatro produtos e no escopo compartilhado.; retomar quando Comparar as afirmações por proprietário no inventário. Registrar entregas, evidências de origem e revisões funcionais vigentes. Publicar revisões próprias pelo comando knowledge reconcile para os escopos legítimos e repetir o plano de revisão.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json · knowledge.owners e knowledge.plan
- OAM em leitura de uma hora com três eventos amostrados, três métricos, zero conexões observadas em nove instrumentadas e Workspace nativo indisponível. O preflight de leitura do Workspace registrou BLOCK, divergent e NOT_VERIFIED. Saída de escopo local é a obtenção de recibo na origem operacional saudável. Sem iniciar serviços ou gerar tráfego de produto. — escopo R21 · cobertura operacional de OAM.; retomar quando Reavaliar quando a fonte nativa do Workspace responder e houver dados correlacionáveis na janela aplicável ou quando mudar o escopo dessa leitura local. A dispensa de provedor segue ativa.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json · observability e runtime
