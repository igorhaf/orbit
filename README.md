# Órbita — GOAL 003 consolidado

Abra [INICIAR.md](INICIAR.md) para a nova sessão. [GOAL_003_PRINCIPAL.md](GOAL_003_PRINCIPAL.md) controla cada execução. O despacho inicial aponta para P07. O histórico, as dependências e os modelos ficam no [roadmap](roadmap/ROADMAP.md). A pasta goals contém somente as 38 pendências da conciliação. A [memória da conciliação](Data%20Doc/GOAL_003_CONSOLIDADO/CONCILIACAO.md) explica a revisão pendente de P06 e a conservação dos recibos.

## Verificar em terminal (na raiz do pacote)
    python3 scripts/bootstrap.py check
    python3 scripts/roadmap.py validate
    python3 -B -m unittest discover -s scripts -p 'test_*.py'
Para recuperar ausências com um ZIP desta mesma revisão: `python3 scripts/bootstrap.py restore --zip "/caminho/ORBITA_GOAL_003_CONSOLIDADO.zip"`. Divergências não são sobrescritas. Se o índice/boot estiver ausente, extrair novamente o ZIP completo em diretório separado. Estes comandos não testam o produto.

## Retomada técnica
    python3 scripts/dispatch.py pause --checkpoints "Data Doc/GOAL_003_CONSOLIDADO"
    python3 scripts/dispatch.py show --checkpoints "Data Doc/GOAL_003_CONSOLIDADO"
    python3 scripts/dispatch.py resume --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --ticket TICKET --confirmation operador
    python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal ID
Executar resume só após confirmação de seleção pelo operador. Finish exige checkpoint novo, completo e referente ao despacho ativo; não executa código do produto. Para impedimento resolvido, usar pause --retry ID sob autorização; após mudança de checkpoint, pause --refresh sob confirmação. Não converter declaração de PASS em prova operacional.
