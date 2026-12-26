# G19 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G19_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T24 · Descoberta, vigência e histórico
- Modo: cli
- Local/comando/rota: taskset -c 0 nice -n 15 node --max-old-space-size=240 --test --test-concurrency=1 --test-reporter=spec tools/orbit/dmr.test.mjs tools/orbit/acm.test.mjs
- Critérios: T24
- Pré-condições:
  - Usar o checkout DEV com Node 22.22.1, SQLite nativo, Git, acesso a diretório temporário privado e loopback livre.

Passos:
1. Executar o comando na raiz do repositório. A suíte cria e remove os ambientes sintéticos.
2. Confirmar os 18 casos e a linha de diagnóstico das tarifas. Conferir a estimativa anterior de USD 1,10, valor observado em fixture de USD 1,20 e retirada.
3. Conferir a reabertura SQLite, o vencimento, a falha em uma página posterior e a troca de preço durante a execução.

**Esperado:** Manter a última revisão confiável, custo e perfil originais. Somente a configuração elegível chega ao transporte simulado.
**Observado:** O catálogo detectou modelos, exigiu acesso observado e política, aplicou a nova tarifa só na vigência e reteve o histórico. A retirada, a expiração e a falha parcial impediram seleção. O painel assinado passou por fixture-1, synthetic-new, fixture-3, retirada e revogação. O operador dispensou chamadas a provedores reais e provas que exigem sua intervenção até segunda ordem. Validação local com fontes sintéticas. Homologação de transporte, preços e acesso reais continua fora desta prova.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G19_EVIDENCE.json

## 2. T25 · Confirmar impedimentos e custo desconhecido
- Modo: fixture
- Local/comando/rota: node --test --test-concurrency=1 --test-name-pattern=T25 tools/orbit/dmr.test.mjs
- Critérios: T25
- Pré-condições:
  - Usar o mesmo DEV e as tarifas sintéticas do teste.

Passos:
1. Executar o filtro T25. Conferir que selected fica nulo nos casos de esforço, capacidade, autorização e preço obrigatório desconhecido.
2. Comparar os registros de estimativa, cálculo por uso medido, cobrança observada e quota. Conferir uma única submissão no teste de troca de preço.

**Esperado:** Decisões recusadas explicam o motivo. A tarifa aplicada ao uso medido permanece ligada à revisão tomada antes do envio.
**Observado:** O esforço sem confirmação, a ferramenta indisponível, a finalidade recusada e a falta de permissão de gasto impediram a seleção. O preço desconhecido ficou nulo. Uma tarifa explícita de valor zero permaneceu distinta. A assinatura preservou a quota sem converter consumo em moeda. O operador dispensou chamadas a provedores reais e provas que exigem sua intervenção até segunda ordem. Validação local com fontes sintéticas. Homologação de transporte, preços e acesso reais continua fora desta prova.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G19_EVIDENCE.json

## 3. CONTROL em laboratório · Catálogo de modelos
- Modo: ui
- Local/comando/rota: node tools/orbit/acm-laboratory.mjs
- Critérios: T24, T25
- Pré-condições:
  - Em DEV isolado e autorizado, usar somente a conexão sintética laboratorio. A checagem manual é opcional.

Passos:
1. Na raiz, executar o comando. Abrir o endereço de loopback impresso, com o papel operator e o acesso temporário privado do laboratório.
2. Em Conexões ACM, cadastrar laboratorio. Expandir o catálogo e verificar fonte, data, custo e fixture-1.
3. Conectar para detectar synthetic-new. Conferir preço desconhecido e o aviso de esforço indisponível. Verificar para ver a retirada do modelo antigo e a tarifa fixture-3.
4. Revogar a conexão e conferir que o catálogo desaparece. Encerrar o laboratório com Ctrl+C.

**Esperado:** O operador vê o modelo elegível, a vigência do preço versionado e as razões de inelegibilidade.
**Observado:** A suíte automatizada enviou os formulários assinados e conferiu o HTML por HTTP local. Inspeção visual dispensada pelo operador.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G19_EVIDENCE.json

## 4. Alcance da validação de provedores
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G19_RELATORIO.md
- Critérios: T24, T25
- Pré-condições:
  - Aplicar a dispensa do operador durante a execução de G19.

Passos:
1. Ler a seção de fontes e limites.
2. Conferir que testes remotos não foram usados para autorizar uma conta, custo ou ativação.

**Esperado:** Preservar o registro de dispensa sem inferência paga nem leitura de perfis do operador.
**Observado:** O operador dispensou chamadas a provedores reais e provas que exigem sua intervenção até segunda ordem. Validação local com fontes sintéticas. Homologação de transporte, preços e acesso reais continua fora desta prova.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G19_EVIDENCE.json
