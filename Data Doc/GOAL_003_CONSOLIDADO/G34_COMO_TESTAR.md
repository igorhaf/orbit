# G34 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Confrontar a regressão e os 30 riscos
- Modo: cli
- Local/comando/rota: python3 -B scripts/regression_matrix.py --check
- Critérios: T05, T15, T27, T28, T35, T36, T37, T40, T44, U11, U14, N04, N06, N09, N12, N14, N16, N17, N19, N21, R04, R05, R07, R09, R11, R13, R16, R17, R19, R22
- Pré-condições:
  - Raiz da revisão publicada de G34 e Python 3.

Passos:
1. python3 -B scripts/regression_matrix.py --check
2. Comparar checks de G34 e inventory.criteria de G33. T37 pertence ao próprio G33.
3. Conferir P06_VERIFICACAO, os cinco consumidores de R11, a cobertura de P16 e os limites do ramo assistido.

**Esperado:** 111 aceites em G33 e correspondência dos 30 itens críticos.
**Observado:** 49 responsáveis, 293 entradas de G33, 111 aceites e 30 critérios críticos conferidos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 2. Validar o lock das instalações DEV
- Modo: cli
- Local/comando/rota: node tools/orbit/check-regression-lock.mjs forge/app "$FORGE_ISOLADO"
- Critérios: T37, T44
- Pré-condições:
  - Node 24.20.0 e npm 11.19.0 nativo. FORGE_ISOLADO deve apontar para a raiz forge/app da cópia DEV descartável instalada pelo lock. Não reinstalar no host ativo.

Passos:
1. node --test --test-concurrency=1 tools/orbit/check-regression-lock.test.mjs
2. node tools/orbit/check-regression-lock.mjs forge/app "$FORGE_ISOLADO"
3. Para workspace/app, products/rumo/app e products/gastro-oceanica/app, usar o mesmo comando substituindo o primeiro caminho pela origem e o segundo pela cópia a verificar.
4. Como diagnóstico local, executar node tools/orbit/check-regression-lock.mjs forge/app forge/app. Uma divergência deve retornar 1.

**Esperado:** Aceitar a instalação correspondente. Recusar link inesperado, versão divergente ou pacote necessário ausente.
**Observado:** Três testes passaram. Cada instalação selecionada teve 732 correspondências, 105 opcionais ausentes e dois vínculos internos. O Forge da árvore de trabalho foi recusado por seis caminhos inesperados e duas ausências.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 3. Conferir o impacto e a revisão do candidato
- Modo: fixture
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/integration-gate.test.mjs
- Critérios: N04, N06, N09, R07, R09, R11, T05, T40, T44
- Pré-condições:
  - DEV isolado, Git temporário, Node 24 e dependências do Forge conferidas. Consulte a reprodução no relatório.

Passos:
1. node --test --test-concurrency=1 tools/orbit/integration-gate.test.mjs
2. Comparar pce, dsr, validation, oke e gate em cada cenário de tests.gate.scenarios.
3. Conferir o caso de outra base com árvore idêntica, o conteúdo do índice alterado e a recusa de importação calculada.
4. node scripts/verify-plugin-compatibility.mjs

**Esperado:** Aceitar a prova atual, recusar troca de revisão e preservar a barreira de promoção.
**Observado:** Cinco testes passaram. Caso seguro aprovado e importação ambígua bloqueada. Ambos com promotionReady falso. Compatibilidade confirmada nos quatro runtimes.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 4. Verificar recuperação, identidade e sigilo
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json
- Critérios: T05, T15, T27, T28, T35, T36, T37, T40, T44, U11, U14, N04, N06, N09, N12, N14, N16, N17, N19, N21, R04, R05, R07, R09, R11, R13, R16, R17, R19, R22
- Pré-condições:
  - Disponibilidade dos recibos locais e das capturas de G33.

Passos:
1. Conferir o vínculo de G33_VALIDACAO.png com T37.current.wcx. Comparar revisão, execução, contexto e resultados.
2. Conferir G09, G12 e G25 para repetição, composição multi-repositório e recusa de alteração após aprovação.
3. Conferir os recibos de P03, P11 e P13 em historicalReceipt. Distinguir autorização, observação e consumo desconhecido.
4. Verificar as decisões e recusas de transferência e seleção de G16, G18, G20 e G26.

**Esperado:** Sem duplicação, avanço após falha parcial, mistura de atores ou autorização por cache.
**Observado:** As provas aplicáveis permanecem válidas. O teste de WCX registrou seis decisões de autoria e três validações. O monitor recuperou 21 eventos. As fontes sem medição permanecem explícitas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 5. Conferir as condições operacionais
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs evolution inventory
- Critérios: T05, T44, N06
- Pré-condições:
  - Checkout local, consulta em leitura.

Passos:
1. node tools/orbit/cli.mjs evolution inventory
2. Conferir grant, policy.R10, blockers e a dependência de gastro-oceanica/alexa-orbit.

**Esperado:** Recusar concessão enquanto faltar autoridade ou compatibilidade.
**Observado:** R10 resolvido. Quatro bloqueios presentes e grant falso em 222 componentes.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 6. Limites externos
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: R05, R19, R22, T05, T28
- Pré-condições:
  - Dispensa vigente do operador.

Passos:
1. Consultar os limites da revisão. Preservar os fluxos de aprovação operacional.

**Esperado:** Registrar o que depende de provedor real e ação pessoal.
**Observado:** O resultado não autoriza promoção. Persistem quatro impedimentos no inventário de DEV. O ramo assistido permanece parcial. A dispensa do operador abrange provedores reais e intervenção pessoal.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json
