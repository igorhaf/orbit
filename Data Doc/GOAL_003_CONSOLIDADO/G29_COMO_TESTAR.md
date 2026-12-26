# G29 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G29_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Registro, fluxo sequencial e matriz de compatibilidade
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/architecture-console.test.mjs tools/orbit/architecture-observation.test.mjs tools/orbit/global-reconciliation.test.mjs tools/orbit/project-atlas.test.mjs tools/orbit/knowledge-portal.test.mjs
- Critérios: T31, T33, T34, T48
- Pré-condições:
  - Checkout limpo com PostgreSQL privado de ensaio, Node, Git, binários de navegador e dependências locais dos produtos. Executar somente em laboratório DEV.

Passos:
1. Executar a matriz em série com uma CPU. Conferir o diagnóstico do ensaio na suíte do console e as asserções de fase, etapa registrada e recuperação.
2. Confrontar os eventos pontuais e as leituras dos dois gates com os eventos globais. Verificar que as séries acumuladas preservam os contadores, a matriz e o gasto do processo.
3. Conferir o registro de componentes, o replay por intervalo, a comparação do histórico e as duas composições congeladas de G27.
4. Conferir o estado de leitura desautorizada, prova adulterada, hora futura, atraso e interrupção. Conferir exportação e navegação pelo navegador privado a 360 px.

**Esperado:** Correlacionar cada sequência com um ID de execução, um escopo, uma saída confirmada e o evento anterior. Manter dados ausentes e histórico visíveis.
**Observado:** Aprovados 37 testes. O console ouviu 21 recibos. Foram medidos cinco revalidados e dois reutilizados em cada uma das duas observações do GRG. O primeiro cursor acompanhou 8 eventos. Aprovações de ACL, atraso, exportação e comparação passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G29_EVIDENCE.json

## 2. Roteiro operacional no Workspace de demonstração
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node tools/orbit/monitor-workspace.mjs
- Critérios: T31, T33, T34, T48
- Pré-condições:
  - DEV isolado com dependências de ensaio. O comando abre uma única jornada de validação do laboratório com um supervisor local.

Passos:
1. Na raiz executar o comando e abrir /workspace no endereço efêmero do terminal. Usar o código de uso local e clicar Execuções.
2. Acompanhar o cursor e o atraso no pipeline. Abrir o mapa 15 e selecionar uma fase na sequência observada. Conferir a hash do commit e o estado de cada componente.
3. Usar Reprodução, Anterior e Seguinte. Examinar a causa das recuperações. Pesquisar uma ferramenta e abrir o recibo com os hashes e a versão usada.
4. Clicar no recorte 13 e conferir o Gate global. Abrir as decisões de homologação e réplica DEV. Verificar baseline, tag e provas de 5 ações de revalidação e 2 de reuso. Consultar as janelas de medição e retornar ao Atlas.
5. Selecionar um componente sem observação e confirmar que não recebe sucesso operacional. Aguardar um minuto após o último evento e atualizar. Checar a indicação de atraso.
6. Exportar Markdown e JSON, inspecionar as referências e a prova do arquivo. Para ver comparação de ambientes e duas referências Git, executar o roteiro de G27 no host DEV. Encerrar a sessão após concluir o ensaio.

**Esperado:** Observar execução e efeitos privados com manifesto íntegro, sem promoção nem nova execução pelo histórico.
**Observado:** O navegador automatizado percorreu o console e o Atlas, e o coletor recebeu as verificações da execução. A checagem pessoal está dispensada.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G29_EVIDENCE.json

## 3. Contingência do monitor e retirada de acesso
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-name-pattern='T34 ·' --test-concurrency=1 --test-reporter=spec tools/orbit/architecture-console.test.mjs
- Critérios: T34, T48
- Pré-condições:
  - Máquina de desenvolvimento, Node e dependências locais. Cenário de falha injetada em memória, sem reiniciar serviço.

Passos:
1. Executar o caso T34 e conferir origem, falha do coletor, saúde, relógio, visibilidade e lacuna de dados.
2. Conferir que o cursor de outra cadeia exige sincronização completa. Alterar a identidade, negar exportação e avançar a janela de retenção.

**Esperado:** Separar lacuna de entrega, fluxo sem observação, última leitura antiga e contador medido.
**Observado:** O fechamento falhou de forma segura para origem e papéis divergentes. Cobertos atraso e horário futuro. O resumo preservou custo, tokens e economia como desconhecidos quando sem medição.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G29_EVIDENCE.json

## 4. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G29_RELATORIO.md
- Critérios: T31, T33, T34, T48
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G29_EVIDENCE.json
