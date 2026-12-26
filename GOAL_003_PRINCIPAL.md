# GOAL 003 — [Execução] Principal consolidado: recuperação, evolução e retomada direta

## Contrato do operador
Disparo desta consolidação: **GPT-6.2 Sol (gpt-6.2-sol) | High | Standard**, P07. Retomadas: **modelo, ID/versão, esforço e velocidade do despacho pendente**; não existe volta obrigatória ao Luna. O Principal é um arquivo controlador reutilizável pelo modelo ativo, e não outro agente/turno. Este programa não utiliza subagentes automáticos, não altera o seletor do Codex e não dispara tarefas por conta própria.

Uma confirmação explícita de despausar/continuar após a seleção anunciada autoriza exclusivamente o Goal do despacho. O agente verifica a configuração se o cliente disponibilizar metadados confiáveis. Caso não disponibilize, a confirmação do operador é um atestado manual de que selecionou aquela configuração: **não declarar que detectou a mudança**. Se houver divergência conhecida, não executar. Nunca pedir nova troca ao Luna só para coordenar.

## Entrada consolidada

Ler AGENTS.md, REGRAS_DO_PACOTE.md e o despacho na raiz do monorepo. O manifesto registra 52 IDs, 111 critérios e a fila `pending_order`. O histórico de 14 etapas validadas é conferido com contratos e recibos originais. Oito parciais preservam bloqueios e 30 aguardam primeira execução oficial. Apenas os 38 contratos pendentes estão em `goals/`. Conferir estrutura com `python3 -B scripts/roadmap.py validate` e `python3 -B scripts/bootstrap.py check`. Para mudanças deliberadas, conciliar os hashes do índice após revisão.

Começar pelo ticket de P07. A revisão P06 usa o inventário reconstruído e seu checkpoint parcial fixados por hash. A prova R11 depende de P05 e da revisão desses insumos. R10 permanece pendente para reconciliação individual e encerramento. O recibo auxiliar é insumo para R11. O despacho prioriza G03 em seguida, aplicando as dependências reais e a fila vigente. Ver `roadmap/CONCILIACAO.json` para localizar os originais.

## Retomar após cada pausa — mesma sessão ou nova
A. Ao receber "continuar", "despausar" ou retomada explícita, ler apenas este arquivo, `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json` e referências exigidas pela etapa. Se não existir despacho, usar pause e aguardar autorização. Não reimportar chat inteiro.
B. O despacho contém ticket, Goal, caminho, versão, model_id, effort, speed, contrato SHA256 e hash dos checkpoints. Consultar:
   ```bash
   python3 scripts/dispatch.py show --checkpoints "Data Doc/GOAL_003_CONSOLIDADO"
   ```
   Se mudou algum checkpoint, contrato ou manifesto, parar, verificar impacto e solicitar confirmação do novo despacho via pause --refresh. Não despausar automaticamente despacho antigo.
C. Se a retomada é autorização para exatamente aquele ticket e configuração, rodar:
   ```bash
   python3 scripts/dispatch.py resume --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --ticket <TICKET_DO_DESPACHO> --confirmation operador
   ```
   Usar `--confirmation metadados --model-id <ID_REAL> --effort <ESFORCO_REAL> --speed <VELOCIDADE_REAL>` em vez de confirmação operador quando a configuração efetiva estiver disponível de forma confiável. Não inventar metadados; operador apenas atesta seleção e autorização. Se configuração conhecida divergir, parar. Se cliente não tem botão de despausar, "continuar" é a única mensagem necessária depois da seleção. Script autoriza o despacho lógico, não altera o modelo nem executa o prompt.
D. Abrir **somente o arquivo indicado** e seu perfil, skills, checkpoints/evidências relevantes. Executar exatamente uma etapa. Manter as regras de escopo e autorização anteriores. Não executar próxima etapa por conta própria. Se sessão foi interrompida enquanto consta em_execucao, não iniciar outro Goal; inspecionar o checkpoint parcial e estado do mesmo trabalho, retomar o ID autorizado com configuração indicada ou registrar bloqueio. Não repetir efeitos sem verificação de idempotência.
E. Atualizar docs em Data Doc/, gerar relatório e checkpoint conforme schema consolidado e revisão `goal003-consolidado-1`. Consultar `roadmap/CHECKPOINT_EXEMPLO.json`. O campo next guarda a sucessão nominal. O despacho governa a próxima execução. Campo verification obrigatório, cobrindo os critérios do Goal e contendo localização real, passos concretos, pré-condições, esperado, observado/ausente, estado e referência. O roteiro tem que permitir Igor verificar o que foi feito com CLI, API, tela, fixture ou documento. Não inventar rota/comando/sucesso; em P não inspecionar UI manualmente nem realizar ações externas. Em Goals de UI indicar acesso real e checagem visual se autorizada.
F. Com o checkpoint já salvo, rodar:
   ```bash
   python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal <ID_ATIVO>
   ```
   Esse comando produz `<ID>_COMO_TESTAR.md`, valida estrutura do checkpoint e calcula o próximo Goal elegível, gravando novo DESPACHO_ATUAL.json. Informar resultado, roteiro e checagem principal, pendências, modelo **e ID de versão**, esforço/velocidade, arquivo e **PARAR**. O usuário seleciona modelo e despausa. Não repetir autorização para o mesmo despacho quando a retomada a confirma. Nenhuma execução automática do próximo.
