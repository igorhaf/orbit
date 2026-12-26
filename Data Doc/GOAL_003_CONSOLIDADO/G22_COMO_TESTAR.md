# G22 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G22_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Workspace DEV, política e histórico da execução
- Modo: ui
- Local/comando/rota: node tools/orbit/ocl-dev.mjs
- Critérios: T29, T30
- Pré-condições:
  - Node 22 com dependências do Forge e SQLite. Servidor descartável em loopback. O teste HTTP automatizado usa a mesma implementação.

Passos:
1. Na raiz DEV, execute o comando e abra a URL de /workspace mostrada pelo terminal. Use o código efêmero local e entre em IA adaptativa.
2. Em Política efetiva, escolha somente Codex, seletor 1, teto de 600000 milionésimos, 12000 tokens e alternativa bloqueada. Salve e confira a rota.
3. Abra Comparar rotas. Confira perfil, versão, origem, janela, vigência de tarifa e IC de qualidade. Em Histórico, altere agente para Card e abra uma execução.
4. Em Aprendizado, confira o recibo, o parâmetro e a versão original. Restaure a configuração e verifique a nova versão. Encerre a sessão temporária com Ctrl+C.

**Esperado:** Operações autenticadas refletem a decisão registrada e os custos medidos. Atualizações antigas ou sem papel autorizado são recusadas.
**Observado:** HTTP em loopback validou nove execuções, três versões, restauração, origem, autorização, seletor e teto. Observado 0,0300 USD e calculado 0,0220 USD em dados sintéticos. Sem envios para pontuar. Prova HTTP automatizada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G22_EVIDENCE.json

## 2. Falhas, aprovação, alteração de preço e regressão
- Modo: fixture
- Local/comando/rota: taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/epr.test.mjs tools/orbit/dmr.test.mjs tools/orbit/mpr.test.mjs tools/orbit/ocl.test.mjs tools/orbit/ocl-workspace.test.mjs
- Critérios: T29, T30
- Pré-condições:
  - Ambiente DEV com Node 22, SQLite privado e conexões sintéticas.

Passos:
1. Execute a suíte na raiz. Confira os grupos T29 e T30. Verifique que sete Cards deixam o prior intacto e que oito requerem autorização.
2. Confira a alteração de preço e a revogação. Compare Codex e Claude exclusivos e observe o bloqueio da nova versão até avaliação. Confira o caso de retorno após oito resultados posteriores.

**Esperado:** O aprendizado altera apenas o parâmetro permitido e respeita gasto, amostra e origem. O histórico sobrevive à reversão.
**Observado:** 40 testes aprovados. Verificada regressão de um para zero na proporção. A consulta manteve o contador de envios e a troca de versão perdeu elegibilidade.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G22_EVIDENCE.json

## 3. Continuidade e vínculo independente
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/epr-links.test.mjs tools/orbit/mpr-continuity.test.mjs
- Critérios: T29, T30
- Pré-condições:
  - ORBIT_TEST_PG16_BIN aponta para o PostgreSQL 16 DEV isolado.

Passos:
1. Executar com usuário comum. Conferir os dois casos de PostgreSQL descartável e o efeito confirmado antes de nova tentativa.

**Esperado:** Preservar identidade e revisão na retomada.
**Observado:** Duas integrações passaram, incluindo leitura do comprovante do agente.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G22_EVIDENCE.json

## 4. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G22_RELATORIO.md
- Critérios: T29, T30
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G22_EVIDENCE.json
