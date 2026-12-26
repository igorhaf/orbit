# G21 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G21_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Atribuição e confiança no console DEV
- Modo: cli
- Local/comando/rota: taskset -c 0 nice -n 12 node tools/orbit/epr-console.mjs
- Critérios: T29
- Pré-condições:
  - Node 22 e dependências locais disponíveis na raiz do monorepo.

Passos:
1. Executar o comando com layer. Substituir o último argumento por card, agent, project ou execution para ver os recortes.
2. Conferir unidade, fontes e cobertura. Ler a coorte, o intervalo de confiança, as exclusões e o contador de chamadas.

**Esperado:** Atribuir consumos uma vez e considerar somente evidência comparável. Mostrar desconhecido no aceite ausente.
**Observado:** Nove execuções sintéticas, uma liquidação e oito cobranças desconhecidas. Amostra de oito, seis aprovações e um caso excluído. IC de 40,9% a 92,9%. Zero envios adicionais.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G21_EVIDENCE.json

## 2. Integridade e mudança controlada dos pesos
- Modo: fixture
- Local/comando/rota: taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/epr.test.mjs tools/orbit/dmr.test.mjs tools/orbit/mpr.test.mjs
- Critérios: T29
- Pré-condições:
  - Node 22 com SQLite e recursos DEV locais.

Passos:
1. Executar em série e conferir o total. Observar os casos de falha, liquidação, coorte com repetição e retirada.
2. Conferir a alteração máxima de nove pontos percentuais no caso com política específica.

**Esperado:** Manter cada escopo, reservar recibos e abster-se de aprender com menos de oito Cards.
**Observado:** 32 testes passaram. Uma mudança de risco, esforço, versão ou janela retirou a amostra do cálculo.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G21_EVIDENCE.json

## 3. Vínculo do Card, revisão e retomada
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/epr-links.test.mjs tools/orbit/mpr-continuity.test.mjs
- Critérios: T29
- Pré-condições:
  - PostgreSQL 16 local isolado e usuário comum. Ajustar ORBIT_TEST_PG16_BIN para o diretório de binários da instalação DEV.

Passos:
1. Executar os dois arquivos em sequência. Conferir a recusa da execução sem EVR e do escopo divergente.
2. Conferir a trilha com o hash do agente, a retomada após falha e a unidade de efeito confirmado.

**Esperado:** Ler só a revisão vinculada, sem exposição de descrição e sem duplicar o efeito.
**Observado:** Dois testes passaram com clusters temporários por socket privado. O recibo de Card e o hash do agente coincidiram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G21_EVIDENCE.json

## 4. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G21_RELATORIO.md
- Critérios: T29
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G21_EVIDENCE.json
