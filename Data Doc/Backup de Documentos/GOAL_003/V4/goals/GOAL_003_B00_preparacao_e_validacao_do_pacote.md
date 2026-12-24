# GOAL 003.B00 — [Execução] Preparar, reparar e validar o pacote completo e a continuidade

**Modelo: GPT-6 Luna (gpt-6-luna) | High | Standard.** Dependências: nenhuma. Perfil agents/automacao.md. Escalonamento somente autorizado: GPT-6.2 Sol / Medium.

## Objetivo e execução
Primeira etapa obrigatória da V4. Corrigir ausência de skills, confirmar integridade e preparar a orquestração antes de tocar o produto. Não refazer GOAL 001, não iniciar P01. Localizar a raiz real do pacote por manifesto e scripts, mesmo quando separado do repo. Verificar arquivo AGENTS.md atualizado e existente no repositório; o fornecido no ZIP preserva regras anteriores, porém não sobrescrever customizações locais automaticamente. Confirmar baseline e alterações locais sem checkout/reset. Usar o manifesto, arquivos de Goals e skills visíveis em `skills/` — não depender de diretório oculto ou instalação de skill nativa.
- Executar `python3 scripts/bootstrap.py check`. Se faltarem arquivos, localizar o ZIP original V4 e executar `python3 scripts/bootstrap.py restore --zip "<ZIP>"` para recuperar apenas arquivos ausentes do próprio pacote. Não substituir arquivos existentes divergentes, não copiar configurações para .codex ou .agents. Se divergir, informar hashes, manter os dados e solicitar decisão; preferir nova extração separada. Reexecutar check.
- Executar `python3 scripts/roadmap.py validate`, `python3 scripts/test_roadmap.py` e `python3 scripts/test_dispatch.py`. Esses testes são fixtures do orquestrador, não provas de produto.
- Examinar diretórios V1/V2/V3 de checkpoint se existirem; preservar histórico e mapear P/G com evidências vigentes sem copiar status automaticamente. Registrar reuso planejado no ledger; IDs conservados. Não reprocessar prova já válida. O B00 não autoriza instalar extensões nativas, push, produção, credenciais ou ações externas.
- Se algum arquivo ausente crítico não puder ser restaurado, marcar bloqueado com motivo e ZIP/caminho necessário. P01 está bloqueado por B00. Não executar P01 com validação estrutural falha.

## Testes e como o operador pode conferir
| ID | Cenário | Resultado esperado |
|---|---|---|
| B01 | Conferir inventário e hashes por bootstrap.py check; simular ausência em cópia descartável e restaurar do ZIP | Todas as 16 skills legíveis em skills/, restaurar só faltantes; divergências existentes intactas |
| B02 | Rodar roadmap.py validate e suítes locais | 52 etapas, 111 critérios, todos os testes offline aprovados; nenhum Goal de produto executado |
| B03 | Testar pausa/retomada, despacho divergente, preservação dos checkpoints anteriores e roteiros finais em fixtures | Ticket e modelo corretos, autorização explícita, nenhuma execução automática, instruções concretas de conferência |

Verificação manual segura: abrir diretório do pacote e confirmar `skills/orbita-retomada/SKILL.md`; rodar os comandos acima no pacote; verificar códigos de saída e evidências. Se restaurar, mostrar lista de arquivos restaurados e divergentes sem conteúdo secreto. Não presumir que a versão do cliente/modelo é detectável.

## Documentação e parada
Atualizar Data Doc/ existente sem apagar histórico; salvar `Data Doc/GOAL_003_MODULAR_V4/B00_RELATORIO.md`, `B00_CHECKPOINT.json` conforme schema, manifestar Git, decisões, regras, impactos, testes, resultados, pendências, limitações e arquivos. Preencher verification com comandos, pré-condições, passos, esperado, observado e evidências para B01–B03. Gerar roteiro/handoff via `python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal B00`. Informar modelo, versão, esforço e configuração do próximo elegível (P01 se íntegro), instrução de teste e PARAR. O usuário seleciona modelo e despausa ou envia continuar; não iniciar P01 automaticamente.

**Modelo: GPT-6 Luna | Esforço: High | Standard.**
