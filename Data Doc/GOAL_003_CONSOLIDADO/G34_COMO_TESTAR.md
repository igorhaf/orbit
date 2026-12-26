# G34 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Reconciliar os 30 itens com os responsáveis
- Modo: cli
- Local/comando/rota: python3 -B scripts/regression_matrix.py --check
- Critérios: T05, T15, T27, T28, T35, T36, T37, T40, T44, U11, U14, N04, N06, N09, N12, N14, N16, N17, N19, N21, R04, R05, R07, R09, R11, R13, R16, R17, R19, R22
- Pré-condições:
  - Checkout local do candidato. Não acionar instância ou provedor.

Passos:
1. Na raiz do commit de publicação de G34, executar o comando e conferir 108 aceites em 111 critérios. Comparar os 30 IDs de checks com G33 e as listas de passedByOwner com inventory.criteria. T37 é de G33.
2. Conferir inputs, priorChanges, delta e os hashes de G33.
3. Localizar o dono em checks e abrir o cenário do ID no recibo indicado. Em R05, conferir somente o resumo autorizado do run P03.
4. Conferir o status parcial de P06, P15, P16 e G33. P14 possui aceite local e saldo de sessão real desconhecido.

**Esperado:** Cada item tem prova por dono, entrada e limite de uso.
**Observado:** 30 critérios conciliados com os responsáveis de G33. Dos 101 arquivos anteriores, 93 preservaram os hashes e oito mudaram. G33 segue parcial em R10, R21 e R24.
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
4. Na base b18e1ca5, repetir impact.command e comparar os dez checks e o digest com reviewUpdate.impact. Conferir os quatro hashes em dependencySources.

**Esperado:** O Gate recusa entradas sem autorização e exige uma nova revisão quando a decisão diverge.
**Observado:** O lote anterior passou nos dez casos. Os cinco testes do Gate passaram nesta revisão. As dez referências estão atuais. Conferimos quatro fontes de três registros com dependência indireta.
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
**Observado:** Recibos anteriores de Git, API e Core preservados. Conferidos Node 24.20.0, npm 11.19.0, PostgreSQL 16.2 e os locks dos quatro produtos. A fixture privada de G33 manteve o escopo do Card após a migração 347.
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

## 5. Recusar prova de outra revisão
- Modo: cli
- Local/comando/rota: env PATH="$HOME/.nvm/versions/node/v24.20.0/bin:$PATH" ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 17 node --max-old-space-size=384 --test --test-concurrency=1 --test-reporter=spec tools/orbit/integration-gate.test.mjs
- Critérios: R11, N04, N06, N09, T05, T40
- Pré-condições:
  - Linux DEV, CPU 0 disponível e Node 24.20.0 via NVM. Trocar o diretório dos binários PostgreSQL 16 se necessário.

Passos:
1. Executar o comando na raiz do repositório com as dependências locais.
2. Conferir o total de casos e zero falhas ou saltos com reviewUpdate.tests.

**Esperado:** Cinco consumidores compartilham o digest em cada cenário. A revisão anterior e o conteúdo divergente são recusados.
**Observado:** O Gate recusou a prova de outra base com a mesma árvore, a alteração do conteúdo preparado e a importação ambígua. Cinco testes passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## 6. Conferir acesso ao console com dados sintéticos
- Modo: cli
- Local/comando/rota: env PATH="$HOME/.nvm/versions/node/v24.20.0/bin:$PATH" ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 17 node --test --test-concurrency=1 --test-name-pattern='^T34 ·' tools/orbit/architecture-console.test.mjs
- Critérios: T35, U11, U14
- Pré-condições:
  - Linux DEV, CPU 0 disponível e Node 24.20.0 via NVM. Trocar o diretório dos binários PostgreSQL 16 se necessário.

Passos:
1. Executar o comando na raiz do repositório com as dependências locais.
2. Conferir o total de casos e zero falhas ou saltos com reviewUpdate.tests.

**Esperado:** A leitura autorizada omite anotações privadas e rejeita operações fora do escopo.
**Observado:** Um teste passou, incluindo expiração, rejeição de eventos adulterados e recusa da exportação.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json

## Bloqueios / como retomar
- G33 parcial em R10, R21 e R24. A conclusão formal de G34 depende da validação integral de G33. — escopo Validação formal de G34 após as 30 verificações locais.; retomar quando Rever a nova prova de G33 após conciliar R10, R21 e R24 pelos critérios aplicáveis e conferir o contrato de G34 vigente.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json
