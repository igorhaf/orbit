# G14 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G14_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T14 · seleção, filtro, acesso e tentativa
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/version-comparison.test.mjs tools/orbit/card-perspectives.test.mjs tools/orbit/feature-release.test.mjs tools/orbit/json-tree-comparison.test.mjs
- Critérios: T14
- Pré-condições:
  - DEV local isolado com dependências do Workspace e Forge, Git temporário, PostgreSQL 16 privado e uma CPU.

Passos:
1. Conferir a linha T14 do componente React e os quatro casos do comparador no resumo da matriz. Ler o resultado dos testes de histórico e release.
2. Revisar criação, edição, seleção das versões 1 e 3 e a execução da versão 2. Conferir o filtro do texto longo, as colunas de arquivos e a revogação.
3. Observar o ensaio de composição do candidato. Localizar a conferência da tag, do commit e da rejeição de recibo modificado.

**Esperado:** Manter alinhamento das duas versões, vínculos exatos e contexto autorizado, com isolamento desde a consulta.
**Observado:** 21 testes aprovados em série. A página v1 e v3 excluiu a evidência de v2. A execução da v2 apontou para os hashes e arquivos conferidos. Revogação e tentativa de outro Card foram recusadas. A comparação reconheceu um candidato DEV e o recibo adulterado perdeu o vínculo.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json

## 2. T14 · checagem visual facultativa
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/card-workspace.mjs
- Critérios: T14
- Pré-condições:
  - Somente em ambiente DEV com autorização para navegador, Git e PostgreSQL privados. O código temporário vale na sessão de ensaio.

Passos:
1. Abrir /workspace no endereço informado, autenticar e escolher Cards. Selecionar uma demanda, salvar duas alterações e escolher Histórico e Comparar versões.
2. Selecionar 1 e 3. Usar Próxima e Anterior. Recolher um ramo e procurar um valor completo. Alternar entre árvore, diferenças e JSON bruto. Conferir rolagem comum, números e datas.
3. Conferir a tentativa da versão executada e relacionar os recibos com os hashes do histórico. Examinar as linhas de texto alteradas e os arquivos em colunas. Encerrar o ensaio com Ctrl+C.

**Esperado:** Enxergar campos alinhados com os respectivos caminhos, versões e origem. Conferir contraste e leitura no celular e no desktop.
**Observado:** Inspeção visual dispensada. As operações de servidor e o HTML retornado foram verificados localmente.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json

## 3. Prova externa e escopo
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G14_RELATORIO.md
- Critérios: T14
- Pré-condições:
  - Dispensa explícita do operador.

Passos:
1. Ler o limite do ensaio, a política de comparação e a referência ao registro parcial anterior.

**Esperado:** Preservar a origem dos registros e a autorização remota.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json

## 4. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G14_RELATORIO.md
- Critérios: T14
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G14_EVIDENCE.json
