# P14 · R20 verificado em DEV por leitura nativa e fixture PostgreSQL

**Validado no escopo local de R20.** R20 foi verificado em DEV com sete testes locais, sem falhas ou saltos. O aviso de expiração passou com transporte simulado. A leitura nativa do Rumo respondeu sem evento de sessão na amostra. A saúde da conta continua desconhecida e o runtime aparece divergente no preflight.

## O que a leitura permite concluir

Na consulta local de 24 horas em 26/12 o OAM devolveu resposta parcial com 18 eventos amostrados. A fonte de eventos e a de métricas do Rumo responderam. O componente olx_session_check teve zero observações. Estado efetivo da sessão desconhecido. O preflight indicou BLOCK, divergent e NOT_VERIFIED. A amostra nativa e o preflight são duas leituras distintas. Uma mede eventos, a outra compara a projeção do runtime. Nenhum dos dois comandos confirmou autenticação ativa ou expiração da conta atual.

## Prova local

O coletor registrou três recibos sintéticos em banco descartável. O snapshot nativo preservou as classes valid, expired e unknown. O OAM contou três eventos e duas falhas. Uma ACL limitada a um Card aleatório retornou zero eventos e zero linhas de métrica. Uma confirmação explícita de expiração disparou uma notificação na prova do plugin, e a queda de transporte foi classificada como desconhecida. A captura e a consulta foram simuladas. No conjunto inicial faltava a prova SQL por ausência do banco. O novo ensaio usou o coletor real e as migrations do Rumo sobre PostgreSQL 16.2 sem listener TCP. O banco privado foi encerrado. Os resultados e os comandos estão em P14_EVIDENCE.json, com driver reproduzível em fixtures.driver.

## Limites

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. A decisão do operador dispensou conta real na OLX e comprovação interativa até segunda ordem. Válido para a leitura e as verificações locais em DEV. Qualquer atestado de sessão vigente ou implantação operacional fica fora deste aceite. O preflight operacional conserva seu bloqueio. Nenhuma leitura de cookie ou token pessoal, login automatizado, mensagem ou anúncio. Provas externas com intervenção pessoal e sessão real dispensadas pelo operador. Sem alteração no ambiente em execução.

Base `ed18bde4d4505bcf4af8ffba1d942569a40bde8f` em feature/P14. Relatório anterior no Git em `532a2fa77e18a88b718b859e8b594c1eba1a042f`. Recibo e histórico consolidados na evidência. Para conferir o commit do checkpoint, usar `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/P14_CHECKPOINT.json"`.

## Arquivos desta rodada

- `Data Doc/GOAL_003_CONSOLIDADO/P14_RELATORIO.md`
- `Data Doc/GOAL_003_CONSOLIDADO/P14_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P14_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/P14_COMO_TESTAR.md`
- `Data Doc/GOAL_001_COVERAGE_MATRIX.json`
- `Data Doc/PROGRESS.md`
- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/ORBITA_KNOWLEDGE_BASE.md`
- `tools/orbit/rumo-olx-oam.postgres.test.mjs`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
