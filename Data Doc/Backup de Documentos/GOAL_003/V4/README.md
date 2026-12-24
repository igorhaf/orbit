# Órbita — GOAL 003 Modular V4

Pacote completo: B00 preparação/reparo + 16 etapas de retomada GOAL 001 + 35 etapas de evolução. 52 Goals, 111 critérios. Todos os objetivos V3 foram preservados; a V4 corrige o empacotamento e o fluxo de operação. Não é código do produto já implementado.

## Usar
- Pare uma execução V3 em fronteira de checkpoint. Extraia o ZIP completo em diretório separado, não copie por cima do monorepo.
- Inclui AGENTS.md integral (regras antigas + adaptação V4). Se o do repo foi customizado depois, concilie sem sobrescrever. O pacote é imutável: arquivos de trabalho/relatórios ficam no repo.
- Selecione GPT-6 Luna / High / Standard e cole o prompt de **INICIAR.md**. B00 resolve pré-requisitos, confere as 16 skills e valida estrutura/suítes.
- Em cada parada, escolha exatamente o modelo/versão/esforço/velocidade indicado. Despause ou envie “continuar”. O próximo modelo lê o despacho persistente e executa exclusivamente a próxima etapa. A configuração é atestada pelo operador quando metadados reais não estão disponíveis; não há troca automática nem detecção independente pelo script.
- Ao completar cada Goal, Data Doc/GOAL_003_MODULAR_V4/ contém relatório, checkpoint JSON, ID_COMO_TESTAR.md e DESPACHO_ATUAL.json. Leia checagem e pendências antes de autorizar. Se trocar de sessão, use retomada de INICIAR.md; não recarregue chat inteiro.
- Se um acesso externo estiver bloqueado, continuar só tarefas independentes; não inventar sucesso. P01–P16 precedem a evolução na prioridade nominal. V3 e quaisquer resultados anteriores permanecem preservados.

## Arquivos
- GOAL_003_PRINCIPAL.md, AGENTS.md integral, INICIAR.md e REGRAS_DO_PACOTE.md.
- goals/: 52 prompts por fase, teste, critérios, instruções de entrega, checkpoint e parada.
- skills/: 16 skills completas e **visíveis**, não dependem de .agents/; ler diretamente. Instalação nativa opcional requer aprovação separada. 
- agents/: 14 perfis e catálogo proposto; codex_templates/agents/: 9 templates opcionais, não ativos.
- roadmap/: manifesto, modelos, matriz, migração, schema, exemplo e inventário SHA256.
- scripts/: bootstrap.py (checa e restaura somente ausentes do ZIP), roadmap.py (consulta), dispatch.py (despacho e roteiro), testes locais.
- referencias/: fontes anteriores preservadas.

## Verificar em terminal (na raiz do pacote)
    python3 scripts/bootstrap.py check
    python3 scripts/roadmap.py validate
    python3 scripts/test_roadmap.py
    python3 scripts/test_dispatch.py
Se faltarem arquivos e existir ZIP V4 original: `python3 scripts/bootstrap.py restore --zip "/caminho/ORBITA_GOAL_003_MODULAR_V4.zip"`. Divergências não são sobrescritas. Se o índice/boot estiver ausente, extrair novamente o ZIP completo em diretório separado. Estes comandos não testam o produto.

## Retomada técnica
    python3 scripts/dispatch.py pause --checkpoints "/REPO/Data Doc/GOAL_003_MODULAR_V4"
    python3 scripts/dispatch.py show --checkpoints "/REPO/Data Doc/GOAL_003_MODULAR_V4"
    python3 scripts/dispatch.py resume --checkpoints "/REPO/Data Doc/GOAL_003_MODULAR_V4" --ticket TICKET --confirmation operador
    python3 scripts/dispatch.py finish --checkpoints "/REPO/Data Doc/GOAL_003_MODULAR_V4" --goal ID
Executar resume só após confirmação de seleção pelo operador. Finish exige checkpoint novo, completo e referente ao despacho ativo; não executa código do produto. Para impedimento resolvido, usar pause --retry ID sob autorização; após mudança de checkpoint, pause --refresh sob confirmação. Não converter declaração de PASS em prova operacional.
