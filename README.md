# Órbita — GOAL 003 modular V3

Pacote completo atualizado em 23/12/2026: 16 etapas de retomada do GOAL 001 + 35 de evolução V2 preservadas, 108 critérios. A matriz histórica do novo anexo registra 62/67 seções, mas o Codex deverá verificar o estado local. Este pacote é planejamento de execução, não comprovação de código implementado.

## Começar ou retomar
1. Descompacte em pasta de apoio acessível ao Codex, sem sobrescrever AGENTS.md ou configuração existente. Não executar V2 e V3 simultaneamente.
2. Abra sessão no repositório existente, selecione GPT-6 Luna / High / Standard.
3. Cole:

    Leia <PACOTE>/GOAL_003_PRINCIPAL.md e <PACOTE>/AGENTS.md. Inicie ou retome GOAL 003 V3 a partir do estado real do repositório, preservando toda evidência V2 e GOAL 001. Use scripts determinísticos e consulte somente os requisitos afetados. Despache a primeira etapa elegível, informe modelo/esforço, arquivo e dependências. PARE para eu confirmar/trocar; não execute outro Goal automaticamente.

4. Execute o arquivo indicado com modelo e esforço solicitados. Ao final, retorne ao Principal Luna High, com checkpoint persistente. Se bloqueado, avance em etapas independentes ou retome o mesmo ID sob autorização. Nenhuma troca automática.
5. Compartilhe a documentação Data Doc/ atualizada. P16 consolida GOAL 001; G35 consolida V3. Sem encerramento fictício.

## Arquivos
- GOAL_003_PRINCIPAL.md: controlador de retomada e evolução, paradas manuais.
- AGENTS.md: regras transversais, atualização documental, segurança e continuidade.
- goals/: 51 arquivos MD – P01–P16 e G01–G35, cada qual com modelos, testes, docs e retorno.
- agents/: 14 perfis de execução/funcionais, catálogo proposto; não threads automáticas.
- .agents/skills/: 16 skills; uso local e instalação nativa opcional com revisão, sem substituir as existentes.
- codex_templates/.codex/agents/: 9 templates opcionais, não ativos.
- roadmap/: CENARIO_E_MIGRACAO.md, ROADMAP.md, MODELOS_POR_GOAL.csv, MODELOS_E_CUSTOS.md, MATRIZ_ACEITE.md, COBERTURA_DO_ESCOPO.md, manifesto, contrato/exemplo de checkpoint.
- scripts/: utilitário offline e testes de roteamento; não scripts já instalados no produto.
- referencias/: fonte literal P01–P16 e notas da V2.

## Comandos na raiz do pacote
    python3 scripts/roadmap.py validate
    python3 scripts/test_roadmap.py
    python3 scripts/roadmap.py next --checkpoints "/CAMINHO_ORBITA/Data Doc/GOAL_003_MODULAR_V3"
    python3 scripts/roadmap.py status --checkpoints "/CAMINHO_ORBITA/Data Doc/GOAL_003_MODULAR_V3"
    python3 scripts/roadmap.py show P07
    python3 scripts/roadmap.py next --retry P03 --checkpoints "/CAMINHO_ORBITA/Data Doc/GOAL_003_MODULAR_V3"
    python3 scripts/roadmap.py cost G34 --uncached 100000 --cached 500000 --output 20000

O script não escreve no repositório, executa Goals, chama IA ou verifica a realidade do produto; controla estrutura, dependências, critérios declarados e configuração de retorno. Preencher checkpoints a partir de evidência real; não copiar exemplo. A condição de retomada de bloqueados é verificada pelo operador/Principal. Não promover diretamente produção.
