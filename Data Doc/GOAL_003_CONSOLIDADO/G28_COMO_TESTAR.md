# G28 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G28_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Projeção localizada e navegação autenticada
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/knowledge-portal.test.mjs
- Critérios: T32
- Pré-condições:
  - Raiz do monorepo, Chromium, Git, Node 22, dependências locais de Workspace e Forge e PostgreSQL 16 descartável.

Passos:
1. Executar serialmente. Conferir a relação entre OKE e Atlas, a regra 2 → 5, os vínculos e as medidas de reuso.
2. Verificar a competição entre anotações, isolamento e exportação permitida. Revogar acesso e verificar histórico, comparação e download.
3. Conferir em Chromium a seleção de edição, busca, modo móvel, foco de teclado, comparação, links de fonte, autoria e download.

**Esperado:** Projeção localizada, duas leituras versionadas, estados por fonte, exportação por escopo e regressões do host preservadas.
**Observado:** A revisão do contrato afetou quatro páginas e três blocos distintos. Os testes também cobriram a sobrevivência da anotação, as referências e as permissões.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G28_EVIDENCE.json

## 2. Card autorizado e contrato de origem
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/epr-links.test.mjs
- Critérios: T32
- Pré-condições:
  - PostgreSQL local de ensaio com o caminho de execução e as revisões de G13, G16, G21 e G23 habilitadas.

Passos:
1. Executar a suíte e conferir o registro do Card v1, a verificação de identidade e o resultado do checkpoint.
2. Conferir o contrato de mínimo 2 antes do Card. Anotar o guia, aplicar a revisão para 4 e comparar as páginas de contrato e guia.
3. Verificar o vínculo entre Card, hash, revisão, execução, evidência, validação e árvore. Rejeitar a troca da árvore causal.

**Esperado:** Preservar o texto manual e ligar o diff da regra à revisão que o causou.
**Observado:** T29/T32 passou. A versão anterior ficou desatualizada. A anotação continuou legível com conflito sinalizado e a nova condição mostrou 4.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G28_EVIDENCE.json

## 3. Percurso visual opcional
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/portal-workspace.mjs
- Critérios: T32
- Pré-condições:
  - Checkout DEV com host de ensaio e dependências instaladas. Abra somente a origem local anunciada pelo comando.

Passos:
1. Acessar /workspace pelo endereço temporário e usar o código da sessão. Abrir Conhecimento no quadro de jornadas.
2. Consultar guia de confirmação. Em Comparar com, escolher a captura anterior de mesmo commit e clicar Consultar. Conferir os valores 2 e 5 destacados e quatro mudanças.
3. Abrir o mapa do contrato, inspecionar origens, JSON e anotar um esclarecimento. Conferir autor, revisão e hora. Baixar Markdown e JSON e revisar hashes e metadados.
4. Buscar rollback, abrir o roteiro de entrega, consultar Ferramentas autorizadas nos agentes e seguir um Card até a execução. Alternar HOMOLOG e PROD para examinar composição Git.
5. Limpar filtros para voltar à árvore. No terminal usar Ctrl+C para encerrar o laboratório temporário.

**Esperado:** Navegar por área e camada, ver revisão humana e consultar versões autorizadas sem IA.
**Observado:** O navegador automatizado percorreu a jornada principal. Revisão humana opcional dispensada.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G28_EVIDENCE.json

## 4. Compatibilidade no mesmo menu
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/knowledge-portal.test.mjs tools/orbit/epr-links.test.mjs tools/orbit/agent-library-ui.test.mjs tools/orbit/project-atlas.test.mjs
- Critérios: T32
- Pré-condições:
  - Host autenticado local, Chromium, OKE e adaptadores de Atlas e da biblioteca. Conferir o resultado individual de cada arquivo.

Passos:
1. Rodar a matriz serial de regressão e conferir N20/N22 de perfis, T29/T32 de vínculo causal e T31 do Atlas.
2. Conferir o isolamento da sessão DEV no guia de entrega também disponível nos outros ambientes.

**Esperado:** Preservar os fluxos e conservar a nota exclusivamente no escopo autorizado.
**Observado:** Dez aprovações das três suítes na matriz. O caso de escopo de T32 foi ajustado para a página comum e revalidado na suíte específica.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G28_EVIDENCE.json

## 5. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G28_RELATORIO.md
- Critérios: T32
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G28_EVIDENCE.json
