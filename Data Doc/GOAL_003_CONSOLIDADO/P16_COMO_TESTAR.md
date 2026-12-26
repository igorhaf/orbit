# P16 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Recontar a matriz sem combinar ciclos
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings
- Critérios: R23
- Pré-condições:
  - Raiz do checkout com os recibos locais e a matriz do GOAL 001.

Passos:
1. Executar a verificação com bindings. Conferir a prova determinística e a prova assistida em campos próprios.
2. Conferir que P14 está validado localmente, P15 está parcial, R11 e R22 aceitos. R10 continua com hash histórico divergente.
3. Comparar 22 passos, 104 subrequisitos e as contagens das 67 seções.

**Esperado:** Ter uma única execução determinística correlacionada e identificar resultados assistidos separadamente.
**Observado:** R23 passou na conciliação de 67 seções, 104 subrequisitos e 22 etapas determinísticas com vínculos atuais. O GOAL 001 tem 62 seções validadas e cinco parciais. R24 conserva §§1, 32, 42, 56 e 57 em aberto e goalComplete=false. A revisão usou o recibo de P15 após conferência de 105 entradas por SHA-256.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 2. Ler as condições de encerramento
- Modo: document
- Local/comando/rota: Data Doc/GOAL_001_COVERAGE_MATRIX.json
- Critérios: R24
- Pré-condições:
  - Estado de P15 e recibos de P06 e P07 atuais.

Passos:
1. Localizar §§1,32,42,52,56,57 e verificar as causas descritas com a propriedade de cada prova.
2. Conferir o estado de R10, a exigência da revisão de P15 e o cálculo goalComplete.
3. Conferir as ações de retomada para separar a recuperação de origem e o registro de execução assistida.

**Esperado:** Declarar o fechamento integral apenas quando cada dependência estiver comprovada.
**Observado:** §56 · R24 parcial. A Definition of Done exige a revisão dos itens essenciais §§1, 32 e 42 e a aceitação de P15, que depende da revisão de P06. §57 · A saída preserva o caráter intermediário. O fechamento exige validar §56 e recalcular a matriz sob os critérios originais.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 3. Provas de homologação dispensadas
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
- Critérios: R23, R24
- Pré-condições:
  - Escopo manual e de provedores dispensado no checkout.

Passos:
1. Consultar os recibos de P03, P14 e P15. Distinguir prova local, integração observada e prova externa.
2. Preservar atualizações reais apenas com confirmação de versão e ambiente pelos respectivos responsáveis.

**Esperado:** Manter o estado histórico e o estado real separados.
**Observado:** A dispensa de acesso ao provedor e comprovação pessoal vale até segunda ordem. A sessão atual da OLX segue desconhecida. A leitura do OAM continua sendo uma prova local distinta. A divergência do Workspace permanece observada.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## Bloqueios / como retomar
- Faltam a identidade histórica de R10 e a aceitação dos requisitos essenciais de §§1, 32 e 42. — escopo Encerramento GOAL 001 e respectiva saída final; não impede Goals independentes do GOAL 003.; retomar quando Comprovar a origem histórica e o delta de análise com o dono P06. Recalcular §§1,32,42,56,57 com os novos vínculos e revalidar a mesma execução.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json · sectionGate e Programa P06.
- P15 ainda aberto em R21 por fontes de conhecimento e cobertura operacional. Catálogo e projeção voltaram a passar. — escopo P15/R21 e aceite formal de R24.; retomar quando Conferir o plano de 27 registros, as referências dos respectivos owners e a fonte local do Workspace. Revalidar P15 e este delta e aplicar a regra do manifesto.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json
