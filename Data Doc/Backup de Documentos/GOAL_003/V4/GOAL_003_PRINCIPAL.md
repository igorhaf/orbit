# GOAL 003 — [Execução] Principal V4: recuperação, evolução e retomada direta

## Contrato do operador
Inicialização: **GPT-6 Luna (gpt-6-luna) | High | Standard**. Retomadas: **modelo, ID/versão, esforço e velocidade do despacho pendente**; não existe volta obrigatória ao Luna. O Principal é um arquivo controlador reutilizável pelo modelo ativo, e não outro agente/turno. Este programa não utiliza subagentes automáticos, não altera o seletor do Codex e não dispara tarefas por conta própria.

Uma confirmação explícita de despausar/continuar após a seleção anunciada autoriza exclusivamente o Goal do despacho. O agente verifica a configuração se o cliente disponibilizar metadados confiáveis. Caso não disponibilize, a confirmação do operador é um atestado manual de que selecionou aquela configuração: **não declarar que detectou a mudança**. Se houver divergência conhecida, não executar. Nunca pedir nova troca ao Luna só para coordenar.

## Inicialização (uma vez)
1. Ler AGENTS.md vigente do repo, regras V4 neste pacote e identificar as raízes reais do repositório e do pacote. Preservar instruções locais e AGENTS.md atualizado; se houver conflito não resolvido, apontar ao operador. Não copiar pacote por cima do repositório; manter pasta de planejamento separada. Consultar skills visíveis em `skills/`, não requer extensão instalada. Use perfil `agents/orquestrador.md`.
2. Confirmar modelo inicial no seletor/pelo operador. Iniciar o fluxo persistente:
   ```bash
   python3 <PACOTE>/scripts/dispatch.py pause --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4"
   ```
   B00 é a primeira etapa obrigatória, mesmo se o pacote precisar de reparo. Só executar se o operador autorizou exatamente B00 e confirmou Luna High; caso contrário, mostrar despacho e PARAR. B00 valida e repara o pacote sem tocar produto. Não iniciar P01 antes de B00 comprovado.
3. Se a V3 já foi iniciada, preservar seus checkpoints/artefatos, não copiar status nem apagar registros. Mapear IDs P/G e validar evidências existentes por revisão/input/contrato/escopo. Fazer só delta. Ver `roadmap/CENARIO_E_MIGRACAO.md`.

## Retomar após cada pausa — mesma sessão ou nova
A. Ao receber "continuar", "despausar" ou retomada explícita, ler apenas este arquivo, `Data Doc/GOAL_003_MODULAR_V4/DESPACHO_ATUAL.json` e referências exigidas pela etapa. Se não existir despacho, usar pause e aguardar autorização, exceto B00 autorizado no prompt inicial. Não reimportar chat inteiro.
B. O despacho contém ticket, Goal, caminho, versão, model_id, effort, speed, contrato SHA256 e hash dos checkpoints. Consultar:
   ```bash
   python3 <PACOTE>/scripts/dispatch.py show --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4"
   ```
   Se mudou algum checkpoint, contrato ou manifesto, parar, verificar impacto e solicitar confirmação do novo despacho via pause --refresh. Não despausar automaticamente despacho antigo.
C. Se a retomada é autorização para exatamente aquele ticket e configuração, rodar:
   ```bash
   python3 <PACOTE>/scripts/dispatch.py resume --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --ticket <TICKET_DO_DESPACHO> --confirmation operador
   ```
   Usar `--confirmation metadados --model-id <ID_REAL> --effort <ESFORCO_REAL> --speed <VELOCIDADE_REAL>` em vez de confirmação operador quando a configuração efetiva estiver disponível de forma confiável. Não inventar metadados; operador apenas atesta seleção e autorização. Se configuração conhecida divergir, parar. Se cliente não tem botão de despausar, "continuar" é a única mensagem necessária depois da seleção. Script autoriza o despacho lógico, não altera o modelo nem executa o prompt.
