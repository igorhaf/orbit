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
1. Executar o verificador com o parâmetro de vínculos ao vivo e comparar a saída JSON com coverage e os dois hashes de execução em P16_EVIDENCE.json.
2. Confrontar as identidades das três execuções e as associações entre os 22 passos, sete vínculos e 24 eventos.
3. Verificar os 67 IDs, 104 subrequisitos, 22 passos e as seções 52 a 57. Manter o resultado assistido na sua própria execução.

**Esperado:** Ter uma única execução determinística correlacionada e identificar resultados assistidos separadamente.
**Observado:** R23 passou. A matriz tem 62 de 67 seções aceitas, 104 de 104 subrequisitos validados e 22 passos determinísticos correlacionados na mesma execução. A avaliação assistida continua parcial. A revisão dos 13 critérios da Definition of Done confirmou oito aceitos e cinco parciais.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 2. Conferir a atualização de conhecimento dos cinco escopos
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs knowledge review-plan --all --limit 100
- Critérios: R23
- Pré-condições:
  - Na raiz com a revisão de P15 aplicada, usar o Node do checkout. Consulta de fontes locais, sem escrita de registros.

Passos:
1. Conferir o resumo e a contagem por escopo em r21Delta. Comparar as 27 referências com a cadeia anterior de cada chave.
2. Conferir a identidade do recibo realocado de P08 pelo SHA-256 em r21Delta.bindings e o campo de divergências aferido por P15 na proposta DSR.
3. Usar a janela de OAM de P15 para verificar que o aceite do conhecimento tem condição de encerramento independente da saúde do ambiente.

**Esperado:** Todos os registros atuais para o corte e continuidade da cadeia por produto. R21 depende da evidência operacional específica.
**Observado:** O OKE tem 32 chaves atuais e 0 vencidas. 27 entregas e 53 grupos de revisão resolvidos. A leitura DSR em modo de proposta registrou zero divergências nas 27 chaves. Os quatro catálogos mantêm 70 regras vigentes. 27 revisões por responsável. 671 fontes distintas e 2.120 referências conferidas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json · r21Delta

## 3. Ler as condições de encerramento
- Modo: document
- Local/comando/rota: Data Doc/GOAL_001_COVERAGE_MATRIX.json
- Critérios: R24
- Pré-condições:
  - Estado de P15 e recibos de P06 e P07 atuais.

Passos:
1. Conferir as 13 linhas de §56 em acceptanceReview e os cinco campos remaining parciais na matriz.
2. Comparar os hashes de P15 e a lista de entradas de P16. Conferir P06/R10 e as decisões separadas de P07/R11, P14/R20 e P15/R22.
3. Confrontar as janelas do OAM com a diferença do esquema local e o escopo do teste isolado. Rever a atribuição e a retenção em §42.
4. Confirmar a dispensa vigente e a conclusão condicionada de §§56 e 57. Verificar goalComplete no JSON do comando principal.

**Esperado:** Declarar o fechamento integral apenas quando cada dependência estiver comprovada.
**Observado:** R24 continua bloqueado. Faltam evidências de origem e efeitos dinâmicos em §32 e atribuição, retenção e correlação operacional em §42. O resultado mantém §§1, 56 e 57 em aberto. P06/R10 exige dados históricos suficientes para confirmar a identidade dos agrupamentos. P15/R21 depende do retorno do Workspace nativo, da amostra de conexões e da conciliação operacional. Rever P16/R24 após o novo corte das fontes responsáveis.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 4. Provas de homologação dispensadas
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
- Critérios: R23, R24
- Pré-condições:
  - Escopo manual e de provedores dispensado no checkout.

Passos:
1. Consultar os recibos de P03, P14 e P15. Distinguir prova local, integração observada e prova externa.
2. Preservar atualizações reais apenas com confirmação de versão e ambiente pelos respectivos responsáveis.

**Esperado:** Manter o estado histórico e o estado real separados.
**Observado:** O recibo PostgreSQL comprova a dependência de esquema em DEV. A causa exata do erro interno no ambiente em uso segue sem recibo direto. A leitura externa ou pessoal e o uso de provedores reais seguem dispensados por decisão do operador. Essa dispensa preserva as provas locais, a ausência de medição e o limite de promoção. P14 passou em R20 no laboratório DEV. O adaptador do produto respondeu na verificação atual. Uso externo continua dispensado.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## Bloqueios / como retomar
- §32 · P07/R11 e as seis entradas confrontadas com os consumidores e o Gate de G34 cobrem o contrato vigente. Mantidos os testes ambíguos e a revisão de impacto. A identidade da captura P06/R10 exige o conjunto histórico integral ou uma fonte comprovadamente equivalente. Revisão de 29 grupos e quatro candidatos com oito destinos reconstruídos não recupera a origem. Manter avaliação de efeitos complexos e resolução dinâmica conforme o risco demonstrado. — escopo P06/R10, §§32, 1, 56 e 57. Independe da disponibilidade do OAM.; retomar quando No recorte P06, obter a captura original ou fonte equivalente com origem comprovada e reconciliar vínculos, efeitos, testes e destinos por símbolo. Confirmar R10 e revisar a matriz.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json · sectionGate e archivalProof
- O Workspace respondeu HTTP 200 na web e na API. A origem nativa do OAM permaneceu indisponível. Em 1 h e 24 h foram amostrados 0 e 20 eventos respectivamente, com 0 de 9 conexões instrumentadas observadas nas duas janelas. O inventário local mostrou 185 de 190 migrações aplicadas. Faltam 343 a 347. 300 testes de contrato e uma prova PostgreSQL 16 em laboratório passaram no corte de P15. O adaptador real falhou por ausência da tabela de identidades até o esquema 346. Após a migração 347, recuperou o cartão e a execução anteriores e respeitou o escopo vazio. — escopo P15/R21 e homologação de §42. Impacta R24 e §§1, 56 e 57.; retomar quando Conferir o histórico de migrações no ambiente autorizado. Após a regularização por operação própria do ambiente, consultar a saúde local e repetir a leitura assinada de OAM com cobertura por origem e conexão na janela aplicável. Correlacionar eventos reais autorizados, atribuição e retenção. Recalcular §§42, 1, 56 e 57 em P16.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json · observability e runtime