**Git ao concluir cada prompt/subgoal (instrução do operador, 23/12/2026):** depois que o Goal ativo passar por `dispatch.py finish` e sua documentação/checkpoint/roteiro estiverem completos — inclusive quando o resultado declarado for parcial ou bloqueado — executar `git add .`, `git commit -m "<ID e nome do Goal>"` e `git push origin main`, nessa ordem. Não antecipar esses comandos antes do checkpoint e do finish. Se qualquer comando falhar, preservar o estado, registrar saída e parar sem tentar contornar permissões, alterar remotes ou reescrever histórico. Esta instrução autoriza o fluxo Git indicado pelo operador para cada prompt/subgoal encerrado.
G. Bloqueado/parcial: relatório/checkpoint real e finish; se houver etapa independente elegível, despachar. Se não, informar motivo e condição. Após resolução, operador autoriza `dispatch.py pause --retry <ID> --checkpoints "Data Doc/GOAL_003_CONSOLIDADO"`; preservar arquivos antigos e revalidar dependências impactadas. Se escalonamento estiver explicitamente autorizado, acrescentar --escalate para usar somente o fallback catalogado; registrar escalation_approved e escalation_reason no checkpoint. Nenhum estado parcial equivale a PASS. Se finish rejeitar dados, corrigir contrato/evidência do mesmo Goal antes de avançar.

## Regras arquiteturais
P06, P07 e P14–P16 completam a retomada. G03–G35 continuam a evolução; continuar com tarefas independentes se tiver impedimento externo. Matriz antiga de 22/12: 62/67 seções, cinco pendentes (§§1,32,42,56,57 do GOAL 001), 22 passos determinísticos reportados, assistido parcial. Confirmar HEAD e evidências reais. Sem auditoria redundante. P07 bloqueia G12, P02 bloqueia G15/G23, P08 bloqueia G21/G29. P15/P16 revisam e consolidam GOAL 001; G33–G35 consolidam o programa, inclusive relatórios parciais. Não interromper desenvolvimento funcional/comercial independente e não promover PROD sem autorização e gate.
P01–P16: sem descarte, inspeção visual manual, credenciais reais ou ações externas com efeitos; somente verificações autorizadas read-only, fixtures e testes funcionais. Após concluir cada prompt/subgoal por `dispatch.py finish`, aplicar a regra Git acima, inclusive nas etapas P. G01–G35: preservar compatibilidade, contratos, dados, UI e serviços; nova arquitetura por transição comprovada, sem recriar legado, sem congelar entregas. Conciliação global determinística de ambientes DEV antes de promoção, incremental por impacto. Scripts, OKE, índices, hashes e reuso antes de inferência; modelos de maior custo reservados ao risco e implementação necessários.

## Fechamento
G35 produz relatório técnico e executivo consolidados sem sobrescrever GOAL 004 anterior. Nenhum fechamento apenas por checkpoint ou simulação. Se todos declarados validados, revisar evidências operacionais aplicáveis, atualidade e critérios antes de encerrar. Caso contrário, listar pendências e condições de retomada, mantendo status parcial. Documentos Data Doc/ são o handoff ao ChatGPT. PARAR.


## Seleção manual de Astra High

Quando o operador escolher explicitamente GPT-6.3 Astra High para a etapa, usar `pause --retry <ID> --astra-high` em modo manual com a pasta consolidada. Conferir o novo ticket em `show` e aplicar a confirmação de C. O perfil vale somente para esse despacho, em velocidade Standard. Registrar `escalation_approved` e `escalation_reason` no checkpoint. O próximo despacho volta ao perfil nominal. A opção não troca o modelo do cliente nem autoriza continuidade automática.

## Preferência reversível do operador para o GOAL 003

Por decisão do operador, quando `python3 -B scripts/dispatch.py mode show --checkpoints "Data Doc/GOAL_003_CONSOLIDADO"` indicar modo contínuo local, aplicar GPT-6.2 Sol (`gpt-6.2-sol`), High, Standard e seguir a fila elegível diretamente após o fechamento Git. A autorização do operador abrange os tickets dessa fila com esse perfil e manifesto. Conferir show e usar resume com o ticket atual e `--confirmation continuo`. Registrar `escalation_approved: true` e `escalation_reason` com a escolha do operador quando houver diferença do perfil nominal. A seleção do cliente permanece sob controle do operador. Uma etapa de cada vez, sem subagentes automáticos. A autorização inclui a reavaliação por delta de parciais elegíveis quando existir solução ou mudança de aplicabilidade. Preservar P06/R10 parcial até conciliação histórica.

Enquanto vigorar a decisão do operador, dispensar uso real de provedores e provas manuais ou externas que dependam da intervenção dele. Registrar cada dispensa, seu motivo e seu limite no relatório, evidências e roteiro. Usar `not_run` na verificação dispensada e `not_applicable` com justificativa para critério integralmente dispensado. Verificar os demais requisitos por testes locais determinísticos. Manter artefatos, dependências fortes, auditoria, política de segredos e gates de promoção. Pendência de implementação continua parcial.

Para voltar às seleções manuais, executar `python3 -B scripts/dispatch.py mode manual --checkpoints "Data Doc/GOAL_003_CONSOLIDADO"`. A revogação alcança os próximos tickets e preserva o contrato já iniciado. Para reativar após decisão expressa do operador, usar o mesmo comando com `mode sol-high`. A preferência do checkout está em `.orbit/local/goal003-sol-high.json`, fora do Git. A ausência da preferência restaura o fluxo manual do Principal.