D. Abrir **somente o arquivo indicado** e seu perfil, skills, checkpoints/evidências relevantes. Executar exatamente uma etapa. Manter as regras de escopo e autorização anteriores. Não executar próxima etapa por conta própria. Se sessão foi interrompida enquanto consta em_execucao, não iniciar outro Goal; inspecionar o checkpoint parcial e estado do mesmo trabalho, retomar o ID autorizado com configuração indicada ou registrar bloqueio. Não repetir efeitos sem verificação de idempotência.
E. Atualizar docs em Data Doc/, gerar relatório e checkpoint conforme schema V4. Campo verification obrigatório, cobrindo os critérios do Goal e contendo localização real, passos concretos, pré-condições, esperado, observado/ausente, estado e referência. O roteiro tem que permitir Igor verificar o que foi feito com CLI, API, tela, fixture ou documento. Não inventar rota/comando/sucesso; em P não inspecionar UI manualmente nem realizar ações externas. Em Goals de UI indicar acesso real e checagem visual se autorizada.
F. Com o checkpoint já salvo, rodar:
   ```bash
   python3 <PACOTE>/scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal <ID_ATIVO>
   ```
   Esse comando produz `<ID>_COMO_TESTAR.md`, valida estrutura do checkpoint e calcula o próximo Goal elegível, gravando novo DESPACHO_ATUAL.json. Informar resultado, roteiro e checagem principal, pendências, modelo **e ID de versão**, esforço/velocidade, arquivo e **PARAR**. O usuário seleciona modelo e despausa. Não repetir autorização para o mesmo despacho quando a retomada a confirma. Nenhuma execução automática do próximo.
**Git ao concluir cada prompt/subgoal (instrução do operador, 23/12/2026):** depois que o Goal ativo passar por `dispatch.py finish` e sua documentação/checkpoint/roteiro estiverem completos — inclusive quando o resultado declarado for parcial ou bloqueado — executar `git add .`, `git commit -m "<ID e nome do Goal>"` e `git push origin main`, nessa ordem. Não antecipar esses comandos antes do checkpoint e do finish. Se qualquer comando falhar, preservar o estado, registrar saída e parar sem tentar contornar permissões, alterar remotes ou reescrever histórico. Esta instrução autoriza o fluxo Git indicado pelo operador para cada prompt/subgoal encerrado.
G. Bloqueado/parcial: relatório/checkpoint real e finish; se houver etapa independente elegível, despachar. Se não, informar motivo e condição. Após resolução, operador autoriza `dispatch.py pause --retry <ID> --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4"`; preservar arquivos antigos e revalidar dependências impactadas. Se escalonamento estiver explicitamente autorizado, acrescentar --escalate para usar somente o fallback catalogado; registrar escalation_approved e escalation_reason no checkpoint. Nenhum estado parcial equivale a PASS. Se finish rejeitar dados, corrigir contrato/evidência do mesmo Goal antes de avançar.

## Regras arquiteturais
B00 → P01–P16 retomada (P01 primeiro, depois dependências reais) → G01–G35 evolução; continuar com tarefas independentes se tiver impedimento externo. Matriz antiga de 22/12: 62/67 seções, cinco pendentes (§§1,32,42,56,57 do GOAL 001), 22 passos determinísticos reportados, assistido parcial. Confirmar HEAD e evidências reais. Sem auditoria redundante. P07 bloqueia G12, P02 bloqueia G15/G23, P08 bloqueia G21/G29. P15/P16 revisam e consolidam GOAL 001; G33–G35 consolidam V4, inclusive relatórios parciais. Não interromper desenvolvimento funcional/comercial independente e não promover PROD sem autorização e gate.
P01–P16: sem descarte, inspeção visual manual, credenciais reais ou ações externas com efeitos; somente verificações autorizadas read-only, fixtures e testes funcionais. Após concluir cada prompt/subgoal por `dispatch.py finish`, aplicar a regra Git acima, inclusive nas etapas P. G01–G35: preservar compatibilidade, contratos, dados, UI e serviços; nova arquitetura por transição comprovada, sem recriar legado, sem congelar entregas. Conciliação global determinística de ambientes DEV antes de promoção, incremental por impacto. Scripts, OKE, índices, hashes e reuso antes de inferência; modelos de maior custo reservados ao risco e implementação necessários.

## Fechamento
G35 produz relatório técnico/executivo V4 sem sobrescrever GOAL 004 anterior. Nenhum fechamento apenas por checkpoint ou simulação. Se todos declarados validados, revisar evidências operacionais aplicáveis, atualidade e critérios antes de encerrar. Caso contrário, listar pendências e condições de retomada, mantendo status parcial. Documentos Data Doc/ são o handoff ao ChatGPT. PARAR.
