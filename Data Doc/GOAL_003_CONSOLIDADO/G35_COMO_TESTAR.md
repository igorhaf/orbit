# G35 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G35_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Reproduzir o encerramento
- Modo: cli
- Local/comando/rota: python3 -B scripts/goal003_handoff.py --check
- Critérios: T38, R24
- Pré-condições:
  - Na raiz do monorepo com histórico completo, Python 3, Node 24 e dependências verificadas. Para demonstrações use DEV isolado e PostgreSQL 16 local.

Passos:
1. Executar o comando na raiz e conferir progress e delta.
2. Rodar python3 -B scripts/test_goal003_handoff.py para testar referências, recusas e integridade.
3. Em cópia descartável, usar --write e repetir --check. Conferir o inventário nos dois relatórios.

**Esperado:** 52 etapas aceitas, 111 critérios, delta vazio e erro para uma entrada inválida.
**Observado:** Índice e dois relatórios reproduzidos byte a byte. 15 visões do monitor, 25 fluxos do registro, cinco pacotes e 111 critérios conferidos sem inferência. GOAL 001 encerrado por P16 no escopo DEV. G35 consolida 52 etapas, 111 aceites e quatro impedimentos operacionais de promoção em 222 componentes.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 2. Conferir regressão e instalação
- Modo: cli
- Local/comando/rota: python3 -B scripts/regression_matrix.py --check
- Critérios: T01, T37
- Pré-condições:
  - Na raiz do monorepo com histórico completo, Python 3, Node 24 e dependências verificadas. Para demonstrações use DEV isolado e PostgreSQL 16 local.

Passos:
1. Conferir os responsáveis e as repetições em G33_RELATORIO.md.
2. Revisar as diferenças do Forge local e o ensaio isolado em G34_RELATORIO.md.

**Esperado:** 111 critérios aceitos no escopo de desenvolvimento. A instalação divergente continua recusada.
**Observado:** G01 preserva o comparativo inicial. G33 verificou a regressão nos quatro produtos. G34 confirmou as dependências em instalações pelo lock e recusou a instalação divergente do Forge local. G33 registrou oito preparos de esquema, quatro builds e testes de API, Git, Core e Chromium. G34 revisou 30 critérios. Os hashes das 293 entradas de G33 e 144 de G34 conferem.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 3. Rever a jornada em DEV
- Modo: ui
- Local/comando/rota: node tools/orbit/agent-library-workspace.mjs
- Critérios: T36
- Pré-condições:
  - Na raiz do monorepo com histórico completo, Python 3, Node 24 e dependências verificadas. Para demonstrações use DEV isolado e PostgreSQL 16 local.

Passos:
1. Abrir a URL /workspace exibida com o código temporário local. Em Quadros → Jornadas → Agentes filtrar por tag e verificar responsável e revisores. Encerrar com Ctrl+C.
2. Executar node tools/orbit/card-workspace.mjs separadamente. Em Quadros → Cards conferir a prévia por campo e a revisão. Comparar com G33_WCX.png e G33_VALIDACAO.png.
3. Conferir os recibos G33 e P16 sem reunir execuções diferentes.

**Esperado:** Seleção e autoria visíveis. Dependência vencida bloqueia o aceite. A prova automática de G33 sustenta o resultado.
**Observado:** G16, G25 e P16 comprovam a cadeia de entrega privada. G33 correlacionou a revisão 2 com seis decisões, uma tentativa e três validações. As execuções de monitor e de entrega têm IDs próprios.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 4. Verificar o encerramento anterior
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
- Critérios: R23
- Pré-condições:
  - Na raiz do monorepo com histórico completo, Python 3, Node 24 e dependências verificadas. Para demonstrações use DEV isolado e PostgreSQL 16 local.

Passos:
1. Conferir goalComplete e liveBindingsVerified. Comparar com P16 e com o relatório GOAL 002.

**Esperado:** Todas as seções aplicáveis validadas. A prova assistida fica separada.
**Observado:** P16 validou 67 seções, 104 subrequisitos e 22 passos determinísticos. As entradas de cobertura coincidem com G33. GOAL 002 e o histórico anterior do GOAL 004 foram preservados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 5. Manter os limites operacionais
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G35_RELATORIO.md
- Critérios: T36, T37
- Pré-condições:
  - Na raiz do monorepo com histórico completo, Python 3, Node 24 e dependências verificadas. Para demonstrações use DEV isolado e PostgreSQL 16 local.

Passos:
1. Consultar os impedimentos antes de qualquer proposta de promoção. Não iniciar conexão de provedor.

**Esperado:** Provas externas dispensadas registradas separadamente.
**Observado:** Dispensa do operador até segunda ordem para provedores reais e provas com intervenção pessoal. Ramo assistido parcial. Sem promoção, publicação de release ou transferência de dados.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json
