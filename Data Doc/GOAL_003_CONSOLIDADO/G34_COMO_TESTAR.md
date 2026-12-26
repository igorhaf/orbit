# G34 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Reconciliar os 30 itens com os responsáveis
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json
- Critérios: T05, T15, T27, T28, T35, T36, T37, T40, T44, U11, U14, N04, N06, N09, N12, N14, N16, N17, N19, N21, R04, R05, R07, R09, R11, R13, R16, R17, R19, R22
- Pré-condições:
  - Checkout local do candidato. Não acionar instância ou provedor.

Passos:
1. Recalcular scripts/regression_matrix.py pela raiz com python3 -B. Comparar com inventory de G33 e conferir 108 aceites e os três itens pendentes. Separar referências históricas de entradas do corte.
2. Conferir inputs, priorChanges, delta e os hashes de G33.
3. Localizar o dono em checks e abrir o cenário do ID no recibo indicado. Em R05, conferir somente o resumo autorizado do run P03.
4. Conferir o status parcial de P06, P15, P16 e G33. P14 possui aceite local e saldo de sessão real desconhecido.

**Esperado:** Cada item tem prova por dono, entrada e limite de uso.
**Observado:** Os 30 critérios de G34 foram conciliados com a rodada G33 atual. Todas as 91 entradas estáveis do corte anterior tiveram hashes conferidos. Os seis insumos divergentes são recibos e relatórios posteriores. O aceite local de R20 elevou a matriz integrada para 108/111. Restam R10, R21 e R24 na dependência forte de fechamento. G34 conserva o estado parcial por revisão.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 2. Validar o filtro dos arquivos gerados e a barreira entre produtos
- Modo: fixture
- Local/comando/rota: node --test --test-concurrency=1 --test-name-pattern='^N04 |^N06 |^N09 |^the actual staged blobs|^the integration decision|^a stale review|^clean checkout ignores only Next' tools/orbit/architecture-value.test.mjs tools/orbit/integration-gate.test.mjs tools/orbit/catalog.test.mjs
- Critérios: R11, N04, N06, N09, T44
- Pré-condições:
  - Ambiente DEV com as dependências do Forge pelo lock de G33, uma CPU, clone descartável do delta e Git sem alterações não versionadas nas fontes de produto.

Passos:
1. Na raiz, executar o comando em série.
2. Confirmar que um import ausente no aplicativo continua bloqueando a validação mesmo quando aponta para a pasta .next.
3. Contrastar ciclo real, modificação de contrato, componente específico no Core, edição externa e revisão vencida.
4. Repetir o comando impact registrado em impact.command e reconciliar as fontes relacionadas ao Gate.

**Esperado:** O Gate recusa entradas sem autorização e exige uma nova revisão quando a decisão diverge.
**Observado:** 10/10, incluindo ajuste da fronteira de projeção e controle negativo. Inventário do candidato incluiu dez checks. As dez referências vencidas seguem no P15.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 3. Verificar ensaios de falha e entrega sem duplicar
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json
- Critérios: T05, T15, T27, T28, T35, T36, T37, T40, T44, U11, U14, N04, N06, N09, N12, N14, N16, N17, N19, N21, R04, R05, R07, R09, R11, R13, R16, R17, R19, R22
- Pré-condições:
  - Recibos locais da regressão e das repetições vinculadas a G33.

Passos:
1. Para Gates, conferir history e os checkpoints G12, G16 e G25. Comparar os dois repos afetados, o terceiro preservado, a aprovação e o manifesto.
2. Conferir G09 para a interrupção no meio da gravação, o retorno e a revalidação de permissões.
3. Revisar no resultado G33 os oito passos de inicialização, os deltas do Bridge, da integração Git, de topologia e de Core e os quatro builds.
4. Em DEV isolado por runtime, a CLI de G33 permite repetir apenas as provas cujo hash mudou.

**Esperado:** O histórico conserva falhas e permite revalidação do corte sem duplicar resultado.
**Observado:** As quatro repetições Git passaram em 20 casos. O teste de ambiente herdado passou em dez. Os contratos de API e Core passaram. As provas locais e as versões de origem estão separadas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 4. Limite do aceite
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
- Critérios: T05, T15, T27, T28, T35, T36, T37, T40, T44, U11, U14, N04, N06, N09, N12, N14, N16, N17, N19, N21, R04, R05, R07, R09, R11, R13, R16, R17, R19, R22
- Pré-condições:
  - Dispensas do operador ativas e navegador vedado no host.

Passos:
1. Consultar dependências e limites e conferir os roteiros visuais dos respectivos proprietários em ambiente autorizado.
2. Correlacionar o hash de homologação antes de qualquer decisão operacional.

**Esperado:** Homologação de provedor, navegador e promoção formal exigem seus próprios controles.
**Observado:** O operador dispensou provas com provedor e intervenção pessoal até segunda ordem. O host local veda navegador. Cobertura focal em HTTP, API e fixtures, sem intervenção em instâncias.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## Bloqueios / como retomar
- G33 parcial em R10, R21 e R24. A conclusão formal de G34 depende da validação integral de G33. — escopo Validação formal de G34 após as 30 verificações locais.; retomar quando Rever a nova prova de G33 após conciliar R10, R21 e R24 pelos critérios aplicáveis e conferir o contrato de G34 vigente.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json
